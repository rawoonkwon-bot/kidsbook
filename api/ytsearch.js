// v453: 흘려듣기 — 이름으로 유튜브 영상 찾기 (YouTube Data API, 열쇠 YT_API_KEY는 Vercel 환경변수에만)
// 하루 무료 한도가 검색 100번쯤이라, 앱에서 [유튜브에서 찾기]를 눌렀을 때만 부르고 같은 검색어는 이틀 동안 CDN에 기억해 둬요.
const OK_HOST = /(^|\.)bananabookcode\.com$|(^|\.)vercel\.app$|^localhost$/;

export default async function handler(req, res) {
  const q = String(req.query.q || "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (q.length < 2) return res.status(400).json({ error: "short query" });
  try { // 다른 사이트에서 한도를 써 버리지 않게, 우리 앱에서 부른 것만
    const ref = req.headers.referer || req.headers.origin || "";
    if (ref && !OK_HOST.test(new URL(ref).hostname)) return res.status(403).json({ error: "forbidden" });
  } catch { return res.status(403).json({ error: "forbidden" }); }
  const key = (process.env.YT_API_KEY || "").trim();
  if (!key) return res.status(200).json({ results: [], error: "no key" });
  if (req.query.ch) { // v494: 채널 대표 사진 (친구들이 보는 영상에 그림이 없을 때) — 같은 이름은 일주일 기억
    try {
      const r = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=1&safeSearch=strict&q=${encodeURIComponent(q)}&key=${encodeURIComponent(key)}`);
      if (!r.ok) return res.status(200).json({ channel: null, error: `yt ${r.status}` });
      const x = ((await r.json()).items || [])[0];
      const th = x?.snippet?.thumbnails || {};
      res.setHeader("Cache-Control", "public, s-maxage=604800, stale-while-revalidate=1209600");
      return res.status(200).json({ channel: x ? { title: unent(x.snippet?.title || "").slice(0, 100), cover: (th.medium || th.high || th.default || {}).url || "" } : null });
    } catch { return res.status(200).json({ channel: null, error: "fail" }); }
  }
  try {
    const u = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=8&safeSearch=strict&q=${encodeURIComponent(q)}&key=${encodeURIComponent(key)}`;
    const r = await fetch(u);
    if (!r.ok) {
      let reason = "";
      try { reason = (await r.json())?.error?.errors?.[0]?.reason || ""; } catch {}
      return res.status(200).json({ results: [], error: /quota/i.test(reason) ? "quota" : `yt ${r.status}` });
    }
    const list = ((await r.json()).items || [])
      .filter((x) => x.id?.videoId)
      .map((x) => ({
        id: x.id.videoId,
        title: unent(x.snippet?.title || "").slice(0, 200),
        channel: unent(x.snippet?.channelTitle || "").slice(0, 100),
        cover: x.snippet?.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${x.id.videoId}/mqdefault.jpg`,
      }));
    res.setHeader("Cache-Control", "public, s-maxage=172800, stale-while-revalidate=604800");
    return res.status(200).json({ results: list });
  } catch {
    return res.status(200).json({ results: [], error: "fail" });
  }
}
const unent = (s) => s.replace(/&(amp|quot|#39|lt|gt);/g, (m, k) => ({ amp: "&", quot: '"', "#39": "'", lt: "<", gt: ">" })[k]);
