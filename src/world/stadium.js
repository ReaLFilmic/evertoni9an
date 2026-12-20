import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG, INTERACTABLES, TIME_PRESETS, addCollider, getGroundHeight } from '../config.js';
import { EXTRA_LOCKER_SQUAD, LEGENDS_DATA } from '../characters/legends.js';
import {
  FLOOD_LIGHTS,
  FLOOD_PANELS,
  LAMP_LIGHTS,
  VOLUMETRIC_CONES,
  WINDOW_MATS,
  blueGlassMat,
  brickMat,
  clearGlassMat,
  darkSteelMat,
  efcBlueMat,
  goldMat,
  ledBlueMat,
  scene,
  silverMetalMat,
  concreteMat,
  silverRoofMat,
  stadiumConcreteDark,
  stonePlazaMat,
  whiteStepMat,
  worldState,
} from '../engine/renderer.js';
import { makeFacadePair, makeGrassMaterial, makeRoofPanels, makeWaterNormal } from '../engine/photoreal.js';
import {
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
  loadTextureWithFallback,
  makeWoodFloorTexture,
  seededRand,
} from '../engine/textures.js';

// === SECTION: WORLD - EXTERIOR PLAZA ===
// Surrounding concrete/stone plaza apron (z: -125..105)
export const plazaGround = new THREE.Mesh(new THREE.BoxGeometry(310, 1.0, 230), stonePlazaMat);
plazaGround.position.set(0, -0.5, -10);
plazaGround.receiveShadow = true;
scene.add(plazaGround);

// Deeper ground below dock perimeter to avoid horizon gaps
export const seaBed = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 900),
  new THREE.MeshStandardMaterial({ color: '#0a1929', roughness: 1.0 })
);
seaBed.rotation.x = -Math.PI / 2;
seaBed.position.set(0, -3.5, 40);
scene.add(seaBed);

// Bramley-Moore Dock Quay Wall (along z = 105)
export const quayWall = new THREE.Mesh(new THREE.BoxGeometry(310, 3.3, 1.6), new THREE.MeshStandardMaterial({ color: '#5c5f66', roughness: 0.9 }));
quayWall.position.set(0, -1.55, 105.0);
quayWall.receiveShadow = true;
scene.add(quayWall);
export const quayCoping = new THREE.Mesh(new THREE.BoxGeometry(310, 0.26, 2.1), new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.75 }));
quayCoping.position.set(0, 0.13, 105.0);
scene.add(quayCoping);

// Dock Water Surface (z > 105)
worldState.waterTex = makeWaterNormal(); // main.js 가 offset 을 흘려 보내 물결이 움직이게 한다
export const waterMat = new THREE.MeshStandardMaterial({
  color: '#0a2a40', roughness: 0.07, metalness: 0.0,
  normalMap: worldState.waterTex, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.0
});
worldState.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 260, 48, 24), waterMat);
worldState.waterMesh.rotation.x = -Math.PI / 2;
worldState.waterMesh.position.set(0, CONFIG.dockWaterY, 235);
worldState.waterMesh.receiveShadow = true;
scene.add(worldState.waterMesh);

// Dock Promenade Railings & Bollards along z = 104.3 (Collider prevents falling into water!)
addCollider(-155, 155, 104.0, 106.0, -2, 8, 'dock_rail');
export const railPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.12, 8);
export const railPosts = new THREE.InstancedMesh(railPostGeo, darkSteelMat, 80);
export const tmpM = new THREE.Matrix4();
for (let i = 0; i < 80; i++) {
  const rx = -140 + i * 3.54;
  tmpM.makeTranslation(rx, 0.56, 104.3);
  railPosts.setMatrixAt(i, tmpM);
}
railPosts.instanceMatrix.needsUpdate = true;
scene.add(railPosts);
export const topRail = new THREE.Mesh(new THREE.BoxGeometry(282, 0.08, 0.08), darkSteelMat);
topRail.position.set(0, 1.12, 104.3); scene.add(topRail);
export const midRail = new THREE.Mesh(new THREE.BoxGeometry(282, 0.05, 0.05), darkSteelMat);
midRail.position.set(0, 0.62, 104.3); scene.add(midRail);

