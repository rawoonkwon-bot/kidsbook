// 책 기록 → 엑셀(.xlsx) 파일. 기기 안에서만 만들어요 (다른 부품 없이).
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const COLS = [
  ["다 읽은 날", 16], ["책장", 9], ["제목", 40], ["지은이", 16], ["출판사", 16], ["분야", 10], ["수준", 10], ["AR", 7],
  ["쪽수", 7], ["읽은 횟수", 9], ["별점", 9], ["한줄평", 34], ["우리 집 책", 10], ["ISBN", 15], ["수준이 어림", 11],
];
const SUM_COLS = [["아이", 12], ["전체 책", 9], ["다 읽은 책", 11], ["읽는 중", 9], ["한글책", 9], ["영어책", 9], ["청독", 10], ["다 읽은 쪽수", 13]];

const jOff = (s) => (s.includes("[") ? s.replace(/\[\s*J[KD]?\s*[\d-]{0,3}\s*\]\s*/gi, "") : s); // v714: 제목에 적힌 [J5] · [JK5] · [JD4] 표시는 보여 줄 때만 뗌 (회원 기록은 그대로)
const esc = (s) => jOff(String(s ?? "")).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colName = (i) => { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
// 셀: 숫자면 숫자로, 아니면 글자로 (style: 0 기본, 1 머리줄, 2 칸, 3 가운데, 4 숫자, 5 별점)
function cell(ref, v, style) {
  if (v === "" || v == null) return `<c r="${ref}" s="${style}"/>`;
  if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
}
function sheetXml(cols, rows, styles) {
  const n = rows.length + 1, last = colName(cols.length - 1);
  const head = `<row r="1">${cols.map((c, i) => cell(colName(i) + 1, c[0], 1)).join("")}</row>`;
  const body = rows.map((r, ri) => `<row r="${ri + 2}">${r.map((v, i) => cell(colName(i) + (ri + 2), v, styles[i] ?? 2)).join("")}</row>`).join("");
  return XML + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="17"/><cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${head}${body}</sheetData>` + (rows.length ? `<autoFilter ref="A1:${last}${n}"/>` : "") + `</worksheet>`;
}
const STYLES = XML + `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<fonts count="3"><font><sz val="10"/><name val="맑은 고딕"/><family val="3"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/><family val="3"/></font><font><sz val="10"/><color rgb="FFBA7517"/><name val="맑은 고딕"/><family val="3"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2F4F3A"/><bgColor indexed="64"/></patternFill></fill></fills>` +
  `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD3D1C7"/></left><right style="thin"><color rgb="FFD3D1C7"/></right><top style="thin"><color rgb="FFD3D1C7"/></top><bottom style="thin"><color rgb="FFD3D1C7"/></bottom><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
  `<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` +
  `<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
// 시트 이름: 31자, 쓸 수 없는 글자 빼고, 겹치지 않게
function sheetNames(list) {
  const used = new Set();
  return list.map((s) => {
    let b = String(s || "시트").replace(/[\[\]:*?/\\']/g, " ").trim().slice(0, 28) || "시트", n = b, i = 2;
    while (used.has(n.toLowerCase())) n = `${b} ${i++}`;
    used.add(n.toLowerCase()); return n;
  });
}
const stars = (n) => (n > 0 ? "★".repeat(Math.min(5, n)) + "☆".repeat(Math.max(0, 5 - n)) : "");

// kids: [{id,nick}], records: 앱의 책 기록, h: { shelfName(r), plain(text) }
export function bookRows(recs, h) {
  const day = (r) => r.doneDay || (r.finishes || []).map((f) => f.day).filter(Boolean).sort().at(-1) || r.sessions?.map((s) => s.day).filter(Boolean).sort().at(-1) || r.date || "";
  const sorted = [...recs].sort((a, b) => (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0));
  return sorted.map((r) => {
    const fin = (r.finishes || []).length || (r.done ? 1 : 0);
    const upto = Math.max(0, ...(r.sessions || []).map((s) => Number(s.to) || 0));
    const when = r.done ? (r.doneDay || day(r)) : `읽는 중${upto ? ` (${upto}쪽까지)` : ""}`;
    return { r, row: [when, h.shelfName(r), r.title || "", h.by(r), h.pub(r), r.category || "", h.level(r) || "", h.ar(r),
      Number(r.totalPages) || "", fin || "", stars(Number(r.score) || 0), h.plain(r.note || "").replace(/\s+/g, " ").trim().slice(0, 500), r.home ? "O" : "", r.isbn || "", h.guess(r) ? "어림" : ""] };
  }).reverse().map((x) => x.row);
}
export function buildBookXlsx(kids, records, h) {
  const list = kids.length ? kids : [{ id: undefined, nick: "기록" }];
  const names = sheetNames([...list.map((k) => k.nick), "합계"]);
  const sheets = [], sum = [];
  list.forEach((k, i) => {
    const recs = records.filter((r) => (kids.length ? r.kid === k.id : true));
    sheets.push({ name: names[i], xml: sheetXml(COLS, bookRows(recs, h), [3, 3, 2, 2, 2, 3, 3, 3, 4, 3, 5, 2, 3, 3, 3]) });
    const done = recs.filter((r) => r.done || (r.finishes || []).length);
    const by = (s) => recs.filter((r) => h.shelfKey(r) === s).length;
    sum.push([k.nick || "", recs.length, done.length, recs.length - done.length, by("ko"), by("en"), by("focus"),
      done.reduce((a, r) => a + (Number(r.totalPages) || 0) * Math.max(1, (r.finishes || []).length), 0)]);
  });
  sheets.push({ name: names.at(-1), xml: sheetXml(SUM_COLS, sum, [2, 4, 4, 4, 4, 4, 4, 4]) });
  const files = [
    { name: "[Content_Types].xml", data: XML + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { name: "_rels/.rels", data: XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", data: XML + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${sheets.map((s, i) => { const m = s.xml.match(/<autoFilter ref="([A-Z]+)1:([A-Z]+)(\d+)"/); return m ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(s.name)}'!$${m[1]}$1:$${m[2]}$${m[3]}</definedName>` : ""; }).join("")}</definedNames></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", data: XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", data: STYLES },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: s.xml })),
  ];
  return zip(files);
}

// ---------- 작은 ZIP (압축 없이 담기) ----------
let CRC;
function crc32(b) {
  if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
}
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  const t = new Date(), dosT = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1);
  const dosD = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
    const hd = new DataView(new ArrayBuffer(30));
    hd.setUint32(0, 0x04034b50, true); hd.setUint16(4, 20, true); hd.setUint16(6, 0x0800, true);
    hd.setUint16(10, dosT, true); hd.setUint16(12, dosD, true); hd.setUint32(14, crc, true);
    hd.setUint32(18, data.length, true); hd.setUint32(22, data.length, true); hd.setUint16(26, name.length, true);
    parts.push(new Uint8Array(hd.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(12, dosT, true); c.setUint16(14, dosD, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const size = central.reduce((a, p) => a + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let o = 0; for (const p of all) { out.set(p, o); o += p.length; }
  return out;
}
