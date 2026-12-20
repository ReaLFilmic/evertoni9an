import * as THREE from 'three';

// === SECTION: TEXTURES (v3) ===
export function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function makeDataCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

export function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

export function makeBrickTextures() {
  const rand = seededRand(1878);
  const colorTex = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5c524b';
    ctx.fillRect(0, 0, w, h);
    const rows = 16, cols = 6;
    const bh = h / rows, bw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const shade = rand();
        const red = Math.floor(100 + shade * 42);
        const grn = Math.floor(50 + shade * 24);
        const blu = Math.floor(38 + shade * 18);
        ctx.fillStyle = `rgb(${red},${grn},${blu})`;
        ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
        ctx.fillStyle = `rgba(24,10,6,${0.06 + rand() * 0.12})`;
        ctx.fillRect(c * bw + off + 2, r * bh + 2, (bw - 4) * (0.2 + rand() * 0.5), bh - 4);
      }
    }
  });
  const bumpTex = makeDataCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#252525';
    ctx.fillRect(0, 0, w, h);
    const rows = 16, cols = 6;
    const bh = h / rows, bw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = '#dcdcdc';
        ctx.fillRect(c * bw + off + 2.5, r * bh + 2.5, bw - 5, bh - 5);
      }
    }
  });
  [colorTex, bumpTex].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 4); });
  return { colorTex, bumpTex };
}

export function makeStonePlazaTexture() {
  const rand = seededRand(42);
  const t = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c9cdd3';
    ctx.fillRect(0, 0, w, h);
    const g = 8, sz = w / g;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const v = Math.floor(182 + (rand() - 0.5) * 24);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        ctx.fillRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);
      }
    }
    ctx.strokeStyle = 'rgba(90,98,112,0.3)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= g; i++) {
      ctx.beginPath(); ctx.moveTo(i * sz, 0); ctx.lineTo(i * sz, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * sz); ctx.lineTo(w, i * sz); ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 18);
  return t;
}

// 투명 배경 고해상도 채널 레터링 텍스처 (개별 입체 글자 압출용)
export function makeChannelLetterTexture(text, {
  font = '800 180px "Helvetica Neue", Arial, system-ui, sans-serif',
  color = '#f4f1ea',
  letterSpacing = 8,
  padX = 48,
  padY = 36,
  shadowBlur = 0,
  shadowColor = 'rgba(255,235,190,0.9)',
} = {}) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const chars = [...text];
  const widths = chars.map(ch => probe.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * letterSpacing;
  const match = /(\d+)px/.exec(font);
  const pxSize = match ? Number(match[1]) : 160;
  const w = Math.min(4096, Math.max(256, Math.ceil(totalW + padX * 2)));
  const h = Math.min(1024, Math.max(128, Math.ceil(pxSize * 1.28 + padY * 2)));

  const tex = makeCanvas(w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (shadowBlur > 0) {
      ctx.shadowBlur = shadowBlur;
      ctx.shadowColor = shadowColor;
    }
    ctx.fillStyle = color;
    let cx = (w - totalW) * 0.5;
    const cy = h * 0.52;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cx, cy);
      cx += widths[i] + letterSpacing;
    }
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 16;
  return { tex, aspect: w / h };
}

// 어두운 슬레이트/브러시드 메탈 건축 안내 사인 (과장된 네온 박스 제거)
export function makeArchitecturalPlaqueTexture(text, subText = '', w = 1400, h = 190) {
  return makeCanvas(w, h, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#161b24');
    g.addColorStop(1, '#0e1218');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c4a86e';
    ctx.fillRect(0, 0, w, 4);
    ctx.fillRect(0, h - 4, w, 4);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = `700 ${Math.floor(h * 0.36)}px "Helvetica Neue", Arial, system-ui, sans-serif`;
    ctx.fillText(text, w / 2, subText ? h * 0.40 : h * 0.52);
    if (subText) {
      ctx.fillStyle = '#d4bd8d';
      ctx.font = `600 ${Math.floor(h * 0.17)}px "Helvetica Neue", Arial, system-ui, sans-serif`;
      ctx.fillText(subText, w / 2, h * 0.72);
    }
  });
}

