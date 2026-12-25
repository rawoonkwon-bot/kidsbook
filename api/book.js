// 책 조회용 서버 함수: 카카오 책 검색 + 국립중앙도서관/알라딘(쪽수 정보)
// API 키는 Vercel 환경변수(KAKAO_REST_KEY, NL_CERT_KEY, ALADIN_TTB_KEY)에만 두고, 브라우저에는 노출하지 않음
const https = (u) => (u || "").replace(/^http:\/\//, "https://");

async function fromKakao(isbn, key) {
  const r = await fetch(`https://dapi.kakao.com/v3/search/book?target=isbn&size=1&query=${isbn}`,
    { headers: { Authorization: `KakaoAK ${key}` } });
  if (!r.ok) throw new Error(`kakao ${r.status}`);
  const doc = (await r.json()).documents?.[0];
  if (!doc) return null;
  return {
    title: doc.title, authors: doc.authors || [], publisher: doc.publisher || "", pages: null,
    cover: https(doc.thumbnail), description: doc.contents || "", link: doc.url || "", source: "카카오 책",
    pub: String(doc.datetime || "").slice(0, 10), tr: (doc.translators || []).join(", "),
  };
}

async function fromAladin(isbn, key) {
  const type = isbn.length === 13 ? "ISBN13" : "ISBN";
  const r = await fetch(`https://www.aladin.co.kr/ttb/api/ItemLookUp.aspx?ttbkey=${key}&itemIdType=${type}&ItemId=${isbn}&output=js&Version=20131101&Cover=Big`);
  if (!r.ok) throw new Error(`aladin ${r.status}`);
  const text = (await r.text()).trim().replace(/;$/, "");
  const it = JSON.parse(text).item?.[0];
  if (!it) return null;
  return {
    title: it.title, authors: it.author ? [it.author.replace(/\s*\([^)]*\)/g, "").trim()] : [], publisher: it.publisher || "",
    pages: it.subInfo?.itemPage || null, cover: https(it.cover), description: it.description || "", link: https(it.link), source: "알라딘",
    category: aladinCat(it.categoryName),
    series: String(it.seriesInfo?.seriesName || "").trim(),
  };
}

// 알라딘 분류 예) "국내도서>어린이>과학/수학/컴퓨터>과학" → 분야 (큰 묶음 이름은 빼고 봄)
const CAT_RULES = [
  ["문학", /소설|동화|문학|시집|그림책|만화|명작|고전|에세이|희곡|fiction|literature|picture book|comic/i],
  ["역사", /역사|위인|전기|인물|history|biograph/i],
  ["자연과학", /과학|자연|동물|식물|수학|우주|생물|지구|science|math|nature/i],
  ["예술", /예술|미술|음악|대중문화|art|music/i],
  ["언어", /언어|한글|영어|국어|외국어|어휘|사전|language|english/i],
  ["사회과학", /사회|가족|학교|경제|정치|법|교육|문화|society|econom/i],
  ["기술과학", /기술|요리|건강|공학|컴퓨터|IT|자동차|technolog|cook|health|computer/i],
  ["종교", /종교|성경|불교|기독교|religio|bible/i],
  ["철학", /철학|심리|윤리|philosoph|psycholog/i],
];
// v375: 책 소개 — 태그·엔티티 정리 뒤 가장 긴 것
function cleanDesc(t) {
  return String(t || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+\n/g, "\n").trim();
}
function longDesc(list) {
  return list.map((x) => cleanDesc(x?.description)).sort((a, b) => b.length - a.length)[0] || "";
}
function aladinCat(name) {
  const parts = String(name || "").split(">").slice(1).filter((x) => !/^(어린이|유아|청소년|초등|중고등|외국도서|국내도서|어린이 영어|ELT|기타)/.test(x.trim()));
  const text = parts.join(" | ");
  if (!text) return "";
  for (const [n, re] of CAT_RULES) if (re.test(text)) return n;
  return "";
}

// 국립중앙도서관 KDC(한국십진분류) 첫 자리 → 분야
const KDC = ["총류", "철학", "종교", "사회과학", "자연과학", "기술과학", "예술", "언어", "문학", "역사"];
const kdcName = (k) => { const m = String(k || "").match(/\d/); return m ? KDC[Number(m[0])] : ""; };
const addCodeCat = (c) => { const m = String(c || "").match(/^\d{5}$/); return m ? KDC[Number(m[0][2])] : ""; };

