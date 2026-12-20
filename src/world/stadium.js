import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG, INTERACTABLES, TIME_PRESETS, addCollider, getGroundHeight } from '../config.js';
import { EXTRA_LOCKER_SQUAD, LEGENDS_DATA } from '../characters/legends.js';
import {
  ARCH_UPLIGHTS,
  CHANNEL_HALO_MATS,
  CHANNEL_SIGN_MATS,
  FLOOD_LIGHTS,
  FLOOD_PANELS,
  LAMP_LIGHTS,
  MAX_ANISO,
  UPLIGHT_MATS,
  VOLUMETRIC_CONES,
  WINDOW_MATS,
  blueGlassMat,
  brickMat,
  brickPbr,
  bronzeMat,
  charcoalBandMat,
  clearGlassMat,
  concreteMat,
  crestReliefMat,
  curtainGlassMat,
  curtainGlassPbr,
  darkGraniteMat,
  darkSteelMat,
  efcBlueMat,
  goldMat,
  granitePbr,
  ledBlueMat,
  pewterMat,
  plinthStoneMat,
  polycarbonateMat,
  precastMat,
  roofPanelMat,
  roofSoffitMat,
  scene,
  silverMetalMat,
  silverRoofMat,
  stadiumConcreteDark,
  stonePlazaMat,
  upperClerestoryMat,
  whiteStepMat,
  worldState,
} from '../engine/renderer.js';
import { makeFacadePair, makeGrassMaterial, makeRoofPanels, makeWaterNormal } from '../engine/photoreal.js';
import {
  loadTextureWithFallback,
  makeArchitecturalPlaqueTexture,
  makeChannelLetterTexture,
  makeEmblemTexture,
  makeFloorArrowTexture,
  makeFootballTexture,
  makeFrameArtTexture,
  makeGoalNetTexture,
  makeJerseyBackTexture,
  makeJerseyFrontTexture,
  makeLedStripTexture,
  makeMarbleTileTexture,
  makePitchTexture,
  makeSignTexture,
  makeSkylineWindowTexture,
  makeTacticsBoardTexture,
  makeTimelineTexture,
  makeWaterTexture,
  makeWoodFloorTexture,
  seededRand,
} from '../engine/textures.js';

// === SECTION: WORLD-SPACE PBR HELPERS ===
function cloneTileTex(tex, rx = 1, ry = 1) {
  const c = tex.clone();
  c.repeat.set(rx, ry);
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.anisotropy = Math.min(16, MAX_ANISO);
  c.needsUpdate = true;
  return c;
}

// 공유 1024px 적갈색 도크 벽돌 & 다크 화강암 월드 UV 머티리얼 (텍스처 캔버스 재생성 없음)
export const brickWorldMat = new THREE.MeshStandardMaterial({
  map: cloneTileTex(brickPbr.albedo, 1, 1),
  normalMap: cloneTileTex(brickPbr.normal, 1, 1),
  normalScale: new THREE.Vector2(1.12, 1.12),
  roughnessMap: cloneTileTex(brickPbr.roughness, 1, 1),
  roughness: 0.94,
  metalness: 0.02,
});

export const graniteWorldMat = new THREE.MeshStandardMaterial({
  map: cloneTileTex(granitePbr.albedo, 1, 1),
  normalMap: cloneTileTex(granitePbr.normal, 1, 1),
  normalScale: new THREE.Vector2(1.05, 1.05),
  roughnessMap: cloneTileTex(granitePbr.roughness, 1, 1),
  roughness: 0.84,
  metalness: 0.04,
});

// BoxGeometry 각 면의 실제 미터 크기에 맞춰 UV 타일링을 자동 적용해 벽돌 늘어남 방지
export function makeWorldBoxGeo(w, h, d, tileW = 6.4, tileH = 4.2) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const nrm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    let u = uv.getX(i), v = uv.getY(i);
    if (nx > 0.5) {
      u *= d / tileW;
      v *= h / tileH;
    } else if (ny > 0.5) {
      u *= w / tileW;
      v *= d / tileW;
    } else {
      u *= w / tileW;
      v *= h / tileH;
    }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return g;
}

export function makeWorldCylGeo(rt, rb, h, segs = 24, tileU = 6.4, tileV = 4.2) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  const uv = g.attributes.uv;
  const nrm = g.attributes.normal;
  const avgR = (rt + rb) * 0.5;
  const circ = 2 * Math.PI * avgR;
  for (let i = 0; i < uv.count; i++) {
    const ny = Math.abs(nrm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, uv.getX(i) * (avgR * 2 / tileU), uv.getY(i) * (avgR * 2 / tileU));
    } else {
      uv.setXY(i, uv.getX(i) * (circ / tileU), uv.getY(i) * (h / tileV));
    }
  }
  uv.needsUpdate = true;
  return g;
}

function makeCurtainBayMat(w, h, bayW = 9.0, bayH = 16.0) {
  const m = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: cloneTileTex(curtainGlassPbr.map, Math.max(1, w / bayW), Math.max(1, h / bayH)),
    emissive: '#ffffff',
    emissiveMap: cloneTileTex(curtainGlassPbr.emissiveMap, Math.max(1, w / bayW), Math.max(1, h / bayH)),
    emissiveIntensity: TIME_PRESETS.day.windowGlow,
    roughnessMap: cloneTileTex(curtainGlassPbr.roughnessMap, Math.max(1, w / bayW), Math.max(1, h / bayH)),
    roughness: 0.24,
    metalness: 0.58,
    envMapIntensity: 1.3,
  });
  WINDOW_MATS.push(m);
  return m;
}

// 벽면 하단/파일런을 타고 오르는 부드러운 건축용 상향 워시 그라데이션 텍스처
const _uplightTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0.0, 'rgba(255, 198, 128, 0.95)');
  g.addColorStop(0.32, 'rgba(255, 178, 102, 0.52)');
  g.addColorStop(0.75, 'rgba(255, 160, 88, 0.14)');
  g.addColorStop(1.0, 'rgba(255, 150, 76, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  const rad = ctx.createRadialGradient(64, 240, 8, 64, 200, 95);
  rad.addColorStop(0.0, 'rgba(255,235,190,0.45)');
  rad.addColorStop(1.0, 'rgba(255,200,120,0.0)');
  ctx.globalCompositeOperation = 'destination-in';
  const hMask = ctx.createLinearGradient(0, 0, 128, 0);
  hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  hMask.addColorStop(0.28, 'rgba(255,255,255,1)');
  hMask.addColorStop(0.72, 'rgba(255,255,255,1)');
  hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hMask;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

function addUplightWash(parent, x, y, z, rotY, w, h) {
  const mat = new THREE.MeshBasicMaterial({
    map: _uplightTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  UPLIGHT_MATS.push(mat);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y + h / 2, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

// 다층 알파 컷아웃 압출 3D 채널 레터링 간판 + 은은한 후광 백라이트 + 스틸 지지 레일
export function addChannelSign(text, x, y, z, rotY, {
  targetHeight = 3.2,
  maxWidth = 54,
  depth = 0.36,
  layers = 6,
  faceColor = '#f2efe8',
  sideColor = '#1f252f',
  emissiveColor = '#ffe0ad',
  haloColor = '#ffcf87',
  letterSpacing = 12,
  font = '800 180px "Helvetica Neue", Arial, system-ui, sans-serif',
  withRails = true,
  railColorMat = charcoalBandMat,
  parent = shellGroup,
} = {}) {
  const { tex: faceTex, aspect } = makeChannelLetterTexture(text, {
    font,
    color: faceColor,
    letterSpacing,
    padX: 48,
    padY: 36,
    shadowBlur: 0,
  });
  const { tex: sideTex } = makeChannelLetterTexture(text, {
    font,
    color: sideColor,
    letterSpacing,
    padX: 48,
    padY: 36,
    shadowBlur: 0,
  });
  const { tex: haloTex } = makeChannelLetterTexture(text, {
    font,
    color: haloColor,
    letterSpacing,
    padX: 64,
    padY: 56,
    shadowBlur: 28,
    shadowColor: haloColor,
  });

  let h = targetHeight;
  let w = h * aspect;
  if (w > maxWidth) {
    w = maxWidth;
    h = w / aspect;
  }

  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;

  if (withRails) {
    const railW = w * 0.96;
    for (const ry of [-h * 0.24, h * 0.24]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.14, 0.18), railColorMat);
      rail.position.set(0, ry, -depth - 0.14);
      grp.add(rail);
    }
    const postCount = Math.max(2, Math.round(railW / 6.5));
    for (let i = 0; i <= postCount; i++) {
      const px = -railW * 0.48 + (i / postCount) * railW * 0.96;
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, h * 0.62, 0.34), railColorMat);
      br.position.set(px, 0, -depth - 0.22);
      grp.add(br);
    }
  }

  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: TIME_PRESETS.day.haloOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  CHANNEL_HALO_MATS.push(haloMat);
  const haloPlane = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.03, h * 1.15), haloMat);
  haloPlane.position.z = -depth - 0.04;
  grp.add(haloPlane);

  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    alphaTest: 0.42,
    roughness: 0.62,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const planeGeo = new THREE.PlaneGeometry(w, h);
  for (let i = 0; i < layers; i++) {
    const t = i / Math.max(1, layers - 1);
    const lm = new THREE.Mesh(planeGeo, sideMat);
    lm.position.z = -depth * (1 - t * 0.92);
    grp.add(lm);
  }

  const frontMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    alphaTest: 0.38,
    color: '#ffffff',
    roughness: 0.32,
    metalness: 0.38,
    emissive: emissiveColor,
    emissiveMap: faceTex,
    emissiveIntensity: TIME_PRESETS.day.signGlow,
    side: THREE.FrontSide,
  });
  CHANNEL_SIGN_MATS.push(frontMat);
  const frontMesh = new THREE.Mesh(planeGeo, frontMat);
  frontMesh.position.z = 0.015;
  grp.add(frontMesh);

  parent.add(grp);
  return { group: grp, frontMat, width: w, height: h };
}

// === SECTION: WORLD - EXTERIOR PLAZA ===
// Surrounding granite-sett dock plaza apron (z: -125..105)
export const plazaGround = new THREE.Mesh(new THREE.BoxGeometry(310, 1.0, 230), stonePlazaMat);
plazaGround.position.set(0, -0.5, -10);
plazaGround.receiveShadow = true;
scene.add(plazaGround);

// Deeper ground below dock perimeter to avoid horizon gaps
export const seaBed = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 900),
  new THREE.MeshStandardMaterial({ color: '#081523', roughness: 1.0 })
);
seaBed.rotation.x = -Math.PI / 2;
seaBed.position.set(0, -3.5, 40);
scene.add(seaBed);

// Bramley-Moore Dock Quay Wall (along z = 105, weathered dark granite ashlar PBR)
export const quayWall = new THREE.Mesh(makeWorldBoxGeo(310, 3.3, 1.6, 5.2, 2.2), graniteWorldMat);
quayWall.position.set(0, -1.55, 105.0);
quayWall.receiveShadow = true;
quayWall.castShadow = true;
scene.add(quayWall);
export const quayCoping = new THREE.Mesh(makeWorldBoxGeo(310, 0.3, 2.25, 4.4, 2.0), precastMat);
quayCoping.position.set(0, 0.14, 105.0);
quayCoping.receiveShadow = true;
scene.add(quayCoping);

// Subtle waterline algae/tide band along quay face
const tideBand = new THREE.Mesh(
  new THREE.BoxGeometry(310, 0.65, 1.68),
  new THREE.MeshStandardMaterial({ color: '#1b2621', roughness: 0.45, metalness: 0.08 })
);
tideBand.position.set(0, -1.35, 105.0);
scene.add(tideBand);

// Dock Water Surface (z > 105)
worldState.waterTex = makeWaterNormal();
export const waterMat = new THREE.MeshStandardMaterial({
  color: '#0b2538',
  roughness: 0.08,
  metalness: 0.02,
  normalMap: worldState.waterTex,
  normalScale: new THREE.Vector2(0.58, 0.58),
  envMapIntensity: 1.1,
});
worldState.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 260, 48, 24), waterMat);
worldState.waterMesh.rotation.x = -Math.PI / 2;
worldState.waterMesh.position.set(0, CONFIG.dockWaterY, 235);
worldState.waterMesh.receiveShadow = true;
scene.add(worldState.waterMesh);

// Dock Promenade Heritage Curved Railings & Cast-Iron Bollards along z = 104.3
addCollider(-155, 155, 104.0, 106.0, -2, 8, 'dock_rail');
export const railPostGeo = new THREE.CylinderGeometry(0.055, 0.075, 1.14, 8);
export const railPosts = new THREE.InstancedMesh(railPostGeo, darkSteelMat, 80);
export const tmpM = new THREE.Matrix4();
for (let i = 0; i < 80; i++) {
  const rx = -140 + i * 3.54;
  tmpM.makeTranslation(rx, 0.57, 104.3);
  railPosts.setMatrixAt(i, tmpM);
}
railPosts.instanceMatrix.needsUpdate = true;
railPosts.castShadow = true;
scene.add(railPosts);
export const topRail = new THREE.Mesh(new THREE.BoxGeometry(282, 0.085, 0.095), darkSteelMat);
topRail.position.set(0, 1.14, 104.3); scene.add(topRail);
export const midRail = new THREE.Mesh(new THREE.BoxGeometry(282, 0.05, 0.06), darkSteelMat);
midRail.position.set(0, 0.66, 104.3); scene.add(midRail);
const lowRail = new THREE.Mesh(new THREE.BoxGeometry(282, 0.045, 0.05), darkSteelMat);
lowRail.position.set(0, 0.30, 104.3); scene.add(lowRail);

// Historic cast-iron dock bollards (계선주) with flared mushroom caps
const bollardMat = new THREE.MeshStandardMaterial({ color: '#1a1e24', roughness: 0.52, metalness: 0.78 });
for (let x = -110; x <= 132; x += 22) {
  const bGroup = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.14, 12), bollardMat);
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.52, 12), bollardMat);
  waist.position.y = 0.32;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.18, 12), bollardMat);
  collar.position.y = 0.64;
  const horn = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 8), bollardMat);
  horn.scale.set(1.0, 0.42, 1.0);
  horn.position.y = 0.74;
  bGroup.add(plinth, waist, collar, horn);
  bGroup.position.set(x, 0.29, 105.2);
  bGroup.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(bGroup);
}

// Dock Street Lamps & Benches along Promenade
export function addStreetLamp(x, y, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 10), charcoalBandMat);
  base.position.y = 0.45;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 6.2, 8), charcoalBandMat);
  pole.position.y = 3.55; pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 1.25), charcoalBandMat);
  arm.position.set(0, 6.55, -0.45);
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.12, 10), charcoalBandMat);
  hood.position.set(0, 6.48, -0.95);
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffcf80', emissiveIntensity: 0.25 });
  LAMP_LIGHTS.push(bulbMat);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), bulbMat);
  bulb.position.set(0, 6.32, -0.95);
  g.add(base, pole, arm, hood, bulb);
  g.position.set(x, y, z);
  scene.add(g);
}
for (let x = -112; x <= 140; x += 28) addStreetLamp(x, 0, 102.0);
for (const x of [-54, -26, 26, 54]) addStreetLamp(x, 6, 82.8);

export function addBench(x, y, z, rotY = 0) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#6e4d34', roughness: 0.78 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.62), wood); seat.position.y = 0.48;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.08), wood); back.position.set(0, 0.78, 0.28);
  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.54), darkSteelMat); leg1.position.set(-1.1, 0.24, 0);
  const leg2 = leg1.clone(); leg2.position.x = 1.1;
  g.add(seat, back, leg1, leg2);
  g.position.set(x, y, z); g.rotation.y = rotY;
  scene.add(g);
}
for (const x of [-38, -16, 16, 38, -68, 68, 96]) addBench(x, 0, 102.6, 0);

// Upper Entrance Deck (y = 6, x: -62..62, z: 76..86) & Wide Stepped Plaza (z: 86..98)
export const deckBox = new THREE.Mesh(new THREE.BoxGeometry(124, CONFIG.deckY, 10.2), whiteStepMat);
deckBox.position.set(0, CONFIG.deckY / 2, 81.1);
deckBox.receiveShadow = true; deckBox.castShadow = true;
scene.add(deckBox);

// Decorative Everton Blue carpet runner leading into main atrium portal
export const runnerMat = new THREE.MeshStandardMaterial({ color: '#003399', roughness: 0.72 });
export const deckRunner = new THREE.Mesh(new THREE.BoxGeometry(18, 0.08, 10.4), runnerMat);
deckRunner.position.set(0, CONFIG.deckY + 0.02, 81.0);
scene.add(deckRunner);

