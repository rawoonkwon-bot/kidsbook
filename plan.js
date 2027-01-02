// v756: 계획 — 포트폴리오 「⋯」 안. PC: 왼쪽 작은 달력 · 오늘 · 할 것 목록, 오른쪽 월 · 주 · 일(시간대). 휴대폰(v757 · v759 · v760, 처음엔 주): 월(칸마다 이름 띠 + 고른 날) · 주(날마다 한 줄씩) · 일(시간표). 띠 색은 골라요, 다 한 것은 노란 형광펜. 포트폴리오 기록과는 이어지지 않아요 (v758, 대장님 1/1)
// 서버 kid_plan (우리 집만 읽고 씀) data = { t: [{ id, t: 제목, l: 색 번호 (v756 · 757에서 적은 것엔 c: 분류가 남아 있을 수 있어 색만 물려받아요), s · z: 시작 · 끝(분, 없으면 종일), m: 메모,
//   d: 날("" = 안 정함, "2027-01" = 그 달에 할 것, 반복이면 시작한 날), r: ""|"d" 매일|"w" 매주|"m" 매월|"y" 매년, e: 반복이 끝나는 날, x: { 날: 1 } 반복에서 뺀 날 }], k: { "id@날": 1 } } — k 는 눌러서 한 ✓
import { sbClient, myId } from "./sync.js";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const WD = "일월화수목금토", PC = matchMedia("(min-width: 900px)");
const D = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const p2 = (n) => String(n).padStart(2, "0"), ymd = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return ymd(d); };
const wd = (s) => D(s).getDay(), sun = (s) => add(s, -wd(s)), today = () => ymd(new Date());
const isM = (x) => x?.length === 7, addM = (ym, n) => { const [y, m] = ym.split("-").map(Number); return ymd(new Date(y, m - 1 + n, 1, 12)).slice(0, 7); };
const dd = (x) => `${+x.slice(5, 7)}월 ${+x.slice(8)}일`, hm = (n) => `${p2(Math.floor(n / 60))}:${p2(n % 60)}`, mh = (s) => { const [h, m] = String(s).split(":").map(Number); return h * 60 + m; };
const REP = { "": "없음", d: "매일", w: "매주", m: "매월", y: "매년" };
let ctx, dlg, sh, data = {}, S = { v: "w", at: "", mini: "", day: null, f: null, cal: "", top: null }, saveT = 0;

