// 잠수네 엑셀(.xlsx) 기록 가져오기: 엑셀을 읽어 앱 기록(records) 모양으로 바꿔요.
// 외부 검색을 하지 않아요. 제목 앞 [JK7] 같은 단계 표시는 떼어서 따로 돌려줘요.

const RATING = { "아주 재미있다": 5, "재미있다": 4, "보통이다": 3, "재미없다": 2 };
// 엑셀 영역 → 앱 분야 (BOOK_CATS 안의 이름)
export const AREA_TO_CAT = { "창작/전래/명작": "문학", "과학": "자연과학", "사회/역사/철학": "사회과학" };

// ---------- zip 읽기 (xlsx도 zip) ----------
async function inflateEntry(method, bytes) {
  if (method === 0) return bytes;
  if (method !== 8) throw new Error("zip method");
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
}
async function zipEntries(buf, wanted) {
  const v = new DataView(buf), dec = new TextDecoder();
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not zip");
  const n = v.getUint16(e + 10, true);
  let p = v.getUint32(e + 16, true);
  const out = {};
  for (let i = 0; i < n; i++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nl));
    p += 46 + nl + xl + cl;
    if (!wanted(name)) continue;
    const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
    out[name] = await inflateEntry(method, new Uint8Array(buf, start, size));
  }
  return out;
}

