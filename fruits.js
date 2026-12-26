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
// v654: 한줄평 100송이 꽃다발 — 꽃·잎·포장지·리본은 대장님이 준 그림을 선으로 옮긴 것 (400 격자, 앱과 같은 색)
// 한 송이 = 한줄평 하나. 완성 그림으로 바꿔치기하지 않고 꽃머리를 N개 그대로 그려요.
const ART = {"flower-apricot":[["#F3A25A","M125 360c0 0-4 0-7-1c-10-2-22-8-31-17c-11-11-18-24-20-39c0-5 1-17 3-24c3-8 11-22 16-27c1-1 2-2 2-2c0-1-2-2-5-2c-29-5-49-25-53-52c-2-11 0-26 5-38c3-8 9-16 18-24c9-9 14-12 25-17c8-3 8-3 22-3c15 1 18 1 29 5c2 1 4 1 4 1c0 0 0-2-1-5c-2-11 0-26 5-37c8-16 24-30 41-35c38-12 78 7 87 40c3 11 2 27-1 37c-1 1-2 3-1 3c0 0 4-1 8-3c11-6 15-6 29-6c14 0 20 1 31 6c17 9 31 24 36 42c5 16 3 37-7 51c-6 9-11 16-16 19c-7 5-20 11-27 13c-4 1-6 2-7 2c0 0 2 3 4 5c12 13 16 23 17 39c1 21-8 39-27 54c-13 10-32 15-50 13c-13-2-20-4-30-11c-9-6-17-14-22-21c-2-3-4-6-4-6c-1 0-3 4-6 8c-15 22-35 33-58 33c-4 0-8 0-9-1z"],["#FBECBE",[197,208,49]]],"flower-blue":[["#83A2EB","M259 359c-7-1-17-3-22-5c-13-6-29-21-35-33c-1-2-2-3-2-3c0 0-2 3-4 6c-10 15-26 28-41 32c-13 4-24 4-38 0c-21-6-41-25-46-45c-2-8-2-22 0-29c3-12 7-19 15-30c2-2 4-4 4-4c0 0-5-1-9-2c-34-7-55-35-51-68c3-19 9-31 23-46c10-9 17-13 28-17c5-1 8-1 19-1c13 0 14 0 22 2c4 2 8 3 8 3c0-1 0-3 0-5c-1-7-1-19 0-25c5-20 24-40 47-46c12-3 32-3 45 1c18 5 31 16 39 32c4 9 5 14 5 25c0 7 0 10-2 15c-1 3-2 6-2 7c0 0 2-1 3-2c15-9 35-11 55-6c23 6 43 25 49 49c2 10 2 25 0 33c-4 14-14 29-25 37c-7 5-18 10-26 12c-2 1-4 1-5 1c0 1 1 2 4 5c13 14 20 34 18 51c-2 15-7 26-18 37c-13 14-38 22-58 19z"],["#FBECC5",[198,207,50]]],"flower-ivory":[["#FAEDCD","M248 363c-10-2-24-9-32-16c-7-5-11-11-15-19c-2-3-4-6-4-6c-1 0-1 1-2 2c-2 3-10 14-15 18c-7 7-18 14-30 18c-7 2-26 2-34 0c-9-3-24-11-29-16c-5-4-13-15-16-21c-8-17-8-36 0-53c4-7 8-14 13-19c2-2 3-4 3-4c1 0-1-1-3-1c-18-3-37-16-45-31c-8-12-10-21-9-35c0-10 2-17 7-26c9-18 22-31 38-37c21-8 35-8 58 1c1 1 2 1 3 1c0-1-1-4-1-8c-2-8-2-13 0-20c2-11 8-22 17-33c14-14 37-23 58-21c19 2 34 9 44 20c16 18 21 38 13 59c-1 4-1 7-1 7c0 0 3-1 6-3c12-6 26-8 39-6c9 1 14 2 21 6c16 8 27 20 35 39c2 4 3 15 3 21c0 17-8 35-20 48c-10 9-21 15-33 18c-3 1-6 2-7 2c0 0 1 3 5 7c10 9 15 22 15 38c1 14-2 27-10 38c-16 24-45 37-72 32z"],["#FCD167",[198,209,51]]],"flower-lavender":[["#AB92E7","M246 359c-10-3-14-5-21-9c-11-8-20-18-25-28c-1-2-3-4-3-4c-1 0-3 3-5 6c-12 20-33 34-56 36c-21 2-45-9-58-26c-4-5-9-15-10-22c-2-5-2-23 0-28c2-11 9-23 17-32c1-1 2-3 2-3c0-1-2-2-6-2c-16-4-33-14-41-26c-5-7-7-13-10-21c-1-5 0-23 1-29c4-20 21-42 40-51c17-9 35-9 55-2c2 0 4 1 4 1c0-1 0-4 0-8c-4-23 3-40 23-57c17-15 47-19 71-11c20 8 34 21 40 40c3 8 3 23 0 33c-1 3-2 6-2 7c0 0 2-1 3-1c11-7 21-10 37-9c12 0 17 1 27 6c26 12 41 35 41 61c0 14-2 24-9 35c-4 6-13 16-18 20c-8 5-21 11-30 12c-1 1-3 1-3 2c-1 0 1 3 4 6c5 6 7 8 10 14c7 12 9 29 6 42c-9 36-47 57-84 48z"],["#FCD067",[198,207,50]]],"flower-pink":[["#F38C9B","M249 361c-22-4-39-15-49-34c-6-10-5-10-11-2c-11 16-25 28-40 33c-26 8-53 2-70-16c-10-10-15-21-17-36c-2-16 4-34 16-49c7-9 8-9 7-10c0 0-3-1-7-2c-19-5-33-15-42-31c-15-27-6-65 21-87c4-3 6-4 13-8c1-1 6-3 11-4c7-3 8-3 19-3c13 0 21 2 33 7c3 2 3 1 2-3c-1-5-2-17-1-24c2-13 8-23 19-35c18-18 47-24 75-16c21 6 40 26 44 46c1 7 0 23-2 29c-1 2-1 5-1 5c0 0 2-1 5-2c21-9 48-7 66 5c11 8 23 23 27 35c8 23 2 48-17 68c-9 10-28 20-39 20c-4 0-4 1 0 6c7 8 8 10 11 16c4 9 5 15 6 25c1 21-10 42-29 55c-11 7-19 10-32 12c-9 2-11 2-18 0z"],["#FCD066",[197,208,50]]],"flower-yellow":[["#FBCD61","M249 357c-20-4-37-16-48-32c-6-9-6-9-10-3c-4 7-16 19-22 22c-6 4-17 9-22 10c-3 0-9 1-14 1c-11 0-18-2-31-8c-8-4-10-6-16-11c-9-9-14-17-18-28c-2-6-2-20-1-26c3-10 10-24 18-33c2-2 3-4 3-4c-1 0-4-1-9-2c-18-3-35-15-43-32c-5-11-7-17-6-28c0-12 2-17 7-28c8-15 22-30 36-36c17-8 35-9 53-2c3 1 6 2 6 2c0-1-1-3-1-7c-1-3-1-8-1-10c0-5 2-18 4-23c4-9 17-22 27-29c12-7 25-10 41-9c14 0 21 2 32 8c8 3 9 4 16 11c7 6 8 8 12 15c4 10 5 14 5 24c0 6 0 9-2 14c-1 4-2 8-2 8c0 1 3 0 6-2c13-7 27-10 39-9c28 4 50 21 59 46c7 22 2 46-14 64c-10 12-27 21-42 24c-1 0-2 1-2 1c0 1 2 3 4 5c12 12 17 26 17 43c0 15-3 25-13 38c-6 8-21 19-33 22c-13 5-23 6-35 4z"],["#FBECBF",[197,207,49]]],"leaf-pair":[["#88A271","M185 319c-1-1-3-3-4-4c-2-3-2-3-2-27c-1-20-1-26-2-29c-4-13-14-28-20-30c-1 0-5 0-8-1c-9-1-28-6-39-11c-19-8-34-18-49-33c-26-25-38-59-27-81c1-4 3-6 6-8c6-5 10-6 21-6c22 0 51 11 72 27c7 5 20 19 24 24c6 7 14 21 16 28c5 12 7 29 6 39c0 5 0 5 4 10c3 3 5 5 5 6c1 0 2-2 3-4c1-3 3-7 4-10c3-5 3-7 3-11c1-17 11-40 27-59c11-13 23-24 37-33c43-29 96-37 107-15c2 4 2 13 0 19c-3 17-6 24-13 37c-19 36-52 60-94 70c-6 1-10 1-24 1c-16 1-16 1-18 2c-2 3-7 14-9 21c-4 12-5 16-5 44c0 25 0 26-2 29c-3 6-13 8-19 5z"]],"leaf-single":[["#87A172","M53 356c-7-1-14-5-17-10c-6-8-6-16-1-43c5-30 15-60 32-93c10-21 14-27 34-53c12-15 34-36 51-49c22-16 29-20 49-30c18-9 26-12 45-19c22-7 39-11 60-14c10-1 33-1 39 1c10 2 17 9 21 18c4 11 4 35 0 57c-3 16-3 17-10 36c-5 14-5 15-15 34c-7 15-7 14-17 29c-28 39-66 72-110 96c-6 3-14 7-16 8c-19 10-58 24-81 28c-21 4-53 6-64 4z"]],"ribbon-sage":[["#738E60","M73 317c-1 0-4-1-6-2c-13-8-12-23 2-45c11-16 17-24 29-40c6-6 28-30 34-36c4-3 6-6 6-6c0-1-3 0-8 1c-31 6-54 5-71-6c-15-8-23-18-28-33c-3-8-3-23 0-31c9-28 41-43 78-36c19 3 33 8 50 18c4 2 7 4 7 4c1 0 20 12 23 16c4 3 4 3 9 2c4-1 6-1 10 0c6 1 6 1 9-1c5-5 12-10 18-14c3-1 8-4 10-6c3-2 7-4 8-5c2 0 6-2 10-4c15-7 27-10 43-12c26-2 46 6 57 23c6 10 8 15 8 28c0 11-1 13-3 19c-4 13-10 20-21 28c-11 8-20 11-37 12c-12 1-26 0-39-3c-1 0-2 0-2 0c0 1 4 5 8 10c5 5 10 11 12 13c2 3 6 8 8 11c10 12 28 41 36 56c6 13 7 18 3 26c-3 7-9 10-18 10c-12 0-15-2-25-24c-3-7-7-14-7-15c-1-2-2-4-3-5c-1-2-3-5-5-9c-2-3-5-8-6-11c-2-3-4-7-6-9c-6-10-14-21-25-36c-4-5-18-21-22-24c-3-4-4-4-7-3c-4 1-15 1-19 0c-3-1-3-1-15 12c-24 24-37 40-52 64c-11 17-16 25-24 41c-4 7-8 14-9 15c-4 6-14 9-20 7zM119 158c13-2 49-13 49-15c0-1-14-10-22-14c-5-2-10-5-13-6c-6-3-10-4-20-7c-10-3-25-3-32-1c-15 5-22 18-15 31c4 6 15 12 26 14c5 0 19-1 27-2zM318 157c11-4 18-11 19-21c1-21-19-28-50-18c-14 4-50 25-48 27c1 1 11 5 15 6c2 0 7 2 10 3c22 6 42 7 54 3z"]],"tulip-coral":[["#F6877C","M178 352c-33-5-58-15-84-35c-13-10-29-29-38-44c-13-23-21-46-24-67c-3-29-3-50 1-74c6-29 18-50 35-58c6-2 6-3 16-3c10 0 12 1 20 5c13 6 26 18 35 31c2 2 2 2 3 1c0-1 2-4 3-8c3-7 10-22 14-27c6-10 17-20 25-24c18-8 37-3 51 12c12 12 18 23 24 42c2 7 3 8 6 4c2-4 19-20 24-24c12-8 23-11 33-11c8-1 10 0 18 4c16 7 26 28 29 59c2 13 2 22 0 33c-4 47-19 88-42 119c-3 3-10 11-16 17c-11 11-14 13-23 20c-17 11-26 15-44 21c-10 3-11 3-24 5c-8 2-35 3-42 2z"]],"tulip-pink":[["#F694A6","M179 352c-18-2-38-8-53-16c-26-13-51-36-67-61c-7-10-16-29-19-40c-18-55-11-124 13-153c4-4 11-8 17-10c20-7 42 6 64 38c6 8 8 9 9 9c0-1 2-6 4-12c2-5 4-12 5-13c0-2 1-4 1-4c0-1 6-13 9-17c6-10 16-21 23-24c9-4 22-5 30-2c19 7 33 26 44 58c2 5 4 9 4 9c0 0 3-3 5-7c9-13 27-30 37-35c3-2 8-3 12-5c24-6 41 8 49 40c5 20 5 58-1 85c-3 13-4 17-9 31c-17 56-58 102-104 119c-14 5-27 9-39 10c-7 1-27 1-34 0z"]],"wrap":[["#EBD7B6","M184 355c-23-3-42-10-51-20c-5-6-7-11-7-21c0-8 1-10 4-22c3-13 6-22 11-36c3-8 4-6-7-20c-25-33-39-54-60-86c-18-28-39-66-43-79c-4-14-1-23 11-26c6-1 9 0 44 12c7 3 17 6 20 7c27 10 73 22 87 24c8 1 19-2 76-19c6-2 19-6 31-10c11-4 21-7 22-7c2-1 6-2 11-4c18-5 24-5 29-2c13 6 11 17-9 54c-4 6-8 13-9 15c-1 2-4 7-6 12c-3 4-7 10-9 14c-17 26-21 33-26 40c-3 4-8 10-10 14c-7 10-18 25-30 41c-11 13-11 13-8 20c0 2 2 7 3 12c6 22 9 36 9 47c0 14-4 21-18 29c-10 6-23 10-40 11c-10 1-14 1-25 0z"]]};
const KINDS = ["flower-pink", "flower-yellow", "flower-lavender", "flower-ivory", "flower-apricot", "tulip-pink", "flower-blue", "tulip-coral"];
export const BQ = 100;
// 누적 한줄평 → 완성 수 · 지금 몇 번째 · 지금 몇 송이 (100은 100송이 그대로, 101에서 새 꽃다발)
export function bqState(total) {
  if (!Number.isSafeInteger(total) || total < 0) throw new TypeError("bad count");
  return { total, done: Math.floor(total / BQ), no: Math.max(1, Math.ceil(total / BQ)), n: total ? (total - 1) % BQ + 1 : 0, full: total > 0 && total % BQ === 0 };
}
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
// 꽃 종류: 순번으로 정해져 새 꽃이 늘어도 먼저 핀 꽃은 안 바뀜. 해바라기 배열에서 이웃이 되는 순번(±3·5·8·13·21)과 같은 꽃은 피함
function kindsOf(seed) {
  const out = [], use = KINDS.map(() => 0);
  for (let i = 0; i < BQ; i++) {
    let best = 0, bs = Infinity;
    KINDS.forEach((_, k) => { let s = use[k] * 2.2 + (hash(`${seed}|${i}|${k}`) % 100) / 100 + (i < 8 ? (k + 8 - (seed + i) % 8) % 8 * .9 : 0); for (const d of [1, 2, 3, 5, 8, 13, 21]) if (out[i - d] === k) s += d === 1 || d === 2 ? 3 : 6; if (s < bs) { bs = s; best = k; } });
    out.push(best); use[best]++;
  }
  return out;
}
const FEW = { // 1~9송이: 부채꼴 자리 [x, y]
  1: [[180, 124]], 2: [[146, 126], [214, 108]], 3: [[180, 82], [120, 126], [240, 126]], 4: [[146, 66], [226, 74], [104, 138], [256, 142]],
  5: [[180, 54], [110, 90], [250, 92], [146, 146], [220, 146]], 6: [[142, 52], [220, 56], [90, 108], [272, 112], [146, 144], [214, 148]],
  7: [[180, 46], [112, 68], [250, 70], [84, 134], [180, 118], [276, 136], [180, 180]], 8: [[146, 44], [218, 46], [90, 82], [274, 86], [180, 108], [100, 150], [260, 152], [180, 172]],
  9: [[180, 40], [112, 58], [248, 60], [74, 114], [146, 108], [216, 108], [288, 116], [128, 166], [234, 168]] };