// Historic cast-iron dock bollards (계선주)
for (let x = -110; x <= 110; x += 22) {
  const bGroup = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.35, 12), darkSteelMat);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.52, 12), darkSteelMat);
  neck.position.y = 0.4;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.16, 12), darkSteelMat);
  cap.position.y = 0.72;
  bGroup.add(base, neck, cap);
  bGroup.position.set(x, 0.26, 104.9);
  scene.add(bGroup);
}

// Dock Street Lamps & Benches along Promenade
export function addStreetLamp(x, y, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 8), darkSteelMat);
  pole.position.y = 3.1; pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.2), darkSteelMat);
  arm.position.set(0, 6.1, -0.4);
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#ffd280', emissiveIntensity: 0.35 });
  LAMP_LIGHTS.push(bulbMat);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bulbMat);
  bulb.position.set(0, 5.9, -0.88);
  g.add(pole, arm, bulb);
  g.position.set(x, y, z);
  scene.add(g);
}
for (let x = -112; x <= 112; x += 28) addStreetLamp(x, 0, 101.8);
for (const x of [-54, -26, 26, 54]) addStreetLamp(x, 6, 82.8);

export function addBench(x, y, z, rotY = 0) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.78 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.62), wood); seat.position.y = 0.48;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.08), wood); back.position.set(0, 0.78, 0.28);
  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.54), darkSteelMat); leg1.position.set(-1.1, 0.24, 0);
  const leg2 = leg1.clone(); leg2.position.x = 1.1;
  g.add(seat, back, leg1, leg2);
  g.position.set(x, y, z); g.rotation.y = rotY;
  scene.add(g);
}
for (const x of [-38, -16, 16, 38, -68, 68]) addBench(x, 0, 102.6, 0);

// Upper Entrance Deck (y = 6, x: -62..62, z: 76..86) & Wide White Stepped Plaza (z: 86..98)
export const deckBox = new THREE.Mesh(new THREE.BoxGeometry(124, CONFIG.deckY, 10.2), whiteStepMat);
deckBox.position.set(0, CONFIG.deckY / 2, 81.1);
deckBox.receiveShadow = true; deckBox.castShadow = true;
scene.add(deckBox);

// Decorative Everton Blue carpet runner leading into main atrium portal
export const runnerMat = new THREE.MeshStandardMaterial({ color: '#003399', roughness: 0.72 });
export const deckRunner = new THREE.Mesh(new THREE.BoxGeometry(18, 0.08, 10.4), runnerMat);
deckRunner.position.set(0, CONFIG.deckY + 0.02, 81.0);
scene.add(deckRunner);

// Grand White Stone Steps (24 wide risers from z=98, y=0 up to z=86, y=6)
export const stepCount = 24;
export const stepRun = 12 / stepCount;
export const stepRise = CONFIG.deckY / stepCount;
for (let i = 0; i < stepCount; i++) {
  const h = (i + 1) * stepRise;
  const st = new THREE.Mesh(
    new THREE.BoxGeometry(124, h, stepRun + 0.04),
    i % 2 === 0 ? whiteStepMat : new THREE.MeshStandardMaterial({ color: '#dbe2ea', roughness: 0.7 })
  );
  st.position.set(0, h / 2, 98 - (i + 0.5) * stepRun);
  st.receiveShadow = true;
  scene.add(st);
}
// Step Center Blue Accent Strip & Side Retaining Walls (Colliders!)
for (const side of [-1, 1]) {
  const rw = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.2, 22.8), brickMat);
  rw.position.set(side * 62.8, 3.6, 87.2);
  rw.castShadow = true; rw.receiveShadow = true;
  scene.add(rw);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 23.0), whiteStepMat);
  cap.position.set(side * 62.8, 7.25, 87.2); scene.add(cap);
  // Colliders preventing walking off upper deck sideways
  addCollider(side > 0 ? 62.0 : -64.0, side > 0 ? 64.0 : -62.0, 75.5, 98.8, -1, 16, 'plaza_side_wall');
  // Sleek illuminated handrails dividing center stairs
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 12.6), darkSteelMat);
  rail.position.set(side * 16.5, 3.55, 92.0);
  rail.rotation.x = Math.atan2(6, 12);
  scene.add(rail);
}
// Subtle glowing LED riser accent along deck edge
export const deckLed = new THREE.Mesh(new THREE.BoxGeometry(124, 0.14, 0.16), ledBlueMat);
deckLed.position.set(0, CONFIG.deckY + 0.05, 86.02);
scene.add(deckLed);

