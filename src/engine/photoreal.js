import * as THREE from 'three';
import { seededRand } from './textures.js';

// === SECTION: PHOTOREAL PROCEDURAL TEXTURES ===
// 외부 이미지 없이도(= 저작권/용량 걱정 없이) 사진에 가까운 질감을 내기 위한 절차적 텍스처 모음.
// 모든 텍스처는 타일링 가능(tileable)하고, 노말맵은 높이맵에서 Sobel로 뽑아 만든다.

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// 타일링 가능한 value-noise fbm (0..1)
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

// 높이맵(Float32 0..1) → 노말맵 CanvasTexture (타일링 wrap)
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

// ---------- Grass ----------
// 위에서 내려다본 잔디 블레이드 타일 (밝기 중심, 평균 ≈ 0.55). 셰이더에서 gain 을 곱해 1.0 기준으로 되돌린다.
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
  // 깎인 잔디는 한 방향으로 누워 있다 → 각도 편차를 좁게
  for (let i = 0; i < 16000; i++) {
    const ang = -Math.PI / 2 + (rand() - 0.5) * 1.5;
    blade(rand() * S, rand() * S, ang, 7 + rand() * 15, 0.8 + rand() * 1.5, rand());
  }
  // 어두운 뿌리/그늘 점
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

// 대면적 잔디 변주(색 얼룩) — 타일 반복이 눈에 띄지 않게 큰 스케일로 한 번 더 곱한다.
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

// 4096 × 2720 피치 컬러 맵: 깎기 줄무늬(밝은/어두운 결) + 라인 마킹 + 마모 + 스폿.
export function makePitchMow() {
  const W = 4096, H = 2720;
  const rand = seededRand(2026);
  const c = canvasOf(W, H);
  const ctx = c.getContext('2d');
  const padX = W * (5.5 / 116), padY = H * (4.5 / 77);
  const pw = W - padX * 2, ph = H - padY * 2;
  const sx = pw / 105, sy = ph / 68; // px per meter

  // 베이스(잔디 색 — 셰이더의 디테일이 곱해져 최종 색이 된다)
  ctx.fillStyle = '#2f7a34'; ctx.fillRect(0, 0, W, H);

  // 대형 색 변주
  const n = tileNoise(256, 170, 3, 4, 5);
  const tmp = canvasOf(256, 170); const tctx = tmp.getContext('2d'); const ti = tctx.createImageData(256, 170);
  for (let i = 0; i < n.length; i++) {
    const v = (n[i] - 0.5) * 2;
    ti.data[i * 4] = v > 0 ? 255 : 0; ti.data[i * 4 + 1] = v > 0 ? 255 : 0; ti.data[i * 4 + 2] = v > 0 ? 230 : 0; ti.data[i * 4 + 3] = Math.abs(v) * 34;
  }
  tctx.putImageData(ti, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(tmp, 0, 0, W, H);

  // 깎기 줄무늬: 길이 방향으로 18개(5.83m 폭)의 밝고 어두운 띠 — 색상보다 "결 방향 명암" 위주
  const stripes = 18, sw = pw / stripes;
  for (let i = 0; i < stripes; i++) {
    const light = i % 2 === 0;
    const grad = ctx.createLinearGradient(padX + i * sw, 0, padX + (i + 1) * sw, 0);
    const a = light ? 0.13 : 0.0, b = light ? 0.13 : 0.0;
    grad.addColorStop(0, `rgba(255,255,230,${a})`); grad.addColorStop(1, `rgba(255,255,230,${b})`);
    ctx.fillStyle = light ? 'rgba(190,255,120,0.10)' : 'rgba(0,30,0,0.17)';
    ctx.fillRect(padX + i * sw, padY - 40, sw + 1, ph + 80);
  }
  // 하프라인 교차 — 중앙 서클 부근은 살짝 다른 결 (원형 깎기 패턴)
  ctx.save();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 9.15 * sx, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(0,30,0,0.08)'; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // 아웃필드 바깥(런오프)은 약간 어둡고 거칠게
  ctx.fillStyle = 'rgba(10,30,5,0.12)';
  ctx.fillRect(0, 0, W, padY - 20); ctx.fillRect(0, H - padY + 20, W, padY);
  ctx.fillRect(0, 0, padX - 20, H); ctx.fillRect(W - padX + 20, 0, padX, H);

  // 마모: 골문 앞·페널티 스폿·센터 스폿·측면 라인 쪽
  const wear = (x, y, rx, ry, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    g.addColorStop(0, `rgba(120,96,58,${alpha})`); g.addColorStop(0.6, `rgba(100,100,50,${alpha * 0.45})`); g.addColorStop(1, 'rgba(100,100,50,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  };
  wear(padX + 2.5 * sx, H / 2, 5 * sx, 9 * sx, 0.38); wear(padX + pw - 2.5 * sx, H / 2, 5 * sx, 9 * sx, 0.38);
  wear(padX + 11 * sx, H / 2, 1.6 * sx, 1.6 * sx, 0.4); wear(padX + pw - 11 * sx, H / 2, 1.6 * sx, 1.6 * sx, 0.4);
  wear(W / 2, H / 2, 2 * sx, 2 * sx, 0.28);
  for (let i = 0; i < 26; i++) wear(padX + rand() * pw, padY + rand() * ph, (2 + rand() * 5) * sx, (2 + rand() * 4) * sx, 0.05 + rand() * 0.07);

  // 라인 마킹 — 페인트는 잔디결 위에 올라가 약간 투명하고 가장자리가 거칠다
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
  // 페인트 가장자리 노이즈(잔디가 라인 위로 비침)
  for (let i = 0; i < 60000; i++) {
    ctx.fillStyle = `rgba(40,110,40,${0.04 + rand() * 0.08})`;
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  const t = toTexture(c, true, 16);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// 잔디 PBR 머티리얼: 큰 줄무늬 맵 × 블레이드 디테일 타일 × 매크로 변주 + 디테일 노말 + 시트(sheen)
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
  for (let i = 0; i < 1400; i++) { // 기공
    ctx.fillStyle = `rgba(30,30,32,${0.08 + rand() * 0.14})`;
    ctx.beginPath(); ctx.arc(rand() * S, rand() * S, 0.5 + rand() * 1.1, 0, Math.PI * 2); ctx.fill();
  }
  const albedo = toTexture(c, true, 8);
  const normal = heightToNormalTexture(height, S, S, 0.55);
  return { albedo, normal };
}

// 화강암 세트(작은 직사각 포석) — 브램리 무어 도크 바닥 느낌
export function makeSetts() {
  const S = 1024;
  const rand = seededRand(1851);
  const c = canvasOf(S, S);
  const ctx = c.getContext('2d');
  const hc = canvasOf(S, S);
  const hctx = hc.getContext('2d');
  ctx.fillStyle = '#2b2a28'; ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#101010'; hctx.fillRect(0, 0, S, S);
  const cols = 10, rows = 22;
  const cw = S / cols, rh = S / rows;
  const palette = ['#7d766f', '#6f6963', '#8a8078', '#645f5a', '#756a62', '#857f79', '#5d5953', '#8e847b'];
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
        rr(x + ox, y, w, h, 6); ctx.fill();
        ctx.fillStyle = `rgba(${shade > 1 ? 255 : 0},${shade > 1 ? 255 : 0},${shade > 1 ? 255 : 0},${Math.abs(shade - 1) * 0.8})`;
        rr(x + ox, y, w, h, 6); ctx.fill();
        // 표면 얼룩/입자
        for (let k = 0; k < 14; k++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)';
          ctx.fillRect(x + ox + rand() * w, y + rand() * h, 2 + rand() * 4, 2 + rand() * 3);
        }
        hctx.fillStyle = `rgb(${150 + rand() * 60},${150 + rand() * 60},${150 + rand() * 60})`;
        hctx.beginPath(); hctx.roundRect(x + ox, y, w, h, 6); hctx.fill();
      }
    }
  }
  const hd = hctx.getImageData(0, 0, S, S).data;
  const height = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) height[i] = hd[i * 4] / 255;
  return { albedo: toTexture(c, true, 16), normal: heightToNormalTexture(height, S, S, 3.0) };
}