// 국립중앙도서관 ISBN 서지정보: PAGE 값 예) "312 p.", "48p" → 숫자만
async function fromNL(isbn, key, ms = 5000) {
  const r = await fetch(`https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(key)}&result_style=json&page_no=1&page_size=1&isbn=${isbn}`,
    { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`nl ${r.status}`);
  const doc = (await r.json()).docs?.[0];
  if (!doc) return null;
  const m = String(doc.PAGE || "").match(/\d+/);
  const pages = m ? parseInt(m[0], 10) : null;
  return {
    series: String(doc.SERIES_TITLE || "").trim(), seriesNo: String(doc.SERIES_NO || "").trim(),
    title: doc.TITLE || "", authors: doc.AUTHOR ? [doc.AUTHOR] : [], publisher: doc.PUBLISHER || "",
    pages: pages && pages < 5000 ? pages : null, cover: https(doc.TITLE_URL || ""), description: [doc.BOOK_SUMMARY, doc.BOOK_INTRODUCTION].find((x) => x && !/^\s*https?:\/\/\S*\s*$/.test(x)) || "",
    // 분야: KDC 가 없으면 부가기호(5자리, 셋째 자리 = 내용분류 첫 숫자)로
    category: kdcName(doc.KDC) || addCodeCat(doc.EA_ADD_CODE) || addCodeCat(doc.SET_ADD_CODE), link: "", source: "국립중앙도서관",
    kdc: String(doc.KDC || "").trim(), add: String(doc.EA_ADD_CODE || doc.SET_ADD_CODE || "").trim(), subject: String(doc.SUBJECT || "").trim(), pub: doc.PUBLISH_PREDATE || doc.REAL_PUBLISH_DATE || "",
  };
}

export default async function handler(req, res) {
  if (req.query.vmeta) return videoRun(req, res); // v602: 같은 영상 짝(한글·영어 이름) 매일 늘리기
  if (req.query.info) return infoRun(req, res); // 12/26: 바코드 번호를 아는 책의 정보를 미리 채우기 (서버 예약 작업이 부름)
  if (req.query.meta) return metaRun(req, res); // v507: 책방 둘러보기용 분류·출간일 채우기 (서버 예약 작업이 부름)
  const isbn = String(req.query.isbn || "").replace(/[^0-9X]/gi, "");
  if (!/^(\d{9}[\dX]|\d{13})$/i.test(isbn)) return res.status(400).json({ error: "bad isbn" });
  const kakaoKey = (process.env.KAKAO_REST_KEY || "").trim();
  const aladinKey = (process.env.ALADIN_TTB_KEY || "").trim();
  const nlKey = (process.env.NL_CERT_KEY || "").trim();
  if (!kakaoKey && !aladinKey && !nlKey) return res.status(501).json({ error: "no api key set" });

  // 빠른 조회(fast=1): 카카오만 바로 돌려줌 → 앱이 제목·표지를 먼저 보여 주고, 쪽수는 전체 조회로 나중에 채움
  if (req.query.fast && kakaoKey) {
    const kb = await fromKakao(isbn, kakaoKey).catch(() => null);
    if (!kb) return res.status(404).json({ error: "not found" });
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json(kb);
  }

  // 세 곳에 동시에 묻기
  const [k, a, n] = await Promise.allSettled([
    kakaoKey ? fromKakao(isbn, kakaoKey) : Promise.resolve(null),
    aladinKey ? fromAladin(isbn, aladinKey) : Promise.resolve(null),
    nlKey ? fromNL(isbn, nlKey) : Promise.resolve(null),
  ]);
  const val = (x) => (x.status === "fulfilled" ? x.value : null);
  const kb = val(k), ab = val(a), nb = val(n);
  if (!kb && !ab && !nb) return res.status(404).json({ error: "not found" });

  const book = mergeBook(kb, ab, nb);
  for (const x of ["pub", "tr", "kdc", "add", "subject"]) delete book[x];
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
  return res.status(200).json(book);
}

function mergeBook(kb, ab, nb) {
  // 기본 정보는 카카오 → 알라딘 → 국립중앙도서관 순, 쪽수는 국립중앙도서관 또는 알라딘
  const base = kb || ab || nb;
  const book = { ...base, pages: nb?.pages || ab?.pages || base.pages || null, category: nb?.category || ab?.category || base.category || "",
    description: longDesc([kb, ab, nb]) }; // v375: 카카오 소개는 중간에서 잘려 와서 세 곳 중 가장 긴 소개로
  delete book.seriesNo;
  // 시리즈: 국립중앙도서관 → 알라딘. 이름에서 "세트", "1~5" 같은 말은 빼고, 권 번호는 도서관 번호 또는 제목의 숫자
  const serRaw = nb?.series || ab?.series || "";
  const serName = String(serRaw).replace(/\([^)]*\)/g, " ").replace(/\d+\s*[~\-–]\s*\d+\s*권?/g, " ")
    .replace(/(박스\s*)?세트|시리즈|전집|합본|낱권/g, " ").replace(/\s+/g, " ").trim();
  if (serName.length >= 2) {
    const tno = String(book.title || "").match(/(?:^|\s)(\d{1,4})\s*(?:권)?\s*(?:[:：]|$|[-–—]\s)/);
    const no = /^[1-9]\d{0,3}$/.test(nb?.series ? nb.seriesNo || "" : "") ? nb.seriesNo : tno ? tno[1] : "";
    const has = no && new RegExp(`(^|\\s)${no}\\s*$`).test(serName);
    book.series = `${serName}${no && !has ? ` ${no}` : ""}`.slice(0, 100);
    // 카카오 제목이 시리즈 이름뿐이면 국립중앙도서관의 낱권 제목을 씀 (예: 한국을 이끄는 사람들 → 방정환)
    if (nb?.series) {
      const norm = (x) => String(x || "").replace(/[\s()[\]{}·:;,.\-~!?'"“”‘’<>〈〉《》]/g, "").toLowerCase();
      const nt = String(nb.title || "").replace(/^\s*[([][^)\]]*[)\]]\s*/, "").trim();
      const kt = norm(book.title), ns = norm(nb.series), nn = norm(nt);
      if (nn && kt && nn !== kt && !kt.includes(nn) && (ns.includes(kt) || kt.includes(ns))) book.title = nt;
    }
  } else delete book.series;
  return book;
}

