// 고속 바코드 스캐너
// 영어책 인식이 느린 주된 원인과 대응:
//  - 바코드 옆 EAN-5 가격 바코드, 여러 포맷 동시 탐색 → 포맷을 EAN-13 하나로 제한
//  - 바코드가 작아 가까이 대면 초점이 안 맞음 → 고해상도 + 연속 초점 + 기본 확대(줌)
//  - 매 프레임 전체 화면 해석 → 가이드 네모 영역만 잘라서 해석
//  - 프레임이 밀려 쌓임 → 한 번에 하나만 해석, 끝나면 최신 프레임으로
import { toIsbn13 } from "./isbn.js";

const FORMATS = ["ean_13", "qr_code"]; // v461: 바코드 없는 책에 붙인 바나나북코드 QR도 읽어요
// 우리 QR: https://www.bananabookcode.com/?qr=O2-06 처럼 생겼어요
export const QR_RE = /[?&]qr=(O[0-9P]{1,2}-\d{2}|(?:EP|MM|LM)-\d{2})\b/; // v469: 엘리펀앤피기 · Mr. Men · Little Miss
const MAX_CROP_W = 1280;
const BARCODE_LIB = "https://cdn.jsdelivr.net/npm/barcode-detector@3.2.4/ponyfill/+esm";
let detectorPromise = null;

function loadPonyfill() {
  // 엔진 JS와 WASM은 jsDelivr CDN에서 받음 (WASM 파일도 CDN 기본 경로)
  return import(BARCODE_LIB).then((m) => {
    m.prepareZXingModule({ fireImmediately: true });
    return { detector: new m.BarcodeDetector({ formats: FORMATS }), engine: "zxing-wasm", native: false };
  });
}

/** 페이지 로드 직후 호출해 엔진을 미리 준비(첫 스캔 지연 제거) */
export function warmUpDetector() {
  if (detectorPromise) return detectorPromise;
  detectorPromise = (async () => {
    try {
      if ("BarcodeDetector" in window) {
        const supported = await window.BarcodeDetector.getSupportedFormats();
        if (supported.includes("ean_13")) {
          return { detector: new window.BarcodeDetector({ formats: FORMATS.filter((f) => supported.includes(f)) }), engine: "네이티브", native: true };
        }
      }
    } catch { /* 네이티브 미지원 → WASM */ }
    return loadPonyfill();
  })();
  return detectorPromise;
}

const CAM_KEY = "kbc:scanCam", ZOOM_KEY = "kbc:scanZoom"; // v537
// v538b: 기다리다 멈추지 않게 — ms 안에 안 끝나면 실패로 (늦게 온 결과는 late로 정리)
function withTimeout(pr, ms, late) {
  return new Promise((res, rej) => {
    let done = false;
    const t = setTimeout(() => { done = true; rej(new Error("timeout")); }, ms);
    Promise.resolve(pr).then((v) => { clearTimeout(t); if (done) { try { late?.(v); } catch { /* 없음 */ } } else res(v); }, (e) => { clearTimeout(t); if (!done) rej(e); });
  });
}
// 카메라 화면이 실제로 나오는지 (videoWidth가 생기는지) ms 동안 봐요
function waitFrame(video, ms) {
  return new Promise((res) => {
    const t0 = performance.now();
    const chk = () => { if (video.videoWidth > 0 && video.readyState >= 2) return res(true); if (performance.now() - t0 > ms) return res(false); setTimeout(chk, 100); };
    chk();
  });
}
export class Scanner {
  constructor({ video, roiEl, onDetect, onStatus }) {
    this.video = video;
    this.roiEl = roiEl;
    this.onDetect = onDetect;
    this.onStatus = onStatus || (() => {});
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    this.running = false;
    this.busy = false;
    this.stream = null;
    this.track = null;
    this.frames = 0;
  }