// Subtle coastal planter beds on plaza sides
for (const px of [-50, -32, 32, 50]) {
  const bed = new THREE.Mesh(new THREE.BoxGeometry(8, 0.65, 2.4), new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 }));
  bed.position.set(px, CONFIG.deckY + 0.32, 84.3);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.12, 1.8), new THREE.MeshStandardMaterial({ color: '#2b5e2e', roughness: 0.95 }));
  soil.position.set(px, CONFIG.deckY + 0.66, 84.3);
  scene.add(bed, soil);
  for (let t = -2.4; t <= 2.4; t += 2.4) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), new THREE.MeshStandardMaterial({ color: '#2e6f38', roughness: 0.9 }));
    bush.position.set(px + t, CONFIG.deckY + 1.05, 84.3);
    scene.add(bush);
  }
}


// === SECTION: WORLD - STADIUM SHELL ===
export const shellGroup = new THREE.Group();
scene.add(shellGroup);

// Helper to build a thick vertical wall segment with rounded outer aesthetic
export function addFacadeWall(cx, cz, w, d, h = 22, y0 = 0, mat = brickMat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(cx, y0 + h / 2, cz);
  m.castShadow = true; m.receiveShadow = true;
  shellGroup.add(m);
  return m;
}

// South Terracotta Brick Facade (split around MAIN ENTRANCE PORTAL x: -16..16!)
addFacadeWall(-58, 76, 84, 3.0, 22.0); // Left half x: -100..-16
addFacadeWall(58, 76, 84, 3.0, 22.0);  // Right half x: +16..+100
addFacadeWall(0, 76, 32, 3.0, 5.2, 16.8); // Lintel over portal opening (clear opening y: 6..16.8 -> 10.8m tall!)
// Colliders for South Facade (portal x: -15..15 COMPLETELY OPEN!)
addCollider(-102, -16, 74.2, 77.8, -1, 28, 'south_wall_w');
addCollider(16, 102, 74.2, 77.8, -1, 28, 'south_wall_e');

// North, East, West Terracotta Brick Podium Walls
addFacadeWall(0, -76, 200, 3.2, 22.0);
addFacadeWall(-100, 0, 3.2, 152, 22.0);
addFacadeWall(100, 0, 3.2, 152, 22.0);
addCollider(-102, 102, -78, -74, -1, 28, 'north_wall');
addCollider(-102, -98, -78, 78, -1, 28, 'west_wall');
addCollider(98, 102, -78, 78, -1, 28, 'east_wall');

