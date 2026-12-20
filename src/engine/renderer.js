import * as THREE from 'three';
import { TIME_PRESETS } from '../config.js';
import { makeBrickTextures, makeStonePlazaTexture, loadTextureWithFallback, seededRand } from './textures.js';

// === SECTION: SCENE & LIGHTING ===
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

// Sky Dome with Dynamic Gradient Canvas
export const skyCanvas = document.createElement('canvas');
skyCanvas.width = 64; skyCanvas.height = 512;
export const skyCtx = skyCanvas.getContext('2d');
export const skyTex = new THREE.CanvasTexture(skyCanvas);
skyTex.colorSpace = THREE.SRGBColorSpace;
export function paintSky(preset) {
  const g = skyCtx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, preset.skyTop);
  g.addColorStop(0.36, preset.skyMid);
  g.addColorStop(0.54, preset.skyHorizon);
  g.addColorStop(1.0, preset.skyBot);
  skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, 64, 512);
  skyTex.needsUpdate = true;
}
paintSky(TIME_PRESETS.day);
export const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(520, 28, 20),
  new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
);
scene.add(skyDome);

// Primary Sun Light & Hemisphere Light
export const hemiLight = new THREE.HemisphereLight(TIME_PRESETS.day.hemiSky, TIME_PRESETS.day.hemiGround, TIME_PRESETS.day.hemiIntensity);
scene.add(hemiLight);

export const sunLight = new THREE.DirectionalLight(TIME_PRESETS.day.sunColor, TIME_PRESETS.day.sunIntensity);
sunLight.position.set(...TIME_PRESETS.day.sunPos);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 380;
sunLight.shadow.camera.left = -135;
sunLight.shadow.camera.right = 135;
sunLight.shadow.camera.top = 135;
sunLight.shadow.camera.bottom = -135;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.04;
scene.add(sunLight);

// Night Stars Group
export const starsGeo = new THREE.BufferGeometry();
export const starPts = new Float32Array(700 * 3);
export const sr = seededRand(121);
for (let i = 0; i < 700; i++) {
  const th = sr() * Math.PI * 2;
  const ph = sr() * Math.PI * 0.44;
  const r = 460;
  starPts[i * 3] = Math.sin(ph) * Math.cos(th) * r;
  starPts[i * 3 + 1] = Math.cos(ph) * r + 15;
  starPts[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
}
starsGeo.setAttribute('position', new THREE.BufferAttribute(starPts, 3));
export const starsMat = new THREE.PointsMaterial({ color: '#e2eeff', size: 1.8, transparent: true, opacity: 0, fog: false });
export const stars = new THREE.Points(starsGeo, starsMat);
scene.add(stars);

// Dynamic References for Time-of-Day transitions
export const DYNAMIC_LEDS = [];       // Emissive blue LED strips / signage accents
export const FLOOD_PANELS = [];       // Roof floodlight fixtures
export const FLOOD_LIGHTS = [];       // Pitch point/spot fill lights
export const VOLUMETRIC_CONES = [];   // Soft light beams inside bowl at night
export const WINDOW_MATS = [];        // Skyline window emissive materials
export const LAMP_LIGHTS = [];        // Dock lamp bulbs
export const worldState = {
  waterMesh: null,
  waterTex: null,
  currentTimeMode: 'day',
};

// Shared Materials Library
export const brickTextures = makeBrickTextures();
// README에 안내된 대로 assets/textures/brick.png 가 있으면 벽돌 색상 맵만 교체한다 (없으면 내장 텍스처 유지).
loadTextureWithFallback('./assets/textures/brick.png', brickTextures.colorTex, { repeat: [16, 4], colorSpace: THREE.SRGBColorSpace });
export const brickMat = new THREE.MeshStandardMaterial({
  map: brickTextures.colorTex, bumpMap: brickTextures.bumpTex, bumpScale: 0.16, roughness: 0.88, metalness: 0.04
});
export const stonePlazaMap = loadTextureWithFallback('./assets/textures/plaza.png', makeStonePlazaTexture(), { repeat: [26, 19.5], colorSpace: THREE.SRGBColorSpace });
export const stonePlazaMat = new THREE.MeshStandardMaterial({ map: stonePlazaMap, roughness: 0.82, metalness: 0.05 });
export const whiteStepMat = new THREE.MeshStandardMaterial({ color: '#e8edf3', roughness: 0.65, metalness: 0.06 });
export const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1b2433', roughness: 0.38, metalness: 0.78 });
export const silverRoofMat = new THREE.MeshStandardMaterial({ color: '#c4ceda', roughness: 0.28, metalness: 0.82 });
export const blueGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#0e418f', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.56, side: THREE.DoubleSide
});
export const clearGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#d8ecff', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.28, side: THREE.DoubleSide
});
export const efcBlueMat = new THREE.MeshStandardMaterial({ color: '#003399', roughness: 0.42, metalness: 0.2 });
export const ledBlueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#1d6bff', emissiveIntensity: 0.6, roughness: 0.2 });
DYNAMIC_LEDS.push(ledBlueMat);
export const goldMat = new THREE.MeshStandardMaterial({ color: '#f0c451', roughness: 0.2, metalness: 0.88 });
export const silverMetalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.92 });