// Grand Granite/Stone Steps (24 wide risers from z=98, y=0 up to z=86, y=6)
export const stepCount = 24;
export const stepRun = 12 / stepCount;
export const stepRise = CONFIG.deckY / stepCount;
for (let i = 0; i < stepCount; i++) {
  const h = (i + 1) * stepRise;
  const st = new THREE.Mesh(
    new THREE.BoxGeometry(124, h, stepRun + 0.04),
    i % 2 === 0 ? whiteStepMat : precastMat
  );
  st.position.set(0, h / 2, 98 - (i + 0.5) * stepRun);
  st.receiveShadow = true;
  scene.add(st);
}
// Retaining Side Walls (world-scaled brick + dark granite coping, exact colliders kept!)
for (const side of [-1, 1]) {
  const rw = new THREE.Mesh(makeWorldBoxGeo(1.6, 7.2, 22.8, 5.4, 3.6), brickWorldMat);
  rw.position.set(side * 62.8, 3.6, 87.2);
  rw.castShadow = true; rw.receiveShadow = true;
  scene.add(rw);
  const cap = new THREE.Mesh(makeWorldBoxGeo(2.05, 0.34, 23.1, 4.0, 2.0), graniteWorldMat);
  cap.position.set(side * 62.8, 7.25, 87.2); scene.add(cap);
  addCollider(side > 0 ? 62.0 : -64.0, side > 0 ? 64.0 : -62.0, 75.5, 98.8, -1, 16, 'plaza_side_wall');
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 12.6), charcoalBandMat);
  rail.position.set(side * 16.5, 3.55, 92.0);
  rail.rotation.x = Math.atan2(6, 12);
  scene.add(rail);
}
// Subtle architectural deck edge line (kept exported for compatibility)
export const deckLed = new THREE.Mesh(new THREE.BoxGeometry(124, 0.11, 0.16), ledBlueMat);
deckLed.position.set(0, CONFIG.deckY + 0.05, 86.02);
scene.add(deckLed);

// Subtle coastal planter beds on plaza sides
for (const px of [-50, -32, 32, 50]) {
  const bed = new THREE.Mesh(makeWorldBoxGeo(8, 0.65, 2.4, 3.6, 2.0), graniteWorldMat);
  bed.position.set(px, CONFIG.deckY + 0.32, 84.3);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.12, 1.8), new THREE.MeshStandardMaterial({ color: '#2b542c', roughness: 0.95 }));
  soil.position.set(px, CONFIG.deckY + 0.66, 84.3);
  scene.add(bed, soil);
  for (let t = -2.4; t <= 2.4; t += 2.4) {
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.78, 1), new THREE.MeshStandardMaterial({ color: '#335d34', roughness: 0.9 }));
    bush.position.set(px + t, CONFIG.deckY + 1.05, 84.3);
    bush.scale.set(1.08, 0.78, 1.0);
    scene.add(bush);
  }
}

// === SECTION: WORLD - STADIUM SHELL (v3 Photoreal Masonry + Curtain Wall + Steel Roof) ===
export const shellGroup = new THREE.Group();
scene.add(shellGroup);

export function addFacadeWall(cx, cz, w, d, h = 22, y0 = 0, mat = brickWorldMat) {
  const m = new THREE.Mesh(mat === brickWorldMat ? makeWorldBoxGeo(w, h, d, 6.2, 4.0) : new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(cx, y0 + h / 2, cz);
  m.castShadow = true; m.receiveShadow = true;
  shellGroup.add(m);
  return m;
}

// Backing masonry/structural core (recessed inward so vertical brick piers & glazed bays have true depth!)
addFacadeWall(-58, 74.9, 84, 1.6, 22.2, 0, brickWorldMat);  // South-West core
addFacadeWall(58, 74.9, 84, 1.6, 22.2, 0, brickWorldMat);   // South-East core
addFacadeWall(0, 75.5, 32, 2.2, 5.4, 16.8, brickWorldMat);  // Lintel over main entrance portal (clear y: 6..16.8!)
addCollider(-102, -16, 74.2, 77.8, -1, 28, 'south_wall_w');
addCollider(16, 102, 74.2, 77.8, -1, 28, 'south_wall_e');

addFacadeWall(0, -74.9, 200, 1.8, 22.2, 0, brickWorldMat);
addFacadeWall(-98.9, 0, 1.8, 152, 22.2, 0, brickWorldMat);
addFacadeWall(98.9, 0, 1.8, 152, 22.2, 0, brickWorldMat);
addCollider(-102, 102, -78, -74, -1, 28, 'north_wall');
addCollider(-102, -98, -78, 78, -1, 28, 'west_wall');
addCollider(98, 102, -78, 78, -1, 28, 'east_wall');

// 리세스드 유리 커튼월 + 수직 적갈색 벽돌 핀/필라스터 + 블랙 스틸 포디움 밴드 배치 헬퍼
const _pierGeoWide = makeWorldBoxGeo(2.05, 15.8, 1.85, 5.8, 4.0);
const _pierGeoSlim = makeWorldBoxGeo(1.05, 15.8, 1.55, 5.8, 4.0);
const _pierGeoGround = makeWorldBoxGeo(2.15, 6.2, 2.05, 5.8, 4.0);
const _pierWideMatrices = [];
const _pierSlimMatrices = [];
const _pierGroundMatrices = [];
const _mullionMatrices = [];
const qRot = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);
export { qRot, yAxis };

function pushTransform(arr, x, y, z, ry, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  qRot.setFromAxisAngle(yAxis, ry);
  m.compose(new THREE.Vector3(x, y, z), qRot, new THREE.Vector3(sx, sy, sz));
  arr.push(m);
}

// 한 개 파사드 세그먼트(수평 구간)에 화강암 기단, 1층 포디움 글레이징, 상부 유리 커튼월, 수직 벽돌 핀 생성
function buildFacadeSegment({
  axis, coord, dir, start, end, yBase = 0, excludeRanges = [], includeGround = true,
}) {
  const len = end - start;
  const mid = (start + end) * 0.5;
  const ry = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  const place = (along, depthOff, y, w, h, d, mat, isWorldGranite = false) => {
    const bw = axis === 'z' ? w : d;
    const bd = axis === 'z' ? d : w;
    const x = axis === 'z' ? along : coord + dir * depthOff;
    const z = axis === 'z' ? coord + dir * depthOff : along;
    const geo = isWorldGranite ? makeWorldBoxGeo(bw, h, bd, 4.8, 2.2) : new THREE.BoxGeometry(bw, h, bd);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    if (h > 1.5 || d > 0.8) mesh.castShadow = true;
    shellGroup.add(mesh);
    return mesh;
  };

  // Recessed main glass curtain wall (y: 6.2..22.0)
  const glassW = len;
  const gMat = makeCurtainBayMat(glassW, 15.8, 8.6, 15.8);
  const gx = axis === 'z' ? mid : coord + dir * 0.28;
  const gz = axis === 'z' ? coord + dir * 0.28 : mid;
  const glassPlane = new THREE.Mesh(new THREE.PlaneGeometry(glassW, 15.8), gMat);
  glassPlane.position.set(gx, 14.1, gz);
  glassPlane.rotation.y = ry;
  shellGroup.add(glassPlane);

  // Horizontal charcoal steel spandrel bands framing each hospitality floor
  for (const sy of [6.35, 11.45, 16.65, 22.05]) {
    place(mid, sy === 6.35 || sy === 22.05 ? 1.15 : 0.72, sy, len + 0.2, sy === 22.05 ? 0.92 : 0.62, sy === 6.35 || sy === 22.05 ? 1.85 : 0.95, charcoalBandMat);
  }

  // Ground-floor dark granite base plinth & warmly lit glazed lobby bays (y: 0..6.2)
  if (includeGround) {
    place(mid, 1.0, 0.58, len + 0.4, 1.16, 1.9, graniteWorldMat, true);
    const lobbyMat = makeCurtainBayMat(glassW, 4.9, 6.4, 5.2);
    const lMesh = new THREE.Mesh(new THREE.PlaneGeometry(glassW, 4.9), lobbyMat);
    lMesh.position.set(axis === 'z' ? mid : coord + dir * 0.45, 3.6, axis === 'z' ? coord + dir * 0.45 : mid);
    lMesh.rotation.y = ry;
    shellGroup.add(lMesh);
    // Low charcoal ground-level framing header canopy
    place(mid, 1.45, 6.08, len + 0.2, 0.42, 1.5, charcoalBandMat);
  }

  // Vertical brick fins/pilasters (alternating wide piers + slim fins for iconic Dockland rhythm)
  const step = 3.2;
  let idx = 0;
  for (let a = start + 1.2; a <= end - 1.2; a += step) {
    if (excludeRanges.some(([e0, e1]) => a > e0 - 0.8 && a < e1 + 0.8)) {
      idx++;
      continue;
    }
    const isWide = idx % 3 === 0;
    const fx = axis === 'z' ? a : coord + dir * (isWide ? 1.02 : 0.85);
    const fz = axis === 'z' ? coord + dir * (isWide ? 1.02 : 0.85) : a;
    if (isWide) {
      pushTransform(_pierWideMatrices, fx, 14.2, fz, ry);
      if (includeGround) pushTransform(_pierGroundMatrices, axis === 'z' ? a : coord + dir * 1.1, 3.1, axis === 'z' ? coord + dir * 1.1 : a, ry);
    } else {
      pushTransform(_pierSlimMatrices, fx, 14.2, fz, ry);
    }
    // Slender steel mullion midway between brick piers
    if (a + step * 0.5 < end - 1.0 && !excludeRanges.some(([e0, e1]) => a + step * 0.5 > e0 && a + step * 0.5 < e1)) {
      const mx = axis === 'z' ? a + step * 0.5 : coord + dir * 0.42;
      const mz = axis === 'z' ? coord + dir * 0.42 : a + step * 0.5;
      pushTransform(_mullionMatrices, mx, 14.1, mz, ry, 1, 1, 1);
    }
    // Periodic warm architectural uplight grazing along main facade brick bays
    if (includeGround && idx % 6 === 2) {
      const ux = axis === 'z' ? a : coord + dir * 1.98;
      const uz = axis === 'z' ? coord + dir * 1.98 : a;
      addUplightWash(shellGroup, ux, 6.5, uz, ry, 2.8, 7.6);
    }
    idx++;
  }
}

// 4면 파사드 구간 빌드 (남측 포털 x:-16..16 비워둠, 파일런 위치 ±46/±0 제외)
buildFacadeSegment({ axis: 'z', coord: 75.8, dir: 1, start: -76.5, end: -16.6, excludeRanges: [[-52.2, -39.8]], includeGround: false });
buildFacadeSegment({ axis: 'z', coord: 75.8, dir: 1, start: 16.6, end: 76.5, excludeRanges: [[39.8, 52.2]], includeGround: false });
// 남측 코너 드럼 인접 저층부(y:0..6) 화강암 기단 & 글레이징 (중앙 계단 x:-62..62 외곽 구간)
for (const [s0, s1] of [[-78, -63.4], [63.4, 78]]) {
  const m = (s0 + s1) * 0.5;
  const w = s1 - s0;
  const gp = new THREE.Mesh(makeWorldBoxGeo(w, 6.2, 2.0, 4.8, 2.2), graniteWorldMat);
  gp.position.set(m, 3.1, 76.8); gp.castShadow = true; gp.receiveShadow = true;
  shellGroup.add(gp);
  const gLobby = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.2, 4.4), makeCurtainBayMat(w - 1.2, 4.4, 6.0, 4.8));
  gLobby.position.set(m, 3.1, 77.88);
  shellGroup.add(gLobby);
}
buildFacadeSegment({ axis: 'z', coord: -75.8, dir: -1, start: -76.5, end: 76.5, excludeRanges: [[-6.5, 6.5]], includeGround: true });
buildFacadeSegment({ axis: 'x', coord: -99.8, dir: -1, start: -52.5, end: 52.5, excludeRanges: [[-6.5, 6.5]], includeGround: true });
buildFacadeSegment({ axis: 'x', coord: 99.8, dir: 1, start: -52.5, end: 52.5, excludeRanges: [[-6.5, 6.5]], includeGround: true });

// Flush InstancedMesh vertical brick fins & steel mullions
const _pierWideInst = new THREE.InstancedMesh(_pierGeoWide, brickWorldMat, Math.max(1, _pierWideMatrices.length));
_pierWideMatrices.forEach((m, i) => _pierWideInst.setMatrixAt(i, m));
_pierWideInst.instanceMatrix.needsUpdate = true;
_pierWideInst.castShadow = true; _pierWideInst.receiveShadow = true;
shellGroup.add(_pierWideInst);

const _pierSlimInst = new THREE.InstancedMesh(_pierGeoSlim, brickWorldMat, Math.max(1, _pierSlimMatrices.length));
_pierSlimMatrices.forEach((m, i) => _pierSlimInst.setMatrixAt(i, m));
_pierSlimInst.instanceMatrix.needsUpdate = true;
_pierSlimInst.castShadow = true; _pierSlimInst.receiveShadow = true;
shellGroup.add(_pierSlimInst);

const _pierGroundInst = new THREE.InstancedMesh(_pierGeoGround, brickWorldMat, Math.max(1, _pierGroundMatrices.length));
_pierGroundMatrices.forEach((m, i) => _pierGroundInst.setMatrixAt(i, m));
_pierGroundInst.instanceMatrix.needsUpdate = true;
_pierGroundInst.castShadow = true; _pierGroundInst.receiveShadow = true;
shellGroup.add(_pierGroundInst);

const _mullionGeo = new THREE.BoxGeometry(0.18, 15.8, 0.28);
const _mullionInst = new THREE.InstancedMesh(_mullionGeo, charcoalBandMat, Math.max(1, _mullionMatrices.length));
_mullionMatrices.forEach((m, i) => _mullionInst.setMatrixAt(i, m));
_mullionInst.instanceMatrix.needsUpdate = true;
shellGroup.add(_mullionInst);

// Rounded Corner Brick Drums with radial fluted brick piers + granite plinth + curtain glass reveal
export const cornerDrumGeo = makeWorldCylGeo(12.8, 12.8, 22.4, 24, 6.2, 4.0);
const _drumFinGeo = makeWorldBoxGeo(1.15, 16.0, 1.85, 5.8, 4.0);
const _drumFinMatrices = [];
for (const [cx, cz] of [[-90, 66], [90, 66], [-90, -66], [90, -66]]) {
  const sxd = Math.sign(cx), szd = Math.sign(cz);
  const drum = new THREE.Mesh(cornerDrumGeo, brickWorldMat);
  drum.position.set(cx, 11.2, cz);
  drum.castShadow = true; drum.receiveShadow = true;
  shellGroup.add(drum);

  // Recessed glazed cylinder band between fluted drum piers
  const drumGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(13.15, 13.15, 15.6, 24, 1, true),
    makeCurtainBayMat(28, 15.6, 8.6, 15.8)
  );
  drumGlass.position.set(cx, 14.2, cz);
  shellGroup.add(drumGlass);

  // Dark granite drum plinth & charcoal horizontal crown bands
  const plinth = new THREE.Mesh(makeWorldCylGeo(14.1, 14.15, 1.4, 24, 5.0, 2.2), graniteWorldMat);
  plinth.position.set(cx, 0.7, cz); plinth.receiveShadow = true;
  shellGroup.add(plinth);
  for (const [ryBand, rRad, hBand] of [[6.2, 14.05, 0.65], [16.65, 13.8, 0.42], [22.1, 14.15, 1.0]]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rRad, rRad, hBand, 24), charcoalBandMat);
    ring.position.set(cx, ryBand, cz);
    shellGroup.add(ring);
  }

  // Radial brick fins around the drum perimeter
  for (let k = 0; k < 20; k++) {
    const ang = (k / 20) * Math.PI * 2;
    const fx = cx + Math.cos(ang) * 13.4;
    const fz = cz + Math.sin(ang) * 13.4;
    pushTransform(_drumFinMatrices, fx, 14.2, fz, -ang + Math.PI / 2);
  }
  addCollider(cx - 4, cx + 4, szd > 0 ? 77.8 : -79.6, szd > 0 ? 79.6 : -77.8, -1, 28, 'drum_cap');
  addCollider(sxd > 0 ? 102 : -103.5, sxd > 0 ? 103.5 : -102, cz - 4, cz + 4, -1, 28, 'drum_side');
}
const _drumFinInst = new THREE.InstancedMesh(_drumFinGeo, brickWorldMat, _drumFinMatrices.length);
_drumFinMatrices.forEach((m, i) => _drumFinInst.setMatrixAt(i, m));
_drumFinInst.instanceMatrix.needsUpdate = true;
_drumFinInst.castShadow = true; _drumFinInst.receiveShadow = true;
shellGroup.add(_drumFinInst);

