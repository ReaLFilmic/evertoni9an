import * as THREE from 'three';
import { seededRand } from './textures.js';

// === SECTION: PHOTOREAL PROCEDURAL TEXTURES (v3) ===
// 브램리 무어 도크(Hill Dickinson Stadium) 레퍼런스 기반 PBR 텍스처 생성기.
// 모든 타일링 텍스처는 wrapSeamless + Sobel 노말맵 + 물리 기반 roughness/emissive 맵을 함께 생성한다.

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function tileNoise(w, h, baseFreq = 4, octaves = 5, seed = 1) {
  const rand = seededRand(seed);
  const out = new Float32Array(w * h);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const f = Math.max(1, Math.round(baseFreq * 2 ** o));
    const grid = new Float32Array(f * f);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();
    for (let y = 0; y < h; y++) {
      const gy = (y / h) * f, y0 = Math.floor(gy), ty = gy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const ya = y0 % f, yb = (y0 + 1) % f;
      for (let x = 0; x < w; x++) {
        const gx = (x / w) * f, x0 = Math.floor(gx), tx = gx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const xa = x0 % f, xb = (x0 + 1) % f;
        const a = grid[ya * f + xa], b = grid[ya * f + xb];
        const c = grid[yb * f + xa], d = grid[yb * f + xb];
        out[y * w + x] += amp * (a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy);
      }
    }
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

export function heightToNormalTexture(height, w, h, strength = 2.0) {
  const c = canvasOf(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const H = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
      const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
      let nx = -dx * strength, ny = dy * strength, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function toTexture(canvas, srgb = true, aniso = 8) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

// ---------- Liverpool Waterfront Brick PBR (레퍼런스 실물 색감: 깊고 차분한 적갈색 벽돌 + 빗물 웨더링 + 라임 모르타르) ----------
export function makeDockBrickPBR() {
  const S = 1024;
  const rand = seededRand(1883);
  const c = canvasOf(S, S), ctx = c.getContext('2d');
  const hc = canvasOf(S, S), hctx = hc.getContext('2d');
  const rc = canvasOf(S, S), rctx = rc.getContext('2d');

  // 모르타르 베이스 (짙고 따뜻한 석회 회색 — 리버풀 도크 벽돌과 조화)
  ctx.fillStyle = '#5c524b'; ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#1d1d1d'; hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#f2f2f2'; rctx.fillRect(0, 0, S, S); // 모르타르는 매우 거침 (0.95)

  const rows = 32, cols = 12;
  const bh = S / rows, bw = S / cols;
  const palette = [
    [122, 62, 46], [110, 56, 42], [134, 70, 52], [96, 49, 39],
    [128, 66, 49], [102, 54, 44], [142, 77, 56], [82, 45, 38], // clinker dark brick
  ];

  // 벽돌 개별 렌더링 (Flemish/Stretcher 교차 패턴 + 엣지 미세 라운딩)
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const baseCol = palette[Math.floor(rand() * palette.length)];
      const j = (rand() - 0.5) * 16;
      const cr = Math.max(40, Math.min(200, Math.round(baseCol[0] + j)));
      const cg = Math.max(25, Math.min(140, Math.round(baseCol[1] + j * 0.65)));
      const cb = Math.max(22, Math.min(120, Math.round(baseCol[2] + j * 0.5)));

      const gapX = 3.2 + (rand() - 0.5) * 0.6;
      const gapY = 3.0 + (rand() - 0.5) * 0.5;
      const bx = col * bw + off + gapX * 0.5;
      const by = r * bh + gapY * 0.5;
      const w = bw - gapX;
      const h = bh - gapY;
      const depth = Math.round(158 + rand() * 72);
      const rough = Math.round(190 + rand() * 48); // 0.74..0.93

      for (const ox of [0, -S, S]) {
        const px = bx + ox;
        if (px + w < -4 || px > S + 4) continue;
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.beginPath(); ctx.roundRect(px, by, w, h, 2.2); ctx.fill();

        // 표면 가마 번트 얼룩 및 미세 질감
        for (let k = 0; k < 5; k++) {
          ctx.fillStyle = rand() > 0.48 ? `rgba(26,12,8,${0.06 + rand() * 0.14})` : `rgba(205,155,125,${0.03 + rand() * 0.06})`;
          ctx.fillRect(px + rand() * w * 0.75, by + rand() * h * 0.7, w * (0.18 + rand() * 0.35), h * (0.2 + rand() * 0.45));
        }
        // 상단 엣지 하이라이트 / 하단 미세 그림자
        ctx.fillStyle = 'rgba(255,220,190,0.06)';
        ctx.fillRect(px + 2, by, w - 4, 2);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(px + 2, by + h - 2.2, w - 4, 2.2);

        hctx.fillStyle = `rgb(${depth},${depth},${depth})`;
        hctx.beginPath(); hctx.roundRect(px, by, w, h, 2.5); hctx.fill();

        rctx.fillStyle = `rgb(${rough},${rough},${rough})`;
        rctx.beginPath(); rctx.roundRect(px, by, w, h, 2.0); rctx.fill();
      }
    }
  }

  // 거대 스케일 색 얼룩 + 수직 빗물/해풍 웨더링
  const weather = tileNoise(256, 256, 3, 5, 19);
  const streak = tileNoise(256, 64, 14, 3, 27);
  const cd = ctx.getImageData(0, 0, S, S);
  const hd = hctx.getImageData(0, 0, S, S);
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    const wy = Math.floor(y / 4);
    const sy = Math.floor(y / 16);
    for (let x = 0; x < S; x++) {
      const wx = Math.floor(x / 4);
      const wn = weather[wy * 256 + wx];
      const st = streak[sy * 256 + wx];
      const mul = 0.84 + wn * 0.24 - Math.max(0, st - 0.56) * 0.22;
      const idx = (y * S + x) * 4;
      cd.data[idx] = Math.max(0, Math.min(255, cd.data[idx] * mul));
      cd.data[idx + 1] = Math.max(0, Math.min(255, cd.data[idx + 1] * mul));
      cd.data[idx + 2] = Math.max(0, Math.min(255, cd.data[idx + 2] * mul));
      height[y * S + x] = (hd.data[idx] / 255) * 0.85 + wn * 0.15;
    }
  }
  ctx.putImageData(cd, 0, 0);

  const albedo = toTexture(c, true, 16);
  const normal = heightToNormalTexture(height, S, S, 2.7);
  const roughness = toTexture(rc, false, 8);
  albedo.repeat.set(4, 2);
  normal.repeat.set(4, 2);
  roughness.repeat.set(4, 2);
  return { albedo, normal, roughness };
}

