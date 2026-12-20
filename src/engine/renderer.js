import * as THREE from 'three';
import { TIME_PRESETS } from '../config.js';
import { loadTextureWithFallback, makeBrickTextures, seededRand } from './textures.js';
import {
  makeConcrete,
  makeCurtainWallGlassPBR,
  makeDarkGranitePBR,
  makeDockBrickPBR,
  makePolycarbonateBand,
  makeRoofPanels,
  makeSetts,
  makeWorldMappedMaterial,
} from './photoreal.js';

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

export const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 1000);

// 동적 참조들 (시간대 전환 시 main.js 가 갱신)
export const DYNAMIC_LEDS = [];       // Emissive blue LED strips / interior ribbon accents
export const FLOOD_PANELS = [];       // Roof floodlight fixtures
export const FLOOD_LIGHTS = [];       // Pitch point/spot fill lights
export const VOLUMETRIC_CONES = [];   // Soft light beams inside bowl at night
export const WINDOW_MATS = [];        // Warm interior glazed windows & skyline materials
export const LAMP_LIGHTS = [];        // Dock lamp bulbs
export const CHANNEL_SIGN_MATS = [];  // 3D extruded channel letter front faces
export const CHANNEL_HALO_MATS = [];  // Soft rear halo glow on channel letters
export const UPLIGHT_MATS = [];       // Subtle warm brick pier uplight wash planes
export const ARCH_UPLIGHTS = [];      // Warm architectural point lights grazing brick/crests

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
  float glow = pow(s, 7.0) * 0.28 + pow(s, 64.0) * 0.52;
  float disc = smoothstep(0.99955, 0.99985, s) * 16.0 * uSunDisc;
  col += uSunCol * (glow + disc);
  if (h > 0.005) {
    vec2 uv = d.xz / (h * 0.9 + 0.12) * 0.9 + vec2(uTime * 0.006, uTime * 0.002);
    float n = fbm(uv * 1.15);
    float cov = smoothstep(1.0 - uCover, 1.0 - uCover + 0.34, n);
    float n2 = fbm(uv * 1.15 + sd.xz * 0.08);
    float lit = clamp((n - n2) * 5.0 + 0.62, 0.0, 1.0);
    vec3 cc = mix(uCloudShade, uCloudLit, lit);
    cc += uSunCol * pow(s, 5.0) * 0.42 * (1.0 - uNight);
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
export const skyDome = new THREE.Mesh(new THREE.SphereGeometry(560, 48, 32), skyMat);
skyDome.renderOrder = -10;
skyDome.frustumCulled = false;
scene.add(skyDome);

const envScene = new THREE.Scene();
const envSkyMat = makeSkyMaterial(0.45);
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), envSkyMat));
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