// Upper Clerestory Curtain Glass Ring & Exposed Structural V-Columns (y = 22.2..28.0)
// Matches interior bowl sunset clerestory photo (input_file_5.png) & exterior roof gap (input_file_8.png)
export const bandMat = charcoalBandMat;
for (const [px, pz, w, d] of [[0, 75.8, 198, 0.22], [0, -75.8, 198, 0.22], [-99.8, 0, 0.22, 151], [99.8, 0, 0.22, 151]]) {
  const glz = new THREE.Mesh(new THREE.BoxGeometry(w, 6.2, d), upperClerestoryMat);
  glz.position.set(px, 25.4, pz);
  shellGroup.add(glz);
}
export const louverMat = charcoalBandMat;
export const louverGeo = new THREE.BoxGeometry(0.28, 6.8, 0.55);
export const louverPositions = [];
for (let x = -90; x <= 90; x += 3.6) {
  louverPositions.push([x, 25.6, 76.2, 0]);
  louverPositions.push([x, 25.6, -76.2, 0]);
}
for (let z = -66; z <= 66; z += 3.6) {
  louverPositions.push([-100.2, 25.6, z, Math.PI / 2]);
  louverPositions.push([100.2, 25.6, z, Math.PI / 2]);
}
export const louvers = new THREE.InstancedMesh(louverGeo, louverMat, louverPositions.length);
louverPositions.forEach(([lx, ly, lz, ry], i) => {
  qRot.setFromAxisAngle(yAxis, ry);
  tmpM.compose(new THREE.Vector3(lx, ly, lz), qRot, new THREE.Vector3(1, 1, 1));
  louvers.setMatrixAt(i, tmpM);
});
louvers.instanceMatrix.needsUpdate = true;
shellGroup.add(louvers);

// Stepped Solid Brick Signature Pylons + Sculpted Bronze Everton Crest Relief + Stacked Channel Letters
export const emblemTex = loadTextureWithFallback('./assets/textures/crest.png', makeEmblemTexture(), { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, colorSpace: THREE.SRGBColorSpace });
export const emblemMat = crestReliefMat;

const _bronzeBackMat = new THREE.MeshStandardMaterial({
  color: '#4e3c24',
  roughness: 0.62,
  metalness: 0.68,
  alphaTest: 0.35,
  transparent: true,
  side: THREE.FrontSide,
});
new THREE.TextureLoader().load('./assets/textures/crest_relief.png', (t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  _bronzeBackMat.map = t;
  _bronzeBackMat.needsUpdate = true;
}, undefined, () => {});

export function addEmblemRelief(x, y, z, rotY, size = 6.6, { pylonY0 = 0, pylonH = 24.4, pylonW = 11.6, withUplight = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  // Stepped brick pylon rising proud of the glass curtain wall
  const body = new THREE.Mesh(makeWorldBoxGeo(pylonW, pylonH - pylonY0, 2.6, 5.8, 4.0), brickWorldMat);
  body.position.set(0, pylonY0 + (pylonH - pylonY0) * 0.5, -0.3);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  // Dark granite base plinth (ground-level pylons only) & precast coping cap
  if (pylonY0 <= 0.1) {
    const base = new THREE.Mesh(makeWorldBoxGeo(pylonW + 0.5, 1.35, 3.0, 4.8, 2.2), graniteWorldMat);
    base.position.set(0, 0.675, -0.2);
    g.add(base);
  }
  const coping = new THREE.Mesh(makeWorldBoxGeo(pylonW + 0.55, 0.45, 3.05, 4.2, 2.0), precastMat);
  coping.position.set(0, pylonH + 0.22, -0.22);
  g.add(coping);

  // Flanking pilaster reveals for authentic architectural shadow framing
  for (const sx of [-1, 1]) {
    const trim = new THREE.Mesh(makeWorldBoxGeo(0.75, pylonH - pylonY0, 0.42, 4.0, 4.0), brickWorldMat);
    trim.position.set(sx * (pylonW * 0.48), pylonY0 + (pylonH - pylonY0) * 0.5, 1.16);
    trim.castShadow = true;
    g.add(trim);
  }

  // Sculpted Bronze/Sandstone Crest Relief (multi-layer offset for crisp physical depth, zero neon rings!)
  const faceZ = 1.14;
  for (let d = 0; d < 3; d++) {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(size, size), _bronzeBackMat);
    back.position.set(0, y, faceZ + d * 0.06);
    g.add(back);
  }
  const face = new THREE.Mesh(new THREE.PlaneGeometry(size, size), crestReliefMat);
  face.position.set(0, y, faceZ + 0.22);
  g.add(face);

  // Stacked Matte Channel Letters directly beneath crest: EVERTON / FOOTBALL CLUB
  addChannelSign('EVERTON', 0, y - size * 0.66, faceZ + 0.30, 0, {
    targetHeight: 1.48, maxWidth: pylonW * 0.80, depth: 0.20, layers: 4,
    faceColor: '#eadbc0', sideColor: '#3a2d1d', emissiveColor: '#ffda9b', haloColor: '#ffc875',
    letterSpacing: 16, font: '800 180px Georgia, "Times New Roman", serif', withRails: false, parent: g,
  });
  addChannelSign('FOOTBALL CLUB', 0, y - size * 0.86, faceZ + 0.28, 0, {
    targetHeight: 0.62, maxWidth: pylonW * 0.72, depth: 0.14, layers: 3,
    faceColor: '#dcc8a4', sideColor: '#3a2d1d', emissiveColor: '#ffd48a', haloColor: '#ffbe66',
    letterSpacing: 22, font: '700 140px "Helvetica Neue", Arial, sans-serif', withRails: false, parent: g,
  });

  // Subtle concealed warm architectural uplight grazing upward along brickwork
  if (withUplight) {
    addUplightWash(g, 0, Math.max(pylonY0 + 0.2, y - size * 1.1), faceZ + 0.14, 0, pylonW * 0.82, 10.5);
    const pt = new THREE.PointLight('#ffd292', 0, 24, 1.35);
    pt.position.set(0, y - size * 0.55, faceZ + 3.2);
    g.add(pt);
    ARCH_UPLIGHTS.push(pt);
  }

  shellGroup.add(g);
}

// 5 Signature Crest Pylons (South West, South East, West, East, North)
addEmblemRelief(-46, 17.6, 77.1, 0, 6.4, { pylonY0: 6.0, pylonH: 24.4, pylonW: 11.4 });
addEmblemRelief(46, 17.6, 77.1, 0, 6.4, { pylonY0: 6.0, pylonH: 24.4, pylonW: 11.4 });
addEmblemRelief(-101.2, 16.2, 0, -Math.PI / 2, 7.2, { pylonY0: 0, pylonH: 24.6, pylonW: 12.2 });
addEmblemRelief(101.2, 16.2, 0, Math.PI / 2, 7.2, { pylonY0: 0, pylonH: 24.6, pylonW: 12.2 });
addEmblemRelief(0, 16.2, -77.1, Math.PI, 7.4, { pylonY0: 0, pylonH: 24.6, pylonW: 12.6 });

// Main Entrance Atrium Portal (Matte Charcoal Steel Frame + Clear Glass Wings, x: -16..16, z: 76)
export const portalGroup = new THREE.Group();
export const pPillarL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 16.2, 6.2), charcoalBandMat);
pPillarL.position.set(-16.2, 14.1, 77.5); pPillarL.castShadow = true;
export const pPillarR = pPillarL.clone(); pPillarR.position.x = 16.2;
for (const px of [-16.2, 16.2]) addCollider(px - 1.25, px + 1.25, 74.4, 80.7, 4, 24, 'portal_pillar');
export const pBeam = new THREE.Mesh(new THREE.BoxGeometry(36.2, 2.2, 6.8), charcoalBandMat);
pBeam.position.set(0, 22.0, 77.6); pBeam.castShadow = true;
export const pCanopy = new THREE.Mesh(new THREE.BoxGeometry(37.6, 0.72, 5.4), silverRoofMat);
pCanopy.position.set(0, 17.6, 80.3); pCanopy.castShadow = true;
export const pLed = new THREE.Mesh(new THREE.BoxGeometry(33.5, 0.16, 0.2), ledBlueMat);
pLed.position.set(0, 17.22, 82.8);
for (const side of [-1, 1]) {
  const glassWing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 10.6, 0.32), blueGlassMat);
  glassWing.position.set(side * 12.2, 11.4, 77.2);
  portalGroup.add(glassWing);
  const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.42, 11.0, 0.56), charcoalBandMat);
  frameV.position.set(side * 8.6, 11.5, 77.2);
  portalGroup.add(frameV);
  addCollider(side > 0 ? 8.4 : -17.5, side > 0 ? 17.5 : -8.4, 76.6, 78.2, 4, 18, 'portal_wing');
}
// Architectural brushed-metal portal plaque + warm understated channel title (zero neon blue box!)
export const portalSignTex = makeArchitecturalPlaqueTexture('SOUTH ATRIUM · BRAMLEY-MOORE DOCK', 'EVERTON FOOTBALL CLUB · EST. 1878 · NIL SATIS NISI OPTIMUM', 1600, 190);
export const portalSign = new THREE.Mesh(
  new THREE.BoxGeometry(24.0, 2.4, 0.24),
  new THREE.MeshStandardMaterial({ map: portalSignTex, roughness: 0.42, metalness: 0.55 })
);
portalSign.position.set(0, 19.6, 80.9);
const portalTrim = new THREE.Mesh(new THREE.BoxGeometry(24.3, 2.65, 0.16), charcoalBandMat);
portalTrim.position.set(0, 19.6, 80.76);
portalGroup.add(pPillarL, pPillarR, pBeam, pCanopy, pLed, portalTrim, portalSign);
shellGroup.add(portalGroup);

// Iconic Curved Standing-Seam Silver Aluminum Barrel Roof + Double Shell Soffit + Steel Warren Trusses
function perimeterPt(u, rx, rz) {
  const t = u * Math.PI * 2;
  const c = Math.cos(t), s = Math.sin(t);
  const p = 0.28;
  return [Math.sign(c) * Math.pow(Math.abs(c), p) * rx, Math.sign(s) * Math.pow(Math.abs(s), p) * rz];
}

function roofArchHeight(tu, tv) {
  const t = tu * Math.PI * 2;
  // Barrel arch sweeps higher along the long North/South waterfront flanks & curves gracefully lower over the ends
  const flankLift = 1.65 * Math.pow(Math.sin(t), 2) * (1 - tv * 0.22);
  const baseArch = 36.2 + Math.sin(tv * Math.PI) * 5.8 - tv * 8.9;
  return baseArch + flankLift;
}

export function buildCurvedRoof() {
  const roofGroup = new THREE.Group();
  const segsU = 64, segsV = 14;
  const stride = segsU + 1;

  // Build double-shell roof: outer silver standing-seam aluminum skin + inner ribbed warm soffit
  const outPos = [], outUv = [], outIdx = [];
  const sofPos = [], sofUv = [], sofIdx = [];

  for (let v = 0; v <= segsV; v++) {
    const tv = v / segsV; // 0 = inner opening rim, 1 = outer eaves bullnose
    const rx = 54 + tv * 50.8;
    const rz = 36 + tv * 44.8;
    for (let u = 0; u <= segsU; u++) {
      const tu = u / segsU;
      const [x, z] = perimeterPt(tu, rx, rz);
      const yTop = roofArchHeight(tu, tv);
      const thickness = 0.72 + Math.sin(tv * Math.PI) * 0.45;
      outPos.push(x, yTop, z);
      outUv.push(tu * 18, tv * 3.5);
      sofPos.push(x, yTop - thickness, z);
      sofUv.push(tu * 14, tv * 3.0);
    }
  }
  for (let v = 0; v < segsV; v++) {
    for (let u = 0; u < segsU; u++) {
      const a = v * stride + u;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Verified outward/upward winding for outer skin (dP/du × dP/dv points +Y)
      outIdx.push(a, b, c, b, d, c);
      // Inverted winding for inner underside soffit (normals point -Y down into stands/eaves)
      sofIdx.push(a, c, b, b, c, d);
    }
  }

  const outerGeo = new THREE.BufferGeometry();
  outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  outerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  outerGeo.setIndex(outIdx);
  outerGeo.computeVertexNormals();
  const outerRoof = new THREE.Mesh(outerGeo, roofPanelMat);
  outerRoof.castShadow = true;
  outerRoof.receiveShadow = true;
  roofGroup.add(outerRoof);

  const soffitGeo = new THREE.BufferGeometry();
  soffitGeo.setAttribute('position', new THREE.Float32BufferAttribute(sofPos, 3));
  soffitGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sofUv, 2));
  soffitGeo.setIndex(sofIdx);
  soffitGeo.computeVertexNormals();
  const soffitMesh = new THREE.Mesh(soffitGeo, roofSoffitMat);
  soffitMesh.receiveShadow = true;
  roofGroup.add(soffitMesh);

  // Rolled outer aluminum fascia bullnose edge wrapping tv = 1.0 downward to close shell thickness cleanly
  const edgePts = [], innerEdgePts = [];
  for (let u = 0; u <= segsU; u++) {
    const tu = u / segsU;
    const [ox, oz] = perimeterPt(tu, 104.8, 80.8);
    const oy = roofArchHeight(tu, 1.0);
    edgePts.push(new THREE.Vector3(ox, oy - 0.55, oz));
    const [ix, iz] = perimeterPt(tu, 54.0, 36.0);
    const iy = roofArchHeight(tu, 0.0);
    innerEdgePts.push(new THREE.Vector3(ix, iy - 0.4, iz));
  }
  const outerBullnose = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts, true), 96, 0.85, 10, true),
    roofPanelMat
  );
  const innerTrim = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerEdgePts, true), 72, 0.48, 8, true),
    charcoalBandMat
  );
  roofGroup.add(outerBullnose, innerTrim);

  // Translucent ribbed polycarbonate inner skylight band (matches interior bowl photo input_file_5.png!)
  const polyPos = [], polyUv = [], polyIdx = [];
  const polySegsV = 3;
  for (let v = 0; v <= polySegsV; v++) {
    const tv = (v / polySegsV) * 0.30;
    const rx = 54.2 + tv * 50.8;
    const rz = 36.2 + tv * 44.8;
    for (let u = 0; u <= segsU; u++) {
      const tu = u / segsU;
      const [x, z] = perimeterPt(tu, rx, rz);
      const y = roofArchHeight(tu, tv) - 1.15;
      polyPos.push(x, y, z);
      polyUv.push(tu * 18, v / polySegsV);
    }
  }
  for (let v = 0; v < polySegsV; v++) {
    for (let u = 0; u < segsU; u++) {
      const a = v * stride + u, b = a + 1, c = a + stride, d = c + 1;
      polyIdx.push(a, c, b, b, c, d);
    }
  }
  const polyGeo = new THREE.BufferGeometry();
  polyGeo.setAttribute('position', new THREE.Float32BufferAttribute(polyPos, 3));
  polyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(polyUv, 2));
  polyGeo.setIndex(polyIdx);
  polyGeo.computeVertexNormals();
  roofGroup.add(new THREE.Mesh(polyGeo, polycarbonateMat));

  // Exposed Steel Warren Roof Trusses (radial main cantilevers + inner rim ring + diagonal web struts via InstancedMesh!)
  const strutTransforms = [];
  const unitCyl = new THREE.CylinderGeometry(0.19, 0.19, 1.0, 6);
  const upVec = new THREE.Vector3(0, 1, 0);
  function pushStrut(p1, p2, thick = 1.0) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.05) return;
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir.normalize());
    const mat4 = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(thick, len, thick));
    strutTransforms.push(mat4);
  }

  // 1) Inner Perimeter Warren Truss Ring (above bowl opening, visible in input_file_5.png!)
  const ringSegs = 48;
  for (let i = 0; i < ringSegs; i++) {
    const u0 = i / ringSegs;
    const u1 = (i + 1) / ringSegs;
    const [x0, z0] = perimeterPt(u0, 54.4, 36.4);
    const [x1, z1] = perimeterPt(u1, 54.4, 36.4);
    const yt0 = roofArchHeight(u0, 0.0) - 0.7;
    const yt1 = roofArchHeight(u1, 0.0) - 0.7;
    const yb0 = yt0 - 2.4;
    const yb1 = yt1 - 2.4;
    const t0 = new THREE.Vector3(x0, yt0, z0), t1 = new THREE.Vector3(x1, yt1, z1);
    const b0 = new THREE.Vector3(x0, yb0, z0), b1 = new THREE.Vector3(x1, yb1, z1);
    pushStrut(t0, t1, 1.15);
    pushStrut(b0, b1, 1.25);
    pushStrut(t0, b0, 0.85);
    pushStrut(i % 2 === 0 ? t0 : b0, i % 2 === 0 ? b1 : t1, 0.78);
  }

  // 2) 32 Radial Cantilever Warren Trusses + Eaves V-Bracing Columns
  const radCount = 32;
  for (let i = 0; i < radCount; i++) {
    const tu = i / radCount;
    const t = tu * Math.PI * 2;
    const bays = 5;
    for (let b = 0; b < bays; b++) {
      const v0 = b / bays, v1 = (b + 1) / bays;
      const [x0, z0] = perimeterPt(tu, 54.4 + v0 * 48.0, 36.4 + v0 * 42.0);
      const [x1, z1] = perimeterPt(tu, 54.4 + v1 * 48.0, 36.4 + v1 * 42.0);
      const yt0 = roofArchHeight(tu, v0) - 0.85;
      const yt1 = roofArchHeight(tu, v1) - 0.85;
      const d0 = 2.6 + (1 - v0) * 0.9;
      const d1 = 2.6 + (1 - v1) * 0.9;
      const tp0 = new THREE.Vector3(x0, yt0, z0), tp1 = new THREE.Vector3(x1, yt1, z1);
      const bt0 = new THREE.Vector3(x0, yt0 - d0, z0), bt1 = new THREE.Vector3(x1, yt1 - d1, z1);
      pushStrut(tp0, tp1, 1.05);
      pushStrut(bt0, bt1, 1.15);
      pushStrut(tp0, bt0, 0.78);
      pushStrut(b % 2 === 0 ? tp0 : bt0, b % 2 === 0 ? bt1 : tp1, 0.72);
    }
    // Exterior structural columns & diagonal V-braces between masonry crown (y=22.2) & cantilevered eaves
    const [ex, ez] = perimeterPt(tu, 99.2, 75.8);
    const [ux, uz] = perimeterPt(tu, 102.8, 78.8);
    const eavesY = roofArchHeight(tu, 0.95) - 1.3;
    const basePt = new THREE.Vector3(ex, 22.1, ez);
    const topOut = new THREE.Vector3(ux, eavesY, uz);
    const [nx, nz] = perimeterPt((i + 0.5) / radCount, 102.8, 78.8);
    const topNext = new THREE.Vector3(nx, roofArchHeight((i + 0.5) / radCount, 0.95) - 1.3, nz);
    pushStrut(basePt, topOut, 1.15);
    pushStrut(basePt, topNext, 0.82);
  }

  // 3) 2 Concentric Steel Purlin Rings under overhang soffit
  for (const tv of [0.32, 0.68]) {
    for (let i = 0; i < 48; i++) {
      const u0 = i / 48, u1 = (i + 1) / 48;
      const [x0, z0] = perimeterPt(u0, 54.4 + tv * 48.0, 36.4 + tv * 42.0);
      const [x1, z1] = perimeterPt(u1, 54.4 + tv * 48.0, 36.4 + tv * 42.0);
      const y0 = roofArchHeight(u0, tv) - 3.3;
      const y1 = roofArchHeight(u1, tv) - 3.3;
      pushStrut(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1), 0.95);
    }
  }

  const trussMat = new THREE.MeshStandardMaterial({ color: '#39414c', roughness: 0.46, metalness: 0.78 });
  const trussInst = new THREE.InstancedMesh(unitCyl, trussMat, strutTransforms.length);
  strutTransforms.forEach((m, i) => trussInst.setMatrixAt(i, m));
  trussInst.instanceMatrix.needsUpdate = true;
  trussInst.castShadow = false;
  roofGroup.add(trussInst);

  shellGroup.add(roofGroup);
}
buildCurvedRoof();

