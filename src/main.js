import * as THREE from 'three';
import {
  COLLIDERS,
  CONFIG,
  INTERACTABLES,
  TELEPORTS,
  TIME_PRESETS,
  ZONES,
  getFloorMaterialAt,
  getGroundHeight,
} from './config.js';
import { LEGEND_ACTORS, animateLegendPose, createPlayerModel, setStandeeTint, updateLegendBillboards } from './characters/legends.js';
import { QUALITY_LABEL, QUALITY_LEVELS, applyPresetToPost, fx, monitorPerformance, renderFrame, resizePost, setQuality } from './engine/postfx.js';
import {
  DYNAMIC_LEDS,
  FLOOD_LIGHTS,
  FLOOD_PANELS,
  LAMP_LIGHTS,
  VOLUMETRIC_CONES,
  WINDOW_MATS,
  applyLightingMood,
  camera,
  canvas,
  hemiLight,
  paintSky,
  renderer,
  scene,
  starsMat,
  sunLight,
  updateSky,
  worldState,
} from './engine/renderer.js';
import {
  CORNER_FLAGS,
  EXHIBIT_RINGS,
  TROPHY_MESHES,
  ledBoardTex,
  mainRoofSignMat,
  updateScoreboard,
} from './world/stadium.js';
import { makeFootballTexture } from './engine/textures.js';

// === SECTION: GAMEPLAY & AUDIO ===
let state = 'title'; // 'title' | 'explore' | 'legend' | 'inspect' | 'minigame' | 'drone'

// --- Web Audio API Procedural Synthesizer (0 external files!) ---
const AudioSys = {
  ctx: null, muted: false, master: null, ambGain: null, ambFilter: null, currentZoneKind: 'dock',
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.45;
    this.master.connect(this.ctx.destination);

    // Subtle looping ambient bed (filtered noise)
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    this.ambFilter = this.ctx.createBiquadFilter();
    this.ambFilter.type = 'lowpass'; this.ambFilter.frequency.value = 340;
    this.ambGain = this.ctx.createGain(); this.ambGain.gain.value = 0.08;
    src.connect(this.ambFilter); this.ambFilter.connect(this.ambGain); this.ambGain.connect(this.master);
    src.start();
  },
  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.45, this.ctx.currentTime, 0.05);
  },
  setAmbience(zoneId) {
    if (!this.ctx || !this.ambFilter) return;
    const t = this.ctx.currentTime;
    if (zoneId === 'dock' || zoneId === 'plaza' || zoneId === 'exterior') {
      this.ambFilter.frequency.setTargetAtTime(380, t, 0.4);
      this.ambGain.gain.setTargetAtTime(0.085, t, 0.4);
    } else if (zoneId === 'pitch' || zoneId === 'tunnel') {
      this.ambFilter.frequency.setTargetAtTime(220, t, 0.4);
      this.ambGain.gain.setTargetAtTime(0.11, t, 0.4);
    } else {
      this.ambFilter.frequency.setTargetAtTime(160, t, 0.4);
      this.ambGain.gain.setTargetAtTime(0.035, t, 0.4);
    }
  },
  step(matKind) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = matKind === 'grass' ? 'triangle' : 'sine';
    const base = matKind === 'grass' ? 95 : matKind === 'tile' ? 240 : 155;
    osc.frequency.setValueAtTime(base + Math.random() * 28, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.075);
    g.gain.setValueAtTime(matKind === 'grass' ? 0.08 : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.09);
  },
  kick() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g); g.connect(this.master); osc.start(t); osc.stop(t + 0.19);
  },
  cheer(big = true) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Bandpass noise crowd roar
    const dur = big ? 2.2 : 1.0;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ns = this.ctx.createBufferSource(); ns.buffer = buf;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(big ? 0.45 : 0.22, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    ns.connect(bp); bp.connect(g); g.connect(this.master); ns.start(t);
    // Everton brass chord fanfare on goal!
    if (big) {
      [261.63, 329.63, 392.0, 523.25].forEach((freq, i) => {
        const o = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = freq;
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
        og.gain.setValueAtTime(0.001, t + i * 0.06);
        og.gain.linearRampToValueAtTime(0.09, t + i * 0.06 + 0.06);
        og.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
        o.connect(lp); lp.connect(og); og.connect(this.master);
        o.start(t + i * 0.06); o.stop(t + 1.15);
      });
    }
  }
};

// --- Free-Kick / Penalty Minigame ---
const ballMat = new THREE.MeshStandardMaterial({ map: makeFootballTexture(), roughness: 0.35, metalness: 0.05 });
const BALL_RADIUS = 0.24;
const gameBall = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 20, 16), ballMat);
gameBall.position.copy(CONFIG.freeKickSpot);
gameBall.position.y = BALL_RADIUS; // 공이 잔디에 반쯤 파묻히지 않도록 반지름만큼 띄운다
gameBall.castShadow = true;
scene.add(gameBall);
INTERACTABLES.push({
  id: 'minigame_ball', kind: 'minigame', pos: CONFIG.freeKickSpot.clone(), radius: 4.5,
  prompt: '[F] 프리킥 미니게임 도전하기!'
});

// 3 Glowing Target Rings inside West Goal
const TARGET_RINGS = [];
const targetDefs = [
  { pos: [-52.25, 2.05, -2.95], r: 0.62, pts: 150, color: '#facc15' },
  { pos: [-52.25, 2.05, 2.95], r: 0.62, pts: 150, color: '#38bdf8' },
  { pos: [-52.25, 0.85, 0.0], r: 0.72, pts: 100, color: '#f87171' },
];
targetDefs.forEach(td => {
  const mat = new THREE.MeshBasicMaterial({ color: td.color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(td.r, 0.08, 10, 28), mat);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(...td.pos);
  ring.visible = false;
  scene.add(ring);
  TARGET_RINGS.push({ mesh: ring, pts: td.pts, radius: td.r, baseColor: td.color, hit: false });
});

// Dotted Aim Trajectory Guide Line
const aimLinePts = new Float32Array(26 * 3);
const aimLineGeo = new THREE.BufferGeometry();
aimLineGeo.setAttribute('position', new THREE.BufferAttribute(aimLinePts, 3));
const aimLine = new THREE.Line(aimLineGeo, new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.9 }));
aimLine.visible = false;
aimLine.frustumCulled = false; // 매 프레임 정점이 바뀌므로 컬링 비활성화
scene.add(aimLine);