// 12/26: 한글책은 카카오 + 국립중앙도서관, 영어책은 Open Library (여러 권을 한 번에)
async function infoKo(isbn, kk, nk) {
  const [k, n] = await Promise.allSettled([kk ? fromKakao(isbn, kk) : null, nk ? fromNL(isbn, nk, 9000).catch(() => new Promise((r) => setTimeout(r, 700)).then(() => fromNL(isbn, nk, 9000))) : null]);
  if (k.status === "rejected" && /429/.test(String(k.reason?.message))) return { isbn, state: "err", quota: true };
  const kb = k.status === "fulfilled" ? k.value : null, nb = n.status === "fulfilled" ? n.value : null;
  if (!kb && !nb) return { isbn, state: k.status === "rejected" || n.status === "rejected" ? "err" : "none" };
  const b = mergeBook(kb, null, nb), again = k.status === "rejected" || n.status === "rejected"; // 한쪽이 답을 못 했으면 받은 것만 넣고 나중에 다시
  return { isbn, state: "ok", again, why: again ? String((n.reason || k.reason)?.name || "") + " " + String((n.reason || k.reason)?.message || "").slice(0, 60) : undefined, title: b.title, authors: (b.authors || []).join(", "), publisher: b.publisher || nb?.publisher || "", cover: b.cover || nb?.cover || "", pages: b.pages, description: b.description, category: b.category, series: b.series || "",
    source: b.source, pub: pdate(kb?.pub || nb?.pub), tr: kb?.tr || "", kdc: nb?.kdc || "", add: nb?.add || "", subject: nb?.subject || "" };
}
const enCat = (t) => /fiction|stories|poetry|novel|fairy tale|folklore|fable|nursery rhyme/i.test(String(t).replace(/non-?\s?fiction/gi, "")) ? "문학" : ""; // 주제어로는 이야기책인지만 확실히 알 수 있어요 (동물 이야기를 과학책으로 넣지 않게)
async function infoEn(isbns) {
  const h = { "User-Agent": "bananabookcode (www.bananabookcode.com)" }, keys = isbns.map((i) => `ISBN:${i}`).join(",");
  const u = (m) => `https://openlibrary.org/api/books?bibkeys=${keys}&format=json&jscmd=${m}`;
  const [D, E] = [await getJ(u("data"), h), await getJ(u("details"), h).catch(() => ({}))], t1 = Date.now(), out = [];
  const txt = (d) => cleanDesc(typeof d === "string" ? d : d?.value || "").replace(/\(\[[^\]]*\]\[\d+\]\)/g, "").replace(/\[([^\]]+)\]\[\d+\]/g, "$1").split(/\n-{3,}|\n\s*\[\d+\]:/)[0].trim();
  for (const isbn of isbns) {
    const d = D[`ISBN:${isbn}`], e = E[`ISBN:${isbn}`]?.details;
    if (!d?.title) { out.push({ isbn, state: "none" }); continue; }
    let desc = txt(e?.description); const w = e?.works?.[0]?.key;
    if (desc.length < 40 && w && Date.now() - t1 < 25000) desc = txt((await getJ(`https://openlibrary.org${w}.json`, h).catch(() => null))?.description);
    const sub = (d.subjects || []).slice(0, 10).map((x) => x.name).join(" / "), y = String(d.publish_date || "").match(/\b(1[89]|20)\d\d\b/)?.[0];
    out.push({ isbn, state: "ok", title: d.subtitle ? `${d.title}: ${d.subtitle}` : d.title, authors: (d.authors || []).map((a) => a.name).join(", "), publisher: d.publishers?.[0]?.name || "", cover: https(d.cover?.medium || d.cover?.large || ""),
      pages: d.number_of_pages || null, description: desc.length >= 40 ? desc : "", category: enCat(sub), series: String(e?.series?.[0] || "").slice(0, 100), source: "openlibrary", year: y || "", subject: sub });
  }
  return out;
}
async function infoRun(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const tok = String(req.headers["x-meta-token"] || ""), url = (process.env.SUPABASE_URL || "").trim(), pk = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim(), en = req.query.info === "en";
  const kk = (process.env.KAKAO_REST_KEY || "").trim(), nk = (process.env.NL_CERT_KEY || "").trim();
  if (!tok || !url || !pk) return res.status(200).json({ error: "setup" });
  const rpc = async (fn, body) => { const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: pk, Authorization: `Bearer ${pk}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(fn + r.status); return r.json(); };
  let list; try { list = await rpc("info_next", { p_tok: tok, p_en: en, p_n: Math.min(Number(req.query.n) || 20, 40) }); } catch { return res.status(200).json({ error: "next" }); }
  if (!Array.isArray(list) || !list.length) return res.status(200).json({ n: 0 });
  let out = [], quota = false;
  if (en) { try { out = await infoEn(list); } catch { out = list.map((isbn) => ({ isbn, state: "err" })); } }
  else { let i = 0; const t0 = Date.now();
    await Promise.all(Array.from({ length: 3 }, async () => { while (i < list.length && !quota && Date.now() - t0 < 32000) { const r = await infoKo(list[i++], kk, nk); if (r.quota) quota = true; out.push(r); } })); }
  let put = 0; try { put = await rpc("info_put", { p_tok: tok, p_rows: out }); } catch { return res.status(200).json({ error: "put", n: out.length }); }
  const c = (f) => out.filter(f).length;
  return res.status(200).json({ info: en ? "en" : "ko", n: out.length, put, ok: c((x) => x.state === "ok"), none: c((x) => x.state === "none"), err: c((x) => x.state === "err"), again: c((x) => x.again), why: out.find((x) => x.why)?.why, pages: c((x) => x.pages), desc: c((x) => (x.description || "").length >= 20), quota });
}

// v507: 우리 DB 책(잠수네에서 가져온 ISBN 없는 책 포함)에 분류·출간일·ISBN 붙이기 — 알라딘 OpenAPI는 2026-10-30에 끝나서 카카오·국립중앙도서관·구글 도서·Open Library로
// Supabase 예약 작업이 몇 분마다 부르고, 열쇠 대신 DB에 있는 표(meta_tok) 값으로 확인 — 맞지 않으면 meta_next가 빈 목록을 줌
const mnorm = (s) => String(s || "").toLowerCase().replace(/\[[^\]]*\]|\([^)]*\)/g, "").replace(/[^0-9a-z가-힣]/g, "");
const mtitle = (s) => String(s || "").replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
function auHit(our, al) {
  const a = mnorm(al); if (!a) return false;
  return String(our || "").split(/[,;&/·]| and /i).map((x) => x.trim()).filter(Boolean)
    .some((x) => { const ws = x.toLowerCase().split(/\s+/).map(mnorm).filter((w) => w.length >= 2); return ws.length && ws.some((w) => w.length >= 3 && a.includes(w)) || (mnorm(x).length >= 2 && a.includes(mnorm(x))); });
}
const pdate = (s) => { const t = String(s || "").replace(/[^0-9-]/g, ""); let m;
  if ((m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = t.match(/^(\d{4})-?(\d{2})$/))) return `${m[1]}-${m[2]}-01`;
  if ((m = t.match(/^(\d{4})$/))) return `${m[1]}-01-01`; return ""; };
async function getJ(u, h) { const r = await fetch(u, { headers: h || {}, signal: AbortSignal.timeout(8000) }); if (r.status === 429) throw new Error("429"); if (!r.ok) throw new Error(`http ${r.status}`); return r.json(); }
function scoreHit(nq, our, t, au) { const nt = mnorm(t); let sc = nt === nq ? 3 : (nq.length >= 4 && (nt.startsWith(nq) || nq.startsWith(nt)) ? 1 : 0); if (!sc) return 0; if (auHit(our, au)) sc += 2; if (/세트|set|box|전\s?\d+권/i.test(t)) sc -= 1; return sc; }
// v613: 「몬스터 과학 1: 공주의 뇌를 흔들어라」처럼 시리즈 이름이 붙은 판 — 우리 제목(6글자 이상)이 그대로 들어 있고 지은이가 같을 때만
function koScore(q, our, t, au) { const nq = mnorm(q), a = scoreHit(nq, our, t, au); if (a >= 5) return a;
  const nt = mnorm(t); if (/세트|전\s?\d+권/.test(t) || !auHit(String(our || "").replace(/[A-Z]$/, ""), au)) return a;
  const no = (x) => (String(x).match(/\d+/g) || []).join(); // 권 번호가 서로 다르면 다른 책
  const [h, ...l] = String(q).split(":"), sub = mnorm(l.join(":")), hd = mnorm(h);
  if (nq.length >= 6 && nt.includes(nq)) return 5;
  if (sub.length >= 6 && nt.includes(sub)) return 5;
  if (!no(q) && !no(t) && hd.length >= 4 && nt === hd) return 5;
  return a; }
// 한글책: 카카오(ISBN·출간일) → 국립중앙도서관(KDC·부가기호: 첫 자리 독자대상, 셋째 자리 내용분류)
async function metaKo(b, kk, nk) {
  let isbn = /^\d{13}$/.test(b.isbn || "") ? b.isbn : "", pub = "", cover = "", at = "", aa = "", sc = isbn ? 9 : 0;
  const ask = (q, t) => getJ(`https://dapi.kakao.com/v3/search/book?target=${t}&size=20&query=${encodeURIComponent(q.slice(0, 80))}`, { Authorization: `KakaoAK ${kk}` }).then((j) => j.documents || []);
  const use = (d) => { pub = pdate(String(d.datetime || "").slice(0, 10)); cover = https(d.thumbnail || ""); at = d.title; aa = (d.authors || []).join(", "); };
  if (isbn && kk) { // v613: 번호를 아는 책도 표지를 받아 와요 (전에는 분류만 받아서 표지가 비었음)
    const L = (await ask(isbn, "isbn")).filter((x) => String(x.isbn || "").includes(isbn)), d = L.find((x) => x.thumbnail) || L[0]; if (d) use(d);
  }
  if (!isbn && kk) {
    const q = mtitle(b.title); const nq = mnorm(q); if (nq.length < 2) return { k: b.k, state: "none" };
    const [h, ...l] = q.split(":"), qs = [...new Set([q, l.join(":").trim(), h.trim()])].filter((x) => mnorm(x).length >= 2);
    for (const q1 of qs) { if (sc >= 5) break;
      for (const d of await ask(q1, "title")) { const s2 = koScore(q, b.author, d.title, (d.authors || []).join(",")); const i13 = String(d.isbn || "").split(" ").find((x) => x.length === 13);
        if (s2 > sc && i13) { sc = s2; isbn = i13; use(d); } } }
    if (!isbn) return { k: b.k, state: "none" };
  }
  let cat = "";
  if (nk) {
    try { const j = await getJ(`https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(nk)}&result_style=json&page_no=1&page_size=1&isbn=${isbn}`);
      const d = j.docs?.[0]; if (d) { cat = `kdc:${String(d.KDC || "").trim()}|add:${String(d.EA_ADD_CODE || d.SET_ADD_CODE || "").trim()}|sub:${String(d.SUBJECT || "").trim()}`; if (!pub) pub = pdate(d.PUBLISH_PREDATE || d.REAL_PUBLISH_DATE); if (!at) at = d.TITLE || ""; }
    } catch { /* 분류 없이 */ }
  }
  return { k: b.k, isbn, cat, pub, cover, at, aa, state: sc >= 5 ? "ok" : "unsure", sure: sc >= 5 };
}
// 영어책: Google Books(categories·publishedDate) → 안 되면 Open Library(subject·first_publish_year)
async function metaEn(b) {
  const q = mtitle(b.title); const nq = mnorm(q); const has = /^\d{13}$/.test(b.isbn || "");
  if (!has && nq.length < 2) return { k: b.k, state: "none" };
  const au0 = String(b.author || "").split(/[,;&]/)[0].trim();
  try {
    const gq = has ? `isbn:${b.isbn}` : `intitle:${q.slice(0, 70)}${au0 ? `+inauthor:${au0.split(/\s+/).pop()}` : ""}`;
    const j = await getJ(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(gq)}&maxResults=8&printType=books`);
    let best = null, bs = 0;
    for (const it of j.items || []) { const v = it.volumeInfo || {}; const s2 = has ? 9 : scoreHit(nq, b.author, v.title, (v.authors || []).join(",")); if (s2 > bs && (v.categories || v.publishedDate)) { bs = s2; best = v; } if (has) break; }
    if (best) return { k: b.k, isbn: has ? b.isbn : ((best.industryIdentifiers || []).find((x) => x.type === "ISBN_13")?.identifier || ""), cat: `g:${(best.categories || []).join(" / ")}`,
      pub: pdate(best.publishedDate), cover: https(best.imageLinks?.thumbnail || ""), at: best.title || "", aa: (best.authors || []).join(", "), state: bs >= 5 ? "ok" : "unsure", sure: bs >= 5 };
  } catch (e) { if (/429/.test(String(e.message))) { /* 구글 한도 → Open Library로 */ } }
  const olq = async (byIsbn) => {
    const ol = await getJ(`https://openlibrary.org/search.json?${byIsbn ? `isbn=${b.isbn}` : `title=${encodeURIComponent(q.slice(0, 70))}${au0 ? `&author=${encodeURIComponent(au0)}` : ""}`}&limit=5&fields=title,author_name,subject,first_publish_year,isbn,cover_i`);
    let best = null, bs = 0;
    for (const d of ol.docs || []) { const s2 = byIsbn ? 9 : scoreHit(nq, b.author, d.title, (d.author_name || []).join(",")); if (s2 > bs) { bs = s2; best = d; } }
    return best ? { best, bs } : null;
  };
  const hit = (has ? await olq(true) : null) || (nq.length >= 2 ? await olq(false) : null); // v507: ISBN으로 못 찾으면 제목·지은이로 한 번 더
  if (!hit) return { k: b.k, state: "none" };
  const { best, bs } = hit, yr = Number(best.first_publish_year) || 0;
  return { k: b.k, isbn: has ? b.isbn : ((best.isbn || []).find((x) => /^97[89]\d{10}$/.test(x)) || ""), cat: `ol:${(best.subject || []).slice(0, 12).join(" / ")}`,
    pub: yr >= 1950 ? `${yr}-01-01` : "", cover: best.cover_i ? `https://covers.openlibrary.org/b/id/${best.cover_i}-M.jpg` : "",
    at: best.title || "", aa: (best.author_name || []).slice(0, 2).join(", "), state: bs >= 5 ? "ok" : "unsure", sure: bs >= 5 };
}
async function metaRun(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const tok = String(req.headers["x-meta-token"] || ""), url = (process.env.SUPABASE_URL || "").trim(), pk = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();
  const kk = (process.env.KAKAO_REST_KEY || "").trim(), nk = (process.env.NL_CERT_KEY || "").trim();
  if (!tok || !url || !pk) return res.status(200).json({ error: "setup" });
  const rpc = (fn, body) => fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: pk, Authorization: `Bearer ${pk}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
  let list; try { list = await rpc("meta_next", { p_tok: tok, p_n: Math.min(Number(req.query.n) || 40, 60) }); } catch { return res.status(200).json({ error: "next" }); }
  if (!Array.isArray(list) || !list.length) return res.status(200).json({ done: 0 });
  const out = []; let i = 0, quota = false;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < list.length && !quota) {
      const b = list[i++];
      try { out.push(b.en ? await metaEn(b) : await metaKo(b, kk, nk)); }
      catch (e) { if (/429/.test(String(e.message))) quota = true; out.push({ k: b.k, state: "err" }); }
    }
  }));
  let put = 0; try { put = await rpc("meta_put", { p_tok: tok, p_rows: out }); } catch { /* 다음에 */ }
  return res.status(200).json({ done: put, ok: out.filter((x) => x.state === "ok").length, unsure: out.filter((x) => x.state === "unsure").length, none: out.filter((x) => x.state === "none").length, err: out.filter((x) => x.state === "err").length, quota });
}

// v602: 회원들이 흘려듣기에 적은 영상 이름을 TMDB에서 찾아 한글 이름·영어 이름을 짝지음 (매일 새벽 DB 예약 작업 video_kick이 부름)
// 이름이 똑같은 것만 짝지음. 한글 이름이 둘 이상이면(극장판과 TV 등) 짓지 않고 'check'로 남김
const vk = (s) => String(s || "").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
export function videoPair(title, results) {
  const k = vk(title), hits = (results || []).filter((x) => (x.media_type === "tv" || x.media_type === "movie") && !x.adult)
    .map((x) => ({ id: `${x.media_type}:${x.id}`, ko: x.title || x.name || "", en: x.original_title || x.original_name || "", cover: x.poster_path ? "https://image.tmdb.org/t/p/w185" + x.poster_path : "" }))
    .filter((x) => vk(x.ko) === k || vk(x.en) === k);
  const good = hits.filter((x) => /[가-힣]/.test(x.ko) && /[a-z]/i.test(x.en) && !/[^\u0000-\u024f\u2010-\u2027]/.test(x.en) && vk(x.ko) !== vk(x.en) && vk(x.en).length >= 3);
  if (!good.length) return { state: "none" };
  if (new Set(good.map((x) => vk(x.ko))).size > 1 || new Set(good.map((x) => vk(x.en))).size > 1) return { state: "check", cand: good.slice(0, 4) };
  const g = good.find((x) => x.cover) || good[0];
  return { state: "ok", ko: g.ko, en: g.en, cover: g.cover, tmdb: g.id };
}
async function videoRun(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const tok = String(req.headers["x-meta-token"] || ""), url = (process.env.SUPABASE_URL || "").trim(), pk = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim(), tm = (process.env.TMDB_TOKEN || "").trim();
  if (!tok || !url || !pk || !tm) return res.status(200).json({ error: "off" });
  const rpc = async (fn, body) => { const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: pk, "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(fn + r.status); return r.json(); };
  let list; try { list = await rpc("video_next", { p_tok: tok, p_n: Math.min(Number(req.query.n) || 40, 60) }); } catch { return res.status(200).json({ error: "next" }); }
  const out = [], one = async (v) => {
    try {
      const r = await fetch(`https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(v.title)}&language=ko-KR&include_adult=false&page=1`, { headers: { Authorization: `Bearer ${tm}`, accept: "application/json" } });
      out.push({ k: v.k, title: v.title, ...(r.ok ? videoPair(v.title, (await r.json()).results) : { state: "err" }) });
    } catch { out.push({ k: v.k, title: v.title, state: "err" }); }
  };
  for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(one));
  let put = 0; try { put = out.length ? await rpc("video_put", { p_tok: tok, p_rows: out }) : 0; } catch { return res.status(200).json({ error: "put", n: out.length }); }
  return res.status(200).json({ n: out.length, put });
}