// Front, Rear & Side 3D Extruded Channel Letter Roof Signage (replaces old neon BoxGeometry!)
const _heroSouthSign = addChannelSign('HILL DICKINSON STADIUM', 0, 27.6, 81.4, 0, {
  targetHeight: 3.4, maxWidth: 58, depth: 0.42, layers: 6,
  faceColor: '#f2f0ea', sideColor: '#1e242e', emissiveColor: '#ffe0aa', haloColor: '#ffd28c',
  letterSpacing: 14, withRails: true,
});
export const mainSignTex = _heroSouthSign.frontMat.map;
export const mainRoofSignMat = _heroSouthSign.frontMat;
export const mainRoofSign = _heroSouthSign.group;

const _heroNorthSign = addChannelSign('HILL DICKINSON STADIUM', 0, 27.6, -81.4, Math.PI, {
  targetHeight: 3.4, maxWidth: 58, depth: 0.42, layers: 6,
  faceColor: '#f2f0ea', sideColor: '#1e242e', emissiveColor: '#ffe0aa', haloColor: '#ffd28c',
  letterSpacing: 14, withRails: true,
});
export const rearRoofSign = _heroNorthSign.group;

addChannelSign('HILL DICKINSON STADIUM', 105.5, 26.8, 0, Math.PI / 2, {
  targetHeight: 3.1, maxWidth: 48, depth: 0.38, layers: 5,
  faceColor: '#f2f0ea', sideColor: '#1e242e', emissiveColor: '#ffe0aa', haloColor: '#ffd28c',
  letterSpacing: 14, withRails: true,
});
addChannelSign('HILL DICKINSON STADIUM', -105.5, 26.8, 0, -Math.PI / 2, {
  targetHeight: 3.1, maxWidth: 48, depth: 0.38, layers: 5,
  faceColor: '#f2f0ea', sideColor: '#1e242e', emissiveColor: '#ffe0aa', haloColor: '#ffd28c',
  letterSpacing: 14, withRails: true,
});

// === 1883 VICTORIAN HYDRAULIC ENGINE HOUSE (East Dockside — exact match to reference input_file_8.png) ===
export function buildHydraulicEngineHouse() {
  const eh = new THREE.Group();
  eh.position.set(128, 0, 79);

  const slateMat = new THREE.MeshStandardMaterial({ color: '#303642', roughness: 0.72, metalness: 0.14 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.52, metalness: 0.78 });
  const winWarmMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a3', emissive: '#ffbb66', emissiveIntensity: TIME_PRESETS.day.windowGlow * 0.9,
    roughness: 0.25, metalness: 0.25,
  });
  WINDOW_MATS.push(winWarmMat);

  // Main 2-story rectangular red-brick engine hall (18m × 12m × 10.6m)
  const hallW = 18.0, hallD = 12.0, hallH = 10.6;
  const hallBody = new THREE.Mesh(makeWorldBoxGeo(hallW, hallH, hallD, 5.4, 3.6), brickWorldMat);
  hallBody.position.set(0, hallH * 0.5, 0);
  hallBody.castShadow = true; hallBody.receiveShadow = true;
  eh.add(hallBody);

  // Granite base plinth & sandstone string courses + eaves dentil cornice
  const plinth = new THREE.Mesh(makeWorldBoxGeo(hallW + 0.45, 1.05, hallD + 0.45, 4.4, 2.0), graniteWorldMat);
  plinth.position.y = 0.52; plinth.receiveShadow = true;
  eh.add(plinth);
  for (const [cy, ch, ext] of [[5.35, 0.34, 0.32], [10.45, 0.52, 0.55]]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(hallW + ext, ch, hallD + ext), precastMat);
    band.position.y = cy; eh.add(band);
  }

  // Hipped dark slate roof + raised louvered roof monitor lantern
  const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(11.4, 4.0, 4), slateMat);
  hipRoof.rotation.y = Math.PI / 4;
  hipRoof.scale.set(1.22, 1.0, 0.85);
  hipRoof.position.y = hallH + 2.0;
  hipRoof.castShadow = true; hipRoof.receiveShadow = true;
  eh.add(hipRoof);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.5, 3.2), ironMat);
  lantern.position.y = hallH + 3.45;
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.1, 4), slateMat);
  lanternCap.rotation.y = Math.PI / 4; lanternCap.scale.set(1.52, 1.0, 0.72);
  lanternCap.position.y = hallH + 4.65;
  eh.add(lantern, lanternCap);

  // Helper: Victorian arched multi-pane window
  function addArchedWindow(wx, wy, wz, ry, w = 2.0, h = 2.8) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h * 0.65, 0.22), precastMat);
    frame.position.y = -h * 0.175;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h * 0.64), winWarmMat);
    glass.position.set(0, -h * 0.175, 0.12);
    const archGlass = new THREE.Mesh(new THREE.CircleGeometry(w * 0.5, 14, 0, Math.PI), winWarmMat);
    archGlass.position.set(0, h * 0.145, 0.12);
    const archRim = new THREE.Mesh(new THREE.RingGeometry(w * 0.48, w * 0.62, 16, 1, 0, Math.PI), brickWorldMat);
    archRim.position.set(0, h * 0.145, 0.13);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.22, 0.34), precastMat);
    sill.position.set(0, -h * 0.52, 0.08);
    // Multi-pane iron glazing bars
    const mV = new THREE.Mesh(new THREE.BoxGeometry(0.08, h * 0.94, 0.06), ironMat);
    mV.position.set(0, -0.04, 0.14);
    const mH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.06), ironMat);
    mH.position.set(0, -h * 0.14, 0.14);
    wg.add(frame, glass, archGlass, archRim, sill, mV, mH);
    eh.add(wg);
  }

  for (const bx of [-5.8, -1.9, 1.9, 5.8]) {
    addArchedWindow(bx, 3.05, hallD * 0.5 + 0.02, 0, 1.85, 2.55);
    addArchedWindow(bx, 7.8, hallD * 0.5 + 0.02, 0, 1.85, 2.65);
    addArchedWindow(bx, 3.05, -hallD * 0.5 - 0.02, Math.PI, 1.85, 2.55);
    addArchedWindow(bx, 7.8, -hallD * 0.5 - 0.02, Math.PI, 1.85, 2.65);
  }
  for (const bz of [-2.8, 2.8]) {
    addArchedWindow(hallW * 0.5 + 0.02, 3.05, bz, Math.PI / 2, 1.85, 2.55);
    addArchedWindow(hallW * 0.5 + 0.02, 7.8, bz, Math.PI / 2, 1.85, 2.65);
    addArchedWindow(-hallW * 0.5 - 0.02, 7.8, bz, -Math.PI / 2, 1.85, 2.65);
  }

  // Arched South entrance doorway facing dock walkway
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.4, 0.42), precastMat);
  doorFrame.position.set(-1.9, 1.7, hallD * 0.5 + 0.18);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.9, 0.25), ironMat);
  doorLeaf.position.set(-1.9, 1.45, hallD * 0.5 + 0.26);
  eh.add(doorFrame, doorLeaf);

  // Tall Square Hydraulic Accumulator / Clock Tower on West-South corner
  const tx = -8.2, tz = 4.2, tw = 5.4, th = 27.6;
  const tower = new THREE.Mesh(makeWorldBoxGeo(tw, th, tw, 4.8, 3.6), brickWorldMat);
  tower.position.set(tx, th * 0.5, tz);
  tower.castShadow = true; tower.receiveShadow = true;
  eh.add(tower);
  const tPlinth = new THREE.Mesh(makeWorldBoxGeo(tw + 0.5, 1.6, tw + 0.5, 4.4, 2.0), graniteWorldMat);
  tPlinth.position.set(tx, 0.8, tz); eh.add(tPlinth);
  for (const ty of [11.2, 18.8, 25.0, 27.4]) {
    const tBand = new THREE.Mesh(new THREE.BoxGeometry(tw + (ty === 27.4 ? 0.95 : 0.45), ty === 27.4 ? 0.85 : 0.36, tw + (ty === 27.4 ? 0.95 : 0.45)), ty === 27.4 ? brickWorldMat : precastMat);
    tBand.position.set(tx, ty, tz); eh.add(tBand);
  }
  const tCap = new THREE.Mesh(new THREE.BoxGeometry(tw + 1.1, 0.42, tw + 1.1), graniteWorldMat);
  tCap.position.set(tx, 28.0, tz); eh.add(tCap);
  // Belfry arched dark louver slots on all 4 sides near top of tower
  for (const [ox, oz, ry] of [[0, tw * 0.5 + 0.04, 0], [0, -tw * 0.5 - 0.04, Math.PI], [tw * 0.5 + 0.04, 0, Math.PI / 2], [-tw * 0.5 - 0.04, 0, -Math.PI / 2]]) {
    for (const lx of [-1.15, 0, 1.15]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.2, 0.14), ironMat);
      const q = new THREE.Quaternion().setFromAxisAngle(yAxis, ry);
      const pos = new THREE.Vector3(lx, 21.8, 0).applyQuaternion(q).add(new THREE.Vector3(tx + ox, 0, tz + oz));
      slot.position.copy(pos); slot.rotation.y = ry;
      eh.add(slot);
    }
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.2, 0.12), winWarmMat);
    const sp = new THREE.Vector3(0, 15.0, 0).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(yAxis, ry)).add(new THREE.Vector3(tx + ox, 0, tz + oz));
    slit.position.copy(sp); slit.rotation.y = ry;
    eh.add(slit);
  }

  // Tall Octagonal Tapered Red-Brick Chimney on NE corner
  const chX = 10.6, chZ = -4.2;
  const chBase = new THREE.Mesh(makeWorldBoxGeo(3.6, 3.8, 3.6, 4.0, 3.0), brickWorldMat);
  chBase.position.set(chX, 1.9, chZ); chBase.castShadow = true; eh.add(chBase);
  const chShaft = new THREE.Mesh(makeWorldCylGeo(1.12, 1.78, 22.8, 8, 5.2, 3.8), brickWorldMat);
  chShaft.position.set(chX, 3.8 + 11.4, chZ); chShaft.castShadow = true; eh.add(chShaft);
  const chCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.24, 1.4, 8), brickWorldMat);
  chCollar.position.set(chX, 26.8, chZ); eh.add(chCollar);
  const chCap = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.48, 0.45, 8), graniteWorldMat);
  chCap.position.set(chX, 27.6, chZ); eh.add(chCap);

  // Subtle courtyard low curb wall + heritage wrought-iron fence + dockside young birch trees
  const curbS = new THREE.Mesh(makeWorldBoxGeo(22.0, 0.52, 0.55, 3.6, 1.6), graniteWorldMat);
  curbS.position.set(0.5, 0.26, 8.2); eh.add(curbS);
  const fenceTop = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.08, 0.08), ironMat);
  fenceTop.position.set(0.5, 1.65, 8.2); eh.add(fenceTop);
  for (let fx = -10.0; fx <= 11.0; fx += 1.4) {
    const pick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), ironMat);
    pick.position.set(fx, 1.08, 8.2); eh.add(pick);
  }
  const plaqueTex = makeArchitecturalPlaqueTexture('1883 HYDRAULIC TOWER', 'BRAMLEY-MOORE DOCK HERITAGE', 1024, 160);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.1), new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.4, metalness: 0.5 }));
  plaque.position.set(-8.2, 2.2, 7.1);
  eh.add(plaque);

  // Two slender Liverpool waterfront trees in stone planter beds west of the engine house
  for (const [txp, tzp, sc] of [[-12.2, 6.2, 1.05], [-14.0, 1.2, 0.88]]) {
    const bed = new THREE.Mesh(makeWorldBoxGeo(2.8, 0.55, 2.8, 3.2, 1.8), graniteWorldMat);
    bed.position.set(txp, 0.27, tzp); eh.add(bed);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * sc, 0.18 * sc, 3.6 * sc, 8), new THREE.MeshStandardMaterial({ color: '#4d3b2f', roughness: 0.92 }));
    trunk.position.set(txp, 2.2 * sc, tzp); trunk.castShadow = true; eh.add(trunk);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#3b5835', roughness: 0.88 });
    for (const [lx, ly, lz, lr] of [[0, 4.4, 0, 1.65], [0.9, 3.9, 0.6, 1.15], [-0.85, 4.1, -0.5, 1.2], [0.2, 5.1, -0.3, 1.05]]) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(lr * sc, 1), leafMat);
      f.position.set(txp + lx * sc, ly * sc, tzp + lz * sc);
      f.castShadow = true;
      eh.add(f);
    }
  }

  scene.add(eh);
  // Colliders (world coords: group at 128, 0, 79)
  addCollider(128 - 9.2, 128 + 9.2, 79 - 6.2, 79 + 6.2, -1, 14, 'engine_hall');
  addCollider(128 - 11.2, 128 - 5.2, 79 + 1.2, 79 + 7.2, -1, 30, 'engine_tower');
  addCollider(128 + 8.6, 128 + 12.6, 79 - 6.2, 79 - 2.2, -1, 30, 'engine_chimney');
}
buildHydraulicEngineHouse();

