import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INTERACTABLES } from '../config.js';
import { scene } from '../engine/renderer.js';
import {
  makeFaceTexture,
  makeJerseyBackTexture,
  makeJerseyFrontTexture,
  makeNameplateSprite,
} from '../engine/textures.js';

// === SECTION: CUSTOM LEGENDS DATA ===
// 자유롭게 선수를 추가/수정/삭제하면 아래 enrichLegend()가 기본값·외형·모션을 자동 완성합니다.
export const CUSTOM_LEGENDS_INPUT = [
  {
    nameKo: '레이턴 베인스', nameEn: 'Leighton Baines', jerseyName: 'BAINES', number: 3,
    position: '레프트백 (LB)', nickname: 'The Dead-Ball Maestro',
    zone: 'pitch', pos: [-29.6, 0, 4.4], rotY: -Math.PI * 0.62,
    portrait: './assets/legends/portrait_baines.jpg', heightM: 1.70,
    motion: 'freekick', scale: 0.96, skin: '#ecc2a0', hairType: 'mod', hairColor: '#4c3522',
    sideburns: true, beard: false, bootColor: '#0e2a66', bootAccent: '#2563eb',
    bio: '정교한 왼발 프리킥과 크로스로 구디슨 파크의 측면을 지배한 원클럽 맨 아이콘.\n에버튼 통산 420경기 출전, 프리미어리그 수비수 최다급 도움 기록을 남긴 전설적인 레프트백.',
    comment: '“Bainesy steps up from 25 yards... you already knew the top corner was in danger.”'
  },
  {
    nameKo: '필 자기엘카', nameEn: 'Phil Jagielka', jerseyName: 'JAGIELKA', number: 6,
    position: '센터백 / 전 주장 (CB)', nickname: 'Captain Jags',
    zone: 'pitch', pos: [-13.5, 0, -5.0], rotY: Math.PI * 0.45,
    portrait: './assets/legends/portrait_jagielka.jpg', heightM: 1.83,
    motion: 'captain', scale: 1.01, skin: '#e8bc98', hairType: 'buzz', hairColor: '#3a2d24',
    sideburns: false, beard: true, bootColor: '#132245', bootAccent: '#f8fafc',
    bio: '투지 넘치는 태클과 수비 라인 조율로 12시즌 동안 블루스를 지킨 캡틴.\n2014년 안필드 원정 극장 중거리 동점골은 에버튼 팬들이 영원히 기억하는 명장면.',
    comment: '“Captain, leader, warrior — always the first to put his body on the line for the badge.”'
  },
  {
    nameKo: '팀 케이힐', nameEn: 'Tim Cahill', jerseyName: 'CAHILL', number: 17,
    position: '공격형 미드필더 (AM)', nickname: 'The Corner Flag Boxer',
    zone: 'pitch', pos: [-49.0, 0, -30.5], rotY: Math.PI * 0.25,
    portrait: './assets/legends/portrait_cahill.jpg', heightM: 1.78,
    motion: 'celebration', scale: 0.99, skin: '#d8a67d', hairType: 'short', hairColor: '#1c1714',
    sideburns: false, beard: false, bootColor: '#f8fafc', bootAccent: '#eab308',
    bio: '폭발적인 체공 시간과 헤더 능력으로 수많은 더비와 빅매치를 결정지은 영웅.\n득점 후 코너 플래그로 달려가 날리는 섀도우 복싱 세리머니의 창시자.',
    comment: '“Give him half a yard in the box and get ready to watch that corner flag take a right hook!”'
  },
  {
    nameKo: '덩컨 퍼거슨', nameEn: 'Duncan Ferguson', jerseyName: 'FERGUSON', number: 9,
    position: '스트라이커 (ST)', nickname: 'Big Dunc',
    zone: 'plaza', pos: [5.5, 6.0, 80.2], rotY: 0,
    portrait: './assets/legends/portrait_ferguson.jpg', heightM: 1.93,
    motion: 'roar', scale: 1.12, skin: '#e8bca0', hairType: 'crop', hairColor: '#2c221b',
    sideburns: false, beard: false, bootColor: '#151518', bootAccent: '#9ca3af',
    bio: '압도적인 제공권과 불굴의 에버튼 정신 그 자체였던 구단 영원한 #9.\n팬들을 향한 열정적인 포효와 투혼으로 블루스의 심장으로 추앙받는 레전드.',
    comment: '“Nobody wore the royal blue number 9 shirt with more passion than Big Dunc.”'
  }
];