export function bqLayout(n, no = 1) {
  if (!n) return [];
  const seed = no - 1, ks = kindsOf(seed), phi = Math.PI * (3 - Math.sqrt(5)), phase = seed * .7 + .4;
  const vis = n < 10 ? [0, 62, 64, 65, 65, 64, 61, 58, 55, 53][n] : 103 * Math.pow(n, -.308), g = Math.min(1, (n - 10) / 40), rx = 100 + 34 * g, ry = 66 + 20 * g;
  return Array.from({ length: n }, (_, i) => {
    const h = hash(`${seed}|${i}`), r = Math.sqrt((i + .5) / n), a = i * phi + phase;
    const [x, y] = n < 10 ? FEW[n][i] : [180 + rx * r * Math.cos(a), 108 + ry * r * Math.sin(a)];
    return { i, k: KINDS[ks[i]], x, y, s: vis / .86 * (.95 + (h >>> 8) % 11 / 100), a: ((h >>> 16) % 31 - 15) * Math.PI / 180 };
  });
}
const P = {}; // 그림은 한 번만 만들어 두고 다시 씀
const path = (d) => (P[d] ||= new Path2D(d));
function stamp(c, k, x, y, s, a = 0, tint = "") {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s / 400, s / 400); c.translate(-200, -200);
  for (const [col, d] of ART[k]) { c.fillStyle = tint || col; if (typeof d === "string") c.fill(path(d), "evenodd"); else { c.beginPath(); c.arc(d[0], d[1], d[2], 0, 7); c.fill(); } }
  c.restore();
}
const BQSTEM = "#8FAA7A";
const leaf = (c, x, y, out, s) => stamp(c, "leaf-single", x + Math.cos(out) * s * .42, y + Math.sin(out) * s * .42, s, out + Math.PI / 4);
export function bqDraw(cv, n, no = 1, o = {}) { // o.w 보이는 너비, o.pop 새 꽃 크기 배율(0~1)
  const w = o.w || cv.clientWidth || 300, dpr = Math.min(3, globalThis.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(w * 340 / 360 * dpr);
  const c = cv.getContext("2d"), k = cv.width / 360; c.setTransform(k, 0, 0, k, 0, 0);
  const H = bqLayout(n, no), few = n < 10; c.lineCap = "round"; c.strokeStyle = BQSTEM;
  const stem = (x, y, lw) => { c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(180 + (x - 180) * .42, y + (252 - y) * .55, 180 + (x - 180) * .07, 262); c.stroke(); };
  if (n < 25) H.forEach((f) => stem(f.x, f.y, n < 4 ? 5 : few ? 6 : 4.5)); else for (let i = 0; i < 15; i++) stem(180 + (i - 7) * 16.5, 172 - Math.abs(i - 7) * 5, 3.6);
  if (few) H.forEach((f, i) => { if (n > 5 && i % 2) return; const t = n === 1 ? .52 : .48, x = 180 + (f.x - 180) * (1 - t) * .8, y = f.y + (232 - f.y) * (t + .1), sd = f.x < 176 ? -1 : f.x > 184 ? 1 : i % 2 ? -1 : 1, s = n < 4 ? 31 : 32;
    leaf(c, x, y, sd > 0 ? -.55 : Math.PI + .55, s); if (n === 1) leaf(c, x - 1, y - 14, Math.PI + .6, s); });
  if (n > 3) { const m = n < 10 ? 6 : Math.min(16, 9 + Math.round(n / 14)), g = Math.min(1, Math.max(0, n - 10) / 40), rx = (few ? 104 : 100 + 34 * g) + (few ? 0 : 5), ry = (few ? 74 : 66 + 20 * g) + 5; // 둘레 잎
    for (let i = 0; i < m; i++) { const a = Math.PI * (.86 + 1.28 * (i + .5) / m) + (i % 2 ? .05 : -.05), x = 180 + rx * Math.cos(a) * .97, y = 112 + ry * Math.sin(a) * .95; leaf(c, x, y, a, few ? 32 : 27); }
    for (const sd of [-1, 1]) for (const [dx, dy] of [[72, 88], [44, 104]]) leaf(c, 180 + sd * (dx + (n > 40 ? 14 : 0)), 108 + dy, sd > 0 ? .25 : Math.PI - .25, 30); }
  if (n >= 25) { const g = Math.min(1, (n - 10) / 40); // 꽃 사이로 보이는 줄기와 잎 (뒤쪽)
    for (let i = 3; i < n; i += Math.ceil(n / 26)) stem(H[i].x, H[i].y, 3); for (let i = 0; i < 44; i++) { const r = Math.sqrt((i + .5) / 44) * .9, a = i * 2.39996 + 1; leaf(c, 180 + (100 + 34 * g) * r * Math.cos(a), 108 + (66 + 20 * g) * r * Math.sin(a), a + i, 26); } }
  H.slice().sort((a, b) => a.y - b.y).forEach((f) => stamp(c, f.k, f.x, f.y, f.s * (o.pop != null && f.i === n - 1 ? o.pop : 1), f.a));
  stamp(c, "wrap", 180, 270, 163); stamp(c, "ribbon-sage", 180, 292, n === BQ ? 84 : 92, 0, n === BQ ? "#F08A78" : "");
  return H.length;
}
// 제목 옆 작은 꽃 (꽃다발과 같은 그림)
export const bqMini = (cls = "gd-mi", k = "flower-pink") => `<svg class="${cls}" viewBox="20 20 360 360" aria-hidden="true">${ART[k].map(([c, d]) => (typeof d === "string" ? `<path fill="${c}" d="${d}"/>` : `<circle cx="${d[0]}" cy="${d[1]}" r="${d[2]}" fill="${c}"/>`)).join("")}</svg>`;
// 한줄평 배지 (한줄평 수 · 받은 하트)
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