// 세계좌표 트라이플래너 머티리얼: UV 와 무관하게 크기가 일정한 텍스처 밀도를 보장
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

// ---------- Water ----------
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

// ---------- 원경 건물 파사드 (낮엔 벽+유리, 밤엔 불 켜진 창) ----------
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

// ---------- 지붕 패널 (스탠딩 심 알루미늄) ----------
export function makeRoofPanels() {
  const S = 512;
  const rand = seededRand(808);
  const c = canvasOf(S, S), ctx = c.getContext('2d');
  const hc = canvasOf(S, S), hctx = hc.getContext('2d');
  ctx.fillStyle = '#d4d9df'; ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080'; hctx.fillRect(0, 0, S, S);
  const cols = 8;
  for (let i = 0; i < cols; i++) {
    const x = (i / cols) * S, w = S / cols;
    const tone = 205 + Math.floor(rand() * 22);
    ctx.fillStyle = `rgb(${tone},${tone + 3},${tone + 8})`; ctx.fillRect(x, 0, w, S);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, 0, 2.5, S);          // 심(이음선)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 2.5, 0, 1.5, S);
    hctx.fillStyle = '#d8d8d8'; hctx.fillRect(x, 0, 3, S);
  }
  for (let j = 0; j < 4; j++) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, (j / 4) * S, S, 2); hctx.fillStyle = '#b0b0b0'; hctx.fillRect(0, (j / 4) * S, S, 2); }
  const hd = hctx.getImageData(0, 0, S, S).data;
  const height = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) height[i] = hd[i * 4] / 255;
  return { albedo: toTexture(c, true, 16), normal: heightToNormalTexture(height, S, S, 1.8) };
}