// Royal Blue & White Confetti Particle Pool
const CONFETTI_COUNT = 220;
const confettiGeo = new THREE.BufferGeometry();
const confPos = new Float32Array(CONFETTI_COUNT * 3);
const confCol = new Float32Array(CONFETTI_COUNT * 3);
const confVel = [];
for (let i = 0; i < CONFETTI_COUNT; i++) {
  confPos[i * 3 + 1] = -99;
  const col = new THREE.Color(i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#1d6bff' : '#f0c451');
  confCol[i * 3] = col.r; confCol[i * 3 + 1] = col.g; confCol[i * 3 + 2] = col.b;
  confVel.push(new THREE.Vector3());
}
confettiGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3));
confettiGeo.setAttribute('color', new THREE.BufferAttribute(confCol, 3));
const confettiPts = new THREE.Points(confettiGeo, new THREE.PointsMaterial({ size: 0.36, vertexColors: true, transparent: true, opacity: 0.95 }));
confettiPts.visible = false;
confettiPts.frustumCulled = false; // 초기 바운딩 스피어(y=-99)가 고정되어 꽃가루가 사라지는 문제 방지
scene.add(confettiPts);
let confettiTimer = 0;
function spawnConfetti(origin) {
  confettiTimer = 3.2;
  confettiPts.visible = true;
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    confPos[i * 3] = origin.x + (Math.random() - 0.5) * 2;
    confPos[i * 3 + 1] = origin.y + Math.random() * 1.2;
    confPos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 5;
    confVel[i].set(1.5 + Math.random() * 5, 4 + Math.random() * 8, (Math.random() - 0.5) * 9);
  }
  confettiGeo.attributes.position.needsUpdate = true;
}

const MG = {
  aimZ: 0.0,       // horizontal aim target angle offset (-0.36..+0.36 rad)
  charging: false,
  power: 0.0,
  powerDir: 1,
  flying: false,
  vel: new THREE.Vector3(),
  spin: 0,
  score: 0,
  goals: 0,
  shots: 0,
  scoredThisShot: false,
  resetTimer: 0
};

// 조준 가이드와 실제 슛이 같은 속도/커브 값을 쓰도록 한 곳에서 계산한다.
const CURL_STRENGTH = 9.5;
function getShotParams(power) {
  const pwr = Math.max(0.28, power);
  const spd = 19 + pwr * 18;
  return {
    vx: -Math.cos(MG.aimZ) * spd,
    vy: 4.4 + pwr * 4.8,
    vz: Math.sin(MG.aimZ) * spd,
    spin: -MG.aimZ * CURL_STRENGTH,
  };
}

function updateAimGuide() {
  const { vx, vy, vz, spin } = getShotParams(MG.power);
  const p = CONFIG.freeKickSpot;
  const y0 = BALL_RADIUS;
  for (let i = 0; i < 26; i++) {
    const t = i * 0.055;
    const x = p.x + vx * t;
    const z = p.z + vz * t + 0.5 * spin * t * t;
    const y = Math.max(0.12, y0 + vy * t - 0.5 * 9.81 * t * t);
    aimLinePts[i * 3] = x; aimLinePts[i * 3 + 1] = y; aimLinePts[i * 3 + 2] = z;
  }
  aimLineGeo.attributes.position.needsUpdate = true;
}

function resetFreeKickBall() {
  gameBall.position.copy(CONFIG.freeKickSpot);
  gameBall.position.y = BALL_RADIUS;
  gameBall.rotation.set(0, 0, 0);
  MG.vel.set(0, 0, 0);
  MG.flying = false; MG.charging = false; MG.power = 0; MG.powerDir = 1; MG.scoredThisShot = false; MG.resetTimer = 0;
  document.getElementById('mgPowerBar').style.width = '0%';
  aimLine.visible = state === 'minigame';
  updateAimGuide();
}

function shootFreeKick() {
  if (MG.flying) return;
  MG.charging = false;
  MG.flying = true;
  MG.shots++;
  const shot = getShotParams(MG.power);
  MG.vel.set(shot.vx, shot.vy, shot.vz);
  MG.spin = shot.spin; // realistic curl into corner
  MG.scoredThisShot = false;
  MG.resetTimer = 3.2;
  aimLine.visible = false;
  AudioSys.kick();
  document.getElementById('mgShots').textContent = `${MG.goals} / ${MG.shots} GOAL`;
  document.getElementById('mgMsg').textContent = '슈팅!';
}

// --- Cinematic Drone Tour Curve ---
const droneCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 12, 138),
  new THREE.Vector3(58, 22, 114),
  new THREE.Vector3(122, 42, 74),
  new THREE.Vector3(122, 52, -48),
  new THREE.Vector3(0, 56, -112),
  new THREE.Vector3(-118, 46, -24),
  new THREE.Vector3(-34, 24, 0),
  new THREE.Vector3(18, 12, 22),
  new THREE.Vector3(0, 11, 66),
  new THREE.Vector3(0, 14, 102),
], true);
let droneT = 0;
const droneLook = new THREE.Vector3(0, 12, 0);   // 현재 카메라가 바라보는 지점 (부드럽게 보간)
const droneLookGoal = new THREE.Vector3();
const DRONE_CENTER = new THREE.Vector3(0, 12, 0);
let aerialOrbit = false;
let aerialAngle = 0.45;


// === SECTION: PLAYER CONTROLLER ===
const player = {
  pos: new THREE.Vector3(0, 0, 100.8),
  velY: 0,
  yaw: 0,     // 0 = looking North (-Z)
  pitch: 0.1,
  onGround: true,
  thirdPerson: true,
  stepDist: 0,
  walkPhase: 0,
  avatar: null
};