// Rounded Corner Brick Drums (gives iconic Hill Dickinson Stadium rounded silhouette)
export const cornerDrumGeo = new THREE.CylinderGeometry(14, 14, 22.2, 20);
for (const [cx, cz] of [[-90, 66], [90, 66], [-90, -66], [90, -66]]) {
  const drum = new THREE.Mesh(cornerDrumGeo, brickMat);
  drum.position.set(cx, 11.1, cz);
  drum.castShadow = true; drum.receiveShadow = true;
  shellGroup.add(drum);
  // 원통이 벽 충돌체 밖으로 튀어나온 부분(남/북 쪽 캡, 동/서 쪽 옆면)을 막아 통과하지 못하게 한다.
  const sxd = Math.sign(cx), szd = Math.sign(cz);
  addCollider(cx - 4, cx + 4, szd > 0 ? 77.8 : -79.6, szd > 0 ? 79.6 : -77.8, -1, 28, 'drum_cap');
  addCollider(sxd > 0 ? 102 : -103.5, sxd > 0 ? 103.5 : -102, cz - 4, cz + 4, -1, 28, 'drum_side');
}

// Horizontal Concrete Trim Bands & Upper Navy/Charcoal Vertical Louvers (y = 22..28)
export const bandMat = new THREE.MeshStandardMaterial({ color: '#d0d7df', roughness: 0.62 });
for (const by of [6.0, 14.5, 22.1, 28.0]) {
  // Build as 4 edge beams so center pitch stays open!
  for (const [px, pz, w, d] of [[0, 77.2, 202, 1.4], [0, -77.2, 202, 1.4], [-101.2, 0, 1.4, 155], [101.2, 0, 1.4, 155]]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, by === 22.1 ? 1.1 : 0.65, d), by === 22.1 ? darkSteelMat : bandMat);
    beam.position.set(px, by, pz);
    shellGroup.add(beam);
  }
}

// Upper Ribbon Glazing Ring (y = 22.4..27.8)
for (const [px, pz, w, d] of [[0, 76.2, 198, 0.5], [0, -76.2, 198, 0.5], [-100.2, 0, 0.5, 151], [100.2, 0, 0.5, 151]]) {
  const glz = new THREE.Mesh(new THREE.BoxGeometry(w, 5.4, d), blueGlassMat);
  glz.position.set(px, 25.1, pz);
  shellGroup.add(glz);
}

// Instanced Vertical Louvers around all 4 sides (y = 22.4..27.8)
export const louverMat = new THREE.MeshStandardMaterial({ color: '#1a2538', roughness: 0.45, metalness: 0.65 });
export const louverGeo = new THREE.BoxGeometry(0.45, 5.8, 1.1);
export const louverPositions = [];
for (let x = -94; x <= 94; x += 3.2) {
  louverPositions.push([x, 25.1, 77.1, 0]);
  louverPositions.push([x, 25.1, -77.1, 0]);
}
for (let z = -70; z <= 70; z += 3.2) {
  louverPositions.push([-101.1, 25.1, z, Math.PI / 2]);
  louverPositions.push([101.1, 25.1, z, Math.PI / 2]);
}
export const louvers = new THREE.InstancedMesh(louverGeo, louverMat, louverPositions.length);
export const qRot = new THREE.Quaternion();
export const yAxis = new THREE.Vector3(0, 1, 0);
louverPositions.forEach(([lx, ly, lz, ry], i) => {
  qRot.setFromAxisAngle(yAxis, ry);
  tmpM.compose(new THREE.Vector3(lx, ly, lz), qRot, new THREE.Vector3(1, 1, 1));
  louvers.setMatrixAt(i, tmpM);
});
louvers.instanceMatrix.needsUpdate = true;
shellGroup.add(louvers);