// Distant Historic Dock Warehouses (upgraded to world-mapped brickWorldMat), Cranes & Liverpool Skyline
export function buildDockBackground() {
  const bgGroup = new THREE.Group();
  const whRoofMat = new THREE.MeshStandardMaterial({ color: '#2d333d', roughness: 0.82 });
  // Red-brick dock warehouses (east warehouse moved clear of 1883 Hydraulic Engine House!)
  [[-158, 56, 48, 24, 90], [178, 30, 48, 25, 82], [-152, -48, 42, 20, 62], [158, -56, 46, 22, 68]].forEach(([x, z, w, h, d]) => {
    const body = new THREE.Mesh(makeWorldBoxGeo(w, h, d, 6.2, 4.0), brickWorldMat);
    body.position.set(x, h / 2, z);
    body.castShadow = true; body.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 2.0, d + 1.4), whRoofMat);
    roof.position.set(x, h + 1.0, z);
    bgGroup.add(body, roof);
    addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, -2, h + 4, 'dock_warehouse');
  });

  // West Historic Clock Tower silhouette
  const tower = new THREE.Mesh(makeWorldBoxGeo(10, 44, 10, 5.2, 3.8), brickWorldMat);
  tower.position.set(-148, 22, 10);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(7.2, 9, 4), whRoofMat);
  spire.rotation.y = Math.PI / 4; spire.position.set(-148, 48.5, 10);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(2.4, 16), new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fcd34d', emissiveIntensity: 0.35 }));
  clockFace.position.set(-142.8, 36, 10); clockFace.rotation.y = Math.PI / 2;
  bgGroup.add(tower, spire, clockFace);
  addCollider(-153.2, -142.8, 4.8, 15.2, -2, 50, 'dock_tower');

  // Harbour Cranes Silhouettes (east crane shifted clear of Engine House plaza)
  [[-132, 98, 0.2], [156, 94, -0.35]].forEach(([x, z, ry]) => {
    const crane = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.BoxGeometry(2.4, 34, 2.4), darkSteelMat); mast.position.y = 17;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, 34), darkSteelMat); boom.position.set(0, 32, 11); boom.rotation.x = -0.35;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.0, 5.8), new THREE.MeshStandardMaterial({ color: '#8f4719', roughness: 0.65 })); cab.position.y = 25;
    crane.add(mast, boom, cab); crane.position.set(x, 0, z); crane.rotation.y = ry;
    bgGroup.add(crane);
    addCollider(x - 1.6, x + 1.6, z - 1.6, z + 1.6, -2, 40, 'dock_crane');
  });

  // Liverpool Dockland background skyline (low brick warehouses & stone terraces fading into coastal mist)
  const facade = makeFacadePair();
  const skyRand = seededRand(888);
  const bldMats = ['#8f6354', '#7e7d7b', '#968375', '#6f7782', '#7d574b'].map((col) => {
    const m = new THREE.MeshStandardMaterial({
      color: col, map: facade.map, emissive: '#ffffff', emissiveMap: facade.emissive,
      emissiveIntensity: TIME_PRESETS.day.windowGlow, roughness: 0.92, metalness: 0.0,
    });
    WINDOW_MATS.push(m);
    return m;
  });
  const roofMatLow = new THREE.MeshStandardMaterial({ color: '#353a42', roughness: 0.85 });
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2 + (skyRand() - 0.5) * 0.05;
    if (Math.sin(ang) > 0.74) continue;
    const dist = 240 + skyRand() * 150;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    const bw = 20 + skyRand() * 30;
    const bd = 16 + skyRand() * 24;
    const bh = 11 + Math.pow(skyRand(), 1.8) * 46;
    const bld = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldMats[Math.floor(skyRand() * bldMats.length)]);
    bld.position.set(bx, bh / 2 - 2, bz);
    bld.rotation.y = -ang + (skyRand() - 0.5) * 0.3;
    bgGroup.add(bld);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw * 1.02, 1.2, bd * 1.02), roofMatLow);
    cap.position.set(bx, bh - 1.4, bz); cap.rotation.y = bld.rotation.y;
    bgGroup.add(cap);
  }
  scene.add(bgGroup);
}
buildDockBackground();


// === SECTION: WORLD - BOWL & PITCH ===
export const bowlGroup = new THREE.Group();
scene.add(bowlGroup);

// Concourse Floor Slabs (y = 6.0) — cutout for Players' Tunnel (x:-6..6, z:55..58)
export const concourseFloorMat = new THREE.MeshStandardMaterial({ color: '#c8d1de', roughness: 0.55, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
export function addFloorSlab(minX, maxX, minZ, maxZ, yTop, thickness = 0.5, mat = concourseFloorMat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, thickness, maxZ - minZ), mat);
  m.position.set((minX + maxX) / 2, yTop - thickness / 2, (minZ + maxZ) / 2);
  m.receiveShadow = true;
  bowlGroup.add(m);
  return m;
}
addFloorSlab(-62, -6, 55, 76.5, CONFIG.deckY, 0.5);
addFloorSlab(6, 62, 55, 76.5, CONFIG.deckY, 0.5);
addFloorSlab(-6, 6, 58, 76.5, CONFIG.deckY, 0.5);

// Concourse Ceiling (y = 12.0, clear height = 6.0m > 4.8m!)
export const concCeilingMat = new THREE.MeshStandardMaterial({ color: '#0f1c38', roughness: 0.65 });
addFloorSlab(-62, 62, 55, 76.5, 12.35, 0.4, concCeilingMat);
// Concourse outer East/West end walls
for (const side of [-1, 1]) {
  const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.4, 21.8), new THREE.MeshStandardMaterial({ color: '#142447', roughness: 0.7 }));
  w.position.set(side * 61.5, 9.2, 65.8); bowlGroup.add(w);
  addCollider(side > 0 ? 60.6 : -62.4, side > 0 ? 62.4 : -60.6, 54.5, 77, 4, 14, 'conc_end_wall');
  // North balcony glass balustrade (z = 55.2) overlooking bowl / dressing room side
  const bal = new THREE.Mesh(new THREE.BoxGeometry(55.5, 1.35, 0.18), clearGlassMat);
  bal.position.set(side * 33.75, 6.68, 55.2); bowlGroup.add(bal);
  const bTop = new THREE.Mesh(new THREE.BoxGeometry(55.5, 0.12, 0.25), darkSteelMat);
  bTop.position.set(side * 33.75, 7.36, 55.2); bowlGroup.add(bTop);
  addCollider(side > 0 ? 6.0 : -62, side > 0 ? 62 : -6.0, 54.8, 55.6, 4.5, 10, 'conc_north_rail');
}

// Concourse Indirect Blue LED Strips & Warm Downlights
for (const z of [60.5, 67.5, 73.0]) {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(118, 0.12, 0.22), ledBlueMat);
  strip.position.set(0, 11.98, z); bowlGroup.add(strip);
}
export const concLight1 = new THREE.PointLight('#dbeafe', 26, 36, 1.1); concLight1.position.set(0, 10.8, 67); bowlGroup.add(concLight1);

// Concourse Directional Floor Graphic & Hanging Welcome Banner
export const floorArrowTex = makeFloorArrowTexture();
export const floorArrow = new THREE.Mesh(
  new THREE.PlaneGeometry(11.5, 5.75),
  new THREE.MeshStandardMaterial({ map: floorArrowTex, roughness: 0.4 })
);
floorArrow.rotation.x = -Math.PI / 2;
floorArrow.position.set(0, CONFIG.deckY + 0.03, 66.5);
bowlGroup.add(floorArrow);

export const hangSignTex = makeSignTexture('WELCOME TO HILL DICKINSON STADIUM', '← FAN SHOP   |   PITCH & TUNNEL ▲   |   MUSEUM →', '#002266', '#ffffff', '#f0c451', 1200, 190);
export const hangSign = new THREE.Mesh(
  new THREE.BoxGeometry(15.5, 2.2, 0.22),
  new THREE.MeshStandardMaterial({ map: hangSignTex, emissive: '#1e40af', emissiveMap: hangSignTex, emissiveIntensity: 0.38 })
);
hangSign.position.set(0, 10.4, 71.5); bowlGroup.add(hangSign);

// Concourse Matchday Art Frames flanking Atrium
export const artSpecs = [
  [-19, 8.8, 74.35, Math.PI, 'GOODISON PARK', '1892 – 2025 · 133 YEARS', '#0b3d91'],
  [19, 8.8, 74.35, Math.PI, 'BRAMLEY-MOORE', '52,769 CAPACITY WATERFRONT', '#103b7a'],
  [-12, 8.8, 59.0, 0, 'THE BLUE WALL', 'STEEP SINGLE-TIER ATMOSPHERE', '#002880'],
  [12, 8.8, 59.0, 0, 'NIL SATIS', 'NISI OPTIMUM · EST. 1878', '#0a3372'],
];
artSpecs.forEach(([x, y, z, ry, t, s, c]) => {
  const fr = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.0, 0.14), new THREE.MeshStandardMaterial({ map: makeFrameArtTexture(t, s, c), roughness: 0.35 }));
  fr.position.set(x, y, z); fr.rotation.y = ry;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(4.85, 3.25, 0.08), darkSteelMat);
  trim.position.set(x, y, z + (ry === 0 ? -0.06 : 0.06));
  bowlGroup.add(fr, trim);
});

// === PLAYERS' TUNNEL (x: -6..6, z: 58(y=6) -> z: 47(y=0) -> z: 34(y=0) pitch) ===
export const tunnelGroup = new THREE.Group();
export const tunSlopeLen = Math.hypot(11, 6);
export const tunAngle = Math.atan2(6, 11);
export const tunFloorMat = new THREE.MeshStandardMaterial({ color: '#1b2844', roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
export const tunRamp = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.45, tunSlopeLen + 0.3), tunFloorMat);
tunRamp.position.set(0, 2.8, 52.5);
tunRamp.rotation.x = -tunAngle;
tunRamp.receiveShadow = true;
tunnelGroup.add(tunRamp);
// Flat lower tunnel floor (z: 34..47.4, y=0)
addFloorSlab(-6.1, 6.1, 34, 47.4, 0.0, 0.4, tunFloorMat);
// Tunnel red/royal-blue graphic runner
export const tunRunnerSlope = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.06, tunSlopeLen), runnerMat);
tunRunnerSlope.position.set(0, 3.04, 52.5);
tunRunnerSlope.rotation.x = -tunAngle;
tunnelGroup.add(tunRunnerSlope);
export const tunRunnerFlat = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.05, 13.0), runnerMat);
tunRunnerFlat.position.set(0, 0.025, 40.8);
tunnelGroup.add(tunRunnerFlat);

// Tunnel Walls (East solid z:40..58; West split leaving doorway z:42..48 OPEN for Home Dressing Room!)
export const tunWallMat = new THREE.MeshStandardMaterial({ color: '#0f2042', roughness: 0.5 });
export const tunRedAccent = new THREE.MeshStandardMaterial({ color: '#b91c1c', emissive: '#7f1d1d', emissiveIntensity: 0.25, roughness: 0.45 });
export const tWallE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12.2, 18.2), tunWallMat);
tWallE.position.set(6.2, 6.1, 49.0); tunnelGroup.add(tWallE);
export const tWallW1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12.2, 10.2), tunWallMat); // z: 48..58.2
tWallW1.position.set(-6.2, 6.1, 53.1); tunnelGroup.add(tWallW1);
export const tWallW2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.0, 2.2), tunWallMat); // z: 39.8..42
tWallW2.position.set(-6.2, 3.0, 40.9); tunnelGroup.add(tWallW2);
export const tWallWTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.6, 6.4), tunWallMat); // lintel over doorway (clear y=0..4.4!)
tWallWTop.position.set(-6.2, 8.2, 45.0); tunnelGroup.add(tWallWTop);

// Tunnel Colliders (leaving z:42..48 west doorway and z:34/58 ends completely OPEN!)
addCollider(5.8, 6.8, 39.8, 58.2, -1, 13, 'tunnel_east');
addCollider(-6.8, -5.8, 48.0, 58.2, -1, 13, 'tunnel_west_s');
addCollider(-6.8, -5.8, 39.8, 42.0, -1, 13, 'tunnel_west_n');

// Tunnel Graphic Stripes (blue & red Everton/tunnel vibe) & Sloping Ceiling
for (const side of [-1, 1]) {
  const sBlue = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 16), ledBlueMat);
  sBlue.position.set(side * 5.82, 4.9, 50.0); sBlue.rotation.x = -tunAngle * 0.6;
  const sRed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 16), tunRedAccent);
  sRed.position.set(side * 5.82, 4.2, 50.0); sRed.rotation.x = -tunAngle * 0.6;
  tunnelGroup.add(sBlue, sRed);
}
export const tunCeil = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.45, tunSlopeLen + 2), concCeilingMat);
tunCeil.position.set(0, 9.2, 52.0); tunCeil.rotation.x = -tunAngle;
tunnelGroup.add(tunCeil);
export const tunCeilFlat = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.45, 7.6), concCeilingMat);
tunCeilFlat.position.set(0, 5.6, 43.8); tunnelGroup.add(tunCeilFlat);

// Tunnel Arches & Signs ("PLAYERS' TUNNEL" & "HOME DRESSING ROOM" directional sign)
export const tunSignTex = makeSignTexture("PLAYERS' TUNNEL", 'HILL DICKINSON STADIUM · MATCHDAY WALKOUT', '#041236', '#ffffff', '#60a5fa', 1024, 180);
export const tunSign = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.9, 0.25), new THREE.MeshStandardMaterial({ map: tunSignTex, emissive: '#1e40af', emissiveMap: tunSignTex, emissiveIntensity: 0.6 }));
tunSign.position.set(0, 10.6, 57.6); tunnelGroup.add(tunSign);
export const tunExitArch = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.1, 0.4), darkSteelMat);
tunExitArch.position.set(0, 5.2, 40.0); tunnelGroup.add(tunExitArch);
export const tunExitSign = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.9, 0.45), new THREE.MeshStandardMaterial({ map: makeSignTexture('OUT TO THE PITCH', '', '#003399', '#fff', '#f0c451', 768, 128), emissive: '#1d4ed8', emissiveIntensity: 0.45 }));
tunExitSign.position.set(0, 5.2, 40.0); tunnelGroup.add(tunExitSign);

export const tunToLockerSign = new THREE.Mesh(
  new THREE.BoxGeometry(0.2, 1.1, 4.8),
  new THREE.MeshStandardMaterial({ map: makeSignTexture('◀ HOME DRESSING ROOM', '', '#002266', '#f0c451', '#60a5fa', 768, 140), emissive: '#1d4ed8', emissiveIntensity: 0.55 })
);
tunToLockerSign.position.set(-5.8, 3.85, 45.0); tunnelGroup.add(tunToLockerSign);

export const tunLight1 = new THREE.PointLight('#93c5fd', 28, 24, 1.1); tunLight1.position.set(0, 7.6, 52); tunnelGroup.add(tunLight1);
export const tunLight2 = new THREE.PointLight('#e0f2fe', 24, 22, 1.1); tunLight2.position.set(0, 4.2, 44); tunnelGroup.add(tunLight2);
bowlGroup.add(tunnelGroup);

// Connecting Side Corridor: Tunnel (x=-6) -> Home Dressing Room (x=-10), z:42..48, y=0
addFloorSlab(-10.2, -5.8, 41.8, 48.2, 0.0, 0.4, tunFloorMat);
addFloorSlab(-10.2, -5.8, 41.8, 48.2, 5.5, 0.4, concCeilingMat);
for (const cz of [41.9, 48.1]) {
  const cw = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.6, 0.45), tunWallMat);
  cw.position.set(-8.0, 2.8, cz); bowlGroup.add(cw);
  addCollider(-10.3, -5.8, cz - 0.3, cz + 0.3, -1, 6, 'corridor_wall');
}

// === NATURAL GRASS PITCH (105 × 68m + apron 116 × 77m) ===
export const pitchMat = makeGrassMaterial();
export const pitchTex = pitchMat.map; // 미니 전술판 등에서 재사용
export const pitchMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(116, 77, 1, 1),
  pitchMat
);
pitchMesh.rotation.x = -Math.PI / 2;
pitchMesh.position.set(0, 0.015, 0);
pitchMesh.receiveShadow = true;
bowlGroup.add(pitchMesh);