// ---------- Dark Granite Ashlar Plinth / Dock Wall PBR ----------
export function makeDarkGranitePBR() {
  const S = 512;
  const rand = seededRand(1879);
  const c = canvasOf(S, S), ctx = c.getContext('2d');
  const hc = canvasOf(S, S), hctx = hc.getContext('2d');
  const rc = canvasOf(S, S), rctx = rc.getContext('2d');
  ctx.fillStyle = '#1b1f25'; ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#121212'; hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#eaeaea'; rctx.fillRect(0, 0, S, S);

  const rows = 8, cols = 4;
  const bh = S / rows, bw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const tone = 42 + Math.floor(rand() * 26);
      const warm = Math.floor((rand() - 0.35) * 8);
      const x = col * bw + off + 3, y = r * bh + 3;
      const w = bw - 6, h = bh - 6;
      const d = 140 + Math.floor(rand() * 75);
      const rg = 172 + Math.floor(rand() * 52);
      for (const ox of [0, -S, S]) {
        const px = x + ox;
        if (px + w < -4 || px > S + 4) continue;
        ctx.fillStyle = `rgb(${tone + warm},${tone + 2},${tone + 6})`;
        ctx.beginPath(); ctx.roundRect(px, y, w, h, 3); ctx.fill();
        for (let k = 0; k < 28; k++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(220,225,235,0.06)' : 'rgba(0,0,0,0.14)';
          ctx.fillRect(px + rand() * w, y + rand() * h, 2 + rand() * 5, 2 + rand() * 3);
        }
        hctx.fillStyle = `rgb(${d},${d},${d})`;
        hctx.beginPath(); hctx.roundRect(px, y, w, h, 3); hctx.fill();
        rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
        rctx.beginPath(); rctx.roundRect(px, y, w, h, 3); rctx.fill();
      }
    }
  }
  const n = tileNoise(S, S, 6, 4, 61);
  const cd = ctx.getImageData(0, 0, S, S);
  const hd = hctx.getImageData(0, 0, S, S);
  const height = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const v = 0.85 + n[i] * 0.28;
    cd.data[i * 4] = Math.min(255, cd.data[i * 4] * v);
    cd.data[i * 4 + 1] = Math.min(255, cd.data[i * 4 + 1] * v);
    cd.data[i * 4 + 2] = Math.min(255, cd.data[i * 4 + 2] * v);
    height[i] = (hd.data[i * 4] / 255) * 0.8 + n[i] * 0.2;
  }
  ctx.putImageData(cd, 0, 0);
  const albedo = toTexture(c, true, 16);
  const normal = heightToNormalTexture(height, S, S, 2.5);
  const roughness = toTexture(rc, false, 8);
  albedo.repeat.set(8, 2); normal.repeat.set(8, 2); roughness.repeat.set(8, 2);
  return { albedo, normal, roughness };
}