function applyPresetToSky(mat, p, isEnv) {
  const u = mat.uniforms;
  u.cTop.value.set(p.skyTop); u.cMid.value.set(p.skyMid); u.cHor.value.set(p.skyHorizon);
  if (isEnv) {
    const bounce = new THREE.Color('#8e8983').multiplyScalar(0.55 * (1.0 - p.nightMix * 0.85));
    u.cBelow.value.set(p.skyBot).lerp(bounce, 0.58);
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

export function paintSky(preset) {
  worldState.preset = preset;
  applyPresetToSky(skyMat, preset, false);
  applyPresetToSky(envSkyMat, preset, true);
  refreshEnvironment();
  baseEnvIntensity = preset.envIntensity;
  baseHemiIntensity = preset.hemiIntensity;
  applyLightingMood();
}

let baseEnvIntensity = TIME_PRESETS.day.envIntensity;
let baseHemiIntensity = TIME_PRESETS.day.hemiIntensity;
export function applyLightingMood() {
  const b = worldState.indoor;
  scene.environmentIntensity = baseEnvIntensity * (1 - 0.88 * b);
  hemiLight.intensity = baseHemiIntensity * (1 - 0.45 * b);
  renderer.toneMappingExposure = worldState.preset.exposure * (1 - 0.36 * b);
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
sunLight.shadow.camera.far = 420;
sunLight.shadow.camera.left = -150;
sunLight.shadow.camera.right = 150;
sunLight.shadow.camera.top = 150;
sunLight.shadow.camera.bottom = -150;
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
  const r = 510;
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

// === SECTION: SHARED MATERIAL LIBRARY (v3 PBR) ===
export const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();
export function boostAnisotropy(tex, n = 16) { if (tex) tex.anisotropy = Math.min(n, MAX_ANISO); return tex; }

// 리버풀 도크 적갈색 벽돌 PBR (albedo + Sobel normal + roughness)
export const brickPbr = makeDockBrickPBR();
export const brickTextures = makeBrickTextures(); // 호환용 유지
loadTextureWithFallback('./assets/textures/brick.png', brickPbr.albedo, { repeat: [4, 2], colorSpace: THREE.SRGBColorSpace });
export const brickMat = new THREE.MeshStandardMaterial({
  map: brickPbr.albedo,
  normalMap: brickPbr.normal,
  normalScale: new THREE.Vector2(1.05, 1.05),
  roughnessMap: brickPbr.roughness,
  roughness: 0.94,
  metalness: 0.02,
});
[brickPbr.albedo, brickPbr.normal, brickPbr.roughness].forEach(t => boostAnisotropy(t));

// 다크 화강암 기단 / 안벽 석재 PBR
export const granitePbr = makeDarkGranitePBR();
export const plinthStoneMat = new THREE.MeshStandardMaterial({
  map: granitePbr.albedo,
  normalMap: granitePbr.normal,
  normalScale: new THREE.Vector2(1.0, 1.0),
  roughnessMap: granitePbr.roughness,
  roughness: 0.85,
  metalness: 0.04,
});
export const darkGraniteMat = plinthStoneMat;
[granitePbr.albedo, granitePbr.normal, granitePbr.roughness].forEach(t => boostAnisotropy(t));

// 도크 바닥: 화강암 세트(코블스톤 포석)
const setts = makeSetts();
setts.albedo.repeat.set(310 / 2.9, 230 / 2.9);
setts.normal.repeat.set(310 / 2.9, 230 / 2.9);
export const stonePlazaMap = loadTextureWithFallback('./assets/textures/plaza.png', setts.albedo, { repeat: [310 / 2.9, 230 / 2.9], colorSpace: THREE.SRGBColorSpace });
export const stonePlazaMat = new THREE.MeshStandardMaterial({
  map: stonePlazaMap,
  normalMap: setts.normal,
  normalScale: new THREE.Vector2(0.95, 0.95),
  roughness: 0.78,
  metalness: 0.0,
  color: '#cfc9c2',
});

// 콘크리트 / 프리캐스트 석재 코핑
const concrete = makeConcrete();
export const concreteMat = makeWorldMappedMaterial({ color: '#c4c9d0', roughness: 0.88, metalness: 0.0 }, concrete.albedo, concrete.normal, 4.2);
export const stadiumConcreteDark = makeWorldMappedMaterial({ color: '#5f6878', roughness: 0.92, metalness: 0.0 }, concrete.albedo, concrete.normal, 3.6);
export const whiteStepMat = makeWorldMappedMaterial({ color: '#b9bfc7', roughness: 0.72, metalness: 0.0 }, concrete.albedo, concrete.normal, 3.0);
export const precastMat = makeWorldMappedMaterial({ color: '#8f8880', roughness: 0.84, metalness: 0.0 }, concrete.albedo, concrete.normal, 3.2);

// 건축 금속: 매트 차콜 스틸 밴드, 알루미늄 지붕, 브론즈 부조
export const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1b212c', roughness: 0.44, metalness: 0.82 });
export const charcoalBandMat = new THREE.MeshStandardMaterial({ color: '#181c22', roughness: 0.56, metalness: 0.72 });
export const silverRoofMat = new THREE.MeshStandardMaterial({ color: '#cbd2db', roughness: 0.34, metalness: 0.88 });
export const bronzeMat = new THREE.MeshStandardMaterial({ color: '#9c7c48', roughness: 0.42, metalness: 0.76 });
export const pewterMat = new THREE.MeshStandardMaterial({ color: '#c8c3ba', roughness: 0.45, metalness: 0.65 });

// 스탠딩심 알루미늄 곡면 지붕 & 언더사이드 소핏 & 반투명 폴리카보네이트 내측 밴드
export const roofPanels = makeRoofPanels();
roofPanels.albedo.repeat.set(16, 4);
roofPanels.normal.repeat.set(16, 4);
roofPanels.roughness.repeat.set(16, 4);
export const roofPanelMat = new THREE.MeshStandardMaterial({
  color: '#d8dee6',
  map: roofPanels.albedo,
  normalMap: roofPanels.normal,
  normalScale: new THREE.Vector2(0.75, 0.75),
  roughnessMap: roofPanels.roughness,
  roughness: 0.40,
  metalness: 0.78,
  envMapIntensity: 1.35,
  side: THREE.FrontSide,
});
export const roofSoffitMat = new THREE.MeshStandardMaterial({
  color: '#9e978e',
  roughness: 0.55,
  metalness: 0.45,
  emissive: '#3d2a16',
  emissiveIntensity: 0.08,
  side: THREE.DoubleSide,
});
export const polycarbonateTex = makePolycarbonateBand();
export const polycarbonateMat = new THREE.MeshPhysicalMaterial({
  color: '#c9d7e6',
  map: polycarbonateTex,
  roughness: 0.35,
  metalness: 0.05,
  transparent: true,
  opacity: 0.58,
  side: THREE.DoubleSide,
});

// 레퍼런스 유리 커튼월 (어두운 멀리언 + 석양/야간 따뜻한 호스피탈리티 실내조명)
export const curtainGlassPbr = makeCurtainWallGlassPBR();
export const curtainGlassMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  map: curtainGlassPbr.map,
  emissive: '#ffffff',
  emissiveMap: curtainGlassPbr.emissiveMap,
  emissiveIntensity: TIME_PRESETS.day.windowGlow,
  roughnessMap: curtainGlassPbr.roughnessMap,
  roughness: 0.25,
  metalness: 0.55,
  envMapIntensity: 1.25,
});
WINDOW_MATS.push(curtainGlassMat);

export const upperClerestoryMat = new THREE.MeshPhysicalMaterial({
  color: '#b8cce0',
  roughness: 0.08,
  metalness: 0.12,
  transparent: true,
  opacity: 0.34,
  side: THREE.DoubleSide,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
});

export const blueGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#173e73', roughness: 0.06, metalness: 0.12, transparent: true, opacity: 0.46, side: THREE.DoubleSide, clearcoat: 1.0, clearcoatRoughness: 0.05
});
export const clearGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#cfe6f8', roughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, clearcoat: 1.0, clearcoatRoughness: 0.03
});
export const efcBlueMat = new THREE.MeshStandardMaterial({ color: '#0a3a9e', roughness: 0.4, metalness: 0.15 });
export const ledBlueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#1d6bff', emissiveIntensity: 0.55, roughness: 0.22 });
DYNAMIC_LEDS.push(ledBlueMat);
export const goldMat = new THREE.MeshStandardMaterial({ color: '#e8bf5a', roughness: 0.28, metalness: 0.92 });
export const silverMetalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.22, metalness: 0.94 });

