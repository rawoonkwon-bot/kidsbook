// 제목으로 책 찾기 (바코드로 못 찾은 책의 표지·쪽수를 다른 판에서 빌려 오기)
// 카카오(한글책) + Open Library + Google Books 에 동시에 물어서 후보를 합쳐 돌려줌
const https = (u) => (u || "").replace(/^http:\/\//, "https://");
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error("timeout")), ms))]);

async function kakao(q, key, size = 10, title = false) { // v315: 보통은 제목·저자·출판사 모두에서 찾기
  if (!key) return [];
  const r = await fetch(`https://dapi.kakao.com/v3/search/book?${title ? "target=title&" : ""}size=${size}&query=${encodeURIComponent(q)}`,
    { headers: { Authorization: `KakaoAK ${key}` } });
  if (!r.ok) return [];
  return ((await r.json()).documents || []).map((d) => ({
    title: d.title, authors: d.authors || [], publisher: d.publisher || "", cover: https(d.thumbnail), pages: null, source: "카카오",
    isbn: (String(d.isbn || "").split(" ").find((x) => x.length === 13) || ""),
  }));
}
async function openLibrary(q) {
  const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=10&fields=title,author_name,publisher,cover_i,number_of_pages_median,isbn`);
  if (!r.ok) return [];
  return ((await r.json()).docs || []).map((d) => ({
    title: d.title, authors: (d.author_name || []).slice(0, 2), publisher: d.publisher?.[0] || "",
    cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : "", pages: d.number_of_pages_median || null, source: "Open Library",
    isbn: (d.isbn || []).find((x) => /^97[89]\d{10}$/.test(x)) || "",
  }));
}
// 알라딘 상품 검색 (외국도서 포함) — 카카오·Google·Open Library에 없는 새 원서도 잡히게 (v314)
async function aladin(q, key) {
  if (!key) return [];
  const r = await fetch(`https://www.aladin.co.kr/ttb/api/ItemSearch.aspx?ttbkey=${key}&Query=${encodeURIComponent(q)}&QueryType=Keyword&SearchTarget=All&MaxResults=10&start=1&output=js&Version=20131101&Cover=Big`);
  if (!r.ok) return [];
  const text = (await r.text()).trim().replace(/;$/, "");
  return ((JSON.parse(text).item) || []).map((it) => ({
    title: it.title, authors: it.author ? [it.author.replace(/\s*\([^)]*\)/g, "").split(",")[0].trim()] : [], publisher: it.publisher || "",
    cover: https(it.cover), pages: it.subInfo?.itemPage || null, source: "알라딘",
    isbn: /^97[89]\d{10}$/.test(it.isbn13 || "") ? it.isbn13 : "",
  }));
}
// 엉뚱한 결과 거르기 (v314): 찾는 말의 낱말이 제목·지은이·출판사에 절반 넘게 들어 있어야 보여 줌 (v315: 출판사 포함)
const STOP = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "with"]);
const words = (t) => String(t || "").toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, " ").split(/[^0-9a-z가-힣]+/).filter((w) => w && !STOP.has(w));
function relevant(q, b) {
  const qw = words(q); if (!qw.length || /^[\d\s-]+$/.test(q)) return true; // 숫자(ISBN)로 찾을 때는 거르지 않음
  const hay = words(`${b.title} ${(b.authors || []).join(" ")} ${b.publisher || ""}`), set = new Set(hay), flat = hay.join("");
  const hit = qw.filter((w) => set.has(w) || (w.length >= 2 && /[가-힣]/.test(w) && flat.includes(w))).length;
  return hit / qw.length >= 0.6;
}
async function google(q) {
  const r = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=10&printType=books`);
  if (!r.ok) return [];
  return ((await r.json()).items || []).map(({ volumeInfo: v = {} }) => ({
    title: v.subtitle ? `${v.title}: ${v.subtitle}` : v.title, authors: v.authors || [], publisher: v.publisher || "",
    cover: https(v.imageLinks?.thumbnail || ""), pages: v.pageCount || null, source: "Google Books",
    isbn: (v.industryIdentifiers || []).find((x) => x.type === "ISBN_13")?.identifier || "",
  }));
}

export default async function handler(req, res) {
  const q = String(req.query.q || "").trim().slice(0, 100);
  if (q.length < 2) return res.status(400).json({ error: "short query" });
  const key = (process.env.KAKAO_REST_KEY || "").trim(), akey = (process.env.ALADIN_TTB_KEY || "").trim();
  // 카카오만 (예: /api/search?q=변신&src=kakao&pub=민음사) — 다른 곳에는 묻지 않음
  if (req.query.src === "kakao") {
    const pub = String(req.query.pub || "").trim().slice(0, 30);
    let list = await withTimeout(kakao(q, key, 50, true), 5000).catch(() => []);
    if (pub) list = list.filter((b) => b.publisher.includes(pub));
    res.setHeader("Cache-Control", "public, s-maxage=86400");
    return res.status(200).json({ results: list.slice(0, 20) });
  }
  const korean = /[가-힣]/.test(q);
  const jobs = korean ? [kakao(q, key), aladin(q, akey), openLibrary(q), google(q)] : [google(q), aladin(q, akey), openLibrary(q), kakao(q, key)];
  const lists = await Promise.all(jobs.map((p) => withTimeout(p, 5000).catch(() => [])));
  const seen = new Set(), out = [];
  for (const list of lists) for (const b of list) {
    if (!b.title || !relevant(q, b)) continue;
    const k = b.isbn || `${b.title.toLowerCase()}|${b.publisher}|${b.pages || ""}`; // v315: 같은 제목이라도 출판사·판이 다르면 따로 보여 줌
    if (seen.has(k)) { // v464: 같은 책이 다른 곳에도 있으면 빠진 쪽수·표지를 그쪽 것으로 채움
      const o = b.isbn && out.find((x) => x.isbn === b.isbn);
      if (o) { if (!o.pages && b.pages) o.pages = b.pages; if (!o.cover && b.cover) o.cover = b.cover; }
      continue;
    }
    seen.add(k); out.push(b);
  }
  // 표지와 쪽수가 둘 다 있는 후보를 앞으로
  out.sort((a, b) => (!!b.cover + !!b.pages) - (!!a.cover + !!a.pages));
  res.setHeader("Cache-Control", "public, s-maxage=86400");
  return res.status(200).json({ results: out.slice(0, 20) });
}
