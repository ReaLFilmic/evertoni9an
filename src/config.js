import * as THREE from 'three';

// === SECTION: CONFIG & CONSTANTS ===
export const CONFIG = {
  pitchLength: 105,
  pitchWidth: 68,
  halfLen: 52.5,
  halfWid: 34,
  playerHeight: 1.72,
  playerRadius: 0.45,
  walkSpeed: 8.5,
  runSpeed: 16.5,
  jumpSpeed: 8.2,
  gravity: 21.0,
  deckY: 6.0,
  dockWaterY: -1.6,
  freeKickSpot: new THREE.Vector3(-32, 0.14, 2.0),
  westGoalX: -52.5,
  eastGoalX: 52.5,
  goalWidth: 8.4,
  goalHeight: 2.85,
  goalDepth: 2.4,
};

// AABB Colliders: { minX, maxX, minZ, maxZ, minY, maxY, tag }
export const COLLIDERS = [];
export function addCollider(minX, maxX, minZ, maxZ, minY = -2, maxY = 40, tag = 'wall') {
  COLLIDERS.push({ minX, maxX, minZ, maxZ, minY, maxY, tag });
}

// Interactables: { id, kind, pos, radius, prompt, data }
export const INTERACTABLES = [];
export const ZONES = [
  { id: 'fanshop', name: '에버튼 공식 팬 샵', sub: 'Everton Official Store (West Concourse)', check: (x, y, z) => x >= -60 && x <= -22 && z >= 58 && z <= 74 && y >= 4.5 },
  { id: 'museum', name: '에버튼 구단 박물관', sub: 'Everton Heritage Museum (East Concourse)', check: (x, y, z) => x >= 22 && x <= 60 && z >= 58 && z <= 74 && y >= 4.5 },
  { id: 'locker', name: '홈 라커룸', sub: 'Home Dressing Room — Nil Satis Nisi Optimum', check: (x, y, z) => x >= -38 && x <= -10 && z >= 39 && z <= 54 && y < 4.5 },
  { id: 'tunnel', name: '선수 터널', sub: "Players' Tunnel — Walk to the Pitch", check: (x, y, z) => x >= -10 && x <= 6 && z >= 39 && z <= 58.2 },
  { id: 'concourse', name: '남측 메인 콘코스', sub: 'South Concourse & Fan Atrium', check: (x, y, z) => x >= -62 && x <= 62 && z >= 55 && z <= 76 && y >= 4.5 },
  { id: 'pitch', name: '힐 디킨슨 스타디움 피치', sub: 'Main Hybrid Pitch (105m × 68m)', check: (x, y, z) => Math.abs(x) <= 57.5 && Math.abs(z) <= 38.8 && y < 4.5 },
  { id: 'plaza', name: '남측 계단 광장', sub: 'Entrance Atrium Deck & Stepped Plaza', check: (x, y, z) => Math.abs(x) <= 62 && z > 76 && z <= 98 },
  { id: 'dock', name: '브램리 무어 도크 산책로', sub: 'Bramley-Moore Dock Promenade', check: (x, y, z) => z > 98 },
  { id: 'exterior', name: '스타디움 외관 광장', sub: 'Hill Dickinson Stadium Exterior Precinct', check: () => true },
];

// Ground Height Interpolation — seamless stairs, concourse, tunnel ramp, pitch, dock
export function getGroundHeight(x, z) {
  // Players' Tunnel slope: z=58 (y=6) down to z=47 (y=0), then flat y=0 to pitch
  if (z >= 47 && z < 58 && x > -6.05 && x < 6.05) {
    const t = (z - 47) / 11;
    return t * CONFIG.deckY;
  }
  // Upper Concourse, Fan Shop, Museum & South Atrium Deck (y=6)
  if (z >= 55 && z <= 86 && Math.abs(x) <= 62.2) {
    return CONFIG.deckY;
  }
  // Grand White Stone Stepped Plaza from z=98 (y=0) to z=86 (y=6)
  // stadium.js의 24단 계단(단 깊이 0.5m, 단 높이 0.25m)의 디딤면 높이와 정확히 일치시켜 발이 계단에 파묻히지 않게 한다.
  if (z > 86 && z <= 98 && Math.abs(x) <= 62.2) {
    const stepCount = 24;
    const run = 12 / stepCount;
    const rise = CONFIG.deckY / stepCount;
    const i = Math.min(stepCount - 1, Math.floor((98 - z) / run));
    return (i + 1) * rise;
  }
  // Dock water surface drop
  if (z > 105.2) {
    return CONFIG.dockWaterY;
  }
  // Pitch, Apron, Dressing Room, Flat Tunnel, Exterior Plaza
  return 0;
}