export function makeEmblemTexture() {
  return makeCanvas(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.moveTo(256, 32);
    ctx.lineTo(436, 98);
    ctx.quadraticCurveTo(432, 340, 256, 476);
    ctx.quadraticCurveTo(80, 340, 76, 98);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 30, 0, 480);
    grad.addColorStop(0, '#0c4bd6');
    grad.addColorStop(1, '#001e6b');
    ctx.fillStyle = grad; ctx.fill();
    ctx.lineWidth = 14; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = '#f0c451'; ctx.stroke();

    ctx.strokeStyle = 'rgba(240,196,81,0.85)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(256, 244, 128, Math.PI * 0.78, Math.PI * 1.22); ctx.stroke();
    ctx.beginPath(); ctx.arc(256, 244, 128, -Math.PI * 0.22, Math.PI * 0.22); ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(202, 348); ctx.lineTo(202, 232); ctx.lineTo(222, 224);
    ctx.lineTo(222, 178); ctx.lineTo(256, 132); ctx.lineTo(290, 178);
    ctx.lineTo(290, 224); ctx.lineTo(310, 232); ctx.lineTo(310, 348);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#002c88';
    ctx.fillRect(244, 294, 24, 54);
    ctx.beginPath(); ctx.arc(256, 294, 12, Math.PI, 0); ctx.fill();
    ctx.fillRect(244, 210, 24, 22);
    ctx.fillStyle = '#f0c451';
    ctx.fillRect(114, 366, 284, 46);
    ctx.strokeStyle = '#001e6b'; ctx.lineWidth = 4;
    ctx.strokeRect(114, 366, 284, 46);
    ctx.fillStyle = '#001e6b';
    ctx.font = 'bold 31px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('EVERTON · 1878', 256, 390);
    ctx.fillStyle = '#f0c451';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('EST. 1878', 256, 102);
  });
}

export function makePitchTexture() {
  const rand = seededRand(909);
  return makeCanvas(2048, 1360, (ctx, w, h) => {
    const padX = w * (5.5 / 116);
    const padY = h * (4.5 / 77);
    const pw = w - padX * 2;
    const ph = h - padY * 2;
    ctx.fillStyle = '#1e6e2e'; ctx.fillRect(0, 0, w, h);
    const stripes = 18, sw = pw / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#278839' : '#1f742f';
      ctx.fillRect(padX + i * sw, padY, sw + 0.5, ph);
    }
    for (let k = 0; k < 22000; k++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    const sx = pw / 105, sy = ph / 68;
    ctx.strokeStyle = 'rgba(248, 252, 255, 0.94)';
    ctx.fillStyle = 'rgba(248, 252, 255, 0.94)';
    ctx.lineWidth = Math.max(4, sx * 0.16);
    ctx.strokeRect(padX, padY, pw, ph);
    ctx.beginPath(); ctx.moveTo(w / 2, padY); ctx.lineTo(w / 2, padY + ph); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 9.15 * sx, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 0.35 * sx, 0, Math.PI * 2); ctx.fill();
    const penW = 16.5 * sx, penH = 40.32 * sy, goalW = 5.5 * sx, goalH = 18.32 * sy, spotOff = 11 * sx;
    ctx.strokeRect(padX, h / 2 - penH / 2, penW, penH);
    ctx.strokeRect(padX, h / 2 - goalH / 2, goalW, goalH);
    ctx.beginPath(); ctx.arc(padX + spotOff, h / 2, 0.3 * sx, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(padX + spotOff, h / 2, 9.15 * sx, -0.92, 0.92); ctx.stroke();
    ctx.strokeRect(padX + pw - penW, h / 2 - penH / 2, penW, penH);
    ctx.strokeRect(padX + pw - goalW, h / 2 - goalH / 2, goalW, goalH);
    ctx.beginPath(); ctx.arc(padX + pw - spotOff, h / 2, 0.3 * sx, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(padX + pw - spotOff, h / 2, 9.15 * sx, Math.PI - 0.92, Math.PI + 0.92); ctx.stroke();
  });
}

export function makeGoalNetTexture() {
  const t = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 2);
  return t;
}