// Goals with Translucent Netting (West x=-52.5, East x=+52.5)
export const netTex = makeGoalNetTexture();
export const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
export const postMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.2 });
export function buildGoal(xLine, dir) {
  const g = new THREE.Group();
  const gw = CONFIG.goalWidth, gh = CONFIG.goalHeight, gd = CONFIG.goalDepth;
  const pGeo = new THREE.CylinderGeometry(0.11, 0.11, gh, 12);
  const pL = new THREE.Mesh(pGeo, postMat); pL.position.set(0, gh / 2, -gw / 2); pL.castShadow = true;
  const pR = new THREE.Mesh(pGeo, postMat); pR.position.set(0, gh / 2, gw / 2); pR.castShadow = true;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, gw + 0.22, 12), postMat);
  bar.rotation.x = Math.PI / 2; bar.position.set(0, gh, 0); bar.castShadow = true;
  // Back frame + netting
  const backX = dir * gd;
  const backBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, gw), postMat);
  backBar.position.set(backX, 0.05, 0);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, gw), postMat);
  backTop.position.set(backX, gh * 0.94, 0);
  const netBack = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh * 0.95), netMat);
  netBack.position.set(backX, gh * 0.47, 0); netBack.rotation.y = Math.PI / 2;
  const netTop = new THREE.Mesh(new THREE.PlaneGeometry(gd, gw), netMat);
  netTop.position.set(backX / 2, gh * 0.97, 0); netTop.rotation.x = Math.PI / 2;
  const netSideL = new THREE.Mesh(new THREE.PlaneGeometry(gd, gh * 0.96), netMat);
  netSideL.position.set(backX / 2, gh * 0.48, -gw / 2);
  const netSideR = netSideL.clone(); netSideR.position.z = gw / 2;
  g.add(pL, pR, bar, backBar, backTop, netBack, netTop, netSideL, netSideR);
  g.position.set(xLine, 0, 0);
  bowlGroup.add(g);
}
buildGoal(CONFIG.westGoalX, -1); // West Goal (Free-kick target!)
buildGoal(CONFIG.eastGoalX, 1);  // East Goal

// Animated Corner Flags (4 corners)
export const CORNER_FLAGS = [];
export const flagMat = new THREE.MeshStandardMaterial({ color: '#003399', side: THREE.DoubleSide, roughness: 0.6 });
[[-52.5, -34], [-52.5, 34], [52.5, -34], [52.5, 34]].forEach(([fx, fz]) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.55, 8), new THREE.MeshStandardMaterial({ color: '#facc15' }));
  pole.position.set(fx, 0.78, fz);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.42, 6, 1), flagMat);
  cloth.position.set(fx + 0.34, 1.32, fz);
  bowlGroup.add(pole, cloth);
  CORNER_FLAGS.push(cloth);
});

// Home & Away Team Dugout Benches along South touchline (leaving x:-6..6 tunnel clear!)
export function buildDugout(cx, cz, label) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.16, 2.2), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
  base.position.y = 0.08;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.12, 2.4), clearGlassMat);
  canopy.position.set(0, 2.15, 0.15); canopy.rotation.x = 0.14;
  const back = new THREE.Mesh(new THREE.BoxGeometry(9.0, 2.1, 0.1), clearGlassMat);
  back.position.set(0, 1.05, 1.05);
  for (const lx of [-4.4, 0, 4.4]) {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 0.14), darkSteelMat);
    fr.position.set(lx, 1.07, 1.05); g.add(fr);
  }
  // 8 blue/white padded bucket seats
  const seatMat = label === 'HOME' ? efcBlueMat : new THREE.MeshStandardMaterial({ color: '#475569' });
  for (let i = 0; i < 8; i++) {
    const sx = -3.5 + i * 1.0;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.45, 0.55), seatMat);
    seat.position.set(sx, 0.38, 0.25);
    const sBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.14), seatMat);
    sBack.position.set(sx, 0.85, 0.52);
    g.add(seat, sBack);
  }
  const sPlate = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.5, 0.08),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(`${label} DUGOUT`, '', '#002266', '#fff', '#f0c451', 512, 96) })
  );
  sPlate.position.set(0, 2.38, 1.05); g.add(sPlate);
  g.position.set(cx, 0, cz);
  bowlGroup.add(g);
  addCollider(cx - 4.5, cx + 4.5, cz - 0.8, cz + 1.2, 0, 2.5, 'dugout');
}
buildDugout(-16.5, 36.2, 'HOME');
buildDugout(16.5, 36.2, 'AWAY');

// Scrolling LED Perimeter Advertising Boards (low boundary keeping player inside pitch!)
export const ledBoardTex = makeLedStripTexture();
export const ledBoardMat = new THREE.MeshStandardMaterial({
  map: ledBoardTex, emissive: '#60a5fa', emissiveMap: ledBoardTex, emissiveIntensity: 0.95, roughness: 0.3
});
export function addLedBoard(cx, cz, len, rotY) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(len, 1.05, 0.35), ledBoardMat);
  b.position.set(cx, 0.53, cz); b.rotation.y = rotY;
  bowlGroup.add(b);
}
addLedBoard(0, -38.4, 114, 0);
addLedBoard(-31.8, 38.4, 51, Math.PI);
addLedBoard(31.8, 38.4, 51, Math.PI);
addLedBoard(-56.8, 0, 76.5, Math.PI / 2);
addLedBoard(56.8, 0, 76.5, -Math.PI / 2);
// Pitch perimeter colliders (South open gap x:-6..6 for tunnel!)
addCollider(-58, 58, -39.2, -37.8, -1, 5, 'led_n');
addCollider(-58, -56.2, -39, 39, -1, 5, 'led_w');
addCollider(56.2, 58, -39, 39, -1, 5, 'led_e');
addCollider(-58, -6.2, 37.8, 39.2, -1, 5, 'led_sw');
addCollider(6.2, 58, 37.8, 39.2, -1, 5, 'led_se');

// === MULTI-TIER ROYAL BLUE SEATING BOWL (THREE.InstancedMesh!) ===
// Steep iconic single-tier BLUE WALL at the West End (behind free-kick target goal!)
// 접이식 스타디움 의자: 좌판 + 살짝 젖혀진 등받이 + 양옆 팔걸이 (로컬 +Z 가 피치 방향)
function buildSeatGeometry() {
  const pan = new THREE.BoxGeometry(0.50, 0.07, 0.46); pan.translate(0, 0.12, 0.08);
  const back = new THREE.BoxGeometry(0.50, 0.46, 0.06); back.rotateX(-0.14); back.translate(0, 0.37, -0.17);
  const armL = new THREE.BoxGeometry(0.035, 0.05, 0.36); armL.translate(-0.262, 0.23, 0.02);
  const armR = armL.clone(); armR.translate(0.524, 0, 0);
  const post = new THREE.BoxGeometry(0.34, 0.16, 0.05); post.translate(0, 0.01, -0.05);
  const g = mergeGeometries([pan, back, armL, armR, post]);
  g.computeVertexNormals();
  return g;
}
export const seatGeo = buildSeatGeometry();
export const seatMatBase = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.46, metalness: 0.0 });
export const seatTransforms = [];
export const seatColors = [];
export const cRoyal = new THREE.Color('#0044c9');
export const cNavy = new THREE.Color('#002678');
export const cWhite = new THREE.Color('#f1f5f9');
export const cSky = new THREE.Color('#1d6cf0');

export function addConcreteRiserBlock(cx, cz, w, d, yBot, yTop) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, yTop - yBot, d),
    stadiumConcreteDark
  );
  m.position.set(cx, (yBot + yTop) / 2, cz);
  m.receiveShadow = true;
  bowlGroup.add(m);
}

// 1) WEST STAND — Iconic Monumental Single-Tier "BLUE WALL" (x: -59..-94, z: -38..38, rising y: 1.4 -> 30.8!)
export const wRows = 28;
for (let r = 0; r < wRows; r++) {
  const x = -59.5 - r * 1.24;
  const y = 1.6 + r * 1.04;
  // riser concrete step
  const riser = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 76), concreteMat);
  riser.position.set(x - 0.1, y - 0.52, 0); bowlGroup.add(riser);
  for (let z = -36; z <= 36; z += 0.62) {
    if (Math.abs(Math.abs(z) - 18) < 1.1 || Math.abs(z) < 1.1) continue; // stair aisles
    const dummy = new THREE.Matrix4();
    qRot.setFromAxisAngle(yAxis, Math.PI / 2);
    dummy.compose(new THREE.Vector3(x, y + 0.25, z), qRot, new THREE.Vector3(1, 1, 1));
    seatTransforms.push(dummy);
    // White mosaic spelling subtle "EFC" / band on the Blue Wall!
    const isBand = (r === 13 || r === 14) && Math.abs(z) < 28;
    const isEFC = r >= 17 && r <= 22 && (Math.abs(z + 10) < 2 || Math.abs(z) < 2 || Math.abs(z - 10) < 2);
    if (isBand || isEFC) seatColors.push(cWhite);
    else if (r % 5 === 0) seatColors.push(cNavy);
    else seatColors.push((Math.sin(z * 0.2 + r * 0.5) > 0.3) ? cSky : cRoyal);
  }
}

// 2) EAST STAND — Multi-Tier Opposite Stand (x: 59..94, z: -38..38)
for (let r = 0; r < 24; r++) {
  const tierGap = r >= 12 ? 3.2 : 0;
  const x = 59.5 + r * 1.32 + tierGap * 0.4;
  const y = 1.6 + r * 1.05 + tierGap;
  const riser = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.08, 76), concreteMat);
  riser.position.set(x + 0.1, y - 0.54, 0); bowlGroup.add(riser);
  for (let z = -36; z <= 36; z += 0.62) {
    if (Math.abs(Math.abs(z) - 20) < 1.1) continue;
    const dummy = new THREE.Matrix4();
    qRot.setFromAxisAngle(yAxis, -Math.PI / 2);
    dummy.compose(new THREE.Vector3(x, y + 0.25, z), qRot, new THREE.Vector3(1, 1, 1));
    seatTransforms.push(dummy);
    seatColors.push(r === 12 ? cWhite : (r % 4 === 0 ? cNavy : cRoyal));
  }
}
// East mid-tier glass fascia band
export const eFascia = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.25, 76), ledBlueMat);
eFascia.position.set(75.5, 16.2, 0); bowlGroup.add(eFascia);

// 3) NORTH STAND — Multi-Tier Side Stand (z: -40..-73, x: -57..57)
for (let r = 0; r < 24; r++) {
  const tierGap = r >= 12 ? 3.0 : 0;
  const z = -40.5 - r * 1.25;
  const y = 1.8 + r * 1.04 + tierGap;
  const riser = new THREE.Mesh(new THREE.BoxGeometry(114, 1.05, 1.3), concreteMat);
  riser.position.set(0, y - 0.52, z); bowlGroup.add(riser);
  for (let x = -54; x <= 54; x += 0.64) {
    if (Math.abs(Math.abs(x) - 24) < 1.2 || Math.abs(x) < 1.2) continue;
    const dummy = new THREE.Matrix4();
    dummy.makeTranslation(x, y + 0.25, z);
    seatTransforms.push(dummy);
    const isBand = r === 12 || r === 13;
    seatColors.push(isBand ? cWhite : ((r + Math.floor(x)) % 7 === 0 ? cSky : (r % 3 === 0 ? cNavy : cRoyal)));
  }
}
export const nFascia = new THREE.Mesh(new THREE.BoxGeometry(114, 1.1, 0.4), ledBlueMat);
nFascia.position.set(0, 15.9, -55.0); bowlGroup.add(nFascia);

// 4) SOUTH STAND UPPER TIER — Elevated cleanly ABOVE concourse/museum/fan shop (starts at z:56, y:12.9 -> z:73, y:30.2!)
for (let r = 0; r < 16; r++) {
  const z = 56.5 + r * 1.1;
  const y = 13.0 + r * 1.08;
  const riser = new THREE.Mesh(new THREE.BoxGeometry(116, 1.08, 1.2), concreteMat);
  riser.position.set(0, y - 0.54, z); bowlGroup.add(riser);
  for (let x = -54; x <= 54; x += 0.64) {
    if (Math.abs(Math.abs(x) - 24) < 1.2) continue;
    const dummy = new THREE.Matrix4();
    qRot.setFromAxisAngle(yAxis, Math.PI);
    dummy.compose(new THREE.Vector3(x, y + 0.25, z), qRot, new THREE.Vector3(1, 1, 1));
    seatTransforms.push(dummy);
    seatColors.push(r % 4 === 0 ? cWhite : (r % 2 === 0 ? cRoyal : cNavy));
  }
}
// South lower-mid fascia over tunnel & dressing room roof (never enters rooms!)
export const sBalconyFascia = new THREE.Mesh(new THREE.BoxGeometry(116, 1.2, 0.5), ledBlueMat);
sBalconyFascia.position.set(0, 12.6, 55.6); bowlGroup.add(sBalconyFascia);

// Build InstancedMesh for ALL stadium seats (thousands of seats, 1 draw call!)
export const seatsInst = new THREE.InstancedMesh(seatGeo, seatMatBase, seatTransforms.length);
const seatVar = seededRand(31337), seatTmp = new THREE.Color();
for (let i = 0; i < seatTransforms.length; i++) {
  seatsInst.setMatrixAt(i, seatTransforms[i]);
  // 사출 성형 의자의 미세한 색 편차 — 균일한 CG 느낌을 깬다
  seatsInst.setColorAt(i, seatTmp.copy(seatColors[i]).offsetHSL((seatVar() - 0.5) * 0.012, (seatVar() - 0.5) * 0.07, (seatVar() - 0.5) * 0.05));
}
seatsInst.receiveShadow = true;
seatsInst.instanceMatrix.needsUpdate = true;
if (seatsInst.instanceColor) seatsInst.instanceColor.needsUpdate = true;
bowlGroup.add(seatsInst);

// Under-seat concrete skirts sealing corner gaps cleanly
addConcreteRiserBlock(-78, -55, 38, 34, 0, 26);
addConcreteRiserBlock(78, -55, 38, 34, 0, 26);
// 남쪽 두 블록은 콘코스 끝벽(x=±62)보다 바깥에서 시작해야 팬샵·박물관 내부(x=±59~60)를 파고들지 않는다.
addConcreteRiserBlock(-80.2, 56, 36.4, 34, 0, 26);
addConcreteRiserBlock(80.2, 56, 36.4, 34, 0, 26);

// === DUAL GIANT SCOREBOARDS (live CanvasTexture updates on goal!) ===
export const sbCanvas = document.createElement('canvas');
sbCanvas.width = 1024; sbCanvas.height = 320;
export const sbCtx = sbCanvas.getContext('2d');
export const sbTex = new THREE.CanvasTexture(sbCanvas);
sbTex.colorSpace = THREE.SRGBColorSpace;
export function updateScoreboard(homeScore = 0, awayScore = 0, note = 'MATCHDAY') {
  const g = sbCtx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, '#001a57'); g.addColorStop(1, '#040d24');
  sbCtx.fillStyle = g; sbCtx.fillRect(0, 0, 1024, 320);
  sbCtx.strokeStyle = '#60a5fa'; sbCtx.lineWidth = 8; sbCtx.strokeRect(8, 8, 1008, 304);
  sbCtx.fillStyle = '#f0c451'; sbCtx.font = 'bold 28px system-ui, sans-serif'; sbCtx.textAlign = 'center';
  sbCtx.fillText(`HILL DICKINSON STADIUM · ${note}`, 512, 54);
  sbCtx.fillStyle = '#ffffff'; sbCtx.font = '900 92px system-ui, sans-serif';
  sbCtx.fillText(`EVERTON  ${homeScore} - ${awayScore}  AWAY`, 512, 182);
  sbCtx.fillStyle = '#93c5fd'; sbCtx.font = 'bold 26px system-ui, sans-serif';
  sbCtx.fillText('NIL SATIS NISI OPTIMUM · EST. 1878', 512, 266);
  sbTex.needsUpdate = true;
}
updateScoreboard(0, 0, 'BRAMLEY-MOORE DOCK');
export const sbMat = new THREE.MeshBasicMaterial({ map: sbTex });
export const sbWest = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7.6, 24), [sbMat, darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat]);
sbWest.position.set(-60.0, 30.8, 0); bowlGroup.add(sbWest);
export const sbEast = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7.6, 24), [darkSteelMat, sbMat, darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat]);
sbEast.position.set(60.0, 30.8, 0); bowlGroup.add(sbEast);