function css() {
  if (document.getElementById("plCss")) return;
  const st = document.createElement("style"); st.id = "plCss"; st.textContent = `
#planPage{background:#F4F5F7}#planPage .page-in{max-width:1680px;margin:0 auto;height:100dvh;box-sizing:border-box;padding:18px;display:grid;grid-template-columns:282px minmax(0,1fr);gap:16px}
.wpa{display:flex;flex-direction:column;gap:12px;min-height:0;overflow-y:auto;scrollbar-width:none;padding-bottom:4px}.wpa::-webkit-scrollbar{display:none}.wpc{background:#fff;border-radius:18px;padding:15px 16px;flex:none}
.wpa header{display:flex;align-items:center;gap:10px;flex:none}.wpa header h2{font-size:22px;margin:0;color:#1D1D1F;flex:1}.wpx{width:40px;height:40px;border:0;border-radius:13px;background:#fff;font-size:15px;color:#4B4F55;cursor:pointer}
.wpk{display:flex;gap:6px;flex-wrap:wrap;flex:none}.wpk button{border:0;background:#fff;border-radius:12px;min-height:36px;padding:0 14px;font:inherit;font-size:14px;font-weight:600;color:#5B6068;cursor:pointer}.wpk .on{background:#25386B;color:#fff}
.wpc h4{display:flex;align-items:center;justify-content:space-between;margin:0 0 8px;font-size:15px;color:#1D1D1F}.wpc h4 button,.wpmn button.n{border:0;background:#F4F5F7;border-radius:9px;width:28px;height:28px;font:inherit;font-size:16px;line-height:1;color:#4B4F55;cursor:pointer}.wpc h4 span{display:flex;gap:5px}.wpc h4 small{font-weight:500;font-size:13px;color:#8A9099}
.wpmn{display:grid;grid-template-columns:repeat(7,1fr);row-gap:2px;text-align:center;font-size:12px;color:#9BA1A9}.wpmn i{font-style:normal;padding:3px 0 5px}.wpmn button{position:relative;border:0;background:none;height:32px;font:inherit;font-size:13.5px;color:#1D1D1F;cursor:pointer;padding:0}.wpmn button b{display:grid;place-items:center;width:29px;height:29px;margin:0 auto;border-radius:50%;font-weight:500}.wpmn .o{color:#C5C9CF}.wpmn .su{color:#DB7F78}.wpmn .in{background:#EEF2F7}.wpmn .in.l{border-radius:16px 0 0 16px}.wpmn .in.r{border-radius:0 16px 16px 0}.wpmn .in.l.r{border-radius:16px}.wpmn .t b{background:#25386B;color:#fff;font-weight:600}.wpmn .has::after{content:"";position:absolute;left:50%;bottom:1px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:#F2B46B}
.wpt{display:flex;align-items:flex-start;gap:9px;padding:6px 0;font-size:14px;line-height:1.4;cursor:pointer}.wpt>div{flex:1;min-width:0;overflow-wrap:anywhere;word-break:keep-all}.wpt small{display:block;font-size:12px;color:#8A9099}.wpt[draggable=true]{cursor:grab}.wpt .q{width:10px;height:10px;border-radius:4px;background:var(--c);margin-top:5px;flex:none}.wpc p{margin:0;font-size:13.5px;color:#8A9099;line-height:1.5}.wpc.ov{box-shadow:inset 0 0 0 2px #8FC4F0}
.wpc.late{background:#FFF3C9}.wpc.late button{display:block;width:100%;border:0;background:#fff;border-radius:11px;min-height:38px;margin-top:10px;font:inherit;font-size:14px;font-weight:600;color:#4A4320;cursor:pointer}.wpc.late b{font-size:14.5px;color:#4A4320}
.wpl-ck{width:19px;height:19px;border-radius:50%;border:1.5px solid #CBD0D6;background:#fff;flex:none;display:grid;place-items:center;color:#1D1D1F;box-sizing:border-box;font-style:normal;cursor:pointer}.wpl-ck svg{width:72%;height:72%}
#planPage mark{color:inherit;background:linear-gradient(#FFE14D,#FFE14D) 0 70%/100% 62% no-repeat;-webkit-box-decoration-break:clone;box-decoration-break:clone;padding:0 3px;margin-left:-3px;border-radius:3px}
.wpm{background:#fff;border-radius:22px;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}.wph{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:14px;padding:16px 20px 14px;flex:none}.wph h3{font-size:21px;margin:0;color:#1D1D1F;white-space:nowrap}.wph>div:last-child{display:flex;justify-content:flex-end;gap:7px}.wph .b{border:0;background:#F4F5F7;border-radius:12px;height:40px;min-width:40px;padding:0 12px;font:inherit;font-size:14.5px;font-weight:600;color:#1D1D1F;cursor:pointer;white-space:nowrap}.wph .new{background:#25386B;color:#fff;font-weight:600;padding:0 18px;margin-left:6px}
.wpg{display:flex;background:#F4F5F7;border-radius:13px;padding:4px}.wpg button{border:0;background:none;border-radius:10px;min-height:34px;padding:0 20px;font:inherit;font-size:14px;font-weight:600;color:#8A9099;cursor:pointer}.wpg .on{background:#fff;color:#1D1D1F;box-shadow:0 1px 5px rgba(40,60,45,.13)}
.wpl-e{display:block;font-style:normal;background:var(--c);color:#1D1D1F;border-radius:9px;overflow:hidden;box-sizing:border-box;cursor:pointer}.wpl-e[draggable=true]{cursor:grab}.wpl-e:hover{filter:brightness(.975)}.ov{box-shadow:inset 0 0 0 2px #8FC4F0}
.wps{flex:1;min-height:0;overflow-y:auto;padding:0 16px 16px;scrollbar-width:thin;scrollbar-color:#DDE0E4 transparent}
.wpl-hd,.wpl-al,.wpl-bd{display:grid;grid-template-columns:46px repeat(var(--n),minmax(0,1fr));column-gap:6px}.wpl-hd{position:sticky;top:0;z-index:5;background:#fff;padding-bottom:8px}.wpl-hd button{border:0;background:#F7F8F9;border-radius:13px;font:inherit;font-size:13px;color:#7F858E;padding:8px 0 9px;cursor:pointer}.wpl-hd b{display:block;font-size:20px;line-height:1.2;color:#1D1D1F}.wpl-hd .su,.wpl-hd .su b{color:#DB7F78}.wpl-hd .t{background:#25386B;color:#CFD2D7}.wpl-hd .t b{color:#fff}
.wpl-al{padding-bottom:8px;border-bottom:1px solid #EEF0F2}.wpl-al>i{font-style:normal;font-size:12px;color:#9BA1A9;text-align:right;padding:6px 8px 0 0}.wpl-al>div{min-height:32px;display:flex;flex-direction:column;gap:4px;min-width:0;border-radius:10px;cursor:pointer}.wpl-al .wpl-e{font-size:13.5px;font-weight:500;line-height:1.35;padding:5px 8px;display:flex;gap:6px;word-break:keep-all;overflow-wrap:anywhere}.wpl-e span{min-width:0;flex:1}.wpl-e .wpl-ck{width:17px;height:17px;border-color:rgba(60,70,62,.28);margin-top:1px}
.wpl-bd{position:relative;padding-top:10px}.wpl-hs i{display:block;height:var(--hh);font-style:normal;font-size:12px;color:#9BA1A9;text-align:right;padding-right:8px;box-sizing:border-box}.wpl-hs i::before{content:attr(data-h);position:relative;top:-8px}.wpl-cl{position:relative;cursor:pointer;background:repeating-linear-gradient(#EEF0F2 0 1px,#0000 1px var(--hh))}.wpl-cl .wpl-e{position:absolute;font-size:13.5px;font-weight:500;line-height:1.35;padding:7px 8px;border:1.5px solid #fff;border-radius:12px;background-clip:padding-box;display:flex;gap:6px;align-items:flex-start;word-break:keep-all;overflow-wrap:anywhere}.wpl-cl .wpl-e small{display:block;font-size:12px;font-weight:400;color:#6B7078;line-height:1.3;white-space:nowrap}.wpl-cl .wpl-e.nr [data-ck]{display:none}.wpl-cl .wpl-e.nr{padding:6px 5px}.wpl-cl .wpl-e.sh{padding:3px 8px}.wpl-cl .wpl-e.sh small{display:none}.wpl-nw{position:absolute;left:0;right:0;border-top:2px solid #EE8B7E;pointer-events:none;z-index:2}.wpl-nw::before{content:"";position:absolute;left:-4px;top:-5px;width:8px;height:8px;border-radius:50%;background:#EE8B7E}
.one .wpl-cl .wpl-e{font-size:16px;padding:10px 14px;gap:11px}.one .wpl-cl .wpl-e.sh{padding:4px 14px}.one .wpl-cl .wpl-e.sh small{display:inline;margin-left:8px}.wpl-cl .wpl-e.sh{align-items:center;padding-top:0!important;padding-bottom:0!important}.wpl-cl .wpl-e.sh .wpl-ck{width:17px!important;height:17px!important;margin:0}.one .wpl-e .wpl-ck{width:21px;height:21px}.one .wpl-al .wpl-e{font-size:15.5px;padding:9px 14px;gap:11px}
.wpl-g{flex:1;min-height:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:auto;gap:6px;padding:0 16px 16px;overflow-y:auto}.wpl-g>span{text-align:center;font-size:13px;color:#8A9099;padding:2px 0}.wpl-g>span.su{color:#DB7F78}.wpl-m{background:#F8F9FA;border-radius:14px;min-height:var(--h);padding:7px 7px 6px;display:flex;flex-direction:column;gap:3px;min-width:0;cursor:pointer;box-sizing:border-box}.wpl-m>b{font-size:14.5px;font-weight:500;color:#1D1D1F;padding-left:3px;line-height:22px}.wpl-m.su>b{color:#DB7F78}.wpl-m.o{background:#FCFCFD}.wpl-m.o>*{opacity:.42}.wpl-m.t>b{background:#25386B;color:#fff;width:25px;height:25px;line-height:25px;margin:-2px 0 -1px;border-radius:50%;text-align:center;padding:0;font-size:13.5px}.wpl-m .wpl-e{font-size:12.5px;font-weight:500;line-height:21px;height:21px;padding:0 7px;border-radius:7px;white-space:nowrap;text-overflow:ellipsis;flex:none}.wpl-m small{font-size:12px;color:#8A9099;padding-left:4px;line-height:15px}
@media(max-width:899px){#planPage .page-in{display:block;height:auto;min-height:100dvh;padding:calc(14px + env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom))}.wpm{display:none}.wpa{overflow:visible;max-width:560px;margin:0 auto;gap:13px}.wpx{width:42px;height:42px}.wpx.new{background:#25386B;color:#fff;font-size:22px}.wpc{border-radius:20px;padding:16px}.wpmn{font-size:13px}.wpmn button{height:40px;font-size:15.5px}.wpmn button b{width:35px;height:35px}.wpmn .in:not(.t) b{background:#E9ECF1;font-weight:600}.wpmn .in{background:none}.wpc h4 button{width:36px;height:36px}.wpt{padding:10px 0;font-size:15.5px;gap:12px}.wpt .wpl-ck,.wpday .wpl-ck{width:23px;height:23px}.wpday{padding:4px 2px}.wpday h4{display:flex;align-items:baseline;justify-content:space-between;margin:0 2px 11px;font-size:19px;color:#1D1D1F}.wpday h4 small{font-size:13.5px;font-weight:500;color:#8A9099}.wpr{display:flex;gap:10px;margin-bottom:9px}.wpr time{width:42px;flex:none;font-size:13px;color:#7F858E;padding-top:15px}.wpr .wpl-e{flex:1;min-width:0;display:flex;gap:10px;align-items:center;border-radius:16px;padding:13px 14px;font-size:16px;font-weight:500;line-height:1.4;word-break:keep-all;overflow-wrap:anywhere}.wpr small{display:block;font-size:12.5px;font-weight:400;color:#6B7078}.wpr [data-ck]{padding:6px 0 6px 8px;margin:-6px 0}.wpadd{width:100%;border:0;border-radius:16px;background:#fff;color:#8A9099;min-height:58px;font:inherit;font-size:15px;cursor:pointer}.wpmo{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));background:#fff;margin:0 -16px;border-bottom:1px solid #E9EBEE}.wpmo>i{font-style:normal;text-align:center;font-size:11px;color:#8A9099;padding:5px 0 4px}.wpmo>i.su,.wpmo .su b{color:#E2675F}.wpmo button{border:0;border-top:1px solid #E9EBEE;border-left:1px solid #F0F1F4;background:none;font:inherit;color:#1D1D1F;min-height:max(78px,calc((100dvh - 236px - env(safe-area-inset-top) - env(safe-area-inset-bottom))/var(--r)));padding:2px 1px 3px;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:2px;min-width:0;cursor:pointer;border-radius:0}.wpmo button:nth-child(7n+1){border-left:0}#planPage .wpmo b{font-size:12.5px;font-weight:400;line-height:18px;height:18px;min-width:18px;align-self:flex-start;margin:0 0 1px 2px;border-radius:9px;text-align:center}.wpmo .o b{color:#C5C9CF}.wpmo .o em{opacity:.5}.wpmo .on{background:#F4F6FA}.wpmo .t b{background:#25386B;color:#fff;font-size:11px}.wpmo em{font-style:normal;background:var(--c);border-radius:2.5px;font-size:11px;font-weight:400;letter-spacing:-.4px;line-height:15px;height:15px;padding:0 1px 0 3px;text-align:left;white-space:nowrap;overflow:hidden;flex:none;color:#1D1D1F}.wpmo em.ok{background:linear-gradient(#FFE14D,#FFE14D) 0 62%/100% 58% no-repeat var(--c)}.wpmo small{font-size:10px;color:#8A9099;line-height:12px;padding-left:3px;text-align:left}#planPage .page-in{padding-top:calc(8px + env(safe-area-inset-top))}.wpa{gap:9px!important}.wpa header .wpk{flex:1;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.wpa header .wpx{width:36px;height:36px;border-radius:11px;flex:none}.wpa .wpk button{min-height:34px;padding:0 12px;font-size:13.5px;border-radius:11px;white-space:nowrap;flex:none}.wpa .wpg{padding:3px;border-radius:11px}.wpa .wpg button{min-height:30px;font-size:13.5px;border-radius:8px}#planPage .wpnv h3{font-size:16.5px}#planPage .wpnv button{height:32px;min-width:32px;border-radius:9px;font-size:13px}#planPage .wpwk .wpl-e{font-size:14px;padding:6px 9px;border-radius:8px}#planPage .wpwk time{font-size:12px}#planPage .wpwk .wpl-ck{width:19px;height:19px}#planPage .wpst b,#planPage .wpwk b{font-size:16px}#planPage .wpst button,#planPage .wpwk>div>button{font-size:11.5px;border-radius:10px}#planPage .wpday h4{font-size:16.5px}#planPage .wpr{margin-bottom:6px}#planPage .wpr .wpl-e{font-size:14.5px;padding:9px 12px;border-radius:10px}#planPage .wpr time{padding-top:11px;font-size:12px}.pd .one .wpl-cl .wpl-e,.pd .one .wpl-al .wpl-e{font-size:14.5px;padding:7px 11px;border-radius:9px}.pd .one .wpl-cl .wpl-e.sh{padding:4px 11px}#planPage{background:#fff}#planPage .wpx:not(.new),.wpk button:not(.on),#planPage .wpnv button,#planPage .wpst button:not(.on):not(.t),#planPage .wpadd,.wpa .wpc:not(.late){background:#F5F6F8}.wpa .wpc h4 button{background:#fff}.wpa .wpg{background:#F0F1F4!important;box-shadow:0 0 0 8px #fff!important}.wpwk{padding:0 2px!important;border-radius:0!important}#planPage .wpst .t:not(.on){background:#FFF3C4}.pd .wpm{display:flex;max-width:560px;margin:13px auto 0;border-radius:20px;overflow:visible}.pd .wps{overflow:visible;padding:14px 12px 14px 4px}.pd .wpa{padding:0}.wpa .wpg{background:#F0F1F4;flex:none;position:sticky;top:calc(8px + env(safe-area-inset-top));z-index:6;box-shadow:0 0 0 8px #F4F5F7}.wpday{scroll-margin:70px 0 24px}.wpa .wpg button{flex:1;min-height:38px;font-size:15px;color:#7F858E}.wpa .wpg .on{color:#1D1D1F}.wpnv{display:flex;align-items:center;gap:6px}.wpnv h3{flex:1;font-size:18.5px;margin:0 0 0 2px;color:#1D1D1F;white-space:nowrap}.wpnv button{border:0;background:#fff;border-radius:11px;min-width:38px;height:38px;padding:0 10px;font:inherit;font-size:14px;font-weight:600;color:#1D1D1F;cursor:pointer}.wpst{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.wpst button,.wpwk>div>button{border:0;background:#fff;border-radius:13px;font:inherit;font-size:12.5px;color:#7F858E;padding:7px 0 8px;cursor:pointer}.wpst b,.wpwk b{display:block;font-size:18px;line-height:1.25;color:#1D1D1F}.wpst .su,.wpst .su b,.wpwk .su>button,.wpwk .su>button b{color:#DB7F78}.wpst .t{background:#E9ECF1}.wpst .on{background:#25386B;color:#CFD2D7}.wpst .on b{color:#fff}.wpwk{background:#fff;border-radius:20px;padding:4px 12px}.wpwk>div{display:flex;gap:10px;padding:9px 0;align-items:flex-start}.wpwk>div+div{border-top:1px solid #EEF0F2}.wpwk>div>button{width:44px;flex:none;padding:4px 0 5px}.wpwk>.t>button{background:#25386B;color:#CFD2D7}.wpwk>.t>button b{color:#fff}.wpwk>div>div{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}.wpwk .wpl-e{display:flex;gap:8px;align-items:center;border-radius:11px;padding:8px 10px;font-size:15px;font-weight:500;line-height:1.35;word-break:keep-all;overflow-wrap:anywhere}.wpwk time{font-size:12.5px;font-weight:400;color:#6B7078;flex:none}.wpwk .wpl-ck{width:21px;height:21px;margin:0}.wpwk [data-ck]{padding:7px 0 7px 7px;margin:-7px 0}.wpwk .wpp{border:0;background:none;color:#B5BAC2;font:inherit;font-size:17px;line-height:1;height:26px;text-align:left;padding:0 4px;cursor:pointer}dialog.wpl-sh{width:100vw!important;max-width:100vw;max-height:92dvh!important;margin:auto auto 0!important;border-radius:22px 22px 0 0!important}}
.wpc.wpgo h4{align-items:flex-start;gap:6px;margin-bottom:6px}.wpc.wpgo h4 .gt{display:block;flex:1;width:auto;height:auto;min-width:0;overflow-wrap:anywhere;background:none;padding:0;text-align:left;font-size:inherit;font-weight:600;line-height:1.35;color:#1D1D1F}.wpgo .gt i{font-style:normal;font-size:13px;color:#A9AEB6}.wpgo h4 small{display:block;margin-top:2px}.wpc.wpgo .ge{width:auto;background:none;padding:0 6px;font-size:13px;color:#8A9099}.wpgo .wpt{align-items:center}.wpgo .wpt .wpl-ck{margin:0}.wpt.gw{cursor:default;flex-wrap:wrap}.wpt.gw>div{flex:1 1 120px}.wpt.gw>span{display:flex}.wpt.gw button{border:0;background:none;padding:6px 4px;cursor:pointer}
.wpgo p{word-break:keep-all}.wpgs{display:block;width:100%;border:0;border-radius:12px;min-height:42px;margin-top:11px;background:#25386B;color:#fff;font:inherit;font-size:14.5px;font-weight:500;cursor:pointer}.wpgm{display:block;border:0;background:none;padding:12px 0 2px;font:inherit;font-size:13.5px;color:#8A9099;cursor:pointer}.wpgo2 h5{display:flex;align-items:center;gap:7px;margin:10px 0 2px;font-size:14px;font-weight:600}.wpgo2 h5 small{flex:1;font-weight:400;color:#8A9099}.wpgo2 .ge{border:0;height:32px;font-family:inherit;cursor:pointer}
.wpgl input:placeholder-shown~*{display:none}.wpl-f.wpgl select{font-size:14px;height:36px;padding:0 9px;color:#5B6068;flex:none;text-align:center;text-align-last:center}
.wpk1{display:grid;grid-template-columns:1fr auto;align-items:end;gap:7px 10px;width:100%;border:0;background:none;padding:10px 0 4px;font:inherit;font-size:14px;color:#1D1D1F;text-align:left;cursor:pointer}.wpk1 small{display:block;font-size:12px;color:#8A9099}.wpk1 b{font-size:17px}.wpk1 b i{font-style:normal;font-size:13px;font-weight:400;color:#8A9099}.wpk1 em{grid-column:1/-1;height:6px;border-radius:3px;background:#EEF0F2;overflow:hidden}.wpk1 u{display:block;height:100%;border-radius:3px;background:#F2B46B}
.wpgp{display:flex;gap:6px;margin-bottom:12px}.wpgp button{border:0;background:#fff;border-radius:12px;min-height:38px;padding:0 15px;font:inherit;font-size:14.5px;font-weight:500;color:#5B6068;cursor:pointer}.wpgp .on{background:#25386B;color:#fff}.wpgl button{border:0;background:none;width:30px;flex:none;height:40px;color:#A9AEB6;font-size:13px;cursor:pointer}.wpl-f .rw input[type=date]{width:118px;font-size:14.5px;padding:0 8px}
@media(max-width:899px){.wpk1{font-size:15.5px}.wpgo .wpt{padding:8px 0}}
.wpl-al>i{font-size:11.5px!important;line-height:1.3;padding-top:4px!important}.wpl-al.bare{border-bottom:0}.wpl-al.bare .wpl-e{align-items:center;padding-top:11px;padding-bottom:11px}.wpgr{display:block;margin:4px auto 8px;border:0;background:#F4F5F7;border-radius:12px;min-height:38px;padding:0 16px;font:inherit;font-size:14px;color:#5B6068;cursor:pointer}
.wpcp{display:flex;justify-content:flex-end;padding:0 0 10px}.wpcp button{border:0;background:#F4F5F7;border-radius:12px;min-height:38px;padding:0 14px;font:inherit;font-size:14px;font-weight:500;color:#1D1D1F;cursor:pointer}.wpl-mc section button:disabled:not(.me){opacity:.3;cursor:default}
.wpl-n{word-break:keep-all;font-size:14px;color:var(--muted);line-height:1.55;padding:6px 2px;margin:0}
dialog.wpl-sh{border:0;padding:0;width:min(480px,94vw);max-height:90dvh;margin:auto;border-radius:22px;background:#F4F5F7;box-shadow:0 24px 70px rgba(30,40,30,.25);color:var(--ink)}dialog.wpl-sh::backdrop{background:rgba(40,48,42,.28)}
.wpl-in{padding:0 16px calc(22px + env(safe-area-inset-bottom))}.wpl-sh header{position:sticky;top:0;z-index:3;background:#F4F5F7;display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 -16px;padding:14px 16px 10px}.wpl-sh h3{font-size:17.5px;margin:0;flex:1;text-align:center}.wpl-sh header button{border:0;background:#fff;width:42px;height:42px;border-radius:50%;font-size:16px;cursor:pointer;color:#444;flex:none;display:grid;place-items:center}.wpl-sh header .ok{background:var(--forest);color:#fff}.wpl-sh header svg{width:22px;height:22px}
.wpl-f{background:#fff;border-radius:16px;padding:2px 14px;margin-bottom:12px}.wpl-f>label,.wpl-f>.rw{display:flex;align-items:center;gap:8px;min-height:50px;font-size:15.5px;border:0;background:none;width:100%;padding:0;color:var(--ink);font-family:inherit;text-align:left}.wpl-f>*+*{border-top:1px solid #EEF0F2!important}.wpl-f .k{flex:1;white-space:nowrap}.wpl-f .v{color:var(--muted)}
.wpl-f input[type=text]{flex:1;min-width:0;border:0;background:none;font:inherit;font-size:16.5px;height:50px;color:var(--ink);padding:0;outline:0}.wpl-f input::placeholder{color:#A9AEB6}.wpl-f select,.wpl-f input[type=date],.wpl-f input[type=time]{border:0;background:#F4F5F7;border-radius:11px;height:38px;padding:0 10px;font:inherit;font-size:16px;color:var(--ink);min-width:0;-webkit-appearance:none;appearance:none}.wpl-f select{text-align:right;text-align-last:right}
.wpl-f .sw{appearance:none;-webkit-appearance:none;width:48px;height:29px;border-radius:15px;background:#D5D8DD;position:relative;cursor:pointer;margin:0;transition:background .15s}.wpl-f .sw::after{content:"";position:absolute;left:3px;top:3px;width:23px;height:23px;border-radius:50%;background:#fff;transition:left .15s}.wpl-f .sw:checked{background:var(--forest)}.wpl-f .sw:checked::after{left:22px}
.wpl-cs{display:flex;flex-wrap:wrap;gap:6px;padding:11px 0}.wpl-cs button{display:inline-flex;align-items:center;gap:6px;border:1.5px solid #E6E8EB;background:#fff;color:var(--ink);border-radius:17px;min-height:34px;padding:0 11px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}.wpl-cs button.on{border-color:var(--forest);background:#EAF2E4}.wpl-cs u{width:10px;height:10px;border-radius:50%;flex:none;background:var(--c)}.wpl-cs{justify-content:space-between;max-width:360px;flex-wrap:nowrap;gap:0}.wpl-cs .cl{width:34px;padding:0;justify-content:center;border-color:#fff}.wpl-cs .cl u{width:24px;height:24px}.wpl-cs .cl.on{border-color:#25386B;background:#fff}.wpl-cs p{width:100%;margin:0 0 1px;font-size:12.5px;color:var(--muted)}
.wpl-mc{padding:8px 0 12px}.wpl-mc>div{display:flex;align-items:center;justify-content:center;gap:12px;font-weight:600}.wpl-mc>div button{border:0;background:none;width:40px;height:38px;font-size:20px;cursor:pointer;color:var(--ink)}.wpl-mc section{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center;font-size:12.5px;color:var(--muted)}.wpl-mc section button{border:0;background:none;border-radius:10px;height:38px;font:inherit;font-size:15px;color:var(--ink);cursor:pointer}.wpl-mc section .on{background:#25386B;color:#fff;font-weight:600}.wpl-mc section .me{background:#E4E7EC;font-weight:600}
.wpl-big{display:block;width:100%;border:0;border-radius:14px;min-height:48px;background:#F8E57C;color:#4A4320;font:inherit;font-size:15.5px;font-weight:600;cursor:pointer;margin-bottom:12px}.wpl-del{border:0;background:none;color:#B4472E;font:inherit;font-size:14.5px;font-weight:600;padding:10px 14px 4px 2px;cursor:pointer}
#planPage h2,#planPage h3,#planPage h4,.wpl-sh h3{font-weight:600;letter-spacing:-.2px}#planPage b{font-weight:500}.wpmn .t b,.wpmo .t b,.wpc.late b{font-weight:600!important}.wpk button,.wpg button,.wpnv button,.wph .b{font-weight:500!important}.wpl-sh header .ok,.wpl-f .sw:checked{background:#25386B}`;
  document.head.append(st);
}