// Build Player 3rd-person Everton Blue Avatar
player.avatar = createPlayerModel({
  nameKo: '플레이어', nameEn: 'TOFFEE', jerseyName: 'TOFFEE', number: 12,
  skin: '#eac2a1', hairType: 'short', hairColor: '#2d2219', scale: 0.98,
  bootColor: '#0f172a', bootAccent: '#3b82f6'
});
player.avatar.parts.label.visible = false;
player.avatar.parts.ring.visible = false;
player.avatar.group.position.copy(player.pos);
scene.add(player.avatar.group);

const keys = {};
let joyVec = { x: 0, y: 0 };
let dragging = false;
let lastMouse = { x: 0, y: 0 };
let legendOrbitYaw = 0.25, legendOrbitPitch = 0.12;
let inspectTarget = null;
let activeLegend = null;

function resolveCollisions(nx, nz, y) {
  const r = CONFIG.playerRadius;
  let rx = nx, rz = nz;
  for (const c of COLLIDERS) {
    if (y + CONFIG.playerHeight < c.minY || y > c.maxY) continue;
    const minX = c.minX - r, maxX = c.maxX + r;
    const minZ = c.minZ - r, maxZ = c.maxZ + r;
    if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
      const dxL = Math.abs(rx - minX), dxR = Math.abs(maxX - rx);
      const dzB = Math.abs(rz - minZ), dzF = Math.abs(maxZ - rz);
      const m = Math.min(dxL, dxR, dzB, dzF);
      if (m === dxL) rx = minX;
      else if (m === dxR) rx = maxX;
      else if (m === dzB) rz = minZ;
      else rz = maxZ;
    }
  }
  // Keep within exterior outer world bounds
  rx = Math.max(-145, Math.min(145, rx));
  rz = Math.max(-118, Math.min(104.2, rz));
  return [rx, rz];
}


// === SECTION: UI & HUD ===
let currentZoneId = 'dock';
let nearestInteract = null;
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

function setTimeMode(mode, silent = false) {
  const p = TIME_PRESETS[mode];
  if (!p) return;
  worldState.currentTimeMode = mode;
  paintSky(p);
  scene.background.set(p.fogColor);
  scene.fog.color.set(p.fogColor);
  scene.fog.density = p.fogDensity;
  sunLight.color.set(p.sunColor);
  sunLight.intensity = p.sunIntensity;
  sunLight.position.set(...p.sunPos);
  hemiLight.color.set(p.hemiSky);
  hemiLight.groundColor.set(p.hemiGround);
  hemiLight.intensity = p.hemiIntensity;
  renderer.toneMappingExposure = p.exposure;
  DYNAMIC_LEDS.forEach(m => m.emissiveIntensity = p.ledEmissive);
  mainRoofSignMat.emissiveIntensity = p.ledEmissive * 0.7;
  FLOOD_PANELS.forEach(m => m.emissiveIntensity = mode === 'night' ? 3.2 : mode === 'sunset' ? 1.2 : 0.2);
  FLOOD_LIGHTS.forEach(l => l.intensity = p.floodIntensity * 260);
  VOLUMETRIC_CONES.forEach(m => m.opacity = p.coneOpacity);
  WINDOW_MATS.forEach(m => m.emissiveIntensity = p.windowGlow);
  LAMP_LIGHTS.forEach(m => m.emissiveIntensity = mode === 'night' ? 3.2 : mode === 'sunset' ? 1.6 : 0.25);
  starsMat.opacity = mode === 'night' ? 0.9 : mode === 'sunset' ? 0.22 : 0.0;
  if (worldState.waterMesh) {
    worldState.waterMesh.material.emissive.set(mode === 'night' ? '#07224a' : mode === 'sunset' ? '#3d2224' : '#000000');
    worldState.waterMesh.material.emissiveIntensity = mode === 'night' ? 0.85 : mode === 'sunset' ? 0.35 : 0.0;
  }
  if (worldState.waterMesh) {
    worldState.waterMesh.material.envMapIntensity = 1.0;
  }
  applyPresetToPost(p);
  setStandeeTint(p.standeeTint, p.sunPos, p.sunIntensity);
  document.querySelectorAll('[data-time]').forEach(btn => btn.classList.toggle('active', btn.dataset.time === mode));
  if (!silent) showToast(`조명 전환: ${p.label}`);
}

function openLegendModal(leg) {
  state = 'legend';
  activeLegend = LEGEND_ACTORS.find(a => a.data.id === leg.id) || LEGEND_ACTORS[0];
  legendOrbitYaw = 0.2; legendOrbitPitch = 0.12;
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('modalNum').textContent = `#${leg.number}`;
  document.getElementById('modalTag').textContent = `EVERTON LEGEND · ${leg.position}`;
  document.getElementById('modalTitle').textContent = leg.nameKo;
  document.getElementById('modalSub').textContent = `${leg.nameEn} · “${leg.nickname}”`;
  document.getElementById('modalBody').textContent = leg.bio;
  document.getElementById('modalQuote').textContent = leg.comment;
  document.getElementById('modalHintLeft').textContent = '마우스 드래그로 360° 회전 구경';
  const photo = document.getElementById('modalPhoto');
  if (leg.portrait) { photo.src = leg.portrait; photo.alt = leg.nameEn; photo.classList.add('show'); }
  else photo.classList.remove('show');
  document.getElementById('infoModal').classList.add('open');
  document.getElementById('interactPrompt').style.display = 'none';
  document.getElementById('crosshair').style.display = 'none';
}