export function getFloorMaterialAt(x, y, z) {
  if (Math.abs(x) <= 56 && Math.abs(z) <= 37 && y < 2) return 'grass';
  if ((x >= -60 && x <= -22 && z >= 58 && z <= 74 && y >= 4.5) ||
      (x >= 22 && x <= 60 && z >= 58 && z <= 74 && y >= 4.5) ||
      (x >= -38 && x <= -10 && z >= 39 && z <= 54 && y < 4.5)) return 'tile';
  return 'stone';
}

export const TIME_PRESETS = {
  day: {
    label: '낮 (Day)',
    skyTop: '#2f6fc4', skyMid: '#7fb0e6', skyHorizon: '#dbe9f6', skyBot: '#9db6cc',
    fogColor: '#c3d6e8', fogDensity: 0.0016,
    sunColor: '#fff1d6', sunIntensity: 3.1, sunPos: [95, 118, 88],
    hemiSky: '#cfe3ff', hemiGround: '#5a6270', hemiIntensity: 0.28,
    exposure: 0.92, ledEmissive: 0.55, floodIntensity: 0.0, coneOpacity: 0.0, windowGlow: 0.12, waterSpec: 0.65,
    envIntensity: 1.05, cloudCover: 0.5, cloudLit: '#ffffff', cloudShade: '#9db3cc', cloudOpacity: 0.92, nightMix: 0.0,
    bloom: 0.10, bloomThreshold: 1.7, standeeTint: '#ffffff', grade: { sat: 1.06, contrast: 1.05, warm: 0.02 }
  },
  sunset: {
    label: '노을 (Sunset)',
    skyTop: '#26336d', skyMid: '#b2587a', skyHorizon: '#ff9a5c', skyBot: '#5a3a52',
    fogColor: '#b5707a', fogDensity: 0.0019,
    sunColor: '#ff9955', sunIntensity: 2.7, sunPos: [-125, 38, 65],
    hemiSky: '#ffba92', hemiGround: '#2f3245', hemiIntensity: 0.22,
    exposure: 0.98, ledEmissive: 1.65, floodIntensity: 0.85, coneOpacity: 0.035, windowGlow: 0.8, waterSpec: 0.85,
    envIntensity: 0.9, cloudCover: 0.62, cloudLit: '#ffb27a', cloudShade: '#6b4670', cloudOpacity: 0.95, nightMix: 0.2,
    bloom: 0.2, bloomThreshold: 1.4, standeeTint: '#ffd9bd', grade: { sat: 1.1, contrast: 1.08, warm: 0.05 }
  },
  night: {
    label: '야간 매치데이 (Night)',
    skyTop: '#030816', skyMid: '#0a1938', skyHorizon: '#18336a', skyBot: '#050c1d',
    fogColor: '#0b1830', fogDensity: 0.0015,
    sunColor: '#8fb2ff', sunIntensity: 0.7, sunPos: [70, 95, 70],
    hemiSky: '#1e3a6e', hemiGround: '#101828', hemiIntensity: 0.14,
    exposure: 0.95, ledEmissive: 3.1, floodIntensity: 2.6, coneOpacity: 0.05, windowGlow: 1.9, waterSpec: 1.0,
    envIntensity: 0.32, cloudCover: 0.38, cloudLit: '#42598f', cloudShade: '#0b1630', cloudOpacity: 0.55, nightMix: 1.0,
    bloom: 0.3, bloomThreshold: 1.25, standeeTint: '#8aa6e0', grade: { sat: 1.04, contrast: 1.1, warm: -0.03 }
  }
};

export const TELEPORTS = {
  dock:    { pos: [0, 0, 100.8], yaw: 0, pitch: 0.12, zone: '입구 도크' },
  fanshop: { pos: [-26.5, 6, 66.0], yaw: Math.PI * 0.52, pitch: -0.04, zone: '에버튼 공식 팬 샵' },
  museum:  { pos: [26.5, 6, 66.0], yaw: -Math.PI * 0.52, pitch: -0.04, zone: '에버튼 구단 박물관' },
  locker:  { pos: [-14.2, 0, 45.2], yaw: Math.PI * 0.5, pitch: -0.05, zone: '홈 라커룸' },
  tunnel:  { pos: [0, 5.2, 56.5], yaw: 0, pitch: -0.18, zone: '선수 터널' },
  pitch:   { pos: [0, 0, 22.0], yaw: Math.PI * 0.5, pitch: 0.06, zone: '피치 중앙' },
  legends: { pos: [-24.0, 0, 7.2], yaw: Math.PI * 0.48, pitch: 0.02, zone: '레전드 존' },
};