// Symmetrical Facade Crest Reliefs (Everton Emblem with EST. 1878)
// assets/textures/crest.png (투명 배경 PNG)를 넣으면 외벽·바닥 엠블럼이 그 이미지로 교체된다. 없으면 내장 임시 마크를 쓴다.
export const emblemTex = loadTextureWithFallback('./assets/textures/crest.png', makeEmblemTexture(), { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, colorSpace: THREE.SRGBColorSpace });
export const emblemMat = new THREE.MeshStandardMaterial({ map: emblemTex, transparent: true, roughness: 0.35, metalness: 0.25 });
export function addEmblemRelief(x, y, z, rotY, size = 10.5) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.56, size * 0.56, 0.55, 24), darkSteelMat);
  frame.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 0.54, 0.26, 8, 28), ledBlueMat);
  ring.position.z = 0.28;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(size, size), emblemMat);
  face.position.z = 0.32;
  g.add(frame, ring, face);
  g.position.set(x, y, z); g.rotation.y = rotY;
  shellGroup.add(g);
}
addEmblemRelief(-34, 15.2, 77.7, 0, 9.6);
addEmblemRelief(34, 15.2, 77.7, 0, 9.6);
addEmblemRelief(-101.8, 14.5, 0, -Math.PI / 2, 11);
addEmblemRelief(101.8, 14.5, 0, Math.PI / 2, 11);
addEmblemRelief(0, 14.5, -77.8, Math.PI, 12);

// Main Entrance Atrium Portal (Black Steel Frame + Reflective Blue Glass Wings, x: -16..16, z: 76)
export const portalGroup = new THREE.Group();
export const pPillarL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 16.2, 6.2), darkSteelMat);
pPillarL.position.set(-16.2, 14.1, 77.5); pPillarL.castShadow = true;
export const pPillarR = pPillarL.clone(); pPillarR.position.x = 16.2;
for (const px of [-16.2, 16.2]) addCollider(px - 1.25, px + 1.25, 74.4, 80.7, 4, 24, 'portal_pillar');
export const pBeam = new THREE.Mesh(new THREE.BoxGeometry(36.0, 2.2, 6.8), darkSteelMat);
pBeam.position.set(0, 22.0, 77.6); pBeam.castShadow = true;
export const pCanopy = new THREE.Mesh(new THREE.BoxGeometry(37.5, 0.75, 5.2), silverRoofMat);
pCanopy.position.set(0, 17.6, 80.2); pCanopy.castShadow = true;
export const pLed = new THREE.Mesh(new THREE.BoxGeometry(33.5, 0.28, 0.3), ledBlueMat);
pLed.position.set(0, 17.2, 82.8);
// Flanking glass curtain walls
for (const side of [-1, 1]) {
  const glassWing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 10.6, 0.35), blueGlassMat);
  glassWing.position.set(side * 12.2, 11.4, 77.2);
  // keep mullions slender, walkway center x: -8.6..8.6 wide open!
  portalGroup.add(glassWing);
  const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.42, 11.0, 0.55), darkSteelMat);
  frameV.position.set(side * 8.6, 11.5, 77.2);
  portalGroup.add(frameV);
  addCollider(side > 0 ? 8.4 : -17.5, side > 0 ? 17.5 : -8.4, 76.6, 78.2, 4, 18, 'portal_wing');
}
// Portal sign banner above entry
export const portalSignTex = makeSignTexture('WELCOME TO HILL DICKINSON STADIUM', 'EVERTON FOOTBALL CLUB · EST. 1878', '#00226e', '#ffffff', '#f0c451', 1024, 180);
export const portalSign = new THREE.Mesh(
  new THREE.BoxGeometry(26, 3.6, 0.4),
  new THREE.MeshStandardMaterial({ map: portalSignTex, emissive: '#1044b0', emissiveMap: portalSignTex, emissiveIntensity: 0.45 })
);
portalSign.position.set(0, 19.6, 80.8);
portalGroup.add(pPillarL, pPillarR, pBeam, pCanopy, pLed, portalSign);
shellGroup.add(portalGroup);

