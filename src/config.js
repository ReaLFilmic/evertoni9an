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

export const COLLIDERS = [];
export function addCollider(minX, maxX, minZ, maxZ, minY = -2, maxY = 40, tag = 'wall') {
  COLLIDERS.push({ minX, maxX, minZ, maxZ, minY, maxY, tag });
}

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

export function getGroundHeight(x, z) {
  if (z >= 47 && z < 58 && x > -6.05 && x < 6.05) {
    const t = (z - 47) / 11;
    return t * CONFIG.deckY;
  }
  if (z >= 55 && z <= 86 && Math.abs(x) <= 62.2) {
    return CONFIG.deckY;
  }
  if (z > 86 && z <= 98 && Math.abs(x) <= 62.2) {
    const stepCount = 24;
    const run = 12 / stepCount;
    const rise = CONFIG.deckY / stepCount;
    const i = Math.min(stepCount - 1, Math.floor((98 - z) / run));
    return (i + 1) * rise;
  }
  if (z > 105.2) {
    return CONFIG.dockWaterY;
  }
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
    skyTop: '#2f6fc4', skyMid: '#7eaee3', skyHorizon: '#dbe8f4', skyBot: '#9ab2c7',
    fogColor: '#c3d5e6', fogDensity: 0.00145,
    sunColor: '#fff2da', sunIntensity: 3.1, sunPos: [-105, 108, 92],
    hemiSky: '#cfe2ff', hemiGround: '#595550', hemiIntensity: 0.30,
    exposure: 0.92, ledEmissive: 0.55, floodIntensity: 0.0, coneOpacity: 0.0,
    windowGlow: 0.22, signGlow: 0.08, haloOpacity: 0.04, uplightIntensity: 0.0, soffitGlow: 0.06,
    waterSpec: 0.68, envIntensity: 1.05, cloudCover: 0.52, cloudLit: '#ffffff', cloudShade: '#9ab1ca', cloudOpacity: 0.92, nightMix: 0.0,
    bloom: 0.09, bloomThreshold: 1.75, standeeTint: '#ffffff', grade: { sat: 1.04, contrast: 1.06, warm: 0.02 }
  },
  sunset: {
    label: '노을 (Sunset)',
    skyTop: '#233163', skyMid: '#7a597c', skyHorizon: '#f29a59', skyBot: '#473445',
    fogColor: '#8d6673', fogDensity: 0.00165,
    sunColor: '#ff9a52', sunIntensity: 2.75, sunPos: [-138, 28, 74],
    hemiSky: '#f7b48b', hemiGround: '#2f2c38', hemiIntensity: 0.24,
    exposure: 0.98, ledEmissive: 1.35, floodIntensity: 0.85, coneOpacity: 0.032,
    windowGlow: 1.48, signGlow: 0.95, haloOpacity: 0.42, uplightIntensity: 1.2, soffitGlow: 0.55,
    waterSpec: 0.92, envIntensity: 0.95, cloudCover: 0.58, cloudLit: '#ffb878', cloudShade: '#544363', cloudOpacity: 0.94, nightMix: 0.25,
    bloom: 0.16, bloomThreshold: 1.45, standeeTint: '#ffd9bd', grade: { sat: 1.09, contrast: 1.09, warm: 0.06 }
  },
  night: {
    label: '야간 매치데이 (Night)',
    skyTop: '#030816', skyMid: '#0b1936', skyHorizon: '#1b3158', skyBot: '#050b1a',
    fogColor: '#0c182d', fogDensity: 0.00145,
    sunColor: '#8eb1f5', sunIntensity: 0.72, sunPos: [70, 95, 70],
    hemiSky: '#1f3866', hemiGround: '#101521', hemiIntensity: 0.15,
    exposure: 0.96, ledEmissive: 2.4, floodIntensity: 2.7, coneOpacity: 0.048,
    windowGlow: 1.75, signGlow: 1.25, haloOpacity: 0.58, uplightIntensity: 1.65, soffitGlow: 0.65,
    waterSpec: 1.0, envIntensity: 0.34, cloudCover: 0.38, cloudLit: '#42598f', cloudShade: '#0b1630', cloudOpacity: 0.55, nightMix: 1.0,
    bloom: 0.22, bloomThreshold: 1.32, standeeTint: '#8aa6e0', grade: { sat: 1.03, contrast: 1.11, warm: -0.02 }
  }
};

export const TELEPORTS = {
  dock:    { pos: [26.0, 0, 101.2], yaw: 0.26, pitch: 0.14, zone: '입구 도크' },
  fanshop: { pos: [-26.5, 6, 66.0], yaw: Math.PI * 0.52, pitch: -0.04, zone: '에버튼 공식 팬 샵' },
  museum:  { pos: [26.5, 6, 66.0], yaw: -Math.PI * 0.52, pitch: -0.04, zone: '에버튼 구단 박물관' },
  locker:  { pos: [-14.2, 0, 45.2], yaw: Math.PI * 0.5, pitch: -0.05, zone: '홈 라커룸' },
  tunnel:  { pos: [0, 5.2, 56.5], yaw: 0, pitch: -0.18, zone: '선수 터널' },
  pitch:   { pos: [0, 0, 22.0], yaw: Math.PI * 0.5, pitch: 0.08, zone: '피치 중앙' },
  legends: { pos: [-24.0, 0, 7.2], yaw: Math.PI * 0.48, pitch: 0.02, zone: '레전드 존' },
};