function openExhibitModal(info) {
  state = 'inspect';
  inspectTarget = info;
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('modalNum').textContent = info.num;
  document.getElementById('modalTag').textContent = info.tag;
  document.getElementById('modalTitle').textContent = info.title;
  document.getElementById('modalSub').textContent = info.sub;
  document.getElementById('modalBody').textContent = info.body;
  document.getElementById('modalQuote').textContent = info.quote;
  document.getElementById('modalHintLeft').textContent = '전시물 클로즈업 감상 중';
  document.getElementById('modalPhoto').classList.remove('show');
  document.getElementById('infoModal').classList.add('open');
  document.getElementById('interactPrompt').style.display = 'none';
  document.getElementById('crosshair').style.display = 'none';
}

function closeModalsToExplore() {
  // 미니게임 도중 나가면 공이 골망 안/필드 위에 그대로 남던 문제 → 항상 프리킥 지점으로 되돌린다.
  if (state === 'minigame') resetFreeKickBall();
  document.getElementById('infoModal').classList.remove('open');
  document.getElementById('minigameHud').classList.remove('open');
  document.getElementById('droneHud').classList.remove('open');
  document.getElementById('droneToggleBtn').classList.remove('drone-on');
  TARGET_RINGS.forEach(r => r.mesh.visible = false);
  aimLine.visible = false;
  aerialOrbit = false;
  activeLegend = null; inspectTarget = null;
  if (state !== 'title') state = 'explore';
  player.avatar.group.visible = player.thirdPerson;
  document.getElementById('crosshair').style.display = player.thirdPerson ? 'none' : 'block';
}

function startMinigame() {
  if (state === 'title') return;
  if (document.pointerLockElement) document.exitPointerLock();
  closeModalsToExplore();
  state = 'minigame';
  player.avatar.group.visible = false;
  resetFreeKickBall();
  TARGET_RINGS.forEach(r => { r.mesh.visible = true; r.hit = false; r.mesh.material.color.set(r.baseColor); });
  aimLine.visible = true;
  document.getElementById('minigameHud').classList.add('open');
  document.getElementById('interactPrompt').style.display = 'none';
  document.getElementById('mgMsg').textContent = 'A/D 조준 · Space/클릭 길게 눌러 차징 후 떼기!';
  showToast('⚽ 프리킥 챌린지 시작! [Q] 종료');
}

function teleportTo(key) {
  if (key === 'aerial') {
    closeModalsToExplore();
    state = 'drone';
    aerialOrbit = true;
    document.getElementById('droneHud').classList.add('open');
    document.getElementById('droneLabel').textContent = '🛰 외관 항공뷰 궤도 감상 (드래그/Q 종료)';
    return;
  }
  const tp = TELEPORTS[key];
  if (!tp) return;
  closeModalsToExplore();
  player.pos.set(...tp.pos);
  player.velY = 0; player.onGround = true;
  player.yaw = tp.yaw; player.pitch = tp.pitch;
  showToast(`이동: ${tp.zone}`);
}

function toggleDrone() {
  if (state === 'drone' && !aerialOrbit) { closeModalsToExplore(); return; }
  closeModalsToExplore();
  state = 'drone';
  aerialOrbit = false;
  document.getElementById('droneHud').classList.add('open');
  document.getElementById('droneLabel').textContent = '🚁 시네마틱 드론 자동 투어 진행 중';
  document.getElementById('droneToggleBtn').classList.add('drone-on');
}

// Button Bindings
document.getElementById('startBtn').addEventListener('click', () => {
  AudioSys.init();
  document.getElementById('titleOverlay').classList.add('hidden');
  state = 'explore';
  showToast('힐 디킨슨 스타디움에 오신 것을 환영합니다!');
});
document.querySelectorAll('[data-time]').forEach(b => b.addEventListener('click', () => { AudioSys.init(); setTimeMode(b.dataset.time); }));
document.querySelectorAll('[data-tp]').forEach(b => b.addEventListener('click', () => { AudioSys.init(); teleportTo(b.dataset.tp); }));
document.getElementById('droneToggleBtn').addEventListener('click', () => { AudioSys.init(); toggleDrone(); });
document.getElementById('droneStopBtn').addEventListener('click', closeModalsToExplore);
document.getElementById('modalCloseBtn').addEventListener('click', closeModalsToExplore);
document.getElementById('mgExitBtn').addEventListener('click', closeModalsToExplore);
document.getElementById('mgResetBtn').addEventListener('click', () => { resetFreeKickBall(); document.getElementById('mgMsg').textContent = '다시 차보세요!'; });
document.getElementById('viewBtn').addEventListener('click', () => {
  player.thirdPerson = !player.thirdPerson;
  document.getElementById('viewBtn').textContent = player.thirdPerson ? 'V 3인칭' : 'V 1인칭';
  document.getElementById('crosshair').style.display = (state === 'explore' && !player.thirdPerson) ? 'block' : 'none';
});
document.getElementById('muteBtn').addEventListener('click', () => {
  AudioSys.init();
  AudioSys.setMuted(!AudioSys.muted);
  document.getElementById('muteBtn').textContent = AudioSys.muted ? '🔇 음소거' : '🔊 사운드';
});
function cycleQuality(manual = true) {
  const next = QUALITY_LEVELS[(QUALITY_LEVELS.indexOf(fx.quality) + 1) % QUALITY_LEVELS.length];
  if (manual) fx.auto = false;
  setQuality(next);
  document.getElementById('qualityBtn').textContent = `G 그래픽: ${QUALITY_LABEL[fx.quality]}`;
  showToast(`그래픽 품질: ${QUALITY_LABEL[fx.quality]}`);
}
document.getElementById('qualityBtn').addEventListener('click', () => cycleQuality(true));
document.getElementById('helpBtn').addEventListener('click', () => document.getElementById('helpPanel').classList.toggle('open'));
document.getElementById('interactPrompt').addEventListener('click', () => triggerNearestInteract());

function triggerNearestInteract() {
  if (state !== 'explore' || !nearestInteract) return;
  if (nearestInteract.kind === 'legend') openLegendModal(nearestInteract.data);
  else if (nearestInteract.kind === 'exhibit') openExhibitModal(nearestInteract.data);
  else if (nearestInteract.kind === 'minigame') startMinigame();
}

