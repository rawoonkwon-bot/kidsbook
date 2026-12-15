// 바나나북코드 연산 프린트 — 초1~고등(연산 단원) 단원·단계별 문제 생성기
// 같은 문제지 번호(code)를 넣으면 언제나 같은 문제가 다시 만들어져요. (정답 QR도 이 번호로 정답을 다시 계산)

// ---------- 난수 (번호 → 같은 문제) ----------
const SEED_CH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const newSeed = () => Array.from({ length: 4 }, () => SEED_CH[Math.floor(Math.random() * 32)]).join("");
const seedNum = (id, s) => { let h = 2166136261; for (const c of id + "|" + s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

let R = Math.random;
let NV = false, HM = false; // HM: 지금 중급(★) 문제를 만드는 중 // 새 문제지 번호(-N): 중급(★) 섞기 + 지저분한 답 거르기. 예전 번호는 예전 그대로
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = (arr) => arr[Math.floor(R() * arr.length)];
const coin = (p = 0.5) => R() < p;
const nz = (a, b) => { let v = 0; while (!v) v = ri(a, b); return v; };
const sgn = () => (coin() ? 1 : -1);

// ---------- 수 ----------
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
const Q = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
const qa = (x, y) => Q(x.n * y.d + y.n * x.d, x.d * y.d);
const qs = (x, y) => Q(x.n * y.d - y.n * x.d, x.d * y.d);
const qm = (x, y) => Q(x.n * y.n, x.d * y.d);
const qd = (x, y) => Q(x.n * y.d, x.d * y.n);
const qeq = (x, y) => x.n === y.n && x.d === y.d;
const qi = (x) => x.d === 1;
const MI = "−";
const neg = (s) => MI + s;
const N = (v) => (v < 0 ? MI + -v : String(v));
const F = (n, d) => `<span class="f"><i>${n}</i><i>${d}</i></span>`;
const BX = `<span class="bx"></span>`;
const PB = `( &emsp;&emsp; )`;
// 분수 → html. mixed=true면 대분수로
function fq(x, mixed = false) {
  if (x.d === 1) return N(x.n);
  const s = x.n < 0 ? MI : "", n = Math.abs(x.n);
  if (mixed && n > x.d) return s + Math.floor(n / x.d) + F(n % x.d, x.d);
  return s + F(n, x.d);
}
const fm = (w, n, d) => (w ? w : "") + F(n, d); // 대분수 모양
const paren = (s, v) => (v < 0 ? `(${s})` : s);
const sg = (v) => (v < 0 ? `(${MI}${-v})` : `(+${v})`);
const sgq = (x) => (x.n < 0 ? `(${fq(x)})` : `(+${fq(x)})`);
// 진분수(기약) 고르기
function pf(maxD, minD = 2) { for (;;) { const d = ri(minD, maxD), n = ri(1, d - 1); if (gcd(n, d) === 1) return [n, d]; } }

// 소수: 정수 v 와 소수 자리수 p → 문자열
function ds(v, p) {
  if (!p) return N(v);
  const s = String(Math.abs(v)).padStart(p + 1, "0");
  let i = s.slice(0, -p), f = s.slice(-p).replace(/0+$/, "");
  return (v < 0 ? MI : "") + i + (f ? "." + f : "");
}
// 자리 맞춰 보여줄 때 (뒤 0 유지)
function dsk(v, p) { const s = String(Math.abs(v)).padStart(p + 1, "0"); return s.slice(0, -p) + "." + s.slice(-p); }

// 받아올림·받아내림 횟수
const carries = (a, b) => { let c = 0, n = 0; while (a || b) { const t = (a % 10) + (b % 10) + c; c = t >= 10 ? 1 : 0; n += c; a = Math.floor(a / 10); b = Math.floor(b / 10); } return n; };
const borrows = (a, b) => { let c = 0, n = 0; while (a) { const t = (a % 10) - (b % 10) - c; c = t < 0 ? 1 : 0; n += c; a = Math.floor(a / 10); b = Math.floor(b / 10); } return n; };
const mulCarries = (a, k) => { let c = 0, n = 0; while (a) { const t = (a % 10) * k + c; c = Math.floor(t / 10); if (c) n++; a = Math.floor(a / 10); } return n; };

// ---------- 문제 모양 ----------
// p(q, a, v): q=가로 문제 html, a=정답 html, v=세로셈 정보
const P = (q, a, v) => ({ q, a, v });
const eq = (s) => `${s} =`;
const divAns = (q, r) => (r ? `${q} ··· ${r}` : String(q));
const DIVQ = (a, b) => `${a} ÷ ${b} = ${PB} ··· ${PB}`;
const vAdd = (a, b, op) => ({ t: "op", a: String(a), b: String(b), op });
const vDiv = (dv, dd) => ({ t: "div", dv: String(dv), dd: String(dd) });

// 다항식: 계수 Q, 항 키 "x2y1" (변수 순서 a b x y)
const VARS = ["a", "b", "x", "y"];
const key = (e) => VARS.map((v) => (e[v] ? v + e[v] : "")).join("");
const unkey = (k) => { const e = {}; for (const m of k.matchAll(/([abxy])(\d+)/g)) e[m[1]] = +m[2]; return e; };
const poly = (...terms) => { const p = new Map(); for (const [c, e] of terms) padd1(p, typeof c === "number" ? Q(c) : c, key(e || {})); return p; };
function padd1(p, c, k) { const o = p.get(k); const v = o ? qa(o, c) : c; if (v.n === 0) p.delete(k); else p.set(k, v); }
const padd = (A, B) => { const p = new Map(A); for (const [k, c] of B) padd1(p, c, k); return p; };
const pscale = (A, c) => { const p = new Map(); for (const [k, v] of A) padd1(p, qm(v, typeof c === "number" ? Q(c) : c), k); return p; };
const psub = (A, B) => padd(A, pscale(B, -1));
function pmul(A, B) {
  const p = new Map();
  for (const [k1, c1] of A) for (const [k2, c2] of B) {
    const e1 = unkey(k1), e2 = unkey(k2), e = {};
    for (const v of VARS) if ((e1[v] || 0) + (e2[v] || 0)) e[v] = (e1[v] || 0) + (e2[v] || 0);
    padd1(p, qm(c1, c2), key(e));
  }
  return p;
}
const ppow = (A, n) => { let p = poly([1]); for (let i = 0; i < n; i++) p = pmul(p, A); return p; };
const deg = (k) => Object.values(unkey(k)).reduce((a, b) => a + b, 0);
const SUP = (n) => (n > 1 ? `<sup>${n}</sup>` : "");
const vh = (e) => VARS.filter((v) => e[v]).sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b)).map((v) => v + SUP(e[v])).join("");
const ORD = ["a", "b", "x", "y"];
// 항 하나 html (first=맨 앞 항인지)
function termH(c, e, first) {
  const v = vh(e), neg_ = c.n < 0, ab = Q(Math.abs(c.n), c.d);
  let body;
  if (!v) body = fq(ab);
  else if (ab.n === 1 && ab.d === 1) body = v;
  else body = (ab.d === 1 ? ab.n : F(ab.n, ab.d)) + v;
  return first ? (neg_ ? MI : "") + body : (neg_ ? ` ${MI} ` : " + ") + body;
}
function ph(A, order) {
  if (!A.size) return "0";
  const ks = [...A.keys()].sort(order || ((a, b) => deg(b) - deg(a) || cmpVars(a, b)));
  return ks.map((k, i) => termH(A.get(k), unkey(k), i === 0)).join("");
}
const cmpVars = (a, b) => { const ea = unkey(a), eb = unkey(b); for (const v of ["a", "x", "b", "y"]) if ((ea[v] || 0) !== (eb[v] || 0)) return (eb[v] || 0) - (ea[v] || 0); return 0; };
// 정수 계수 일차식 등 간단 표기: [[계수, "x"], [상수, ""]]
function lin(terms) {
  let out = "", first = true;
  for (const [c, v] of terms) {
    const cc = typeof c === "number" ? Q(c) : c;
    if (!cc.n) continue;
    out += termH(cc, v ? unkey(v.replace(/([abxy])(\d*)/g, (m, x, n) => x + (n || 1))) : {}, first);
    first = false;
  }
  return out || "0";
}
const mono = (c, e) => termH(typeof c === "number" ? Q(c) : c, e, true);

// 근호
const RT = (r) => `<span class="rtx"><svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 L2.3 55.5 L5.1 87 L9.35 0 L10 0 L5.55 100 L4.75 100 L1.25 62 Z"/></svg><span class="rad">${r}</span></span>`; // (class 이름 "rt"는 블로그 글쓰기 칸과 겹쳐서 "rad")
function sqf(n) { let c = 1, r = n; for (let k = 2; k * k <= r; k++) while (r % (k * k) === 0) { r /= k * k; c *= k; } return [c, r]; } // √n = c√r
// 근호식 S: Map r → Q (r=1은 유리수)
const sur = (...t) => { const m = new Map(); for (const [c, r] of t) sadd1(m, typeof c === "number" ? Q(c) : c, r); return m; };
function sadd1(m, c, r) { const [k, s] = sqf(r); c = qm(c, Q(k)); const o = m.get(s); const v = o ? qa(o, c) : c; if (v.n === 0) m.delete(s); else m.set(s, v); }
const sadd = (A, B) => { const m = new Map(A); for (const [r, c] of B) sadd1(m, c, r); return m; };
function smul(A, B) { const m = new Map(); for (const [r1, c1] of A) for (const [r2, c2] of B) sadd1(m, qm(c1, c2), r1 * r2); return m; }
function sTerm(c, r, first) {
  const ng = c.n < 0, n = Math.abs(c.n), d = c.d;
  let body;
  if (r === 1) body = fq(Q(n, d));
  else { const top = (n === 1 ? "" : n) + RT(r); body = d === 1 ? top : F(top, d); }
  return first ? (ng ? MI : "") + body : (ng ? ` ${MI} ` : " + ") + body;
}
function sh(A) {
  if (!A.size) return "0";
  const ks = [...A.keys()].sort((a, b) => (a === 1 ? 1 : b === 1 ? -1 : a - b));
  return ks.map((r, i) => sTerm(A.get(r), r, i === 0)).join("");
}

// 연립방정식 모양
const SYS = (a, b) => `<span class="sys"><span>${a}</span><span>${b}</span></span>`;

// 식 계산기 (초5 혼합 계산): 토큰 → 값, 중간값이 모두 0 이상 정수인지 확인
function evalExpr(tokens) {
  let i = 0, ok = true;
  const num = () => { const t = tokens[i++]; if (t === "(") { const v = add(); i++; return v; } return Q(t); };
  const mul = () => { let v = num(); while (tokens[i] === "×" || tokens[i] === "÷") { const op = tokens[i++]; const w = num(); v = op === "×" ? qm(v, w) : w.n === 0 ? (ok = false, Q(0)) : qd(v, w); if (!qi(v) || v.n < 0) ok = false; } return v; };
  const add = () => { let v = mul(); while (tokens[i] === "+" || tokens[i] === "−") { const op = tokens[i++]; const w = mul(); v = op === "+" ? qa(v, w) : qs(v, w); if (!qi(v) || v.n < 0) ok = false; } return v; };
  const v = add();
  return ok ? v.n : null;
}
const exprH = (t) => t.join(" ").replace(/\( /g, "(").replace(/ \)/g, ")");

// 여러 모양 중 하나 고르기
const any = (...fs) => () => pick(fs)();


// ---------- 단계 정의 도우미 ----------
// S(제목, 문제 만들기, 옵션) — 옵션: n 문제 수, cols 가로 줄 칸, inst 안내, v 세로셈 가능, vn/vc 세로셈 문제 수·칸, big 풀이 칸 크게
const S = (t, mk, o = {}) => ({ t, mk, ...o });
const josa = (n, a, b) => ([0, 1, 3, 6, 7, 8].includes(n % 10) ? a : b); // 받침 있으면 a
const add2 = (a, b) => P(eq(`${a} + ${b}`), a + b, vAdd(a, b, "+"));
const sub2 = (a, b) => P(eq(`${a} − ${b}`), a - b, vAdd(a, b, "−"));
const mul2 = (a, b) => P(eq(`${a} × ${b}`), a * b, vAdd(a, b, "×"));
const divX = (a, b) => P(eq(`${a} ÷ ${b}`), a / b, vDiv(b, a)); // 나누어떨어짐
const divR = (a, b) => P(DIVQ(a, b), divAns(Math.floor(a / b), a % b), vDiv(b, a));
const mixRaw = (n, d) => (n < d ? F(n, d) : n % d === 0 ? String(n / d) : Math.floor(n / d) + F(n % d, d)); // 약분하지 않음 (4학년)
const dPad = (a, pa, b, pb) => { const p = Math.max(pa, pb); const f = (v, q) => (q ? dsk(v, q) : String(v)) + (q < p ? "&nbsp;".repeat(p - q + (q ? 0 : 1)) : ""); return [f(a, pa), f(b, pb)]; };
const decOp = (a, pa, b, pb, op) => {
  const p = Math.max(pa, pb), A = a * 10 ** (p - pa), B = b * 10 ** (p - pb), r = op === "+" ? A + B : A - B;
  const [x, y] = dPad(a, pa, b, pb);
  return P(eq(`${ds(a, pa)} ${op} ${ds(b, pb)}`), ds(r, p), { t: "op", a: x, b: y, op });
};