// Iconic Curved Silver Roof with Central Rectangular Opening over Pitch (x: ±54, z: ±36)
export function buildCurvedRoof() {
  // Build swept multi-ring curved silver barrel roof manually via BufferGeometry
  const roofGroup = new THREE.Group();
  const segsU = 48, segsV = 10;
  function perimeterPt(u, rx, rz) {
    // smooth rounded-rect interpolation
    const t = u * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    const p = 0.28; // squircle softness
    const sx = Math.sign(c) * Math.pow(Math.abs(c), p);
    const sz = Math.sign(s) * Math.pow(Math.abs(s), p);
    return [sx * rx, sz * rz];
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  for (let v = 0; v <= segsV; v++) {
    const tv = v / segsV; // 0 = inner rim, 1 = outer eaves
    const rx = 54 + tv * 50;
    const rz = 36 + tv * 44;
    // gentle curved dome arch soaring over pitch!
    const archY = 33.8 + Math.sin(tv * Math.PI) * 5.2 - tv * 5.8;
    for (let u = 0; u <= segsU; u++) {
      const tu = u / segsU;
      const [x, z] = perimeterPt(tu, rx, rz);
      // slight saddle sweep higher on East/West stands or North/South
      const crown = Math.cos(tu * Math.PI * 2) * 0.9 * (1 - tv * 0.5);
      positions.push(x, archY + crown, z);
      uvs.push(tu * 8, tv * 2);
    }
  }
  const stride = segsU + 1;
  for (let v = 0; v < segsV; v++) {
    for (let u = 0; u < segsU; u++) {
      const a = v * stride + u;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rGeo.setIndex(indices);
  rGeo.computeVertexNormals();
  const panels = makeRoofPanels();
  panels.albedo.repeat.set(14, 5); panels.normal.repeat.set(14, 5);
  const roofMesh = new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({
    color: '#dfe3e8', map: panels.albedo, normalMap: panels.normal, normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.46, metalness: 0.62, side: THREE.DoubleSide
  }));
  roofMesh.castShadow = true; roofMesh.receiveShadow = true;
  roofGroup.add(roofMesh);

  // Outer fascia rim + inner truss rib ring + glowing Royal Blue LED strips
  const outerLedPts = [], innerLedPts = [];
  for (let u = 0; u <= segsU; u++) {
    const tu = u / segsU;
    const [oxp, ozp] = perimeterPt(tu, 103.8, 79.8);
    outerLedPts.push(new THREE.Vector3(oxp, 28.0, ozp));
    const [ixp, izp] = perimeterPt(tu, 54.5, 36.5);
    innerLedPts.push(new THREE.Vector3(ixp, 33.4 + Math.cos(tu * Math.PI * 2) * 0.9, izp));
  }
  const outerLedTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerLedPts, true), 64, 0.36, 6, true), ledBlueMat);
  const innerLedTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerLedPts, true), 64, 0.28, 6, true), ledBlueMat);
  roofGroup.add(outerLedTube, innerLedTube);

  // Steel Roof Truss Ribs radiating from inner ring to outer fascia
  for (let i = 0; i < 24; i++) {
    const tu = i / 24;
    const [ixp, izp] = perimeterPt(tu, 55, 37);
    const [oxp, ozp] = perimeterPt(tu, 101, 77);
    const mid = new THREE.Vector3((ixp + oxp) / 2, 32.4, (izp + ozp) / 2);
    const len = Math.hypot(oxp - ixp, ozp - izp);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, len), darkSteelMat);
    rib.position.copy(mid);
    rib.lookAt(oxp, 25.6, ozp);
    roofGroup.add(rib);
  }
  shellGroup.add(roofGroup);
}
buildCurvedRoof();

// Front Iconic Roof Sign: "Hill Dickinson Stadium"
export const mainSignTex = makeSignTexture('Hill Dickinson Stadium', 'BRAMLEY-MOORE DOCK · LIVERPOOL', '#041236', '#ffffff', '#60a5fa', 1400, 230);
export const mainRoofSignMat = new THREE.MeshStandardMaterial({
  map: mainSignTex, emissive: '#60a5fa', emissiveMap: mainSignTex, emissiveIntensity: 0.9, roughness: 0.2
});
export const mainRoofSign = new THREE.Mesh(new THREE.BoxGeometry(58, 7.6, 1.1), mainRoofSignMat);
mainRoofSign.position.set(0, 32.0, 79.4);
shellGroup.add(mainRoofSign);
export const rearRoofSign = mainRoofSign.clone();
rearRoofSign.position.set(0, 32.0, -79.4); rearRoofSign.rotation.y = Math.PI;
shellGroup.add(rearRoofSign);