export const EXTRA_LOCKER_SQUAD = [
  { name: 'SOUTHALL', number: 1 }, { name: 'LABONE', number: 2 }, { name: 'BAINES', number: 3 },
  { name: 'REID', number: 4 }, { name: 'RATCLIFFE', number: 5 }, { name: 'JAGIELKA', number: 6 },
  { name: 'STEVEN', number: 7 }, { name: 'BALL', number: 8 }, { name: 'FERGUSON', number: 9 },
  { name: 'SHARP', number: 10 }, { name: 'SHEEDY', number: 11 }, { name: 'DEAN', number: 12 },
  { name: 'HOWARD', number: 24 }, { name: 'COLEMAN', number: 23 }, { name: 'CAHILL', number: 17 },
  { name: 'ARTETA', number: 10 }
];

export function enrichLegend(raw, idx) {
  const fallbackPos = raw.zone === 'museum' ? [41, 6, 65] : raw.zone === 'fanshop' ? [-41, 6, 65]
    : raw.zone === 'locker' ? [-24, 0, 46] : raw.zone === 'plaza' ? [idx * 4 - 4, 6, 80] : [-15 + idx * 8, 0, 6];
  const jn = raw.jerseyName || (raw.nameEn || 'EVERTON').split(' ').pop().toUpperCase();
  return {
    id: `legend_${idx}`,
    nameKo: raw.nameKo || raw.nameEn || `레전드 #${raw.number || idx + 1}`,
    nameEn: raw.nameEn || raw.nameKo || 'Everton Legend',
    jerseyName: jn,
    number: raw.number ?? (idx + 1),
    position: raw.position || 'Everton Icon',
    nickname: raw.nickname || 'Royal Blue Hero',
    zone: raw.zone || 'pitch',
    pos: raw.pos || fallbackPos,
    rotY: raw.rotY ?? 0,
    motion: raw.motion || 'fan_wave',
    portrait: raw.portrait || null,
    heightM: raw.heightM || 1.8,
    scale: raw.scale ?? 1.0,
    skin: raw.skin || '#e5b895',
    hairType: raw.hairType || 'short',
    hairColor: raw.hairColor || '#2f241c',
    sideburns: !!raw.sideburns,
    beard: !!raw.beard,
    bootColor: raw.bootColor || '#111827',
    bootAccent: raw.bootAccent || '#3b82f6',
    bio: raw.bio || '힐 디킨슨 스타디움에서 빛나는 에버튼의 전설적인 선수.',
    comment: raw.comment || '“Nil Satis Nisi Optimum — Nothing but the best is good enough.”',
  };
}
export const LEGENDS_DATA = CUSTOM_LEGENDS_INPUT.map(enrichLegend);


// === SECTION: CHARACTERS - LEGENDS ===
export const LEGEND_ACTORS = []; // { data, group, parts, baseY, ring, label }


const LEGEND_CUTOUT_FILES = {
  '레이턴 베인스': './assets/legends/baines.png',
  '필 자기엘카': './assets/legends/jagielka.png',
  '팀 케이힐': './assets/legends/cahill.png',
  '덩컨 퍼거슨': './assets/legends/ferguson.png',
};

// === 실사 스탠디: 제공된 선수 컷아웃 사진을 카메라를 향하는 빌보드로 세운다 ===
const STANDEES = []; // { mesh, shadow, group, hide: [objects], base, hop }
const _tint = new THREE.Color('#ffffff');
let _sunAz = 0.8, _sunElev = 0.8, _shadowAlpha = 0.5;

function makeContactShadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.55, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const CONTACT_TEX = makeContactShadowTexture();

function attachLegendCutoutStandee(group, leg, scale, hideParts) {
  const url = LEGEND_CUTOUT_FILES[leg.nameKo];
  if (!url) return;
  const worldH = leg.heightM || 1.8;
  const localH = worldH / scale;
  const standee = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, color: '#ffffff' })
  );
  standee.name = 'legendCutoutStandee';
  standee.visible = false;
  standee.frustumCulled = false;
  group.add(standee);

  // 발 밑 접지 그림자: 태양 방향으로 길게 늘어지는 부드러운 타원
  const shadowPivot = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: CONTACT_TEX, transparent: true, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadowPivot.add(shadow);
  shadowPivot.position.y = 0.035;
  group.add(shadowPivot);

  const entry = { mesh: standee, shadow, shadowPivot, group, hide: hideParts, localH, worldH, scale, base: 0, loaded: false };
  STANDEES.push(entry);

  new THREE.TextureLoader().load(
    url,
    (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = 8;
      const aspect = loaded.image.width / loaded.image.height;
      standee.geometry.dispose();
      standee.geometry = new THREE.PlaneGeometry(localH * aspect, localH);
      standee.geometry.translate(0, localH / 2, 0);
      standee.material.map = loaded;
      standee.material.needsUpdate = true;
      standee.visible = true;
      entry.loaded = true;
      entry.aspect = aspect;
      hideParts.forEach(o => { o.visible = false; });   // 사진이 뜨면 박스 모델은 숨긴다 (실패 시 박스 모델 유지)
      layoutStandeeShadow(entry);
    },
    undefined,
    () => { standee.visible = false; }
  );
}