// ---------- Tall Dark-Mullioned Curtain Wall Glass PBR (레퍼런스 사진: 따뜻한 호스피탈리티 실내 조명 비침) ----------
export function makeCurtainWallGlassPBR() {
  const W = 512, H = 1024;
  const rand = seededRand(2025);
  const c = canvasOf(W, H), ctx = c.getContext('2d');
  const e = canvasOf(W, H), ectx = e.getContext('2d');
  const r = canvasOf(W, H), rctx = r.getContext('2d');

  // 어두운 알루미늄 프레임
  ctx.fillStyle = '#141921'; ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#686868'; rctx.fillRect(0, 0, W, H); // 멀리언 반무광

  const cols = 4, rows = 8;
  const cw = W / cols, rh = H / rows;
  for (let row = 0; row < rows; row++) {
    const floorLit = row >= 2 && row <= 6; // 중간층 호스피탈리티/로비 조명
    for (let col = 0; col < cols; col++) {
      const px = col * cw + 6, py = row * rh + 6;
      const pw = cw - 12, ph = rh - 12;
      const g = ctx.createLinearGradient(px, py, px, py + ph);
      g.addColorStop(0, '#2a3a4c');
      g.addColorStop(0.45, '#192433');
      g.addColorStop(1, '#101620');
      ctx.fillStyle = g; ctx.fillRect(px, py, pw, ph);

      // 유리 반사 하이라이트
      ctx.fillStyle = 'rgba(180,210,240,0.08)';
      ctx.fillRect(px, py, pw, ph * 0.25);

      // 유리 표면은 매끄럽고 반사적
      rctx.fillStyle = '#141414';
      rctx.fillRect(px, py, pw, ph);

      // 내부 실루엣 & 따뜻한 조명 (석양/야간에 은은히 빛남)
      if ((floorLit && rand() > 0.28) || (row === rows - 1 && rand() > 0.15)) {
        const warm = rand() > 0.18;
        const lum = 0.45 + rand() * 0.5;
        const eg = ectx.createLinearGradient(px, py, px, py + ph);
        if (warm) {
          eg.addColorStop(0, `rgba(255,212,135,${lum})`);
          eg.addColorStop(0.7, `rgba(220,162,82,${lum * 0.72})`);
          eg.addColorStop(1, `rgba(85,55,28,${lum * 0.35})`);
        } else {
          eg.addColorStop(0, `rgba(215,232,255,${lum * 0.75})`);
          eg.addColorStop(1, `rgba(90,120,165,${lum * 0.25})`);
        }
        ectx.fillStyle = eg; ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
        // 천장 다운라이트 줄 & 실내 기둥 실루엣
        ectx.fillStyle = 'rgba(20,16,14,0.45)';
        ectx.fillRect(px + pw * (0.2 + rand() * 0.5), py + ph * 0.35, 10, ph * 0.65);
        ectx.fillStyle = 'rgba(255,244,214,0.9)';
        ectx.fillRect(px + 12, py + 6, pw - 24, 5);
      }
    }
    // 층간 스팬드럴(불투명 띠)
    ctx.fillStyle = '#0f1319';
    ctx.fillRect(0, row * rh, W, 10);
    rctx.fillStyle = '#777777';
    rctx.fillRect(0, row * rh, W, 10);
  }
  const map = toTexture(c, true, 16);
  const emissiveMap = toTexture(e, true, 8);
  const roughnessMap = toTexture(r, false, 8);
  return { map, emissiveMap, roughnessMap };
}