// Keyboard State Machine Controls
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (state === 'title') return;
  if (e.code === 'Digit1') { AudioSys.init(); setTimeMode('day'); }
  if (e.code === 'Digit2') { AudioSys.init(); setTimeMode('sunset'); }
  if (e.code === 'Digit3') { AudioSys.init(); setTimeMode('night'); }
  if (e.code === 'KeyG') cycleQuality(true);
  if (e.code === 'Escape' || (e.code === 'KeyQ' && (state === 'minigame' || state === 'drone' || state === 'legend' || state === 'inspect'))) {
    closeModalsToExplore(); return;
  }
  if (state === 'minigame') {
    if (e.code === 'Space' && !MG.flying && !MG.charging) { MG.charging = true; AudioSys.init(); }
    if (e.code === 'KeyR') resetFreeKickBall();
    return;
  }
  if (state === 'explore') {
    if (e.code === 'KeyV') document.getElementById('viewBtn').click();
    if (e.code === 'KeyE') triggerNearestInteract();
    if (e.code === 'KeyF') startMinigame();
  }
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (state === 'minigame' && e.code === 'Space' && MG.charging) shootFreeKick();
});

// PointerLock + Drag Rotation Fallback
canvas.addEventListener('mousedown', e => {
  AudioSys.init();
  if (state === 'minigame') {
    if (!MG.flying) MG.charging = true;
    return;
  }
  dragging = true;
  lastMouse = { x: e.clientX, y: e.clientY };
});
window.addEventListener('mouseup', () => {
  if (state === 'minigame' && MG.charging) shootFreeKick();
  dragging = false;
});
canvas.addEventListener('dblclick', () => {
  if (state === 'explore' && canvas.requestPointerLock) {
    try { canvas.requestPointerLock(); } catch (_) {}
  }
});
// 마우스·터치 공통 시점 회전 (상태별로 의미가 다르다)
function applyLookDelta(dx, dy, { locked = false } = {}) {
  if (state === 'explore') {
    player.yaw -= dx * 0.0038;
    player.pitch = Math.max(-0.68, Math.min(0.68, player.pitch - dy * 0.0032));
  } else if (state === 'legend') {
    legendOrbitYaw -= dx * 0.009;
    legendOrbitPitch = Math.max(-0.18, Math.min(0.55, legendOrbitPitch + dy * 0.005));
  } else if (state === 'drone' && aerialOrbit) {
    aerialAngle -= dx * 0.005;
  }
}

window.addEventListener('mousemove', e => {
  if (state === 'explore') {
    const locked = document.pointerLockElement === canvas;
    if (locked || dragging) {
      const dx = locked ? e.movementX : (e.clientX - lastMouse.x);
      const dy = locked ? e.movementY : (e.clientY - lastMouse.y);
      applyLookDelta(dx, dy, { locked });
    }
  } else if ((state === 'legend' || (state === 'drone' && aerialOrbit)) && dragging) {
    applyLookDelta(e.clientX - lastMouse.x, e.clientY - lastMouse.y);
  }
  lastMouse = { x: e.clientX, y: e.clientY };
});

// 창 포커스를 잃으면(Alt+Tab 등) 눌려 있던 키가 계속 눌린 상태로 남아 캐릭터가 멋대로 걷던 문제 방지
window.addEventListener('blur', () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  dragging = false;
  if (state === 'minigame' && MG.charging) {
    MG.charging = false; MG.power = 0; MG.powerDir = 1;
    document.getElementById('mgPowerBar').style.width = '0%';
  }
});

// Touch Mobile Controls (only displayed on touch devices)
const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
if (isTouch) {
  document.getElementById('mobileControls').classList.add('active');
  const joyBase = document.getElementById('joyBase');
  const joyStick = document.getElementById('joyStick');
  let jActive = false;
  function handleJoy(touch) {
    const rect = joyBase.getBoundingClientRect();
    const dx = touch.clientX - (rect.left + rect.width / 2);
    const dy = touch.clientY - (rect.top + rect.height / 2);
    const len = Math.min(34, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    joyStick.style.left = `${32 + Math.cos(ang) * len}px`;
    joyStick.style.top = `${32 + Math.sin(ang) * len}px`;
    joyVec.x = (Math.cos(ang) * len) / 34;
    joyVec.y = (Math.sin(ang) * len) / 34;
  }
  function resetJoy() { jActive = false; joyVec = { x: 0, y: 0 }; joyStick.style.left = '32px'; joyStick.style.top = '32px'; }
  // 점프 버튼 등을 다른 손가락으로 누르는 경우 touches[0]이 엉뚱한 터치가 될 수 있어 targetTouches(이 요소에서 시작한 터치)를 사용한다.
  joyBase.addEventListener('touchstart', e => { e.preventDefault(); jActive = true; handleJoy(e.targetTouches[0] || e.changedTouches[0]); AudioSys.init(); });
  joyBase.addEventListener('touchmove', e => { e.preventDefault(); if (jActive && e.targetTouches[0]) handleJoy(e.targetTouches[0]); });
  joyBase.addEventListener('touchend', e => { if (!e.targetTouches.length) resetJoy(); });
  joyBase.addEventListener('touchcancel', resetJoy);
  document.getElementById('mJumpBtn').addEventListener('touchstart', e => { e.preventDefault(); if (state === 'explore' && player.onGround) { player.velY = CONFIG.jumpSpeed; player.onGround = false; } });
  document.getElementById('mInteractBtn').addEventListener('touchstart', e => { e.preventDefault(); triggerNearestInteract(); });
  const kickBtn = document.getElementById('mKickBtn');
  kickBtn.addEventListener('touchstart', e => { e.preventDefault(); if (state === 'minigame') { if (!MG.flying) MG.charging = true; } else startMinigame(); });
  kickBtn.addEventListener('touchend', () => { if (state === 'minigame' && MG.charging) shootFreeKick(); });
  kickBtn.addEventListener('touchcancel', () => { if (MG.charging) { MG.charging = false; MG.power = 0; MG.powerDir = 1; } });

  // 모바일에는 마우스 드래그가 없으므로 화면 드래그로 시점을 돌릴 수 있게 한다.
  let lookTouchId = null;
  let lastTouch = { x: 0, y: 0 };
  canvas.addEventListener('touchstart', e => {
    AudioSys.init();
    if (lookTouchId !== null || state === 'minigame' || state === 'title') return;
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lastTouch = { x: t.clientX, y: t.clientY };
    dragging = true;
  }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    if (lookTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== lookTouchId) continue;
      applyLookDelta(t.clientX - lastTouch.x, t.clientY - lastTouch.y);
      lastTouch = { x: t.clientX, y: t.clientY };
    }
    e.preventDefault();
  }, { passive: false });
  const endLook = e => {
    for (const t of e.changedTouches) if (t.identifier === lookTouchId) { lookTouchId = null; dragging = false; }
  };
  canvas.addEventListener('touchend', endLook);
  canvas.addEventListener('touchcancel', endLook);
}