// ---------- 저장 (우리 집만) ----------
const LK = (k) => `kbc:plan:${myId()}:${k}`;
const fix = (x) => ({ t: Array.isArray(x?.t) ? x.t : [], k: x?.k && typeof x.k === "object" ? x.k : {} });
async function load(kid) {
  try { data[kid] = fix(JSON.parse(localStorage.getItem(LK(kid)) || "null")); } catch { data[kid] = fix(null); }
  const { data: r, error } = await (await sbClient()).from("kid_plan").select("data").eq("user_id", myId()).eq("kid", kid).maybeSingle();
  if (error) throw error;
  data[kid] = fix(r?.data); try { localStorage.setItem(LK(kid), JSON.stringify(data[kid])); } catch {}
}
let pend = null;
async function flush() {
  clearTimeout(saveT); const p = pend; pend = null; if (!p) return;
  const { error } = await (await sbClient()).from("kid_plan").upsert({ user_id: myId(), kid: p.kid, data: p.x, updated_at: new Date().toISOString() }, { onConflict: "user_id,kid" });
  if (error) ctx.toast("계획을 저장하지 못했어요. 인터넷 연결을 확인해 주세요", 3200);
}
function save() {
  const kid = ctx.kid()?.id, x = data[kid]; if (!kid || !x) return;
  const old = add(today(), -182); // 반년 지난 것은 지워요
  x.t = x.t.filter((i) => (i.r ? !i.e || i.e >= old : !i.d || i.d >= (isM(i.d) ? old.slice(0, 7) : old))); for (const k of Object.keys(x.k)) if (k.split("@")[1] < (isM(k.split("@")[1]) ? old.slice(0, 7) : old)) delete x.k[k];
  for (const i of x.t) if (i.x) for (const k of Object.keys(i.x)) if (k < old) delete i.x[k];
  try { localStorage.setItem(LK(kid), JSON.stringify(x)); } catch {}
  if (pend && pend.kid !== kid) flush();
  pend = { kid, x }; clearTimeout(saveT); saveT = setTimeout(flush, 500);
}

