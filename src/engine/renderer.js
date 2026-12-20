import * as THREE from 'three';
import { TIME_PRESETS } from '../config.js';
import { makeBrickTextures, loadTextureWithFallback, seededRand } from './textures.js';
import { makeConcrete, makeSetts, makeWorldMappedMaterial } from './photoreal.js';

// === SECTION: RENDERER ===
export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = TIME_PRESETS.day.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

export const scene = new THREE.Scene();
scene.background = new THREE.Color(TIME_PRESETS.day.fogColor);
scene.fog = new THREE.FogExp2(TIME_PRESETS.day.fogColor, TIME_PRESETS.day.fogDensity);

export const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 950);

// 동적 참조들 (시간대 전환 시 main.js 가 갱신)
export const DYNAMIC_LEDS = [];       // Emissive blue LED strips / signage accents
export const FLOOD_PANELS = [];       // Roof floodlight fixtures
export const FLOOD_LIGHTS = [];       // Pitch point/spot fill lights
export const VOLUMETRIC_CONES = [];   // Soft light beams inside bowl at night
export const WINDOW_MATS = [];        // Skyline window emissive materials
export const LAMP_LIGHTS = [];        // Dock lamp bulbs
export const worldState = {
  waterMesh: null,
  waterTex: null,
  waterNormal: null,
  currentTimeMode: 'day',
  preset: TIME_PRESETS.day,
  indoor: 0,
};