// Distant Historic Dock Warehouses, Cranes & Liverpool Skyline
export function buildDockBackground() {
  const bgGroup = new THREE.Group();
  const whMat = new THREE.MeshStandardMaterial({ color: '#703d32', roughness: 0.92 });
  const whRoofMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 });
  // Red-brick dock warehouses left & right
  [[-158, 56, 48, 24, 90], [160, 50, 52, 26, 86], [-152, -48, 42, 20, 62], [156, -54, 46, 22, 68]].forEach(([x, z, w, h, d]) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whMat);
    body.position.set(x, h / 2, z);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 2.2, d + 1.5), whRoofMat);
    roof.position.set(x, h + 1.1, z);
    bgGroup.add(body, roof);
    addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, -2, h + 4, 'dock_warehouse');
  });
  // Historic hydraulic clock tower chimney silhouette
  const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 44, 10), whMat);
  tower.position.set(-148, 22, 10);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(7.2, 9, 4), whRoofMat);
  spire.rotation.y = Math.PI / 4; spire.position.set(-148, 48.5, 10);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(2.6, 16), new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde68a', emissiveIntensity: 0.4 }));
  clockFace.position.set(-142.8, 36, 10); clockFace.rotation.y = Math.PI / 2;
  bgGroup.add(tower, spire, clockFace);
  addCollider(-153.2, -142.8, 4.8, 15.2, -2, 50, 'dock_tower');

  // Harbour Cranes Silhouettes
  [[-132, 98, 0.2], [134, 96, -0.35]].forEach(([x, z, ry]) => {
    const crane = new THREE.Group();
    const legMat = darkSteelMat;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(2.6, 36, 2.6), legMat); mast.position.y = 18;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 36), legMat); boom.position.set(0, 34, 12); boom.rotation.x = -0.35;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.2, 6.2), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.6 })); cab.position.y = 26;
    crane.add(mast, boom, cab); crane.position.set(x, 0, z); crane.rotation.y = ry;
    bgGroup.add(crane);
    addCollider(x - 1.6, x + 1.6, z - 1.6, z + 1.6, -2, 40, 'dock_crane');
  });

  // 리버풀 부두 배후 시가지: 실제 브램리 무어 도크 주변은 고층 타워가 아니라 낮은 벽돌 창고·석조 건물이 대부분이다.
  // 멀리 갈수록 대기 안개(FogExp2)에 묻혀 푸르스름하게 사라진다.
  const facade = makeFacadePair();
  const skyRand = seededRand(888);
  const bldMats = ['#9a6a58', '#8c8a86', '#a8917f', '#78808c', '#8d6252'].map((col) => {
    const m = new THREE.MeshStandardMaterial({
      color: col, map: facade.map, emissive: '#ffffff', emissiveMap: facade.emissive,
      emissiveIntensity: TIME_PRESETS.day.windowGlow, roughness: 0.92, metalness: 0.0
    });
    WINDOW_MATS.push(m);
    return m;
  });
  const roofMatLow = new THREE.MeshStandardMaterial({ color: '#3c424c', roughness: 0.85 });
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2 + (skyRand() - 0.5) * 0.05;
    if (Math.sin(ang) > 0.74) continue; // 남쪽(머지강 방향)은 열어 둔다
    const dist = 235 + skyRand() * 150;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    const bw = 20 + skyRand() * 30;
    const bd = 16 + skyRand() * 24;
    const bh = 11 + Math.pow(skyRand(), 1.8) * 48;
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
export const drCrest = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshStandardMaterial({ map: emblemTex, transparent: true, roughness: 0.4 }));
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