const E1 = [
  { sem: 1, name: "덧셈과 뺄셈", steps: [
    S("가르기와 모으기", () => {
      if (coin()) { const a = ri(1, 8), b = ri(1, 9 - a); return [`m${a},${b}`, P(`${a}${josa(a, "과", "와")} ${b}${josa(b, "을", "를")} 모으면 ${BX}`, a + b)]; }
      const n = ri(2, 9), a = ri(1, n - 1); return [`g${n},${a}`, P(`${n}${josa(n, "은", "는")} ${a}${josa(a, "과", "와")} ${BX}`, n - a)];
    }, { n: 24, cols: 3, inst: "□ 안에 알맞은 수를 쓰세요." }),
    S("합이 9까지인 덧셈", () => { const a = ri(1, 8), b = ri(1, 9 - a); return [`${a}+${b}`, P(eq(`${a} + ${b}`), a + b)]; }, { n: 30, cols: 3 }),
    S("9까지의 뺄셈", () => { const a = ri(2, 9), b = ri(1, a - 1); return [`${a}-${b}`, P(eq(`${a} − ${b}`), a - b)]; }, { n: 30, cols: 3 }),
    S("0이 있는 덧셈과 뺄셈", () => { const a = ri(1, 9), f = ri(0, 3); const q = [`${a} + 0`, `0 + ${a}`, `${a} − 0`, `${a} − ${a}`][f]; return [q, P(eq(q), [a, a, a, 0][f])]; }, { n: 30, cols: 3 }),
  ] },
  { sem: 2, name: "덧셈과 뺄셈", steps: [
    S("10 만들기", () => {
      const a = ri(1, 9), f = ri(0, 2);
      const q = [`${a} + ${BX} = 10`, `${BX} + ${a} = 10`, `10은 ${a}${josa(a, "과", "와")} ${BX}`][f];
      return [q, P(q, 10 - a)];
    }, { n: 24, cols: 3, inst: "□ 안에 알맞은 수를 쓰세요." }),
    S("10에서 빼기", () => {
      if (coin(0.6)) { const a = ri(1, 8), b = ri(1, 9 - a); return [`${a}-${b}`, P(eq(`10 − ${a} − ${b}`), 10 - a - b)]; }
      const a = ri(1, 9); return coin() ? [`t${a}`, P(eq(`10 − ${a}`), 10 - a)] : [`b${a}`, P(`10 − ${BX} = ${a}`, 10 - a)];
    }, { n: 30, cols: 3 }),
    S("세 수의 계산", () => {
      const a = ri(1, 9), b = ri(1, 9), c = ri(1, 9), o1 = pick(["+", "−"]), o2 = pick(["+", "−"]);
      const m = o1 === "+" ? a + b : a - b, r = o2 === "+" ? m + c : m - c;
      if (m < 0 || m > 18 || r < 0 || r > 18) return [null];
      return [`${a}${o1}${b}${o2}${c}`, P(eq(`${a} ${o1} ${b} ${o2} ${c}`), r)];
    }, { n: 30, cols: 3 }),
    S("(몇) + (몇) 받아올림", () => { const a = ri(2, 9), b = ri(2, 9); if (a + b < 11) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { n: 24, cols: 3, v: 1 }),
    S("(십몇) − (몇) 받아내림", () => { const a = ri(11, 18), b = ri(2, 9); if (a % 10 >= b) return [null]; return [`${a}-${b}`, sub2(a, b)]; }, { n: 30, cols: 3, v: 1 }),
    S("(몇십몇) ± (몇) 받아올림·받아내림 없음", () => {
      const a = ri(11, 98), b = ri(1, 9);
      if (coin()) { if ((a % 10) + b > 9) return [null]; return [`${a}+${b}`, add2(a, b)]; }
      if (a % 10 < b) return [null]; return [`${a}-${b}`, sub2(a, b)];
    }, { n: 24, cols: 3, v: 1 }),
    S("(몇십몇) ± (몇십몇) 받아올림·받아내림 없음", () => {
      const a = ri(10, 98), b = ri(10, 89);
      if (coin()) { if (carries(a, b) || a + b > 99) return [null]; return [`${a}+${b}`, add2(a, b)]; }
      if (b >= a || borrows(a, b)) return [null]; return [`${a}-${b}`, sub2(a, b)];
    }, { n: 24, cols: 3, v: 1 }),
  ] },
];

const E2 = [
  { sem: 1, name: "덧셈과 뺄셈", steps: [
    S("두 자리 수 + 한 자리 수 (받아올림)", () => { const a = ri(11, 89), b = ri(2, 9); if ((a % 10) + b < 10 || a + b > 99) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { n: 24, cols: 3, v: 1 }),
    S("몇십 + 몇십", () => { const a = ri(1, 8) * 10, b = ri(1, 9) * 10; if (a + b > 90) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { n: 24, cols: 3, v: 1 }),
    S("두 자리 수 + 두 자리 수 (받아올림 1번)", () => { const a = ri(11, 89), b = ri(11, 89); if (carries(a, b) !== 1 || a + b > 99) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { v: 1 }),
    S("두 자리 수 + 두 자리 수 (받아올림 2번)", () => { const a = ri(15, 99), b = ri(15, 99); if (carries(a, b) !== 2) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { v: 1 }),
    S("두 자리 수 − 한 자리 수 (받아내림)", () => { const a = ri(20, 98), b = ri(2, 9); if (a % 10 >= b) return [null]; return [`${a}-${b}`, sub2(a, b)]; }, { n: 24, cols: 3, v: 1 }),
    S("몇십 − 두 자리 수", () => { const a = ri(2, 9) * 10, b = ri(11, a - 1); if (b % 10 === 0) return [null]; return [`${a}-${b}`, sub2(a, b)]; }, { v: 1 }),
    S("두 자리 수 − 두 자리 수 (받아내림)", () => { const a = ri(21, 98), b = ri(11, a - 1); if (borrows(a, b) !== 1 || a % 10 === 0) return [null]; return [`${a}-${b}`, sub2(a, b)]; }, { v: 1 }),
    S("세 수의 덧셈과 뺄셈", () => {
      const a = ri(10, 60), b = ri(10, 50), c = ri(5, 40), o1 = pick(["+", "−"]), o2 = pick(["+", "−"]);
      const m = o1 === "+" ? a + b : a - b, r = o2 === "+" ? m + c : m - c;
      if (m < 0 || m > 99 || r < 0 || r > 99) return [null];
      return [`${a}${o1}${b}${o2}${c}`, P(eq(`${a} ${o1} ${b} ${o2} ${c}`), r)];
    }),
  ] },
  { sem: 2, name: "곱셈구구", steps: [
    ...[[2, 5], [3, 6], [4, 8], [7, 9]].map(([x, y]) => S(`${x}단과 ${y}단`, () => { const d = coin() ? x : y, k = ri(1, 9); return coin(0.7) ? [`${d}x${k}`, P(eq(`${d} × ${k}`), d * k)] : [`${k}x${d}`, P(eq(`${k} × ${d}`), d * k)]; }, { n: 30, cols: 3 })),
    S("1단과 0의 곱", () => { const k = ri(0, 9), d = ri(0, 1); return coin() ? [`${d}x${k}`, P(eq(`${d} × ${k}`), d * k)] : [`${k}x${d}`, P(eq(`${k} × ${d}`), d * k)]; }, { n: 30, cols: 3 }),
    S("곱셈구구 섞기", () => { const a = ri(2, 9), b = ri(1, 9); return [`${a}x${b}`, P(eq(`${a} × ${b}`), a * b)]; }, { n: 30, cols: 3 }),
    S("□ 안에 알맞은 수", () => { const a = ri(2, 9), b = ri(1, 9); return coin() ? [`${a}xb${b}`, P(`${a} × ${BX} = ${a * b}`, b)] : [`b${b}x${a}`, P(`${BX} × ${a} = ${a * b}`, b)]; }, { n: 30, cols: 3, inst: "□ 안에 알맞은 수를 쓰세요." }),
  ] },
];

const E3 = [
  { sem: 1, name: "덧셈과 뺄셈", steps: [
    S("세 자리 수 + 세 자리 수 (받아올림 없음)", () => { const a = ri(101, 888), b = ri(101, 888); if (carries(a, b) || a + b > 999) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { v: 1 }),
    S("세 자리 수 + 세 자리 수 (받아올림 1번)", () => { const a = ri(101, 899), b = ri(101, 899); if (carries(a, b) !== 1 || a + b > 999) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { v: 1 }),
    S("세 자리 수 + 세 자리 수 (받아올림 2~3번)", () => { const a = ri(105, 999), b = ri(105, 999); if (carries(a, b) < 2) return [null]; return [`${a}+${b}`, add2(a, b)]; }, { v: 1 }),
    S("세 자리 수 − 세 자리 수 (받아내림 없음)", () => { const a = ri(201, 999), b = ri(101, a - 100); if (borrows(a, b)) return [null]; return [`${a}-${b}`, sub2(a, b)]; }, { v: 1 }),
    S("세 자리 수 − 세 자리 수 (받아내림 1번)", () => { const a = ri(201, 999), b = ri(101, a - 50); if (borrows(a, b) !== 1) return [null]; return [`${a}-${b}`, sub2(a, b)]; }, { v: 1 }),
    S("세 자리 수 − 세 자리 수 (받아내림 2번)", () => { const a = ri(301, 999), b = ri(101, a - 100); if (borrows(a, b) !== 2) return [null]; return [`${a}-${b}`, sub2(a, b)]; }, { v: 1 }),
  ] },
  { sem: 1, name: "나눗셈", steps: [
    S("곱셈구구로 몫 구하기", () => { const b = ri(2, 9), q = ri(1, 9); return [`${b * q}/${b}`, P(eq(`${b * q} ÷ ${b}`), q)]; }, { n: 30, cols: 3 }),
    S("곱셈과 나눗셈의 관계 (□ 구하기)", () => { const b = ri(2, 9), q = ri(1, 9), c = b * q; return coin() ? [`a${c},${b}`, P(`${BX} ÷ ${b} = ${q}`, c)] : [`b${c},${q}`, P(`${c} ÷ ${BX} = ${q}`, b)]; }, { n: 30, cols: 3, inst: "□ 안에 알맞은 수를 쓰세요." }),
  ] },
  { sem: 1, name: "곱셈", steps: [
    S("몇십 × 몇", () => { const a = ri(1, 9) * 10, b = ri(2, 9); return [`${a}x${b}`, mul2(a, b)]; }, { n: 24, cols: 3, v: 1 }),
    S("두 자리 수 × 한 자리 수 (올림 없음)", () => { const a = ri(11, 99), b = ri(2, 4); if (a % 10 === 0 || mulCarries(a, b)) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { v: 1 }),
    S("두 자리 수 × 한 자리 수 (올림 1번)", () => { const a = ri(11, 99), b = ri(2, 9); if (a % 10 === 0 || mulCarries(a, b) !== 1) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { v: 1 }),
    S("두 자리 수 × 한 자리 수 (올림 2번)", () => { const a = ri(13, 99), b = ri(2, 9); if (a % 10 === 0 || mulCarries(a, b) !== 2) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { v: 1 }),
  ] },
  { sem: 2, name: "곱셈", steps: [
    S("세 자리 수 × 한 자리 수 (올림 없음)", () => { const a = ri(111, 444), b = ri(2, 4); if (a % 10 === 0 || mulCarries(a, b)) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { v: 1 }),
    S("세 자리 수 × 한 자리 수 (올림 있음)", () => { const a = ri(102, 987), b = ri(2, 9); if (a % 10 === 0 || !mulCarries(a, b)) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { v: 1 }),
    S("몇십 × 몇십", () => { const a = ri(1, 9) * 10, b = ri(2, 9) * 10; return [`${a}x${b}`, mul2(a, b)]; }, { n: 24, cols: 3, v: 1 }),
    S("두 자리 수 × 몇십", () => { const a = ri(11, 99), b = ri(2, 9) * 10; if (a % 10 === 0) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { v: 1 }),
    S("두 자리 수 × 두 자리 수", () => { const a = ri(12, 98), b = ri(12, 98); if (a % 10 === 0 || b % 10 === 0) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { n: 16, v: 1, vn: 15, vc: 3, big: 1 }),
  ] },
  { sem: 2, name: "나눗셈", steps: [
    S("몇십 ÷ 몇", () => { const a = ri(2, 9) * 10, b = ri(2, 9); if (a % b || a / b < 10) return [null]; return [`${a}/${b}`, divX(a, b)]; }, { n: 16, v: 1, vn: 16 }),
    S("두 자리 수 ÷ 한 자리 수 (나머지 없음)", () => { const b = ri(2, 9), q = ri(10, 49), a = b * q; if (a > 99) return [null]; return [`${a}/${b}`, divX(a, b)]; }, { n: 16, v: 1, vn: 16 }),
    S("두 자리 수 ÷ 한 자리 수 (나머지 있음)", () => { const b = ri(2, 9), q = ri(10, 49), r = ri(1, b - 1), a = b * q + r; if (a > 99) return [null]; return [`${a}/${b}`, divR(a, b)]; }, { n: 16, v: 1, vn: 16 }),
    S("세 자리 수 ÷ 한 자리 수 (나머지 없음)", () => { const b = ri(2, 9), q = ri(12, 499), a = b * q; if (a < 100 || a > 999) return [null]; return [`${a}/${b}`, divX(a, b)]; }, { n: 16, v: 1, vn: 12 }),
    S("세 자리 수 ÷ 한 자리 수 (나머지 있음)", () => { const b = ri(2, 9), q = ri(12, 499), r = ri(1, b - 1), a = b * q + r; if (a < 100 || a > 999) return [null]; return [`${a}/${b}`, divR(a, b)]; }, { n: 16, v: 1, vn: 12 }),
    S("나눗셈하고 검산하기", () => {
      const b = ri(3, 9), q = ri(11, 99), r = ri(1, b - 1), a = b * q + r; if (a > 999) return [null];
      return [`${a}/${b}`, P(`${DIVQ(a, b)}<br><small>검산</small> ${b} × ${PB} + ${PB} = ${PB}`, `${q} ··· ${r} / ${b} × ${q} + ${r} = ${a}`)];
    }, { n: 12, inst: "나눗셈을 하고 맞게 계산했는지 확인해 보세요." }),
  ] },
];

const E4 = [
  { sem: 1, name: "곱셈과 나눗셈", steps: [
    S("세 자리 수 × 몇십", () => { const a = ri(101, 999), b = ri(2, 9) * 10; if (a % 10 === 0) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { v: 1 }),
    S("세 자리 수 × 두 자리 수", () => { const a = ri(102, 999), b = ri(12, 99); if (a % 10 === 0 || b % 10 === 0) return [null]; return [`${a}x${b}`, mul2(a, b)]; }, { n: 16, v: 1, vn: 12, vc: 3, big: 1 }),
    S("몇백몇십 ÷ 몇십", () => { const b = ri(2, 9) * 10, a = ri(11, 99) * 10; if (a / b >= 10 || a < b) return [null]; return [`${a}/${b}`, divR(a, b)]; }, { n: 16, v: 1, vn: 16 }),
    S("두 자리 수 ÷ 두 자리 수", () => { const b = ri(11, 49), a = ri(b, 99); if (a === b) return [null]; return [`${a}/${b}`, divR(a, b)]; }, { n: 16, v: 1, vn: 16 }),
    S("세 자리 수 ÷ 두 자리 수 (몫이 한 자리)", () => { const b = ri(12, 99), a = ri(100, 999); if (a >= b * 10 || a < b * 2) return [null]; return [`${a}/${b}`, divR(a, b)]; }, { n: 16, v: 1, vn: 12 }),
    S("세 자리 수 ÷ 두 자리 수 (몫이 두 자리)", () => { const b = ri(11, 49), a = ri(b * 10, 999); return [`${a}/${b}`, divR(a, b)]; }, { n: 12, v: 1, vn: 9, vc: 3 }),
    S("나눗셈하고 검산하기", () => {
      const b = ri(12, 60), q = ri(3, 40), r = ri(1, b - 1), a = b * q + r; if (a < 100 || a > 999) return [null];
      return [`${a}/${b}`, P(`${DIVQ(a, b)}<br><small>검산</small> ${b} × ${PB} + ${PB} = ${PB}`, `${q} ··· ${r} / ${b} × ${q} + ${r} = ${a}`)];
    }, { n: 12, inst: "나눗셈을 하고 맞게 계산했는지 확인해 보세요." }),
  ] },
  { sem: 2, name: "분수의 덧셈과 뺄셈", steps: [
    S("진분수의 덧셈 (합이 1보다 작음)", () => { const d = ri(3, 12), a = ri(1, d - 2), b = ri(1, d - 1 - a); return [`${a}+${b}/${d}`, P(eq(`${F(a, d)} + ${F(b, d)}`), F(a + b, d))]; }),
    S("진분수의 덧셈 (합이 1보다 큼)", () => { const d = ri(3, 12), a = ri(1, d - 1), b = ri(1, d - 1); if (a + b <= d) return [null]; return [`${a}+${b}/${d}`, P(eq(`${F(a, d)} + ${F(b, d)}`), mixRaw(a + b, d))]; }),
    S("1에서 진분수 빼기", () => { const d = ri(2, 12), a = ri(1, d - 1), w = coin(0.6) ? 1 : ri(2, 4); return [`${w}-${a}/${d}`, P(eq(`${w} − ${F(a, d)}`), mixRaw(w * d - a, d))]; }),
    S("대분수의 덧셈", () => { const d = ri(3, 12), a = ri(1, d - 1), b = ri(1, d - 1), x = ri(1, 6), y = ri(1, 6); return [`${x}${a}+${y}${b}/${d}`, P(eq(`${fm(x, a, d)} + ${fm(y, b, d)}`), mixRaw((x + y) * d + a + b, d))]; }),
    S("대분수의 뺄셈 (받아내림 없음)", () => { const d = ri(3, 12), a = ri(2, d - 1), b = ri(1, a - 1), x = ri(2, 8), y = ri(1, x - 1); return [`${x}${a}-${y}${b}/${d}`, P(eq(`${fm(x, a, d)} − ${fm(y, b, d)}`), mixRaw((x - y) * d + a - b, d))]; }),
    S("받아내림이 있는 대분수의 뺄셈", () => {
      const d = ri(3, 12), b = ri(1, d - 1), x = ri(2, 8), y = ri(1, x - 1);
      if (coin(0.3)) return [`${x}-${y}${b}/${d}`, P(eq(`${x} − ${fm(y, b, d)}`), mixRaw((x - y) * d - b, d))];
      const a = ri(1, d - 1); if (a >= b) return [null];
      return [`${x}${a}-${y}${b}/${d}`, P(eq(`${fm(x, a, d)} − ${fm(y, b, d)}`), mixRaw((x - y) * d + a - b, d))];
    }),
  ] },
  { sem: 2, name: "소수의 덧셈과 뺄셈", steps: [
    S("소수 한 자리 수의 덧셈과 뺄셈", () => { const a = ri(1, 99), b = ri(1, 99); if (a % 10 === 0 || b % 10 === 0) return [null]; if (coin()) return [`${a}+${b}`, decOp(a, 1, b, 1, "+")]; if (b >= a) return [null]; return [`${a}-${b}`, decOp(a, 1, b, 1, "−")]; }, { v: 1 }),
    S("소수 두 자리 수의 덧셈과 뺄셈", () => { const a = ri(11, 999), b = ri(11, 999); if (a % 10 === 0 || b % 10 === 0) return [null]; if (coin()) return [`${a}+${b}`, decOp(a, 2, b, 2, "+")]; if (b >= a) return [null]; return [`${a}-${b}`, decOp(a, 2, b, 2, "−")]; }, { v: 1 }),
    S("자릿수가 다른 소수의 덧셈과 뺄셈", () => {
      const a = ri(11, 99), b = ri(101, 999); if (a % 10 === 0 || b % 10 === 0) return [null];
      const sw = coin(), [x, px, y, py] = sw ? [b, 2, a, 1] : [a, 1, b, 2];
      if (coin()) return [`${x},${px}+${y}`, decOp(x, px, y, py, "+")];
      if (x * 10 ** (2 - px) <= y * 10 ** (2 - py)) return [null];
      return [`${x},${px}-${y}`, decOp(x, px, y, py, "−")];
    }, { v: 1 }),
    S("받아올림·받아내림이 많은 소수의 계산", () => {
      const a = ri(1001, 9999), b = ri(101, 9999); if (a % 10 === 0 || b % 10 === 0) return [null];
      if (coin()) { if (carries(a, b) < 2) return [null]; return [`${a}+${b}`, decOp(a, 2, b, 2, "+")]; }
      if (b >= a || borrows(a, b) < 2) return [null]; return [`${a}-${b}`, decOp(a, 2, b, 2, "−")];
    }, { v: 1 }),
  ] },
];

// 혼합 계산 식 만들기: 틀에 숫자를 넣고, 중간값이 모두 0 이상 정수인 것만
const mixT = (...tpls) => () => {
  const t = pick(tpls)();
  const v = evalExpr(t);
  if (v == null || v > 999) return [null];
  return [t.join(""), P(eq(exprH(t)), v)];
};
const sq = () => ri(2, 9), dd = () => ri(10, 99);
const divisors = (n) => { const o = []; for (let k = 1; k <= n; k++) if (n % k === 0) o.push(k); return o; };
const ans = (x) => fq(x, true);

const E5 = [
  { sem: 1, name: "자연수의 혼합 계산", steps: [
    S("덧셈과 뺄셈이 섞인 식", mixT(() => [dd(), "+", dd(), "−", dd()], () => [dd(), "−", dd(), "+", dd()], () => [dd(), "−", dd(), "−", ri(1, 30)], () => [dd(), "+", dd(), "−", dd(), "+", ri(1, 30)])),
    S("곱셈과 나눗셈이 섞인 식", mixT(() => [ri(2, 30), "×", sq(), "÷", sq()], () => [ri(12, 90), "÷", sq(), "×", sq()], () => [ri(20, 99), "÷", sq(), "÷", sq()], () => [sq(), "×", sq(), "×", ri(2, 5), "÷", sq()])),
    S("덧셈, 뺄셈, 곱셈이 섞인 식", mixT(() => [dd(), "+", sq(), "×", sq(), "−", dd()], () => [dd(), "−", sq(), "×", sq()], () => [sq(), "×", ri(2, 12), "−", dd(), "+", ri(1, 30)], () => [dd(), "+", sq(), "×", sq()])),
    S("덧셈, 뺄셈, 나눗셈이 섞인 식", mixT(() => [dd(), "−", ri(12, 90), "÷", sq(), "+", ri(1, 30)], () => [ri(12, 90), "÷", sq(), "+", dd(), "−", ri(1, 30)], () => [dd(), "+", ri(12, 90), "÷", sq()], () => [dd(), "−", ri(12, 90), "÷", sq()])),
    S("괄호가 있는 식", mixT(() => ["(", dd(), "+", dd(), ")", "×", sq(), "−", dd()], () => [sq(), "×", "(", dd(), "−", dd(), ")", "÷", sq()], () => [dd(), "−", "(", ri(5, 40), "+", ri(5, 40), ")", "÷", sq()], () => ["(", dd(), "−", ri(5, 40), ")", "÷", sq(), "+", dd()], () => [ri(100, 300), "−", sq(), "×", "(", ri(2, 20), "+", sq(), ")"]), { n: 16 }),
    S("사칙 계산이 모두 섞인 식", mixT(() => [dd(), "+", sq(), "×", ri(2, 20), "÷", sq(), "−", ri(1, 40)], () => ["(", dd(), "−", ri(5, 40), ")", "×", sq(), "+", ri(12, 90), "÷", sq()], () => [ri(100, 300), "−", ri(12, 90), "÷", sq(), "×", sq(), "+", dd()], () => [sq(), "×", "(", dd(), "+", dd(), ")", "÷", sq(), "−", ri(1, 40)]), { n: 16 }),
  ] },
  { sem: 1, name: "약수와 배수", steps: [
    S("약수 구하기", () => { const n = ri(6, 72); if (divisors(n).length < 4) return [null]; return [`${n}`, P(`${n}의 약수`, divisors(n).join(", "))]; }, { n: 16, inst: "약수를 모두 쓰세요." }),
    S("배수 구하기", () => { const n = ri(2, 19); return [`${n}`, P(`${n}의 배수 (작은 수부터 5개)`, [1, 2, 3, 4, 5].map((k) => k * n).join(", "))]; }, { n: 16, inst: "배수를 가장 작은 수부터 5개 쓰세요." }),
    S("최대공약수", () => { const g = ri(2, 12), a = ri(2, 9) * g, b = ri(2, 9) * g; if (a === b || a > 99 || b > 99) return [null]; return [`${Math.min(a, b)},${Math.max(a, b)}`, P(`(${a}, ${b})`, gcd(a, b))]; }, { inst: "두 수의 최대공약수를 구하세요." }),
    S("최소공배수", () => { const a = ri(4, 30), b = ri(4, 30); if (a === b || gcd(a, b) === 1 && coin(0.6) || lcm(a, b) > 200) return [null]; return [`${Math.min(a, b)},${Math.max(a, b)}`, P(`(${a}, ${b})`, lcm(a, b))]; }, { inst: "두 수의 최소공배수를 구하세요." }),
  ] },
  { sem: 1, name: "약분과 통분", steps: [
    S("약분하기 (□ 구하기)", () => { const [n, d] = pf(9), k = ri(2, 8), m = pick(divisors(k).filter((x) => x < k)); return [`${n}/${d}*${k}/${m}`, P(`${F(n * k, d * k)} = ${F(BX, d * m)}`, n * m)]; }, { inst: "□ 안에 알맞은 수를 쓰세요." }),
    S("기약분수로 나타내기", () => { const [n, d] = pf(12), k = ri(2, 9); if (d * k > 120) return [null]; return [`${n}/${d}*${k}`, P(eq(F(n * k, d * k)), F(n, d))]; }, { inst: "기약분수로 나타내세요." }),
    S("통분하기", () => { const [a, b] = pf(12), [c, d] = pf(12); if (b === d || lcm(b, d) > 72 || gcd(b, d) === 1 && coin(0.4)) return [null]; const L = lcm(b, d); return [`${a}${b}${c}${d}`, P(`(${F(a, b)}, ${F(c, d)})`, `(${F(a * L / b, L)}, ${F(c * L / d, L)})`)]; }, { inst: "분모의 최소공배수로 통분하세요." }),
    S("분수의 크기 비교", () => { const [a, b] = pf(12), [c, d] = pf(12); if (b === d) return [null]; const x = a * d - c * b; return [`${a}${b}${c}${d}`, P(`${F(a, b)} ○ ${F(c, d)}`, x > 0 ? "&gt;" : x < 0 ? "&lt;" : "=")]; }, { n: 24, cols: 3, inst: "○ 안에 &gt;, =, &lt; 를 알맞게 쓰세요." }),
  ] },
  { sem: 1, name: "분모가 다른 분수의 덧셈과 뺄셈", steps: [
    S("진분수의 덧셈", () => { const [a, b] = pf(12), [c, d] = pf(12); if (b === d) return [null]; return [`${a}${b}+${c}${d}`, P(eq(`${F(a, b)} + ${F(c, d)}`), ans(qa(Q(a, b), Q(c, d))))]; }),
    S("진분수의 뺄셈", () => { const [a, b] = pf(12), [c, d] = pf(12); if (b === d || a * d <= c * b) return [null]; return [`${a}${b}-${c}${d}`, P(eq(`${F(a, b)} − ${F(c, d)}`), ans(qs(Q(a, b), Q(c, d))))]; }),
    S("대분수의 덧셈", () => { const [a, b] = pf(10), [c, d] = pf(10), x = ri(1, 5), y = ri(1, 5); if (b === d) return [null]; return [`${x}${a}${b}+${y}${c}${d}`, P(eq(`${fm(x, a, b)} + ${fm(y, c, d)}`), ans(qa(Q(x * b + a, b), Q(y * d + c, d))))]; }),
    S("대분수의 뺄셈 (받아내림 없음)", () => { const [a, b] = pf(10), [c, d] = pf(10), x = ri(2, 7), y = ri(1, x - 1); if (b === d || a * d <= c * b) return [null]; return [`${x}${a}${b}-${y}${c}${d}`, P(eq(`${fm(x, a, b)} − ${fm(y, c, d)}`), ans(qs(Q(x * b + a, b), Q(y * d + c, d))))]; }),
    S("받아내림이 있는 대분수의 뺄셈", () => { const [a, b] = pf(10), [c, d] = pf(10), x = ri(2, 7), y = ri(1, x - 1); if (b === d || a * d >= c * b) return [null]; return [`${x}${a}${b}-${y}${c}${d}`, P(eq(`${fm(x, a, b)} − ${fm(y, c, d)}`), ans(qs(Q(x * b + a, b), Q(y * d + c, d))))]; }),
  ] },
  { sem: 2, name: "분수의 곱셈", steps: [
    S("분수 × 자연수", () => { const [a, b] = pf(12), k = ri(2, 12); if (coin(0.35)) { const w = ri(1, 4); return [`m${w}${a}${b}x${k}`, P(eq(`${fm(w, a, b)} × ${k}`), ans(qm(Q(w * b + a, b), Q(k))))]; } return [`${a}${b}x${k}`, P(eq(`${F(a, b)} × ${k}`), ans(qm(Q(a, b), Q(k))))]; }),
    S("자연수 × 분수", () => { const [a, b] = pf(12), k = ri(2, 12); if (coin(0.35)) { const w = ri(1, 4); return [`m${k}x${w}${a}${b}`, P(eq(`${k} × ${fm(w, a, b)}`), ans(qm(Q(w * b + a, b), Q(k))))]; } return [`${k}x${a}${b}`, P(eq(`${k} × ${F(a, b)}`), ans(qm(Q(a, b), Q(k))))]; }),
    S("진분수 × 진분수", () => { const [a, b] = pf(12), [c, d] = pf(12); return [`${a}${b}x${c}${d}`, P(eq(`${F(a, b)} × ${F(c, d)}`), ans(qm(Q(a, b), Q(c, d))))]; }),
    S("대분수의 곱셈", () => { const [a, b] = pf(8), [c, d] = pf(8), x = ri(1, 4), y = ri(1, 3); return [`${x}${a}${b}x${y}${c}${d}`, P(eq(`${fm(x, a, b)} × ${fm(y, c, d)}`), ans(qm(Q(x * b + a, b), Q(y * d + c, d))))]; }),
    S("세 분수의 곱셈", () => { const [a, b] = pf(10), [c, d] = pf(10), [e, f] = pf(10); return [`${a}${b}${c}${d}${e}${f}`, P(eq(`${F(a, b)} × ${F(c, d)} × ${F(e, f)}`), ans(qm(qm(Q(a, b), Q(c, d)), Q(e, f))))]; }),
  ] },
  { sem: 2, name: "소수의 곱셈", steps: [
    S("소수 × 자연수", () => { const p = coin(0.6) ? 1 : 2, a = ri(2, p === 1 ? 99 : 999), k = ri(2, 12); if (a % 10 === 0) return [null]; return [`${a},${p}x${k}`, P(eq(`${ds(a, p)} × ${k}`), ds(a * k, p))]; }),
    S("자연수 × 소수", () => { const p = coin(0.6) ? 1 : 2, a = ri(2, p === 1 ? 99 : 999), k = ri(2, 30); if (a % 10 === 0) return [null]; return [`${k}x${a},${p}`, P(eq(`${k} × ${ds(a, p)}`), ds(a * k, p))]; }),
    S("소수 × 소수", () => { const pa = ri(1, 2), pb = 1, a = ri(2, pa === 1 ? 99 : 499), b = ri(2, 99); if (a % 10 === 0 || b % 10 === 0) return [null]; return [`${a},${pa}x${b}`, P(eq(`${ds(a, pa)} × ${ds(b, pb)}`), ds(a * b, pa + pb))]; }),
    S("곱의 소수점 위치", () => {
      const p = ri(1, 3), a = ri(11, 999); if (a % 10 === 0) return [null];
      const k = pick([1, 2, 3]);
      if (coin()) return [`${a},${p}x${k}`, P(eq(`${ds(a, p)} × ${10 ** k}`), ds(a * 10 ** k, p))];
      return [`${a}x0.${k}`, P(eq(`${a} × ${ds(1, k)}`), ds(a, k))];
    }, { n: 24, cols: 3 }),
  ] },
];

const E6 = [
  { sem: 1, name: "분수의 나눗셈", steps: [
    S("(자연수) ÷ (자연수)의 몫을 분수로", () => { const a = ri(1, 15), b = ri(2, 12); if (a % b === 0) return [null]; return [`${a}/${b}`, P(eq(`${a} ÷ ${b}`), ans(Q(a, b)))]; }),
    S("진분수 ÷ 자연수", () => { const [a, b] = pf(12), k = ri(2, 9); return [`${a}${b}/${k}`, P(eq(`${F(a, b)} ÷ ${k}`), ans(qd(Q(a, b), Q(k))))]; }),
    S("가분수 ÷ 자연수", () => { const b = ri(2, 9), a = ri(b + 1, 4 * b), k = ri(2, 9); if (gcd(a, b) !== 1) return [null]; return [`${a}${b}/${k}`, P(eq(`${F(a, b)} ÷ ${k}`), ans(qd(Q(a, b), Q(k))))]; }),
    S("대분수 ÷ 자연수", () => { const [a, b] = pf(9), w = ri(1, 8), k = ri(2, 12); return [`${w}${a}${b}/${k}`, P(eq(`${fm(w, a, b)} ÷ ${k}`), ans(qd(Q(w * b + a, b), Q(k))))]; }),
  ] },
  { sem: 1, name: "소수의 나눗셈", steps: [
    S("소수 ÷ 자연수 (몫이 1보다 큼)", () => { const k = ri(2, 9), q = ri(101, 999); if (q % 10 === 0) return [null]; const p = coin() ? 2 : 1, qq = p === 1 ? ri(11, 99) : q; if (qq % 10 === 0) return [null]; return [`${qq * k},${p}/${k}`, P(eq(`${ds(qq * k, p)} ÷ ${k}`), ds(qq, p))]; }),
    S("소수 ÷ 자연수 (몫이 1보다 작음)", () => { const k = ri(2, 9), q = ri(11, 99); if (q % 10 === 0 || q * k >= 100 * k) return [null]; return [`${q * k}/${k}`, P(eq(`${ds(q * k, 2)} ÷ ${k}`), ds(q, 2))]; }),
    S("소수점 아래 0을 내려 계산하기", () => { const k = pick([2, 4, 5, 6, 8]), q = ri(11, 999); if (q % 10 === 0) return [null]; const a = q * k; if (a % 10 !== 0) return [null]; return [`${a}/${k}`, P(eq(`${ds(a, 2)} ÷ ${k}`), ds(q, 2))]; }),
    S("몫의 소수 첫째 자리에 0이 있는 나눗셈", () => { const k = ri(2, 9), w = ri(1, 9), q = w * 100 + ri(1, 9); return [`${q * k}/${k}`, P(eq(`${ds(q * k, 2)} ÷ ${k}`), ds(q, 2))]; }),
    S("(자연수) ÷ (자연수)의 몫을 소수로", () => { const k = pick([2, 4, 5, 8, 20, 25]), a = ri(1, 40); if (a % k === 0) return [null]; const v = (a * 1000) / k; if (!Number.isInteger(v)) return [null]; return [`${a}/${k}`, P(eq(`${a} ÷ ${k}`), ds(v, 3))]; }),
  ] },
  { sem: 1, name: "비와 비율", steps: [
    S("비율을 분수와 소수로", () => { const b = pick([2, 4, 5, 8, 10, 20, 25, 50]), a = ri(1, b * 2); if (a === b) return [null]; return [`${a}:${b}`, P(`${a} : ${b}`, `${fq(Q(a, b))} , ${ds((a * 1000) / b, 3)}`)]; }, { inst: "비율을 기약분수와 소수로 나타내세요." }),
    S("백분율", () => {
      const f = ri(0, 2), pc = ri(1, 99);
      if (f === 0) return [`d${pc}`, P(`${ds(pc, 2)} = ${PB} %`, pc)];
      if (f === 1) { const x = Q(pc, 100); if (x.d > 50) return [null]; return [`f${pc}`, P(`${F(x.n, x.d)} = ${PB} %`, pc)]; }
      return [`p${pc}`, P(`${pc} % 를 소수로`, ds(pc, 2))];
    }, { inst: "알맞은 수를 쓰세요." }),
  ] },
  { sem: 2, name: "분수의 나눗셈", steps: [
    S("분모가 같은 분수의 나눗셈", () => { const d = ri(3, 15), a = ri(1, d - 1), b = ri(1, d - 1); if (a === b) return [null]; return [`${a}${b}/${d}`, P(eq(`${F(a, d)} ÷ ${F(b, d)}`), ans(Q(a, b)))]; }),
    S("분모가 다른 분수의 나눗셈", () => { const [a, b] = pf(12), [c, d] = pf(12); if (b === d) return [null]; return [`${a}${b}/${c}${d}`, P(eq(`${F(a, b)} ÷ ${F(c, d)}`), ans(qd(Q(a, b), Q(c, d))))]; }),
    S("(자연수) ÷ (분수)", () => { const [c, d] = pf(12), k = ri(2, 15); return [`${k}/${c}${d}`, P(eq(`${k} ÷ ${F(c, d)}`), ans(qd(Q(k), Q(c, d))))]; }),
    S("가분수의 나눗셈", () => { const b = ri(2, 9), a = ri(b + 1, 3 * b), [c, d] = pf(9); if (gcd(a, b) !== 1) return [null]; return [`${a}${b}/${c}${d}`, P(eq(`${F(a, b)} ÷ ${F(c, d)}`), ans(qd(Q(a, b), Q(c, d))))]; }),
    S("대분수의 나눗셈", () => { const [a, b] = pf(9), [c, d] = pf(9), x = ri(1, 6); if (coin(0.6)) return [`${x}${a}${b}/${c}${d}`, P(eq(`${fm(x, a, b)} ÷ ${F(c, d)}`), ans(qd(Q(x * b + a, b), Q(c, d))))]; const y = ri(1, 3); return [`${x}${a}${b}/${y}${c}${d}`, P(eq(`${fm(x, a, b)} ÷ ${fm(y, c, d)}`), ans(qd(Q(x * b + a, b), Q(y * d + c, d))))]; }),
  ] },
  { sem: 2, name: "소수의 나눗셈", steps: [
    S("자릿수가 같은 소수의 나눗셈", () => { const p = ri(1, 2), b = ri(2, p === 1 ? 99 : 999), q = ri(2, 15); if (b % 10 === 0) return [null]; return [`${b * q},${p}/${b}`, P(eq(`${ds(b * q, p)} ÷ ${ds(b, p)}`), q)]; }),
    S("자릿수가 다른 소수의 나눗셈", () => { const b = ri(11, 99), q = ri(11, 99); if (b % 10 === 0 || q % 10 === 0) return [null]; return [`${b * q}/${b}`, P(eq(`${ds(b * q, 2)} ÷ ${ds(b, 1)}`), ds(q, 1))]; }),
    S("(자연수) ÷ (소수)", () => { const p = ri(1, 2), b = ri(2, p === 1 ? 99 : 999), q = ri(2, 60); if (b % 10 === 0 || (b * q) % 10 ** p) return [null]; return [`${q}/${b},${p}`, P(eq(`${(b * q) / 10 ** p} ÷ ${ds(b, p)}`), q)]; }),
    S("몫을 반올림하여 나타내기", () => {
      const a = ri(11, 999), b = ri(3, 99), pa = ri(0, 1), pb = 1, k = ri(1, 2);
      if (a % 10 === 0 || b % 10 === 0) return [null];
      const num = a * 10 ** pb, den = b * 10 ** pa; // a/10^pa ÷ b/10^pb
      if ((num * 10 ** (k + 1)) % den === 0) return [null];
      const r = Math.floor((2 * num * 10 ** k + den) / (2 * den));
      return [`${a},${pa}/${b},${k}`, P(`${ds(a, pa)} ÷ ${ds(b, pb)} <small>(소수 ${k === 1 ? "첫째" : "둘째"} 자리까지)</small>`, ds(r, k))];
    }, { n: 16, inst: "몫을 반올림하여 주어진 자리까지 나타내세요." }),
    S("나누어 주고 남는 양 (몫과 나머지)", () => { const k = ri(2, 9), q = ri(2, 20), r = ri(1, k * 10 - 1); if (r % 10 === 0) return [null]; const a = k * q * 10 + r; return [`${a}/${k}`, P(`${ds(a, 1)} ÷ ${k} = ${PB} ··· ${PB}`, `${q} ··· ${ds(r, 1)}`)]; }, { inst: "몫을 자연수까지 구하고 나머지를 쓰세요." }),
  ] },
  { sem: 2, name: "비례식과 비례배분", steps: [
    S("비례식 풀기", () => { const a = ri(1, 12), b = ri(1, 12), k = ri(2, 9); if (a === b) return [null]; const c = a * k, d = b * k, f = ri(0, 3); const t = [[a, b, c, BX], [a, b, BX, d], [a, BX, c, d], [BX, b, c, d]][f]; return [`${a}${b}${k}${f}`, P(`${t[0]} : ${t[1]} = ${t[2]} : ${t[3]}`, [d, c, b, a][f])]; }, { inst: "□ 안에 알맞은 수를 쓰세요." }),
    S("비례배분", () => { const a = ri(1, 9), b = ri(1, 9); if (a === b || gcd(a, b) > 1) return [null]; const n = (a + b) * ri(2, 20); return [`${n}${a}${b}`, P(`${n}${josa(n, "을", "를")} ${a} : ${b}로 비례배분`, `${(n * a) / (a + b)}, ${(n * b) / (a + b)}`)]; }, { inst: "비례배분하세요." }),
  ] },
];

// ---------- 중학교 ----------
const rq = (fr = 0.3, M = 12) => (coin(fr) ? (() => { const [a, b] = pf(9); return Q(sgn() * a, b); })() : Q(sgn() * ri(2, M)));
const sn = (x, first) => (first || x.n >= 0 ? fq(x) : `(${fq(x)})`);
const xs = (s) => (s === 1 ? "" : s === -1 ? MI : N(s));
const xEq = (s) => `x = ${fq(typeof s === "number" ? Q(s) : s)}`;
const powH = (base, n) => `${base}<sup>${n}</sup>`;
const primeF = (n) => { const o = []; for (let p = 2; p <= n; p++) { let e = 0; while (n % p === 0) { n /= p; e++; } if (e) o.push(e > 1 ? powH(p, e) : String(p)); } return o.join(" × "); };
const isPrime = (n) => { if (n < 2) return false; for (let k = 2; k * k <= n; k++) if (n % k === 0) return false; return true; };
// 일차식 ax+b (Q 계수)
const L = (a, b, v = "x") => lin([[a, v], [b, ""]]);
const evalP = (p, val) => { let s = Q(0); for (const [k, c] of p) { let t = c; const e = unkey(k); for (const v in e) t = qm(t, Q(val[v] ** e[v])); s = qa(s, t); } return s; };
const vars2 = () => pick([["x", "y"], ["a", "b"]]);
const ineqAns = (op, s) => `x ${op} ${fq(s)}`;
const flip = { "<": "&gt;", "&gt;": "<", "≤": "≥", "≥": "≤" };
const ineqOps = ["<", "&gt;", "≤", "≥"];

const M1 = [
  { name: "소인수분해", steps: [
    S("소인수분해하기", () => { const ps = [2, 2, 2, 3, 3, 5, 7, 11, 13]; let n = 1, k = ri(2, 5); for (let i = 0; i < k; i++) n *= pick(ps); if (n < 12 || n > 600 || isPrime(n)) return [null]; return [`${n}`, P(`${n}`, primeF(n))]; }, { inst: "소인수분해하세요." }),
    S("최대공약수", () => { const g = ri(2, 30), a = ri(2, 12), b = ri(2, 12); if (a === b || gcd(a, b) !== 1 || g * Math.max(a, b) > 300) return [null]; return [`${g * a},${g * b}`, P(`(${g * a}, ${g * b})`, g)]; }, { inst: "두 수의 최대공약수를 구하세요." }),
    S("최소공배수", () => { const a = ri(6, 90), b = ri(6, 90); if (a === b || lcm(a, b) > 1000 || gcd(a, b) === 1) return [null]; return [`${Math.min(a, b)},${Math.max(a, b)}`, P(`(${a}, ${b})`, lcm(a, b))]; }, { inst: "두 수의 최소공배수를 구하세요." }),
  ] },
  { name: "정수와 유리수", steps: [
    S("정수와 유리수의 덧셈", () => { const x = rq(), y = rq(); return [`${fq(x)}+${fq(y)}`, P(eq(`${sgq(x)} + ${sgq(y)}`), fq(qa(x, y)))]; }),
    S("정수와 유리수의 뺄셈", () => { const x = rq(), y = rq(); return [`${fq(x)}-${fq(y)}`, P(eq(`${sgq(x)} − ${sgq(y)}`), fq(qs(x, y)))]; }),
    S("덧셈과 뺄셈이 섞인 계산", () => { const k = ri(3, 4), xs_ = Array.from({ length: k }, () => rq(0.2)), ops = xs_.slice(1).map(() => pick(["+", "−"])); let v = xs_[0]; ops.forEach((o, i) => (v = o === "+" ? qa(v, xs_[i + 1]) : qs(v, xs_[i + 1]))); return [xs_.map(fq).join(ops.join("")), P(eq(xs_.map((x, i) => (i ? ` ${ops[i - 1]} ` : "") + sgq(x)).join("")), fq(v))]; }),
    S("정수와 유리수의 곱셈", () => { const k = ri(2, 3), xs_ = Array.from({ length: k }, () => (coin(0.3) ? rq(1) : Q(sgn() * ri(2, 9)))); const v = xs_.reduce(qm); if (Math.abs(v.n) > 400) return [null]; return [xs_.map(fq).join("x"), P(eq(xs_.map(sgq).join(" × ")), fq(v))]; }),
    S("거듭제곱의 계산", () => {
      const f = ri(0, 3), a = ri(1, 5), n = ri(2, a <= 2 ? 5 : 3);
      if (f === 0) return [`p${a}${n}`, P(eq(powH(`(${MI}${a})`, n)), N((-a) ** n))];
      if (f === 1) return [`m${a}${n}`, P(eq(MI + powH(a, n)), N(-(a ** n)))];
      if (f === 2) { const [p, q] = pf(5); const s = sgn(), m = ri(2, 3); return [`f${s}${p}${q}${m}`, P(eq(powH(`(${s < 0 ? MI : ""}${F(p, q)})`, m)), fq(Q((s * p) ** m, q ** m)))]; }
      const b = ri(1, 4), m = ri(2, 3); return [`x${a}${n}${b}${m}`, P(eq(`${powH(`(${MI}${a})`, n)} × ${powH(b === 1 ? `(${MI}1)` : b, m)}`), N((-a) ** n * (b === 1 ? (-1) ** m : b ** m)))];
    }),
    S("정수와 유리수의 나눗셈", () => { const x = rq(0.4, 30), y = rq(0.4, 9); const v = qd(x, y); if (Math.abs(v.n) > 200 || v.d > 30) return [null]; return [`${fq(x)}/${fq(y)}`, P(eq(`${sgq(x)} ÷ ${sgq(y)}`), fq(v))]; }),
    S("곱셈과 나눗셈의 혼합 계산", () => { const x = rq(0.3), y = rq(0.3, 9), z = rq(0.3, 9), o1 = pick(["×", "÷"]), o2 = pick(["×", "÷"]); const f = (u, o, w) => (o === "×" ? qm(u, w) : qd(u, w)); const v = f(f(x, o1, y), o2, z); if (Math.abs(v.n) > 200 || v.d > 30) return [null]; return [`${fq(x)}${o1}${fq(y)}${o2}${fq(z)}`, P(eq(`${sn(x, 1)} ${o1} ${sn(y)} ${o2} ${sn(z)}`), fq(v))]; }),
    S("괄호와 거듭제곱이 있는 혼합 계산", () => {
      const f = ri(0, 2), a = nz(-5, 5), b = ri(2, 6), c = nz(-12, 12), d = nz(-4, 4);
      if (f === 0) { if (c % d) return [null]; const v = a * a * b - c / d; return [`0${a}${b}${c}${d}`, P(eq(`${powH(a < 0 ? `(${N(a)})` : a, 2)} × ${b} − ${c < 0 ? `(${N(c)})` : c} ÷ ${d < 0 ? `(${N(d)})` : d}`), N(v))]; }
      if (f === 1) { const e = ri(2, 9), g = ri(2, 4); const v = e - (a ** 2 - d) * g; return [`1${a}${d}${e}${g}`, P(eq(`${e} − {${powH(a < 0 ? `(${N(a)})` : a, 2)} ${d < 0 ? "+" : "−"} ${Math.abs(d)}} × ${g}`), N(v))]; }
      const [p, q] = pf(4); const v = qa(qm(Q(-(p ** 2), q ** 2), Q(b * q * q)), Q(c)); return [`2${p}${q}${b}${c}`, P(eq(`${MI}${powH(`(${F(p, q)})`, 2)} × ${b * q * q} + ${c < 0 ? `(${N(c)})` : c}`), fq(v))];
    }, { n: 16 }),
  ] },
  { name: "문자와 식", steps: [
    S("식의 값", () => { const [x, y] = ["x", "y"], two = coin(0.4), vx = nz(-4, 4), vy = nz(-4, 4); const p = two ? poly([nz(-4, 4), { x: 1 }], [nz(-4, 4), { y: 1 }], [ri(-5, 5), {}]) : poly([nz(-3, 3), { x: 2 }], [ri(-5, 5), { x: 1 }], [ri(-6, 6), {}]); if (p.size < 2) return [null]; const v = evalP(p, { x: vx, y: vy }); return [`${ph(p)}${vx}${two ? vy : ""}`, P(`${two ? `x = ${N(vx)}, y = ${N(vy)}` : `x = ${N(vx)}`} 일 때, ${ph(p)} 의 값`, fq(v))]; }, { n: 16 }),
    S("일차식과 수의 곱셈", () => { const a = nz(-9, 9), b = nz(-9, 9), k = nz(-6, 6); if (Math.abs(k) === 1) return [null]; const r = L(a * k, b * k); return coin() ? [`${k}(${a},${b})`, P(eq(`${N(k)}(${L(a, b)})`), r)] : [`(${a},${b})${k}`, P(eq(`(${L(a, b)}) × ${k < 0 ? `(${N(k)})` : k}`), r)]; }),
    S("일차식과 수의 나눗셈", () => { const k = nz(-6, 6), a = nz(-6, 6) * k, b = nz(-6, 6) * k; if (Math.abs(k) === 1) return [null]; if (coin(0.3)) { const [p, q] = pf(5); const s = sgn(); const A = a * p, B = b * p; const div = Q(s * p, q); return [`f(${A},${B})${s}${p}${q}`, P(eq(`(${L(A, B)}) ÷ (${s < 0 ? MI : ""}${F(p, q)})`), L(qd(Q(A), div), qd(Q(B), div)))]; } return [`(${a},${b})/${k}`, P(eq(`(${L(a, b)}) ÷ ${k < 0 ? `(${N(k)})` : k}`), L(a / k, b / k))]; }),
    S("동류항 정리하기", () => { const a = nz(-9, 9), b = ri(-9, 9), c = nz(-9, 9), d = nz(-9, 9); if (a + c === 0 && b + d === 0) return [null]; const t = [[a, "x"], [b, ""], [c, "x"], [d, ""]]; if (coin()) [t[1], t[2]] = [t[2], t[1]]; return [`${a},${b},${c},${d}`, P(eq(lin(t)), L(a + c, b + d))]; }),
    S("괄호가 있는 일차식의 계산", () => { const k1 = nz(-5, 5), k2 = nz(2, 5), a1 = nz(-6, 6), b1 = nz(-9, 9), a2 = nz(-6, 6), b2 = nz(-9, 9), op = pick(["+", "−"]); const s = op === "+" ? 1 : -1; return [`${k1}${a1}${b1}${op}${k2}${a2}${b2}`, P(eq(`${k1 === 1 ? "" : k1 === -1 ? MI : N(k1)}(${L(a1, b1)}) ${op} ${k2}(${L(a2, b2)})`), L(k1 * a1 + s * k2 * a2, k1 * b1 + s * k2 * b2))]; }),
    S("분수 꼴 일차식의 계산", () => { const d1 = ri(2, 6), d2 = ri(2, 6), a1 = nz(-5, 5), b1 = nz(-7, 7), a2 = nz(-5, 5), b2 = nz(-7, 7), op = pick(["+", "−"]); if (d1 === d2) return [null]; const s = op === "+" ? 1 : -1; const A = qa(Q(a1, d1), Q(s * a2, d2)), B = qa(Q(b1, d1), Q(s * b2, d2)); return [`${d1}${a1}${b1}${op}${d2}${a2}${b2}`, P(eq(`${F(L(a1, b1), d1)} ${op} ${F(L(a2, b2), d2)}`), L(A, B))]; }, { n: 16 }),
  ] },
  { name: "일차방정식", steps: [
    S("이항하여 풀기", () => { const s = nz(-9, 9), a = nz(-9, 9), c = coin(0.3) ? 0 : nz(-9, 9), b = ri(-12, 12); if (a === c) return [null]; const d = (a - c) * s + b; return [`${a}${b}${c}${d}`, P(`${L(a, b)} = ${L(c, d)}`, xEq(s))]; }, { inst: "일차방정식을 푸세요." }),
    S("괄호가 있는 일차방정식", () => { const s = nz(-8, 8), k1 = nz(-5, 5), k2 = nz(-5, 5), p = nz(-6, 6), q = nz(-6, 6); if (k1 === k2) return [null]; const r = k1 * (s + p) - k2 * (s + q); if (Math.abs(r) > 30) return [null]; const kH = (k) => (k === 1 ? "" : k === -1 ? MI : N(k)); return [`${k1}${p}${k2}${q}${r}`, P(`${kH(k1)}(${L(1, p)}) = ${kH(k2)}(${L(1, q)})${r ? (r < 0 ? ` ${MI} ${-r}` : ` + ${r}`) : ""}`, xEq(s))]; }, { inst: "일차방정식을 푸세요." }),
    S("계수가 소수인 일차방정식", () => { const s = nz(-8, 8), A = nz(-15, 15), C = nz(-15, 15), B = ri(-30, 30); if (A === C) return [null]; const D = (A - C) * s + B; if ([A, B, C, D].filter((v) => v % 10).length < 3 || Math.abs(D) > 99) return [null]; return [`${A}${B}${C}${D}`, P(`${dlin([[A, "x"], [B, ""]])} = ${dlin([[C, "x"], [D, ""]])}`, xEq(s))]; }, { inst: "일차방정식을 푸세요." }),
    S("계수가 분수인 일차방정식", () => { const s = nz(-6, 6) * pick([1, 2, 3, 6]), a = Q(nz(-3, 3), ri(2, 4)), c = Q(nz(-3, 3), ri(2, 6)), b = Q(ri(-5, 5), ri(1, 3)); if (qeq(a, c) || Math.abs(s) > 18) return [null]; const d = qa(qm(qs(a, c), Q(s)), b); if (d.d > 12) return [null]; return [`${fq(a)}${fq(b)}${fq(c)}${s}`, P(`${L(a, b)} = ${L(c, d)}`, xEq(s))]; }, { n: 16, inst: "일차방정식을 푸세요." }),
  ] },
];

const M2 = [
  { name: "유리수와 순환소수", steps: [
    S("순환소수를 분수로", () => {
      const I = ri(0, 3), al = coin(0.4) ? 1 : 0, rl = coin(0.6) ? 1 : 2;
      const a = al ? String(ri(0, 9)) : "", r = rl === 1 ? String(ri(1, 8)) : String(ri(10, 98));
      if (rl === 2 && r[0] === r[1]) return [null];
      if (al && a === r.at(-1)) return [null];
      if (!I && !a && r === "0") return [null];
      const A = Number(I + a + r), B = Number(I + a), den = Number("9".repeat(rl) + "0".repeat(al));
      const x = Q(A - B, den), dot = (ch) => `<span class="dot">${ch}</span>`;
      const rH = rl === 1 ? dot(r) : dot(r[0]) + dot(r[1]);
      return [`${I}.${a}(${r})`, P(eq(`${I}.${a}${rH}`), fq(x))];
    }, { n: 24, cols: 3, inst: "기약분수로 나타내세요." }),
    S("유한소수로 나타낼 수 있는 분수", () => { let d = ri(6, 120), n = ri(1, d - 1); if (coin(0.45)) { const d0 = pick([2, 4, 5, 8, 10, 16, 20, 25, 40, 50]), k = pick([3, 6, 7, 9, 11, 12, 13]), m = ri(1, d0 - 1); if (gcd(m, d0) !== 1 || d0 * k > 200) return [null]; d = d0 * k; n = m * k; } const x = Q(n, d); let t = x.d; while (t % 2 === 0) t /= 2; while (t % 5 === 0) t /= 5; return [`${n}/${d}`, P(F(n, d), t === 1 ? "○" : "×")]; }, { n: 24, cols: 3, inst: "유한소수로 나타낼 수 있으면 ○, 없으면 × 하세요." }),
  ] },
  { name: "식의 계산", steps: [
    S("지수법칙", () => {
      const v = pick(["a", "x"]), w = v === "a" ? "b" : "y", m = ri(2, 6), n = ri(2, 5), f = ri(0, 4);
      if (f === 0) return [`0${v}${m}${n}`, P(eq(`${powH(v, m)} × ${powH(v, n)}`), powH(v, m + n))];
      if (f === 1) return [`1${v}${m}${n}`, P(eq(powH(`(${powH(v, m)})`, n)), powH(v, m * n))];
      if (f === 2) { if (m === n) return [`2${v}${m}`, P(eq(`${powH(v, m)} ÷ ${powH(v, n)}`), "1")]; return [`2${v}${m}${n}`, P(eq(`${powH(v, m)} ÷ ${powH(v, n)}`), m > n ? SUPV(v, m - n) : F(1, SUPV(v, n - m)))]; }
      if (f === 3) { const k = ri(2, 3); return [`3${v}${m}${n}${k}`, P(eq(powH(`(${v}${SUPV(w, m)})`, k)), `${SUPV(v, k)}${SUPV(w, m * k)}`)]; }
      const k = ri(2, 3); return [`4${v}${m}${k}`, P(eq(powH(`(${F(SUPV(v, m), w)})`, k)), F(SUPV(v, m * k), SUPV(w, k)))];
    }, { n: 24, cols: 3 }),
    S("단항식의 곱셈", () => { const A = poly([nz(-6, 6), { x: ri(0, 3), y: ri(0, 2) }]), B = poly([nz(-6, 6), { x: ri(0, 3), y: ri(0, 2) }]); if (coin(0.3)) { const k = 2, C = ppow(A, k); if (ph(A).length > 30) return [null]; const r = pmul(C, B); return [`${ph(A)}^2${ph(B)}`, P(eq(`${powH(`(${ph(A)})`, 2)} × ${monoP(B)}`), ph(r))]; } return [`${ph(A)}*${ph(B)}`, P(eq(`${monoP(A, 1)} × ${monoP(B)}`), ph(pmul(A, B)))]; }),
    S("단항식의 나눗셈", () => { const B = poly([nz(-5, 5), { x: ri(0, 2), y: ri(0, 2) }]), C = poly([nz(-5, 5), { x: ri(0, 2), y: ri(0, 2) }]); if (![...B.keys()][0] && ![...C.keys()][0]) return [null]; if (coin(0.3)) { const [p, q] = pf(4); const Bf = pscale(B, Q(1, 1)); const bk = [...B.keys()][0], bc = B.get(bk); const Bq = new Map([[bk, qm(bc, Q(p, q))]]); const Cq = pscale(C, q); const A = pmul(Bq, Cq); return [`${ph(A)}/${ph(Bq)}`, P(eq(`${monoP(A, 1)} ÷ ${monoP(Bq)}`), ph(Cq))]; } const A = pmul(B, C); return [`${ph(A)}/${ph(B)}`, P(eq(`${monoP(A, 1)} ÷ ${monoP(B)}`), ph(C))]; }),
    S("단항식의 곱셈과 나눗셈", () => { const A = poly([nz(-8, 8), { x: ri(1, 3), y: ri(0, 3) }]), B = poly([nz(-6, 6), { x: ri(0, 2), y: ri(0, 2) }]), C = poly([nz(-6, 6), { x: ri(0, 2), y: ri(0, 2) }]); const AB = pmul(A, B), ck = [...C.keys()][0], ak = [...AB.keys()][0]; const ea = unkey(ak), ec = unkey(ck); for (const v of ["x", "y"]) if ((ea[v] || 0) < (ec[v] || 0)) return [null]; const q = qd(AB.get(ak), C.get(ck)); if (!qi(q)) return [null]; const e = {}; for (const v of ["x", "y"]) if ((ea[v] || 0) - (ec[v] || 0)) e[v] = (ea[v] || 0) - (ec[v] || 0); const D = poly([q, e]); return [`${ph(A)}${ph(B)}${ph(C)}`, P(eq(`${monoP(A, 1)} × ${monoP(B)} ÷ ${monoP(C)}`), ph(D))]; }, { n: 16 }),
    S("다항식의 덧셈과 뺄셈", () => { const [x, y] = vars2(); const mk = () => (coin(0.35) ? poly([nz(-5, 5), { [x]: 2 }], [nz(-7, 7), { [x]: 1 }], [ri(-9, 9), {}]) : poly([nz(-7, 7), { [x]: 1 }], [nz(-7, 7), { [y]: 1 }], [ri(-9, 9), {}])); const A = mk(), B = mk(), op = pick(["+", "−"]), k = coin(0.4) ? ri(2, 3) : 1; const r = op === "+" ? padd(A, pscale(B, k)) : psub(A, pscale(B, k)); return [`${ph(A)}${op}${k}${ph(B)}`, P(eq(`(${ph(A)}) ${op} ${k > 1 ? k : ""}(${ph(B)})`), ph(r))]; }, { n: 16 }),
    S("다항식과 단항식의 곱셈", () => { const m = poly([nz(-5, 5), { x: ri(0, 2), y: ri(0, 1) }]); if (![...m.keys()][0]) return [null]; const A = poly([nz(-5, 5), { x: 1 }], [nz(-5, 5), { y: 1 }], [ri(-5, 5), {}]); const r = pmul(m, A); return coin() ? [`${ph(m)}(${ph(A)})`, P(eq(`${monoP(m, 1, 1)}(${ph(A)})`), ph(r))] : [`(${ph(A)})${ph(m)}`, P(eq(`(${ph(A)}) × ${monoP(m)}`), ph(r))]; }),
    S("다항식과 단항식의 나눗셈", () => { const m = poly([nz(-4, 4), { x: ri(1, 2), y: ri(0, 1) }]); const A = poly([nz(-5, 5), { x: ri(1, 2), y: ri(0, 1) }], [nz(-5, 5), { y: ri(1, 2) }], [ri(-5, 5), { x: 1 }]); if (A.size < 2) return [null]; const T = pmul(A, m); if (coin(0.3)) { const [p, q] = pf(4); const mk = [...m.keys()][0]; const mq = new Map([[mk, qm(m.get(mk), Q(p, q))]]); const Tq = pmul(pscale(A, Q(p, q)), m); const R_ = pscale(A, Q(1)); return [`${ph(Tq)}/${ph(mq)}`, P(eq(`(${ph(Tq)}) ÷ ${monoP(mq)}`), ph(R_))]; } return [`${ph(T)}/${ph(m)}`, P(eq(`(${ph(T)}) ÷ ${monoP(m)}`), ph(A))]; }, { n: 16 }),
    S("식의 값", () => { const vx = nz(-3, 3), vy = nz(-3, 3); const A = poly([nz(-4, 4), { x: 2 }], [nz(-5, 5), { x: 1, y: 1 }], [ri(-5, 5), { y: 1 }]); if (A.size < 2) return [null]; return [`${ph(A)}${vx}${vy}`, P(`x = ${N(vx)}, y = ${N(vy)} 일 때, ${ph(A)} 의 값`, fq(evalP(A, { x: vx, y: vy })))]; }, { n: 16 }),
  ] },
  { name: "일차부등식", steps: [
    S("일차부등식 풀기", () => { const s = nz(-8, 8), a = nz(-7, 7), c = coin(0.4) ? 0 : nz(-7, 7), b = ri(-12, 12), op = pick(ineqOps); if (a === c) return [null]; const d = (a - c) * s + b; return [`${a}${b}${c}${d}${op}`, P(`${L(a, b)} ${op} ${L(c, d)}`, ineqAns(a - c > 0 ? op : flip[op], Q(s)))]; }, { inst: "일차부등식을 푸세요." }),
    S("괄호가 있는 일차부등식", () => { const s = nz(-7, 7), k1 = nz(-4, 4), k2 = nz(-4, 4), p = nz(-6, 6), q = nz(-6, 6), op = pick(ineqOps); if (k1 === k2) return [null]; const r = k1 * (s + p) - k2 * (s + q); const kH = (k) => (k === 1 ? "" : k === -1 ? MI : N(k)); return [`${k1}${p}${k2}${q}${op}`, P(`${kH(k1)}(${L(1, p)}) ${op} ${kH(k2)}(${L(1, q)})${r ? (r < 0 ? ` ${MI} ${-r}` : ` + ${r}`) : ""}`, ineqAns(k1 - k2 > 0 ? op : flip[op], Q(s)))]; }, { inst: "일차부등식을 푸세요." }),
    S("계수가 소수·분수인 일차부등식", () => { const s = nz(-6, 6) * pick([1, 2, 6]), a = Q(nz(-3, 3), ri(2, 4)), c = Q(nz(-3, 3), ri(2, 6)), b = Q(ri(-5, 5), ri(1, 3)), op = pick(ineqOps); if (qeq(a, c) || Math.abs(s) > 18) return [null]; const d = qa(qm(qs(a, c), Q(s)), b); if (d.d > 12) return [null]; return [`${fq(a)}${fq(b)}${fq(c)}${s}${op}`, P(`${L(a, b)} ${op} ${L(c, d)}`, ineqAns(qs(a, c).n > 0 ? op : flip[op], Q(s)))]; }, { n: 16, inst: "일차부등식을 푸세요." }),
  ] },
  { name: "연립일차방정식", steps: [
    S("가감법으로 풀기", () => sysGen((x, y) => { const a = nz(-6, 6), b = nz(-6, 6); return [[a, b, a * x + b * y], L2(a, b, a * x + b * y), 1]; }), { n: 12, inst: "연립방정식을 푸세요." }),
    S("대입법으로 풀기", () => sysGen((x, y, i) => { if (i === 0) { const m = nz(-4, 4), k = y - m * x; return [[-m, 1, k], coin() ? `y = ${L(m, k)}` : `${L(m, k)} = y`]; } const a = nz(-6, 6), b = nz(-6, 6); return [[a, b, a * x + b * y], L2(a, b, a * x + b * y), 1]; }), { n: 12, inst: "연립방정식을 푸세요." }),
    S("괄호가 있는 연립방정식", () => sysGen((x, y, i) => { const k = nz(-4, 4), al = nz(-3, 3), be = nz(-3, 3), ga = nz(-4, 4), gv = i ? "y" : "x"; const A = k * al + (gv === "x" ? ga : 0), B = k * be + (gv === "y" ? ga : 0); if (!A || !B || Math.abs(k) === 1) return null; const c = A * x + B * y; return [[A, B, c], `${N(k)}(${lin([[al, "x"], [be, "y"]])}) ${ga < 0 ? MI : "+"} ${Math.abs(ga) === 1 ? "" : Math.abs(ga)}${gv} = ${N(c)}`]; }), { n: 12, inst: "연립방정식을 푸세요." }),
    S("계수가 소수·분수인 연립방정식", () => sysGen((x, y, i) => { if (i === 0) { const A = nz(-9, 9), B = nz(-9, 9); const c = A * x + B * y; if (A % 10 === 0) return null; return [[A, B, c], `${dlin([[A, "x"], [B, "y"]])} = ${ds(c, 1)}`]; } const p = ri(2, 4), q = ri(2, 5), a = nz(-3, 3), b = nz(-3, 3); if (p === q) return null; const C = qa(Q(a * x, p), Q(b * y, q)); return [[a * q, b * p, C.n * (p * q / C.d)], `${lin([[Q(a, p), "x"], [Q(b, q), "y"]])} = ${fq(C)}`]; }), { n: 12, inst: "연립방정식을 푸세요." }),
    S("A = B = C 꼴의 방정식", () => { const x = nz(-5, 5), y = nz(-5, 5), a = nz(-5, 5), b = nz(-5, 5), c = nz(-5, 5), d = nz(-5, 5); const f = a * x + b * y, e = f - c * x - d * y; if (a * d - b * c === 0 || !e) return [null]; return [`${a}${b}${c}${d}${e}${f}`, P(`${lin([[a, "x"], [b, "y"]])} = ${lin([[c, "x"], [d, "y"], [e, ""]])} = ${N(f)}`, `x = ${N(x)}, y = ${N(y)}`)]; }, { n: 12, inst: "방정식을 푸세요." }),
  ] },
  { name: "일차함수", steps: [
    S("함숫값 구하기", () => { const a = nz(-6, 6), b = ri(-9, 9), k = nz(-5, 5); return [`${a}${b}${k}`, P(`f(x) = ${L(a, b)} 일 때, f(${N(k)})`, N(a * k + b))]; }, { inst: "함숫값을 구하세요." }),
    S("기울기와 y절편", () => { const a = coin(0.3) ? (() => { const [p, q] = pf(4); return Q(sgn() * p, q); })() : Q(nz(-6, 6)), b = Q(nz(-9, 9)); return [`${fq(a)}${fq(b)}`, P(`y = ${L(a, b)}`, `기울기 ${fq(a)}, y절편 ${fq(b)}`)]; }, { inst: "기울기와 y절편을 구하세요." }),
    S("두 점을 지나는 직선의 기울기", () => { const x1 = ri(-6, 6), x2 = ri(-6, 6), y1 = ri(-8, 8), y2 = ri(-8, 8); if (x1 === x2) return [null]; return [`${x1}${y1}${x2}${y2}`, P(`(${N(x1)}, ${N(y1)}), (${N(x2)}, ${N(y2)})`, fq(Q(y2 - y1, x2 - x1)))]; }, { inst: "두 점을 지나는 직선의 기울기를 구하세요." }),
  ] },
];
const SUPV = (v, n) => v + SUP(n);
// 단항식 표기 (앞에 올 때는 괄호 없이, 뒤에 올 때 음수면 괄호)
function monoP(m, first, noOne) { const h = ph(m); if (noOne && h === "1") return ""; if (noOne && h === MI + "1") return MI; return first || !h.startsWith(MI) ? h : `(${h})`; }
// 소수 계수 (정수/10) 일차식
function dlin(terms) { let o = "", first = true; for (const [c, v] of terms) { if (!c) continue; const a = ds(Math.abs(c), 1), body = v && a === "1" ? v : a + v; o += first ? (c < 0 ? MI : "") + body : (c < 0 ? ` ${MI} ` : " + ") + body; first = false; } return o || "0"; }
const L2 = (a, b, c) => `${lin([[a, "x"], [b, "y"]])} = ${N(c)}`;
// 연립방정식: 해 (x, y) 를 먼저 정하고 두 식을 만듦. 같은 식·비례 식·약분되는 식은 버림
function sysGen(mk) {
  const x = nz(-6, 6), y = ri(-6, 6);
  const e1 = mk(x, y, 0), e2 = mk(x, y, 1);
  if (!e1 || !e2) return [null];
  const [[a, b, c], h1, p1] = e1, [[d, e, f], h2, p2] = e2;
  if (a * e - b * d === 0) return [null];
  if ((p1 && gcd(gcd(a, b), c) > 1) || (p2 && gcd(gcd(d, e), f) > 1)) return [null];
  return [`${h1}|${h2}`, P(SYS(h1, h2), `x = ${N(x)}, y = ${N(y)}`)];
}

// 근 표기
const rootsAns = (r1, r2) => (qeq(r1, r2) ? `x = ${fq(r1)} (중근)` : `x = ${fq(r1.n * r2.d <= r2.n * r1.d ? r1 : r2)} 또는 x = ${fq(r1.n * r2.d <= r2.n * r1.d ? r2 : r1)}`);
// x = (p ± k√r) / q 꼴로 정리 (p,k,q 정수)
function pmRoot(p, k, r, q) {
  if (q < 0) { p = -p; q = -q; }
  const [c, s] = sqf(r); k *= c; r = s;
  if (r === 1) return rootsAns(Q(p + k, q), Q(p - k, q));
  const g = gcd(gcd(p, k), q); p /= g; k /= g; q /= g;
  const top = `${p ? N(p) + " ± " : "±"}${k === 1 ? "" : k}${RT(r)}`;
  return `x = ${q === 1 ? top : F(top, q)}`;
}
const quadH = (a, b, c) => ph(poly([a, { x: 2 }], [b, { x: 1 }], [c, {}]));
const fac = (p, q, v = "x") => `(${lin([[p, v], [q, ""]])})`; // (px+q)
const facS = (fs) => fs.sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([p, q]) => fac(p, q)).join("");

const M3 = [
  { name: "제곱근과 실수", steps: [
    S("제곱근 구하기", () => {
      const f = ri(0, 4), k = ri(2, 15);
      if (f === 0) { if (coin(0.3)) { const [p, q] = pf(9); return [`0f${p}${q}`, P(`${F(p * p, q * q)}의 제곱근`, `±${F(p, q)}`)]; } return [`0${k}`, P(`${k * k}의 제곱근`, `±${k}`)]; }
      if (f === 1) return [`1${k}`, P(eq(RT(k * k)), k)];
      if (f === 2) { const a = ri(2, 30); return [`2${a}`, P(eq(powH(`(${MI}${RT(a)})`, 2)), a)]; }
      if (f === 3) { const a = ri(2, 12); return [`3${a}`, P(eq(RT(powH(`(${MI}${a})`, 2))), a)]; }
      return [`4${k}`, P(eq(MI + RT(k * k)), N(-k))];
    }, { n: 24, cols: 3 }),
    S("근호 밖으로 빼기, 안으로 넣기", () => {
      const c = ri(2, 9), r = pick([2, 3, 5, 6, 7, 10, 11]);
      return coin() ? [`o${c}${r}`, P(`${RT(c * c * r)} 를 a${RT("b")} 꼴로`, `${c}${RT(r)}`)] : [`i${c}${r}`, P(`${c}${RT(r)} 를 ${RT("a")} 꼴로`, RT(c * c * r))];
    }, { n: 20, inst: "알맞은 꼴로 나타내세요." }),
    S("근호가 있는 식의 곱셈과 나눗셈", () => {
      const p = ri(2, 15), q = ri(2, 15), a = ri(1, 5), b = ri(1, 5), sqr = (v) => Number.isInteger(Math.sqrt(v));
      if (sqr(p) || sqr(q)) return [null];
      if (coin()) { const r = smul(sur([a, p]), sur([b, q])); return [`m${a}${p}${b}${q}`, P(eq(`${a > 1 ? a : ""}${RT(p)} × ${b > 1 ? b : ""}${RT(q)}`), sh(r))]; }
      const t = ri(2, 6), P2 = q * t; if (sqr(P2)) return [null]; // a√(qt) ÷ b√q = (a/b)√t
      const r2 = sur([Q(a, b), t]);
      return [`d${a}${P2}${b}${q}`, P(eq(`${a > 1 ? a : ""}${RT(P2)} ÷ ${b > 1 ? b : ""}${RT(q)}`), sh(r2))];
    }),
    S("분모의 유리화", () => {
      const b = pick([2, 3, 5, 6, 7, 8, 10, 12, 18]), a = ri(1, 12), f = ri(0, 2);
      if (f === 0) return [`0${a}${b}`, P(eq(F(a, RT(b))), sh(sur([Q(a, b), b])))];
      if (f === 1) { const t = pick([2, 3, 5, 7]); if (t === b) return [null]; return [`1${t}${b}`, P(eq(F(RT(t), RT(b))), sh(sur([Q(1, b), t * b])))]; }
      const c = ri(2, 5); return [`2${a}${c}${b}`, P(eq(F(a, `${c}${RT(b)}`)), sh(sur([Q(a, c * b), b])))];
    }),
    S("근호가 있는 식의 덧셈과 뺄셈", () => {
      const r = pick([2, 3, 5, 6, 7]), k = ri(2, 4), terms = Array.from({ length: k }, () => [nz(-5, 5), pick([1, 1, 4, 9, 16])]);
      let s = new Map(); const H = terms.map(([c, m], i) => { s = sadd(s, sur([c, m * r])); const inner = m === 1 ? `${Math.abs(c) === 1 ? "" : Math.abs(c)}${RT(r)}` : `${Math.abs(c) === 1 ? "" : Math.abs(c)}${RT(m * r)}`; return (i ? (c < 0 ? ` ${MI} ` : " + ") : c < 0 ? MI : "") + inner; });
      return [H.join(""), P(eq(H.join("")), sh(s))];
    }),
    S("근호가 있는 식의 혼합 계산", () => {
      const f = ri(0, 2);
      if (f === 0) { const p = pick([2, 3, 5, 6]), q = pick([2, 3, 5, 6, 7, 8, 10, 12]), t = pick([2, 3, 5, 6, 7, 8, 10, 12]), op = pick(["+", "−"]); if (q === t) return [null]; const r = smul(sur([1, p]), sur([1, q], [op === "+" ? 1 : -1, t])); return [`0${p}${q}${op}${t}`, P(eq(`${RT(p)}(${RT(q)} ${op} ${RT(t)})`), sh(r))]; }
      if (f === 1) { const a = pick([2, 3, 5, 6, 7]), b = nz(-5, 5); const r = smul(sur([1, a], [b, 1]), sur([1, a], [b, 1])); return [`1${a}${b}`, P(eq(powH(`(${RT(a)} ${b < 0 ? MI : "+"} ${Math.abs(b)})`, 2)), sh(r))]; }
      const a = pick([2, 3, 5, 6, 7]), b = ri(1, 6); const r = smul(sur([1, a], [b, 1]), sur([1, a], [-b, 1])); return [`2${a}${b}`, P(eq(`(${RT(a)} + ${b})(${RT(a)} ${MI} ${b})`), sh(r))];
    }, { n: 16 }),
  ] },
  { name: "다항식의 곱셈", steps: [
    S("다항식의 전개", () => { const A = poly([nz(-4, 4), { x: 1 }], [nz(-6, 6), {}]), B = poly([nz(-4, 4), { y: 1 }], [nz(-6, 6), coin() ? {} : { x: 1 }]); return [`${ph(A)}|${ph(B)}`, P(eq(`(${ph(A)})(${ph(B)})`), ph(pmul(A, B)))]; }),
    S("(a + b)², (a − b)²", () => { const p = ri(1, 5), q = nz(-7, 7), v = coin(0.4) ? "y" : ""; const A = poly([p, { x: 1 }], [q, v ? { y: 1 } : {}]); return [ph(A), P(eq(powH(`(${ph(A)})`, 2)), ph(ppow(A, 2)))]; }),
    S("(a + b)(a − b)", () => { const p = ri(1, 6), q = ri(1, 9), v = coin(0.4) ? "y" : ""; const A = poly([p, { x: 1 }], [q, v ? { y: 1 } : {}]), B = poly([p, { x: 1 }], [-q, v ? { y: 1 } : {}]); const sw = coin(0.3); return [`${ph(A)}`, P(eq(sw ? `(${ph(B)})(${ph(A)})` : `(${ph(A)})(${ph(B)})`), ph(pmul(A, B)))]; }),
    S("(x + a)(x + b)", () => { const a = nz(-9, 9), b = nz(-9, 9); return [`${Math.min(a, b)},${Math.max(a, b)}`, P(eq(`${fac(1, a)}${fac(1, b)}`), ph(pmul(poly([1, { x: 1 }], [a, {}]), poly([1, { x: 1 }], [b, {}]))))]; }),
    S("(ax + b)(cx + d)", () => { const a = ri(1, 5), c = ri(2, 5), b = nz(-7, 7), d = nz(-7, 7); return [`${a}${b}${c}${d}`, P(eq(`${fac(a, b)}${fac(c, d)}`), ph(pmul(poly([a, { x: 1 }], [b, {}]), poly([c, { x: 1 }], [d, {}]))))]; }),
    S("곱셈 공식을 이용한 계산", () => {
      const a = nz(-6, 6), b = nz(-6, 6), c = nz(-6, 6), k = ri(1, 3), op = pick(["+", "−"]);
      const X = (q) => poly([1, { x: 1 }], [q, {}]);
      const A = pscale(ppow(X(a), 2), k), B = pmul(X(b), X(c));
      const r = op === "+" ? padd(A, B) : psub(A, B);
      return [`${k}${a}${op}${b}${c}`, P(eq(`${k > 1 ? k : ""}${powH(fac(1, a), 2)} ${op} ${fac(1, b)}${fac(1, c)}`), ph(r))];
    }, { n: 16 }),
  ] },
  { name: "인수분해", steps: [
    S("공통인수로 묶기", () => {
      const c = ri(2, 6), ex = ri(0, 2), ey = ri(0, 1); if (!ex && !ey && c < 2) return [null];
      const m = poly([c, { x: ex, y: ey }]);
      const t1 = [nz(-5, 5), { x: 1 }], t2 = [nz(-6, 6), coin() ? { y: 1 } : {}], t3 = coin(0.3) ? [nz(-5, 5), { x: 1, y: 1 }] : null;
      const inner = poly(t1, t2, ...(t3 ? [t3] : []));
      const g = [...inner.values()].reduce((s, v) => gcd(s, v.n), 0); if (g > 1 || inner.size < 2) return [null];
      const prod = pmul(m, inner); const neg_ = ph(prod).startsWith(MI);
      const mm = neg_ ? pscale(m, -1) : m, ii = neg_ ? pscale(inner, -1) : inner;
      return [`${ph(m)}|${ph(inner)}`, P(ph(prod), `${monoP(mm, 1, 1)}(${ph(ii)})`)];
    }, { inst: "인수분해하세요." }),
    S("완전제곱식", () => { const p = ri(1, 5), q = nz(-9, 9), v = coin(0.3) ? "y" : ""; if (gcd(p, q) !== 1) return [null]; const A = poly([p, { x: 1 }], [q, v ? { y: 1 } : {}]); return [ph(A), P(ph(ppow(A, 2)), powH(`(${ph(A)})`, 2))]; }, { inst: "인수분해하세요." }),
    S("a² − b² 꼴", () => { const p = ri(1, 7), q = ri(1, 9), v = coin(0.4) ? "y" : ""; if (gcd(p, q) !== 1 || (p === 1 && q === 1 && !v)) return [null]; const A = poly([p, { x: 1 }], [q, v ? { y: 1 } : {}]), B = poly([p, { x: 1 }], [-q, v ? { y: 1 } : {}]); return [`${p}${q}${v}`, P(ph(pmul(A, B)), `(${ph(A)})(${ph(B)})`)]; }, { inst: "인수분해하세요." }),
    S("x² + (a + b)x + ab 꼴", () => { const a = nz(-9, 9), b = nz(-9, 9); if (a + b === 0 || a === b) return [null]; return [`${Math.min(a, b)},${Math.max(a, b)}`, P(quadH(1, a + b, a * b), facS([[1, a], [1, b]]))]; }, { inst: "인수분해하세요." }),
    S("acx² + (ad + bc)x + bd 꼴", () => { const a = ri(1, 3), c = ri(2, 5), b = nz(-7, 7), d = nz(-7, 7); if (gcd(a, b) !== 1 || gcd(c, d) !== 1 || a * d + b * c === 0) return [null]; return [`${a * c},${a * d + b * c},${b * d}`, P(quadH(a * c, a * d + b * c, b * d), `${fac(a, b)}${fac(c, d)}`)]; }, { n: 16, inst: "인수분해하세요." }),
    S("복잡한 식의 인수분해", () => {
      const f = ri(0, 3), a = nz(-6, 6), b = nz(-6, 6);
      if (f === 0) { const k = ri(2, 5); if (a + b === 0 || a === b) return [null]; return [`0${k}${a}${b}`, P(quadH(k, k * (a + b), k * a * b), `${k}${facS([[1, a], [1, b]])}`)]; }
      if (f === 1) { const p = nz(-4, 4); if (a + b === 0 || a === b || p + a === 0 || p + b === 0) return [null]; return [`1${p}${a}${b}`, P(`${powH(fac(1, p), 2)} ${a + b < 0 ? MI : "+"} ${Math.abs(a + b) === 1 ? "" : Math.abs(a + b)}${fac(1, p)} ${a * b < 0 ? MI : "+"} ${Math.abs(a * b)}`, facS([[1, p + a], [1, p + b]]))]; }
      if (f === 2) { const k = ri(1, 3); return [`2${k}`, P(`x<sup>4</sup> ${MI} ${k ** 4}`, `(x<sup>2</sup> + ${k * k})${fac(1, k)}${fac(1, -k)}`)]; }
      return [`3${a}${b}`, P(ph(pmul(poly([1, { x: 1 }], [a, {}]), poly([1, { y: 1 }], [b, {}]))), `${fac(1, a)}(${lin([[1, "y"], [b, ""]])})`)];
    }, { n: 16, inst: "인수분해하세요." }),
  ] },
  { name: "이차방정식", steps: [
    S("인수분해를 이용한 풀이", () => { if (coin(0.7)) { const a = nz(-9, 9), b = nz(-9, 9); return [`${Math.min(a, b)},${Math.max(a, b)}`, P(`${quadH(1, -(a + b), a * b)} = 0`, rootsAns(Q(a), Q(b)))]; } const p = ri(2, 4), q = nz(-7, 7), r = nz(-6, 6); if (gcd(p, q) !== 1) return [null]; return [`${p}${q}${r}`, P(`${quadH(p, -(q + p * r), q * r)} = 0`, rootsAns(Q(q, p), Q(r)))]; }, { inst: "이차방정식을 푸세요." }),
    S("제곱근을 이용한 풀이", () => {
      const f = ri(0, 2), k = ri(2, 30);
      if (f === 0) return [`0${k}`, P(`x<sup>2</sup> = ${k}`, pmRoot(0, 1, k, 1))];
      if (f === 1) { const p = nz(-6, 6); return [`1${p}${k}`, P(`${powH(fac(1, -p), 2)} = ${k}`, pmRoot(p, 1, k, 1))]; }
      const a = ri(2, 5), c = a * ri(1, 12); return [`2${a}${c}`, P(`${a}x<sup>2</sup> ${MI} ${c} = 0`, pmRoot(0, 1, c / a, 1))];
    }, { inst: "이차방정식을 푸세요." }),
    S("완전제곱식을 이용한 풀이", () => { const h = nz(-5, 5), D = ri(2, 20), c = h * h - D; if (Number.isInteger(Math.sqrt(D))) return [null]; return [`${h}${D}`, P(`${quadH(1, 2 * h, c)} = 0`, pmRoot(-h, 1, D, 1))]; }, { inst: "완전제곱식을 이용하여 푸세요." }),
    S("근의 공식을 이용한 풀이", () => { const a = ri(1, 5), b = ri(-9, 9), c = nz(-9, 9), D = b * b - 4 * a * c; if (D <= 0 || Number.isInteger(Math.sqrt(D))) return [null]; return [`${a}${b}${c}`, P(`${quadH(a, b, c)} = 0`, pmRoot(-b, 1, D, 2 * a))]; }, { n: 16, inst: "근의 공식을 이용하여 푸세요." }),
    S("괄호·분수·소수가 있는 이차방정식", () => {
      const p = nz(-6, 6), q = nz(-6, 6), f = ri(0, 2), B = -(p + q), C = p * q;
      if (f === 0) { const a = nz(-4, 4), b = nz(-4, 4), k = a + b - B, m = a * b - C; return [`0${p}${q}${a}${b}`, P(`${fac(1, a)}${fac(1, b)} = ${L(k, m)}`, rootsAns(Q(p), Q(q)))]; }
      if (f === 1) { const d = ri(2, 4); return [`1${p}${q}${d}`, P(`${lin([[Q(1, d), "x2"], [Q(B, d), "x"], [Q(C, d), ""]])} = 0`, rootsAns(Q(p), Q(q)))]; }
      if (Math.abs(B) > 9 || Math.abs(C) > 30) return [null];
      return [`2${p}${q}`, P(`0.1x<sup>2</sup> ${B < 0 ? MI : "+"} ${ds(Math.abs(B), 1)}x ${C < 0 ? MI : "+"} ${ds(Math.abs(C), 1)} = 0`.replace(" + 0x", "").replace(` ${MI} 0x`, ""), rootsAns(Q(p), Q(q)))];
    }, { n: 16, inst: "이차방정식을 푸세요." }),
  ] },
  { name: "이차함수", steps: [
    S("y = a(x − p)² + q 꼴로 나타내기", () => { const a = nz(-3, 3), p = nz(-5, 5), q = ri(-9, 9); const b = -2 * a * p, c = a * p * p + q; return [`${a}${p}${q}`, P(`y = ${quadH(a, b, c)}`, `y = ${a === 1 ? "" : a === -1 ? MI : N(a)}${powH(fac(1, -p), 2)}${q ? (q < 0 ? ` ${MI} ${-q}` : ` + ${q}`) : ""}, 꼭짓점 (${N(p)}, ${N(q)})`)]; }, { n: 12, inst: "y = a(x − p)² + q 꼴로 나타내고 꼭짓점을 구하세요." }),
  ] },
];

// ---------- 고등학교 (2022 개정, 연산 단원만) ----------
const X1 = (c) => poly(...c.map((v, i) => [v, { x: c.length - 1 - i }])); // [3, 0, -2, 1] → 3x³ − 2x + 1
const evalQ = (p, a) => { let s = Q(0); for (const [k, c] of p) { let t = c; for (let i = 0; i < (unkey(k).x || 0); i++) t = qm(t, a); s = qa(s, t); } return s; };
const big = (p, M) => [...p.values()].some((c) => Math.abs(c.n) > M); // 계수가 M 넘으면 다시
const NW = (h) => `<span class="nw">${h}</span>`; // 줄바꿈 없이 한 덩어리
const pk = (p) => ph(p).replace(/<[^>]+>/g, "");
// x² + sx + c 를 정수 범위에서 끝까지 인수분해한 조각들
function facQ(s, c) {
  const D = s * s - 4 * c, r = Math.round(Math.sqrt(Math.max(D, 0)));
  if (D >= 0 && r * r === D) return [linF((-s - r) / 2), linF((-s + r) / 2)];
  return [`(${quadH(1, s, c)})`];
}
const linF = (root) => (root === 0 ? "x" : fac(1, -root)); // 근 r → (x − r)
// 조각들 → 같은 것 묶어 거듭제곱, 일차 먼저
function joinF(parts) {
  const cnt = new Map(); for (const p of parts) cnt.set(p, (cnt.get(p) || 0) + 1);
  const ks = [...cnt.keys()].sort((a, b) => (a.includes("<sup>") ? 1 : 0) - (b.includes("<sup>") ? 1 : 0) || (a === "x" ? -1 : b === "x" ? 1 : 0));
  return ks.map((k) => (cnt.get(k) > 1 ? powH(k, cnt.get(k)) : k)).join("");
}
// 허수 단위 i (교과서처럼 기울인 글씨)
const IU = `<span class="iu">i</span>`;
// 복소수 {re, im} (Q)
const CX = (a, b = 0) => ({ re: typeof a === "number" ? Q(a) : a, im: typeof b === "number" ? Q(b) : b });
const cxa = (z, w) => CX(qa(z.re, w.re), qa(z.im, w.im));
const cxs = (z, w) => CX(qs(z.re, w.re), qs(z.im, w.im));
const cxm = (z, w) => CX(qs(qm(z.re, w.re), qm(z.im, w.im)), qa(qm(z.re, w.im), qm(z.im, w.re)));
const cxd = (z, w) => { const den = qa(qm(w.re, w.re), qm(w.im, w.im)); const t = cxm(z, CX(w.re, Q(-w.im.n, w.im.d))); return CX(qd(t.re, den), qd(t.im, den)); };
function cxH(z) {
  const r = z.re, m = z.im;
  if (!m.n) return fq(r);
  const ab = Q(Math.abs(m.n), m.d), ib = ab.n === 1 && ab.d === 1 ? IU : (ab.d === 1 ? ab.n : F(ab.n, ab.d)) + IU;
  if (!r.n) return (m.n < 0 ? MI : "") + ib;
  return fq(r) + (m.n < 0 ? ` ${MI} ` : " + ") + ib;
}
const cxP = (z) => `(${cxH(z)})`;
const rcx = (M = 6) => CX(nz(-M, M), nz(-M, M));
// 허근: x = (p ± k√r i) / q
function imRoot(b, a, D) { // D < 0, 근 (−b ± √D) / 2a
  let [k, r] = sqf(-D), p = -b, q = 2 * a;
  const g = gcd(gcd(p, k), q); p /= g; k /= g; q /= g; if (q < 0) { p = -p; q = -q; }
  const im = `${k > 1 ? k : ""}${r > 1 ? RT(r) : ""}${IU}`, top = `${p ? N(p) + " ± " : "±"}${im}`;
  return `x = ${q === 1 ? top : F(top, q)}`;
}
// 행렬
const PAR = (r) => `<svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><path d="${r ? "M1 1 C7 18 7 82 1 99" : "M9 1 C3 18 3 82 9 99"}"/></svg>`;
const MX = (A) => `<span class="mx">${PAR(0)}<span class="mxg" style="grid-template-columns:repeat(${A[0].length},auto)">${A.flat().map((v) => `<i>${N(v)}</i>`).join("")}</span>${PAR(1)}</span>`;
const rmx = (r, c, M = 5) => Array.from({ length: r }, () => Array.from({ length: c }, () => ri(-M, M)));
const mmul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, v, k) => s + v * B[k][j], 0)));
const mlin = (a, A, b, B) => A.map((row, i) => row.map((v, j) => a * v + b * B[i][j]));
const kH = (k) => (k === 1 ? "" : k === -1 ? MI : N(k));
const PERM = (n, r) => { let v = 1; for (let i = 0; i < r; i++) v *= n - i; return v; };
const FACT = (n) => PERM(n, n);
const COMB = (n, r) => PERM(n, r) / FACT(r);
const nPr = (n, r, L_ = "P") => `<sub>${n}</sub>${L_}<sub>${r}</sub>`;

const H1 = [
  { name: "다항식의 연산", steps: [
    S("다항식의 덧셈과 뺄셈", () => {
      const mk = () => X1([nz(-4, 4), ri(-5, 5), ri(-5, 5), ri(-6, 6)]);
      const A = mk(), B = mk(), a = pick([1, 1, 2, 3]), b = pick([1, -1, 2, -2, -3]);
      const r = padd(pscale(A, a), pscale(B, b)); if (big(r, 30)) return [null];
      const sgn_ = b < 0 ? MI : "+", bb = Math.abs(b);
      return [`${pk(A)}|${pk(B)}|${a}${b}`, P(`${NW(`A = ${ph(A)},`)}<br>${NW(`B = ${ph(B)}`)} 일 때,<br>${NW(`${a > 1 ? a : ""}A ${sgn_} ${bb > 1 ? bb : ""}B`)}`, ph(r))];
    }, { n: 12, cols: 1, inst: "식을 계산하세요." }),
    S("다항식의 곱셈", () => {
      const f = ri(0, 2);
      const A = f === 2 ? X1([nz(-3, 3), ri(-5, 5), nz(-5, 5)]) : X1([nz(-4, 4), nz(-6, 6)]);
      const B = f === 0 ? X1([nz(-3, 3), ri(-5, 5), nz(-6, 6)]) : X1([nz(-3, 3), ri(-4, 4), ri(-4, 4), nz(-5, 5)]);
      if (A.size < 2 || B.size < 2 || big(pmul(A, B), 30)) return [null];
      return [`${pk(A)}|${pk(B)}`, P(eq(`(${ph(A)})(${ph(B)})`), ph(pmul(A, B)))];
    }, { n: 16 }),
    S("곱셈 공식 (세제곱)", () => {
      const f = ri(0, 3), p = ri(1, 2), q = nz(-3, 3), v = coin(0.35) ? { y: 1 } : {};
      const A = poly([p, { x: 1 }], [q, v]);
      if (f <= 1) return [`0${pk(A)}`, P(eq(powH(`(${ph(A)})`, 3)), ph(ppow(A, 3)))];
      if (f === 2) { // (a + b)(a² − ab + b²)
        const B = poly([p * p, { x: 2 }], [-p * q, { x: 1, ...v }], [q * q, v.y ? { y: 2 } : {}]);
        return [`2${pk(A)}`, P(eq(`(${ph(A)})(${ph(B)})`), ph(pmul(A, B)))];
      }
      const C = poly([nz(-2, 2), { x: 1 }], [nz(-2, 2), { y: 1 }], [nz(-3, 3), {}]); // (a + b + c)²
      return [`3${pk(C)}`, P(eq(powH(`(${ph(C)})`, 2)), ph(ppow(C, 2)))];
    }, { n: 16 }),
    S("다항식의 나눗셈 (몫과 나머지)", () => {
      const two = coin(0.35);
      const D = two ? X1([1, ri(-3, 3), nz(-4, 4)]) : X1([pick([1, 1, 1, 2]), nz(-5, 5)]);
      const Qt = two ? X1([nz(-3, 3), ri(-4, 4)]) : X1([nz(-3, 3), ri(-4, 4), ri(-5, 5)]);
      const Rm = two ? X1([ri(-5, 5), ri(-6, 6)]) : X1([ri(-9, 9)]);
      const A = padd(pmul(Qt, D), Rm); if (big(A, 30)) return [null];
      return [`${pk(A)}|${pk(D)}`, P(`(${ph(A)}) ÷ (${ph(D)})`, `몫 ${ph(Qt)},&ensp;나머지 ${ph(Rm)}`)];
    }, { n: 10, cols: 1, inst: "몫과 나머지를 구하세요." }),
    S("조립제법", () => {
      const a = nz(-4, 4), d3 = coin(0.6);
      const Qt = d3 ? X1([nz(-3, 3), ri(-5, 5), ri(-6, 6)]) : X1([nz(-2, 2), ri(-4, 4), ri(-4, 4), ri(-5, 5)]);
      const r = ri(-9, 9), A = padd(pmul(Qt, X1([1, -a])), X1([r])); if (big(A, 30)) return [null];
      return [`${pk(A)}|${a}`, P(`(${ph(A)}) ÷ ${fac(1, -a)}`, `몫 ${ph(Qt)},&ensp;나머지 ${N(r)}`)];
    }, { n: 12, cols: 1, inst: "조립제법을 이용하여 몫과 나머지를 구하세요." }),
  ] },
  { name: "나머지정리", steps: [
    S("나머지 구하기", () => {
      const f = X1([nz(-3, 3), ri(-5, 5), ri(-6, 6), ri(-9, 9)]);
      const half = HM, a = half ? Q(sgn(), pick([2, 2, 3])) : Q(nz(-3, 3)), rv = evalQ(f, a); if (!qi(rv) || Math.abs(rv.n) > 50) return [null];
      const dv = half ? fac(a.d, -a.n) : fac(1, -a.n);
      return [`${pk(f)}|${fq(a)}`, P(`${NW(`f(x) = ${ph(f)}`)} 일 때,<br>f(x)를 ${NW(dv)} 로 나눈 나머지`, fq(evalQ(f, a)))];
    }, { n: 12, cols: 1, inst: "나머지정리를 이용하여 나머지를 구하세요." }),
  ] },
  { name: "인수분해", steps: [
    S("인수분해 공식 (세제곱)", () => {
      const f = ri(0, 2), p = ri(1, 2), q = nz(-3, 3), v = coin(0.3) ? { y: 1 } : {};
      if (gcd(p, q) !== 1) return [null];
      const A = poly([p, { x: 1 }], [q, v]);
      if (f === 0) { const B = poly([p * p, { x: 2 }], [-p * q, { x: 1, ...v }], [q * q, v.y ? { y: 2 } : {}]); return [`0${pk(A)}`, P(ph(pmul(A, B)), `(${ph(A)})(${ph(B)})`)]; }
      if (f === 1) return [`1${pk(A)}`, P(ph(ppow(A, 3)), powH(`(${ph(A)})`, 3))];
      const C = poly([nz(-2, 2), { x: 1 }], [nz(-2, 2), { y: 1 }], [nz(-3, 3), {}]); if ([...C.values()].reduce((g_, v) => gcd(g_, v.n), 0) > 1) return [null]; const C2 = ph(C).startsWith(MI) ? pscale(C, -1) : C;
      return [`2${pk(C2)}`, P(ph(ppow(C2, 2)), powH(`(${ph(C2)})`, 2))];
    }, { n: 16, inst: "인수분해하세요." }),
    S("복이차식과 치환", () => {
      const f = ri(0, 2);
      if (f === 0) { // x⁴ − (p+q)x² + pq
        const opts = [1, 4, 9, 2, 3, -1, -2, -4], p = pick(opts), q = pick(opts); if (p === q || (p < 0 && q < 0)) return [null];
        const one = (t) => (t > 0 && Number.isInteger(Math.sqrt(t)) ? [linF(-Math.sqrt(t)), linF(Math.sqrt(t))] : [`(${quadH(1, 0, -t)})`]);
        return [`0${Math.min(p, q)}${Math.max(p, q)}`, P(ph(X1([1, 0, -(p + q), 0, p * q])), joinF([...one(p), ...one(q)]))];
      }
      if (f === 1) { // (x² + k)² − (mx)²
        const k = ri(1, 5), m = ri(1, 4); if (m * m >= 4 * k || 2 * k === m * m) return [null];
        return [`1${k}${m}`, P(ph(X1([1, 0, 2 * k - m * m, 0, k * k])), `(${quadH(1, m, k)})(${quadH(1, -m, k)})`)];
      }
      const s = nz(-3, 3), p = nz(-6, 6), q = nz(-6, 6); if (p === q || p + q === 0) return [null];
      const T = ph(X1([1, s, 0])), u = -(p + q), w = p * q;
      const qh = `${powH(`(${T})`, 2)} ${u < 0 ? MI : "+"} ${Math.abs(u) === 1 ? "" : Math.abs(u)}(${T}) ${w < 0 ? MI : "+"} ${Math.abs(w)}`;
      return [`2${s}${Math.min(p, q)}${Math.max(p, q)}`, P(qh, joinF([...facQ(s, -p), ...facQ(s, -q)]))];
    }, { n: 12, cols: 1, inst: "인수분해하세요." }),
    S("인수정리를 이용한 인수분해", () => {
      const f = ri(0, 2), a = ri(-4, 4), b = ri(-4, 4), c = ri(-4, 4);
      if (f === 0) { if (a === b && b === c) return [null]; const p = pmul(pmul(X1([1, -a]), X1([1, -b])), X1([1, -c])); if (p.size < 3 || big(p, 50)) return [null]; return [`0${[a, b, c].sort().join()}`, P(ph(p), joinF([linF(a), linF(b), linF(c)]))]; }
      const s = ri(-4, 4), t = nz(-6, 6); if (!a || s * s - 4 * t >= 0 && Number.isInteger(Math.sqrt(s * s - 4 * t))) return [null];
      const p = pmul(X1([1, -a]), X1([1, s, t]));
      if (f === 1) { if (big(p, 50)) return [null]; return [`1${a}${s}${t}`, P(ph(p), `${linF(a)}(${quadH(1, s, t)})`)]; }
      const p4 = pmul(p, X1([1, -b])); if (!b || b === a || big(p4, 50)) return [null]; // 사차식
      return [`2${a}${b}${s}${t}`, P(ph(p4), joinF([linF(a), linF(b), `(${quadH(1, s, t)})`]))];
    }, { n: 12, cols: 1, inst: "인수분해하세요." }),
  ] },
  { name: "복소수", steps: [
    S("복소수의 덧셈·뺄셈·곱셈", () => {
      const f = ri(0, 3), z = rcx(5), w = rcx(5);
      if (f === 0) return [`0${cxH(z)}${cxH(w)}`, P(eq(`${cxP(z)} + ${cxP(w)}`), cxH(cxa(z, w)))];
      if (f === 1) return [`1${cxH(z)}${cxH(w)}`, P(eq(`${cxP(z)} ${MI} ${cxP(w)}`), cxH(cxs(z, w)))];
      if (f === 2) { const r = cxm(z, w); if (Math.abs(r.re.n) > 30 || Math.abs(r.im.n) > 30) return [null]; return [`2${cxH(z)}${cxH(w)}`, P(eq(`${cxP(z)}${cxP(w)}`), cxH(r))]; }
      const z2 = rcx(3); return [`3${cxH(z2)}`, P(eq(powH(cxP(z2), 2)), cxH(cxm(z2, z2)))];
    }),
    S("복소수의 나눗셈", () => {
      const w = rcx(3);
      if (coin(0.7)) { const ans = rcx(4), z = cxm(ans, w); if (Math.abs(z.re.n) > 30 || Math.abs(z.im.n) > 30) return [null]; return [`0${cxH(z)}/${cxH(w)}`, P(eq(F(cxH(z), cxH(w))), cxH(ans))]; }
      const z = coin(0.3) ? CX(ri(1, 9)) : rcx(5), r = cxd(z, w); if (![1, 2, 5, 10].includes(r.re.d) || ![1, 2, 5, 10].includes(r.im.d) || Math.abs(r.re.n) > 9 || Math.abs(r.im.n) > 9) return [null];
      return [`1${cxH(z)}/${cxH(w)}`, P(eq(F(cxH(z), cxH(w))), cxH(r))];
    }, { n: 16 }),
    S("i의 거듭제곱, 음수의 제곱근", () => {
      const f = ri(0, 4), I = [CX(1), CX(0, 1), CX(-1), CX(0, -1)];
      if (f === 0) { const n = ri(5, 99); return [`0${n}`, P(eq(`${IU}<sup>${n}</sup>`), cxH(I[n % 4]))]; }
      if (f === 1) { const n = ri(3, 50); return [`1${n}`, P(eq(powH(`(${MI}${IU})`, n)), cxH(n % 2 ? CX(Q(-I[n % 4].re.n), Q(-I[n % 4].im.n)) : I[n % 4]))]; }
      if (f === 2) { const m = ri(2, 30), n = ri(2, 30); if (m >= n) return [null]; return [`2${m}${n}`, P(eq(`${IU}<sup>${m}</sup> + ${IU}<sup>${n}</sup>`), cxH(cxa(I[m % 4], I[n % 4])))]; }
      const t = pick([1, 2, 3, 5]), k1 = ri(1, 4), k2 = ri(1, 4), a = k1 * k1 * t, b = k2 * k2 * t;
      if (a === 1 || b === 1 || a > 50 || b > 50) return [null];
      if (f === 3) return [`3${a}${b}`, P(eq(`${RT(`${MI}${a}`)} × ${RT(`${MI}${b}`)}`), N(-k1 * k2 * t))];
      const m = ri(2, 4), b2 = pick([2, 3, 5, 6, 7]); if (b2 * m * m > 50) return [null]; // √a ÷ √(−b) = −m i
      return [`4${m}${b2}`, P(eq(F(RT(b2 * m * m), RT(`${MI}${b2}`))), `${MI}${m}${IU}`)];
    }, { n: 24, cols: 3 }),
  ] },
  { name: "이차방정식", steps: [
    S("근의 공식 (허근 포함)", () => {
      const a = ri(1, 3), b = ri(-6, 6), c = nz(-7, 7), D = b * b - 4 * a * c;
      if (Math.abs(D) > 60 || sqf(Math.abs(D))[1] > 50 || D === 0 || (D > 0 && Number.isInteger(Math.sqrt(D))) || gcd(gcd(a, b), c) > 1) return [null];
      if (D > 0 && coin(0.6)) return [null]; // 허근이 더 많이 나오게
      return [`${a}${b}${c}`, P(`${quadH(a, b, c)} = 0`, D < 0 ? imRoot(b, a, D) : pmRoot(-b, 1, D, 2 * a))];
    }, { n: 16, inst: "이차방정식을 푸세요." }),
    S("판별식으로 근 판별하기", () => {
      const f = pick([0, 1, 1, 2, 2]); let a, b, c;
      if (f === 0) { const k = pick([1, 1, 1, 4, 9]), m = pick([1, 2, 3].filter((v) => v * v === k)), h = nz(-4, 4); if (gcd(m, h) !== 1) return [null]; a = k; b = -2 * m * h; c = h * h; if (coin(0.3)) { a = -a; b = -b; c = -c; } } // (mx − h)² 꼴, 공통인수 없음
      else { a = nz(-3, 3); b = ri(-6, 6); c = nz(-7, 7); const D = b * b - 4 * a * c; if (!D || (f === 1) !== (D > 0) || gcd(gcd(a, b), c) > 1) return [null]; }
      const D = b * b - 4 * a * c;
      return [`${a}${b}${c}`, P(`${quadH(a, b, c)} = 0`, D > 0 ? "서로 다른 두 실근" : D < 0 ? "서로 다른 두 허근" : "중근")];
    }, { n: 16, inst: "판별식을 이용하여 근을 판별하세요." }),
    S("근과 계수의 관계", () => {
      const a = pick([1, 1, 1, 1, 2]), b = nz(-6, 6), c = nz(-6, 6), s = Q(-b, a), p = Q(c, a); if (gcd(gcd(a, b), c) > 1) return [null];
      const E = [
        ["α + β", s], ["αβ", p],
        ["α<sup>2</sup> + β<sup>2</sup>", qs(qm(s, s), qm(Q(2), p))],
        [`${F(1, "α")} + ${F(1, "β")}`, qd(s, p)],
        [powH("(α − β)", 2), qs(qm(s, s), qm(Q(4), p))],
        ["α<sup>3</sup> + β<sup>3</sup>", qs(qm(qm(s, s), s), qm(Q(3), qm(p, s)))],
        [`${F("β", "α")} + ${F("α", "β")}`, qd(qs(qm(s, s), qm(Q(2), p)), p)],
        ["(α + 1)(β + 1)", qa(qa(p, s), Q(1))],
        ["α<sup>2</sup>β + αβ<sup>2</sup>", qm(p, s)],
      ];
      const k = HM ? pick([4, 5, 6, 8]) : pick([0, 1, 2, 3, 7]), [eH, v] = E[k]; if (v.d > 3 || Math.abs(v.n / v.d) > 100) return [null];
      return [`${a}${b}${c}${k}`, P(`이차방정식 ${NW(`${quadH(a, b, c)} = 0`)} 의<br>두 근 α, β 에 대하여 ${NW(eH)} 의 값`, fq(v))];
    }, { n: 12, cols: 1, inst: "근과 계수의 관계를 이용하여 값을 구하세요." }),
  ] },
  { name: "경우의 수", steps: [
    S("순열과 조합의 계산", () => {
      const f = ri(0, 4);
      if (f === 0) { const n = ri(3, 10), r = ri(1, Math.min(4, n)); if (PERM(n, r) > 1000) return [null]; return [`0${n}${r}`, P(eq(nPr(n, r)), PERM(n, r))]; }
      if (f === 1) { const n = ri(3, 12), r = ri(1, Math.min(5, n)); if (COMB(n, r) > 1000) return [null]; return [`1${n}${r}`, P(eq(nPr(n, r, "C")), COMB(n, r))]; }
      if (f === 2) { const n = ri(0, 6); return [`2${n}`, P(eq(`${n}!`), FACT(n))]; }
      if (f === 3) { const n = ri(5, 15), r = n - ri(1, 2); return [`3${n}${r}`, P(eq(nPr(n, r, "C")), COMB(n, r))]; }
      const n = ri(3, 8), r = ri(1, 3), m = ri(3, 8), k = ri(1, 3), op = pick(["+", "×"]);
      if (r > n || k > m) return [null];
      const v = op === "+" ? PERM(n, r) + COMB(m, k) : COMB(n, r) * COMB(m, k); if (v > 1000) return [null];
      return [`4${n}${r}${m}${k}${op}`, P(eq(op === "+" ? `${nPr(n, r)} + ${nPr(m, k, "C")}` : `${nPr(n, r, "C")} × ${nPr(m, k, "C")}`), v)];
    }, { n: 24, cols: 3 }),
  ] },
  { name: "행렬", steps: [
    S("행렬의 덧셈·뺄셈·실수배", () => {
      const f = ri(0, 2), r = pick([2, 2, 1]), c = r === 1 ? 3 : pick([2, 2, 3]), A = rmx(r, c, 4), B = rmx(r, c, 4);
      if (f === 0) return [`0${A}${B}`, P(eq(`${MX(A)} + ${MX(B)}`), MX(mlin(1, A, 1, B)))];
      if (f === 1) return [`1${A}${B}`, P(eq(`${MX(A)} ${MI} ${MX(B)}`), MX(mlin(1, A, -1, B)))];
      const a = nz(-3, 3), b = pick([2, -2, 3, -3, 1, -1]);
      if (mlin(a, A, b, B).flat().some((v) => Math.abs(v) > 20)) return [null]; return [`2${A}${B}${a}${b}`, P(eq(`${kH(a)}${MX(A)} ${b < 0 ? MI : "+"} ${Math.abs(b) === 1 ? "" : Math.abs(b)}${MX(B)}`), MX(mlin(a, A, b, B)))];
    }, { n: 12 }),
    S("행렬의 곱셈", () => {
      const f = ri(0, 3), M = 3;
      const [A, B] = f === 0 ? [rmx(2, 2, M), rmx(2, 2, M)] : f === 1 ? [rmx(2, 2, M), rmx(2, 1, M)] : f === 2 ? [rmx(1, 2, M), rmx(2, 2, M)] : [rmx(2, 1, M), rmx(1, 2, M)];
      if (mmul(A, B).flat().some((v) => Math.abs(v) > 20)) return [null]; return [`${f}${A}|${B}`, P(eq(`${MX(A)}${MX(B)}`), MX(mmul(A, B)))];
    }, { n: 12 }),
  ] },
];

// 공통수학2
const PT = (x, y) => `(${fq(typeof x === "number" ? Q(x) : x)}, ${fq(typeof y === "number" ? Q(y) : y)})`;
const ptName = (n, x, y) => `${n}${PT(x, y)}`;
const FN = (n, body) => `${n}(x) = ${body}`;
const OC = (a, b) => `(${a}∘${b})`;
const H2 = [
  { name: "평면좌표", steps: [
    S("두 점 사이의 거리", () => {
      const x1 = ri(-6, 6), y1 = ri(-6, 6), dx = ri(-8, 8), dy = ri(-8, 8);
      if (!dx && !dy) return [null];
      const d2 = dx * dx + dy * dy, [k, r] = sqf(d2); if (r > 30 && !coin(0.2)) return [null];
      return [`${x1}${y1}${dx}${dy}`, P(`${NW(`A${PT(x1, y1)}, B${PT(x1 + dx, y1 + dy)}`)} 사이의 거리`, sh(sur([1, d2])))];
    }, { n: 16, cols: 2, inst: "두 점 사이의 거리를 구하세요." }),
    S("선분의 내분점", () => {
      const m = ri(1, 4), n = ri(1, 4), x1 = ri(-6, 6), y1 = ri(-6, 6), vx = ri(-3, 3), vy = ri(-3, 3);
      if (m === n || gcd(m, n) > 1 || (!vx && !vy)) return [null];
      const x2 = x1 + (m + n) * vx, y2 = y1 + (m + n) * vy; if (Math.abs(x2) > 15 || Math.abs(y2) > 15) return [null];
      return [`${x1}${y1}${x2}${y2}${m}${n}`, P(`${NW(`A${PT(x1, y1)}, B${PT(x2, y2)}`)} 일 때,<br>선분 AB를 ${NW(`${m} : ${n}`)} 로 내분하는 점`, PT(x1 + m * vx, y1 + m * vy))];
    }, { n: 12, cols: 1, inst: "내분하는 점의 좌표를 구하세요." }),
    S("중점과 무게중심", () => {
      const tri = coin(0.5), k = tri ? 3 : 2, p = Array.from({ length: k }, () => [ri(-8, 8), ri(-8, 8)]);
      const sx = p.reduce((s, v) => s + v[0], 0), sy = p.reduce((s, v) => s + v[1], 0);
      if (sx % k || sy % k) return [null];
      const nm = ["A", "B", "C"], pts = p.map((v, i) => NW(nm[i] + PT(v[0], v[1]))).join(", ");
      return [`${pts}`, P(tri ? `${pts} 인<br>삼각형 ABC의 무게중심` : `${pts} 일 때,<br>선분 AB의 중점`, PT(sx / k, sy / k))];
    }, { n: 12, cols: 1, inst: "점의 좌표를 구하세요." }),
  ] },
  { name: "원의 방정식", steps: [
    S("원의 중심과 반지름", () => {
      const a = ri(-6, 6), b = ri(-6, 6), sq = coin(0.7), r2 = sq ? ri(1, 7) ** 2 : pick([2, 3, 5, 6, 7, 8, 10, 12, 13, 18, 20]);
      const c = a * a + b * b - r2; if (!a && !b) return [null];
      const eqH = ph(poly([1, { x: 2 }], [1, { y: 2 }], [-2 * a, { x: 1 }], [-2 * b, { y: 1 }], [c, {}]));
      return [`${a}${b}${r2}`, P(`${eqH} = 0`, `중심 ${PT(a, b)},&ensp;반지름 ${sh(sur([1, r2]))}`)];
    }, { n: 12, cols: 1, inst: "원의 중심의 좌표와 반지름의 길이를 구하세요." }),
  ] },
  { name: "함수", steps: [
    S("합성함수의 값", () => {
      const a = nz(-4, 4), b = ri(-6, 6), c = nz(-2, 2), d = ri(-6, 6), k = ri(-3, 3), sq = coin(0.5);
      if (a === 1 && !b) return [null];
      const f = (x) => a * x + b, g = (x) => (sq ? c * x * x + d : c * x + d), fg = coin();
      const v = fg ? f(g(k)) : g(f(k)); if (Math.abs(v) > 80) return [null];
      const gH = sq ? ph(poly([c, { x: 2 }], [d, {}])) : L(c, d);
      return [`${a}${b}${c}${d}${k}${sq}${fg}`, P(`${NW(FN("f", L(a, b)) + ",")}&ensp;${NW(FN("g", gH))} 일 때,<br>${NW(`${OC(fg ? "f" : "g", fg ? "g" : "f")}(${N(k)})`)}`, N(v))];
    }, { n: 12, cols: 1, inst: "합성함수의 값을 구하세요." }),
    S("합성함수 구하기", () => {
      const a = nz(-4, 4), b = ri(-6, 6), c = nz(-3, 3), d = ri(-6, 6), sq = coin(0.4), fg = coin();
      if (a === 1 && !b) return [null];
      const F_ = poly([a, { x: 1 }], [b, {}]), G_ = sq ? poly([c, { x: 2 }], [d, {}]) : poly([c, { x: 1 }], [d, {}]);
      // 바깥(안) : 안을 x 자리에 넣기
      const comp = (out, inn) => { let r = new Map(); for (const [k, co] of out) { const e = unkey(k).x || 0; r = padd(r, pscale(ppow(inn, e), co)); } return r; };
      const res = fg ? comp(F_, G_) : comp(G_, F_);
      if (big(res, 40)) return [null];
      return [`${a}${b}${c}${d}${sq}${fg}`, P(`${NW(FN("f", ph(F_)) + ",")}&ensp;${NW(FN("g", ph(G_)))} 일 때,<br>${NW(`${OC(fg ? "f" : "g", fg ? "g" : "f")}(x)`)}`, ph(res))];
    }, { n: 12, cols: 1, inst: "합성함수를 구하세요." }),
    S("역함수 구하기", () => {
      const a = nz(-5, 5), b = nz(-8, 8); if (Math.abs(a) === 1 && coin(0.6)) return [null];
      if (coin(0.5)) return [`0${a}${b}`, P(`${NW(FN("f", L(a, b)))} 의 역함수`, `${FN("f<sup>−1</sup>", L(Q(1, a), Q(-b, a)))}`)];
      const k = ri(-4, 4), v = a * k + b; // f⁻¹(v) = k
      return [`1${a}${b}${v}`, P(`${NW(FN("f", L(a, b)))} 일 때,<br>${NW(`f<sup>−1</sup>(${N(v)})`)}`, N(k))];
    }, { n: 12, cols: 1, inst: "역함수 또는 역함수의 값을 구하세요." }),
  ] },
];

// 대수
const RTN = (n, x) => (n === 2 ? RT(x) : `<span class="rtn"><sup>${n}</sup>${RT(x)}</span>`); // n제곱근
const XP = (q) => (q.d === 1 ? N(q.n) : (q.n < 0 ? MI : "") + F(Math.abs(q.n), q.d)); // 지수 html
const PW = (b, q) => (q.n === 1 && q.d === 1 ? String(b) : `${b}<sup>${XP(q)}</sup>`);
const LG = (b, x) => `<span class="lg">log${b === 10 ? "" : `<sub class="lb${String(b).includes('class="f"') ? " lbf" : ""}">${b}</sub>`}&thinsp;<span class="la">${x}</span></span>`;
const qpow = (b, m) => (m >= 0 ? Q(b ** m) : Q(1, b ** -m)); // 정수 b, 정수 m
const PIc = `<span class="pi">π</span>`;
const PI_ = (q) => { // q·π
  if (!q.n) return "0";
  const s = q.n < 0 ? MI : "", n = Math.abs(q.n), top = `${n === 1 ? "" : n}${PIc}`;
  return s + (q.d === 1 ? top : F(top, q.d));
};
// 삼각함수 값: [q, r] = q√r
const TB = { 0: [Q(0), 1], 30: [Q(1, 2), 1], 45: [Q(1, 2), 2], 60: [Q(1, 2), 3], 90: [Q(1), 1] };
const neg_ = ([q, r]) => [Q(-q.n, q.d), r];
function sinD(d) { d = ((d % 360) + 360) % 360; if (d <= 90) return TB[d]; if (d <= 180) return TB[180 - d]; if (d <= 270) return neg_(TB[d - 180]); return neg_(TB[360 - d]); }
const cosD = (d) => sinD(90 - d);
function tanD(d) { d = ((d % 180) + 180) % 180; if (d === 90) return null; const T = { 0: [Q(0), 1], 30: [Q(1, 3), 3], 45: [Q(1), 1], 60: [Q(1), 3] }; return d < 90 ? T[d] : neg_(T[180 - d]); }
const trigH = ([q, r]) => sh(sur([q, r]));
const SG = (top, bot) => `<span class="sg"><b>Σ</b><i class="st">${top}</i><i class="sb">${bot}</i></span>`;
const AN = (k = "n") => `a<sub>${k}</sub>`;
const nLin = (a, b) => L(a, b).replace(/x/g, "n");

const H3 = [
  { name: "지수", steps: [
    S("거듭제곱근", () => {
      const f = ri(0, 3);
      if (f === 0) { const n = pick([3, 3, 4, 5]), k = ri(2, 5), s = n % 2 && coin(0.3) ? -1 : 1; if (k ** n > 1000) return [null]; return [`0${n}${k}${s}`, P(eq(RTN(n, N(s * k ** n))), N(s * k))]; }
      if (f === 1) { const n = pick([3, 3, 4]), k = ri(2, 4), T = k ** n; if (T > 300) return [null]; const ds_ = []; for (let a = 2; a < T; a++) if (T % a === 0 && Math.round(a ** (1 / n)) ** n !== a && Math.round((T / a) ** (1 / n)) ** n !== T / a) ds_.push(a); if (!ds_.length) return [null]; const a = pick(ds_); return [`1${n}${a}`, P(eq(`${RTN(n, a)} × ${RTN(n, T / a)}`), k)]; }
      if (f === 2) { const n = pick([3, 3, 4]), k = ri(2, 4), b = pick([2, 3, 4, 5]), a = b * k ** n; if (a > 400 || Math.round(b ** (1 / n)) ** n === b) return [null]; return [`2${n}${a}${b}`, P(eq(F(RTN(n, a), RTN(n, b))), k)]; }
      const m = pick([2, 3]), n = pick([2, 3]), k = ri(2, 5), a = k ** (m * n); if (a > 1000) return [null];
      return [`3${m}${n}${k}`, P(eq(RTN(m, RTN(n, a))), k)];
    }, { n: 24, cols: 3 }),
    S("유리수 지수", () => {
      const b = pick([2, 2, 3, 5]), k = ri(2, b === 2 ? 6 : 4), a = b ** k, q = pick([...Array(k).keys()].map((i) => i + 1).filter((d) => k % d === 0 && d > 1));
      if (!q) return [null];
      const p = nz(-3, 3); if (gcd(p, q) !== 1) return [null];
      const m = (k * p) / q, v = qpow(b, m); if (Math.abs(m) > (b === 2 ? 7 : 4)) return [null];
      return [`${a}${p}${q}`, P(eq(PW(a, Q(p, q))), fq(v))];
    }, { n: 24, cols: 3 }),
    S("지수법칙을 이용한 계산", () => {
      const b = pick([2, 3, 5]), f = ri(0, 2);
      if (f === 0) { const e1 = Q(nz(-5, 6)), e2 = Q(nz(-5, 5)), e3 = Q(nz(-4, 4)), s = qs(qa(e1, e2), e3); if (!qi(s) || Math.abs(s.n) > (b === 2 ? 6 : 3)) return [null]; return [`0${b}${fq(e1)}${fq(e2)}${fq(e3)}`, P(eq(`${PW(b, e1)} × ${PW(b, e2)} ÷ ${PW(b, e3)}`), fq(qpow(b, s.n)))]; }
      if (f === 1) { const d = pick([2, 3, 4]), p1 = nz(-5, 7), p2 = nz(-5, 7), s = Q(p1 + p2, d); if (!qi(s) || gcd(p1, d) !== 1 || Math.abs(s.n) > (b === 2 ? 6 : 3)) return [null]; return [`1${b}${p1}${p2}${d}`, P(eq(`${PW(b, Q(p1, d))} × ${PW(b, Q(p2, d))}`), fq(qpow(b, s.n)))]; }
      const d = pick([2, 3, 4]), p = nz(-3, 3), m = pick([2, 3, 4, 6]); const s = Q(p * m, d); if (!qi(s) || gcd(p, d) !== 1 || Math.abs(s.n) > (b === 2 ? 6 : 3)) return [null];
      return [`2${b}${p}${d}${m}`, P(eq(powH(`(${PW(b, Q(p, d))})`, m)), fq(qpow(b, s.n)))];
    }, { n: 10, cols: 2 }),
  ] },
  { name: "로그", steps: [
    S("로그의 값", () => {
      const f = ri(0, 2);
      if (f === 0) { const c = pick([2, 2, 3, 5]), m = pick([1, 1, 2, 3]), n = ri(-3, 6), base = c ** m; if (!n || base > 27 || Math.abs(n) > (c === 2 ? 6 : 3)) return [null]; const x = n > 0 ? String(c ** n) : F(1, c ** -n); return [`0${base}${n}`, P(eq(LG(base, x)), fq(Q(n, m)))]; }
      if (f === 1) { const c = pick([2, 3]), n = ri(1, 3); return [`1${c}${n}`, P(eq(LG(F(1, c), String(c ** n))), N(-n))]; }
      const n = ri(-3, 4), sq = coin(0.25); if (!n && !sq) return [null];
      if (sq) { const k = pick([1, 3]); return [`2s${k}`, P(eq(LG(10, RT(10 ** k))), fq(Q(k, 2)))]; }
      const x = n >= 0 ? String(10 ** n) : ds(1, -n); return [`2${n}`, P(eq(LG(10, x)), N(n))];
    }, { n: 24, cols: 3 }),
    S("로그의 성질", () => {
      const b = pick([2, 3, 5, 6, 10]), f = ri(0, 2), k = ri(1, b >= 6 ? 2 : 3), T = b ** k;
      if (f === 0) { const ds_ = []; for (let a = 2; a < T; a++) if (T % a === 0 && a !== b) ds_.push(a); if (!ds_.length) return [null]; const a = pick(ds_); if (T / a === b || T / a === 1) return [null]; return [`0${b}${a}`, P(eq(`${LG(b, a)} + ${LG(b, T / a)}`), k)]; }
      if (f === 1) { const y = pick([2, 3, 5, 7]); if (y % b === 0 || b % y === 0 || y * T > 500) return [null]; return [`1${b}${y}${k}`, P(eq(`${LG(b, y * T)} ${MI} ${LG(b, y)}`), k)]; }
      const x = pick([2, 3, 6, 10, 12]), y = (x * x) / T; if (!Number.isInteger(y) || y === 1 || x % b === 0 && x === b) return [null];
      return [`2${b}${x}${k}`, P(eq(`2${LG(b, x)} ${MI} ${LG(b, y)}`), k)];
    }, { n: 10, cols: 2 }),
    S("밑의 변환", () => {
      const f = ri(0, 3), c = pick([2, 2, 3]);
      if (f === 0) { const i = ri(1, 2), j = ri(1, 4), mid = pick([3, 5, 7].filter((v) => v !== c)); if (c ** i > 9 || c ** j > 81) return [null]; return [`0${c}${i}${j}${mid}`, P(eq(`${LG(c ** i, mid)} × ${LG(mid, c ** j)}`), fq(Q(j, i)))]; }
      if (f === 1) { const m = ri(2, 3), n = ri(1, 5); if (c ** m > 27 || c ** n > 243 || n % m === 0) return [null]; return [`1${c}${m}${n}`, P(eq(LG(c ** m, c ** n)), fq(Q(n, m)))]; }
      if (f === 2) { const x = ri(2, 9); if (x === c || x === c * c) return [null]; if (coin()) return [`2a${c}${x}`, P(eq(`${c}<sup>${LG(c, x)}</sup>`), x)]; if (c ** 2 > 9 && c === 3) return [null]; return [`2b${c}${x}`, P(eq(`${c * c}<sup>${LG(c, x)}</sup>`), x * x)]; }
      const N_ = pick([6, 10, 12, 15]), pr = { 6: [2, 3], 10: [2, 5], 12: [3, 4], 15: [3, 5] }[N_];
      return [`3${N_}`, P(eq(`${F(1, LG(pr[0], N_))} + ${F(1, LG(pr[1], N_))}`), 1)];
    }, { n: 10, cols: 2 }),
  ] },
  { name: "삼각함수", steps: [
    S("호도법", () => {
      const q = Q(nz(-8, 16), pick([6, 4, 3, 2, 1])); if (q.d === 1 && Math.abs(q.n) > 4) return [null];
      const deg = (q.n * 180) / q.d; if (!Number.isInteger(deg) || Math.abs(deg) > 720) return [null];
      return coin() ? [`d${deg}`, P(`${N(deg)}° 를 호도법으로`, PI_(q))] : [`r${deg}`, P(`${PI_(q)} 를 육십분법으로`, `${N(deg)}°`)];
    }, { n: 16, cols: 2, inst: "알맞게 나타내세요." }),
    S("삼각함수의 값", () => {
      const fn = pick(["sin", "cos", "tan"]), deg = pick([30, 45, 60]) * ri(-4, 12) + pick([0, 0, 90]), d0 = ((deg % 360) + 360) % 360;
      if (!deg) return [null];
      const v = fn === "sin" ? sinD(deg) : fn === "cos" ? cosD(deg) : tanD(deg); if (!v) return [null];
      const q = Q(deg, 180), ang = coin(0.25) && deg >= 0 && deg <= 360 ? `${deg}°` : (q.n < 0 ? `(${PI_(q)})` : PI_(q));
      return [`${fn}${deg}`, P(eq(`${fn}&thinsp;${ang}`), trigH(v))];
    }, { n: 24, cols: 3 }),
    S("삼각함수 사이의 관계", () => {
      const f = HM ? 1 : 0;
      if (f === 0) {
        const [a, b, c] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17]]), sw = coin(), [p, q] = sw ? [b, a] : [a, b], quad = ri(1, 4);
        const sS = quad <= 2 ? 1 : -1, sC = quad === 1 || quad === 4 ? 1 : -1, given = coin() ? "sin" : "cos";
        const sv = Q(sS * p, c), cv = Q(sC * q, c), tv = Q(sS * sC * p, q);
        const rng = ["0 &lt; θ &lt; " + PI_(Q(1, 2)), PI_(Q(1, 2)) + " &lt; θ &lt; " + PIc, PIc + " &lt; θ &lt; " + PI_(Q(3, 2)), PI_(Q(3, 2)) + " &lt; θ &lt; " + PI_(Q(2))][quad - 1];
        const gH = given === "sin" ? `sin&thinsp;θ = ${fq(sv)}` : `cos&thinsp;θ = ${fq(cv)}`;
        const ans = given === "sin" ? `cos&thinsp;θ = ${fq(cv)},&ensp;tan&thinsp;θ = ${fq(tv)}` : `sin&thinsp;θ = ${fq(sv)},&ensp;tan&thinsp;θ = ${fq(tv)}`;
        return [`0${p}${q}${c}${quad}${given}`, P(`${NW(rng)} 이고 ${NW(gH)} 일 때,<br>${given === "sin" ? "cos&thinsp;θ, tan&thinsp;θ" : "sin&thinsp;θ, tan&thinsp;θ"} 의 값`, ans)];
      }
      const s = pick([Q(1, 2), Q(1, 3), Q(2, 3), Q(1, 4), Q(3, 4), Q(1, 5), Q(-1, 2), Q(-1, 3)]), v = qd(qs(qm(s, s), Q(1)), Q(2));
      return [`1${fq(s)}`, P(`${NW(`sin&thinsp;θ + cos&thinsp;θ = ${fq(s)}`)} 일 때,<br>${NW("sin&thinsp;θ cos&thinsp;θ")} 의 값`, fq(v))];
    }, { n: 8, cols: 2, inst: "삼각함수 사이의 관계를 이용하여 값을 구하세요." }),
  ] },
  { name: "수열", steps: [
    S("등차수열", () => {
      const f = HM ? 2 : ri(0, 1), a1 = ri(-10, 15), d = nz(-5, 6);
      if (f === 0) return [`0${a1}${d}`, P(`첫째항이 ${N(a1)}, 공차가 ${N(d)} 인<br>${NW(`등차수열의 일반항 ${AN()}`)}`, `${AN()} = ${nLin(d, a1 - d)}`)];
      if (f === 1) { const n = ri(10, 30), v = a1 + (n - 1) * d; if (Math.abs(v) > 150) return [null]; return [`1${a1}${d}${n}`, P(`첫째항이 ${N(a1)}, 공차가 ${N(d)} 인<br>${NW(`등차수열의 제${n}항`)}`, N(v))]; }
      const i = ri(2, 5), j = i + ri(2, 6), ai = a1 + (i - 1) * d, aj = a1 + (j - 1) * d;
      return [`2${a1}${d}${i}${j}`, P(`${NW(`${AN(i)} = ${N(ai)},&ensp;${AN(j)} = ${N(aj)}`)} 인<br>${NW(`등차수열의 일반항 ${AN()}`)}`, `${AN()} = ${nLin(d, a1 - d)}`)];
    }, { n: 8, cols: 2, inst: "물음에 답하세요." }),
    S("등비수열", () => {
      const f = HM ? 2 : ri(0, 1), a1 = pick([1, 2, 3, 4, 5, -1, -2, -3]), r = pick([2, 3, -2, -3, 2]);
      const gen = `${AN()} = ${a1 === 1 ? "" : a1 === -1 ? MI : `${N(a1)} × `}${powH(r < 0 ? `(${N(r)})` : r, "n−1")}`;
      if (f === 0) return [`0${a1}${r}`, P(`첫째항이 ${N(a1)}, 공비가 ${N(r)} 인<br>${NW(`등비수열의 일반항 ${AN()}`)}`, gen)];
      if (f === 1) { const n = ri(4, 8), v = a1 * r ** (n - 1); if (Math.abs(v) > 1500) return [null]; return [`1${a1}${r}${n}`, P(`첫째항이 ${N(a1)}, 공비가 ${N(r)} 인<br>${NW(`등비수열의 제${n}항`)}`, N(v))]; }
      const i = ri(1, 3), j = i + pick([1, 3, 3]), ai = a1 * r ** (i - 1), aj = a1 * r ** (j - 1); if (Math.abs(aj) > 500) return [null]; // 차가 홀수 → 공비가 하나
      return [`2${a1}${r}${i}${j}`, P(`${NW(`${AN(i)} = ${N(ai)},&ensp;${AN(j)} = ${N(aj)}`)} 인<br>${NW(`등비수열의 일반항 ${AN()}`)}`, gen)];
    }, { n: 8, cols: 2, inst: "물음에 답하세요." }),
    S("등차수열과 등비수열의 합", () => {
      const f = ri(0, 2);
      if (f === 0) { const a1 = ri(-5, 10), d = nz(-3, 5), n = ri(8, 20), S_ = (n * (2 * a1 + (n - 1) * d)) / 2; if (Math.abs(S_) > 900) return [null]; return [`0${a1}${d}${n}`, P(`첫째항이 ${N(a1)}, 공차가 ${N(d)} 인 등차수열의<br>${NW(`첫째항부터 제${n}항까지의 합`)}`, N(S_))]; }
      if (f === 1) { const a1 = ri(1, 9), d = ri(2, 5), n = ri(8, 16), last = a1 + (n - 1) * d, S_ = (n * (a1 + last)) / 2; return [`1${a1}${d}${n}`, P(eq(`${NW(`${a1} + ${a1 + d} + ${a1 + 2 * d} + ··· + ${last}`)}`), S_)]; }
      const a1 = pick([1, 2, 3, 5]), r = pick([2, 2, 3]), n = ri(4, r === 2 ? 8 : 5), S_ = (a1 * (r ** n - 1)) / (r - 1); if (S_ > 1000) return [null];
      return [`2${a1}${r}${n}`, P(eq(NW(`${a1} + ${a1 * r} + ${a1 * r * r} + ··· + ${a1 * r ** (n - 1)}`)), S_)];
    }, { n: 8, cols: 2 }),
    S("Σ의 계산", () => {
      const f = ri(0, 3), n = ri(5, 10), sumk = (n * (n + 1)) / 2, sumk2 = (n * (n + 1) * (2 * n + 1)) / 6, sumk3 = sumk * sumk;
      if (f === 0) { const a = nz(-4, 5), b = ri(-6, 6); return [`0${a}${b}${n}`, P(eq(`${SG(n, "k=1")}(${L(a, b).replace(/x/g, "k")})`), N(a * sumk + b * n))]; }
      if (f === 1) { const c = ri(-3, 3), v = sumk2 + c * sumk; return [`1${c}${n}`, P(eq(`${SG(n, "k=1")}${c ? `(k<sup>2</sup> ${c < 0 ? MI : "+"} ${Math.abs(c) === 1 ? "" : Math.abs(c)}k)` : "k<sup>2</sup>"}`), N(v))]; }
      if (f === 2) { const m = ri(4, 7), s3 = ((m * (m + 1)) / 2) ** 2; return [`2${m}`, P(eq(`${SG(m, "k=1")}k<sup>3</sup>`), s3)]; }
      const m = ri(3, 8); return [`3${m}`, P(eq(`${SG(m, "k=1")}2<sup>k</sup>`), 2 ** (m + 1) - 2)];
    }, { n: 10, cols: 2 }),
  ] },
];

// ---------- 고등 중급(★) 문제 ----------
const OV = (s) => `<span class="ov">${s}</span>`; // 켤레 z̄
const sgnT = (v, first) => (first ? (v < 0 ? MI : "") : v < 0 ? ` ${MI} ` : " + "); // 부호
const PYTH = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 6, 10], [4, 3, 5], [12, 5, 13]];
const hx = {
  // 공통수학1
  "다항식의 덧셈과 뺄셈": () => {
    if (coin()) {
      const mk = () => poly([nz(-4, 4), { x: 2 }], [ri(-5, 5), { x: 1, y: 1 }], [nz(-4, 4), { y: 2 }], [ri(-5, 5), { x: 1 }], [ri(-6, 6), {}]);
      const A = mk(), B = mk(), a = pick([1, 2, 3]), b = pick([1, -1, 2, -2, -3]), r = padd(pscale(A, a), pscale(B, b)); if (big(r, 30) || r.size < 3) return [null];
      return [`h0${pk(A)}|${pk(B)}|${a}${b}`, P(`${NW(`A = ${ph(A)},`)}<br>${NW(`B = ${ph(B)}`)} 일 때,<br>${NW(`${a > 1 ? a : ""}A ${b < 0 ? MI : "+"} ${Math.abs(b) > 1 ? Math.abs(b) : ""}B`)}`, ph(r))];
    }
    const mk = () => X1([nz(-3, 3), ri(-5, 5), ri(-5, 5), ri(-6, 6)]), A = mk(), B = mk(), X = padd(pscale(B, 2), pscale(A, -1)); if (big(X, 30)) return [null];
    return [`h1${pk(A)}|${pk(B)}`, P(`${NW(`A = ${ph(A)},`)}<br>${NW(`B = ${ph(B)}`)} 일 때,<br>${NW("X + A = 2B")} 를 만족하는 다항식 X`, `X = ${ph(X)}`)];
  },
  "다항식의 곱셈": () => {
    if (coin()) {
      const A = poly([1, { x: 1 }], [nz(-3, 3), { y: 1 }], [ri(-3, 3), {}]), B = poly([nz(-2, 2), { x: 1 }], [nz(-3, 3), { y: 1 }], [ri(-2, 2), {}]), r = pmul(A, B); if (big(r, 30) || A.size < 3) return [null];
      return [`h0${pk(A)}|${pk(B)}`, P(eq(`(${ph(A)})(${ph(B)})`), ph(r))];
    }
    const A = X1([1, nz(-4, 4), nz(-5, 5)]), B = X1([nz(-3, 3), nz(-4, 4), nz(-5, 5)]), r = pmul(A, B), e = pick([1, 2, 3]), c = r.get(key({ x: e }));
    return [`h1${pk(A)}|${pk(B)}|${e}`, P(`${NW(`(${ph(A)})(${ph(B)})`)} 의<br>전개식에서 ${NW(e === 1 ? "x" : `x<sup>${e}</sup>`)} 의 계수`, N(c ? c.n : 0))];
  },
  "곱셈 공식 (세제곱)": () => {
    const f = ri(0, 2), k = ri(1, 3);
    if (f === 0) { const B = poly([1, { x: 2 }], [k * k, {}]); return [`h0${k}`, P(eq(`${fac(1, -k)}${fac(1, k)}(${ph(B)})`), ph(pmul(pmul(X1([1, -k]), X1([1, k])), B)))]; }
    if (f === 1) { const A = X1([1, k, k * k]), B = X1([1, -k, k * k]); return [`h1${k}`, P(eq(`(${ph(A)})(${ph(B)})`), ph(pmul(A, B)))]; }
    const a = nz(-4, 4), b = nz(-4, 4), c = nz(-4, 4); if (a === b || b === c || a === c) return [null];
    const r = pmul(pmul(X1([1, a]), X1([1, b])), X1([1, c])); if (big(r, 40)) return [null];
    return [`h2${[a, b, c].sort()}`, P(eq(`${fac(1, a)}${fac(1, b)}${fac(1, c)}`), ph(r))];
  },
  "곱셈 공식의 변형": () => {
    const f = ri(0, 2);
    if (f === 0) { const s = nz(-5, 5), p = nz(-6, 6), v = s ** 3 - 3 * p * s; if (Math.abs(v) > 300 || s * s < 4 * p) return [null]; return [`h0${s}${p}`, P(`${NW(`x + y = ${N(s)},&ensp;xy = ${N(p)}`)} 일 때,<br>${NW("x<sup>3</sup> + y<sup>3</sup>")} 의 값`, N(v))]; }
    if (f === 1) { const k = nz(-5, 5), sq = coin(); if (Math.abs(k) < 2) return [null]; const v = sq ? k * k - 2 : k ** 3 - 3 * k; return [`h1${k}${sq}`, P(`${NW(`x + ${F(1, "x")} = ${N(k)}`)} 일 때,&ensp;${NW(sq ? `x<sup>2</sup> + ${F(1, "x<sup>2</sup>")}` : `x<sup>3</sup> + ${F(1, "x<sup>3</sup>")}`)} 의 값`, N(v))]; }
    const s = nz(-6, 6), t = nz(-8, 8), v = s * s - 2 * t; if (v < 0 || s * s < 3 * t) return [null];
    return [`h2${s}${t}`, P(`${NW(`a + b + c = ${N(s)},&ensp;ab + bc + ca = ${N(t)}`)} 일 때,<br>${NW("a<sup>2</sup> + b<sup>2</sup> + c<sup>2</sup>")} 의 값`, N(v))];
  },
  "다항식의 나눗셈 (몫과 나머지)": () => {
    const m = pick([2, 3]), b = nz(-4, 4); if (gcd(m, b) !== 1) return [null];
    const D = X1([m, b]), Qt = X1([nz(-3, 3), ri(-4, 4), ri(-4, 4)]), Rm = X1([ri(-6, 6)]), A = padd(pmul(Qt, D), Rm); if (big(A, 30)) return [null];
    return [`h${pk(A)}|${pk(D)}`, P(`(${ph(A)}) ÷ (${ph(D)})`, `몫 ${ph(Qt)},&ensp;나머지 ${ph(Rm)}`)];
  },
  "조립제법": () => {
    const m = pick([2, 2, 3]), s = sgn(), Qt = coin() ? X1([nz(-3, 3), ri(-4, 4), ri(-4, 4)]) : X1([nz(-2, 2), 0, ri(-3, 3), ri(-4, 4)]), r = ri(-6, 6);
    const A = padd(pmul(Qt, X1([m, -s])), X1([r])); if (big(A, 30)) return [null];
    if (coin()) return [`h0${pk(A)}${m}${s}`, P(`(${ph(A)}) ÷ ${NW(`(x ${s > 0 ? MI : "+"} ${F(1, m)})`)}`, `몫 ${ph(pscale(Qt, m))},&ensp;나머지 ${N(r)}`)];
    return [`h1${pk(A)}${m}${s}`, P(`(${ph(A)}) ÷ ${fac(m, -s)}`, `몫 ${ph(Qt)},&ensp;나머지 ${N(r)}`)];
  },
  "인수분해 공식 (세제곱)": () => {
    if (coin(0.35)) { const k = ri(1, 2); return [`h0${k}`, P(ph(X1([1, 0, 0, 0, 0, 0, -(k ** 6)])), `${fac(1, k)}${fac(1, -k)}(${quadH(1, k, k * k)})(${quadH(1, -k, k * k)})`)]; }
    const p = nz(-3, 3), q = nz(-3, 3); if (p + q === 0) return [null];
    const lin_ = ph(X1([1, p])), qd_ = quadH(1, 2 * p - q, p * p - p * q + q * q);
    return [`h1${p}${q}`, P(`${powH(`(${lin_})`, 3)} ${q < 0 ? MI : "+"} ${Math.abs(q) ** 3}`, `${fac(1, p + q)}(${qd_})`)];
  },
  "복이차식과 치환": () => {
    if (coin()) { // (x+a)(x+b)(x+c)(x+d) + k, a+d = b+c
      const sum = nz(-5, 5), a = ri(-4, 4), b = ri(-4, 4), d = sum - a, c = sum - b; if (a === b || a === c || Math.abs(c) > 6 || Math.abs(d) > 6) return [null];
      const P1 = a * d, P2 = b * c, p = ri(-8, 8), q = -(P1 + P2) - p, k = p * q - P1 * P2; if (!k || Math.abs(k) > 60) return [null];
      const qh = `${[a, b, c, d].map((v) => (v ? fac(1, v) : "x")).join("")} ${k < 0 ? MI : "+"} ${Math.abs(k)}`;
      return [`h0${[a, b, c, d].sort()}${k}`, P(qh, joinF([...facQ(sum, -p), ...facQ(sum, -q)]))];
    }
    const s = nz(-4, 4), u = nz(-4, 4), v = nz(-4, 4), p = ri(-6, 6), q = -(u + v) - p, k = p * q - u * v; if (u === v || !k || Math.abs(k) > 40) return [null];
    const T = (c) => quadH(1, s, c);
    return [`h1${s}${u}${v}${k}`, P(`(${T(u)})(${T(v)}) ${k < 0 ? MI : "+"} ${Math.abs(k)}`, joinF([...facQ(s, -p), ...facQ(s, -q)]))];
  },
  "인수정리를 이용한 인수분해": () => {
    const m = pick([2, 3]), s = nz(-3, 3), a = nz(-3, 3), b = ri(-3, 3); if (gcd(m, s) !== 1 || a === b) return [null];
    const p = pmul(pmul(X1([m, -s]), X1([1, -a])), X1([1, -b])); if (big(p, 50)) return [null];
    return [`h${m}${s}${[a, b].sort()}`, P(ph(p), `${fac(m, -s)}${joinF([linF(a), linF(b)])}`)];
  },
  "복소수의 덧셈·뺄셈·곱셈": () => {
    if (coin(0.6)) { // 복소수가 서로 같을 조건
      const x = nz(-5, 5), y = nz(-5, 5), z1 = CX(ri(1, 3), nz(-3, 3)), z2 = CX(ri(1, 3), nz(-3, 3)); if (z1.re.n * z2.im.n - z1.im.n * z2.re.n === 0) return [null];
      const R_ = cxa(cxm(z1, CX(x)), cxm(z2, CX(y)));
      return [`h0${cxH(z1)}${cxH(z2)}${x}${y}`, P(`${NW(`${cxP(z1)}x + ${cxP(z2)}y = ${cxH(R_)}`)} 를<br>만족하는 실수 x, y 의 값`, `x = ${N(x)},&ensp;y = ${N(y)}`)];
    }
    const a = nz(-4, 4), b = nz(-4, 4), v = a * a + b * b + 2 * a;
    return [`h1${a}${b}`, P(`${NW(`z = ${cxH(CX(a, b))}`)} 일 때,&ensp;${NW(`z${OV("z")} + z + ${OV("z")}`)} 의 값`, N(v))];
  },
  "복소수의 나눗셈": () => {
    if (coin()) { const a = ri(1, 3), b = ri(1, 3), z = CX(a, b), w = CX(a, -b), v = cxa(cxd(z, w), cxd(w, z)); return [`h0${a}${b}`, P(eq(`${F(cxH(z), cxH(w))} + ${F(cxH(w), cxH(z))}`), cxH(v))]; }
    const n = ri(3, 30), s = sgn(), z = CX(1, s), w = CX(1, -s), I = [CX(1), CX(0, 1), CX(-1), CX(0, -1)], base = cxd(z, w); // = ±i
    let v = CX(1); for (let i = 0; i < n; i++) v = cxm(v, base);
    return [`h1${n}${s}`, P(eq(powH(`(${F(cxH(z), cxH(w))})`, n)), cxH(v))];
  },
  "i의 거듭제곱, 음수의 제곱근": () => {
    if (coin()) { const n = ri(5, 30); let v = CX(0), t = CX(1); for (let i = 1; i <= n; i++) { t = cxm(t, CX(0, 1)); v = cxa(v, t); } return [`h0${n}`, P(eq(`${IU} + ${IU}<sup>2</sup> + ${IU}<sup>3</sup> + ··· + ${IU}<sup>${n}</sup>`), cxH(v))]; }
    const k = ri(2, 4), s = sgn(); let v = CX(1); for (let i = 0; i < 2 * k; i++) v = cxm(v, CX(1, s));
    return [`h1${k}${s}`, P(eq(powH(cxP(CX(1, s)), 2 * k)), cxH(v))];
  },
  "근의 공식 (허근 포함)": () => {
    const d = pick([2, 3, 4, 6]), a = ri(1, 3), b = ri(-6, 6), c = nz(-7, 7), D = b * b - 4 * a * c;
    if (D === 0 || (D > 0 && Number.isInteger(Math.sqrt(D))) || Math.abs(D) > 60 || sqf(Math.abs(D))[1] > 50 || gcd(gcd(a, b), c) > 1) return [null];
    return [`h${a}${b}${c}${d}`, P(`${lin([[Q(a, d), "x2"], [Q(b, d), "x"], [Q(c, d), ""]])} = 0`, D < 0 ? imRoot(b, a, D) : pmRoot(-b, 1, D, 2 * a))];
  },
  "판별식으로 근 판별하기": () => {
    const k1 = ri(-5, 5), k2 = ri(-5, 5), m = k1 + k2, n_ = -k1 * k2; if (k1 >= k2 || !m) return [null];
    const cH = lin([[m, "a"], [n_, ""]]);
    return [`h${k1}${k2}`, P(`${NW(`x<sup>2</sup> + 2ax ${cH.startsWith(MI) ? MI + " " + cH.slice(1) : "+ " + cH} = 0`)} 이<br>중근을 가질 때, 실수 a 의 값`, `a = ${N(k1)} 또는 a = ${N(k2)}`)];
  },
  "순열과 조합의 계산": () => {
    const f = ri(0, 2), n = ri(4, 12);
    if (f === 0) return [`h0${n}`, P(`${NW(`${nPr("n", 2)} = ${PERM(n, 2)}`)} 일 때, n`, `n = ${n}`)];
    if (f === 1) return [`h1${n}`, P(`${NW(`${nPr("n", 2, "C")} = ${COMB(n, 2)}`)} 일 때, n`, `n = ${n}`)];
    const r = ri(1, 4); return [`h2${r}`, P(`${NW(`${nPr("n", r, "C")} = ${nPr("n", r + 2, "C")}`)} 일 때, n`, `n = ${2 * r + 2}`)];
  },
  "행렬의 덧셈·뺄셈·실수배": () => {
    const A = rmx(2, 2, 4), X = rmx(2, 2, 4), k = pick([2, 3]);
    if (coin()) { const B = mlin(1, A, k, X); if (B.flat().some((v) => Math.abs(v) > 20)) return [null]; return [`h0${A}${X}${k}`, P(`A = ${MX(A)},&ensp;B = ${MX(B)} 일 때,<br>${NW(`A + ${k}X = B`)} 를 만족하는 행렬 X`, `X = ${MX(X)}`)]; }
    const B = mlin(k, A, -1, X); if (B.flat().some((v) => Math.abs(v) > 20)) return [null];
    return [`h1${A}${X}${k}`, P(`A = ${MX(A)},&ensp;B = ${MX(B)} 일 때,<br>${NW(`${k}A ${MI} X = B`)} 를 만족하는 행렬 X`, `X = ${MX(X)}`)];
  },
  "행렬의 곱셈": () => {
    const A = rmx(2, 2, 3), f = ri(0, 2), A2 = mmul(A, A);
    if (f === 0) return [`h0${A}`, P(`A = ${MX(A)} 일 때, A<sup>2</sup>`, MX(A2))];
    if (f === 1) { const k = pick([2, 3]), r = mlin(1, A2, -k, A); if (r.flat().some((v) => Math.abs(v) > 25)) return [null]; return [`h1${A}${k}`, P(`A = ${MX(A)} 일 때, ${NW(`A<sup>2</sup> ${MI} ${k}A`)}`, MX(r))]; }
    const B = rmx(2, 2, 3), r = mlin(1, mmul(A, B), -1, mmul(B, A)); if (r.flat().some((v) => Math.abs(v) > 25)) return [null];
    return [`h2${A}${B}`, P(`A = ${MX(A)},&ensp;B = ${MX(B)} 일 때,<br>${NW(`AB ${MI} BA`)}`, MX(r))];
  },
  // 공통수학2
  "두 점 사이의 거리": () => {
    const [dx, dy, d] = pick(PYTH), x2 = ri(-6, 6), y1 = ri(-6, 6), y2 = y1 + (coin() ? dy : -dy), a1 = x2 - dx, a2 = x2 + dx;
    return [`h${x2}${y1}${y2}${d}`, P(`${NW(`A(a, ${N(y1)}), B${PT(x2, y2)}`)} 사이의 거리가 ${d} 일 때,<br>a 의 값`, `a = ${N(a1)} 또는 a = ${N(a2)}`)];
  },
  "선분의 내분점": () => {
    const m = ri(1, 3), n = ri(1, 3), x1 = ri(-6, 6), y1 = ri(-6, 6), vx = ri(-3, 3), vy = ri(-3, 3); if (m === n || gcd(m, n) > 1 || (!vx && !vy)) return [null];
    const px = x1 + m * vx, py = y1 + m * vy, bx = x1 + (m + n) * vx, by = y1 + (m + n) * vy; if (Math.abs(bx) > 15 || Math.abs(by) > 15) return [null];
    return [`h${x1}${y1}${px}${py}${m}${n}`, P(`${NW(`A${PT(x1, y1)}`)} 이고, 선분 AB를 ${NW(`${m} : ${n}`)} 로<br>내분하는 점이 ${NW(`P${PT(px, py)}`)} 일 때, 점 B`, `B${PT(bx, by)}`)];
  },
  "중점과 무게중심": () => {
    const a = [ri(-6, 6), ri(-6, 6)], b = [ri(-6, 6), ri(-6, 6)], c = [ri(-6, 6), ri(-6, 6)], gx = a[0] + b[0] + c[0], gy = a[1] + b[1] + c[1]; if (gx % 3 || gy % 3) return [null];
    return [`h${a}${b}${c}`, P(`${NW(`A${PT(a[0], a[1])}, B${PT(b[0], b[1])}`)} 이고<br>삼각형 ABC의 무게중심이 ${NW(`G${PT(gx / 3, gy / 3)}`)} 일 때, 점 C`, `C${PT(c[0], c[1])}`)];
  },
  "원의 중심과 반지름": () => {
    const a = ri(-5, 5), b = ri(-5, 5), r = ri(1, 6); if (!a && !b) return [null];
    if (coin()) { const k = pick([2, 3]), c = a * a + b * b - r * r; const eqH = ph(poly([k, { x: 2 }], [k, { y: 2 }], [-2 * k * a, { x: 1 }], [-2 * k * b, { y: 1 }], [k * c, {}])); if ([...eqH.matchAll(/\d+/g)].some((m_) => +m_[0] > 99)) return [null]; return [`h0${a}${b}${r}${k}`, P(`${eqH} = 0`, `중심 ${PT(a, b)},&ensp;반지름 ${r}`)]; }
    const eqH = ph(poly([1, { x: 2 }], [1, { y: 2 }], [-2 * a, { x: 1 }], [-2 * b, { y: 1 }])), k = a * a + b * b - r * r;
    return [`h1${a}${b}${r}`, P(`${NW(`${eqH} + k = 0`)} 이<br>반지름의 길이가 ${r} 인 원일 때, k 의 값`, `k = ${N(k)}`)];
  },
  "합성함수의 값": () => {
    const a = nz(-3, 3), b = ri(-5, 5), c = nz(-3, 3), d = ri(-5, 5), t = ri(-4, 4); if (a === 1 && !b) return [null];
    const v = a * (c * t + d) + b;
    return [`h${a}${b}${c}${d}${t}`, P(`${NW(FN("f", L(a, b)) + ",")}&ensp;${NW(FN("g", L(c, d)))} 일 때,<br>${NW(`${OC("f", "g")}(k) = ${N(v)}`)} 일 때, k 의 값`, `k = ${N(t)}`)];
  },
  "합성함수 구하기": () => {
    const a = nz(-3, 3), b = ri(-5, 5), p = nz(-3, 3), q = ri(-5, 5); if (Math.abs(a) === 1) return [null];
    return [`h${a}${b}${p}${q}`, P(`${NW(FN("f", L(a, b)) + ",")}&ensp;${NW(`${OC("f", "g")}(x) = ${L(a * p, a * q + b)}`)} 일 때,<br>${NW("g(x)")}`, FN("g", L(p, q)))];
  },
  "역함수 구하기": () => {
    const a = nz(-4, 4), b = ri(-6, 6), c = nz(-3, 3), k = ri(-3, 3), t = ri(-4, 4), d = a * t + b - c * k; // f⁻¹(g(k)) = t
    if (Math.abs(d) > 9 || (a === 1 && !b)) return [null];
    return [`h${a}${b}${c}${d}${k}`, P(`${NW(FN("f", L(a, b)) + ",")}&ensp;${NW(FN("g", L(c, d)))} 일 때,<br>${NW(`(f<sup>−1</sup>∘g)(${N(k)})`)} 의 값`, N(t))];
  },
  // 대수
  "거듭제곱근": () => {
    const r = pick([2, 3]), cs = [nz(-3, 3), nz(-3, 3), nz(-3, 3)].map((c) => [Math.abs(c), c < 0 ? -1 : 1]), tot = cs.reduce((s_, [c, sg_]) => s_ + sg_ * c, 0);
    if (!tot || cs.some(([c], i) => cs.findIndex(([c2]) => c2 === c) !== i) || cs.some(([c]) => c ** 3 * r > 200)) return [null];
    const H = cs.map(([c, sg_], i) => sgnT(sg_, i === 0) + RTN(3, c ** 3 * r)).join("");
    return [`h${H}`, P(eq(H), `${tot === 1 ? "" : tot === -1 ? MI : N(tot)}${RTN(3, r)}`)];
  },
  "유리수 지수": () => {
    const b = pick([2, 3]), i = ri(1, b === 2 ? 3 : 2), j = ri(1, b === 2 ? 3 : 2), p = Q(nz(-3, 3), pick([2, 3, 4])), q = Q(nz(-3, 3), pick([2, 3, 4])), div = coin(0.4);
    const e = qa(qm(Q(i), p), qm(Q(div ? -j : j), q)); if (!qi(e) || Math.abs(e.n) > (b === 2 ? 5 : 3) || i === j || p.d === 1 || q.d === 1) return [null];
    return [`h${b}${i}${j}${fq(p)}${fq(q)}${div}`, P(eq(`${PW(b ** i, p)} ${div ? "÷" : "×"} ${PW(b ** j, q)}`), fq(qpow(b, e.n)))];
  },
  "지수법칙을 이용한 계산": () => {
    const k = ri(2, 6), plus = coin(0.7), a = `${PW("a", Q(1, 2))} ${plus ? "+" : MI} ${PW("a", Q(-1, 2))}`;
    return [`h${k}${plus}`, P(`${NW(`${a} = ${k}`)} 일 때,&ensp;${NW(`a + a<sup>${MI}1</sup>`)} 의 값`, plus ? k * k - 2 : k * k + 2)];
  },
  "로그의 값": () => {
    const f = ri(0, 2);
    if (f === 0) { const c = pick([2, 3]), n = ri(1, 5), m = pick([2, 3]); if (n % m === 0) return [null]; return [`h0${c}${n}${m}`, P(eq(LG(c, RTN(m, c ** n))), fq(Q(n, m)))]; }
    if (f === 1) { const c = pick([2, 3]), n = ri(1, 4); return [`h1${c}${n}`, P(eq(LG(RT(c), c ** n)), 2 * n)]; }
    const c = pick([2, 3]), m = 2, n = nz(-3, 3); if (n % 2 === 0) return [null]; const x = n > 0 ? String(c ** n) : F(1, c ** -n);
    return [`h2${c}${n}`, P(eq(LG(c * c, x)), fq(Q(n, m)))];
  },
  "로그의 성질": () => {
    const L_ = [[12, [2, 1]], [18, [1, 2]], [24, [3, 1]], [36, [2, 2]], [54, [1, 3]], [72, [3, 2]], [6, [1, 1]], [48, [4, 1]]];
    if (coin(0.7)) { const [x, [i, j]] = pick(L_); return [`h0${x}`, P(`${NW("log 2 = a,&ensp;log 3 = b")} 일 때,<br>${NW(LG(10, x))} 를 a, b 로 나타내기`, lin([[i, "a"], [j, "b"]]))]; }
    const x = pick([5, 15, 45, 0.6]), ans = { 5: [[-1, "a"], [1, ""]], 15: [[-1, "a"], [1, "b"], [1, ""]], 45: [[-1, "a"], [2, "b"], [1, ""]], 0.6: [[1, "a"], [1, "b"], [-1, ""]] }[x];
    return [`h1${x}`, P(`${NW("log 2 = a,&ensp;log 3 = b")} 일 때,<br>${NW(LG(10, x))} 를 a, b 로 나타내기`, lin(ans))];
  },
  "밑의 변환": () => {
    const L_ = [[6, 12, F("a + 2", "a + 1")], [3, 8, F(3, "a")], [9, 2, F(1, "2a")], [2, 18, "2a + 1"], [3, 12, F("a + 2", "a")], [6, 3, F("a", "a + 1")], [2, 12, "a + 2"]];
    const [b, x, ans] = pick(L_);
    return [`h${b}${x}`, P(`${NW(`${LG(2, 3)} = a`)} 일 때,&ensp;${NW(LG(b, x))} 를 a 로 나타내기`, ans)];
  },
  "삼각함수의 값": () => {
    const T_ = { sin: sinD, cos: cosD, tan: tanD }, pickT = () => { const fn = pick(["sin", "cos", "tan"]), deg = pick([30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330]), v = T_[fn](deg); return v ? [fn, deg, v] : null; };
    const A = pickT(), B = pickT(); if (!A || !B || A[1] === B[1]) return [null];
    const ang = (d) => PI_(Q(d, 180)), op = pick(["+", "×"]);
    const sa = sur(A[2]), sb = sur(B[2]), r = op === "+" ? sadd(sa, sb) : smul(sa, sb); if ([...r.keys()].some((k) => k > 6)) return [null];
    return [`h${A[0]}${A[1]}${B[0]}${B[1]}${op}`, P(eq(`${A[0]}&thinsp;${ang(A[1])} ${op} ${B[0]}&thinsp;${ang(B[1])}`), sh(r))];
  },
  "등차수열과 등비수열의 합": () => {
    if (coin(0.65)) { const p = nz(-3, 3), q = ri(-5, 5); return [`h0${p}${q}`, P(`첫째항부터 제n항까지의 합 ${NW(`S<sub>n</sub> = ${ph(poly([p, { x: 2 }], [q, { x: 1 }])).replace(/x/g, "n")}`)} 인<br>수열의 일반항 ${AN()}`, `${AN()} = ${nLin(2 * p, q - p)}`)]; }
    const r = pick([2, 3]); return [`h1${r}`, P(`첫째항부터 제n항까지의 합 ${NW(`S<sub>n</sub> = ${r}<sup>n</sup> ${MI} 1`)} 인<br>수열의 일반항 ${AN()}`, `${AN()} = ${r === 2 ? "" : `${r - 1} × `}${powH(r, "n−1")}`)];
  },
  "Σ의 계산": () => {
    const f = ri(0, 2);
    if (f === 0) { const lo = ri(2, 4), hi = ri(lo + 3, 10), a = nz(-3, 3), b = ri(-4, 4); let v = 0; for (let k = lo; k <= hi; k++) v += a * k + b; return [`h0${lo}${hi}${a}${b}`, P(eq(`${SG(hi, `k=${lo}`)}(${L(a, b).replace(/x/g, "k")})`), N(v))]; }
    if (f === 1) { const n = ri(4, 8), c = nz(-2, 2); let v = 0; for (let k = 1; k <= n; k++) v += (k + c) ** 2; return [`h1${n}${c}`, P(eq(`${SG(n, "k=1")}${powH(`(${L(1, c).replace(/x/g, "k")})`, 2)}`), v)]; }
    const n = ri(4, 12); return [`h2${n}`, P(eq(`${SG(n, "k=1")}${F(1, "k(k + 1)")}`), fq(Q(n, n + 1)))];
  },
};
// 새 단계: 곱셈 공식의 변형 (공통수학1 다항식의 연산), 문자가 여러 개인 인수분해 (공통수학1 인수분해)
H1[0].steps.splice(3, 0, S("곱셈 공식의 변형", () => {
  const f = ri(0, 2), s = nz(-6, 6), p = nz(-8, 8);
  if (f === 0) return [`0${s}${p}`, P(`${NW(`x + y = ${N(s)},&ensp;xy = ${N(p)}`)} 일 때,<br>${NW("x<sup>2</sup> + y<sup>2</sup>")} 의 값`, N(s * s - 2 * p))];
  if (f < 2 && s * s - 4 * p < 0) return [null]; // 실수 x, y
  if (f === 1) return [`1${s}${p}`, P(`${NW(`x + y = ${N(s)},&ensp;xy = ${N(p)}`)} 일 때,<br>${NW(powH("(x − y)", 2))} 의 값`, N(s * s - 4 * p))];
  return [`2${s}${p}`, P(`${NW(`x − y = ${N(s)},&ensp;xy = ${N(p)}`)} 일 때,<br>${NW("x<sup>2</sup> + y<sup>2</sup>")} 의 값`, N(s * s + 2 * p))];
}, { n: 10, cols: 2, inst: "곱셈 공식의 변형을 이용하여 값을 구하세요." }));
H1[2].steps.push(S("문자가 여러 개인 식의 인수분해", () => {
  const a = nz(-4, 4), b = nz(-4, 4); if (a === b) return [null];
  const A = poly([1, { x: 1 }], [a, { y: 1 }]), B = poly([1, { x: 1 }], [b, { y: 1 }]);
  return [`${Math.min(a, b)}${Math.max(a, b)}`, P(ph(pmul(A, B)), `(${ph(A)})(${ph(B)})`)];
}, { n: 10, cols: 2, inst: "인수분해하세요." }));
hx["문자가 여러 개인 식의 인수분해"] = () => {
  if (coin()) { // (x + py + q)(x + ry + s)
    const p = nz(-3, 3), q = nz(-4, 4), r = nz(-3, 3), s_ = nz(-4, 4); if (p === r && q === s_) return [null];
    const A = poly([1, { x: 1 }], [p, { y: 1 }], [q, {}]), B = poly([1, { x: 1 }], [r, { y: 1 }], [s_, {}]), E_ = pmul(A, B); if (big(E_, 30)) return [null];
    return [`h0${[pk(A), pk(B)].sort()}`, P(ph(E_), `(${ph(A)})(${ph(B)})`)];
  }
  const k = nz(-4, 4), A = poly([1, { x: 1 }], [1, { y: 1 }], [-k, {}]), B = poly([1, { x: 1 }], [-1, { y: 1 }], [k, {}]); // x² − (y − k)²
  return [`h1${k}`, P(ph(pmul(A, B)), `(${ph(A)})(${ph(B)})`)];
};
for (const G of [H1, H2, H3]) for (const u of G) for (const st of u.steps) if (hx[st.t]) st.h = hx[st.t];
for (const t of ["근과 계수의 관계", "나머지 구하기", "삼각함수 사이의 관계", "등차수열", "등비수열"]) for (const G of [H1, H3]) for (const u of G) for (const st of u.steps) if (st.t === t) st.h = true;

// 고등 풀이 자리: 짧음(그대로) · 보통 2칸×5줄 · 긺 2칸×4줄
const H_MID = ["곱셈 공식 (세제곱)", "인수분해 공식 (세제곱)", "나머지 구하기", "복소수의 덧셈·뺄셈·곱셈", "복소수의 나눗셈", "근의 공식 (허근 포함)", "행렬의 덧셈·뺄셈·실수배", "행렬의 곱셈", "두 점 사이의 거리", "합성함수의 값", "역함수 구하기"];
const H_LONG = ["다항식의 곱셈", "다항식의 나눗셈 (몫과 나머지)", "조립제법", "복이차식과 치환", "인수정리를 이용한 인수분해", "근과 계수의 관계", "선분의 내분점", "원의 중심과 반지름", "합성함수 구하기"];
for (const G of [H1, H2]) for (const u of G) for (const st of u.steps) {
  if (H_MID.includes(st.t)) Object.assign(st, { n: 10, cols: 2 });
  else if (H_LONG.includes(st.t)) Object.assign(st, { n: 8, cols: 2 });
  else if (st.t === "다항식의 덧셈과 뺄셈") Object.assign(st, { n: 6, cols: 2 }); // 문제가 세 줄이라 자리 넉넉히
  else if (st.t === "중점과 무게중심") Object.assign(st, { n: 16, cols: 2 });
}

// ---------- 중등 중급(★) 문제 + 새 번호에서 지저분한 답 거르기 ----------
const fDens = (h) => [...String(h).matchAll(/<span class="f"><i>[^<]*<\/i><i>(\d+)<\/i><\/span>/g)].map((m) => +m[1]);
const nums = (h) => (String(h).replace(/<sup>.*?<\/sup>/g, "").replace(/<[^>]+>/g, " ").match(/\d+/g) || []).map(Number);
const okAns = (maxDen, maxN) => (p) => fDens(p.a).every((d) => d <= maxDen) && nums(p.a).every((v) => v <= maxN);
const mxH = {
  M1: {
    "덧셈과 뺄셈이 섞인 계산": { ok: okAns(30, 99) },
    "정수와 유리수의 곱셈": { ok: okAns(40, 200) },
    "거듭제곱의 계산": {
      ok: okAns(30, 500),
      h: () => {
        const a = pick([2, 3]), m = ri(2, a === 2 ? 5 : 3), k = ri(2, m), s1 = -1, n = ri(3, 101), v = s1 ** m * a ** (m - k) - (-1) ** n;
        return [`h${a}${m}${k}${s1}${n % 2}`, P(eq(`${powH(`(${s1 < 0 ? MI : ""}${a})`, m)} × ${powH(`(${F(1, a)})`, k)} ${MI} ${powH(`(${MI}1)`, n)}`), N(v))];
      },
    },
    "괄호와 거듭제곱이 있는 혼합 계산": {
      h: () => { // a − [b × {(−c)² − d}] ÷ e
        const c = ri(2, 4), d = ri(1, 12), b = nz(-3, 3), inner = c * c - d, e = pick([1, 2, 3, 4]); if (!inner || (b * inner) % e) return [null];
        const a = ri(-9, 9), v = a - (b * inner) / e; if (Math.abs(v) > 60) return [null];
        return [`h${a}${b}${c}${d}${e}`, P(eq(`${N(a)} ${MI} [${b < 0 ? `(${N(b)})` : b} × {${powH(`(${MI}${c})`, 2)} ${MI} ${d}}${e > 1 ? ` ÷ ${e}` : ""}]`), N(v))];
      },
    },
    "일차식과 수의 나눗셈": { ok: okAns(30, 60) },
    "이항하여 풀기": {
      h: () => { // x 에 대한 일차방정식 ax + b = cx + d 의 해가 x = t 일 때 a
        const t = nz(-5, 5), a = nz(-6, 6), c = nz(-6, 6), d = ri(-9, 9); if (a === c) return [null];
        const b = c * t + d - a * t; if (Math.abs(b) > 20) return [null];
        return [`h${t}${a}${c}${d}`, P(`x 에 대한 일차방정식 ${NW(`ax ${b < 0 ? MI : "+"} ${Math.abs(b)} = ${L(c, d)}`)} 의<br>해가 ${NW(`x = ${N(t)}`)} 일 때, 상수 a 의 값`, `a = ${N(a)}`)];
      },
    },
  },
  M2: {
    "단항식의 곱셈과 나눗셈": {
      h: () => {
        const A = poly([nz(-6, 6), { x: ri(1, 3), y: ri(0, 2) }]), C = poly([nz(-5, 5), { x: ri(0, 2), y: ri(1, 2) }]), B = pmul(A, C);
        if (coin()) return [`h0${ph(A)}${ph(C)}`, P(`${monoP(A, 1)} × ${BX} = ${ph(B)}`, ph(C))];
        return [`h1${ph(A)}${ph(C)}`, P(`${BX} ÷ ${monoP(A)} = ${ph(C)}`, ph(B))];
      },
      inst: "계산하세요. □ 안에는 알맞은 식을 써넣으세요.",
    },
    "다항식의 덧셈과 뺄셈": {
      h: () => { // ax − [by − {cx − (dy + e)}]
        const a = ri(1, 6), b = ri(1, 6), c = ri(1, 6), d = ri(1, 5), e = nz(-7, 7);
        const qh = `${a === 1 ? "" : a}x ${MI} [${b === 1 ? "" : b}y ${MI} {${c === 1 ? "" : c}x ${MI} (${lin([[d, "y"], [e, ""]])})}]`;
        return [`h${a}${b}${c}${d}${e}`, P(eq(qh), lin([[a - c, "x"], [-(b + d), "y"], [-e, ""]]))];
      },
    },
  },
  M3: {
    "제곱근 구하기": {
      h: () => { // p < x < q 일 때 √(x − p)² ± √(x − q)²
        const p = nz(-4, 3), q = p + ri(2, 5), plus = coin(); if (!q) return [null]; const A = RT(powH(`(${L(1, -p)})`, 2)), B = RT(powH(`(${L(1, -q)})`, 2));
        const r = plus ? lin([[q - p, ""]]) : lin([[2, "x"], [-(p + q), ""]]); // (x−p) + (q−x) = q−p, (x−p) − (q−x) = 2x − p − q
        return [`h${p}${q}${plus}`, P(`${NW(`${N(p)} &lt; x &lt; ${N(q)}`)} 일 때,<br>${NW(`${A} ${plus ? "+" : MI} ${B}`)}`, r)];
      },
      inst: "계산하세요.",
    },
    "분모의 유리화": {
      h: () => {
        if (coin()) { // a / (√b − c),  b − c² = d
          const c = ri(1, 3), b = pick([2, 3, 5, 6, 7, 10, 11]), d = b - c * c, s = sgn(); if (!d || b === c * c) return [null];
          const k = pick([1, 2, 3]), a = k * Math.abs(d); if (a > 20) return [null];
          const r = sur([Q(a * Math.sign(d), Math.abs(d)), b], [Q(s * a * c * Math.sign(d), Math.abs(d)), 1]); // a(√b ± c)/(b − c²)
          return [`h0${a}${b}${c}${s}`, P(eq(F(a, `${RT(b)} ${s > 0 ? MI : "+"} ${c}`)), sh(r))];
        }
        const c = pick([2, 3, 5]), b = c + pick([1, 1, 2, 3]), k = ri(1, 3), d = b - c, a = k * d; if ([4, 9].includes(b)) return [null];
        return [`h1${a}${b}${c}`, P(eq(F(a, `${RT(b)} + ${RT(c)}`)), `${sh(sur([k, b]))} ${MI} ${sh(sur([k, c]))}`)];
      },
    },
    "복잡한 식의 인수분해": {
      h: () => {
        const k = nz(-4, 4);
        if (coin()) { const A = poly([1, { x: 1 }], [1, { y: 1 }], [-k, {}]), B = poly([1, { x: 1 }], [-1, { y: 1 }], [k, {}]); return [`h0${k}`, P(ph(pmul(A, B)), `(${ph(A)})(${ph(B)})`)]; }
        const m = ri(1, 4), A = poly([1, { x: 1 }], [m, {}], [1, { y: 1 }]), B = poly([1, { x: 1 }], [m, {}], [-1, { y: 1 }]);
        return [`h1${m}`, P(ph(pmul(A, B)), `(${ph(A)})(${ph(B)})`)];
      },
    },
  },
};
for (const [G, tab] of [[M1, mxH.M1], [M2, mxH.M2], [M3, mxH.M3]]) for (const u of G) for (const st of u.steps) { const t = tab[st.t]; if (t) Object.assign(st, t); }
// 새 단계 (새 번호에서만): 중2 등식의 변형, 중3 곱셈 공식의 활용
M2[1].steps.push(S("등식의 변형", () => {
  const v = coin() ? ["x", "y"] : ["y", "x"], a = nz(-6, 6), b = nz(-5, 5), c = ri(-12, 12); if (Math.abs(b) === 1 && coin(0.5)) return [null];
  const [s_, o] = v, cs = s_ === "y" ? b : a, co = s_ === "y" ? a : b; // cs·s + co·o = c → s = −co/cs·o + c/cs
  return [`${a}${b}${c}${s_}`, P(`${NW(`${lin([[a, "x"], [b, "y"], [0, ""]])} = ${N(c)}`)}&ensp;(${s_} 에 관하여)`, `${s_} = ${lin([[Q(-co, cs), o], [Q(c, cs), ""]])}`)];
}, { n: 10, cols: 2, newOnly: true, inst: "( ) 안의 문자에 관하여 푸세요." }));
M2[1].steps.at(-1).h = () => { // k(x + py) = qx + r 을 x 에 관하여 → (k − q)x = r − kp·y
  const k = nz(-4, 4), q = nz(-4, 4), m = k - q; if (!m || Math.abs(m) > 3) return [null];
  const p = nz(-3, 3), r = m * ri(-4, 4), kp = k * p; if ((kp % m) !== 0) return [null];
  return [`h${k}${p}${q}${r}`, P(`${NW(`${k === 1 ? "" : k === -1 ? MI : N(k)}(${lin([[1, "x"], [p, "y"]])}) = ${L(q, r)}`)}&ensp;(x 에 관하여)`, `x = ${lin([[-kp / m, "y"], [r / m, ""]])}`)];
};
M3[1].steps.push(S("곱셈 공식을 이용한 수의 계산", () => {
  const f = ri(0, 2), base = pick([10, 20, 30, 50, 100]), d = ri(1, 4);
  if (f === 0) { const n = base + d; return [`0${n}`, P(eq(`${n}<sup>2</sup>`), n * n)]; }
  if (f === 1) { const n = base - d; return [`1${n}`, P(eq(`${n}<sup>2</sup>`), n * n)]; }
  return [`2${base}${d}`, P(eq(`${base + d} × ${base - d}`), (base + d) * (base - d))];
}, { n: 16, cols: 2, newOnly: true, inst: "곱셈 공식을 이용하여 계산하세요." }));
M3[1].steps.at(-1).h = () => {
  const f = ri(0, 2), s = nz(-6, 6), p = nz(-8, 8);
  if (f === 0) return [`h0${s}${p}`, P(`${NW(`x + y = ${N(s)},&ensp;xy = ${N(p)}`)} 일 때,<br>${NW("x<sup>2</sup> + y<sup>2</sup>")} 의 값`, N(s * s - 2 * p))];
  if (s * s - 4 * p < 0) return [null]; // 실수 x, y
  if (f === 1) return [`h1${s}${p}`, P(`${NW(`x + y = ${N(s)},&ensp;xy = ${N(p)}`)} 일 때,<br>${NW(powH("(x − y)", 2))} 의 값`, N(s * s - 4 * p))];
  const k = nz(-5, 5); if (Math.abs(k) < 2) return [null];
  return [`h2${k}`, P(`${NW(`x + ${F(1, "x")} = ${N(k)}`)} 일 때,&ensp;${NW(`x<sup>2</sup> + ${F(1, "x<sup>2</sup>")}`)} 의 값`, N(k * k - 2))];
};

// v451: 분모가 두 항인 분모의 유리화(켤레 곱하기)는 곱셈 공식을 배운 뒤 — '제곱근과 실수 4) 분모의 유리화'의 ★에서 빼고 '다항식의 곱셈' 끝에 따로 단계로
//        (이미 나간 M3A4-…-N 번호는 예전 문제 그대로 나오게 -N은 두고, 새 번호는 -R)
{
  const st = M3[0].steps.find((x) => x.t === "분모의 유리화"), conj = st.h;
  st.noH = "R"; // 새 번호(-R)에서는 ★ 문제 없이 20문제 모두 기본
  M3[1].steps.push(S("곱셈 공식을 이용한 분모의 유리화", conj, { n: 16, cols: 2, newOnly: true, inst: "분모를 유리화하세요." }));
}
// v451: 새 단계 — 중3 이차함수의 최댓값·최솟값, 공통수학1 방정식과 부등식, 공통수학2 직선의 방정식·도형의 이동·유리함수와 무리함수
//  단원 글자(A, B, …)를 고정해 두고 새 단원은 교과서 순서 자리에 끼움 (예전 문제지 번호가 바뀌지 않게)
for (const G of [M1, M2, M3, H1, H2, H3]) G.forEach((u, i) => { u.L ??= String.fromCharCode(65 + i); });
{
  const vtx = (a, p, q) => `y = ${a === 1 ? "" : a === -1 ? MI : N(a)}${powH(fac(1, -p), 2)}${q ? (q < 0 ? ` ${MI} ${-q}` : ` + ${q}`) : ""}`;
  const Mu = M3.find((u) => u.name === "이차함수");
  Mu.steps.push(S("이차함수의 최댓값·최솟값", () => {
    const a = nz(-3, 3), p = ri(-5, 5), q = ri(-9, 9), b = -2 * a * p, c = a * p * p + q;
    return [`${a}${p}${q}`, P(`y = ${quadH(a, b, c)}`, `x = ${N(p)} 일 때 ${a > 0 ? "최솟값" : "최댓값"} ${N(q)}`)];
  }, { n: 12, cols: 2, newOnly: true, inst: "최댓값 또는 최솟값을 구하세요." }));
}
{
  // ---------- 공통수학1: 방정식과 부등식 ----------
  const U = H1.find((u) => u.name === "이차방정식"); U.name = "방정식과 부등식";
  const rootsH = (rs) => [...new Set(rs.map((r) => (typeof r === "string" ? r : fq(typeof r === "number" ? Q(r) : r))))].join(" 또는 ");
  U.steps.push(S("이차함수의 그래프와 직선의 위치 관계", () => {
    const b = ri(-6, 6), c = ri(-8, 8), m = ri(-4, 4), k = ri(-8, 8), f = ri(0, 2); // x² + (b − m)x + (c − k) = 0 의 판별식
    const D = (b - m) ** 2 - 4 * (c - k); if (Math.sign(D) !== [1, 0, -1][f]) return [null];
    return [`${b}${c}${m}${k}`, P(`${NW(`y = ${quadH(1, b, c)}`)},&ensp;${NW(`y = ${L(m, k)}`)}`, D > 0 ? "서로 다른 두 점에서 만난다" : D === 0 ? "한 점에서 만난다 (접한다)" : "만나지 않는다")];
  }, { n: 10, cols: 1, newOnly: true, inst: "이차함수의 그래프와 직선의 위치 관계를 말하세요." }));
  U.steps.push(S("삼차방정식과 사차방정식", () => {
    const f = HM ? ri(1, 2) : 0;
    if (f === 0) { // (x − r1)(x − r2)(x − r3) = 0
      const rs = [nz(-4, 4), ri(-4, 4), ri(-4, 4)]; if (new Set(rs).size < 2) return [null];
      const E_ = pmul(pmul(poly([1, { x: 1 }], [-rs[0], {}]), poly([1, { x: 1 }], [-rs[1], {}])), poly([1, { x: 1 }], [-rs[2], {}])); if (big(E_, 40)) return [null];
      return [`0${[...rs].sort()}`, P(`${ph(E_)} = 0`, `x = ${rootsH([...rs].sort((a, b) => a - b))}`)];
    }
    if (f === 1) { // (x − r)(x² + px + q), 허근
      const r = nz(-3, 3), p = ri(-3, 3), q = ri(1, 6), D = p * p - 4 * q; if (D >= 0) return [null];
      const E_ = pmul(poly([1, { x: 1 }], [-r, {}]), poly([1, { x: 2 }], [p, { x: 1 }], [q, {}])); if (big(E_, 30)) return [null];
      return [`1${r}${p}${q}`, P(`${ph(E_)} = 0`, `x = ${N(r)} 또는 ${imRoot(p, 1, D).replace("x = ", "")}`)];
    }
    const s = pick([1, 4, 9]), t = pick([1, 4, 9, 16]); if (s === t) return [null]; // (x² − s)(x² − t) = 0
    const E_ = pmul(poly([1, { x: 2 }], [-s, {}]), poly([1, { x: 2 }], [-t, {}])), rt = (v) => `±${Math.sqrt(v)}`;
    return [`2${Math.min(s, t)}${Math.max(s, t)}`, P(`${ph(E_)} = 0`, `x = ${rt(Math.min(s, t))} 또는 x = ${rt(Math.max(s, t))}`)];
  }, { n: 8, cols: 2, newOnly: true, inst: "방정식을 푸세요." }));
  U.steps.at(-1).h = true;
  U.steps.push(S("연립이차방정식", () => {
    if (coin()) { // x + y = s, xy = p
      const u = nz(-6, 6), v = nz(-6, 6); if (u === v) return [null];
      return [`0${Math.min(u, v)}${Math.max(u, v)}`, P(SYS(`x + y = ${N(u + v)}`, `xy = ${N(u * v)}`), `x = ${N(u)}, y = ${N(v)} 또는 x = ${N(v)}, y = ${N(u)}`)];
    }
    const x1 = ri(-5, 5), k = nz(-5, 5), x2 = -k - x1; if (x1 === x2) return [null]; // y = x + k, x² + y² = t
    const t = x1 * x1 + (x1 + k) ** 2, [a1, a2] = [x1, x2].sort((a, b) => a - b);
    return [`1${x1}${k}`, P(SYS(`y = ${L(1, k)}`, `x<sup>2</sup> + y<sup>2</sup> = ${t}`), `x = ${N(a1)}, y = ${N(a1 + k)} 또는 x = ${N(a2)}, y = ${N(a2 + k)}`)];
  }, { n: 8, cols: 2, newOnly: true, inst: "연립방정식을 푸세요." }));
  U.steps.push(S("연립일차부등식", () => {
    const mk = (s) => { const a = nz(-4, 4), b = ri(-8, 8), op = pick(ineqOps); const c = a * s + b; return { s, a, b, c, op, r: a > 0 ? op : flip[op] }; }; // ax + b (op) c ⇔ x (r) s
    const s1 = ri(-6, 4), s2 = s1 + ri(1, 6), A = mk(s1), B = mk(s2);
    const lo = (z) => z.r === "&gt;" || z.r === "≥", I1 = lo(A), I2 = lo(B);
    let ans;
    if (!I1 && I2 && coin(0.7)) return [null]; // '해가 없다'는 가끔만
    if (I1 && !I2) ans = `${N(s1)} ${A.r === "≥" ? "≤" : "<"} x ${B.r === "≤" ? "≤" : "<"} ${N(s2)}`;
    else if (!I1 && I2) ans = "해가 없다";
    else if (I1 && I2) ans = `x ${B.r} ${N(s2)}`;
    else ans = `x ${A.r} ${N(s1)}`;
    const sw = coin();
    const e1 = `${L(A.a, A.b)} ${A.op} ${N(A.c)}`, e2 = `${L(B.a, B.b)} ${B.op} ${N(B.c)}`;
    return [`${A.a}${A.b}${A.op}${B.a}${B.b}${B.op}${s1}${s2}`, P(sw ? SYS(e2, e1) : SYS(e1, e2), ans)];
  }, { n: 10, cols: 2, newOnly: true, inst: "연립부등식을 푸세요." }));
  U.steps.push(S("이차부등식", () => {
    const op = pick(ineqOps), s = pick([1, 1, 1, -1]);
    if (HM && coin(0.5)) { // 판별식 0 또는 음수
      const r = ri(-5, 5), sq = coin(); let E_, ans;
      if (sq) { E_ = pscale(ppow(poly([1, { x: 1 }], [-r, {}]), 2), s); const pos = (s > 0) === (op === "&gt;" || op === "≥"); ans = op === "&gt;" || op === "<" ? (pos ? `x ≠ ${N(r)} 인 모든 실수` : "해가 없다") : (pos ? "모든 실수" : `x = ${N(r)}`); }
      else { const q = ri(1, 6); E_ = pscale(poly([1, { x: 2 }], [-2 * r, { x: 1 }], [r * r + q, {}]), s); ans = (s > 0) === (op === "&gt;" || op === "≥") ? "모든 실수" : "해가 없다"; }
      return [`h${r}${sq}${s}${op}${ph(E_)}`, P(`${ph(E_)} ${op} 0`, ans)];
    }
    const r1 = ri(-6, 5), r2 = r1 + ri(1, 7), E_ = pscale(pmul(poly([1, { x: 1 }], [-r1, {}]), poly([1, { x: 1 }], [-r2, {}])), s); if (big(E_, 40)) return [null];
    const out = (s > 0) === (op === "&gt;" || op === "≥"), st = op === "≤" || op === "≥";
    const ans = out ? `x ${st ? "≤" : "<"} ${N(r1)} 또는 x ${st ? "≥" : "&gt;"} ${N(r2)}` : `${N(r1)} ${st ? "≤" : "<"} x ${st ? "≤" : "<"} ${N(r2)}`;
    return [`${r1}${r2}${s}${op}`, P(`${ph(E_)} ${op} 0`, ans)];
  }, { n: 12, cols: 2, newOnly: true, inst: "이차부등식을 푸세요." }));
  U.steps.at(-1).h = true;
}
{
  // ---------- 공통수학2 ----------
  const yEq = (m, n) => `y = ${lin([[m, "x"], [n, ""]])}`; // m, n: Q
  const circH = (a, b, r2) => `${a ? powH(fac(1, -a), 2) : "x<sup>2</sup>"} + ${b ? powH(fac(1, -b, "y"), 2) : "y<sup>2</sup>"} = ${r2}`;
  const lineU = { name: "직선의 방정식", L: "D", steps: [
    S("직선의 방정식 구하기", () => {
      if (coin()) { const m = nz(-4, 4), x0 = ri(-5, 5), y0 = ri(-6, 6); return [`0${m}${x0}${y0}`, P(`기울기가 ${N(m)} 이고 점 ${PT(x0, y0)} 을 지나는 직선`, yEq(Q(m), Q(y0 - m * x0)))]; }
      const x1 = ri(-5, 5), y1 = ri(-6, 6), dx = nz(-4, 4), dy = ri(-6, 6), m = Q(dy, dx); if (m.d > 3) return [null];
      const n = qs(Q(y1), qm(m, Q(x1))); return [`1${x1}${y1}${dx}${dy}`, P(`두 점 ${NW(`${PT(x1, y1)}, ${PT(x1 + dx, y1 + dy)}`)}을 지나는 직선`, yEq(m, n))];
    }, { n: 10, cols: 1, newOnly: true, inst: "직선의 방정식을 y = mx + n 꼴로 구하세요." }),
    S("평행하거나 수직인 직선", () => {
      const m = nz(-3, 3) * (coin(0.7) ? 1 : 2), n = ri(-6, 6), x0 = ri(-5, 5), y0 = ri(-6, 6), par = coin();
      const s = par ? Q(m) : Q(-1, m), k = qs(Q(y0), qm(s, Q(x0)));
      return [`${m}${n}${x0}${y0}${par}`, P(`점 ${PT(x0, y0)} 을 지나고<br>직선 ${NW(yEq(Q(m), Q(n)))} 에 ${par ? "평행한" : "수직인"} 직선`, yEq(s, k))];
    }, { n: 10, cols: 1, newOnly: true, inst: "직선의 방정식을 구하세요." }),
    S("점과 직선 사이의 거리", () => {
      const [a, b] = pick([[3, 4], [4, 3], [5, 12], [12, 5], [1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [6, 8]]).map((v, i) => (i ? v * sgn() : v)), c = ri(-12, 12), x0 = ri(-5, 5), y0 = ri(-5, 5);
      const v = Math.abs(a * x0 + b * y0 + c), s = a * a + b * b; if (!v) return [null];
      const ex = ph(poly([a, { x: 1 }], [b, { y: 1 }], [c, {}]));
      return [`${a}${b}${c}${x0}${y0}`, P(`점 ${PT(x0, y0)} 과 직선 ${NW(`${ex} = 0`)} 사이의 거리`, sh(sur([Q(v, s), s])))];
    }, { n: 10, cols: 1, newOnly: true, inst: "점과 직선 사이의 거리를 구하세요." }),
  ] };
  const moveU = { name: "도형의 이동", L: "E", steps: [
    S("점의 평행이동", () => {
      const x = ri(-6, 6), y = ri(-6, 6), a = nz(-5, 5), b = nz(-5, 5);
      return [`${x}${y}${a}${b}`, P(`점 ${PT(x, y)} 을 x축의 방향으로 ${N(a)} 만큼,<br>y축의 방향으로 ${N(b)} 만큼 평행이동한 점`, PT(x + a, y + b))];
    }, { n: 10, cols: 1, newOnly: true, inst: "평행이동한 점의 좌표를 구하세요." }),
    S("도형의 평행이동", () => {
      const a = nz(-4, 4), b = nz(-4, 4), tail = `을 x축의 방향으로 ${N(a)} 만큼,<br>y축의 방향으로 ${N(b)} 만큼 평행이동한 도형의 방정식`;
      if (coin()) { const m = nz(-3, 3), n = ri(-6, 6); return [`0${m}${n}${a}${b}`, P(`직선 ${NW(yEq(Q(m), Q(n)))} ${tail}`, yEq(Q(m), Q(n - m * a + b)))]; } // y − b = m(x − a) + n
      const p = ri(-4, 4), q = ri(-4, 4), r2 = pick([1, 4, 9, 16, 2, 5]);
      return [`1${p}${q}${r2}${a}${b}`, P(`원 ${NW(circH(p, q, r2))} ${tail}`, circH(p + a, q + b, r2))];
    }, { n: 8, cols: 1, newOnly: true, inst: "평행이동한 도형의 방정식을 구하세요." }),
    S("대칭이동", () => {
      const w = pick(["x축", "y축", "원점", "직선 y = x"]), T = { "x축": (x, y) => [x, -y], "y축": (x, y) => [-x, y], "원점": (x, y) => [-x, -y], "직선 y = x": (x, y) => [y, x] }[w];
      const f = ri(0, 2);
      if (f === 0) { const x = nz(-6, 6), y = nz(-6, 6), [u, v] = T(x, y); return [`0${x}${y}${w}`, P(`점 ${PT(x, y)} 을 ${w}에 대하여 대칭이동한 점`, PT(u, v))]; }
      if (f === 1) { // y = mx + n → 대칭
        const m = nz(-3, 3), n = nz(-6, 6); let r;
        if (w === "x축") r = yEq(Q(-m), Q(-n)); else if (w === "y축") r = yEq(Q(-m), Q(n)); else if (w === "원점") r = yEq(Q(m), Q(-n)); else r = yEq(Q(1, m), Q(-n, m));
        return [`1${m}${n}${w}`, P(`직선 ${NW(yEq(Q(m), Q(n)))} 을 ${w}에 대하여 대칭이동한 직선`, r)];
      }
      const p = nz(-4, 4), q = ri(-4, 4), r2 = pick([1, 4, 9, 2, 5]), [u, v] = T(p, q);
      return [`2${p}${q}${r2}${w}`, P(`원 ${NW(circH(p, q, r2))} 을 ${w}에 대하여 대칭이동한 원`, circH(u, v, r2))];
    }, { n: 10, cols: 1, newOnly: true, inst: "대칭이동한 도형을 구하세요." }),
  ] };
  const ratU = { name: "유리함수와 무리함수", L: "F", steps: [
    S("유리함수의 점근선", () => {
      if (coin()) { const k = nz(-6, 6), p = nz(-5, 5), q = ri(-5, 5); return [`0${k}${p}${q}`, P(`y = ${F(N(k), lin([[1, "x"], [-p, ""]]))}${q ? (q < 0 ? ` ${MI} ${-q}` : ` + ${q}`) : ""}`, `x = ${N(p)},&ensp;y = ${N(q)}`)]; }
      const c = pick([1, 1, 2]), d = ri(-6, 6), a = nz(-5, 5), b = ri(-8, 8); if (a * d === b * c) return [null]; // y = (ax + b)/(cx + d)
      return [`1${a}${b}${c}${d}`, P(`y = ${F(L(a, b), L(c, d))}`, `x = ${fq(Q(-d, c))},&ensp;y = ${fq(Q(a, c))}`)];
    }, { n: 12, cols: 2, newOnly: true, inst: "점근선의 방정식을 구하세요." }),
    S("무리함수의 정의역과 치역", () => {
      const a = pick([1, 1, 2, 3, -1, -2]), b = pick([1, 1, 2, -1, -2]), p = ri(-5, 5), d = ri(-6, 6); // y = a√(b(x − p)) + d
      const inner = lin([[b, "x"], [-b * p, ""]]), dom = b > 0 ? `x ≥ ${N(p)}` : `x ≤ ${N(p)}`, ran = a > 0 ? `y ≥ ${N(d)}` : `y ≤ ${N(d)}`;
      return [`${a}${b}${p}${d}`, P(`y = ${a === 1 ? "" : a === -1 ? MI : N(a)}${RT(inner)}${d ? (d < 0 ? ` ${MI} ${-d}` : ` + ${d}`) : ""}`, `정의역 {x | ${dom}},&ensp;치역 {y | ${ran}}`)];
    }, { n: 10, cols: 1, newOnly: true, inst: "정의역과 치역을 구하세요." }),
  ] };
  const at = (name) => H2.findIndex((u) => u.name === name);
  H2.splice(at("평면좌표") + 1, 0, lineU);
  H2.splice(at("원의 방정식") + 1, 0, moveU);
  H2.push(ratU);
}
// ---------- 목차 ----------
const GR = [["E1", "초1", E1], ["E2", "초2", E2], ["E3", "초3", E3], ["E4", "초4", E4], ["E5", "초5", E5], ["E6", "초6", E6], ["M1", "중1", M1], ["M2", "중2", M2], ["M3", "중3", M3], ["H1", "공통수학1", H1], ["H2", "공통수학2", H2], ["H3", "대수", H3]];
const STEPS = new Map();
// v368: 풀이 칸 넓히기 — 새 번호(-W)는 이 문제 수로 (중학생 손글씨 기준: 일차방정식 46mm, 연립 57~76mm)
const WIDE = { M1C6: 10, M1D1: 10, M1D2: 10, M1D3: 10, M1D4: 10, M2B8: 12, M2D1: 8, M2D2: 8, M2D3: 8, M2D4: 6, M2D5: 6, M3D4: 10, M3D5: 8 };
export const CURRICULUM = GR.map(([g, label, units]) => ({
  g, label,
  units: units.map((u, ui) => {
    const L_ = u.L || String.fromCharCode(65 + ui);
    const steps = u.steps.map((st, si) => {
      const id = `${g}${u.sem || ""}${L_}${si + 1}`;
      const info = { id, g, label, sem: u.sem, unit: u.name, no: si + 1, total: u.steps.length, title: st.t, n: st.n || 20, v: !!st.v, spec: st };
      if (WIDE[id]) { st.wn = WIDE[id]; info.n = WIDE[id]; }
      STEPS.set(id, info);
      return info;
    });
    return { name: u.name, sem: u.sem, steps };
  }),
}));
export const stepOf = (id) => STEPS.get(id);
const CIRC = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮";
export const circ = (n) => CIRC[n - 1] || `(${n})`;

// 문제지 번호: ID-씨앗(4글자)[-V]
export const makeCode = (id, vertical) => `${id}-${newSeed()}${vertical ? "-V" : ""}${!vertical && STEPS.get(id)?.spec.wn ? "-W" : !vertical && STEPS.get(id)?.spec.noH ? "-" + STEPS.get(id).spec.noH : "-N"}`; // v368: -W = 풀이 칸 넓힘(wn문제). 이미 나간 -N 번호는 그대로
export function parseCode(code) {
  const m = /^([EMH]\d{1,2}[A-H]\d{1,2})-([A-Z2-9]{4})(-V)?(-N|-W|-R)?$/.exec(String(code || "").trim().toUpperCase());
  if (!m || !STEPS.has(m[1])) return null;
  const nv = !!m[4] || m[1][0] === "H" || !!STEPS.get(m[1]).spec.newOnly;
  return { id: m[1], seed: m[2], vertical: !!m[3] && STEPS.get(m[1]).v, nv, wide: m[4] === "-W" && !m[3] && !!STEPS.get(m[1]).spec.wn, noh: m[4] === "-R" && !m[3] && !!STEPS.get(m[1]).spec.noH };
}
export function makeSheet(code) {
  const c = parseCode(code); if (!c) return null;
  const st = STEPS.get(c.id), sp = st.spec;
  R = mulberry(seedNum(c.id, c.seed)); NV = c.nv;
  const n = c.vertical ? sp.vn || sp.n || 20 : c.wide ? sp.wn : sp.n || 20;
  const nh = NV && sp.h && !c.vertical && !c.noh ? sp.nh ?? Math.max(2, Math.round(n / 4)) : 0; // 뒤쪽 약 25%는 중급(★)
  const out = [], seen = new Set();
  const fill = (mk, want, hard) => {
    HM = hard;
    for (let t = 0; out.length < want && t < 30000; t++) {
      const [k, p] = mk();
      if (k == null || seen.has(k) || (NV && sp.ok && !hard && !sp.ok(p))) continue;
      seen.add(k); out.push(hard ? { ...p, h: true } : p);
    }
  };
  fill(sp.mk, n - nh, false);
  if (nh) fill(sp.h === true ? sp.mk : sp.h, n, true);
  R = Math.random; NV = false; HM = false;
  return { code: `${c.id}-${c.seed}${c.vertical ? "-V" : ""}${c.wide ? "-W" : c.noh ? "-R" : c.nv && c.id[0] !== "H" && !sp.newOnly ? "-N" : ""}`, step: st, vertical: c.vertical, probs: out };
}

// ---------- 그리기 ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const kickOf = (st) => (st.g[0] === "E" ? `${st.g[1]}학년 ${st.sem}학기` : st.g[0] === "H" ? `고등 ${st.label}` : `중학교 ${st.g[1]}학년`) + ` · ${st.unit}`;
const vHtml = (v, big) => {
  if (v.t === "div") return `<div class="ws-ld"><span class="ws-dv">${v.dv}</span><span class="ws-dd">${v.dd}</span></div>`;
  return `<div class="ws-v${big ? " big" : ""}"><div>${v.a}</div><div class="ws-ln"><span>${v.op}</span>${v.b}</div><div class="ws-ans"></div></div>`;
};
// 고등: 출판 문제처럼 문자는 기울이고(log·sin 등은 똑바로), 글꼴은 바탕체 계열
const UPRIGHT = ["log", "sin", "cos", "tan", "lim"];
function mathify(h) {
  return String(h).split(/(<[^>]+>|&[a-z#0-9]+;)/).map((t, i) => (i % 2 ? t : t.replace(/[가-힣][가-힣 ,.?]*[가-힣]|[가-힣]|[a-z]+|[αβθ]/g, (w) => (/[가-힣]/.test(w) ? `<span class="ko">${w}</span>` : UPRIGHT.includes(w) ? w : [...w].map((c) => `<i class="v">${c}</i>`).join(""))))).join(""); // 한글은 조금 작게(.ko)
}
const isH = (st) => st.g[0] === "H";
const MATHF = true; // v368: 초·중·고 모두 같은 문제 글씨체(바탕체 계열 + 문자 기울임 + 한글 작게)
export function sheetHtml(sh, qr) {
  const st = sh.step, sp = st.spec, n = sh.probs.length;
  const cols = sh.vertical ? sp.vc || 4 : sp.cols || 2;
  const rows = Math.ceil(n / cols);
  const isDiv = sh.vertical && sh.probs[0]?.v?.t === "div";
  const inst = sp.inst || (isDiv ? (sh.probs.some((p) => String(p.a).includes("···")) ? "나눗셈을 하여 몫과 나머지를 구하세요." : "나눗셈을 하세요.") : "계산하세요.");
  const body = sh.probs.map((p, i) => sh.vertical
    ? `<div class="ws-qv${isDiv ? " div" : ""}"><b>${i + 1}</b>${vHtml(p.v, sp.big)}</div>`
    : `<div class="ws-q"><b${p.h ? ' class="wsh"' : ""}>${i + 1}</b><span>${MATHF || isH(st) ? mathify(p.q) : p.q}</span></div>`).join("");
  return `<section class="ws-page${MATHF || isH(st) ? " hs" : ""}${isH(st) ? " hh" : ""}">
  <header class="ws-top"><div><div class="ws-kick">바나나북코드 연산 · ${esc(kickOf(st))}</div><div class="ws-tt">${st.no}) ${esc(st.title)}</div><div class="ws-sub">${esc(st.unit)} · ${st.total}단계 중 ${st.no}단계${sh.vertical ? " · 세로셈" : ""} · 문제지 번호 ${sh.code}</div></div>
  ${qr ? `<div class="ws-qr">${qr}<div>정답 보기</div></div>` : ""}</header>
  <div class="ws-meta"><span>이름</span><span>날짜</span><span>맞은 개수 &nbsp;&nbsp;&nbsp;&nbsp;/ ${n}</span></div>
  <p class="ws-inst">${inst}${sh.probs.some((p) => p.h) ? `<span class="ws-mark"><i>★</i> 표시는 조금 어려운 문제예요</span>` : ""}</p>
  <div class="${sh.vertical ? "ws-gv" : "ws-g"}" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr)">${body}</div>
</section>`;
}
const plainLen = (h) => String(h).replace(/<[^>]+>/g, "").length;
export const answersBlock = (sh) => `<div class="ws-ak${MATHF || isH(sh.step) ? " hs" : ""}"><div class="ws-akh"><b>${sh.step.no}) ${esc(sh.step.title)}</b><span>${sh.code}</span></div>
  <ol class="ws-akl${sh.probs.some((p) => plainLen(p.a) > 22) ? " wide" : ""}">${sh.probs.map((p) => `<li${p.h ? ' class="wsh"' : ""}><span>${MATHF || isH(sh.step) ? mathify(p.a) : p.a}</span></li>`).join("")}</ol></div>`;
// 정답 묶음 하나의 높이(mm) 어림 — 분수·루트·Σ가 있는 줄은 높게, 행렬 줄은 더 높게
const ansH = (sh) => {
  const cols = sh.probs.some((p) => plainLen(p.a) > 22) ? 2 : 4; let h = 14;
  for (let i = 0; i < sh.probs.length; i += cols) { const row = sh.probs.slice(i, i + cols).map((p) => String(p.a)); h += row.some((a) => a.includes('class="mx"')) ? 15 : row.some((a) => /class="(f|rtx|rtn|sg)"/.test(a)) ? 11 : 7.6; }
  return h;
};
// 정답이 한 장을 넘으면 저절로 여러 장으로 나눔
export const answerPageHtml = (sheets) => {
  const pages = [[]]; let used = 0;
  for (const sh of sheets) { const h = ansH(sh); if (pages.at(-1).length && used + h > 232) { pages.push([]); used = 0; } pages.at(-1).push(sh); used += h; }
  return pages.map((ps, i) => `<section class="ws-page ws-apage"><header class="ws-top"><div><div class="ws-kick">바나나북코드 연산</div><div class="ws-tt">정답${pages.length > 1 ? ` <small>(${i + 1}/${pages.length})</small>` : ""}</div></div></header>${ps.map(answersBlock).join("")}</section>`).join("");
};

// QR (정답 보기 주소) — 처음 쓸 때만 불러옴
let qrMod = null;
export async function qrSvg(text) {
  try {
    qrMod ||= (await import("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm")).default;
    const q = qrMod(0, "M"); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#22252A"/></svg>`;
  } catch { return ""; }
}