export function makeSignTexture(text, subText = '', bg = '#0b1830', fg = '#f8fafc', accent = '#d4b46f', w = 1024, h = 220) {
  return makeCanvas(w, h, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, bg);
    g.addColorStop(1, '#060c1b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (subText) {
      ctx.font = `800 ${Math.floor(h * 0.34)}px "Helvetica Neue", Arial, system-ui, sans-serif`;
      ctx.fillText(text, w / 2, h * 0.40);
      ctx.fillStyle = accent;
      ctx.font = `600 ${Math.floor(h * 0.18)}px "Helvetica Neue", Arial, system-ui, sans-serif`;
      ctx.fillText(subText, w / 2, h * 0.72);
    } else {
      ctx.font = `800 ${Math.floor(h * 0.42)}px "Helvetica Neue", Arial, system-ui, sans-serif`;
      ctx.fillText(text, w / 2, h * 0.52);
    }
  });
}

export function makeFloorArrowTexture() {
  return makeCanvas(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(0,40,120,0.92)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0c451';
    ctx.font = 'bold 48px "Helvetica Neue", system-ui, sans-serif';
    ctx.fillText('▲ PITCH & LOCKER ROOM', w / 2, 120);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px "Helvetica Neue", system-ui, sans-serif';
    ctx.fillText('◀ OFFICIAL FAN SHOP          HERITAGE MUSEUM ▶', w / 2, 310);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 32px "Helvetica Neue", system-ui, sans-serif';
    ctx.fillText('WEST CONCOURSE                           EAST CONCOURSE', w / 2, 395);
  });
}

export function makeLedStripTexture() {
  const t = makeCanvas(2048, 128, (ctx, w, h) => {
    ctx.fillStyle = '#002c8f'; ctx.fillRect(0, 0, w, h);
    const phrases = ['HILL DICKINSON STADIUM', 'EVERTON FC', 'HILL DICKINSON STADIUM', 'NIL SATIS NISI OPTIMUM', 'EVERTON FC · 1878'];
    const seg = w / phrases.length;
    ctx.font = '900 40px "Helvetica Neue", Arial, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    phrases.forEach((p, i) => {
      if (i % 2 === 1) { ctx.fillStyle = '#0a46c8'; ctx.fillRect(i * seg, 0, seg, h); }
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(p, i * seg + seg / 2, h / 2);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(i * seg, 0, 2, h);
    });
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function makeWaterTexture() {
  const rand = seededRand(777);
  const t = makeDataCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      const y = rand() * h;
      const amp = 3 + rand() * 5;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(20,20,20,0.26)';
      ctx.lineWidth = 2 + rand() * 4;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const wy = y + Math.sin((x / w) * Math.PI * 2 * (1 + (i % 3))) * amp;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 9);
  return t;
}

export function makeSkylineWindowTexture() {
  const rand = seededRand(303);
  const t = makeCanvas(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, w, h);
    for (let y = 10; y < h - 10; y += 22) {
      for (let x = 10; x < w - 10; x += 24) {
        const lit = rand() > 0.42;
        if (lit) {
          ctx.fillStyle = rand() > 0.25 ? '#ffe49d' : '#a9d3ff';
          ctx.fillRect(x, y, 13, 12);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x, y, 13, 12);
        }
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function makeWoodFloorTexture(dark = false) {
  const rand = seededRand(dark ? 55 : 88);
  const t = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = dark ? '#3a2b20' : '#a6825c';
    ctx.fillRect(0, 0, w, h);
    const rows = 12, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 90;
      for (let c = -1; c < 4; c++) {
        const v = (rand() - 0.5) * 26;
        const rr = Math.floor((dark ? 66 : 158) + v);
        const gg = Math.floor((dark ? 48 : 122) + v * 0.8);
        const bb = Math.floor((dark ? 36 : 86) + v * 0.6);
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        ctx.fillRect(c * 170 + off + 1, r * rh + 1, 168, rh - 2);
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 3);
  return t;
}

export function makeMarbleTileTexture(base = '#e8edf4', line = '#cbd5e1') {
  const t = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = line; ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 128, 128); ctx.strokeRect(128, 0, 128, 128);
    ctx.strokeRect(0, 128, 128, 128); ctx.strokeRect(128, 128, 128, 128);
    ctx.strokeStyle = 'rgba(0,51,153,0.06)';
    ctx.beginPath(); ctx.moveTo(10, 40); ctx.lineTo(120, 88); ctx.moveTo(140, 200); ctx.lineTo(240, 140); ctx.stroke();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 4);
  return t;
}

