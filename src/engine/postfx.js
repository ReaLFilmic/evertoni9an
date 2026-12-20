import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { camera, renderer, scene, sunLight, worldState } from './renderer.js';

// === SECTION: POST-PROCESSING PIPELINE ===
// 품질 단계 (G 키로 순환):  ultra = AO + 블룸 + 그레이딩 + MSAA4
//                           high  = 블룸 + 그레이딩 + MSAA4
//                           low   = 후처리 없이 직접 렌더 (구형 GPU/노트북용)
export const QUALITY_LEVELS = ['ultra', 'high', 'low'];
export const QUALITY_LABEL = { ultra: '울트라', high: '높음', low: '낮음' };
export const fx = { quality: 'high', composer: null, gtao: null, bloom: null, grade: null, auto: true };

// 필름 그레이딩: 비네트 + 미세 색수차 + 필름 그레인 + 채도/대비/웜톤 (선형 HDR 에서 OutputPass 전에 적용)
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.32 },
    uGrain: { value: 0.022 },
    uCA: { value: 0.00022 },
    uSat: { value: 1.05 },
    uContrast: { value: 1.05 },
    uWarm: { value: 0.02 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uCA, uSat, uContrast, uWarm;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 off = c * r2 * uCA * 40.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      // 채도 / 대비 / 웜톤
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.18) * uContrast + 0.18;
      col *= vec3(1.0 + uWarm, 1.0, 1.0 - uWarm);
      // 비네트
      col *= 1.0 - uVignette * smoothstep(0.18, 0.78, r2 * 2.2);
      // 그레인 (어두운 곳에서 더 보이게)
      float g = hash(vUv * vec2(1920.0, 1080.0)) - 0.5;
      col += g * uGrain * (1.0 - clamp(l, 0.0, 1.0) * 0.6);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

function buildComposer() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));

  const gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 0.85, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1.0, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 12 });
  composer.addPass(gtao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.2, 0.7, 1.0);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  fx.composer = composer; fx.gtao = gtao; fx.bloom = bloom; fx.grade = grade;
}

export function applyPresetToPost(p) {
  if (!fx.bloom) return;
  fx.bloom.strength = p.bloom;
  fx.bloom.threshold = p.bloomThreshold;
  fx.bloom.radius = 0.45;
  const u = fx.grade.uniforms;
  u.uSat.value = p.grade.sat; u.uContrast.value = p.grade.contrast; u.uWarm.value = p.grade.warm;
}

export function setQuality(level) {
  if (!QUALITY_LEVELS.includes(level)) return;
  fx.quality = level;
  const dpr = window.devicePixelRatio || 1;
  if (level === 'low') {
    renderer.setPixelRatio(1);
    sunLight.shadow.mapSize.set(2048, 2048);
  } else {
    renderer.setPixelRatio(Math.min(dpr, level === 'ultra' ? 2 : 1.5));
    sunLight.shadow.mapSize.set(level === 'ultra' ? 4096 : 3072, level === 'ultra' ? 4096 : 3072);
  }
  if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (level !== 'low') {
    if (!fx.composer) buildComposer();
    fx.composer.setPixelRatio(renderer.getPixelRatio());
    fx.composer.setSize(window.innerWidth, window.innerHeight);
    fx.gtao.enabled = level === 'ultra';
    applyPresetToPost(worldState.preset);
  }
}

export function resizePost() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (fx.composer) { fx.composer.setPixelRatio(renderer.getPixelRatio()); fx.composer.setSize(window.innerWidth, window.innerHeight); }
}

export function renderFrame(time) {
  if (fx.quality === 'low' || !fx.composer) { renderer.render(scene, camera); return; }
  fx.grade.uniforms.uTime.value = (time * 0.001) % 100;
  fx.composer.render();
}

// 프레임레이트가 너무 낮으면 자동으로 한 단계 낮춘다 (RX 580 급 구형 GPU 보호).
let acc = 0, frames = 0, lowStreak = 0;
export function monitorPerformance(dt, onChange) {
  if (!fx.auto) return;
  acc += dt; frames++;
  if (acc < 2.5) return;
  const fps = frames / acc; acc = 0; frames = 0;
  lowStreak = fps < 26 ? lowStreak + 1 : 0;
  if (lowStreak >= 2) {
    lowStreak = 0;
    const idx = QUALITY_LEVELS.indexOf(fx.quality);
    if (idx < QUALITY_LEVELS.length - 1) { setQuality(QUALITY_LEVELS[idx + 1]); onChange?.(fx.quality, fps); }
  }
}