// ---------- xlsx → 행 배열 (첫 줄은 제목 줄) ----------
export async function readSujuNetGrid(buf) { // v661: 표 그대로 (글방 작품 목록은 제목 줄이 첫 줄이 아닐 수 있어요)
  const files = await zipEntries(buf, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const dec = new TextDecoder();
  const doc = (name) => new DOMParser().parseFromString(dec.decode(files[name]), "application/xml");
  const strings = [];
  if (files["xl/sharedStrings.xml"]) {
    for (const si of doc("xl/sharedStrings.xml").getElementsByTagName("si"))
      strings.push([...si.getElementsByTagName("t")].map((t) => t.textContent).join(""));
  }
  const sheetName = Object.keys(files).filter((n) => n.startsWith("xl/worksheets/")).sort()[0];
  if (!sheetName) throw new Error("no sheet");
  const grid = [];
  for (const row of doc(sheetName).getElementsByTagName("row")) {
    const line = [];
    for (const c of row.getElementsByTagName("c")) {
      const col = c.getAttribute("r").replace(/\d+/g, "");
      let idx = 0; for (const ch of col) idx = idx * 26 + (ch.charCodeAt(0) - 64);
      const t = c.getAttribute("t"), vEl = c.getElementsByTagName("v")[0];
      let val = "";
      if (t === "s") val = strings[Number(vEl?.textContent)] ?? "";
      else if (t === "inlineStr") val = [...c.getElementsByTagName("t")].map((x) => x.textContent).join("");
      else val = vEl?.textContent ?? "";
      line[idx - 1] = String(val).trim();
    }
    grid.push(Array.from(line, (x) => x ?? ""));
  }
  return grid;
}
export async function readSujuNetRows(buf) {
  const [head, ...body] = await readSujuNetGrid(buf);
  return body.filter((r) => r.some((x) => x !== "")).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

// 엑셀 날짜(숫자) 또는 "2026-04-02" → "YYYY-MM-DD"
function toDay(s) {
  s = String(s || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // v414: 2026.4.2 · 2026/04/02 · 2026-4-2 · 2026. 4. 2. 같은 꼴도
  const m = s.match(/^(\d{4})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{1,2})\.?(?:\s.*)?$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  if (/^\d+(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000).toISOString().slice(0, 10);
  return "";
}

// 제목에서 [JK7] 떼기
export function splitStage(title) {
  const m = String(title || "").match(/^\s*\[(JK\d+)\]\s*/i);
  return m ? { title: title.slice(m[0].length).trim(), jk: m[1].toUpperCase() } : { title: String(title || "").trim(), jk: "" };
}

// 엑셀 행 → 앱 기록 모양. existing: 이 자녀의 기존 기록들
// allFocus: 가져오기 창에서 「집중듣기」를 고르면 모든 줄을 집중듣기로 (영어책으로 읽은 같은 날 기록과는 따로 봐요)
export function buildSujuNetRecords(rows, kidId, existing, allFocus = false) {
  const seen = new Map(); // "제목|날짜|집중듣기인지" → 이미 있는 기록 (이번 엑셀 안에서 겹친 줄은 null)
  for (const r of existing) {
    const fo = r.shelf === "focus" ? 1 : 0;
    for (const f of r.finishes || []) seen.set(`${r.title}|${f.day}|${fo}`, r);
    for (const s of r.sessions || []) seen.set(`${r.title}|${s.day}|${fo}`, r);
  }
  const toAdd = [], skipped = [], fills = []; // fills: 이미 있는 책에 빠진 단계만 채워 넣기 { id, jk }
  const inFile = new Map(); let merged = 0; // v414: 같은 엑셀 안 같은 책·같은 날 줄은 건너뛰지 않고 읽은 횟수로 더해요 (반복횟수 모두 표기 엑셀)
  for (const row of rows) {
    const { title, jk } = splitStage(row["책제목"]);
    const day = toDay(row["읽은날짜"]);
    const pages = parseInt(row["쪽수"], 10) || 0;
    const reads = Math.max(1, parseInt(row["횟수"], 10) || 1);
    if (!title) continue;
    if (!day) { skipped.push({ title, why: "읽은 날짜 없음" }); continue; }
    const focus = allFocus || /집중\s*듣기/.test(String(row["기록 칸"] || "")); // v493: 포트폴리오 PDF로 만든 엑셀의 「기록 칸」(영어 > 집중듣기)
    const key = `${title}|${day}|${focus ? 1 : 0}`;
    const fr = inFile.get(key);
    if (fr) {
      const at = Date.parse(`${day}T12:00:00+09:00`) || 0;
      for (let k = 0; k < reads; k++) { const n = fr.finishes.length + 1; fr.sessions.push({ from: 1, to: fr.totalPages || null, day, round: n }); fr.finishes.push({ round: n, day, at }); }
      fr.round = fr.finishes.length; merged++; continue;
    }
    if (seen.has(key)) {
      const had = seen.get(key);
      if (had && jk && !had.srcLevel && !fills.some((f) => f.id === had.id)) fills.push({ id: had.id, jk });
      skipped.push({ title, why: "이미 있는 기록" }); continue;
    }
    seen.set(key, null);

    const sessions = [], finishes = [];
    for (let k = 1; k <= reads; k++) {
      sessions.push({ from: 1, to: pages || null, day, ...(k > 1 ? { round: k } : {}) });
      finishes.push({ round: k, day, at: Date.parse(`${day}T12:00:00+09:00`) || 0 });
    }
    const score = RATING[String(row["평가"] || "").replace(/[.\s]+$/, "")] || null;
    const rec = {
      id: crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(36).slice(2),
      kid: kidId,
      isbn: "",
      title,
      authors: row["작가(글)"] || "",
      publisher: row["출판사"] || "",
      cover: "",
      description: "",
      category: AREA_TO_CAT[row["영역"]] || "",
      series: String(row["시리즈"] || "").replace(/\s+/g, " ").trim(),
      ...(pages ? { totalPages: pages } : {}),
      sessions,
      ...(row["우리집책장"] ? { home: true } : {}),
      done: true,
      ...(score ? { score } : {}),
      note: "",
      bonus: false,
      finishes,
      bonusRounds: [],
      ...(reads > 1 ? { round: reads } : {}),
      doneDay: day,
      date: `${day}T12:00:00+09:00`,
    };
    if (jk) rec.srcLevel = jk; // 숨은 칸: 화면·백업·계정 업로드에서 뺌
    if (focus) rec.shelf = "focus";
    toAdd.push(rec); inFile.set(key, rec);
  }
  return { toAdd, skipped, fills, merged };
}