// ---------- Perforated Translucent Inner Roof Band (인테리어 레퍼런스 사진: 트러스 안쪽 반투명 폴리카보네이트 밴드) ----------
export function makePolycarbonateBand() {
  const S = 512;
  const c = canvasOf(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(215, 226, 238, 0.55)'; ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 32) {
    ctx.fillStyle = 'rgba(42, 52, 68, 0.72)'; ctx.fillRect(x, 0, 3, S);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'; ctx.fillRect(x + 3, 0, 4, S);
  }
  for (let y = 0; y < S; y += 64) {
    ctx.fillStyle = 'rgba(48, 58, 74, 0.65)'; ctx.fillRect(0, y, S, 4);
  }
  const t = toTexture(c, true, 8);
  t.repeat.set(14, 1);
  return t;
}

// ---------- Grass ----------
export function makeGrassDetail() {
  const S = 512;
  const rand = seededRand(4242);
  const c = canvasOf(S, S);
  const ctx = c.getContext('2d');
  const hc = canvasOf(S, S);
  const hctx = hc.getContext('2d');
  ctx.fillStyle = '#6a6a5c'; ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#404040'; hctx.fillRect(0, 0, S, S);
  const lowFreq = tileNoise(S, S, 3, 4, 17);
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const v = 0.78 + (lowFreq[i] - 0.5) * 0.5;
    img.data[i * 4] = 100 * v; img.data[i * 4 + 1] = 108 * v; img.data[i * 4 + 2] = 90 * v;
  }
  ctx.putImageData(img, 0, 0);

  const blade = (x, y, ang, len, wid, shade) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const px = x + ox, py = y + oy;
      if (px < -40 || px > S + 40 || py < -40 || py > S + 40) continue;
      const ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len;
      const g = Math.floor(90 + shade * 120);
      ctx.strokeStyle = `rgba(${g * 0.92},${g},${g * 0.72},0.85)`;
      ctx.lineWidth = wid; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke();
      const hh = Math.floor(70 + shade * 170);
      hctx.strokeStyle = `rgba(${hh},${hh},${hh},0.9)`; hctx.lineWidth = wid; hctx.lineCap = 'round';
      hctx.beginPath(); hctx.moveTo(px, py); hctx.lineTo(ex, ey); hctx.stroke();
    }
  };
  for (let i = 0; i < 16000; i++) {
    const ang = -Math.PI / 2 + (rand() - 0.5) * 1.5;
    blade(rand() * S, rand() * S, ang, 7 + rand() * 15, 0.8 + rand() * 1.5, rand());
  }
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = `rgba(20,24,12,${0.12 + rand() * 0.2})`;
    ctx.beginPath(); ctx.arc(rand() * S, rand() * S, 0.8 + rand() * 1.6, 0, Math.PI * 2); ctx.fill();
  }
  const hd = hctx.getImageData(0, 0, S, S).data;
  const height = new Float32Array(S * S);
  let mean = 0;
  const cd = ctx.getImageData(0, 0, S, S).data;
  for (let i = 0; i < S * S; i++) {
    height[i] = hd[i * 4] / 255;
    mean += (cd[i * 4] * 0.3 + cd[i * 4 + 1] * 0.59 + cd[i * 4 + 2] * 0.11) / 255;
  }
  mean /= S * S;
  const albedo = toTexture(c, true, 16);
  const normal = heightToNormalTexture(height, S, S, 2.4);
  return { albedo, normal, gain: 1 / mean, height };
}