// === ROOF INNER RIM FLOODLIGHTS & VOLUMETRIC LIGHT CONES ===
export const floodCoords = [
  [-52, 32.8, -28], [-52, 32.8, 28], [52, 32.8, -28], [52, 32.8, 28],
  [-24, 32.9, -35], [24, 32.9, -35], [-24, 32.9, 35], [24, 32.9, 35],
];
floodCoords.forEach(([fx, fy, fz], i) => {
  const fMat = new THREE.MeshStandardMaterial({ color: '#e2eeff', emissive: '#dbeafe', emissiveIntensity: 0.2 });
  FLOOD_PANELS.push(fMat);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 0.9), fMat);
  panel.position.set(fx, fy, fz);
  panel.lookAt(0, 0, 0);
  bowlGroup.add(panel);

  // Subtle volumetric light cone visible in sunset/night
  const coneMat = new THREE.MeshBasicMaterial({
    color: '#bfdbfe', transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
  });
  VOLUMETRIC_CONES.push(coneMat);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(16, 44, 16, 1, true), coneMat);
  cone.position.set(fx * 0.68, fy * 0.52, fz * 0.68);
  cone.lookAt(0, -10, 0); cone.rotateX(-Math.PI / 2);
  bowlGroup.add(cone);

  if (i % 2 === 0) {
    const pt = new THREE.PointLight('#e0efff', 0.0, 130, 1.4);
    pt.position.set(fx * 0.78, fy - 4, fz * 0.78);
    bowlGroup.add(pt);
    FLOOD_LIGHTS.push(pt);
  }
});


// === SECTION: WORLD - INTERIOR ROOMS ===
// Shared helper for clickable museum/locker/fanshop exhibits
export const EXHIBIT_RINGS = [];
export function addExhibitTrigger(id, pos, radius, prompt, info) {
  INTERACTABLES.push({ id, kind: 'exhibit', pos: new THREE.Vector3(...pos), radius, prompt, data: info });
  const rMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.54, 24),
    new THREE.MeshBasicMaterial({ color: '#f0c451', side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  rMesh.rotation.x = -Math.PI / 2;
  rMesh.position.set(pos[0], getGroundHeight(pos[0], pos[2]) + 0.05, pos[2]);
  scene.add(rMesh);
  EXHIBIT_RINGS.push(rMesh);
}

// ----------------------------------------------------------------
// 1. HOME DRESSING ROOM (x: -38..-10, z: 39..54, floor y=0, ceil y=5.4)
// ----------------------------------------------------------------
export const lockerGroup = new THREE.Group();
scene.add(lockerGroup);

export const lockerFloorMat = new THREE.MeshStandardMaterial({ map: makeWoodFloorTexture(true), roughness: 0.45, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
export const lockerWallMat = new THREE.MeshStandardMaterial({ color: '#112140', roughness: 0.6 });
addFloorSlab(-38.2, -9.8, 38.8, 54.2, 0.0, 0.35, lockerFloorMat);
addFloorSlab(-38.2, -9.8, 38.8, 54.2, 5.5, 0.35, concCeilingMat);

// Dressing Room Outer Walls (East wall split for corridor doorway z: 42..48!)
export const drW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.6, 15.6), lockerWallMat); drW.position.set(-38.1, 2.8, 46.5); lockerGroup.add(drW);
export const drN = new THREE.Mesh(new THREE.BoxGeometry(28.4, 5.6, 0.5), lockerWallMat); drN.position.set(-24.0, 2.8, 38.9); lockerGroup.add(drN);
export const drS = new THREE.Mesh(new THREE.BoxGeometry(28.4, 5.6, 0.5), lockerWallMat); drS.position.set(-24.0, 2.8, 54.1); lockerGroup.add(drS);
export const drE1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.6, 3.2), lockerWallMat); drE1.position.set(-9.9, 2.8, 40.4); lockerGroup.add(drE1);
export const drE2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.6, 6.2), lockerWallMat); drE2.position.set(-9.9, 2.8, 51.1); lockerGroup.add(drE2);
export const drETop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 6.4), lockerWallMat); drETop.position.set(-9.9, 4.9, 45.0); lockerGroup.add(drETop);

addCollider(-38.6, -37.6, 38.5, 54.5, -1, 6, 'dr_w');
addCollider(-38.5, -9.5, 38.4, 39.4, -1, 6, 'dr_n');
addCollider(-38.5, -9.5, 53.6, 54.6, -1, 6, 'dr_s');
addCollider(-10.4, -9.4, 38.6, 42.0, -1, 6, 'dr_e1');
addCollider(-10.4, -9.4, 48.0, 54.4, -1, 6, 'dr_e2');

// Entry glowing sign above doorway inside room
export const drSign = new THREE.Mesh(
  new THREE.BoxGeometry(0.18, 1.05, 5.8),
  new THREE.MeshStandardMaterial({ map: makeSignTexture('HOME DRESSING ROOM', 'NIL SATIS NISI OPTIMUM', '#002266', '#ffffff', '#f0c451', 900, 160), emissive: '#1e40af', emissiveIntensity: 0.65 })
);
drSign.position.set(-10.22, 4.15, 45.0); drSign.rotation.y = Math.PI; lockerGroup.add(drSign);

// Ceiling Royal Blue Circular LED Halo
export const drHalo = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.14, 10, 40), ledBlueMat);
drHalo.rotation.x = Math.PI / 2; drHalo.position.set(-24.0, 5.2, 46.5); lockerGroup.add(drHalo);
export const drLight1 = new THREE.PointLight('#e0f2fe', 34, 26, 1.1); drLight1.position.set(-24, 4.6, 46.5); lockerGroup.add(drLight1);
export const drLight2 = new THREE.PointLight('#bfdbfe', 20, 18, 1.1); drLight2.position.set(-34, 4.2, 46.5); lockerGroup.add(drLight2);

// Center Floor Crest Decal & Round Tactics Table with Mini Pitch
export const drCrest = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshStandardMaterial({ map: emblemTex, transparent: true, roughness: 0.4 }));
drCrest.rotation.x = -Math.PI / 2; drCrest.position.set(-24, 0.025, 46.5); lockerGroup.add(drCrest);

export const tacTableBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.78, 20), darkSteelMat);
tacTableBase.position.set(-24, 0.39, 46.5);
export const tacTableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.12, 24), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.25, metalness: 0.35 }));
tacTableTop.position.set(-24, 0.82, 46.5);
export const miniPitch = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.5), new THREE.MeshBasicMaterial({ map: pitchTex }));
miniPitch.rotation.x = -Math.PI / 2; miniPitch.position.set(-24, 0.89, 46.5);
lockerGroup.add(tacTableBase, tacTableTop, miniPitch);
addCollider(-25.4, -22.6, 45.1, 47.9, 0, 1.8, 'tac_table');

// Tactical Whiteboard on West Wall (Interactive!)
export const tacBoard = new THREE.Mesh(
  new THREE.BoxGeometry(0.16, 2.5, 4.2),
  new THREE.MeshStandardMaterial({ map: makeTacticsBoardTexture(), roughness: 0.3 })
);
tacBoard.position.set(-37.7, 2.45, 46.5); lockerGroup.add(tacBoard);
addExhibitTrigger('dr_tactics', [-36.2, 1.5, 46.5], 3.8, '[E] 전술 화이트보드 확대 보기', {
  tag: 'MATCHDAY TACTICS', num: '4-2-3-1', title: '홈 라커룸 전술 보드', sub: 'Hill Dickinson Stadium · Tactical Plan',
  body: '• 전방 4인의 적극적인 하이 프레싱과 빠른 역습 전환.\n• 레이턴 베인스(#3)의 좌측 오버래핑과 정교한 크로스/프리킥 패턴.\n• 팀 케이힐(#17)의 박스 안 세컨드 볼 침투 및 덩컨 퍼거슨(#9)의 제공권 타깃 활용.\n• 필 자기엘카(#6) 중심의 컴팩트한 백포 라인 유지.',
  quote: '“Control the pitch, feed the crowd, earn every tackle.”',
  camOffset: [4.2, 0.5, 0], target: [-37.7, 2.4, 46.5]
});

// Build U-shaped Personal Lockers (prioritizing LEGENDS_DATA first!)
export const lockerRoster = [
  ...LEGENDS_DATA.map(l => ({ name: l.jerseyName, number: l.number, legend: l })),
  ...EXTRA_LOCKER_SQUAD.filter(e => !LEGENDS_DATA.some(l => l.number === e.number && l.jerseyName === e.name))
];
export const woodTrimMat = new THREE.MeshStandardMaterial({ color: '#5c3d28', roughness: 0.6 });
export function buildLockerBay(x, z, rotY, slot, isHero = false) {
  const g = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.9, 0.14), isHero ? efcBlueMat : new THREE.MeshStandardMaterial({ color: '#0c2459', roughness: 0.5 }));
  back.position.set(0, 1.45, -0.45);
  const divL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.9, 0.96), woodTrimMat); divL.position.set(-0.88, 1.45, 0);
  const divR = divL.clone(); divR.position.x = 0.88;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.5, 0.88), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 }));
  bench.position.set(0, 0.25, 0.02);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 0.82), efcBlueMat);
  cushion.position.set(0, 0.53, 0.02);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.65), woodTrimMat); shelf.position.set(0, 2.38, -0.14);
  // LED Nameplate
  const np = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 0.36),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(`#${slot.number} ${slot.name}`, '', '#041236', '#fff', isHero ? '#f0c451' : '#60a5fa', 512, 110) })
  );
  np.position.set(0, 2.66, -0.35);
  // Hanging 3D Royal Blue Jersey with back name & number!
  const jBackMat = new THREE.MeshStandardMaterial({ map: makeJerseyBackTexture(slot.name, slot.number), roughness: 0.72 });
  const jBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.88, 0.12), jBackMat);
  jBody.position.set(0, 1.56, -0.22);
  const jSleeveL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.12), efcBlueMat); jSleeveL.position.set(-0.42, 1.82, -0.22); jSleeveL.rotation.z = 0.28;
  const jSleeveR = jSleeveL.clone(); jSleeveR.position.x = 0.42; jSleeveR.rotation.z = -0.28;
  // White Shorts + Boots props
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.12), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 }));
  shorts.position.set(0, 0.96, -0.26);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.32), new THREE.MeshStandardMaterial({ color: '#111827' }));
  bootL.position.set(-0.35, 0.64, 0.08);
  const bootR = bootL.clone(); bootR.position.x = -0.14;
  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.28), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
  towel.position.set(0.45, 2.46, -0.12);
  g.add(back, divL, divR, bench, cushion, shelf, np, jBody, jSleeveL, jSleeveR, shorts, bootL, bootR, towel);
  g.position.set(x, 0, z); g.rotation.y = rotY;
  lockerGroup.add(g);
  // 락커/벤치를 통과하지 못하게 한다 (로컬 z: 벽쪽 -0.52 ~ 방 안쪽 +0.48, rotY=π면 반대)
  const front = rotY === 0;
  addCollider(x - 0.93, x + 0.93, front ? z - 0.52 : z - 0.48, front ? z + 0.48 : z + 0.52, 0, 3.0, 'locker_bay');
}
// Place 10 along North wall, 10 along South wall (4m clearance around center!)
for (let i = 0; i < 8; i++) {
  const sx = -33.2 + i * 2.4;
  const slotN = lockerRoster[i % lockerRoster.length];
  buildLockerBay(sx, 39.75, 0, slotN, !!slotN.legend);
  if (slotN.legend && i < 4) {
    addExhibitTrigger(`dr_locker_${i}`, [sx, 1.5, 41.2], 2.5, `[E] #${slotN.number} ${slotN.name} 락커 보기`, {
      tag: 'PLAYER LOCKER', num: `#${slotN.number}`, title: `${slotN.legend.nameKo} 개인 락커`, sub: `${slotN.legend.nameEn} · ${slotN.legend.position}`,
      body: `매치데이 로열 블루 홈 유니폼과 축구화가 준비된 레전드 락커.\n\n${slotN.legend.bio}`,
      quote: slotN.legend.comment,
      camOffset: [0, 0.4, 3.0], target: [sx, 1.55, 39.8]
    });
  }
  const slotS = lockerRoster[(i + 8) % lockerRoster.length];
  buildLockerBay(sx, 53.25, Math.PI, slotS, !!slotS.legend);
}
// Massage/Warmup table on side corner
export const matPad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.2), new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.65 }));
matPad.position.set(-14.2, 0.32, 51.6); lockerGroup.add(matPad);
addCollider(-15.5, -12.9, 51.0, 52.2, 0, 0.8, 'mat_pad');

// ----------------------------------------------------------------
// 2. CLUB MUSEUM (x: 22..60, z: 58..74, floor y=6, ceil y=11.8)
// ----------------------------------------------------------------
export const museumGroup = new THREE.Group();
scene.add(museumGroup);
export const musFloor = new THREE.Mesh(new THREE.PlaneGeometry(38, 16), new THREE.MeshStandardMaterial({ map: makeMarbleTileTexture('#1e293b', '#334155'), roughness: 0.28, metalness: 0.15 }));
musFloor.rotation.x = -Math.PI / 2; musFloor.position.set(41, CONFIG.deckY + 0.02, 66); musFloor.receiveShadow = true;
museumGroup.add(musFloor);

export const musWallMat = new THREE.MeshStandardMaterial({ color: '#0f1b33', roughness: 0.58 });
// East solid (x=60), South solid (z=74), West open door z:61.5..70.5, North open door x:35..45
export const mwE = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.0, 16.2), musWallMat); mwE.position.set(60.0, 9.0, 66.0); museumGroup.add(mwE);
export const mwS = new THREE.Mesh(new THREE.BoxGeometry(38.2, 6.0, 0.45), musWallMat); mwS.position.set(41.0, 9.0, 74.0); museumGroup.add(mwS);
export const mwW1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.0, 3.6), clearGlassMat); mwW1.position.set(22.0, 9.0, 59.7); museumGroup.add(mwW1);
export const mwW2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.0, 3.6), clearGlassMat); mwW2.position.set(22.0, 9.0, 72.3); museumGroup.add(mwW2);
export const mwN1 = new THREE.Mesh(new THREE.BoxGeometry(13.0, 6.0, 0.4), musWallMat); mwN1.position.set(28.5, 9.0, 58.0); museumGroup.add(mwN1);
export const mwN2 = new THREE.Mesh(new THREE.BoxGeometry(15.0, 6.0, 0.4), musWallMat); mwN2.position.set(52.5, 9.0, 58.0); museumGroup.add(mwN2);

addCollider(59.6, 60.4, 57.8, 74.2, 5, 13, 'mus_e');
addCollider(21.8, 60.2, 73.6, 74.4, 5, 13, 'mus_s');
addCollider(21.7, 22.3, 57.8, 61.5, 5, 13, 'mus_w1');
addCollider(21.7, 22.3, 70.5, 74.2, 5, 13, 'mus_w2');
addCollider(21.8, 35.0, 57.7, 58.3, 5, 13, 'mus_n1');
addCollider(45.0, 60.2, 57.7, 58.3, 5, 13, 'mus_n2');

export const musSign = new THREE.Mesh(
  new THREE.BoxGeometry(0.22, 1.3, 8.8),
  new THREE.MeshStandardMaterial({ map: makeSignTexture('EVERTON HERITAGE MUSEUM', 'EST. 1878 · TROPHIES & CHRONICLE', '#0b1630', '#f0c451', '#f0c451', 1024, 170), emissive: '#a16207', emissiveIntensity: 0.35 })
);
musSign.position.set(21.85, 10.6, 66.0); museumGroup.add(musSign);

// Warm gallery spotlights
export const musSpot1 = new THREE.PointLight('#fff3cf', 36, 26, 1.1); musSpot1.position.set(41, 11.2, 66); museumGroup.add(musSpot1);
export const musSpot2 = new THREE.PointLight('#dbeafe', 24, 22, 1.1); musSpot2.position.set(53, 11.0, 66); museumGroup.add(musSpot2);
export const musSpot3 = new THREE.PointLight('#fde68a', 24, 22, 1.1); musSpot3.position.set(30, 11.0, 66); museumGroup.add(musSpot3);