// 2D Canvas Minimap
const mmCanvas = document.getElementById('minimap');
const mmCtx = mmCanvas.getContext('2d');
function worldToMini(x, z) {
  return [((x + 125) / 250) * mmCanvas.width, ((z + 95) / 225) * mmCanvas.height];
}
function drawMinimap() {
  const w = mmCanvas.width, h = mmCanvas.height;
  mmCtx.fillStyle = '#0a1830'; mmCtx.fillRect(0, 0, w, h);
  // Dock water
  const [, wy] = worldToMini(0, 105);
  mmCtx.fillStyle = '#0f3d66'; mmCtx.fillRect(0, wy, w, h - wy);
  // Stadium shell
  const [sx1, sz1] = worldToMini(-100, -76);
  const [sx2, sz2] = worldToMini(100, 76);
  mmCtx.fillStyle = '#6c3c34'; mmCtx.fillRect(sx1, sz1, sx2 - sx1, sz2 - sz1);
  // Pitch
  const [px1, pz1] = worldToMini(-52.5, -34);
  const [px2, pz2] = worldToMini(52.5, 34);
  mmCtx.fillStyle = '#1f7a32'; mmCtx.fillRect(px1, pz1, px2 - px1, pz2 - pz1);
  // Interior zones (color coded)
  const rooms = [
    [-60, 58, -22, 74, '#38bdf8'], // Fan shop
    [22, 58, 60, 74, '#f59e0b'],   // Museum
    [-38, 39, -10, 54, '#fb923c'], // Locker room
    [-6, 40, 6, 58, '#818cf8'],    // Tunnel
  ];
  rooms.forEach(([x1, z1, x2, z2, col]) => {
    const [a, b] = worldToMini(x1, z1); const [c, d] = worldToMini(x2, z2);
    mmCtx.fillStyle = col; mmCtx.fillRect(a, b, c - a, d - b);
  });
  // Ball
  const [bx, bz] = worldToMini(gameBall.position.x, gameBall.position.z);
  mmCtx.fillStyle = '#ffffff'; mmCtx.beginPath(); mmCtx.arc(bx, bz, 2.5, 0, Math.PI * 2); mmCtx.fill();
  // Legends
  LEGEND_ACTORS.forEach(a => {
    const [lx, lz] = worldToMini(a.group.position.x, a.group.position.z);
    mmCtx.fillStyle = '#60a5fa'; mmCtx.beginPath(); mmCtx.arc(lx, lz, 3.2, 0, Math.PI * 2); mmCtx.fill();
  });
  // Player arrow
  const [ux, uz] = worldToMini(player.pos.x, player.pos.z);
  mmCtx.save(); mmCtx.translate(ux, uz); mmCtx.rotate(-player.yaw);
  mmCtx.fillStyle = '#facc15';
  mmCtx.beginPath(); mmCtx.moveTo(0, -6); mmCtx.lineTo(-4, 4); mmCtx.lineTo(4, 4); mmCtx.closePath(); mmCtx.fill();
  mmCtx.restore();
}

// Window Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  resizePost();
});