// 조각된 에버튼 엠블럼 부조 텍스처 (crest_relief.png + Sobel normal map)
export const crestReliefMat = new THREE.MeshStandardMaterial({
  color: '#d4be96',
  roughness: 0.46,
  metalness: 0.58,
  transparent: true,
  alphaTest: 0.35,
  normalScale: new THREE.Vector2(1.45, 1.45),
  side: THREE.FrontSide,
});
const _tLoader = new THREE.TextureLoader();
_tLoader.load('./assets/textures/crest_relief.png', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, MAX_ANISO);
  crestReliefMat.map = tex;
  crestReliefMat.color.set('#e6d4b5');
  crestReliefMat.needsUpdate = true;
}, undefined, () => {
  _tLoader.load('./assets/textures/crest.png', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    crestReliefMat.map = tex;
    crestReliefMat.needsUpdate = true;
  });
});
_tLoader.load('./assets/textures/crest_relief_normal.png', (tex) => {
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(16, MAX_ANISO);
  crestReliefMat.normalMap = tex;
  crestReliefMat.needsUpdate = true;
}, undefined, () => {});

[setts.albedo, setts.normal, concrete.albedo, concrete.normal, curtainGlassPbr.map, roofPanels.albedo, roofPanels.normal].forEach(t => boostAnisotropy(t));