// Procedural 3D Trophies inside Central Glass Display Cases!
export function buildTrophyMesh(type) {
  const g = new THREE.Group();
  const mat = type === 'league' ? goldMat : silverMetalMat;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.3, 16), new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.4 }));
  plinth.position.y = 0.15; g.add(plinth);
  if (type === 'league') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.72, 18), mat); cup.position.y = 0.66;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 18), mat); crown.rotation.x = Math.PI / 2; crown.position.y = 1.06;
    const handleL = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 16, Math.PI), mat); handleL.position.set(-0.26, 0.78, 0); handleL.rotation.z = Math.PI / 2;
    const handleR = handleL.clone(); handleR.position.x = 0.26; handleR.rotation.z = -Math.PI / 2;
    g.add(cup, crown, handleL, handleR);
  } else if (type === 'fa') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.4, 14), mat); stem.position.y = 0.5;
    const bowl = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.08,0),new THREE.Vector2(0.34,0.22),new THREE.Vector2(0.28,0.52),new THREE.Vector2(0.36,0.62)], 18), mat);
    bowl.position.y = 0.62;
    const lid = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.25, 16), mat); lid.position.y = 1.32;
    g.add(stem, bowl, lid);
  } else {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.22, 0.55, 16), mat); stem.position.y = 0.55;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 0.5, 16), mat); cup.position.y = 1.02;
    g.add(stem, cup);
  }
  return g;
}

export const trophyConfigs = [
  { x: 35.5, z: 66.0, type: 'league', num: '9×', plaque: 'ENGLISH CHAMPIONS', title: '1부 리그 우승 트로피 (9회)', sub: 'English Top-Flight Champions',
    body: '에버튼 FC는 1891년 첫 우승을 시작으로 1915, 1928(딕시 딘 60골), 1932, 1939, 1963, 1970, 1985, 1987년까지 총 9차례 잉글랜드 최상위 리그를 제패했습니다.',
    quote: '“Nine league titles forged in royal blue excellence.”' },
  { x: 41.0, z: 66.0, type: 'fa', num: '5×', plaque: 'FA CUP WINNERS', title: 'FA컵 우승 트로피 (5회)', sub: 'FA Cup Winners · 1906 · 1933 · 1966 · 1984 · 1995',
    body: '1906년 첫 FA컵 이후 1933년 딕시 딘, 1966년 극적인 대역전승, 1984년 왓포드전 승리, 1995년 맨유전 클린시트 승리까지 웸블리를 수놓은 5번의 우승.',
    quote: '“Grand Old Team, built for the big Wembley occasions.”' },
  { x: 46.5, z: 66.0, type: 'euro', num: '1985', plaque: 'CUP WINNERS’ CUP', title: '유럽 컵위너스컵 (1985)', sub: 'UEFA Cup Winners’ Cup · Rotterdam',
    body: '1985년 로테르담에서 라피드 빈을 3-1로 꺾고 구단 사상 첫 유럽 대항전 정상에 올랐던 황금 세대(네빌 사우스올, 피터 리드, 앤디 그레이, 트레버 스티븐)의 영광.',
    quote: '“Goodison nights led straight to European glory in Rotterdam.”' },
];
export const TROPHY_MESHES = [];
trophyConfigs.forEach((tr, i) => {
  const ped = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 2.1), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.3, metalness: 0.4 }));
  ped.position.set(tr.x, CONFIG.deckY + 0.525, tr.z); museumGroup.add(ped);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.85, 1.9), clearGlassMat);
  glass.position.set(tr.x, CONFIG.deckY + 1.98, tr.z); museumGroup.add(glass);
  const brassPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.34),
    new THREE.MeshStandardMaterial({ map: makeSignTexture(tr.num, tr.plaque, '#714a10', '#fef3c7', '#f0c451', 512, 128) })
  );
  brassPlaque.position.set(tr.x, CONFIG.deckY + 0.72, tr.z + 1.07); museumGroup.add(brassPlaque);
  const tm = buildTrophyMesh(tr.type);
  tm.position.set(tr.x, CONFIG.deckY + 1.06, tr.z); museumGroup.add(tm);
  TROPHY_MESHES.push(tm);
  addCollider(tr.x - 1.1, tr.x + 1.1, tr.z - 1.1, tr.z + 1.1, 5, 10, `trophy_${i}`);
  addExhibitTrigger(`mus_tr_${i}`, [tr.x, 7.2, tr.z], 3.8, `[E] ${tr.title} 자세히 보기`, {
    tag: 'MUSEUM TROPHY', num: tr.num, title: tr.title, sub: tr.sub, body: tr.body, quote: tr.quote,
    camOffset: [0, 0.85, 3.8], target: [tr.x, CONFIG.deckY + 1.7, tr.z]
  });
});

// Museum Chronicle Timeline Panels along South wall (z = 73.65)
export const eras = [
  ['1878', '창단 (St Domingo’s)', ['리버풀 세인트 도밍고스 교회에서 창단', '1879년 에버튼 FC로 구단명 변경', '1888년 풋볼 리그 원년 멤버 합류'], '#0038a8', '1878년 창단과 초기 역사'],
  ['1892', '구디슨 파크의 유산', ['133년간 사랑받은 안식처(1892–2025)', '세계 최초 축구 전용 경기장 중 하나', '수많은 더비와 밤의 기적 무대'], '#1d4ed8', '구디슨 파크 133년'],
  ['1928', '딕시 딘의 60골', ['1927-28 시즌 리그 60골 불멸의 기록', '구디슨 파크의 황금빛 전설 탄생', '에버튼 영구 최다 득점자(383골)'], '#0c4bd6', '딕시 딘 시대'],
  ['1985', '황금의 1980년대', ['하워드 켄달 감독의 최강 블루스', '1984 FA컵·1985 리그 & 컵위너스컵', '1987년 통산 9번째 리그 우승'], '#ca8a04', '1980년대 황금 세대'],
  ['2025', '힐 디킨슨 스타디움', ['브램리 무어 도크 수변 신구장 개장', '52,769석 규모 · 웅장한 블루 월', '2025년 8월 24일 첫 PL 홈경기 승리'], '#2563eb', '힐 디킨슨 스타디움 시대'],
];
eras.forEach(([yr, tt, lines, col, fullTitle], i) => {
  const px = 27 + i * 7.0;
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 3.65, 0.14),
    new THREE.MeshStandardMaterial({ map: makeTimelineTexture(yr, tt, lines, col), roughness: 0.35 })
  );
  panel.position.set(px, CONFIG.deckY + 2.8, 73.68); museumGroup.add(panel);
  addExhibitTrigger(`mus_era_${i}`, [px, 7.2, 72.0], 3.8, `[E] ${yr} ${tt} 전시 보기`, {
    tag: 'CLUB TIMELINE', num: yr, title: fullTitle, sub: 'Everton Heritage Archive',
    body: lines.join('\n'), quote: '“A proud past lighting the way on Liverpool’s waterfront.”',
    camOffset: [0, 1.3, -4.4], target: [px, CONFIG.deckY + 2.8, 73.6]
  });
});

// Museum Viewing Bench
addBench(41, CONFIG.deckY, 70.2, Math.PI);

// ----------------------------------------------------------------
// 3. EVERTON OFFICIAL FAN SHOP (x: -60..-22, z: 58..74, floor y=6)
// ----------------------------------------------------------------
export const shopGroup = new THREE.Group();
scene.add(shopGroup);
export const shopFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(38, 16),
  new THREE.MeshStandardMaterial({ map: makeMarbleTileTexture('#f1f5f9', '#cbd5e1'), roughness: 0.22, metalness: 0.1 })
);
shopFloor.rotation.x = -Math.PI / 2; shopFloor.position.set(-41, CONFIG.deckY + 0.02, 66); shopFloor.receiveShadow = true;
shopGroup.add(shopFloor);

export const shopWallMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
export const swW = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.0, 16.2), shopWallMat); swW.position.set(-60.0, 9.0, 66.0); shopGroup.add(swW);
export const swS = new THREE.Mesh(new THREE.BoxGeometry(38.2, 6.0, 0.45), shopWallMat); swS.position.set(-41.0, 9.0, 74.0); shopGroup.add(swS);
export const swE1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.0, 3.6), clearGlassMat); swE1.position.set(-22.0, 9.0, 59.7); shopGroup.add(swE1);
export const swE2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.0, 3.6), clearGlassMat); swE2.position.set(-22.0, 9.0, 72.3); shopGroup.add(swE2);
export const swN1 = new THREE.Mesh(new THREE.BoxGeometry(15.0, 6.0, 0.4), shopWallMat); swN1.position.set(-52.5, 9.0, 58.0); shopGroup.add(swN1);
export const swN2 = new THREE.Mesh(new THREE.BoxGeometry(13.0, 6.0, 0.4), shopWallMat); swN2.position.set(-28.5, 9.0, 58.0); shopGroup.add(swN2);

addCollider(-60.4, -59.6, 57.8, 74.2, 5, 13, 'shop_w');
addCollider(-60.2, -21.8, 73.6, 74.4, 5, 13, 'shop_s');
addCollider(-22.3, -21.7, 57.8, 61.5, 5, 13, 'shop_e1');
addCollider(-22.3, -21.7, 70.5, 74.2, 5, 13, 'shop_e2');
addCollider(-60.2, -45.0, 57.7, 58.3, 5, 13, 'shop_n1');
addCollider(-35.0, -21.8, 57.7, 58.3, 5, 13, 'shop_n2');

// Bright Neon Store Sign over Entrance
export const shopSign = new THREE.Mesh(
  new THREE.BoxGeometry(0.22, 1.3, 8.8),
  new THREE.MeshStandardMaterial({ map: makeSignTexture('EVERTON OFFICIAL STORE', 'FLAGSHIP KITS & MERCHANDISE', '#003399', '#ffffff', '#60a5fa', 1024, 170), emissive: '#2563eb', emissiveIntensity: 0.65 })
);
shopSign.position.set(-21.85, 10.6, 66.0); shopGroup.add(shopSign);

// Bright Rail Track Lighting inside Flagship Store
export const shopLight1 = new THREE.PointLight('#ffffff', 42, 28, 1.1); shopLight1.position.set(-34, 11.2, 66); shopGroup.add(shopLight1);
export const shopLight2 = new THREE.PointLight('#e0f2fe', 38, 28, 1.1); shopLight2.position.set(-50, 11.2, 66); shopGroup.add(shopLight2);

// Wall LED Display inside Store
export const shopLed = new THREE.Mesh(
  new THREE.BoxGeometry(0.2, 3.2, 7.6),
  new THREE.MeshStandardMaterial({ map: makeSignTexture('2026/27 HOME · AWAY · THIRD', 'CUSTOM LEGEND PRINTING AVAILABLE', '#002880', '#fff', '#f0c451', 1024, 380), emissive: '#1d4ed8', emissiveIntensity: 0.55 })
);
shopLed.position.set(-59.65, CONFIG.deckY + 3.0, 66.0); shopGroup.add(shopLed);

// Kit Display Racks (Home Royal Blue, Away Navy/Amber, Third Mint/White)
export const kitColors = [
  { name: 'HOME KIT', col: '#0038a8', trim: '#ffffff', leg: LEGENDS_DATA[0] },
  { name: 'AWAY KIT', col: '#1e293b', trim: '#f0c451', leg: LEGENDS_DATA[2] },
  { name: 'THIRD KIT', col: '#0f766e', trim: '#ffffff', leg: LEGENDS_DATA[3] || LEGENDS_DATA[0] },
];
kitColors.forEach((kc, idx) => {
  const rx = -32 - idx * 8.2;
  const rack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.7), darkSteelMat);
  rack.position.set(rx, CONFIG.deckY + 2.0, 72.5);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), darkSteelMat); legL.position.set(rx - 2.0, CONFIG.deckY + 1.0, 72.5);
  const legR = legL.clone(); legR.position.x = rx + 2.0;
  shopGroup.add(rack, legL, legR);
  addCollider(rx - 2.1, rx + 2.1, 72.1, 72.9, 5, 9, `shop_rack_${idx}`);
  const fTex = makeJerseyFrontTexture(kc.col, kc.trim);
  const bTex = makeJerseyBackTexture(kc.leg.jerseyName, kc.leg.number, kc.col, kc.trim);
  for (let h = -1.2; h <= 1.2; h += 1.2) {
    const jMatArr = [
      new THREE.MeshStandardMaterial({ color: kc.col }), new THREE.MeshStandardMaterial({ color: kc.col }),
      new THREE.MeshStandardMaterial({ color: kc.col }), new THREE.MeshStandardMaterial({ color: kc.col }),
      new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.65 }), new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.65 })
    ];
    const jersey = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.98, 0.14), jMatArr);
    jersey.position.set(rx + h, CONFIG.deckY + 1.42, 72.5);
    shopGroup.add(jersey);
  }
  addExhibitTrigger(`shop_kit_${idx}`, [rx, 7.2, 70.6], 3.8, `[E] ${kc.name} (#${kc.leg.number} ${kc.leg.jerseyName}) 보기`, {
    tag: 'OFFICIAL STORE KIT', num: '£75', title: `에버튼 ${kc.name}`, sub: `레전드 마킹: #${kc.leg.number} ${kc.leg.nameEn}`,
    body: `힐 디킨슨 스타디움 공식 플래그십 스토어 대표 유니폼.\n통기성이 뛰어난 퍼포먼스 소재와 정품 자수 엠블럼, 등판 레전드 마킹(#${kc.leg.number} ${kc.leg.jerseyName}) 에디션.`,
    quote: `“Wear the colours of ${kc.leg.nameKo} with pride.”`,
    camOffset: [0, 0.4, -3.2], target: [rx, CONFIG.deckY + 1.45, 72.5]
  });
});

// Central Island Merchandise Counter (Scarves, Caps, Balls, Mugs, Mini Trophies!)
export const isl = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.95, 3.2), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35 }));
isl.position.set(-40, CONFIG.deckY + 0.48, 65.5); shopGroup.add(isl);
addCollider(-44.4, -35.6, 63.8, 67.2, 5, 8, 'shop_island');
// Scarves
for (let s = 0; s < 3; s++) {
  const sc = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.35), s % 2 === 0 ? efcBlueMat : goldMat);
  sc.position.set(-42.5 + s * 0.1, CONFIG.deckY + 1.02 + s * 0.08, 65.2 + s * 0.35); sc.rotation.y = 0.25 * s;
  shopGroup.add(sc);
}
// Football prop on display
export const dispBall = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshStandardMaterial({ map: makeFootballTexture(), roughness: 0.4 }));
dispBall.position.set(-39.6, CONFIG.deckY + 1.19, 65.5); shopGroup.add(dispBall);
// Mugs & Mini Trophy
for (let m = 0; m < 3; m++) {
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 12), m === 1 ? efcBlueMat : new THREE.MeshStandardMaterial({ color: '#fff' }));
  mug.position.set(-37.8 + m * 0.35, CONFIG.deckY + 1.06, 65.9); shopGroup.add(mug);
}
export const miniCup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.46, 12), goldMat);
miniCup.position.set(-37.4, CONFIG.deckY + 1.2, 64.8); shopGroup.add(miniCup);
addExhibitTrigger('shop_goods', [-40.0, 7.2, 63.2], 4.2, '[E] 공식 머천다이즈 아일랜드 보기', {
  tag: 'MERCHANDISE ISLAND', num: 'EFC', title: '공식 굿즈 컬렉션', sub: 'Scarves · Match Balls · Mugs · Mini Trophy',
  body: '• 로열 블루 & 골드 매치데이 머플러 (£18)\n• 힐 디킨슨 스타디움 에디션 축구공 (£28)\n• NSNO 시그니처 세라믹 머그 (£12)\n• 레플리카 미니 우승 트로피 (£35)',
  quote: '“Take a piece of Bramley-Moore Dock home with you.”',
  camOffset: [0, 1.5, -3.5], target: [-40.0, CONFIG.deckY + 1.1, 65.5]
});

// Checkout Counter on North-West side
export const coDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.05, 1.6), efcBlueMat);
coDeck.position.set(-54.5, CONFIG.deckY + 0.52, 61.2); shopGroup.add(coDeck);
addCollider(-57.9, -51.1, 60.4, 62.0, 5, 8, 'shop_checkout');
export const coSign = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.72, 0.16), new THREE.MeshStandardMaterial({ map: makeSignTexture('CHECKOUT', '', '#002266', '#fff', '#f0c451', 512, 110), emissive: '#1e40af', emissiveIntensity: 0.45 }));
coSign.position.set(-54.5, CONFIG.deckY + 3.0, 60.5); shopGroup.add(coSign);
for (const mx of [-55.8, -53.2]) {
  const mon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.08), darkSteelMat);
  mon.position.set(mx, CONFIG.deckY + 1.32, 61.2); shopGroup.add(mon);
}