// ---------- 셈 ----------
const P = () => data[ctx.kid()?.id] || fix(null), nid = () => Math.random().toString(36).slice(2, 8);
const on = (i, day) => (!i.r || isM(day) ? !(i.r && isM(day)) && i.d === day : i.d <= day && !(i.e && day > i.e) && !i.x?.[day] && (i.r === "d" || (i.r === "w" ? wd(i.d) === wd(day) : i.r === "m" ? i.d.slice(8) === day.slice(8) : i.d.slice(5) === day.slice(5))));
const timed = (i) => Number.isFinite(i.s);
const dayList = (day) => P().t.filter((i) => (day ? on(i, day) : !i.r && !i.d)).sort((a, b) => (timed(a) ? a.s : -1) - (timed(b) ? b.s : -1)).map((i) => ({ i, ok: !!P().k[`${i.id}@${day}`] })); // 종일 → 시간 차례
const late = () => { const T = today(), L = []; for (let n = 7; n > 0; n--) { const day = add(T, -n); for (const y of dayList(day)) if (!y.ok && y.i.r !== "d") L.push({ i: y.i, day }); } return L; }; // 지난 일주일에 못 한 것 (매일 하는 것은 빼고)
function moveTo(i, from, to) { // 반복하는 것은 그날만 빼고 따로 하나 만들어요
  if (!i.r) { delete P().k[`${i.id}@${from}`]; i.d = to; return i; }
  (i.x ||= {})[from] = 1; const n = { ...i, id: nid(), d: to, r: "" }; delete n.x; delete n.e; P().t.push(n); return n;
}
// 색: 대장님이 고른 부드러운 파스텔 (1/1 16:34 · 16:39 사진). 노란 형광펜은 다 한 것에만 써요
const LC = ["#C4F3D4", "#C3ECF9", "#FBE3C6", "#F9D5F5", "#D3CCFC", "#EBEDF1", "#FFCBC2", "#BCCFFB"], LO = [6, 2, 0, 1, 7, 4, 3, 5], OLD = { ko: 0, en: 1, listen: 2, focus: 1, math: 4, memo: 4 };
const VC = ["#AFF0C6", "#AEE8F8", "#FFDDAE", "#F8C6F3", "#C8C1FF", "#E3E6EB", "#FFBBB0", "#AAC3FF"]; // 휴대폰 월의 작은 띠: 작아서 조금 맑은 색
const lc = (i) => (LC[i.l] ? i.l : i.c ? OLD[i.c] ?? 3 : 0), clr = (i) => LC[lc(i)];
const TICK = `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 6.3l2.3 2.3 4.5-5"/></svg>`, ring = (ok) => `<i class="wpl-ck">${ok ? TICK : ""}</i>`;
const at = (y, day) => `data-i="${esc(y.i.id)}" data-day="${day}"${y.ok ? "" : ' draggable="true"'}`, hl = (y) => (y.ok ? `<mark>${esc(y.i.t)}</mark>` : esc(y.i.t)), ck = (y) => `<span data-ck role="button" aria-label="${y.ok ? "했어요" : "하기"}" style="flex:none">${ring(y.ok)}</span>`;
const todo = (y, day, info) => `<div class="wpt" ${at(y, day)}>${ck(y)}<div>${hl(y)}${info ? `<small>${esc(info)}</small>` : ""}</div>${day && !isM(day) ? `<i class="q" style="--c:${clr(y.i)}"></i>` : ""}</div>`;

// ---------- 목표 (겨울방학 · 1월 · 이번 주처럼 기간을 정해서) ----------
// data.t 안에 같이 둬요: 묶음 { id, t: 이름, d: "g", a: 시작, b: 끝 } · 하나하나 { id, t, d: "g", g: 묶음 id } · ✓ 는 k["id@g"] — 옛 앱은 d 가 "g"인 것을 화면에 안 보일 뿐 지우지 않아요
const md = (x) => `${+x.slice(5, 7)}/${+x.slice(8)}`, goals = () => P().t.filter((i) => i.d === "g" && !i.g).sort((a, b) => (a.b < b.b ? -1 : a.b > b.b ? 1 : 0)), goalL = (g) => P().t.filter((i) => i.d === "g" && i.g === g.id);
const k1Row = () => { const c = ctx.k1?.(); return c ? `<button type="button" class="wpk1" data-a="k1"><span>${esc(c.t)}<small>${esc(c.s)}</small></span><b>${c.n}<i> / ${c.N}권</i></b><em aria-hidden="true"><u style="width:${Math.min(100, (c.n / c.N) * 100)}%"></u></em></button>` : ""; };
const gw = (i, day) => `${i.id}@g:${sun(day)}`, gDone = (g, i) => { // 일주일에 N번: 일요일부터 한 주마다 세요 → [해낸 주, 지난 주까지 모두]
  const T = today(), z = g.b < T ? g.b : T; let n = 0, ok = 0; for (let d = sun(g.a); d <= z; d = add(d, 7)) { n++; if ((P().k[gw(i, d)] || 0) >= i.w) ok++; } return [ok, n]; };