  async start() {
    const { detector, engine, native } = await warmUpDetector();
    this.detector = detector;
    this.native = native;
    this.engine = engine;

    // 앱을 연 동안에는 카메라를 다시 켜지 않고 그대로 씀 → 아이폰에서 스캔할 때마다 허락을 묻지 않음
    clearTimeout(this.idleTimer);
    if (this.stream && this.track?.readyState === "live" && !this.track.muted) {
      this.track.enabled = true;
      this.video.srcObject = this.stream;
      await this.video.play().catch(() => {});
      this.running = true;
      this.startedAt = performance.now();
      this.frames = 0;
      this.lastCode = null;
      this.loop();
      return;
    }
    this.release();

    // v537: 안드로이드는 뒤 카메라가 여럿(일반·광각·망원)이라 초점 안 맞는 카메라가 잡힐 때가 있어요 → 마지막에 고른 카메라를 기억해서 그걸로 열어요
    const base = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
    let saved = ""; try { saved = localStorage.getItem(CAM_KEY) || ""; } catch { /* 없음 */ }
    // v538b: 기억한 카메라가 안 열리거나(갤럭시에서 멈춤) 3초 안에 화면이 안 나오면 기억을 지우고 원래 뒤 카메라로
    const dflt = { ...base, facingMode: { ideal: "environment" } };
    const forget = () => { try { localStorage.removeItem(CAM_KEY); } catch { /* 없음 */ } };
    if (saved) {
      try {
        this.stream = await withTimeout(navigator.mediaDevices.getUserMedia({ audio: false, video: { ...base, deviceId: { exact: saved } } }), 3000, (late) => late.getTracks().forEach((t) => t.stop()));
        this.video.srcObject = this.stream;
        await withTimeout(this.video.play(), 2000).catch(() => {});
        if (!(await waitFrame(this.video, 3000))) throw new Error("no frame");
      } catch (e) {
        if (e?.name === "NotAllowedError") throw e;
        forget(); this.release(); this.stream = null;
      }
    }
    if (!this.stream) {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: dflt });
      this.video.srcObject = this.stream;
      await withTimeout(this.video.play(), 2000).catch(() => {});
    }
    this.track = this.stream.getVideoTracks()[0];
    await withTimeout(this.listCams(), 1500).catch(() => {});

    this.caps = this.track.getCapabilities ? this.track.getCapabilities() : {};
    const adv = {};
    if (this.caps.focusMode?.includes("continuous")) adv.focusMode = "continuous";
    // 작은 바코드를 멀리서도 또렷하게: 기본 1.6배 확대 (최소 초점거리 문제 회피) · v537: 마지막에 맞춘 배율을 기억해요
    let zs = NaN; try { zs = Number(localStorage.getItem(ZOOM_KEY)); } catch { /* 없음 */ }
    if (this.caps.zoom) adv.zoom = Math.min(this.caps.zoom.max, Math.max(this.caps.zoom.min, zs > 0 ? zs : 1.6));
    if (Object.keys(adv).length) {
      try { await withTimeout(this.track.applyConstraints({ advanced: [adv] }), 1500); } catch { /* 무시 */ }
    }

    this.running = true;
    this.startedAt = performance.now();
    this.frames = 0;
    this.lastCode = null;
    this.loop();
  }

  setZoom(z) {
    if (!this.caps?.zoom) return;
    this.track.applyConstraints({ advanced: [{ zoom: z }] }).catch(() => {});
    try { localStorage.setItem(ZOOM_KEY, String(z)); } catch { /* 없음 */ }
  }

  // v537: 뒤 카메라 목록 (앞 카메라는 빼요). 이름을 모르면(허락 전) 지금 카메라 하나만
  async listCams() {
    this.cams = []; this.camIdx = 0;
    try {
      const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
      const back = all.filter((d) => !/front|user|facetime|전면|셀피|selfie/i.test(d.label || ""));
      this.cams = (back.length ? back : all);
      const cur = this.track?.getSettings?.().deviceId;
      this.camIdx = Math.max(0, this.cams.findIndex((d) => d.deviceId === cur));
    } catch { /* 없음 */ }
  }

  // v537: 다음 뒤 카메라로 바꾸고 기억해요
  async switchCam() {
    if ((this.cams?.length || 0) < 2) return false;
    const next = this.cams[(this.camIdx + 1) % this.cams.length];
    try { localStorage.setItem(CAM_KEY, next.deviceId); } catch { /* 없음 */ }
    this.running = false; this.release();
    await this.start();
    return true;
  }

  async setTorch(on) {
    if (!this.caps?.torch) return false;
    try { await this.track.applyConstraints({ advanced: [{ torch: on }] }); return true; } catch { return false; }
  }

  // 스캔 화면을 닫을 때: 카메라는 잠시 꺼 두기만 하고(허락 유지), 1분 동안 안 쓰면 완전히 끔
  stop() {
    this.running = false;
    if (this.track) {
      if (this.caps?.torch) this.track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
      this.track.enabled = false;
    }
    this.video.pause();
    this.video.srcObject = null;
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.release(), 60 * 1000);
  }

  release() {
    clearTimeout(this.idleTimer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.track = null;
  }

  /** 화면의 가이드 네모가 실제 영상의 어느 영역인지 계산 (object-fit: cover 보정) */
  cropRect() {
    const v = this.video;
    const vw = v.videoWidth, vh = v.videoHeight;
    const vr = v.getBoundingClientRect();
    const rr = this.roiEl.getBoundingClientRect();
    const scale = Math.max(vr.width / vw, vr.height / vh);
    const ox = (vr.width - vw * scale) / 2;
    const oy = (vr.height - vh * scale) / 2;
    // 손떨림 대비 상하좌우 여유 15%
    const padX = rr.width * 0.15, padY = rr.height * 0.15;
    let x = (rr.left - vr.left - padX - ox) / scale;
    let y = (rr.top - vr.top - padY - oy) / scale;
    let w = (rr.width + padX * 2) / scale;
    let h = (rr.height + padY * 2) / scale;
    x = Math.max(0, x); y = Math.max(0, y);
    w = Math.min(vw - x, w); h = Math.min(vh - y, h);
    return { x, y, w, h };
  }

  loop() {
    if (!this.running) return;
    const g = (this.gen = (this.gen || 0) + 1); // v537: 카메라를 바꿔 다시 시작해도 예전 줄이 같이 돌지 않게
    const next = () => {
      if (!this.running || g !== this.gen) return;
      if (this.video.requestVideoFrameCallback) this.video.requestVideoFrameCallback(() => { if (g === this.gen) this.tick(); });
      else requestAnimationFrame(() => { if (g === this.gen) this.tick(); });
    };
    this._next = next;
    next();
  }

  async tick() {
    if (!this.running) return;
    if (this.busy || this.video.readyState < 2 || !this.video.videoWidth) return this._next();
    this.busy = true;
    try {
      const { x, y, w, h } = this.cropRect();
      const s = Math.min(1, MAX_CROP_W / w);
      const cw = Math.round(w * s), ch = Math.round(h * s);
      if (this.canvas.width !== cw) this.canvas.width = cw;
      if (this.canvas.height !== ch) this.canvas.height = ch;
      this.ctx.drawImage(this.video, x, y, w, h, 0, 0, cw, ch);
      const src = this.native ? this.canvas : this.ctx.getImageData(0, 0, cw, ch);
      const results = await this.detector.detect(src);
      this.frames++;
      for (const r of results) {
        const qm = QR_RE.exec(r.rawValue || "");
        if (qm) {
          this.running = false;
          this.onDetect({ qr: qm[1], raw: r.rawValue, ms: performance.now() - this.startedAt, frames: this.frames, engine: this.engine });
          return;
        }
        const isbn = toIsbn13(r.rawValue);
        if (isbn) {
          this.running = false;
          this.onDetect({ isbn, raw: r.rawValue, ms: performance.now() - this.startedAt, frames: this.frames, engine: this.engine });
          return;
        }
        if (r.rawValue) this.onStatus("책 바코드(978/979로 시작)를 비춰 주세요");
      }
    } catch (e) {
      console.warn(e);
    } finally {
      this.busy = false;
    }
    this._next();
  }
}