function layoutStandeeShadow(e) {
  const len = Math.min(e.worldH * 1.7, e.worldH / Math.max(0.28, Math.tan(_sunElev)));
  const w = e.worldH * 0.34 * (1 + len * 0.0);
  e.shadowPivot.rotation.y = _sunAz - e.group.rotation.y;                    // 태양이 향하는 반대쪽 = 그림자 방향
  e.shadow.scale.set(w / e.scale, len / e.scale, 1);
  e.shadow.position.set(0, 0, len * 0.5 / e.scale);     // pivot 로컬 +Z 방향으로 늘어짐
  e.shadow.material.opacity = _shadowAlpha;
}

// 시간대에 맞춰 사진 색조(주간/노을/야간)와 그림자 방향을 갱신
export function setStandeeTint(hex, sunPos, sunIntensity) {
  _tint.set(hex);
  if (sunPos) {
    const [sx, sy, sz] = sunPos;
    _sunAz = Math.atan2(-sx, -sz);                      // 태양 반대 방향의 방위각
    _sunElev = Math.atan2(sy, Math.hypot(sx, sz));
  }
  if (sunIntensity !== undefined) _shadowAlpha = Math.max(0.18, Math.min(0.55, sunIntensity * 0.2));
  STANDEES.forEach(e => { e.mesh.material.color.copy(_tint); if (e.loaded) layoutStandeeShadow(e); });
}

// 매 프레임: 카메라를 바라보게 하고(Y축 빌보드) 모션별 미세한 움직임을 얹는다
const _wp = new THREE.Vector3();
export function updateLegendBillboards(camera, t) {
  for (const e of STANDEES) {
    if (!e.loaded) continue;
    e.group.getWorldPosition(_wp);
    const ang = Math.atan2(camera.position.x - _wp.x, camera.position.z - _wp.z);
    e.mesh.rotation.y = ang - e.group.rotation.y;
    e.mesh.material.color.copy(_tint);
  }
}
function pulseStandee(actor, m, ph) {
  const e = STANDEES.find(x => x.group === actor.group);
  if (!e || !e.loaded) return;
  let y = 0, sy = 1 + Math.sin(ph * 1.7) * 0.004, sx = 1 - Math.sin(ph * 1.7) * 0.002, rz = 0;
  if (m === 'celebration') { const hop = Math.max(0, Math.sin(ph * 4.2)); y = hop * 0.18 / e.scale; rz = Math.sin(ph * 11) * 0.025; }
  else if (m === 'roar') { sy = 1 + Math.sin(ph * 5.0) * 0.008; rz = Math.sin(ph * 2.5) * 0.012; }
  else if (m === 'freekick') { rz = Math.sin(ph * 2.0) * 0.012; }
  else if (m === 'captain') { rz = Math.sin(ph * 1.1) * 0.008; }
  e.mesh.position.y = y; e.mesh.scale.set(sx, sy, 1); e.mesh.rotation.z = rz;
}

const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r ?? Math.min(w, h, d) * 0.3, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));