function goalRow(g, i, past) {
  const k = P().k, c = i.w ? k[gw(i, today())] || 0 : 0, y = i.w ? !past && c >= i.w : !!k[`${i.id}@g`], t = y ? `<mark>${esc(i.t)}</mark>` : esc(i.t), W = i.w && gDone(g, i);
  if (!i.w) return `<div class="wpt"${past ? "" : ` data-gck="${i.id}" role="button" aria-pressed="${y}"`}>${ring(y)}<div>${t}</div></div>`;
  return `<div class="wpt gw"><div>${t}<small>일주일에 ${i.w}번${past ? ` · ${W[1]}주 가운데 ${W[0]}주 해냈어요` : W[0] ? ` · ${W[0]}주 해냈어요` : ""}</small></div>${past ? "" : `<span>${Array.from({ length: i.w }, (_, n) => `<button type="button" data-gw="${i.id}" data-n="${n}" aria-pressed="${n < c}" aria-label="${n + 1}번째">${ring(n < c)}</button>`).join("")}</span>`}</div>`;
}
const gf = () => { try { return JSON.parse(localStorage.getItem("kbc:goalFold") || "{}"); } catch { return {}; } };
function goalCard() {
  const T = today(), G = goals(), now = G.filter((g) => g.b >= T), old = G.filter((g) => g.b < T).reverse(), k = k1Row(), F = gf();
  const past = old.length ? `<button type="button" class="wpgm" data-a="past">${S.past ? "지난 목표 접기" : `지난 목표 ${old.length}개 보기 ›`}</button>${S.past ? old.map((g) => `<div class="wpgo2"><h5>${esc(g.t)}<small>${md(g.a)}~${md(g.b)}</small><button type="button" class="ge" data-goal="${g.id}">고치기</button></h5>${goalL(g).map((i) => goalRow(g, i, true)).join("")}</div>`).join("") : ""}` : "";
  if (!now.length) return `<section class="wpc wpgo"><h4>목표</h4><p>방학이나 이번 달 동안 해낼 것을 적어 두고, 할 때마다 동그라미를 눌러요.</p><button type="button" class="wpgs" data-goal="">목표 정하기</button>${k}${past}</section>`;
  return now.map((g, n) => { const l = goalL(g), left = Math.round((D(g.b) - D(T)) / 864e5), f = !!F[g.id];
    return `<section class="wpc wpgo"><h4><button type="button" class="gt" data-gfold="${g.id}" aria-expanded="${!f}">${esc(g.t)} <i aria-hidden="true">${f ? "⌄" : "⌃"}</i><small>${md(g.a)}~${md(g.b)} · ${g.a > T ? "곧 시작해요" : left ? `${left}일 남음` : "오늘까지"}</small></button><button type="button" class="ge" data-goal="${g.id}" aria-label="${esc(g.t)} 고치기">고치기</button>${n ? "" : `<button type="button" data-goal="" aria-label="목표 더하기">＋</button>`}</h4>${f ? "" : l.map((i) => goalRow(g, i)).join("") + (n ? "" : k)}${n === now.length - 1 ? past : ""}</section>`; }).join("");
}
const mEnd = (ym) => add(`${addM(ym, 1)}-01`, -1);
function pre() { const T = today(), y = +T.slice(0, 4), m = +T.slice(5, 7), v = m >= 11 || m <= 2 ? ["겨울방학", T, mEnd(`${m >= 11 ? y + 1 : y}-02`)] : m >= 6 && m <= 8 ? ["여름방학", T, mEnd(`${y}-08`)] : null; return [v, [`${m}월`, T, mEnd(T.slice(0, 7))], ["이번 주", T, add(sun(T), 7 > wd(T) ? 6 : 0)]].filter(Boolean); }
function goalForm(id) {
  const g = id && goals().find((x) => x.id === id), p = pre()[0];
  S.g = g ? { id, t: g.t, a: g.a, b: g.b, l: goalL(g).map((i) => ({ id: i.id, t: i.t, w: i.w || 0 })) } : { id: "", t: `${p[0]} 목표`, a: p[1], b: p[2], l: [] };
  S.g.l.push({ id: "", t: "" }); paintGoal();
}
const goalIn = (i, n) => `<div class="rw"><input type="text" data-gi="${n}" maxlength="60" value="${esc(i.t)}" placeholder="${n ? "하나 더 적기" : "수학 문제집 한 권 끝내기"}" aria-label="목표 ${n + 1}" autocomplete="off" enterkeyhint="next"><select data-gn="${n}" aria-label="몇 번 할까요">${Array.from({ length: 8 }, (_, q) => `<option value="${q}"${q === (i.w || 0) ? " selected" : ""}>${q ? `일주일에 ${q}번` : "한 번 끝내기"}</option>`).join("")}</select><button type="button" data-gx="${n}" aria-label="빼기">✕</button></div>`;
function paintGoal() {
  const g = S.g;
  show(`<header><button type="button" data-g="x" aria-label="닫기">✕</button><h3>${g.id ? "목표 고치기" : "새 목표"}</h3><button type="button" class="ok" data-g="save" aria-label="저장">${TICK}</button></header>
${g.id ? "" : `<div class="wpgp">${pre().map((x, n) => `<button type="button" data-gp="${n}" class="${g.a === x[1] && g.b === x[2] && g.t === `${x[0]} 목표` ? "on" : ""}">${x[0]}</button>`).join("")}</div>`}
<div class="wpl-f"><label><input type="text" data-gf="t" maxlength="20" value="${esc(g.t)}" placeholder="이름 (겨울방학 목표)" aria-label="이름" autocomplete="off"></label><div class="rw"><span class="k">기간</span><input type="date" data-gf="a" value="${g.a}" aria-label="시작"> ~ <input type="date" data-gf="b" value="${g.b}" min="${g.a}" aria-label="끝"></div></div>
<div class="wpl-f wpgl">${g.l.map(goalIn).join("")}</div>
${g.id ? `<button type="button" class="wpl-del" data-g="del">이 목표 지우기</button>` : ""}`);
}
function saveGoal() {
  const g = S.g, p = P(), L = g.l.map((i) => ({ ...i, t: i.t.trim() })).filter((i) => i.t), t = g.t.trim();
  if (!t) { ctx.toast("이름을 적어 주세요"); return; } if (!L.length) { ctx.toast("목표를 하나 적어 주세요"); return; } if (g.b < g.a) { ctx.toast("끝나는 날이 시작보다 늦어야 해요"); return; }
  const id = g.id || nid(); p.t = p.t.filter((i) => !(i.d === "g" && (i.id === id || i.g === id)));
  p.t.push({ id, t, d: "g", a: g.a, b: g.b }, ...L.map((i) => ({ id: i.id || nid(), t: i.t, d: "g", g: id, ...(i.w ? { w: i.w } : {}) }))); save(); leave();
}
function onGoal(b) { // 목표 창 안의 단추
  const d = b.dataset, g = S.g;
  if (d.g === "x") leave(); else if (d.g === "save") saveGoal();
  else if (d.g === "del") { if (confirm("이 목표를 지울까요?")) { P().t = P().t.filter((i) => !(i.d === "g" && (i.id === g.id || i.g === g.id))); save(); leave(); } }
  else if (d.gp) { const x = pre()[+d.gp]; g.t = `${x[0]} 목표`; g.a = x[1]; g.b = x[2]; paintGoal(); } else if (d.gx) { g.l.splice(+d.gx, 1); paintGoal(); }
}