let _crestImg = null, _crestReady = false;
const _crestWaiters = [];
function withCrest(cb) {
  if (_crestReady) return cb(_crestImg);
  _crestWaiters.push(cb);
  if (_crestImg) return;
  _crestImg = new Image();
  _crestImg.onload = () => { _crestReady = true; _crestWaiters.splice(0).forEach(f => f(_crestImg)); };
  _crestImg.onerror = () => { _crestWaiters.length = 0; };
  _crestImg.src = './assets/textures/crest.png';
}

export function makeJerseyFrontTexture(body = '#0038a8', trim = '#ffffff') {
  const tex = makeJerseyFrontTextureBase(body, trim);
  withCrest((img) => {
    const ctx = tex.image.getContext('2d');
    const sz = 58;
    ctx.clearRect(178 - sz / 2 - 2, 92 - sz / 2 - 2, sz + 4, sz + 4);
    ctx.fillStyle = body; ctx.fillRect(178 - sz / 2 - 2, 92 - sz / 2 - 2, sz + 4, sz + 4);
    ctx.drawImage(img, 178 - sz / 2, 92 - sz / 2, sz, sz);
    tex.needsUpdate = true;
  });
  return tex;
}

function makeJerseyFrontTextureBase(body = '#0038a8', trim = '#ffffff') {
  return makeCanvas(256, 320, (ctx, w, h) => {
    ctx.fillStyle = body; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 6;
    for (let i = -h; i < w + h; i += 24) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 120, h); ctx.stroke();
    }
    ctx.fillStyle = trim;
    ctx.fillRect(72, 0, 112, 22);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(96, 0); ctx.lineTo(128, 42); ctx.lineTo(160, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0c4bd6';
    ctx.beginPath(); ctx.arc(178, 92, 24, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#f0c451'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('EFC', 178, 97);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText('HILL DICKINSON', 128, 178);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(240,196,81,0.95)';
    ctx.fillText('EST. 1878', 128, 204);
  });
}

export function makeJerseyBackTexture(name, number, body = '#0038a8', trim = '#ffffff') {
  return makeCanvas(256, 320, (ctx, w, h) => {
    ctx.fillStyle = body; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = trim; ctx.fillRect(70, 0, 116, 16);
    ctx.fillStyle = trim;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fontSz = name.length > 8 ? 28 : 34;
    ctx.font = `900 ${fontSz}px system-ui, sans-serif`;
    ctx.fillText(name.toUpperCase(), 128, 72);
    ctx.font = '900 132px system-ui, sans-serif';
    ctx.fillText(String(number), 128, 186);
    ctx.fillStyle = 'rgba(240,196,81,0.9)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('NSNO', 128, 286);
  });
}