export function createPlayerModel(legend) {
  const root = new THREE.Group();
  const s = legend.scale || 1.0;
  const skinMat = new THREE.MeshStandardMaterial({ color: legend.skin, roughness: 0.68 });
  const hairMat = new THREE.MeshStandardMaterial({ color: legend.hairColor, roughness: 0.85 });
  const shortMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.68 });
  const sockMat = new THREE.MeshStandardMaterial({ color: '#0038a8', roughness: 0.72 });
  const sockTrim = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
  const bootMat = new THREE.MeshStandardMaterial({ color: legend.bootColor, roughness: 0.4, metalness: 0.18 });
  const bootAccMat = new THREE.MeshStandardMaterial({ color: legend.bootAccent, roughness: 0.35 });

  // Torso (front crest +Z, back surname & number -Z!)
  const fTex = makeJerseyFrontTexture('#0038a8', '#ffffff');
  const bTex = makeJerseyBackTexture(legend.jerseyName, legend.number, '#0038a8', '#ffffff');
  const torsoMats = [
    new THREE.MeshStandardMaterial({ color: '#0038a8', roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: '#0038a8', roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: '#0038a8', roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: '#0038a8', roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.65 }),
  ];

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.92;
  root.add(bodyPivot);

  const torso = new THREE.Mesh(rbox(0.54, 0.66, 0.30), torsoMats);
  torso.position.y = 0.33; torso.castShadow = true;
  bodyPivot.add(torso);

  // Pelvis / Shorts waist
  const pelvis = new THREE.Mesh(rbox(0.50, 0.22, 0.28), shortMat);
  pelvis.position.y = -0.02; pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 14), skinMat);
  neck.position.y = 0.72; bodyPivot.add(neck);
  const headPivot = new THREE.Group(); headPivot.position.y = 0.92;
  bodyPivot.add(headPivot);
  const faceTex = makeFaceTexture(legend.skin, legend.hairColor, legend.beard);
  const headMats = [skinMat, skinMat, hairMat, skinMat, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.65 }), hairMat];
  const head = new THREE.Mesh(rbox(0.28, 0.30, 0.27), headMats);
  head.castShadow = true; headPivot.add(head);

  // Hair variations (mod / buzz / short / crop + sideburns)
  const hairTop = new THREE.Mesh(
    rbox(0.30, legend.hairType === 'mod' ? 0.11 : 0.075, 0.295),
    hairMat
  );
  hairTop.position.y = legend.hairType === 'mod' ? 0.15 : 0.14;
  headPivot.add(hairTop);
  if (legend.hairType === 'mod') {
    const fringe = new THREE.Mesh(rbox(0.29, 0.08, 0.07), hairMat);
    fringe.position.set(0, 0.10, 0.13); headPivot.add(fringe);
  }
  if (legend.sideburns) {
    for (const sx of [-0.145, 0.145]) {
      const sb = new THREE.Mesh(rbox(0.03, 0.15, 0.09), hairMat);
      sb.position.set(sx, 0.0, 0.06); headPivot.add(sb);
    }
  }

  // Arms (shoulder pivots)
  function makeArm(side) {
    const p = new THREE.Group(); p.position.set(side * 0.34, 0.58, 0);
    const sleeve = new THREE.Mesh(rbox(0.16, 0.24, 0.17), new THREE.MeshStandardMaterial({ color: '#0038a8', roughness: 0.65 }));
    sleeve.position.y = -0.10; sleeve.castShadow = true;
    const fore = new THREE.Mesh(rbox(0.125, 0.34, 0.13), skinMat);
    fore.position.y = -0.36; fore.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skinMat);
    hand.position.y = -0.55;
    p.add(sleeve, fore, hand);
    return p;
  }
  const armL = makeArm(-1); const armR = makeArm(1);
  bodyPivot.add(armL, armR);

  // Legs (hip pivots)
  function makeLeg(side) {
    const p = new THREE.Group(); p.position.set(side * 0.14, 0.84, 0);
    const thigh = new THREE.Mesh(rbox(0.20, 0.30, 0.22), shortMat); thigh.position.y = -0.14; thigh.castShadow = true;
    const knee = new THREE.Mesh(rbox(0.14, 0.16, 0.14), skinMat); knee.position.y = -0.36;
    const sock = new THREE.Mesh(rbox(0.145, 0.34, 0.15), sockMat); sock.position.y = -0.58; sock.castShadow = true;
    const cuff = new THREE.Mesh(rbox(0.152, 0.06, 0.156), sockTrim); cuff.position.y = -0.43;
    const boot = new THREE.Mesh(rbox(0.155, 0.11, 0.30), bootMat); boot.position.set(0, -0.785, 0.06); boot.castShadow = true;
    const lace = new THREE.Mesh(rbox(0.12, 0.03, 0.16), bootAccMat); lace.position.set(0, -0.73, 0.08);
    p.add(thigh, knee, sock, cuff, boot, lace);
    return p;
  }
  const legL = makeLeg(-1); const legR = makeLeg(1);
  root.add(legL, legR);

  // Subtle glowing blue selection ring under feet
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.84, 32),
    new THREE.MeshBasicMaterial({ color: '#3b82f6', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
  root.add(ring);

  // Camera-facing Nameplate Sprite
  const label = makeNameplateSprite(`#${legend.number} ${legend.jerseyName}`, '#60a5fa');
  label.position.y = 2.38;
  root.add(label);

  root.scale.setScalar(s);
  attachLegendCutoutStandee(root, legend, s, [bodyPivot, legL, legR]);
  label.position.y = LEGEND_CUTOUT_FILES[legend.nameKo] ? (legend.heightM || 1.8) / s + 0.32 : label.position.y;
  return { group: root, parts: { bodyPivot, headPivot, armL, armR, legL, legR, ring, label } };
}

LEGENDS_DATA.forEach((leg, i) => {
  const actor = createPlayerModel(leg);
  actor.group.position.set(...leg.pos);
  actor.group.rotation.y = leg.rotY || 0;
  scene.add(actor.group);
  LEGEND_ACTORS.push({ data: leg, ...actor, baseY: leg.pos[1], phase: i * 1.37 });
  INTERACTABLES.push({
    id: leg.id, kind: 'legend', pos: new THREE.Vector3(...leg.pos), radius: 4.5,
    prompt: `[E] #${leg.number} ${leg.nameKo} 구경하기 / 프로필 보기`, data: leg, actorIndex: i
  });
});

export function animateLegendPose(actor, t) {
  const { bodyPivot, headPivot, armL, armR, legL, legR, ring } = actor.parts;
  const m = actor.data.motion;
  const ph = t + actor.phase;
  // Soft reset
  bodyPivot.position.y = 0.92; bodyPivot.rotation.set(0, 0, 0);
  headPivot.rotation.set(0, 0, 0);
  armL.rotation.set(0, 0, 0); armR.rotation.set(0, 0, 0);
  legL.rotation.set(0, 0, 0); legR.rotation.set(0, 0, 0);
  ring.material.opacity = 0.55 + Math.sin(ph * 2.6) * 0.2;

  switch (m) {
    case 'freekick': // Stretching & ball toe-tap focus
      bodyPivot.rotation.x = 0.12 + Math.sin(ph * 2.0) * 0.05;
      armL.rotation.set(-0.25, 0, -0.35 + Math.sin(ph * 2) * 0.08);
      armR.rotation.set(0.25, 0, 0.35);
      legL.rotation.x = Math.sin(ph * 3.2) * 0.22 - 0.1;
      headPivot.rotation.x = 0.15;
      break;
    case 'captain': // Commanding defensive line & scanning left-right
      armR.rotation.set(-0.9 + Math.sin(ph * 1.8) * 0.18, 0, 0.25);
      armL.rotation.set(-0.2, 0, -0.2);
      headPivot.rotation.y = Math.sin(ph * 1.1) * 0.45;
      bodyPivot.position.y = 0.92 + Math.abs(Math.sin(ph * 1.5)) * 0.025;
      break;
    case 'celebration': { // Tim Cahill jump & corner-flag shadow boxing!
      const hop = Math.max(0, Math.sin(ph * 4.2));
      bodyPivot.position.y = 0.92 + hop * 0.22;
      armR.rotation.set(-1.35 + Math.sin(ph * 11.0) * 0.65, 0.2, 0.2);
      armL.rotation.set(-1.1 + Math.cos(ph * 11.0) * 0.45, -0.2, -0.25);
      legL.rotation.x = -hop * 0.35; legR.rotation.x = hop * 0.28;
      break;
    }
    case 'roar': // Big Dunc fist pump roar & fan wave
      armR.rotation.set(-2.3 + Math.sin(ph * 5.0) * 0.28, 0, 0.22);
      armL.rotation.set(-1.6 + Math.cos(ph * 2.5) * 0.2, 0, -0.35);
      bodyPivot.rotation.x = -0.06 + Math.sin(ph * 2.5) * 0.04;
      headPivot.rotation.x = -0.15;
      break;
    case 'gk_ready':
      bodyPivot.position.y = 0.84;
      armL.rotation.set(-0.6, 0, -0.8); armR.rotation.set(-0.6, 0, 0.8);
      legL.rotation.z = -0.12; legR.rotation.z = 0.12;
      break;
    case 'trophy_pose':
      armL.rotation.set(-2.1, 0, -0.3); armR.rotation.set(-2.1, 0, 0.3);
      break;
    case 'fan_wave':
      armR.rotation.set(-2.6, 0, 0.25 + Math.sin(ph * 6.5) * 0.35);
      headPivot.rotation.y = Math.sin(ph * 1.3) * 0.22;
      break;
    case 'locker_sit':
      bodyPivot.position.y = 0.62;
      legL.rotation.x = -1.35; legR.rotation.x = -1.35;
      break;
  }
  pulseStandee(actor, m, ph);
}