// ---------- 월 · 주 · 일 ----------
function dayCard() { // 휴대폰: 고른 날의 할 것 — 왼쪽 시간, 오른쪽 파스텔 카드
  const A = S.at, l = dayList(A), n = l.filter((x) => !x.ok).length;
  return `<section class="wpday"><h4>${A === today() ? "오늘" : `${dd(A)} ${WD[wd(A)]}요일`}<small>${l.length ? (n ? `${n}개 남았어요` : "다 했어요") : ""}</small></h4>${l.length ? l.map((y) => `<div class="wpr"><time>${timed(y.i) ? hm(y.i.s) : ""}</time><div class="wpl-e" ${at(y, A)} style="--c:${clr(y.i)}"><span>${hl(y)}${timed(y.i) || y.i.m ? `<small>${[timed(y.i) && `${hm(y.i.s)} ~ ${hm(y.i.z)}`, esc(y.i.m || "")].filter(Boolean).join(" · ")}</small>` : ""}</span>${ck(y)}</div></div>`).join("") : `<button type="button" class="wpadd" data-add="${A}">＋ 이 날 할 것 적기</button>`}</section>`;
}
const SEG = () => `<div class="wpg" role="group" aria-label="보기">${[["m", "월"], ["w", "주"], ["d", "일"]].map(([x, n]) => `<button type="button" data-v="${x}" aria-pressed="${S.v === x}"${S.v === x ? ' class="on"' : ""}>${n}</button>`).join("")}</div>`;
const WKT = (a, b) => `${dd(a)} ~ ${a.slice(0, 7) === b.slice(0, 7) ? `${+b.slice(8)}일` : dd(b)}`;
function phWeek() { // 휴대폰 주 · 일: 넘기는 줄과 (주) 날마다 한 줄 / (일) 요일 줄
  const A = S.at, T = today(), W = sun(A), days = Array.from({ length: 7 }, (_, n) => add(W, n)), w = S.v === "w";
  const nav = `<div class="wpnv"><h3>${w ? WKT(W, days[6]) : `${dd(A)} ${WD[wd(A)]}요일`}</h3><button type="button" data-w="-1" aria-label="이전">‹</button><button type="button" data-a="now">오늘</button><button type="button" data-w="1" aria-label="다음">›</button></div>`;
  if (!w) return `${nav}<div class="wpst">${days.map((d, n) => `<button type="button" data-pick="${d}" class="${d === A ? "on" : ""}${n ? "" : " su"}${d === T ? " t" : ""}">${WD[n]}<b>${+d.slice(8)}</b></button>`).join("")}</div>`;
  return `${nav}<section class="wpwk">${days.map((d, n) => { const l = dayList(d); return `<div class="${n ? "" : "su"}${d === T ? " t" : ""}"><button type="button" data-goto="${d}" aria-label="${dd(d)} 시간표">${WD[n]}<b>${+d.slice(8)}</b></button><div>${l.map((y) => `<div class="wpl-e" ${at(y, d)} style="--c:${clr(y.i)}">${timed(y.i) ? `<time>${hm(y.i.s)}~${hm(y.i.z)}</time>` : ""}<span>${hl(y)}</span>${ck(y)}</div>`).join("")}<button type="button" class="wpp" data-add="${d}" aria-label="${dd(d)} 더하기">＋</button></div></div>`; }).join("")}</section>`;
}
function phMonth(st, n) { // 휴대폰 월: 칸마다 이름 띠. 칸을 누르면 아래에 그날이 나와요
  const ym = S.mini, T = today(), N = Math.max(3, Math.floor((Math.max(78, (innerHeight - 236) / (n / 7)) - 24) / 17)); // 칸 높이에 들어가는 띠 수
  return `<div class="wpnv"><h3>${ym.slice(0, 4)}년 ${+ym.slice(5)}월</h3><button type="button" data-mini="-1" aria-label="지난달">‹</button><button type="button" data-a="now">오늘</button><button type="button" data-mini="1" aria-label="다음 달">›</button></div>
<section class="wpmo" style="--r:${n / 7}">${[...WD].map((w, q) => `<i${q ? "" : ' class="su"'}>${w}</i>`).join("")}${Array.from({ length: n }, (_, q) => { const d = add(st, q), l = dayList(d), c = l.length > N ? N - 1 : N; return `<button type="button" data-pick="${d}" class="${d.startsWith(ym) ? "" : "o"}${q % 7 ? "" : " su"}${d === T ? " t" : ""}${d === S.at ? " on" : ""}" aria-label="${dd(d)}${l.length ? ` 계획 ${l.length}개` : ""}"><b>${+d.slice(8)}</b>${l.slice(0, c).map((y) => `<em class="${y.ok ? "ok" : ""}" style="--c:${VC[lc(y.i)]}">${esc(y.i.t)}</em>`).join("")}${l.length > c ? `<small>+${l.length - c}</small>` : ""}</button>`; }).join("")}</section>`;
}
function side() { // 왼쪽: 작은 달력 · 못 한 것 · 오늘 · 이 달에 할 것 · 날 안 정함
  const T = today(), A = S.at, k = ctx.kid(), ym = S.mini, [y, m] = ym.split("-").map(Number), st = sun(`${ym}-01`), n = Math.ceil((wd(`${ym}-01`) + new Date(y, m, 0).getDate()) / 7) * 7, W = sun(A), L = late(), now = dayList(T), left = now.filter((x) => !x.ok).length;
  const ph = !PC.matches, one = ph || S.v === "d", inn = (d) => (one ? d === A : S.v === "w" ? sun(d) === W : false), card = (t, d, l, none) => `<section class="wpc" data-slot="${d}"><h4>${t}<button type="button" data-add="${d}" aria-label="${t} 더하기">＋</button></h4>${l.length ? l.map((x) => todo(x, d)).join("") : `<p>${none}</p>`}</section>`;
  const kidsRow = `<div class="wpk">${ctx.kids().map((x) => `<button type="button"${x.id === k.id ? ' class="on"' : ""} data-k="${esc(x.id)}">${esc(x.nick)}</button>`).join("")}</div>`;
  return `<header><button type="button" class="wpx" data-a="close" aria-label="닫기">✕</button>${ph && ctx.kids().length > 1 ? kidsRow : "<h2>계획</h2>"}${ph ? `<button type="button" class="wpx new" data-a="new" aria-label="계획 더하기">＋</button>` : ""}</header>
${ph || ctx.kids().length < 2 ? "" : kidsRow}
${goalCard()}${ph ? SEG() : ""}${ph ? (S.v === "m" ? phMonth(st, n) : phWeek()) : `<section class="wpc"><h4>${y}년 ${m}월<span><button type="button" data-mini="-1" aria-label="지난달">‹</button><button type="button" data-mini="1" aria-label="다음 달">›</button></span></h4><div class="wpmn">${[...WD].map((w) => `<i>${w}</i>`).join("")}${Array.from({ length: n }, (_, q) => { const d = add(st, q), i = inn(d); return `<button type="button" data-pick="${d}" class="${d.startsWith(ym) ? "" : "o"}${q % 7 ? "" : " su"}${d === T ? " t" : ""}${i ? ` in${one || !(q % 7) ? " l" : ""}${one || q % 7 === 6 ? " r" : ""}` : ""}${d.startsWith(ym) && P().t.some((x) => x.r !== "d" && on(x, d)) ? " has" : ""}"><b>${+d.slice(8)}</b></button>`; }).join("")}</div></section>`}
${ph && S.v === "m" ? dayCard() : ""}${ph && S.v === "d" ? "" : `${L.length ? `<section class="wpc late"><b>못 한 것이 ${L.length}개 있어요</b><button type="button" data-a="late">오늘로 옮기기</button></section>` : ""}
${ph ? "" : `<section class="wpc"><h4>오늘<small>${now.length ? (left ? `${left}개 남았어요` : "다 했어요") : ""}</small></h4>${now.length ? now.map((x) => todo(x, T, timed(x.i) ? `${hm(x.i.s)} ~ ${hm(x.i.z)}` : "")).join("") : "<p>오늘은 적은 것이 없어요.</p>"}</section>`}
${card(`${+A.slice(5, 7)}월에 할 것`, A.slice(0, 7), dayList(A.slice(0, 7)), "이 달 안에 할 것을 적어 두어요.")}${card("날 안 정함", "", dayList(""), `언제 할지 모르는 것을 적어 두었다가, ${ph ? "눌러서 날짜를 정해요" : "끌어서 날짜에 놓아요"}.`)}`}`;
}
function paint() {
  const T = today(), A = S.at, v = S.v, from = v === "w" ? sun(A) : A, e = add(from, 6), asd = dlg.querySelector(".wpa"), main = dlg.querySelector(".wpm"), y0 = asd.scrollTop, old = main.querySelector(".wps");
  if (old) S.top = old.scrollTop;
  const Y = dlg.scrollTop; asd.innerHTML = side(); asd.scrollTop = y0; const ph = !PC.matches; dlg.classList.toggle("pd", ph && v === "d"); if (ph && v !== "d") { main.innerHTML = ""; dlg.scrollTop = Y;
    const t = S.see && v === "w" && data[ctx.kid()?.id] && asd.querySelector(".wpwk>.t"); if (t) { S.see = false; const y = t.getBoundingClientRect().top; if (y > innerHeight * 0.6) dlg.scrollTop = Y + y - innerHeight * 0.3; } // 처음 열면 오늘이 보이게
    return; }
  const title = v === "m" ? `${A.slice(0, 4)}년 ${+A.slice(5, 7)}월` : v === "w" ? WKT(from, e) : `${dd(A)} ${WD[wd(A)]}요일`;
  main.innerHTML = `${ph ? "" : `<div class="wph"><h3>${title}</h3>${SEG()}<div><button type="button" class="b" data-w="-1" aria-label="이전">‹</button><button type="button" class="b" data-a="now">오늘</button><button type="button" class="b" data-w="1" aria-label="다음">›</button><button type="button" class="b new" data-a="new">＋ 새 계획</button></div></div>`}<div class="${v === "m" ? "wpl-g" : `wps${v === "d" ? " one" : ""}`}"></div>`;
  const g = main.lastElementChild;
  if (v === "m") {
    const ym = A.slice(0, 7), st = sun(`${ym}-01`), [y, m] = ym.split("-").map(Number), n = Math.ceil((wd(`${ym}-01`) + new Date(y, m, 0).getDate()) / 7), H = Math.max(104, Math.floor((g.clientHeight - 16 - 22 - 6 * n) / n)), N = Math.floor((H - 37) / 24), N2 = Math.floor((H - 53) / 24);
    g.style.setProperty("--h", `${H}px`);
    g.innerHTML = [...WD].map((w, q) => `<span${q ? "" : ' class="su"'}>${w}</span>`).join("") + Array.from({ length: n * 7 }, (_, q) => { const day = add(st, q), l = dayList(day), c = l.length > N ? N2 : N; return `<div class="wpl-m${q % 7 ? "" : " su"}${day === T ? " t" : ""}${day.startsWith(ym) ? "" : " o"}" data-slot="${day}"><b>${+day.slice(8)}</b>${l.slice(0, c).map((x) => `<em class="wpl-e" ${at(x, day)} style="--c:${clr(x.i)}" title="${esc(x.i.t)}">${hl(x)}</em>`).join("")}${l.length > c ? `<small data-goto="${day}">+${l.length - c}개 더</small>` : ""}</div>`; }).join("");
    return;
  }
  const one = v === "d", days = one ? [A] : Array.from({ length: 7 }, (_, n) => add(from, n)), LL = days.map(dayList), tm = LL.flat().filter((y) => timed(y.i)).map((y) => y.i);
  const lo = Math.min(8, ...tm.map((i) => Math.floor(i.s / 60))), hi = Math.max(22, ...tm.map((i) => Math.ceil(i.z / 60)));
  const bare = !S.grid && LL.some((l) => l.length) && !tm.length; // 시간을 정한 것이 하나도 없으면 시간표는 접어요
  g.style.setProperty("--n", days.length);
  g.innerHTML = `${one ? "" : `<div class="wpl-hd"><i></i>${days.map((d, n) => `<button type="button" data-goto="${d}" class="${n ? "" : "su"}${d === T ? " t" : ""}">${WD[n]}<b>${+d.slice(8)}</b></button>`).join("")}</div>`}
${one && LL[0].length ? `<div class="wpcp"><button type="button" data-a="copy">이 하루를 다른 날에도 쓰기</button></div>` : ""}<div class="wpl-al${bare ? " bare" : ""}"><i>시간<br>안 정함</i>${LL.map((l, n) => `<div data-slot="${days[n]}">${l.filter((y) => !timed(y.i)).map((y) => `<em class="wpl-e" ${at(y, days[n])} style="--c:${clr(y.i)}"><span>${hl(y)}</span>${ck(y)}</em>`).join("")}</div>`).join("")}</div>${bare || S.grid ? `<button type="button" class="wpgr" data-a="grid">${bare ? "시간표 보기 ⌄" : "시간표 접기 ⌃"}</button>` : ""}
<div class="wpl-bd"${bare ? " hidden" : ""}><div class="wpl-hs">${Array.from({ length: hi - lo }, (_, n) => `<i data-h="${lo + n}시"></i>`).join("")}</div>${days.map((d) => `<div class="wpl-cl" data-slot="${d}" data-lo="${lo}"></div>`).join("")}</div>`;
  const hh = ph ? 60 : Math.max(58, Math.floor((g.clientHeight - g.querySelector(".wpl-al").offsetHeight - (one ? 0 : 68) - 30) / (hi - lo))); g.style.setProperty("--hh", `${hh}px`);
  g.querySelectorAll(".wpl-cl").forEach((c, n) => {
    const E = LL[n].filter((y) => timed(y.i)); let grp = [], end = -1; const out = [];
    const close = () => { const w = Math.max(...grp.map((x) => x.q)) + 1; for (const x of grp) out.push({ ...x, w }); grp = []; }; // 겹치는 것은 옆으로 나눠요
    for (const y of E) { const z = Math.max(y.i.z, y.i.s + 25); if (grp.length && y.i.s >= end) { close(); end = -1; } let q = 0; while (grp.some((x) => x.q === q && x.z > y.i.s)) q++; grp.push({ y, q, z }); end = Math.max(end, z); }
    if (grp.length) close();
    const now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
    c.innerHTML = out.map(({ y, q, z, w }) => `<em class="wpl-e${((z - y.i.s) / 60) * hh < 46 ? " sh" : ""}${!one && w > 1 ? " nr" : ""}" ${at(y, days[n])} style="--c:${clr(y.i)};top:${((y.i.s - lo * 60) / 60) * hh}px;height:${((z - y.i.s) / 60) * hh}px;left:${(q / w) * 100}%;width:${100 / w}%"><span>${hl(y)}<small>${hm(y.i.s)}${!one && w > 1 ? "" : `${one ? " ~ " : "~"}${hm(y.i.z)}`}${one && y.i.m ? ` · ${esc(y.i.m)}` : ""}</small></span>${ck(y)}</em>`).join("") + (days[n] === T && nm >= lo * 60 && nm < hi * 60 ? `<div class="wpl-nw" style="top:${((nm - lo * 60) / 60) * hh}px"></div>` : "");
  });
  if (ph) dlg.scrollTop = Y; else if (S.top != null) g.scrollTop = S.top;
}