export function makeGrassMacro() {
  const S = 256;
  const n = tileNoise(S, S, 3, 5, 99);
  const n2 = tileNoise(S, S, 7, 3, 7);
  const c = canvasOf(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  let mean = 0;
  for (let i = 0; i < S * S; i++) {
    const v = 0.62 + (n[i] - 0.5) * 0.55 + (n2[i] - 0.5) * 0.18;
    mean += v;
    const g = Math.max(0, Math.min(1, v));
    img.data[i * 4] = g * 255 * 0.98; img.data[i * 4 + 1] = g * 255; img.data[i * 4 + 2] = g * 255 * 0.92; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { tex: toTexture(c, true, 4), gain: 1 / (mean / (S * S)) };
}

export function makePitchMow() {
  const W = 4096, H = 2720;
  const rand = seededRand(2026);
  const c = canvasOf(W, H);
  const ctx = c.getContext('2d');
  const padX = W * (5.5 / 116), padY = H * (4.5 / 77);
  const pw = W - padX * 2, ph = H - padY * 2;
  const sx = pw / 105, sy = ph / 68;

  ctx.fillStyle = '#2f7a34'; ctx.fillRect(0, 0, W, H);
  const n = tileNoise(256, 170, 3, 4, 5);
  const tmp = canvasOf(256, 170); const tctx = tmp.getContext('2d'); const ti = tctx.createImageData(256, 170);
  for (let i = 0; i < n.length; i++) {
    const v = (n[i] - 0.5) * 2;
    ti.data[i * 4] = v > 0 ? 255 : 0; ti.data[i * 4 + 1] = v > 0 ? 255 : 0; ti.data[i * 4 + 2] = v > 0 ? 230 : 0; ti.data[i * 4 + 3] = Math.abs(v) * 34;
  }
  tctx.putImageData(ti, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(tmp, 0, 0, W, H);

  const stripes = 18, sw = pw / stripes;
  for (let i = 0; i < stripes; i++) {
    const light = i % 2 === 0;
    ctx.fillStyle = light ? 'rgba(190,255,120,0.11)' : 'rgba(0,30,0,0.17)';
    ctx.fillRect(padX + i * sw, padY - 40, sw + 1, ph + 80);
  }
  // 미세 가로 크로스 모잉(인테리어 레퍼런스의 격자 잔디 결)
  const crossRows = 12, ch = ph / crossRows;
  for (let j = 0; j < crossRows; j++) {
    ctx.fillStyle = j % 2 === 0 ? 'rgba(220,255,180,0.035)' : 'rgba(0,25,0,0.04)';
    ctx.fillRect(padX, padY + j * ch, pw, ch + 1);
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 9.15 * sx, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(0,30,0,0.07)'; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  ctx.fillStyle = 'rgba(10,30,5,0.12)';
  ctx.fillRect(0, 0, W, padY - 20); ctx.fillRect(0, H - padY + 20, W, padY);
  ctx.fillRect(0, 0, padX - 20, H); ctx.fillRect(W - padX + 20, 0, padX, H);

  const wear = (x, y, rx, ry, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    g.addColorStop(0, `rgba(120,96,58,${alpha})`); g.addColorStop(0.6, `rgba(100,100,50,${alpha * 0.45})`); g.addColorStop(1, 'rgba(100,100,50,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  };
  wear(padX + 2.5 * sx, H / 2, 5 * sx, 9 * sx, 0.36); wear(padX + pw - 2.5 * sx, H / 2, 5 * sx, 9 * sx, 0.36);
  wear(padX + 11 * sx, H / 2, 1.6 * sx, 1.6 * sx, 0.38); wear(padX + pw - 11 * sx, H / 2, 1.6 * sx, 1.6 * sx, 0.38);
  wear(W / 2, H / 2, 2 * sx, 2 * sx, 0.25);
  for (let i = 0; i < 26; i++) wear(padX + rand() * pw, padY + rand() * ph, (2 + rand() * 5) * sx, (2 + rand() * 4) * sx, 0.05 + rand() * 0.07);

  const lw = Math.max(5, 0.12 * sx);
  ctx.strokeStyle = 'rgba(245,250,245,0.93)'; ctx.fillStyle = 'rgba(245,250,245,0.93)';
  ctx.lineWidth = lw; ctx.lineJoin = 'miter';
  ctx.strokeRect(padX, padY, pw, ph);
  ctx.beginPath(); ctx.moveTo(W / 2, padY); ctx.lineTo(W / 2, padY + ph); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 9.15 * sx, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 0.22 * sx, 0, Math.PI * 2); ctx.fill();
  const penW = 16.5 * sx, penH = 40.32 * sy, goalW = 5.5 * sx, goalH = 18.32 * sy, spotOff = 11 * sx;
  for (const side of [0, 1]) {
    const x0 = side ? padX + pw : padX, dir = side ? -1 : 1;
    ctx.strokeRect(side ? x0 - penW : x0, H / 2 - penH / 2, penW, penH);
    ctx.strokeRect(side ? x0 - goalW : x0, H / 2 - goalH / 2, goalW, goalH);
    ctx.beginPath(); ctx.arc(x0 + dir * spotOff, H / 2, 0.22 * sx, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    if (!side) ctx.arc(x0 + spotOff, H / 2, 9.15 * sx, -0.92, 0.92); else ctx.arc(x0 - spotOff, H / 2, 9.15 * sx, Math.PI - 0.92, Math.PI + 0.92);
    ctx.stroke();
  }
  const cr = 1.0 * sx;
  ctx.beginPath(); ctx.arc(padX, padY, cr, 0, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(padX + pw, padY, cr, Math.PI / 2, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(padX, padY + ph, cr, -Math.PI / 2, 0); ctx.stroke();
  ctx.beginPath(); ctx.arc(padX + pw, padY + ph, cr, Math.PI, Math.PI * 1.5); ctx.stroke();
  for (let i = 0; i < 60000; i++) {
    ctx.fillStyle = `rgba(40,110,40,${0.04 + rand() * 0.08})`;
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  const t = toTexture(c, true, 16);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function makeGrassMaterial() {
  const detail = makeGrassDetail();
  const macro = makeGrassMacro();
  const mow = makePitchMow();
  const repX = 116 / 1.15, repY = 77 / 1.15;
  detail.normal.repeat.set(repX, repY);
  const mat = new THREE.MeshPhysicalMaterial({
    map: mow, normalMap: detail.normal, normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.93, metalness: 0.0,
    sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color('#b7e08a'),
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = { value: detail.albedo };
    sh.uniforms.uMacro = { value: macro.tex };
    sh.uniforms.uGain = { value: detail.gain };
    sh.uniforms.uMacroGain = { value: macro.gain };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uDetail; uniform sampler2D uMacro; uniform float uGain; uniform float uMacroGain;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 gUv = vMapUv * vec2(${repX.toFixed(3)}, ${repY.toFixed(3)});
        vec3 d1 = texture2D(uDetail, gUv).rgb * uGain;
        vec3 d2 = texture2D(uDetail, gUv * 0.137 + vec2(0.31, 0.57)).rgb * uGain;
        vec3 mc = texture2D(uMacro, vMapUv * vec2(3.0, 2.0)).rgb * uMacroGain;
        diffuseColor.rgb *= mix(d1, d1 * d2, 0.35) * mc;`);
  };
  mat.customProgramCacheKey = () => 'grass-pbr-v1';
  return mat;
}

// ---------- Concrete / stone ----------
export function makeConcrete() {
  const S = 512;
  const n = tileNoise(S, S, 4, 6, 31);
  const n2 = tileNoise(S, S, 24, 3, 32);
  const rand = seededRand(55);
  const c = canvasOf(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const height = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const v = 0.70 + (n[i] - 0.5) * 0.24 + (n2[i] - 0.5) * 0.06;
    height[i] = n[i] * 0.75 + n2[i] * 0.25;
    img.data[i * 4] = v * 255; img.data[i * 4 + 1] = v * 252; img.data[i * 4 + 2] = v * 246; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(30,30,32,${0.08 + rand() * 0.14})`;
    ctx.beginPath(); ctx.arc(rand() * S, rand() * S, 0.5 + rand() * 1.1, 0, Math.PI * 2); ctx.fill();
  }
  const albedo = toTexture(c, true, 8);
  const normal = heightToNormalTexture(height, S, S, 0.55);
  return { albedo, normal };
}

export function makeSetts() {
  const S = 1024;
  const rand = seededRand(1851);
  const c = canvasOf(S, S);
  const ctx = c.getContext('2d');
  const hc = canvasOf(S, S);
  const hctx = hc.getContext('2d');
  ctx.fillStyle = '#252422'; ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#101010'; hctx.fillRect(0, 0, S, S);
  const cols = 10, rows = 22;
  const cw = S / cols, rh = S / rows;
  const palette = ['#787169', '#6b655e', '#847b73', '#605b56', '#72675f', '#807a74', '#58544f', '#897f76'];
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5;
    for (let cI = -1; cI <= cols; cI++) {
      const jitter = (rand() - 0.5) * 2.2;
      const x = cI * cw + off + 2.0 + jitter, y = r * rh + 1.8 + (rand() - 0.5) * 1.2;
      const w = cw - 4.0 + (rand() - 0.5) * 3, h = rh - 3.4;
      for (const ox of [0, -S, S]) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        const shade = 0.82 + rand() * 0.3;
        rr(x + ox, y, w, h, 5); ctx.fill();
        ctx.fillStyle = `rgba(${shade > 1 ? 255 : 0},${shade > 1 ? 255 : 0},${shade > 1 ? 255 : 0},${Math.abs(shade - 1) * 0.8})`;
        rr(x + ox, y, w, h, 5); ctx.fill();
        for (let k = 0; k < 14; k++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)';
          ctx.fillRect(x + ox + rand() * w, y + rand() * h, 2 + rand() * 4, 2 + rand() * 3);
        }
        hctx.fillStyle = `rgb(${150 + rand() * 60},${150 + rand() * 60},${150 + rand() * 60})`;
        hctx.beginPath(); hctx.roundRect(x + ox, y, w, h, 5); hctx.fill();
      }
    }
  }
  const hd = hctx.getImageData(0, 0, S, S).data;
  const height = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) height[i] = hd[i * 4] / 255;
  return { albedo: toTexture(c, true, 16), normal: heightToNormalTexture(height, S, S, 3.0) };
}

export function makeWorldMappedMaterial(params, albedoTex, normalTex, worldSize = 4) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.wMap = { value: albedoTex };
    sh.uniforms.wScale = { value: 1 / worldSize };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNor = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D wMap; uniform float wScale; varying vec3 vWPos; varying vec3 vWNor;')
      .replace('#include <map_fragment>', `
        vec3 bw = pow(abs(normalize(vWNor)), vec3(6.0)); bw /= (bw.x + bw.y + bw.z);
        vec3 tX = texture2D(wMap, vWPos.zy * wScale).rgb;
        vec3 tY = texture2D(wMap, vWPos.xz * wScale).rgb;
        vec3 tZ = texture2D(wMap, vWPos.xy * wScale).rgb;
        diffuseColor.rgb *= (tX * bw.x + tY * bw.y + tZ * bw.z) * 1.55;`);
  };
  m.customProgramCacheKey = () => `worldmap-${worldSize}`;
  return m;
}

export function makeWaterNormal() {
  const S = 512;
  const a = tileNoise(S, S, 6, 5, 71);
  const b = tileNoise(S, S, 14, 3, 72);
  const height = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) height[i] = a[i] * 0.7 + b[i] * 0.3;
  const t = heightToNormalTexture(height, S, S, 1.6);
  t.repeat.set(40, 26);
  return t;
}

export function makeFacadePair() {
  const W = 256, H = 512;
  const rand = seededRand(404);
  const a = canvasOf(W, H), ac = a.getContext('2d');
  const e = canvasOf(W, H), ec = e.getContext('2d');
  ac.fillStyle = '#c9c2b8'; ac.fillRect(0, 0, W, H);
  ec.fillStyle = '#000'; ec.fillRect(0, 0, W, H);
  const n = tileNoise(64, 128, 4, 4, 9);
  const id = ac.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = 0.9 + (n[Math.floor(y / 4) * 64 + Math.floor(x / 4)] - 0.5) * 0.25;
    const i = (y * W + x) * 4; id.data[i] *= v; id.data[i + 1] *= v; id.data[i + 2] *= v;
  }
  ac.putImageData(id, 0, 0);
  for (let y = 14; y < H - 14; y += 40) {
    for (let x = 12; x < W - 12; x += 26) {
      ac.fillStyle = '#2b3342'; ac.fillRect(x, y, 14, 24);
      ac.fillStyle = 'rgba(160,190,225,0.35)'; ac.fillRect(x, y, 14, 7);
      ac.fillStyle = 'rgba(0,0,0,0.25)'; ac.fillRect(x - 1, y + 24, 16, 2);
      if (rand() > 0.55) { ec.fillStyle = rand() > 0.2 ? '#ffd88a' : '#bcd8ff'; ec.fillRect(x, y, 14, 24); }
    }
  }
  return { map: toTexture(a, true, 8), emissive: toTexture(e, true, 8) };
}

// ---------- 스탠딩심 알루미늄 곡면 지붕 패널 (레퍼런스 사진: 매끈한 브러시드 실버 + 정밀 패널 조인트) ----------
export function makeRoofPanels() {
  const S = 1024;
  const rand = seededRand(808);
  const c = canvasOf(S, S), ctx = c.getContext('2d');
  const hc = canvasOf(S, S), hctx = hc.getContext('2d');
  const rc = canvasOf(S, S), rctx = rc.getContext('2d');
  ctx.fillStyle = '#c9d0d8'; ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080'; hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#5e5e5e'; rctx.fillRect(0, 0, S, S);

  const cols = 12;
  for (let i = 0; i < cols; i++) {
    const x = (i / cols) * S, w = S / cols;
    const tone = 192 + Math.floor(rand() * 20);
    const rg = 76 + Math.floor(rand() * 34); // roughness 0.30..0.43
    ctx.fillStyle = `rgb(${tone},${tone + 4},${tone + 10})`;
    ctx.fillRect(x, 0, w, S);
    rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
    rctx.fillRect(x, 0, w, S);

    // 브러시드 결 가로 하이라이트
    for (let s = 0; s < 14; s++) {
      ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.025)';
      ctx.fillRect(x, rand() * S, w, 2 + rand() * 3);
    }
    // 스탠딩 심(세로 이음선)
    ctx.fillStyle = 'rgba(20,26,34,0.34)'; ctx.fillRect(x, 0, 2.5, S);
    ctx.fillStyle = 'rgba(255,255,255,0.36)'; ctx.fillRect(x + 2.5, 0, 1.5, S);
    hctx.fillStyle = '#e0e0e0'; hctx.fillRect(x, 0, 4, S);
  }
  // 가로 랩 조인트(큰 실버 파도 곡면의 패널 분할선)
  for (let j = 0; j < 6; j++) {
    const y = (j / 6) * S;
    ctx.fillStyle = 'rgba(22,28,36,0.22)'; ctx.fillRect(0, y, S, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, y + 2.5, S, 1.2);
    hctx.fillStyle = '#b4b4b4'; hctx.fillRect(0, y, S, 3);
  }
  const hd = hctx.getImageData(0, 0, S, S).data;
  const height = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) height[i] = hd[i * 4] / 255;
  return {
    albedo: toTexture(c, true, 16),
    normal: heightToNormalTexture(height, S, S, 1.85),
    roughness: toTexture(rc, false, 8),
  };
}