// === SECTION: PHYSICAL SKY (gradient + sun + fbm clouds) ===
const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAG = /* glsl */`
uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cHor; uniform vec3 cBelow;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uCloudLit; uniform vec3 uCloudShade;
uniform float uCover; uniform float uCloudOpacity; uniform float uTime; uniform float uSunDisc; uniform float uNight;
varying vec3 vDir;
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { v += a * vnoise(p); p = m * p; a *= 0.5; }
  return v;
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float t = clamp(h, 0.0, 1.0);
  vec3 col = mix(cHor, cMid, smoothstep(0.0, 0.28, t));
  col = mix(col, cTop, smoothstep(0.18, 0.95, t));
  col = mix(cBelow, col, smoothstep(-0.12, 0.015, h));
  vec3 sd = normalize(uSunDir);
  float s = max(dot(d, sd), 0.0);
  float glow = pow(s, 8.0) * 0.26 + pow(s, 64.0) * 0.5;
  float disc = smoothstep(0.99955, 0.99985, s) * 16.0 * uSunDisc;
  col += uSunCol * (glow + disc);
  if (h > 0.005) {
    vec2 uv = d.xz / (h * 0.9 + 0.12) * 0.9 + vec2(uTime * 0.006, uTime * 0.002);
    float n = fbm(uv * 1.15);
    float cov = smoothstep(1.0 - uCover, 1.0 - uCover + 0.32, n);
    float n2 = fbm(uv * 1.15 + sd.xz * 0.08);
    float lit = clamp((n - n2) * 5.0 + 0.62, 0.0, 1.0);
    vec3 cc = mix(uCloudShade, uCloudLit, lit);
    cc += uSunCol * pow(s, 6.0) * 0.35 * (1.0 - uNight);
    col = mix(col, cc, cov * smoothstep(0.0, 0.14, h) * uCloudOpacity);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeSkyMaterial(discGain = 1) {
  const u = {
    cTop: { value: new THREE.Color() }, cMid: { value: new THREE.Color() }, cHor: { value: new THREE.Color() }, cBelow: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
    uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
    uCover: { value: 0.5 }, uCloudOpacity: { value: 1 }, uTime: { value: 0 }, uSunDisc: { value: discGain }, uNight: { value: 0 },
  };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
}

export const skyMat = makeSkyMaterial(1);
export const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 32), skyMat);
skyDome.renderOrder = -10;
skyDome.frustumCulled = false;
scene.add(skyDome);

// 환경광(IBL)용: 같은 하늘 셰이더를 작은 구에 그려 PMREM 으로 구워 scene.environment 로 쓴다.
const envScene = new THREE.Scene();
const envSkyMat = makeSkyMaterial(0.45);
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), envSkyMat));
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

function applyPresetToSky(mat, p, isEnv) {
  const u = mat.uniforms;
  u.cTop.value.set(p.skyTop); u.cMid.value.set(p.skyMid); u.cHor.value.set(p.skyHorizon);
  // 수평선 아래: 화면용은 원래 색, 환경광용은 광장 바닥에서 튀어오르는 빛(바운스)을 흉내
  if (isEnv) {
    const bounce = new THREE.Color('#8b8e92').multiplyScalar(0.55 * (1.0 - p.nightMix * 0.85));
    u.cBelow.value.set(p.skyBot).lerp(bounce, 0.6);
  } else u.cBelow.value.set(p.skyBot);
  u.uSunDir.value.set(...p.sunPos).normalize();
  u.uSunCol.value.set(p.sunColor);
  u.uCloudLit.value.set(p.cloudLit); u.uCloudShade.value.set(p.cloudShade);
  u.uCover.value = p.cloudCover; u.uCloudOpacity.value = p.cloudOpacity; u.uNight.value = p.nightMix > 0.6 ? 1 : 0;
}

export function refreshEnvironment() {
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0.02, 0.1, 200);
  scene.environment = envRT.texture;
}

// main.js 의 setTimeMode 가 호출하는 기존 API 이름을 유지한다.
export function paintSky(preset) {
  worldState.preset = preset;
  applyPresetToSky(skyMat, preset, false);
  applyPresetToSky(envSkyMat, preset, true);
  refreshEnvironment();
  baseEnvIntensity = preset.envIntensity;
  baseHemiIntensity = preset.hemiIntensity;
  applyLightingMood();
}

// 실내(콘코스/라커룸/터널/박물관/팬샵)에서는 하늘빛 환경광과 반구광을 줄여 "실내 조명" 느낌을 만든다.
let baseEnvIntensity = TIME_PRESETS.day.envIntensity;
let baseHemiIntensity = TIME_PRESETS.day.hemiIntensity;
export function applyLightingMood() {
  const b = worldState.indoor;
  scene.environmentIntensity = baseEnvIntensity * (1 - 0.88 * b);
  hemiLight.intensity = baseHemiIntensity * (1 - 0.45 * b);
  // 실내는 인공조명(포인트라이트)이 강해 하얗게 날아가기 쉬우므로 노출을 낮춘다
  renderer.toneMappingExposure = worldState.preset.exposure * (1 - 0.4 * b);
}
export function updateSky(time, camPos) {
  skyMat.uniforms.uTime.value = time;
  skyDome.position.copy(camPos);
  stars.position.copy(camPos);
}

// === SECTION: LIGHTS ===
export const hemiLight = new THREE.HemisphereLight(TIME_PRESETS.day.hemiSky, TIME_PRESETS.day.hemiGround, TIME_PRESETS.day.hemiIntensity);
scene.add(hemiLight);

export const sunLight = new THREE.DirectionalLight(TIME_PRESETS.day.sunColor, TIME_PRESETS.day.sunIntensity);
sunLight.position.set(...TIME_PRESETS.day.sunPos);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(4096, 4096);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 380;
sunLight.shadow.camera.left = -135;
sunLight.shadow.camera.right = 135;
sunLight.shadow.camera.top = 135;
sunLight.shadow.camera.bottom = -135;
sunLight.shadow.bias = -0.0003;
sunLight.shadow.normalBias = 0.05;
sunLight.shadow.radius = 2.2;
scene.add(sunLight);

// Night Stars Group
export const starsGeo = new THREE.BufferGeometry();
export const starPts = new Float32Array(900 * 3);
export const sr = seededRand(121);
for (let i = 0; i < 900; i++) {
  const th = sr() * Math.PI * 2;
  const ph = sr() * Math.PI * 0.46;
  const r = 480;
  starPts[i * 3] = Math.sin(ph) * Math.cos(th) * r;
  starPts[i * 3 + 1] = Math.cos(ph) * r + 15;
  starPts[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
}
starsGeo.setAttribute('position', new THREE.BufferAttribute(starPts, 3));
export const starsMat = new THREE.PointsMaterial({ color: '#e2eeff', size: 1.5, transparent: true, opacity: 0, fog: false, depthWrite: false });
export const stars = new THREE.Points(starsGeo, starsMat);
stars.frustumCulled = false;
scene.add(stars);

paintSky(TIME_PRESETS.day);

// === SECTION: SHARED MATERIAL LIBRARY ===
// 벽돌: 리버풀 도크 특유의 붉은 벽돌 — 법선(범프)과 거친 표면.
export const brickTextures = makeBrickTextures();
loadTextureWithFallback('./assets/textures/brick.png', brickTextures.colorTex, { repeat: [16, 4], colorSpace: THREE.SRGBColorSpace });
brickTextures.colorTex.anisotropy = 16;
export const brickMat = new THREE.MeshStandardMaterial({
  map: brickTextures.colorTex, bumpMap: brickTextures.bumpTex, bumpScale: 0.34, roughness: 0.92, metalness: 0.0
});

// 도크 바닥: 화강암 세트(작은 포석). assets/textures/plaza.png 가 있으면 색 맵만 덮어쓴다.
const setts = makeSetts();
setts.albedo.repeat.set(310 / 3.1, 230 / 3.1);
setts.normal.repeat.set(310 / 3.1, 230 / 3.1);
export const stonePlazaMap = loadTextureWithFallback('./assets/textures/plaza.png', setts.albedo, { repeat: [310 / 3.1, 230 / 3.1], colorSpace: THREE.SRGBColorSpace });
export const stonePlazaMat = new THREE.MeshStandardMaterial({
  map: stonePlazaMap, normalMap: setts.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.78, metalness: 0.0, color: '#d6d2cc'
});

// 콘크리트(세계좌표 트라이플래너): 계단·스탠드 단·기초에 공통 사용
const concrete = makeConcrete();
export const concreteMat = makeWorldMappedMaterial({ color: '#c9cdd3', roughness: 0.88, metalness: 0.0 }, concrete.albedo, concrete.normal, 4.2);
export const stadiumConcreteDark = makeWorldMappedMaterial({ color: '#6f788a', roughness: 0.92, metalness: 0.0 }, concrete.albedo, concrete.normal, 3.6);
export const whiteStepMat = makeWorldMappedMaterial({ color: '#c3c8cf', roughness: 0.74, metalness: 0.0 }, concrete.albedo, concrete.normal, 3.0);

export const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#232b38', roughness: 0.42, metalness: 0.85 });
export const silverRoofMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.34, metalness: 0.92 });
export const blueGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#0d3a86', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, clearcoat: 1.0, clearcoatRoughness: 0.04
});
export const clearGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#cfe6f8', roughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.24, side: THREE.DoubleSide, clearcoat: 1.0, clearcoatRoughness: 0.03
});
export const efcBlueMat = new THREE.MeshStandardMaterial({ color: '#0a3a9e', roughness: 0.4, metalness: 0.15 });
export const ledBlueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#1d6bff', emissiveIntensity: 0.6, roughness: 0.2 });
DYNAMIC_LEDS.push(ledBlueMat);
export const goldMat = new THREE.MeshStandardMaterial({ color: '#e8bf5a', roughness: 0.28, metalness: 0.92 });
export const silverMetalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.22, metalness: 0.94 });

// 작은 폴리시: 모든 CanvasTexture 계열에 최대 이방성 필터링을 적용 (바닥 늘어짐 방지)
export const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();
export function boostAnisotropy(tex, n = 16) { if (tex) tex.anisotropy = Math.min(n, MAX_ANISO); return tex; }
[setts.albedo, setts.normal, concrete.albedo, concrete.normal].forEach(t => boostAnisotropy(t));