// ---------- 창 (적기 · 고치기) ----------
function show(html) {
  if (!sh) {
    sh = document.createElement("dialog"); sh.className = "wpl-sh"; document.body.append(sh);
    sh.addEventListener("click", onSheet); sh.addEventListener("input", onField); sh.addEventListener("change", onField);
    sh.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "plT" && !e.isComposing) { e.preventDefault(); saveItem(); } });
    sh.addEventListener("close", () => { S.day = null; S.f = null; S.g = null; S.c = null; if (dlg.open) paint(); });
  }
  const y = sh.scrollTop; sh.innerHTML = `<div class="wpl-in">${html}</div>`; if (!sh.open) sh.showModal(); sh.scrollTop = y;
}
function form(day, i, s) { // i 가 있으면 고치기
  const b = i || {}, t = i ? timed(i) : s != null;
  S.day = day;
  S.f = { id: b.id || "", t: b.t || "", l: lc(b), auto: !i, all: !t, s: t ? (i ? i.s : s) : 16 * 60, z: t ? (i ? i.z : Math.min(s + 60, 1439)) : 17 * 60, d: day, r: b.r || "", e: b.e || "", m: b.m || "", more: [], open: false };
  paintForm(); if (!i) sh.querySelector("#plT").focus();
}
const cols = () => LO.map((n) => `<button type="button" class="cl${S.f.l === n ? " on" : ""}" data-l="${n}" style="--c:${LC[n]}" aria-label="색 ${n + 1}" aria-pressed="${S.f.l === n}"><u></u></button>`).join("");
function paintForm() {
  const f = S.f, ed = f.id && P().t.find((i) => i.id === f.id), real = f.d && !isM(f.d), y = ed && dayList(S.day).find((x) => x.i === ed), T = today(), ym = isM(f.d) ? f.d : (f.d || T).slice(0, 7);
  let mc = "";
  if (real && f.open) { const [Y, M] = S.cal.split("-").map(Number); mc = `<div class="wpl-mc"><div><button type="button" data-cal="-1" aria-label="이전 달">‹</button>${Y}년 ${M}월<button type="button" data-cal="1" aria-label="다음 달">›</button></div><section>${[...WD].map((w) => `<span>${w}</span>`).join("")}${"<i></i>".repeat(wd(`${S.cal}-01`))}${Array.from({ length: new Date(Y, M, 0).getDate() }, (_, n) => { const d = `${S.cal}-${p2(n + 1)}`; return `<button type="button" data-more="${d}" class="${d === f.d ? "me" : f.more.includes(d) ? "on" : ""}">${n + 1}</button>`; }).join("")}</section></div>`; }
  show(`<header><button type="button" data-a="back" aria-label="닫기">✕</button><h3>${ed ? "계획 고치기" : "새 계획"}</h3><button type="button" class="ok" data-a="save" aria-label="저장">${TICK}</button></header>
${y ? `<button type="button" class="wpl-big" data-a="do">${y.ok ? "안 한 것으로 되돌리기" : "다 했어요"}</button>` : ""}
<div class="wpl-f"><label><input type="text" id="plT" maxlength="60" value="${esc(f.t)}" placeholder="제목" aria-label="제목" autocomplete="off" enterkeyhint="done"></label><div class="wpl-cs" id="plC">${cols()}</div></div>
<div class="wpl-f"><label><span class="k">언제</span><select data-f="kind">${[["d", "날짜 정하기"], ["m", `${+ym.slice(5)}월에 할 것`], ["", "날 안 정함"]].map(([v, n]) => `<option value="${v}"${(real ? "d" : f.d ? "m" : "") === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>
${real ? `<label><span class="k">날짜</span><input type="date" data-f="d" value="${f.d}"></label><label><span class="k">시간 정하기</span><input type="checkbox" class="sw" data-f="all"${f.all ? "" : " checked"}></label>${f.all ? "" : `<div class="rw"><span class="k">시간</span><input type="time" data-f="s" value="${hm(f.s)}" aria-label="시작"> ~ <input type="time" data-f="z" value="${hm(f.z)}" aria-label="끝"></div>`}` : ""}</div>
${real ? `<div class="wpl-f"><button type="button" class="rw" data-a="open"><span class="k">여러 날</span><span class="v">${f.more.length ? `${f.more.length + 1}일` : "없음"} ${f.open ? "⌃" : "›"}</span></button>${mc}<label><span class="k">반복</span><select data-f="r">${Object.entries(REP).map(([v, n]) => `<option value="${v}"${f.r === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>${f.r ? `<label><span class="k">끝나는 날</span>${f.e ? "" : `<span class="v">없음</span>`}<input type="date" data-f="e" value="${f.e}" min="${f.d}"></label>` : ""}</div>` : ""}
<div class="wpl-f"><label><input type="text" id="plM" maxlength="120" value="${esc(f.m)}" placeholder="메모 (장소 · 준비물)" aria-label="메모" autocomplete="off"></label></div>
${ed ? (ed.r ? `<p class="wpl-n">제목 · 시간을 고치면 반복하는 날이 모두 바뀌어요. 날짜를 바꾸면 이 날 것만 옮겨요.</p><button type="button" class="wpl-del" data-a="del1">이 날만 빼기</button><button type="button" class="wpl-del" data-a="delall">이 날부터 그만</button>` : `<button type="button" class="wpl-del" data-a="delone">지우기</button>`) : ""}`);
}
// ---------- 이 하루를 다른 날에도 (고른 날마다 따로 하나씩 만들어요, 그날 이미 있는 것은 빼고) ----------
const same = (a, b) => a.t === b.t && (timed(a) ? a.s === b.s : !timed(b));
function paintCopy() {
  const c = S.c, L = dayList(c.from), [Y, M] = c.cal.split("-").map(Number), T = today(), wk = sun(c.from), W = Array.from({ length: 7 }, (_, n) => add(wk, n)).filter((d) => d !== c.from && d >= T), q = [["이번 주", W], ["다음 주", Array.from({ length: 7 }, (_, n) => add(wk, 7 + n))], ["다음 주 평일", Array.from({ length: 5 }, (_, n) => add(wk, 8 + n))]].filter((x) => x[1].length && x[1][0] >= T);
  show(`<header><button type="button" data-c="x" aria-label="닫기">✕</button><h3>다른 날에도 쓰기</h3><button type="button" class="ok" data-c="save" aria-label="넣기">${TICK}</button></header>
<p class="wpl-n">${dd(c.from)} ${WD[wd(c.from)]}요일 계획 ${L.length}개를 고른 날에 똑같이 넣어요.</p>
<div class="wpgp">${q.map(([n, l]) => `<button type="button" data-cq="${l.join()}" class="${l.every((d) => c.on.includes(d)) ? "on" : ""}">${n}</button>`).join("")}</div>
<div class="wpl-f"><div class="wpl-mc"><div><button type="button" data-cm="-1" aria-label="이전 달">‹</button>${Y}년 ${M}월<button type="button" data-cm="1" aria-label="다음 달">›</button></div><section>${[...WD].map((w) => `<span>${w}</span>`).join("")}${"<i></i>".repeat(wd(`${c.cal}-01`))}${Array.from({ length: new Date(Y, M, 0).getDate() }, (_, n) => { const d = `${c.cal}-${p2(n + 1)}`; return `<button type="button" data-cd="${d}"${d < T || d === c.from ? " disabled" : ""} class="${d === c.from ? "me" : c.on.includes(d) ? "on" : ""}" aria-pressed="${c.on.includes(d)}">${n + 1}</button>`; }).join("")}</section></div></div>
<button type="button" class="wpgs" data-c="save" style="margin:0 0 12px;min-height:48px">${c.on.length ? `고른 날 ${c.on.length}개에 넣기` : "날짜를 골라 주세요"}</button><p class="wpl-n">그날 이미 있는 계획은 그대로 두고, 같은 것은 두 번 넣지 않아요.</p>`);
}
function onCopy(b) {
  const d = b.dataset, c = S.c, flip = (l) => { c.on = l.every((x) => c.on.includes(x)) ? c.on.filter((x) => !l.includes(x)) : [...new Set([...c.on, ...l])]; paintCopy(); };
  if (d.c === "x") { leave(); return; } if (d.cm) { c.cal = addM(c.cal, +d.cm); paintCopy(); return; } if (d.cq) { flip(d.cq.split(",")); return; } if (d.cd) { flip([d.cd]); return; }
  if (d.c !== "save") return; if (!c.on.length) { ctx.toast("날짜를 골라 주세요"); return; }
  const src = dayList(c.from).map((y) => y.i), N = [];
  for (const day of c.on) { const has = dayList(day).map((y) => y.i); for (const i of src) if (!has.some((x) => same(x, i))) { const n = { ...i, id: nid(), d: day, r: "" }; delete n.x; delete n.e; N.push(n); } }
  if (P().t.length + N.length > 600) { ctx.toast("계획이 너무 많아요. 날짜를 줄여 주세요"); return; }
  P().t.push(...N); if (N.length) save(); const k = c.on.length; leave(); ctx.toast(N.length ? `고른 날 ${k}개에 계획을 넣었어요` : "그날에 이미 다 있어요");
}
function onField(e) {
  const t = e.target, f = S.f, k = t.dataset.f;
  if (S.g) { const g = S.g, n = t.dataset.gi; if (t.dataset.gn) g.l[+t.dataset.gn].w = +t.value; else if (n) { g.l[+n].t = t.value; if (+n === g.l.length - 1 && t.value && g.l.length < 20) { g.l.push({ id: "", t: "" }); sh.querySelector(".wpgl").insertAdjacentHTML("beforeend", goalIn(g.l.at(-1), g.l.length - 1)); } } else if (t.dataset.gf && t.value) g[t.dataset.gf] = t.value; return; }
  if (!f) return;
  if (t.id === "plT") { f.t = t.value; const o = f.auto && P().t.filter((i) => i.t === f.t.trim()).pop(); if (o && lc(o) !== f.l) { f.l = lc(o); sh.querySelector("#plC").innerHTML = cols(); } return; } // 전에 적은 제목이면 그때 색으로
  if (t.id === "plM") { f.m = t.value; return; }
  if (!k || e.type !== "change") return;
  if (k === "kind") { const T = today(); f.d = t.value === "d" ? (S.day && !isM(S.day) ? S.day : T) : t.value === "m" ? (isM(f.d) ? f.d : (f.d || S.at || T).slice(0, 7)) : ""; if (t.value !== "d") { f.r = ""; f.more = []; f.all = true; } }
  else if (k === "all") f.all = !t.checked;
  else if (k === "s") { if (t.value) { const n = Math.max(15, f.z - f.s); f.s = mh(t.value); f.z = Math.min(1439, f.s + n); } }
  else if (k === "z") { if (t.value) f.z = mh(t.value); }
  else if (k === "d") { if (t.value) { f.d = t.value; f.more = f.more.filter((x) => x !== f.d); } }
  else { f[k] = t.value; if (k === "r" && !f.r) f.e = ""; }
  paintForm();
}
function saveItem() {
  const f = S.f, t = f.t.trim(), p = P(), real = f.d && !isM(f.d); if (!t) { ctx.toast("제목을 적어 주세요"); sh.querySelector("#plT").focus(); return; }
  if (real && !f.all && f.z <= f.s) { ctx.toast("끝나는 시간이 시작보다 늦어야 해요"); return; }
  if (f.r && f.e && f.e < f.d) { ctx.toast("끝나는 날이 시작보다 늦어야 해요"); return; }
  if (p.t.length + f.more.length >= 600) { ctx.toast("계획이 너무 많아요. 지난 것을 지워 주세요"); return; }
  const b = { t, l: f.l, m: f.m.trim() }, put = (i, x) => { Object.assign(i, b, x); delete i.c; if (real && !f.all) { i.s = f.s; i.z = f.z; } else { delete i.s; delete i.z; } if (!i.r) { delete i.e; delete i.x; } else if (!i.e) delete i.e; if (!i.m) delete i.m; if (!i.l) delete i.l; return i; };
  const ed = f.id && p.t.find((i) => i.id === f.id), moved = f.d !== S.day;
  if (!ed) p.t.push(put({ id: nid() }, { d: f.d, r: f.r, e: f.e }));
  else if (!ed.r) { if (moved) moveTo(ed, S.day, f.d); put(ed, { r: f.r, e: f.e }); }
  else if (f.r !== ed.r) { if (ed.d < S.day) { ed.e = add(S.day, -1); p.t.push(put({ id: nid() }, { d: f.d, r: f.r, e: f.e })); } else { delete ed.x; put(ed, { d: f.d, r: f.r, e: f.e }); } } // 반복을 바꾸면 이 날부터 새로
  else { put(ed, { e: f.e }); if (moved) moveTo(ed, S.day, f.d); }
  for (const d of f.more) p.t.push(put({ id: nid() }, { d, r: "" }));
  save(); leave();
}
const leave = () => sh.close();
function check(i, day) {
  if (day && day > (isM(day) ? today().slice(0, 7) : today())) { ctx.toast(isM(day) ? "그 달이 되면 할 수 있어요" : "그날이 되면 할 수 있어요"); return; }
  const k = `${i.id}@${day}`, p = P(); if (p.k[k]) delete p.k[k]; else p.k[k] = 1; save(); if (sh?.open) leave(); else paint();
}
function onSheet(e) {
  if (e.target === sh) { if (!S.f && !S.g && !S.c) sh.close(); return; } // 적는 중에는 바깥을 눌러도 안 닫혀요
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, f = S.f, p = P(), ed = f && p.t.find((i) => i.id === f.id);
  if (S.g) { onGoal(b); return; } if (S.c) { onCopy(b); return; }
  if (d.a === "back") { leave(); return; }
  if (!f) return;
  if (d.l != null) { f.l = +d.l; f.auto = false; sh.querySelector("#plC").innerHTML = cols(); return; }
  if (d.a === "open") { f.open = !f.open; S.cal = f.d.slice(0, 7); paintForm(); return; }
  if (d.cal) { S.cal = addM(S.cal, +d.cal); paintForm(); return; }
  if (d.more) { if (d.more !== f.d) f.more = f.more.includes(d.more) ? f.more.filter((x) => x !== d.more) : [...f.more, d.more].sort(); paintForm(); return; }
  if (d.a === "save") { saveItem(); return; } if (!ed) return;
  if (d.a === "do") { check(ed, S.day); return; }
  if (d.a === "del1") (ed.x ||= {})[S.day] = 1;
  else if (d.a === "delall" && ed.d < S.day) ed.e = add(S.day, -1);
  else if (d.a?.startsWith("del")) p.t = p.t.filter((i) => i !== ed); else return;
  save(); leave();
}
const go = (d) => { S.at = d; S.mini = d.slice(0, 7); };
function onPage(e) {
  const b = e.target.closest("button, [data-goto]"), d = b?.dataset || {}, ev = e.target.closest("[data-i]"), it = ev && P().t.find((i) => i.id === ev.dataset.i), slot = e.target.closest(".wpm [data-slot]"), T = today();
  if (d.a === "close") { dlg.close(); return; }
  if (d.goal != null) { goalForm(d.goal); return; }
  if (d.a === "past") { S.past = !S.past; paint(); return; }
  if (d.gfold) { const F = gf(); if (F[d.gfold]) delete F[d.gfold]; else F[d.gfold] = 1; try { localStorage.setItem("kbc:goalFold", JSON.stringify(F)); } catch {} paint(); return; }
  if (d.gw) { const i = P().t.find((x) => x.id === d.gw), q = i && gw(i, T), c = P().k[q] || 0, v = +d.n < c ? +d.n : +d.n + 1; if (!i) return; if (v) P().k[q] = v; else delete P().k[q]; save(); paint(); if (v === i.w && v > c) ctx.toast("이번 주 목표를 다 했어요!"); return; }
  if (d.a === "k1") { ctx.openK1(); return; }
  const gk = e.target.closest("[data-gck]"); if (gk) { const q = `${gk.dataset.gck}@g`, p = P(); if (p.k[q]) delete p.k[q]; else p.k[q] = 1; save(); paint(); return; }
  if (d.k) { ctx.setKid(d.k); start(); return; }
  if (d.w) { go(S.v === "m" ? `${addM(S.at.slice(0, 7), +d.w)}-01` : add(S.at, +d.w * (S.v === "w" ? 7 : 1))); if (S.v === "m" && S.mini === T.slice(0, 7)) S.at = T; paint(); return; }
  if (d.v) { S.v = d.v; S.top = null; paint(); if (!PC.matches) dlg.scrollTop = 0; return; }
  if (d.mini) { S.mini = addM(S.mini, +d.mini); paint(); return; }
  if (d.pick) { go(d.pick); paint(); if (!PC.matches) dlg.querySelector(".wpday")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); return; } // 휴대폰 월: 그날 목록이 보이게
  if (d.goto) { S.v = "d"; go(d.goto); paint(); if (!PC.matches) dlg.scrollTop = 0; return; }
  if (d.a === "grid") { S.grid = !S.grid; paint(); return; }
  if (d.a === "copy") { S.c = { from: S.at, cal: S.at.slice(0, 7), on: [] }; paintCopy(); return; }
  if (d.a === "now") { go(T); paint(); return; }
  if (d.a === "new") { form(!PC.matches || S.v === "d" ? S.at : S.v === "w" && sun(S.at) !== sun(T) ? sun(S.at) : S.v === "m" && S.at.slice(0, 7) !== T.slice(0, 7) ? S.at : T); return; }
  if (d.add != null) { form(d.add); return; }
  if (d.a === "late") { const L = late(); for (const x of L) moveTo(x.i, x.day, T); save(); paint(); ctx.toast(`${L.length}개를 오늘로 옮겼어요`); return; }
  if (it) { if (e.target.closest("[data-ck]")) check(it, ev.dataset.day); else form(ev.dataset.day, it); return; }
  if (slot && !e.target.closest(".wpcp")) form(slot.dataset.slot, null, slot.dataset.lo ? minAt(slot, e.clientY) : null); // 빈 칸을 누르면 그 날 그 시간으로
}
const minAt = (c, y) => Math.min(23, +c.dataset.lo + Math.floor((y - c.getBoundingClientRect().top) / parseFloat(getComputedStyle(c).getPropertyValue("--hh")))) * 60;
let drag = null;
function onDrag(e) { // 끌어서 다른 날 · 다른 시간으로 (왼쪽 목록에서도)
  const c = e.target.closest?.("[data-slot]"), clr = () => dlg.querySelectorAll(".ov").forEach((x) => x.classList.remove("ov"));
  if (e.type === "dragstart") { const b = e.target.closest?.("[draggable=true]"); if (!b) return; drag = { id: b.dataset.i, day: b.dataset.day }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", drag.id); return; }
  if (e.type === "dragend") { drag = null; clr(); return; }
  if (!drag || !c) return; e.preventDefault(); if (e.type === "dragover") { if (!c.classList.contains("ov")) { clr(); c.classList.add("ov"); } return; }
  let i = P().t.find((x) => x.id === drag.id); const to = c.dataset.slot, s = c.dataset.lo ? minAt(c, e.clientY) : null;
  if (i) { const n = timed(i) ? i.z - i.s : 60, same = to === drag.day && (s == null ? !timed(i) || !to || isM(to) || !c.closest(".wpl-al") : i.s === s), keep = s == null && timed(i) && !!c.closest(".wpl-g"); if (!same) { if (to !== drag.day || i.r) i = moveTo(i, drag.day, to); if (keep) ; else if (s == null) { delete i.s; delete i.z; } else { i.s = s; i.z = Math.min(1439, s + n); } save(); } }
  drag = null; paint();
}
async function start() {
  const k = ctx.kid(); await flush();
  try { await load(k.id); } catch { ctx.toast("계획을 새로 불러오지 못했어요. 이 기기에 있던 것을 보여 드려요", 3200); }
  if (ctx.kid()?.id === k.id) paint();
}
export function openPlan(c) {
  ctx = c; css();
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.id = "planPage"; dlg.className = "page"; dlg.innerHTML = `<div class="page-in"><div class="wpa"></div><div class="wpm"></div></div>`; document.body.append(dlg);
    dlg.addEventListener("click", onPage); dlg.addEventListener("close", flush); for (const t of ["dragstart", "dragover", "drop", "dragend"]) dlg.addEventListener(t, onDrag);
    window.addEventListener("pagehide", flush); let rz = 0; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (dlg.open && !sh?.open && data[ctx.kid()?.id]) paint(); }, 200); });
  }
  S.v = "w"; S.see = true; go(today()); S.top = null; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; start();
}