export function makeFaceTexture(skin, hairColor, beard = false) {
  return makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = skin; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(220,100,90,0.16)';
    ctx.beginPath(); ctx.arc(72, 148, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(184, 148, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hairColor;
    ctx.fillRect(62, 86, 46, 10); ctx.fillRect(148, 86, 46, 10);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(85, 114, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(171, 114, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(85, 114, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(171, 114, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,40,0.45)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(128, 118); ctx.lineTo(122, 152); ctx.lineTo(136, 156); ctx.stroke();
    if (beard) {
      ctx.fillStyle = hairColor; ctx.globalAlpha = 0.48;
      ctx.beginPath(); ctx.ellipse(128, 206, 72, 46, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#7c3f34'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(128, 174, 28, 0.2, Math.PI - 0.2); ctx.stroke();
  });
}

export function makeTacticsBoardTexture() {
  return makeCanvas(1024, 640, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#1e7c34'; ctx.fillRect(42, 72, 620, 480);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.strokeRect(52, 82, 600, 460);
    ctx.beginPath(); ctx.moveTo(352, 82); ctx.lineTo(352, 542); ctx.stroke();
    ctx.beginPath(); ctx.arc(352, 312, 65, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(52, 192, 95, 240); ctx.strokeRect(557, 192, 95, 240);
    const pts = [[85,312,'1'],[195,140,'3'],[185,250,'5'],[185,375,'6'],[195,485,'23'],
                 [315,245,'4'],[315,380,'8'],[445,170,'11'],[435,312,'17'],[445,455,'7'],[555,312,'9']];
    pts.forEach(([px, py, num]) => {
      ctx.fillStyle = '#003399'; ctx.beginPath(); ctx.arc(px, py, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f0c451'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(num, px, py);
    });
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5; ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.moveTo(215, 140); ctx.lineTo(410, 125); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(455, 312); ctx.lineTo(540, 312); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#002b80'; ctx.font = '900 34px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('MATCHDAY PLAN — 4-2-3-1', 42, 46);
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('KEY TACTICS', 698, 120);
    ctx.font = '600 21px system-ui, sans-serif';
    const notes = ['• High Press Front 4', '• Baines Overlap Left', '• Cahill Late Box Run', '• Big Dunc Aerial Target', '• Compact Back 4 Line', '• Fast Transition Play', '• Set-Piece Discipline'];
    notes.forEach((n, i) => ctx.fillText(n, 695, 178 + i * 52));
  });
}

export function makeTimelineTexture(year, title, bodyLines, color = '#0038a8') {
  return makeCanvas(640, 420, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0f1b38'); g.addColorStop(1, '#060c1f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, 14);
    ctx.strokeStyle = 'rgba(240,196,81,0.55)'; ctx.lineWidth = 4; ctx.strokeRect(16, 26, w - 32, h - 42);
    ctx.fillStyle = '#f0c451'; ctx.font = '900 66px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(year, 42, 108);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(title, 42, 162);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '600 22px system-ui, sans-serif';
    bodyLines.forEach((ln, i) => ctx.fillText(ln, 42, 224 + i * 40));
  });
}

export function makeFrameArtTexture(title, sub, hue = '#003399') {
  return makeCanvas(512, 340, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, hue); g.addColorStop(1, '#07122b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.ellipse(256, 220, 200, 95, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#f0c451'; ctx.lineWidth = 5; ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = '900 34px system-ui, sans-serif'; ctx.fillText(title, 256, 152);
    ctx.fillStyle = '#f0c451'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillText(sub, 256, 200);
  });
}

export function makeNameplateSprite(text, color = '#60a5fa') {
  const tex = makeCanvas(512, 112, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(4, 14, 38, 0.84)';
    ctx.beginPath(); ctx.roundRect(14, 16, w - 28, h - 32, 40); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = color; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
  });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.9, 0.64, 1);
  return sp;
}

export function makeFootballTexture() {
  return makeCanvas(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    for (let y = 16; y < h; y += 38) {
      for (let x = 16; x < w; x += 48) {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const px = x + ((y % 76 === 16) ? 0 : 24) + Math.cos(a) * 12;
          const py = y + Math.sin(a) * 12;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.strokeStyle = '#003399'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  });
}

// 외부 이미지(assets/textures/*.png)가 있으면 교체하고 없으면 내장 캔버스 텍스처를 유지한다.
export function loadTextureWithFallback(url, fallbackTex, opts = {}) {
  if (!url || !THREE.TextureLoader) return fallbackTex;
  const wrapS = opts.wrapS ?? THREE.RepeatWrapping;
  const wrapT = opts.wrapT ?? THREE.RepeatWrapping;
  fallbackTex.wrapS = wrapS;
  fallbackTex.wrapT = wrapT;
  if (opts.repeat) fallbackTex.repeat.set(opts.repeat[0], opts.repeat[1]);
  if (opts.colorSpace) fallbackTex.colorSpace = opts.colorSpace;

  new THREE.TextureLoader().load(
    url,
    (loaded) => {
      fallbackTex.dispose();
      fallbackTex.image = loaded.image;
      fallbackTex.needsUpdate = true;
    },
    undefined,
    () => { /* 파일 없음: 내장 텍스처 유지 */ }
  );
  return fallbackTex;
}
