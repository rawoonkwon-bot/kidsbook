// 과일 친구 키우기 (스탬프 50개 = 친구 한 명, 10개마다 한 단계)
// fruitSvg(kind, stage 0~4, lap) → SVG 문자열. lap: 0 기본, 1 왕관, 2 학사모, 3 우주 헬멧, 4+ 파티(고깔모자·색종이, v502 — 예전 황금 대신)
export const FRUITS = [
  { k: "banana", name: "바나나" }, { k: "apple", name: "사과" }, { k: "grape", name: "포도" },
  { k: "strawberry", name: "딸기" }, { k: "watermelon", name: "수박" }, { k: "pear", name: "배" },
  { k: "lemon", name: "레몬" }, { k: "cherry", name: "체리" }, { k: "tangerine", name: "오렌지" }, { k: "peach", name: "복숭아" },
];
export const STAGES = ["씨앗", "새싹", "아기 열매", "익는 중", "다 자랐어요"];
export const LAPS = ["", "왕관", "학사모", "우주 헬멧", "황금"];
const INK = "#1E1E1E", LEAF = "#3FA34D", STEM = "#7A5A3A", GOLD = "#E8B12A";
const BABY = "#A8D06A";
// 친구마다: 익은 색, 익는 중 색, 몸 그리기(col), 얼굴 자리, 머리 위 높이
const C = {
  banana: { pose: "wide", c: "#FFC21A", m: "#E4DA5A", top: 28, fx: 45, fy: 62, glasses: true,
    body: (c) => `<path d="M49 32 Q49 24 53 20" fill="none" stroke="${STEM}" stroke-width="3" stroke-linecap="round"/><path d="M48 32 Q22 64 36 98 Q48 106 58 98 Q42 70 62 40 Q57 29 48 32 Z" fill="${c}"/>` },
  apple: { mouth: "o", pose: "wave", c: "#F04E37", m: "#F2A65A", top: 34, fx: 50, fy: 62,
    body: (c) => `<path d="M50 40 Q50 30 54 25" fill="none" stroke="${STEM}" stroke-width="3" stroke-linecap="round"/><path d="M54 30 Q66 20 71 30 Q62 36 54 32 Z" fill="${LEAF}"/><path d="M41 41 Q20 33 22 61 Q26 91 50 89 Q74 91 78 61 Q80 33 59 41 Q50 44 41 41 Z" fill="${c}"/>` },
  grape: { mouth: "w", pose: "hips", curve: true, c: "#3A4FB8", m: "#8E7FD0", top: 32, fx: 50, fy: 60,
    body: (c) => `<path d="M50 38 Q50 30 54 26" fill="none" stroke="${STEM}" stroke-width="3" stroke-linecap="round"/><g fill="${c}"><circle cx="40" cy="46" r="11"/><circle cx="60" cy="46" r="11"/><circle cx="31" cy="62" r="10.5"/><circle cx="50" cy="62" r="11.5"/><circle cx="69" cy="61" r="10.5"/><circle cx="40" cy="78" r="10.5"/><circle cx="60" cy="78" r="10.5"/><circle cx="50" cy="92" r="9"/></g>` },
  strawberry: { mouth: "dot", pose: "chev", cy: 21, c: "#F2556F", m: "#F5A0AC", top: 32, fx: 50, fy: 60,
    body: (c) => `<path d="M23 42 Q50 34 77 42 Q79 72 50 96 Q21 72 23 42 Z" fill="${c}"/><path d="M30 42 Q38 28 50 38 Q62 28 70 42 Q50 37 30 42 Z" fill="${LEAF}"/><g fill="#FFE7A8"><circle cx="34" cy="56" r="1.6"/><circle cx="66" cy="56" r="1.6"/><circle cx="40" cy="78" r="1.6"/><circle cx="60" cy="78" r="1.6"/><circle cx="50" cy="86" r="1.6"/></g>` },
  watermelon: { mouth: "grin", pose: "down", c: "#F25A5A", m: "#F59A8A", top: 32, fx: 50, fy: 62,
    body: (c) => `<circle cx="50" cy="64" r="31" fill="#3FA34D"/><circle cx="50" cy="64" r="25" fill="${c}"/><g fill="${INK}"><ellipse cx="38" cy="78" rx="1.4" ry="2.4"/><ellipse cx="62" cy="78" rx="1.4" ry="2.4"/><ellipse cx="50" cy="84" rx="1.4" ry="2.4"/></g>` },
  peach: { pose: "wide", c: "#FF9DB0", m: "#FFC2A8", top: 34, fx: 50, fy: 64,
    body: (c) => `<path d="M52 38 Q64 26 72 36 Q62 42 52 40 Z" fill="${LEAF}"/><path d="M50 40 Q24 36 24 64 Q26 92 50 92 Q74 92 76 64 Q76 36 50 40 Z" fill="${c}"/><path d="M50 42 Q44 64 50 90" fill="none" stroke="#F07C96" stroke-width="2"/>` },
  tangerine: { mouth: "open", pose: "hips", c: "#FF7A1A", m: "#F2B25A", top: 34, fx: 50, fy: 64,
    body: (c) => `<path d="M50 40 Q50 34 53 30" fill="none" stroke="${STEM}" stroke-width="3" stroke-linecap="round"/><path d="M52 34 Q64 24 69 33 Q60 38 52 36 Z" fill="${LEAF}"/><circle cx="50" cy="66" r="27" fill="${c}"/>` },
  cherry: { pose: "down", c: "#D62B4A", m: "#F07C86", top: 30, fx: 50, fy: 72, two: true,
    body: (c) => `<path d="M50 32 Q42 50 35 62 M50 32 Q58 50 65 62" fill="none" stroke="${LEAF}" stroke-width="3" stroke-linecap="round"/><path d="M50 32 Q62 24 68 32 Q58 36 50 34 Z" fill="${LEAF}"/><circle cx="34" cy="76" r="16" fill="${c}"/><circle cx="66" cy="76" r="16" fill="${c}"/>` },
  pineapple: { c: "#F7C63A", m: "#D8D85A", top: 24, fx: 50, fy: 64,
    body: (c) => `<path d="M38 42 L33 22 L44 34 L50 16 L56 34 L67 22 L62 42 Z" fill="${LEAF}"/><ellipse cx="50" cy="68" rx="24" ry="28" fill="${c}"/><g stroke="#D69A1E" stroke-width="1.6" fill="none"><path d="M32 54 L64 90 M30 70 L50 92 M40 42 L70 76 M68 54 L36 90 M70 70 L50 92 M60 42 L30 76"/></g>` },
  lemon: { mouth: "flat", pose: "wave", c: "#FFE13A", m: "#D8E06A", top: 34, fx: 50, fy: 64,
    body: (c) => `<path d="M53 36 Q66 26 72 35 Q62 41 53 39 Z" fill="${LEAF}"/><path d="M50 38 Q46 34 47 30 Q52 32 52 38 Q74 40 80 62 Q84 68 80 72 Q72 92 50 92 Q28 92 20 72 Q16 68 20 62 Q26 40 50 38 Z" fill="${c}"/>` },
  pear: { mouth: "dot", tiny: true, pose: "chev", c: "#7DB23A", m: "#B9D46A", top: 32, fx: 50, fy: 62, small: true,
    body: (c) => `<path d="M49 36 Q50 28 45 23" fill="none" stroke="#2B2B2B" stroke-width="5" stroke-linecap="round"/><path d="M50 34 Q40 34 39 46 Q38 54 30 62 Q18 74 22 88 Q28 101 50 101 Q72 101 78 88 Q82 74 70 62 Q62 54 61 46 Q60 34 50 34 Z" fill="${c}"/><g fill="#2E4A12" opacity=".6"><circle cx="69" cy="86" r="1.3"/><circle cx="66" cy="91" r="1.3"/><circle cx="72" cy="80" r="1.1"/></g>` },
  kiwi: { c: "#9BCB3C", m: "#C2D87A", top: 34, fx: 50, fy: 62,
    body: (c) => `<ellipse cx="50" cy="66" rx="29" ry="27" fill="#7A5A33"/><ellipse cx="50" cy="66" rx="24" ry="22" fill="${c}"/><ellipse cx="50" cy="72" rx="7" ry="5" fill="#F4F0C8"/>` },
};
// 입 모양도 친구마다 달라요 (smile 웃음 · o 동그란 입 · w 고양이 입 · dot 콕 · grin 활짝 · flat 일자 · open 아 벌린 입)
const mouthOf = (x, y, s, m) => {
  const st = `fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
  if (m === "o") return `<ellipse cx="${x}" cy="${y + 11 * s}" rx="${2.4 * s}" ry="${3 * s}" fill="${INK}"/>`;
  if (m === "w") return `<path d="M${x - 5 * s} ${y + 9 * s} Q${x - 2.5 * s} ${y + 13 * s} ${x} ${y + 9.5 * s} Q${x + 2.5 * s} ${y + 13 * s} ${x + 5 * s} ${y + 9 * s}" ${st}/>`;
  if (m === "dot") return `<circle cx="${x + 1}" cy="${y + 10 * s}" r="${1.4 * s}" fill="${INK}"/>`;
  if (m === "flat") return `<path d="M${x - 3.5 * s} ${y + 11 * s} L${x + 3.5 * s} ${y + 11 * s}" ${st}/>`;
  if (m === "grin") return `<path d="M${x - 6 * s} ${y + 8 * s} Q${x} ${y + 17 * s} ${x + 6 * s} ${y + 8 * s} Z" fill="${INK}"/><path d="M${x - 3 * s} ${y + 12.5 * s} Q${x} ${y + 10 * s} ${x + 3 * s} ${y + 12.5 * s} Q${x} ${y + 15 * s} ${x - 3 * s} ${y + 12.5 * s} Z" fill="#F27A8A"/>`;
  if (m === "open") return `<path d="M${x - 4 * s} ${y + 9 * s} Q${x} ${y + 16 * s} ${x + 4 * s} ${y + 9 * s} Z" fill="${INK}"/>`;
  return `<path d="M${x - 4 * s} ${y + 9 * s} Q${x} ${y + 14 * s} ${x + 4 * s} ${y + 9 * s}" ${st}/>`;
};
const face = (x, y, glasses, small = false, m = "smile", tiny = false) => {
  const s = small ? 0.8 : 1, d = 6 * s, r = tiny ? 1.6 : 2.2 * s;
  const eyes = glasses
    ? `<circle cx="${x - d}" cy="${y}" r="${5 * s}" fill="none" stroke="${INK}" stroke-width="1.8"/><circle cx="${x + d}" cy="${y - 1.5}" r="${5 * s}" fill="none" stroke="${INK}" stroke-width="1.8"/><line x1="${x - d + 5 * s}" y1="${y - 0.5}" x2="${x + d - 5 * s}" y2="${y - 1}" stroke="${INK}" stroke-width="1.8"/><circle cx="${x - d}" cy="${y}" r="1.5" fill="${INK}"/><circle cx="${x + d}" cy="${y - 1.5}" r="1.5" fill="${INK}"/>`
    : `<circle cx="${x - d}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + d}" cy="${y}" r="${r}" fill="${INK}"/>`;
  return eyes + mouthOf(x, y, s, m);
};
// 손 모양: 친구마다 달라요 (wide 활짝 · wave 한 손 인사 · hips 허리에 손 · down 내림 · chev 앞으로 모은 손)
const pose = (f, stage) => {
  const st = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (f.pose === "wide" || stage < 4 && f.pose !== "chev") return f.pose === "wide" || stage < 4 ? (f.pose === "wide" ? arms(stage) : st("M30 76 L22 86 M70 76 L78 86")) : "";
  if (f.pose === "wave") return st("M30 74 L20 88 M70 68 L83 58 L80 45");
  if (f.pose === "hips") return f.curve ? st("M30 64 Q12 70 26 84 M70 64 Q88 70 74 84") : st("M30 64 L17 73 L27 84 M70 64 L83 73 L73 84");
  if (f.pose === "down") return st("M30 72 L19 89 M70 72 L81 89");
  return "";
};
// 앞으로 모은 손: A 작고 가는 「> <」 / B 몸 앞으로 둥글게 감싼 팔
const chev = (f) => { if (f.pose !== "chev") return ""; const x = f.fx, y = f.fy + (f.cy || 15);
  if (f.hug) return `<path d="M${x - 22} ${y - 6} Q${x - 20} ${y + 6} ${x - 7} ${y + 3} M${x + 22} ${y - 6} Q${x + 20} ${y + 6} ${x + 7} ${y + 3}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
  return `<path d="M${x - 11} ${y - 3} L${x - 7} ${y} L${x - 11} ${y + 3} M${x + 11} ${y - 3} L${x + 7} ${y} L${x + 11} ${y + 3}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`; };