// === SECTION: ANIMATION LOOP ===
let lastTime = performance.now();
const camLookVec = new THREE.Vector3();
const camGoalPos = new THREE.Vector3();
const camGoalLook = new THREE.Vector3();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.max(0, Math.min(0.05, (now - lastTime) * 0.001));
  lastTime = now;
  const elapsed = now * 0.001;

  // Environmental animations
  if (worldState.waterTex) { worldState.waterTex.offset.x += dt * 0.04; worldState.waterTex.offset.y += dt * 0.02; }
  if (worldState.waterMesh) worldState.waterMesh.position.y = CONFIG.dockWaterY + Math.sin(elapsed * 0.9) * 0.06;
  ledBoardTex.offset.x = (elapsed * 0.085) % 1;
  CORNER_FLAGS.forEach((cl, i) => { cl.rotation.y = Math.sin(elapsed * 3.5 + i) * 0.28; });
  TROPHY_MESHES.forEach((tm, i) => { tm.rotation.y = elapsed * 0.5 + i; });
  EXHIBIT_RINGS.forEach((rm, i) => { const sc = 1 + Math.sin(elapsed * 2.8 + i) * 0.1; rm.scale.set(sc, sc, 1); rm.material.opacity = 0.45 + Math.sin(elapsed * 2.8 + i) * 0.2; });
  LEGEND_ACTORS.forEach(actor => animateLegendPose(actor, elapsed));

  // Confetti physics
  if (confettiTimer > 0) {
    confettiTimer -= dt;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      confVel[i].y -= 9.5 * dt;
      confPos[i * 3] += confVel[i].x * dt;
      confPos[i * 3 + 1] += confVel[i].y * dt;
      confPos[i * 3 + 2] += confVel[i].z * dt;
      if (confPos[i * 3 + 1] < 0.05) { confPos[i * 3 + 1] = 0.05; confVel[i].multiplyScalar(0.6); }
    }
    confettiGeo.attributes.position.needsUpdate = true;
    if (confettiTimer <= 0) confettiPts.visible = false;
  }

  // State Machine
  if (state === 'title') {
    const a = elapsed * 0.08;
    camera.position.set(Math.sin(a) * 142, 34 + Math.sin(elapsed * 0.2) * 5, 118 + Math.cos(a) * 18);
    camera.lookAt(0, 14, 18);
  } else if (state === 'explore') {
    // Movement input
    let fIn = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joyVec.y;
    let rIn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joyVec.x;
    const moving = Math.hypot(fIn, rIn) > 0.05;
    if (moving) {
      const len = Math.max(1, Math.hypot(fIn, rIn));
      fIn /= len; rIn /= len;
    }
    const spd = (keys.ShiftLeft || keys.ShiftRight) ? CONFIG.runSpeed : CONFIG.walkSpeed;
    const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
    const vx = (-sinY * fIn + cosY * rIn) * spd;
    const vz = (-cosY * fIn - sinY * rIn) * spd;

    const [nx, nz] = resolveCollisions(player.pos.x + vx * dt, player.pos.z + vz * dt, player.pos.y);
    const movedDist = Math.hypot(nx - player.pos.x, nz - player.pos.z);
    player.pos.x = nx; player.pos.z = nz;

    // Ground height & jump physics
    const gY = getGroundHeight(player.pos.x, player.pos.z);
    if (keys.Space && player.onGround) { player.velY = CONFIG.jumpSpeed; player.onGround = false; }
    if (!player.onGround) {
      player.velY -= CONFIG.gravity * dt;
      player.pos.y += player.velY * dt;
      if (player.pos.y <= gY) { player.pos.y = gY; player.velY = 0; player.onGround = true; }
    } else {
      // Smooth stair/ramp vertical interpolation
      player.pos.y += (gY - player.pos.y) * Math.min(1, dt * 16);
    }

    // Avatar animation & visibility
    player.avatar.group.visible = player.thirdPerson;
    player.avatar.group.position.copy(player.pos);
    if (moving) {
      const moveAng = Math.atan2(vx, vz);
      player.avatar.group.rotation.y = moveAng;
      player.walkPhase += dt * (spd > 10 ? 13 : 8.5);
      const sw = Math.sin(player.walkPhase) * (spd > 10 ? 0.65 : 0.42);
      player.avatar.parts.legL.rotation.x = sw;
      player.avatar.parts.legR.rotation.x = -sw;
      player.avatar.parts.armL.rotation.x = -sw * 0.85;
      player.avatar.parts.armR.rotation.x = sw * 0.85;
      player.stepDist += movedDist;
      if (player.onGround && player.stepDist > (spd > 10 ? 2.5 : 2.1)) {
        player.stepDist = 0;
        AudioSys.step(getFloorMaterialAt(player.pos.x, player.pos.y, player.pos.z));
      }
    } else {
      player.avatar.parts.legL.rotation.x *= 0.82; player.avatar.parts.legR.rotation.x *= 0.82;
      player.avatar.parts.armL.rotation.x *= 0.82; player.avatar.parts.armR.rotation.x *= 0.82;
    }

    // Camera (1st / 3rd person)
    if (player.thirdPerson) {
      const dist = 6.2;
      const eyeY = player.pos.y + 2.35;
      const cx = player.pos.x + Math.sin(player.yaw) * Math.cos(player.pitch) * dist;
      const cy = Math.max(player.pos.y + 0.9, eyeY - Math.sin(player.pitch) * dist * 0.72 + 1.0);
      const cz = player.pos.z + Math.cos(player.yaw) * Math.cos(player.pitch) * dist;
      camera.position.lerp(camGoalPos.set(cx, cy, cz), Math.min(1, dt * 14));
      camLookVec.set(player.pos.x - Math.sin(player.yaw) * 4, eyeY + Math.sin(player.pitch) * 3, player.pos.z - Math.cos(player.yaw) * 4);
      camera.lookAt(camLookVec);
    } else {
      camera.position.set(player.pos.x, player.pos.y + CONFIG.playerHeight, player.pos.z);
      camLookVec.set(
        player.pos.x - Math.sin(player.yaw) * Math.cos(player.pitch),
        player.pos.y + CONFIG.playerHeight + Math.sin(player.pitch),
        player.pos.z - Math.cos(player.yaw) * Math.cos(player.pitch)
      );
      camera.lookAt(camLookVec);
    }

    // Zone detection
    const zObj = ZONES.find(z => z.check(player.pos.x, player.pos.y, player.pos.z));
    if (zObj && zObj.id !== currentZoneId) {
      currentZoneId = zObj.id;
      document.getElementById('zoneName').textContent = zObj.name;
      document.getElementById('zoneSub').textContent = zObj.sub;
      AudioSys.setAmbience(zObj.id);
    }

    // Nearest Interactable
    let best = null, bestD = Infinity;
    for (const item of INTERACTABLES) {
      const d = item.pos.distanceTo(player.pos);
      if (d < item.radius && d < bestD) { best = item; bestD = d; }
    }
    nearestInteract = best;
    const pEl = document.getElementById('interactPrompt');
    if (best) { pEl.style.display = 'block'; pEl.textContent = best.prompt; }
    else pEl.style.display = 'none';
  } else if (state === 'legend' && activeLegend) {
    const lp = activeLegend.group.position;
    const facing = activeLegend.group.rotation.y;
    const ang = facing + legendOrbitYaw;
    const dist = 3.85;
    camGoalPos.set(lp.x + Math.sin(ang) * dist, lp.y + 1.45 + legendOrbitPitch * 1.9, lp.z + Math.cos(ang) * dist);
    camGoalLook.set(lp.x, lp.y + 1.25, lp.z);
    camera.position.lerp(camGoalPos, Math.min(1, dt * 8));
    camera.lookAt(camGoalLook);
  } else if (state === 'inspect' && inspectTarget) {
    const [tx, ty, tz] = inspectTarget.target;
    const [ox, oy, oz] = inspectTarget.camOffset;
    camGoalPos.set(tx + ox, ty + oy, tz + oz);
    camGoalLook.set(tx, ty, tz);
    camera.position.lerp(camGoalPos, Math.min(1, dt * 7));
    camera.lookAt(camGoalLook);
  } else if (state === 'minigame') {
    if (!MG.flying) {
      if (keys.KeyA || keys.ArrowLeft) MG.aimZ = Math.min(0.42, MG.aimZ + dt * 0.72);
      if (keys.KeyD || keys.ArrowRight) MG.aimZ = Math.max(-0.42, MG.aimZ - dt * 0.72);
      if (MG.charging) {
        MG.power += MG.powerDir * dt * 1.25;
        if (MG.power >= 1) { MG.power = 1; MG.powerDir = -1; }
        if (MG.power <= 0) { MG.power = 0; MG.powerDir = 1; }
        document.getElementById('mgPowerBar').style.width = `${Math.round(MG.power * 100)}%`;
      }
      updateAimGuide();
    } else {
      // 3D Ball physics: Gravity + Magnus Curl + Air Drag
      MG.vel.y -= 9.81 * dt;
      MG.vel.z += MG.spin * dt;
      MG.vel.multiplyScalar(1 - 0.16 * dt);
      gameBall.position.addScaledVector(MG.vel, dt);
      gameBall.rotation.z += dt * 14;
      gameBall.rotation.x += dt * MG.spin;
      if (gameBall.position.y < 0.24) {
        gameBall.position.y = 0.24;
        MG.vel.y = Math.abs(MG.vel.y) * 0.56;
        MG.vel.x *= 0.84; MG.vel.z *= 0.84;
      }
      // Target Ring & Goal Check
      if (!MG.scoredThisShot && gameBall.position.x <= CONFIG.westGoalX + 0.18 && gameBall.position.x >= CONFIG.westGoalX - 2.6) {
        if (Math.abs(gameBall.position.z) < CONFIG.goalWidth * 0.5 && gameBall.position.y < CONFIG.goalHeight) {
          MG.scoredThisShot = true;
          MG.goals++;
          let bonus = 50, msg = '⚽ GOAL! 멋진 프리킥 (+50)';
          for (const tr of TARGET_RINGS) {
            if (gameBall.position.distanceTo(tr.mesh.position) < tr.radius + 0.55) {
              bonus = tr.pts;
              tr.hit = true;
              tr.mesh.material.color.set('#22c55e');
              msg = `🎯 타깃 명중! SUPERB GOAL (+${bonus})`;
              break;
            }
          }
          MG.score += bonus;
          document.getElementById('mgScore').textContent = `${MG.score} PTS`;
          document.getElementById('mgShots').textContent = `${MG.goals} / ${MG.shots} GOAL`;
          document.getElementById('mgMsg').textContent = msg;
          updateScoreboard(MG.goals, 0, 'GOAL!! COYB!');
          spawnConfetti(gameBall.position);
          AudioSys.cheer(true);
        }
      }
      // Stop inside net
      if (gameBall.position.x < CONFIG.westGoalX - CONFIG.goalDepth + 0.25) {
        gameBall.position.x = CONFIG.westGoalX - CONFIG.goalDepth + 0.25;
        MG.vel.x = Math.abs(MG.vel.x) * 0.25;
      }
      MG.resetTimer -= dt;
      if (MG.resetTimer <= 0) {
        if (!MG.scoredThisShot) { document.getElementById('mgMsg').textContent = '아쉽습니다! 다시 조준해보세요.'; }
        resetFreeKickBall();
      }
    }
    camGoalPos.set(CONFIG.freeKickSpot.x + 6.4, 3.0, CONFIG.freeKickSpot.z + MG.aimZ * 2.5);
    camGoalLook.set(CONFIG.westGoalX, 1.5, Math.sin(MG.aimZ) * 4);
    camera.position.lerp(camGoalPos, Math.min(1, dt * 8));
    camera.lookAt(camGoalLook);
  } else if (state === 'drone') {
    if (aerialOrbit) {
      if (!dragging) aerialAngle += dt * 0.14;
      camera.position.set(Math.sin(aerialAngle) * 145, 58, Math.cos(aerialAngle) * 145);
      camera.lookAt(0, 14, 10);
    } else {
      droneT = (droneT + dt * 0.038) % 1;
      const p = droneCurve.getPointAt(droneT);
      const ahead = droneCurve.getPointAt((droneT + 0.04) % 1);
      camera.position.lerp(p, Math.min(1, dt * 5));
      // 시선 목표가 바뀔 때 화면이 툭 튀지 않도록 보간한다.
      droneLookGoal.copy(droneT > 0.65 && droneT < 0.9 ? ahead : DRONE_CENTER);
      droneLook.lerp(droneLookGoal, Math.min(1, dt * 2.5));
      camera.lookAt(droneLook);
    }
  }

  // 실내/실외 조명 분위기 (하늘빛 환경광은 실외에서만)
  const indoorNow = ['fanshop', 'museum', 'locker', 'tunnel', 'concourse'].includes(currentZoneId) && state !== 'title' && state !== 'drone' ? 1 : 0;
  worldState.indoor += (indoorNow - worldState.indoor) * Math.min(1, dt * 4);
  applyLightingMood();
  updateSky(elapsed, camera.position);
  updateLegendBillboards(camera, elapsed);
  monitorPerformance(dt, (lvl, fps) => {
    document.getElementById('qualityBtn').textContent = `G 그래픽: ${QUALITY_LABEL[lvl]}`;
    showToast(`프레임이 낮아 그래픽을 '${QUALITY_LABEL[lvl]}'(으)로 자동 조정했어요 (${fps.toFixed(0)}fps)`);
  });
  renderFrame(now);
  if (state !== 'title') drawMinimap();
}

setQuality('high');
setTimeMode('day', true);
// Initialize initial camera & start loop
camera.position.set(0, 14, 124);
camera.lookAt(0, 14, 0);
requestAnimationFrame(animate);