const arms = (stage) => {
  const p = stage >= 4 ? "M30 66 L14 44 L10 47 M70 66 L86 44 L90 47"
    : stage === 3 ? "M28 72 L14 62 L12 66 M72 72 L86 62 L88 66"
    : "M30 76 L22 86 M70 76 L78 86";
  return `<path d="${p}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
};
const acc = (lap, top) => {
  if (lap === 1) return `<path d="M36 ${top} L38 ${top - 14} L44 ${top - 6} L50 ${top - 18} L56 ${top - 6} L62 ${top - 14} L64 ${top} Z" fill="#F0B323"/><circle cx="50" cy="${top - 18}" r="2.4" fill="#F04E37"/><circle cx="38" cy="${top - 14}" r="2" fill="#3A4FB8"/><circle cx="62" cy="${top - 14}" r="2" fill="#3A4FB8"/>`;
  if (lap === 2) return `<path d="M26 ${top - 10} L50 ${top - 19} L74 ${top - 10} L50 ${top - 1} Z" fill="${INK}"/><path d="M38 ${top - 5} L38 ${top + 3} Q50 ${top + 7} 62 ${top + 3} L62 ${top - 5} L50 ${top - 1} Z" fill="#2E2E2E"/><path d="M72 ${top - 10} L74 ${top + 6}" stroke="#F0B323" stroke-width="2" stroke-linecap="round"/><path d="M70 ${top + 6} L78 ${top + 6} L74 ${top + 14} Z" fill="#F0B323"/>`;
  if (lap === 3) return "";
  return "";
};
const helmet = `<circle cx="50" cy="64" r="44" fill="#DCEFFA" fill-opacity=".55" stroke="#9AB8CC" stroke-width="2.5"/><path d="M20 46 Q30 30 46 26" fill="none" stroke="#FFF" stroke-width="4" stroke-linecap="round"/><line x1="50" y1="20" x2="50" y2="10" stroke="#9AB8CC" stroke-width="2.5"/><circle cx="50" cy="8" r="4" fill="#F04E37"/>`;
const glow = `<circle cx="50" cy="62" r="46" fill="#FFF6D2"/><circle cx="50" cy="62" r="36" fill="#FFECA3"/><g fill="#F7B500"><path d="M84 18 l3 6.4 l7 0.9 l-5.1 4.8 l1.3 7 l-6.2 -3.5 l-6.2 3.5 l1.3 -7 l-5.1 -4.8 l7 -0.9 z"/><path d="M14 80 l2.4 5 l5.4 0.7 l-4 3.7 l1 5.4 l-4.8 -2.7 l-4.8 2.7 l1 -5.4 l-4 -3.7 l5.4 -0.7 z"/></g><path d="M16 26 Q17 33 24 34 Q17 35 16 42 Q15 35 8 34 Q15 33 16 26 Z" fill="#FFF" stroke="#F7C948" stroke-width="1.4"/>`;

const party = (top) => `<path d="M42 ${top + 1} L50 ${top - 19} L58 ${top + 1} Z" fill="#E98A8A"/><path d="M44.6 ${top - 5} L55.4 ${top - 5}" stroke="#FFF3E0" stroke-width="2.2"/><circle cx="50" cy="${top - 20}" r="2.6" fill="#F4C766"/>`; // v501: 작고 차분한 고깔모자
const confetti = `<g><rect x="12" y="20" width="5" height="9" rx="1.5" fill="#5AA6E0" transform="rotate(-25 14 24)"/><rect x="84" y="26" width="5" height="9" rx="1.5" fill="#F7B23B" transform="rotate(30 86 30)"/><rect x="8" y="58" width="4" height="8" rx="1.5" fill="#7CC46A" transform="rotate(15 10 62)"/><rect x="88" y="62" width="4" height="8" rx="1.5" fill="#F26B9A" transform="rotate(-20 90 66)"/><circle cx="22" cy="40" r="2.4" fill="#F26B9A"/><circle cx="80" cy="46" r="2.4" fill="#5AA6E0"/></g>`;
export function fruitSvg(kind, stage = 4, lap = 0, cls = "fruit") {
  const f = C[kind] || C.banana, fest = lap >= 4;
  let g = "";
  if (stage <= 1) { // 씨앗 · 새싹 (어느 친구든 같은 모양, 씨앗 색만 달라요)
    g += `<path d="M28 100 Q50 94 72 100" fill="none" stroke="#C9B89A" stroke-width="3" stroke-linecap="round"/>`;
    if (stage === 1) g += `<path d="M50 84 Q49 70 51 62" fill="none" stroke="#6AB46A" stroke-width="3.4" stroke-linecap="round"/><path d="M51 66 Q36 54 30 64 Q40 72 51 68 Z" fill="${LEAF}"/><path d="M51 63 Q64 50 71 60 Q62 69 51 65 Z" fill="${LEAF}"/>`;
    g += `<ellipse cx="50" cy="88" rx="${stage ? 13 : 11}" ry="${stage ? 11 : 13}" fill="#B98552"/>${face(50, 86, false, true)}`;
    if (stage === 1) g += `<path d="M38 88 L30 96 M62 88 L70 96" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
  } else {
    const s = stage === 2 ? 0.62 : stage === 3 ? 0.82 : 1;
    const col = stage === 2 ? BABY : stage === 3 ? f.m : f.c;
    g += `<path d="M24 102 Q50 96 76 102" fill="none" stroke="#C9B89A" stroke-width="3" stroke-linecap="round"/>`;
    g += `<g transform="translate(50 100) scale(${s}) translate(-50 -100)">${pose(f, stage)}${f.body(col)}${chev(f)}`;
    g += f.two ? face(34, 74, false, true) + face(66, 74, false, true) : face(f.fx, f.fy, f.glasses && stage === 4, !!f.small, stage >= 3 ? f.mouth : "smile", !!f.tiny);
    if (lap === 3) g += helmet; else if (fest) g += party(f.top); else g += acc(lap, f.top);
    g += `</g>`;
  }
  return `<svg class="${cls}" viewBox="0 0 100 110" aria-hidden="true">${g}</svg>`;
}
// 스탬프 개수 → 지금 키우는 친구와 다 키운 친구들 (50개째에 과수원으로 가고, 51번째부터 새 친구)
export const STEP = [0, 11, 21, 31, 41]; // 씨앗 0~10 · 새싹 11~20 · 아기 열매 21~30 · 익는 중 31~40 · 다 자람 41~50, 50개째에 과수원으로
export function fruitState(n, per = 50) {
  const idx = n === 0 ? 0 : Math.floor((n - 1) / per), on = n - idx * per;
  let stage = 0; while (stage < 4 && on >= STEP[stage + 1]) stage++;
  const cur = { idx, kind: FRUITS[idx % FRUITS.length], lap: Math.floor(idx / FRUITS.length), stage, on, toNext: stage < 4 ? STEP[stage + 1] - on : per - on };
  const grown = Array.from({ length: Math.floor(n / per) }, (_, i) => ({ idx: i, kind: FRUITS[i % FRUITS.length], lap: Math.floor(i / FRUITS.length) }));
  return { cur, grown };
}
// 한줄평 꽃밭 (꽃 = 한줄평, 나비 = 받은 하트) · 한줄평 배지
export const FLOWER_COLORS = ["#F7A1C4", "#FFB347", "#B59CFF", "#FF7B7B", "#7EC8F7"];
export const BUTTERFLY_COLORS = ["#FF9F43", "#A29BFE", "#74B9FF"];
export function flowerSvg(c, H = 52, lean = 0, cls = "fl") {
  const pet = [0, 72, 144, 216, 288].map((a) => `<ellipse cx="20" cy="11" rx="5.5" ry="8" fill="${c}" transform="rotate(${a} 20 19)"/>`).join("");
  const side = H % 4 ? -1 : 1;
  const leaf = `<path d="M20 ${H - 12} Q${20 + side * 8} ${H - 18} ${20 + side * 11} ${H - 14} Q${20 + side * 6} ${H - 9} 20 ${H - 11}Z" fill="#5BB05E"/>`;
  const leaf2 = H > 55 ? `<path d="M20 ${H - 26} Q${20 - side * 8} ${H - 32} ${20 - side * 10} ${H - 28} Q${20 - side * 5} ${H - 23} 20 ${H - 25}Z" fill="#6CC46F"/>` : "";
  return `<svg class="${cls}" viewBox="0 0 40 ${H}" style="--h:${H}" aria-hidden="true"><path d="M20 ${H} Q${20 + lean} ${(H + 26) / 2} 20 26" stroke="#4E9A4E" stroke-width="2.2" fill="none" stroke-linecap="round"/>${leaf}${leaf2}${pet}<circle cx="20" cy="19" r="4.2" fill="#FFD23F"/></svg>`;
}
export function butterflySvg(c, cls = "bf") {
  return `<svg class="${cls}" viewBox="0 0 40 34" aria-hidden="true"><path d="M20 17 Q8 2 4 10 Q2 18 18 18Z" fill="${c}"/><path d="M20 17 Q32 2 36 10 Q38 18 22 18Z" fill="${c}"/><path d="M19 18 Q10 30 8 25 Q8 20 19 19Z" fill="${c}" opacity=".8"/><path d="M21 18 Q30 30 32 25 Q32 20 21 19Z" fill="${c}" opacity=".8"/><path d="M20 10 L20 26" stroke="#3A2A1E" stroke-width="2" stroke-linecap="round"/></svg>`;
}
const BADGE_INNER = {
  pencil: `<g transform="rotate(-35 24 22)"><rect x="19" y="8" width="10" height="20" rx="1.5" fill="#FFC21A"/><rect x="19" y="5" width="10" height="5" rx="1.5" fill="#F7A1C4"/><path d="M19 28 L24 36 L29 28Z" fill="#F2D9B0"/><path d="M22.5 33.5 L24 36 L25.5 33.5Z" fill="${INK}"/></g>`,
  bubble: (n, col) => `<path d="M11 12 h26 a4 4 0 0 1 4 4 v11 a4 4 0 0 1 -4 4 h-14 l-6 5 v-5 h-6 a4 4 0 0 1 -4 -4 v-11 a4 4 0 0 1 4 -4z" fill="${col}" stroke="${INK}" stroke-width="1.6"/><text x="24" y="26.5" text-anchor="middle" font-size="11" font-weight="800" fill="${INK}" font-family="sans-serif">${n}</text>`,
  heart: (n, col) => `<path d="M24 34 C14 27 10 22 10 17 C10 12.5 13.5 10 17 10 C20 10 22.5 12 24 14.5 C25.5 12 28 10 31 10 C34.5 10 38 12.5 38 17 C38 22 34 27 24 34Z" fill="${col}"/><circle cx="20.8" cy="19" r="1.3" fill="${INK}"/><circle cx="27.2" cy="19" r="1.3" fill="${INK}"/><path d="M22 21.6 Q24 23.4 26 21.6" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/><rect x="30" y="28" width="14" height="10" rx="5" fill="#fff" stroke="${INK}" stroke-width="1.2"/><text x="37" y="35.6" text-anchor="middle" font-size="7.5" font-weight="800" fill="${INK}" font-family="sans-serif">${n}</text>`,
};
export const BADGES = [
  { k: "n1", t: "첫 한줄평", goal: 1, of: "notes", g: () => BADGE_INNER.pencil },
  { k: "n10", t: "한줄평 10개", goal: 10, of: "notes", g: () => BADGE_INNER.bubble("10", "#fff") },
  { k: "n50", t: "한줄평 50개", goal: 50, of: "notes", g: () => BADGE_INNER.bubble("50", "#FFF3C4") },
  { k: "h10", t: "하트 10개", goal: 10, of: "hearts", g: () => BADGE_INNER.heart("10", "#FF9DB0") },
  { k: "h50", t: "하트 50개", goal: 50, of: "hearts", g: () => BADGE_INNER.heart("50", "#E8536A") },
];
export function medalSvg(inner, on = true, cls = "md") {
  return `<svg class="${cls}" viewBox="0 0 48 52" aria-hidden="true"><path d="M16 38 L12 51 L19 47 L24 52 L26 40Z" fill="${on ? "#E8708A" : "#D8D2C8"}"/><path d="M32 38 L36 51 L29 47 L24 52 L22 40Z" fill="${on ? "#74A9E8" : "#CFC9BF"}"/><circle cx="24" cy="22" r="19" fill="${on ? "#FFE48A" : "#ECE8E0"}" stroke="${on ? "#DDBB4E" : "#CFCAC0"}" stroke-width="2.5"/><g${on ? "" : ' opacity=".45"'}>${inner}</g></svg>`;
}
