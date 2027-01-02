import { RELAY_URL } from './js/relay.js?v=630';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BadmintonAudio } from './js/audio.js?v=700';
import { applyCharacterLook, updateBlink } from './js/character-look.js?v=480';
import { measureLegs, jointSpring, solveLegs, divePose, tiltDive, reactionPose, reactionLeap, strokePose, poseArms, meetShuttle, solveGrip, wristTakesTurn, gazeHead, DIVE_SEC, DIVE_LAND, DIVE_UP } from './js/body-motion.js?v=730';
import { createFirstMinute } from './js/first-minute.js?v=690';
import { createArenaCrowd } from './js/arena-crowd.js?v=480';
import { RACKETS, STORY_STAGES, CHAR_PRESETS, SKIN_PALETTES, HAIR_PALETTES, SHOP_ITEMS, RANK_TIERS, ACADEMY_LESSONS, FOOTWORK_TARGETS, ACHIEVEMENT_TITLES } from './data.js?v=720';
const hcInk43=SHOP_ITEMS.stencil?.find(item=>item.id==='pro_twin');
if(hcInk43){hcInk43.name='HC 플라이트 마크';hcInk43.sym='HC';}

// ============================================================
// 1. PHYSICAL-MODEL BADMINTON SHUTTLECOCK ACOUSTIC ENGINE
// ============================================================
const audio = new BadmintonAudio();

// ============================================================
// 2. COMFORTABLE, EYE-FRIENDLY CINEMATIC LIGHTING + SUBTLE BLOOM
// ============================================================
const COURT_HALF_Z = 6.7;
const COURT_HALF_X = 2.59;
const PLAYER_MAX_X = 3.25;
const PLAYER_MIN_Z = 0.62;
const PLAYER_MAX_Z = 6.95;
const NET_H = 1.55;
const GRAVITY = 10.6;

const glWrap = document.getElementById('glWrap');
const fxCanvas = document.getElementById('fxCanvas');
const fxCtx = fxCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const isMobileViewport = window.innerWidth < 768 || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
// Phones with 8 GB or more draw real shadows too; 'auto' still switches them off between rallies if frames get slow.
const canShadow = !isMobileViewport || navigator.deviceMemory >= 8;
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
const initDpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2);
renderer.setPixelRatio(initDpr);
renderer.shadowMap.enabled = !isMobileViewport;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
glWrap.appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  state.paused = true;
  try { showCallout('⚠️ WebGL 컨텍스트 손실 (모바일 메모리 부족)', 'bg-rose-950/95 border-rose-400 text-rose-200'); } catch (_) {}
}, false);
renderer.domElement.addEventListener('webglcontextrestored', () => {
  state.paused = false;
  handleResize();
}, false);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1120); // Clean dark BWF indoor arena backdrop!
scene.fog = null; // Crystal-clear zero-haze daylight!

const pmrem = new THREE.PMREMGenerator(renderer);
const _envRoom = new RoomEnvironment();
scene.environment = pmrem.fromScene(_envRoom, 0.04).texture;
_envRoom.dispose();
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
camera.position.set(0, 8.6, 15.6);
camera.lookAt(0, 0.65, 0.25);

// Desktop-only 4x MSAA + Bloom composer (skipped on mobile/foldables to save ~45MB VRAM & avoid GPU stalls!)
let composer = null, bloomPass = null;
if (!isMobileViewport) {
  const msaaRT = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(window.innerWidth * initDpr)),
    Math.max(1, Math.floor(window.innerHeight * initDpr)),
    { samples: 4, type: THREE.HalfFloatType }
  );
  composer = new EffectComposer(renderer, msaaRT);
  composer.setPixelRatio(initDpr);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.08, 0.32, 0.98);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}

// Bright Sunny Daylight + Warm Pastel Bounce Lighting (Badminton Clash 3D / Brawl Stars style!)
const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.92);
scene.add(hemiLight);

const mainLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
mainLight.position.set(9.5, 15.0, 5.5); // Crisp diagonal sunlight casting soft shadows across court!
mainLight.castShadow = canShadow;
const _shadowRes = isMobileViewport ? 1536 : 2048;
mainLight.shadow.mapSize.width = _shadowRes;
mainLight.shadow.mapSize.height = _shadowRes;
mainLight.shadow.camera.near = 2; mainLight.shadow.camera.far = 34;
mainLight.shadow.camera.left = -8; mainLight.shadow.camera.right = 8;
mainLight.shadow.camera.top = 9.5; mainLight.shadow.camera.bottom = -9.5;
mainLight.shadow.bias = -0.0004;
scene.add(mainLight);

const rimCyan = new THREE.DirectionalLight(0xdbeafe, 0.26);
rimCyan.position.set(-7, 5.2, -8);
scene.add(rimCyan);

const rimWarm = new THREE.DirectionalLight(0xfff7ed, 0.26);
rimWarm.position.set(7, 4.8, 8);
scene.add(rimWarm);

const impactLight = new THREE.PointLight(0xfef08a, 0, 7.0, 2);
scene.add(impactLight);

// Dedicated Soft Studio Lobby Showcase Lights (DirectionalLight = zero harsh plastic specular hotspots!)
const lobbyHeroKey = new THREE.DirectionalLight(0xfff8eb, 0);
lobbyHeroKey.position.set(2.4, 5.8, 7.5);
scene.add(lobbyHeroKey);
const lobbyRimCyan = new THREE.DirectionalLight(0x7dd3fc, 0);
lobbyRimCyan.position.set(-5.0, 4.2, -3.5);
scene.add(lobbyRimCyan);
const lobbyRimGold = new THREE.DirectionalLight(0xfde68a, 0);
lobbyRimGold.position.set(5.0, 3.8, -3.5);
scene.add(lobbyRimGold);

// ============================================================
// 3. PBR BROADCAST STADIUM (MUTED GLARE, RICH EMERALD COURT)
// ============================================================
function makeCourtTextures() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048;
  const g = c.getContext('2d');

  // Authentic Yonex AC364 BWF Official Badminton Court Mat Green (Hue ~146°, zero teal/blue cast!)
  // 1) Outer mat apron (slightly deeper Yonex green border outside the white lines)
  const apronGrad = g.createLinearGradient(0, 0, 0, c.height);
  apronGrad.addColorStop(0, '#166338');
  apronGrad.addColorStop(0.5, '#196f3f');
  apronGrad.addColorStop(1, '#166338');
  g.fillStyle = apronGrad; g.fillRect(0, 0, c.width, c.height);

  const mx = (0.65 / 7.4) * c.width, my = (0.80 / 15.0) * c.height;
  const cw = c.width - mx * 2, ch = c.height - my * 2;
  const singlesInset = (0.46 / 6.10) * cw;
  const netY = c.height / 2;
  const shortOff = (1.98 / 6.7) * (ch / 2);
  const backOff = (0.76 / 6.7) * (ch / 2);

  // 2) Main playing court surface (authentic Yonex tournament green — symmetric top-to-bottom!)
  const courtGrad = g.createLinearGradient(0, my, 0, my + ch);
  courtGrad.addColorStop(0, '#1d7a46');
  courtGrad.addColorStop(0.5, '#228b4e');
  courtGrad.addColorStop(1, '#1d7a46');
  g.fillStyle = courtGrad;
  g.fillRect(mx, my, cw, ch);

  // Subtle singles court focus highlight
  g.fillStyle = 'rgba(255,255,255,0.025)';
  g.fillRect(mx + singlesInset, my, cw - singlesInset * 2, ch);

  // 3) Authentic Yonex AC364 5-piece PVC roll longitudinal seams (ultra-subtle realism!)
  for (let s = 1; s < 5; s++) {
    const sx = Math.round((c.width / 5) * s);
    g.fillStyle = 'rgba(0, 0, 0, 0.085)';
    g.fillRect(sx - 1, 0, 2, c.height);
    g.fillStyle = 'rgba(255, 255, 255, 0.032)';
    g.fillRect(sx + 1, 0, 1, c.height);
  }

  // 4) Fine non-slip PVC sand-grain micro-texture on the mat
  for (let i = 0; i < 6500; i++) {
    const gx = Math.random() * c.width;
    const gy = Math.random() * c.height;
    g.fillStyle = (i & 1) ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.028)';
    g.fillRect(gx, gy, 3, 3);
  }

  // Arena lamps: brighter in the middle, falling off toward the edges, so near and far read differently.
  for (const end of [0.27, 0.73]) {
    const pool = g.createRadialGradient(c.width / 2, c.height * end, 60, c.width / 2, c.height * end, 620);
    pool.addColorStop(0, 'rgba(235,255,225,0.17)'); pool.addColorStop(1, 'rgba(235,255,225,0)');
    g.fillStyle = pool; g.fillRect(0, 0, c.width, c.height);
  }
  const edge = g.createRadialGradient(c.width / 2, c.height / 2, 520, c.width / 2, c.height / 2, 1180);
  edge.addColorStop(0, 'rgba(0,20,12,0)'); edge.addColorStop(1, 'rgba(0,20,12,0.42)');
  g.fillStyle = edge; g.fillRect(0, 0, c.width, c.height);

  // 5) Crisp BWF 40mm pure white court lines
  g.strokeStyle = '#ffffff';
  g.lineWidth = 13;
  g.strokeRect(mx, my, cw, ch);
  g.beginPath();
  g.moveTo(mx + singlesInset, my); g.lineTo(mx + singlesInset, my + ch);
  g.moveTo(mx + cw - singlesInset, my); g.lineTo(mx + cw - singlesInset, my + ch);
  g.moveTo(mx, netY - shortOff); g.lineTo(mx + cw, netY - shortOff);
  g.moveTo(mx, netY + shortOff); g.lineTo(mx + cw, netY + shortOff);
  g.moveTo(mx, my + backOff); g.lineTo(mx + cw, my + backOff);
  g.moveTo(mx, my + ch - backOff); g.lineTo(mx + cw, my + ch - backOff);
  g.moveTo(c.width / 2, my); g.lineTo(c.width / 2, netY - shortOff);
  g.moveTo(c.width / 2, netY + shortOff); g.lineTo(c.width / 2, my + ch);
  g.stroke();

  // Matte anti-glare PVC pebbled roughness & micro-bump map
  const rc = document.createElement('canvas'); rc.width = 512; rc.height = 512;
  const rg = rc.getContext('2d'); rg.fillStyle = '#bcbcbc'; rg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const v = 155 + Math.floor(Math.random() * 55);
    rg.fillStyle = `rgb(${v},${v},${v})`; rg.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  const mapTex = new THREE.CanvasTexture(c); mapTex.anisotropy = maxAniso; mapTex.colorSpace = THREE.SRGBColorSpace;
  const roughTex = new THREE.CanvasTexture(rc); roughTex.wrapS = roughTex.wrapT = THREE.RepeatWrapping; roughTex.repeat.set(8, 16);
  return { mapTex, roughTex };
}

// ★ 코트 LED 전광판 기본 문구 (광고 · 스폰서 · 대회명 커스텀 가능!)
const ARENA_BOARD_DEFAULT_TEXT = 'HIGH CLEAR   •   KOREA OPEN 2026   •   PRO SINGLES';
let aBoardCanvas = null;
let aBoardTexRef = null;

function drawABoardCanvas(text, accentHex = '#f59e0b') {
  if (!aBoardCanvas) {
    aBoardCanvas = document.createElement('canvas');
    aBoardCanvas.width = 2048;
    aBoardCanvas.height = 160;
  }
  const c = aBoardCanvas;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, c.width, 0);
  gr.addColorStop(0, '#090f20');
  gr.addColorStop(0.5, '#172554');
  gr.addColorStop(1, '#090f20');
  g.fillStyle = gr;
  g.fillRect(0, 0, c.width, c.height);
  // Top & bottom glowing LED trim bars
  g.fillStyle = accentHex;
  g.fillRect(0, 0, c.width, 10);
  g.fillRect(0, c.height - 10, c.width, 10);
  // Subtle stadium LED pixel scanlines
  g.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 16; y < c.height - 14; y += 8) g.fillRect(0, y, c.width, 2);
  const label = (text && String(text).trim()) ? String(text).trim() : ARENA_BOARD_DEFAULT_TEXT;
  g.fillStyle = '#f8fafc';
  g.font = '900 50px "Noto Sans KR", Inter, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, c.width / 2, c.height / 2 + 2, c.width - 120);
  if (aBoardTexRef) aBoardTexRef.needsUpdate = true;
}

function makeABoardTexture() {
  drawABoardCanvas(ARENA_BOARD_DEFAULT_TEXT, '#f59e0b');
  const tex = new THREE.CanvasTexture(aBoardCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  aBoardTexRef = tex;
  return tex;
}

function updateArenaBoardBanner(customText, accentHex) {
  const savedAd = (typeof userProfile !== 'undefined' && userProfile.boardBannerText) ? userProfile.boardBannerText.trim() : '';
  let finalText = customText || savedAd || ARENA_BOARD_DEFAULT_TEXT;
  if (customText && savedAd) finalText = `${customText}   •   ${savedAd}`;
  drawABoardCanvas(finalText, accentHex || '#f59e0b');
}
window.setArenaBoardText = (txt, accent) => { drawABoardCanvas(txt, accent || '#f59e0b'); };

function makeNetTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d'); g.clearRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(8, 12, 24, 0.30)'; g.fillRect(0, 0, 256, 256); // from the far camera the cords blur into a veil: give it body
  g.strokeStyle = 'rgba(8, 10, 18, 1)'; g.lineWidth = 5;
  for (let i = 0; i <= 256; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 1.3); return tex;
}

const outerFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(54, 64),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.76, metalness: 0.04, envMapIntensity: 0.22 })
);
outerFloor.rotation.x = -Math.PI / 2; outerFloor.position.y = -0.01; outerFloor.receiveShadow = true;
scene.add(outerFloor);

const courtTex = makeCourtTextures();
const courtMat = new THREE.Mesh(
  new THREE.PlaneGeometry(7.4, 15.0),
  new THREE.MeshStandardMaterial({
    map: courtTex.mapTex, roughnessMap: courtTex.roughTex, bumpMap: courtTex.roughTex,
    bumpScale: 0.006, roughness: 0.78, metalness: 0.01, envMapIntensity: 0.06,
  })
);
courtMat.rotation.x = -Math.PI / 2; courtMat.receiveShadow = true;
scene.add(courtMat);

function applyCourtTheme(themeId = 'green') {
  if (themeId === 'blue') {
    courtMat.material.color.setHex(0x8fd6ff);
    outerFloor.material.color.setHex(0x0f1c36);
    scene.background.setHex(0x071326);
  } else if (themeId === 'gold') {
    courtMat.material.color.setHex(0xfde68a);
    outerFloor.material.color.setHex(0x23111c);
    scene.background.setHex(0x130810);
  } else {
    courtMat.material.color.setHex(0xffffff);
    outerFloor.material.color.setHex(0x1e293b);
    scene.background.setHex(0x0b1120);
  }
}



const aBoardTex = makeABoardTexture();
const aBoardMat = new THREE.MeshStandardMaterial({
  map: aBoardTex, emissiveMap: aBoardTex, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.55, envMapIntensity: 0.2,
});
// Spacious International-Scale BWF A-Boards (generous run-off zone around court!)
const farBoard = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.96, 0.14), aBoardMat);
farBoard.position.set(0, 0.44, -11.0); farBoard.rotation.x = -0.48; scene.add(farBoard);
const nearBoard = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.96, 0.14), aBoardMat);
nearBoard.position.set(0, 0.44, 11.0); nearBoard.rotation.x = 0.48; scene.add(nearBoard);
[-7.4, 7.4].forEach((xSide) => {
  const sb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 22.0), aBoardMat);
  sb.position.set(xSide, 0.44, 0);
  sb.rotation.z = xSide < 0 ? 0.50 : -0.50;
  scene.add(sb);
});

// Grand 4-Sided Pastel Amphitheater Stands!
const standMatA = new THREE.MeshStandardMaterial({ color: 0x26354d, roughness: 0.80, envMapIntensity: 0.22 });
const standMatB = new THREE.MeshStandardMaterial({ color: 0x1d293e, roughness: 0.84, envMapIntensity: 0.22 });
for (let tier = 0; tier < 4; tier++) {
  const mat = tier % 2 === 0 ? standMatA : standMatB;
  const standY = 0.55 + tier * 0.65, standZ = -13.6 - tier * 1.25;
  const standFar = new THREE.Mesh(new THREE.BoxGeometry(32, 0.60, 1.3), mat);
  standFar.position.set(0, standY, standZ); standFar.receiveShadow = true; scene.add(standFar);
  const standNear = standFar.clone(); standNear.position.z = -standZ; scene.add(standNear);
  // Left & Right Side Stands wrapping the wider arena!
  const standX = 8.9 + tier * 1.25;
  const standR = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.60, 26), mat);
  standR.position.set(standX, standY, 0); standR.receiveShadow = true; scene.add(standR);
  const standL = standR.clone(); standL.position.x = -standX; scene.add(standL);
}

// Clean, Non-Distracting BWF Indoor Arena Acoustic Wall (Zero cartoon trees/buildings -> pure shuttlecock focus!)
function makeSunnyBackdropTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const wall = g.createLinearGradient(0, 0, 0, 512);
  wall.addColorStop(0, '#0b1120');
  wall.addColorStop(0.6, '#131d33');
  wall.addColorStop(1, '#1a2640');
  g.fillStyle = wall; g.fillRect(0, 0, 1024, 512);
  // Subtle matte architectural acoustic panel lines
  g.strokeStyle = 'rgba(148, 163, 184, 0.08)'; g.lineWidth = 2;
  for (let x = 64; x < 1024; x += 64) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
  }
  // Subtle horizontal stadium concourse accent strip
  g.fillStyle = 'rgba(245, 158, 11, 0.14)';
  g.fillRect(0, 396, 1024, 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

const sunnyTex = makeSunnyBackdropTexture();
const backdropMat = new THREE.MeshBasicMaterial({ map: sunnyTex, fog: false });
const backdropFar = new THREE.Mesh(new THREE.PlaneGeometry(34, 14.0), backdropMat);
backdropFar.position.set(0, 9.0, -19.6);
scene.add(backdropFar);
// Symmetrical +Z backdrop so P2P Friend (2P) sees the exact same sunlit stadium behind 1P!
const backdropNear = new THREE.Mesh(new THREE.PlaneGeometry(34, 14.0), backdropMat);
backdropNear.position.set(0, 9.0, 19.6);
backdropNear.rotation.y = Math.PI;
scene.add(backdropNear);

// Symmetrical Grand Pastel Stadium Arch Pillars on BOTH ends (-Z and +Z)
const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
[-17.8, 17.8].forEach((az) => {
  [-12.6, 12.6].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(3.2, 14.0, 2.0), pillarMat);
    pil.position.set(px, 7.0, az); scene.add(pil);
  });
  const arch = new THREE.Mesh(new THREE.BoxGeometry(29, 1.8, 2.0), pillarMat);
  arch.position.set(0, 13.6, az); scene.add(arch);
});

// Clean unobstructed daylight (no volumetric light cones/beams)

// Net Assembly
const netGroup = new THREE.Group();
const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.32 });
[-3.12, 3.12].forEach((xPos) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, NET_H, 14), postMat);
  post.position.set(xPos, NET_H / 2, 0); post.castShadow = true; netGroup.add(post);
});
const netMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(6.24, 0.76, 12, 4),
  new THREE.MeshStandardMaterial({ map: makeNetTexture(), transparent: true, opacity: 0.84, side: THREE.DoubleSide, roughness: 0.78 })
);
netMesh.position.set(0, NET_H - 0.38, 0); netGroup.add(netMesh);
const netTapeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.35 });
const netTape = new THREE.Mesh(new THREE.BoxGeometry(6.26, 0.075, 0.042), netTapeMat);
netTape.position.set(0, NET_H - 0.02, 0); netGroup.add(netTape); // casts no shadow: a slanted tape shadow reads as a second net line
const netHem = new THREE.Mesh(new THREE.BoxGeometry(6.24, 0.022, 0.02), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6 }));
netHem.position.set(0, NET_H - 0.76, 0); netGroup.add(netHem);
// Where the net stands on the floor.
for (const [width, opacity] of [[0.07, 0.42], [0.42, 0.16]]) {
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(6.24, width), new THREE.MeshBasicMaterial({ color: 0x03140c, transparent: true, opacity, depthWrite: false }));
  foot.rotation.x = -Math.PI / 2; foot.position.y = 0.012; netGroup.add(foot);
}
// Lights up on the tape where the shuttle is about to cross: yellow when it is above the net, blue when it has dropped below.
const netMark = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.085, 0.052), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, depthWrite: false }));
netMark.position.y = NET_H - 0.02; netMark.visible = false; netGroup.add(netMark);
scene.add(netGroup);

// Cute 3D Court Props: Shuttlecock Basket & Player Benches beside net posts!
const benchMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
const tubeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 });
[4.35].forEach((bx) => {
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 1.85), benchMat);
  bench.position.set(bx, 0.21, 0); bench.receiveShadow = true; scene.add(bench);
  // BWF Tournament Court-Side Player Towel Boxes & Water Bottles!
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const towelMat1 = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.92 });
  const towelMat2 = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.92 });
  [-1.55, 1.55].forEach((tz, ti) => {
    const tBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), boxMat);
    tBox.position.set(bx, 0.16, tz); scene.add(tBox);
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.30), ti === 0 ? towelMat2 : towelMat1);
    towel.position.set(bx, 0.34, tz); scene.add(towel);
  });
  // Umpire High-Chair Digital Scoring Tablet (facing umpire on -X side)
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.30), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.25, roughness: 0.3 }));
  tablet.position.set(-4.78, 2.08, 0); tablet.rotation.z = -0.35; scene.add(tablet);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.48, 14), tubeMat);
  basket.position.set(bx - 0.15, 0.24, 1.25); scene.add(basket);
});
// ============================================================
// 3B. SEATED 3D UMPIRE (HIGH CHAIR) & LINE JUDGES (BWF SIGNALS!)
//     - Line Judges: IN = right arm points down at line; OUT = both arms horizontal!
//     - Umpire: High chair beside net post, tracks shuttle, signals score & TV review!
// ============================================================
// 3-Step Cel/Toon Ramp Texture (shared by athletes & officials for unified pro stylized visuals!)
const toonRamp = (() => {
  const data = new Uint8Array([155, 155, 155, 255, 220, 220, 220, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();

function makeOfficialFaceTexture(hasGlasses = false) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f2c5a2'; g.fillRect(0, 0, 256, 256);
  // Warm cheeks
  g.fillStyle = 'rgba(225, 115, 120, 0.14)';
  g.beginPath(); g.ellipse(84, 146, 20, 12, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(172, 146, 20, 12, 0, 0, Math.PI * 2); g.fill();
  // Crisp stylized eyes & brows
  [96, 160].forEach((ex) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(ex, 124, 12, 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0f172a'; g.beginPath(); g.arc(ex, 124, 5.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex - 2, 121, 2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1e293b'; g.lineWidth = 4.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ex - 13, 108); g.quadraticCurveTo(ex, 103, ex + 13, 108); g.stroke();
    if (hasGlasses) {
      g.strokeStyle = '#0f172a'; g.lineWidth = 3.5;
      g.strokeRect(ex - 16, 114, 32, 20);
    }
  });
  if (hasGlasses) {
    g.strokeStyle = '#0f172a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(112, 124); g.lineTo(144, 124); g.stroke();
  }
  // Subtle nose & focused mouth
  g.strokeStyle = 'rgba(138, 82, 54, 0.45)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(128, 128); g.lineTo(126, 148); g.lineTo(132, 150); g.stroke();
  g.strokeStyle = '#7c2d12'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(114, 170); g.quadraticCurveTo(128, 174, 142, 170); g.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

let _officialIdx = 0;
function createSeatedOfficial(isUmpire, x, z, lookAtX, lookAtZ) {
  const idx = _officialIdx++;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.lookAt(lookAtX, 0, lookAtZ);

  const hairColors = [0x1e293b, 0x3f2314, 0x111827, 0x475569, 0x291a10, 0x1e293b, 0x3b2416];
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.32 });
  const seatMat  = new THREE.MeshToonMaterial({ color: isUmpire ? 0x0f172a : 0x1e293b, gradientMap: toonRamp });
  const suitMat  = new THREE.MeshToonMaterial({ color: isUmpire ? 0x0f172a : 0x1d4ed8, gradientMap: toonRamp });
  const pantsMat = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonRamp });
  const shirtMat = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonRamp });
  const tieMat   = new THREE.MeshToonMaterial({ color: isUmpire ? 0xdc2626 : 0xfacc15, gradientMap: toonRamp });
  const skinMat  = new THREE.MeshToonMaterial({ color: 0xf2c5a2, gradientMap: toonRamp });
  const hairMat  = new THREE.MeshToonMaterial({ color: hairColors[idx % hairColors.length], gradientMap: toonRamp });
  const shoeMat  = new THREE.MeshToonMaterial({ color: 0x0f172a, gradientMap: toonRamp });

  const seatY = isUmpire ? 1.72 : 0.48;

  // Modern BWF High-Chair / Folding Court Chair
  if (isUmpire) {
    [-0.27, 0.27].forEach((lx) => {
      [-0.25, 0.25].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, seatY, 10), frameMat);
        leg.position.set(lx, seatY / 2, lz); group.add(leg);
      });
      // Sleek armrests
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.44), seatMat);
      armR.position.set(lx, seatY + 0.24, 0.02); group.add(armR);
    });
    for (let r = 0.36; r < seatY; r += 0.36) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.54, 8), frameMat);
      rung.rotation.z = Math.PI / 2; rung.position.set(0, r, 0.25); group.add(rung);
    }
    // Footrest bar
    const footBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.14), frameMat);
    footBar.position.set(0, seatY - 0.44, 0.34); group.add(footBar);
  } else {
    [-0.21, 0.21].forEach((lx) => {
      [-0.19, 0.19].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, seatY, 8), frameMat);
        leg.position.set(lx, seatY / 2, lz); group.add(leg);
      });
    });
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.07, 0.46), seatMat);
  seat.position.y = seatY; group.add(seat);
  const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.055), seatMat);
  backRest.position.set(0, seatY + 0.25, -0.21); backRest.rotation.x = -0.08; group.add(backRest);

  const body = new THREE.Group();
  body.position.set(0, seatY + 0.05, 0.02);
  group.add(body);

  // Seated anatomical legs + dress/court shoes!
  [-0.105, 0.105].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.26, 8, 14), pantsMat);
    thigh.rotation.x = Math.PI / 2; thigh.position.set(lx, 0.06, 0.18); body.add(thigh);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), pantsMat);
    knee.position.set(lx, 0.05, 0.33); body.add(knee);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.30, 8, 14), pantsMat);
    shin.position.set(lx, -0.14, 0.34); body.add(shin);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.11, 6, 12), shoeMat);
    shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.05, 1.0, 0.72);
    shoe.position.set(lx, -0.34, 0.39); body.add(shoe);
  });

  // Sculpted Lathe Torso (BWF Umpire Blazer + Tie / Line Judge Polo + Lanyard!)
  const torsoPts = [
    new THREE.Vector2(0.145, 0.0), new THREE.Vector2(0.150, 0.14),
    new THREE.Vector2(0.188, 0.32), new THREE.Vector2(0.175, 0.43), new THREE.Vector2(0.070, 0.48)
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 20), suitMat);
  torso.scale.set(1.04, 1.0, 0.76); torso.position.set(0, 0.04, -0.02); body.add(torso);

  // Crisp White Shirt Collar + Umpire Crimson Tie / Line Judge Tournament ID Badge!
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.018, 8, 18), shirtMat);
  collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.50, -0.01); body.add(collar);
  if (isUmpire) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.24, 0.016), tieMat);
    tie.position.set(0, 0.36, 0.125); body.add(tie);
  } else {
    // Official Tournament Accreditation Lanyard & Badge
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.012), shirtMat);
    badge.position.set(0.02, 0.29, 0.142); body.add(badge);
    const badgeTop = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.024, 0.014), tieMat);
    badgeTop.position.set(0.02, 0.328, 0.143); body.add(badgeTop);
  }

  // Neck & Expressive Stylized Official Head (matching our stylized athletes!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.09, 14), skinMat);
  neck.position.set(0, 0.54, -0.02); body.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.68, -0.015);
  body.add(head);
  const faceMat = new THREE.MeshToonMaterial({ map: makeOfficialFaceTexture(isUmpire || idx % 3 === 1), gradientMap: toonRamp });
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.148, 22, 18), faceMat);
  headMesh.scale.set(0.95, 1.05, 0.96); headMesh.rotation.y = -Math.PI / 2; head.add(headMesh);
  [-0.142, 0.142].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skinMat);
    ear.scale.set(0.55, 1.1, 0.85); ear.position.set(ex, -0.01, -0.01); head.add(ear);
  });
  // Sculpted hair cap + tidy back hair + parted bangs
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.60), hairMat);
  hair.scale.set(0.98, 1.04, 1.02); hair.position.set(0, 0.020, -0.016); hair.rotation.x = -0.22; head.add(hair);
  const backH = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), hairMat);
  backH.scale.set(1.0, 0.95, 0.72); backH.position.set(0, -0.015, -0.072); head.add(backH);

  // Articulated Sleeved Arms with Cuffs & Hands for crisp BWF IN/OUT hand signals!
  function makeJudgeArm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.21, 0.45, -0.02);
    body.add(sh);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 8, 12), suitMat);
    sleeve.position.y = -0.06; sh.add(sleeve);
    const armMat = isUmpire ? suitMat : skinMat; // Umpire wears long blazer; Line Judges wear short-sleeve polo!
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.26, 8, 12), armMat);
    arm.position.y = -0.24; sh.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skinMat);
    hand.position.y = -0.41; sh.add(hand);
    return sh;
  }
  const rArm = makeJudgeArm(-1);
  const lArm = makeJudgeArm(1);

  scene.add(group);
  return { group, head, rArm, lArm, isUmpire, signal: 'idle', signalTimer: 0 };
}

// ============================================================
// VIP STAND SEATED SPECTATOR CHARACTERS (Tournament Broadcast Mode!)
// ============================================================
const arenaCrowd = createArenaCrowd(isMobileViewport);
scene.add(arenaCrowd.group);
const spectatorMeshes = [];
let _specCheerTimer = 0;

function clearSpectatorMeshes() {
  while (spectatorMeshes.length) {
    const sp = spectatorMeshes.pop();
    if (sp && sp.group) {
      scene.remove(sp.group);
      sp.group.traverse((obj) => {
        if (obj.geometry) { try { obj.geometry.dispose(); } catch (_) {} }
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => { try { m.dispose(); } catch (_) {} });
          else { try { obj.material.dispose(); } catch (_) {} }
        }
      });
    }
    if (sp && sp.nameTex) { try { sp.nameTex.dispose(); } catch (_) {} }
  }
}

function makeSpectatorTagSprite(nameText) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(15, 23, 42, 0.88)';
  g.beginPath();
  g.roundRect(8, 8, 240, 48, 18);
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = '#e879f9';
  g.stroke();
  g.font = '900 24px "Noto Sans KR", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fef08a';
  g.fillText(`📺 ${String(nameText || '관전자').slice(0, 8)}`, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.45, 0.36, 1);
  return { sprite, tex };
}

function createSeatedSpectator(info, slotIdx) {
  // VIP Front-Row seats on the Far Amphitheater Stand (clearly visible behind the court!)
  const slotXs = [0, -1.75, 1.75, -3.50, 3.50];
  const wx = slotXs[slotIdx % slotXs.length];
  const wz = -13.15;
  const seatBaseY = 0.85;

  const group = new THREE.Group();
  group.position.set(wx, seatBaseY, wz);
  // Face +Z toward the center of the court!
  group.rotation.y = 0;

  const outfitItem = (SHOP_ITEMS.outfits || []).find((o) => o.id === info.out);
  const shirtHex = (outfitItem && outfitItem.top) ? outfitItem.top : ['#e879f9', '#38bdf8', '#facc15', '#34d399'][slotIdx % 4];
  const pantsHex = (outfitItem && outfitItem.bot) ? outfitItem.bot : '#1e293b';
  const hairItem = (SHOP_ITEMS.hairs || []).find((h) => h.id === info.hr);
  const hairHex = (hairItem && hairItem.color) ? hairItem.color : (info.fem ? '#3b2417' : '#1e293b');

  const shirtMat = new THREE.MeshToonMaterial({ color: shirtHex, gradientMap: toonRamp });
  const pantsMat = new THREE.MeshToonMaterial({ color: pantsHex, gradientMap: toonRamp });
  const skinMat = new THREE.MeshToonMaterial({ color: 0xffd5b8, gradientMap: toonRamp });
  const hairMat = new THREE.MeshToonMaterial({ color: hairHex, gradientMap: toonRamp });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.45 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  // VIP Stadium Bucket Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.48), chairMat);
  group.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.07), chairMat);
  back.position.set(0, 0.25, -0.22);
  group.add(back);

  const body = new THREE.Group();
  body.position.set(0, 0.06, 0.02);
  group.add(body);

  // Seated legs
  [-0.105, 0.105].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.24, 6, 10), pantsMat);
    thigh.rotation.x = Math.PI / 2; thigh.position.set(lx, 0.06, 0.17); body.add(thigh);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.28, 6, 10), skinMat);
    shin.position.set(lx, -0.14, 0.33); body.add(shin);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.10, 6, 10), shoeMat);
    shoe.rotation.x = Math.PI / 2; shoe.position.set(lx, -0.32, 0.38); body.add(shoe);
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.26, 8, 14), shirtMat);
  torso.scale.set(1.04, 1.0, 0.78); torso.position.set(0, 0.28, -0.02); body.add(torso);

  // Head + Hair
  const head = new THREE.Group();
  head.position.set(0, 0.66, -0.01);
  body.add(head);
  const faceMat = new THREE.MeshToonMaterial({ map: makeOfficialFaceTexture(false), gradientMap: toonRamp });
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), faceMat);
  headMesh.rotation.y = -Math.PI / 2;
  head.add(headMesh);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairCap.position.set(0, 0.02, -0.015); hairCap.rotation.x = -0.22; head.add(hairCap);
  if (info.fem) {
    const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 6, 10), hairMat);
    pony.position.set(0, -0.04, -0.17); pony.rotation.x = 0.45; head.add(pony);
  }

  // Cheering Arms (left & right)
  const makeSpecArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.21, 0.44, -0.02);
    body.add(sh);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.26, 6, 10), skinMat);
    arm.position.y = -0.18; sh.add(arm);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.10, 6, 10), shirtMat);
    sleeve.position.y = -0.05; sh.add(sleeve);
    return sh;
  };
  const lArm = makeSpecArm(1);
  const rArm = makeSpecArm(-1);

  // Floating Name Tag above head
  const { sprite: tagSprite, tex: nameTex } = makeSpectatorTagSprite(info.n || '관전자');
  tagSprite.position.set(0, 1.15, 0);
  body.add(tagSprite);

  scene.add(group);
  return { group, body, head, lArm, rArm, nameTex, phase: slotIdx * 1.15 };
}

let _lastSpecCrowdSig = '';
function syncSpectatorCrowd(list) {
  const nextList = Array.isArray(list) ? list.slice(0, 4) : [];
  state.spectators = nextList;
  const sig = nextList.map((s) => `${s.n}|${s.out}|${s.hr}|${s.fem ? 1 : 0}`).join(';');
  if (sig !== _lastSpecCrowdSig) {
    _lastSpecCrowdSig = sig;
    clearSpectatorMeshes();
    nextList.forEach((spInfo, i) => {
      spectatorMeshes.push(createSeatedSpectator(spInfo, i));
    });
  }
  const cntEl = document.getElementById('specCountPill');
  if (cntEl) cntEl.textContent = `👁️ ${Math.max(1, state.spectators.length)}명`;
  if (state.phase === 'readyWait') updateP2PReadyUI();
}

function triggerSpectatorCheer() {
  _specCheerTimer = 1.85;
}

function updateSpectatorCrowd(dt) {
  if (_specCheerTimer > 0) _specCheerTimer = Math.max(0, _specCheerTimer - dt);
  arenaCrowd.update(dt, _specCheerTimer > 0);
  const nowSec = performance.now() * 0.001;
  const lookYaw = Math.max(-0.55, Math.min(0.55, (shuttle.x || 0) * 0.16));
  for (let i = 0; i < spectatorMeshes.length; i++) {
    const sp = spectatorMeshes[i];
    sp.head.rotation.y = damp(sp.head.rotation.y, lookYaw, 8, dt);
    if (_specCheerTimer > 0) {
      const wave = Math.sin(nowSec * 14 + sp.phase);
      sp.body.position.y = 0.06 + Math.abs(wave) * 0.12;
      sp.lArm.rotation.z = -2.65 + wave * 0.35;
      sp.rArm.rotation.z = 2.65 - wave * 0.35;
      sp.lArm.rotation.x = -0.35;
      sp.rArm.rotation.x = -0.35;
    } else {
      const idle = Math.sin(nowSec * 2.4 + sp.phase);
      sp.body.position.y = damp(sp.body.position.y, 0.06 + idle * 0.012, 10, dt);
      sp.lArm.rotation.z = damp(sp.lArm.rotation.z, -0.18, 10, dt);
      sp.rArm.rotation.z = damp(sp.rArm.rotation.z, 0.18, 10, dt);
      sp.lArm.rotation.x = damp(sp.lArm.rotation.x, -0.42, 10, dt);
      sp.rArm.rotation.x = damp(sp.rArm.rotation.x, -0.42, 10, dt);
    }
  }
}

const umpire = createSeatedOfficial(true, -4.75, 0, 0, 0);
const lineJudges = [
  // Back-line judges positioned cleanly BEHIND the far LED scoreboard (z = -11.0) so the banner is unobstructed!
  createSeatedOfficial(false, -2.55, -12.35, -2.55, -6.7),
  createSeatedOfficial(false,  2.55, -12.35,  2.55, -6.7),
  createSeatedOfficial(false, -5.55, -4.8, -2.59, -4.8),
  createSeatedOfficial(false,  5.55, -4.8,  2.59, -4.8),
  createSeatedOfficial(false, -5.55,  4.8, -2.59,  4.8),
  createSeatedOfficial(false,  5.55,  4.8,  2.59,  4.8),
];

function triggerOfficialSignals(isOut, winnerId) {
  const sig = isOut ? 'out' : 'in';
  lineJudges.forEach((lj) => { lj.signal = sig; lj.signalTimer = 2.4; });
  umpire.signal = winnerId === 1 ? 'pointP1' : 'pointP2';
  umpire.signalTimer = 2.4;
}

function updateOfficialsAnimation(dt) {
  const all = [umpire, ...lineJudges];
  all.forEach((of) => {
    if (of.signalTimer > 0) {
      of.signalTimer = Math.max(0, of.signalTimer - dt);
      if (of.signalTimer <= 0) of.signal = 'idle';
    }
    let rX = -0.55, rZ = 0.08, lX = -0.55, lZ = -0.08;
    if (of.signal === 'out') {
      rX = 0; rZ = -1.52; lX = 0; lZ = 1.52;
    } else if (of.signal === 'in') {
      rX = -0.95; rZ = -0.15; lX = -0.45; lZ = -0.10;
    } else if (of.signal === 'pointP1') {
      rX = -1.65; rZ = -0.35;
    } else if (of.signal === 'pointP2') {
      lX = -1.65; lZ = 0.35;
    } else if (of.signal === 'review') {
      rX = -1.35; rZ = 0.25; lX = -1.35; lZ = -0.25;
    }
    of.rArm.rotation.x = damp(of.rArm.rotation.x, rX, 11, dt);
    of.rArm.rotation.z = damp(of.rArm.rotation.z, rZ, 11, dt);
    of.lArm.rotation.x = damp(of.lArm.rotation.x, lX, 11, dt);
    of.lArm.rotation.z = damp(of.lArm.rotation.z, lZ, 11, dt);
    if (of.isUmpire) {
      const targetYaw = Math.max(-0.85, Math.min(0.85, -shuttle.z * 0.11));
      of.head.rotation.y = damp(of.head.rotation.y, targetYaw, 6, dt);
    }
  });
}


const shuttleShadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.24, 24),
  new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.48 })
);
shuttleShadow.rotation.x = -Math.PI / 2; shuttleShadow.position.y = 0.015; scene.add(shuttleShadow);


const landingRing = new THREE.Mesh(
  new THREE.RingGeometry(0.26, 0.36, 32),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
);
landingRing.rotation.x = -Math.PI / 2; landingRing.position.y = 0.02; landingRing.visible = false;
scene.add(landingRing);

// 3D Championship Showcase Stage Podium + Grand BWF Finals Arena Overhead Rig (visible ONLY in Lobby/Showroom!)
function makeRadialGlowTexture(innerRgba, midRgba, outerRgba = 'rgba(0,0,0,0)') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 6, 128, 128, 126);
  gr.addColorStop(0, innerRgba);
  gr.addColorStop(0.45, midRgba);
  gr.addColorStop(1, outerRgba);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeBeamConeTexture(topRgba, botRgba) {
  // Soft radially-feathered light beam (no harsh straight triangle edges!)
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, topRgba);
  gr.addColorStop(0.45, botRgba);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
  // Multiply by soft horizontal edge fade so the beam silhouette dissolves organically!
  g.globalCompositeOperation = 'destination-in';
  const hGr = g.createLinearGradient(0, 0, 128, 0);
  hGr.addColorStop(0.0, 'rgba(0,0,0,0)');
  hGr.addColorStop(0.28, 'rgba(0,0,0,0.85)');
  hGr.addColorStop(0.50, 'rgba(0,0,0,1)');
  hGr.addColorStop(0.72, 'rgba(0,0,0,0.85)');
  hGr.addColorStop(1.0, 'rgba(0,0,0,0)');
  g.fillStyle = hGr; g.fillRect(0, 0, 128, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeGrandArenaBackdropTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  // Clean, velvety championship night-arena gradient (zero harsh yellow bar or noisy giant dots!)
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0.0, '#040917');
  sky.addColorStop(0.32, '#0a1936');
  sky.addColorStop(0.65, '#10264e');
  sky.addColorStop(1.0, '#081326');
  g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);

  // Subtle architectural dome ribs & soft central atmospheric glow
  g.strokeStyle = 'rgba(125, 211, 252, 0.08)';
  g.lineWidth = 2;
  for (let i = -4; i <= 4; i++) {
    g.beginPath();
    g.moveTo(512 + i * 72, 0);
    g.quadraticCurveTo(512 + i * 115, 190, 512 + i * 160, 380);
    g.stroke();
  }
  const centerGlow = g.createRadialGradient(512, 220, 20, 512, 230, 440);
  centerGlow.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
  centerGlow.addColorStop(0.55, 'rgba(30, 64, 175, 0.12)');
  centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = centerGlow; g.fillRect(0, 0, 1024, 512);

  // Subtle distant dark tiered spectator bowl (low-contrast so character pops 100% cleanly!)
  for (let row = 0; row < 5; row++) {
    const ry = 320 + row * 36;
    g.fillStyle = row % 2 === 0 ? 'rgba(12, 24, 48, 0.72)' : 'rgba(8, 16, 34, 0.80)';
    g.fillRect(0, ry, 1024, 36);
    g.fillStyle = 'rgba(148, 163, 184, 0.08)';
    g.fillRect(0, ry, 1024, 2);
  }

  // Fine, tasteful distant stadium micro-sparkles (small & delicate, never giant blurry blobs!)
  let seed = 4219;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const bokehCols = ['rgba(254,240,138,', 'rgba(186,230,253,', 'rgba(255,255,255,'];
  for (let i = 0; i < 110; i++) {
    const bx = rnd() * 1024;
    const by = 326 + rnd() * 165;
    const br = 1.2 + rnd() * 2.2;
    const col = bokehCols[i % bokehCols.length];
    const al = 0.12 + rnd() * 0.24;
    const bg = g.createRadialGradient(bx, by, 0, bx, by, br);
    bg.addColorStop(0, `${col}${al})`);
    bg.addColorStop(1, `${col}0)`);
    g.fillStyle = bg;
    g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
  }

  // Soft overhead floodlight glow along top edge
  for (let l = 0; l < 6; l++) {
    const lx = 140 + l * 148;
    const ly = 54 + Math.pow((l - 2.5) / 2.5, 2) * 32;
    const lg = g.createRadialGradient(lx, ly, 2, lx, ly, 52);
    lg.addColorStop(0, 'rgba(255, 253, 244, 0.70)');
    lg.addColorStop(0.32, 'rgba(186, 230, 253, 0.24)');
    lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = lg;
    g.beginPath(); g.arc(lx, ly, 52, 0, Math.PI * 2); g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const showroomPodium = new THREE.Group();
// 1) Sculpted beveled dark-sapphire metallic championship pedestal
const podBase = new THREE.Mesh(
  new THREE.CylinderGeometry(0.82, 0.92, 0.046, 48),
  new THREE.MeshStandardMaterial({ color: 0x0b152b, metalness: 0.65, roughness: 0.28 })
);
podBase.position.y = 0.023;
const podFloorGlow = new THREE.Mesh(
  new THREE.PlaneGeometry(3.8, 3.8),
  new THREE.MeshBasicMaterial({
    map: makeRadialGlowTexture('rgba(56,189,248,0.52)', 'rgba(250,204,21,0.18)', 'rgba(0,0,0,0)'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
);
podFloorGlow.rotation.x = -Math.PI / 2; podFloorGlow.position.y = 0.018;
const podOuter = new THREE.Mesh(
  new THREE.RingGeometry(0.84, 0.94, 48),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.90, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
);
podOuter.rotation.x = -Math.PI / 2; podOuter.position.y = 0.049;
const podInner = new THREE.Mesh(
  new THREE.CircleGeometry(0.80, 48),
  new THREE.MeshBasicMaterial({ color: 0x0f1d38, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
);
podInner.rotation.x = -Math.PI / 2; podInner.position.y = 0.047;
// Rotating dual championship energy arcs around the podium!
const podArcGroupA = new THREE.Group();
podArcGroupA.position.y = 0.052;
const podGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
for (let k = 0; k < 3; k++) {
  const seg = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.73, 24, 1, k * (Math.PI * 2 / 3) + 0.12, (Math.PI * 2 / 3) - 0.34), podGoldMat);
  seg.rotation.x = -Math.PI / 2;
  podArcGroupA.add(seg);
}
const podArcGroupB = new THREE.Group();
podArcGroupB.position.y = 0.051;
const podCyanArcMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
for (let k = 0; k < 2; k++) {
  const seg = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.03, 28, 1, k * Math.PI + 0.20, Math.PI - 0.55), podCyanArcMat);
  seg.rotation.x = -Math.PI / 2;
  podArcGroupB.add(seg);
}
// Soft vertical hero spotlight cone descending right onto the podium
const heroBeamTex = makeBeamConeTexture('rgba(254,249,195,0.22)', 'rgba(56,189,248,0.12)');
const heroBeam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.42, 1.65, 6.2, 28, 1, true),
  new THREE.MeshBasicMaterial({ map: heroBeamTex, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
);
heroBeam.position.y = 3.12;
// 28 Rising Golden & Cyan Arena Light Motes floating around the podium!
const moteCount = 28;
const motePos = new Float32Array(moteCount * 3);
const moteCol = new Float32Array(moteCount * 3);
const moteSeeds = [];
for (let i = 0; i < moteCount; i++) {
  const ang = (i / moteCount) * Math.PI * 2 + (i % 3) * 0.4;
  const rad = 0.58 + (i % 5) * 0.24;
  const y0 = (i / moteCount) * 2.55;
  motePos[i * 3] = Math.cos(ang) * rad;
  motePos[i * 3 + 1] = y0;
  motePos[i * 3 + 2] = Math.sin(ang) * rad;
  const isG = (i % 2 === 0);
  moteCol[i * 3] = isG ? 1.0 : 0.45;
  moteCol[i * 3 + 1] = isG ? 0.88 : 0.85;
  moteCol[i * 3 + 2] = isG ? 0.42 : 1.0;
  moteSeeds.push({ ang, rad, speedY: 0.24 + (i % 4) * 0.08, spin: (i % 2 === 0 ? 1 : -1) * (0.25 + (i % 3) * 0.12) });
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
const motePoints = new THREE.Points(
  moteGeo,
  new THREE.PointsMaterial({
    size: 0.11, map: makeRadialGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.45)', 'rgba(0,0,0,0)'),
    vertexColors: true, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false,
  })
);
showroomPodium.add(podFloorGlow, podBase, podInner, podOuter, podArcGroupA, podArcGroupB, heroBeam, motePoints);
showroomPodium.userData = { podArcGroupA, podArcGroupB, motePoints, moteSeeds };
showroomPodium.visible = false;
scene.add(showroomPodium);

// Grand BWF Finals Overhead Arena Panorama + Sweeping Volumetric Spotlight Beams (Lobby Showcase ONLY!)
const lobbyArenaFX = new THREE.Group();
const arenaPanMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(32, 15.0),
  new THREE.MeshBasicMaterial({ map: makeGrandArenaBackdropTexture(), fog: false, depthWrite: false })
);
arenaPanMesh.position.set(0, 6.2, -16.8);
lobbyArenaFX.add(arenaPanMesh);

// Diagonal sweeping arena spotlight beams descending from stadium roof across the upper arena!
const beamTexGold = makeBeamConeTexture('rgba(254,240,138,0.16)', 'rgba(251,191,36,0.06)');
const beamTexCyan = makeBeamConeTexture('rgba(125,211,252,0.16)', 'rgba(56,189,248,0.06)');
const lobbySweepBeams = [];
[
  { x: -5.4, y: 7.4, z: -11.5, rz: -0.34, rx: 0.28, len: 12.5, rTop: 0.25, rBot: 2.35, tex: beamTexCyan, phase: 0.0 },
  { x:  5.4, y: 7.4, z: -11.5, rz:  0.34, rx: 0.28, len: 12.5, rTop: 0.25, rBot: 2.35, tex: beamTexCyan, phase: 1.8 },
  { x: -2.4, y: 7.8, z: -11.8, rz: -0.14, rx: 0.34, len: 13.0, rTop: 0.22, rBot: 2.15, tex: beamTexGold, phase: 0.9 },
  { x:  2.4, y: 7.8, z: -11.8, rz:  0.14, rx: 0.34, len: 13.0, rTop: 0.22, rBot: 2.15, tex: beamTexGold, phase: 2.7 },
].forEach((b) => {
  const piv = new THREE.Group();
  piv.position.set(b.x, b.y, b.z);
  piv.rotation.set(b.rx, 0, b.rz);
  const coneGeo = new THREE.CylinderGeometry(b.rTop, b.rBot, b.len, 18, 1, true);
  coneGeo.translate(0, -b.len * 0.5, 0);
  const cone = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({ map: b.tex, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  piv.add(cone);
  lobbyArenaFX.add(piv);
  lobbySweepBeams.push({ piv, baseRz: b.rz, phase: b.phase });
});
lobbyArenaFX.visible = false;
scene.add(lobbyArenaFX);

function setLobbyShowcaseAtmosphere(active) {
  const on = Boolean(active);
  if (typeof lobbyArenaFX !== 'undefined') lobbyArenaFX.visible = on;
  arenaCrowd.group.visible = !on && state.gfxQuality !== 'eco';
  if (typeof netGroup !== 'undefined') netGroup.visible = !on;
  if (typeof farBoard !== 'undefined') farBoard.visible = !on;
  // Hide seated court officials during Lobby/Shop/Equip showroom so nothing clutters behind the character!
  if (typeof umpire !== 'undefined' && umpire && umpire.group) umpire.group.visible = !on;
  if (typeof lineJudges !== 'undefined' && Array.isArray(lineJudges)) {
    for (let i = 0; i < lineJudges.length; i++) {
      if (lineJudges[i] && lineJudges[i].group) lineJudges[i].group.visible = !on;
    }
  }
  if (typeof hemiLight !== 'undefined') hemiLight.intensity = on ? 0.78 : 0.92;
  if (typeof mainLight !== 'undefined') mainLight.intensity = on ? 0.95 : 1.55;
  if (typeof lobbyHeroKey !== 'undefined') lobbyHeroKey.intensity = on ? 0.95 : 0;
  if (typeof lobbyRimCyan !== 'undefined') lobbyRimCyan.intensity = on ? 0.55 : 0;
  if (typeof lobbyRimGold !== 'undefined') lobbyRimGold.intensity = on ? 0.45 : 0;
}

// Court Smash Impact Scorch Marks (glowing starburst ring on Taraflex floor when a smash lands!)
const courtScorchMarks = [];
function spawnCourtScorch(wx, wz, isChanceKill = false) {
  const geo = new THREE.RingGeometry(0.08, isChanceKill ? 0.56 : 0.38, 24);
  const mat = new THREE.MeshBasicMaterial({
    color: isChanceKill ? 0xfde047 : 0xfb7185,
    transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(wx, 0.022, wz);
  scene.add(m);
  courtScorchMarks.push({ mesh: m, life: 3.2, maxLife: 3.2 });
  if (courtScorchMarks.length > 6) {
    const old = courtScorchMarks.shift();
    scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose();
  }
}

// PUBG-Style Mythic Score Light Pillar (EXCLUSIVE to Story 24★ Neon & 36★ Gold FX!)
const storyScorePillars = [];
function playStoryScoreChime(fxType) {
  try {
    if (!audio || audio.muted || !audio.ctx) return;
    const ctx = audio.ctx;
    const now = ctx.currentTime;
    const notes = fxType === 'gold'
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5] // Royal Golden Fanfare Arpeggio
      : [440.0, 554.37, 659.25, 880.0, 1174.66]; // Cyber Neon Energy Surge
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = fxType === 'gold' ? 'triangle' : 'sawtooth';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, t0 + 0.34);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(fxType === 'gold' ? 0.11 : 0.075, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.45);
    });
  } catch (e) {}
}

function disposeStoryPillar(p) {
  scene.remove(p.group);
  p.group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

function spawnStoryScorePillar(wx, wz, fxType) {
  if (fxType !== 'neon' && fxType !== 'gold') return;
  const isGold = fxType === 'gold';
  const cx = Math.max(-3.1, Math.min(3.1, Number.isFinite(wx) ? wx : 0));
  const cz = Math.max(-6.7, Math.min(6.7, Number.isFinite(wz) ? wz : 0));

  const grp = new THREE.Group();
  grp.position.set(cx, 0.02, cz);

  const coreColor = isGold ? 0xfef9c3 : 0x67e8f9;
  const auraColor = isGold ? 0xf59e0b : 0xc084fc;
  const ringColor = isGold ? 0xfde047 : 0x22d3ee;

  // 1) Towering inner core light beam (rises straight into stadium ceiling!)
  const coreH = isGold ? 10.5 : 9.2;
  const coreGeo = new THREE.CylinderGeometry(isGold ? 0.24 : 0.19, isGold ? 0.38 : 0.30, coreH, 20, 1, true);
  coreGeo.translate(0, coreH * 0.5, 0);
  const coreMat = new THREE.MeshBasicMaterial({
    color: coreColor, transparent: true, opacity: 0.92,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const coreBeam = new THREE.Mesh(coreGeo, coreMat);
  grp.add(coreBeam);

  // 2) Wide outer radiant aura pillar
  const auraGeo = new THREE.CylinderGeometry(isGold ? 0.62 : 0.48, isGold ? 0.92 : 0.72, coreH * 0.95, 20, 1, true);
  auraGeo.translate(0, coreH * 0.475, 0);
  const auraMat = new THREE.MeshBasicMaterial({
    color: auraColor, transparent: true, opacity: 0.52,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const auraBeam = new THREE.Mesh(auraGeo, auraMat);
  grp.add(auraBeam);

  // 3) Dual expanding ground shockwave rings
  const ring1Mat = new THREE.MeshBasicMaterial({
    color: ringColor, transparent: true, opacity: 0.95,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.52, 32), ring1Mat);
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.03;
  grp.add(ring1);

  const ring2Mat = new THREE.MeshBasicMaterial({
    color: auraColor, transparent: true, opacity: 0.85,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.34, 32), ring2Mat);
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.035;
  grp.add(ring2);

  // 4) Ascending spiral 3D diamond/ember shards
  const shards = [];
  const shardCount = isGold ? 18 : 14;
  const shardGeo = new THREE.OctahedronGeometry(isGold ? 0.095 : 0.082, 0);
  for (let i = 0; i < shardCount; i++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: (i % 2 === 0) ? coreColor : auraColor,
      transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const sm = new THREE.Mesh(shardGeo, sMat);
    const angle = (i / shardCount) * Math.PI * 2;
    const rad = 0.35 + (i % 3) * 0.24;
    sm.position.set(Math.cos(angle) * rad, 0.12 + (i % 4) * 0.25, Math.sin(angle) * rad);
    grp.add(sm);
    shards.push({
      mesh: sm, mat: sMat, baseAngle: angle, rad,
      speedY: (isGold ? 2.6 : 2.3) + (i % 4) * 0.55,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (3.2 + (i % 3) * 1.1),
    });
  }

  // 5) Signature Prestige Finisher Crest:
  //    - 36★ Gold: Rotating 3D Golden Halo + Starburst Crown rising up the beam!
  //    - 24★ Neon: 3 jagged Cyber Lightning Arcs crackling around the beam!
  let crownGrp = null;
  const bolts = [];
  if (isGold) {
    crownGrp = new THREE.Group();
    crownGrp.position.y = 1.05;
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 10, 32), haloMat);
    halo.rotation.x = Math.PI / 2;
    crownGrp.add(halo);
    for (let k = 0; k < 6; k++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 4), haloMat);
      const a = (k / 6) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.68, 0.20, Math.sin(a) * 0.68);
      crownGrp.add(spike);
    }
    grp.add(crownGrp);
  } else {
    for (let b = 0; b < 3; b++) {
      const pts = [];
      const baseAng = (b / 3) * Math.PI * 2;
      for (let s = 0; s <= 8; s++) {
        const h = (s / 8) * 6.4;
        const jitterA = baseAng + (s % 2 === 0 ? 0.22 : -0.22);
        const r = 0.42 + (s % 3) * 0.14;
        pts.push(new THREE.Vector3(Math.cos(jitterA) * r, h, Math.sin(jitterA) * r));
      }
      const bGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const bMat = new THREE.LineBasicMaterial({
        color: b === 0 ? 0x67e8f9 : 0xe879f9,
        transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(bGeo, bMat);
      grp.add(line);
      bolts.push({ line, mat: bMat });
    }
  }

  scene.add(grp);
  storyScorePillars.push({
    group: grp, coreBeam, coreMat, auraBeam, auraMat,
    ring1, ring1Mat, ring2, ring2Mat, shards, crownGrp, bolts,
    isGold, life: isGold ? 2.15 : 1.85, maxLife: isGold ? 2.15 : 1.85,
  });
  if (storyScorePillars.length > 2) {
    disposeStoryPillar(storyScorePillars.shift());
  }
  spawnHitFX(cx, 0.85, cz, isGold ? '#fde047' : '#22d3ee', 'perfect', true);
  playStoryScoreChime(fxType);
  triggerHaptic(isGold ? [25, 22, 45] : [18, 20, 32]);
}

// 3D Pro Shuttlecock Feeding Machine (Visible in 'practice' Academy Mode!)
function createShuttleMachine3D() {
  const grp = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.38, roughness: 0.2 });

  // Tripod stand legs
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 1.02, 10), darkMat);
    leg.position.set(Math.cos(ang) * 0.24, 0.46, Math.sin(ang) * 0.24);
    leg.rotation.z = Math.cos(ang) * 0.42;
    leg.rotation.x = -Math.sin(ang) * 0.42;
    leg.castShadow = true; grp.add(leg);
  }
  // Center column
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.92, 12), darkMat);
  pole.position.y = 0.72; grp.add(pole);

  // Swiveling launcher head
  const head = new THREE.Group();
  head.position.set(0, 1.18, 0);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.46), bodyMat);
  box.castShadow = true; head.add(box);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.48), accentMat);
  stripe.position.y = 0.06; head.add(stripe);

  // Launch barrel (points toward +Z = 1P court)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.36, 16), darkMat);
  barrel.rotation.x = Math.PI / 2 - 0.32;
  barrel.position.set(0, 0.04, 0.28);
  head.add(barrel);

  // LED status light (amber = charging, green = fired!)
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), ledMat);
  led.position.set(0, 0.19, 0.18);
  head.add(led);

  // Translucent vertical shuttlecock magazine tube with stacked white shuttles!
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.72, 16, 1, true), tubeMat);
  tube.position.set(0, 0.50, -0.06);
  head.add(tube);
  const shStackMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (let s = 0; s < 5; s++) {
    const mini = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.11, 10), shStackMat);
    mini.position.set(0, 0.22 + s * 0.125, -0.06);
    head.add(mini);
  }

  grp.add(head);
  grp.position.set(0, 0, -3.85);
  grp.visible = false;
  scene.add(grp);
  return { group: grp, head, barrel, ledMat, recoil: 0, targetYaw: 0, targetPitch: Math.PI / 2 - 0.32, nextFeed: null };
}
const shuttleMachine = createShuttleMachine3D();

// Glowing Footwork Drill Target Pad (Lesson 1)
const footworkPad = new THREE.Mesh(
  new THREE.RingGeometry(0.32, 0.52, 32),
  new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
);
footworkPad.rotation.x = -Math.PI / 2;
footworkPad.position.set(-1.55, 0.025, 3.4);
footworkPad.visible = false;
scene.add(footworkPad);

// 3D Far-Court Shot Course Target Zone (Left / Center / Right aim drill!)
const shotTargetZone = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.72, 32),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
);
shotTargetZone.rotation.x = -Math.PI / 2;
shotTargetZone.position.set(0, 0.026, -5.2);
shotTargetZone.visible = false;
scene.add(shotTargetZone);

// 3D Home Position Center Recovery Ring (1P Singles Base: center just behind short service line!)
const homePosPad = new THREE.Mesh(
  new THREE.RingGeometry(0.30, 0.42, 28),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
);
homePosPad.rotation.x = -Math.PI / 2;
homePosPad.position.set(0, 0.020, 3.35);
homePosPad.visible = false;
scene.add(homePosPad);

// Real-time shuttlecock floor shadow directly below (x, z) for instant 3D height/depth reading!
const shuttleFloorShadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.22, 20),
  new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.36, depthWrite: false })
);
shuttleFloorShadow.rotation.x = -Math.PI / 2;
shuttleFloorShadow.position.y = 0.014;
scene.add(shuttleFloorShadow);

// A ring that closes on the landing spot as the shuttle falls.
const closingRing = new THREE.Mesh(
  new THREE.RingGeometry(0.335, 0.36, 40),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
);
const landingSpot = new THREE.Mesh(
  new THREE.CircleGeometry(0.26, 32),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false })
);
closingRing.rotation.x = landingSpot.rotation.x = -Math.PI / 2;
scene.add(closingRing, landingSpot);
const highMark = document.getElementById('shuttleHigh'), _mark = new THREE.Vector3();
function updateDepthCues() {
  const live = state.phase === 'rally' && shuttle.inPlay, at = shuttleMesh.position;
  const near = live && Math.abs(at.x) < 3.05 ? 1 - Math.abs(at.z) / 1.3 : 0;
  netMark.visible = near > 0;
  if (near > 0) { netMark.position.x = at.x; netMark.material.opacity = Math.min(1, near * 1.4); netMark.material.color.setHex(at.y > NET_H ? 0xfacc15 : 0x38bdf8); }
  // A disguised drop or feint keeps its secret: no exact spot until the game shows it.
  const known = live && landingRing.visible && typeof landingRing.userData.maskedOpacity !== 'number';
  closingRing.visible = landingSpot.visible = known;
  if (known) {
    const fall = Math.max(0, shuttle.y), t = Math.max(fall / 7.5, (shuttle.vy + Math.sqrt(Math.max(0, shuttle.vy ** 2 + 2 * GRAVITY * fall))) / GRAVITY);
    closingRing.position.copy(landingRing.position).setY(0.021); landingSpot.position.copy(landingRing.position).setY(0.018);
    closingRing.scale.setScalar(1 + Math.min(1.6, t) * 1.9);
    closingRing.material.opacity = 0.75 - Math.min(1.6, t) * 0.3;
    closingRing.material.color.copy(landingRing.material.color); landingSpot.material.color.copy(landingRing.material.color);
  }
  _mark.copy(at).project(camera);
  let above = live && _mark.z < 1 && _mark.y > 0.93, top = 6;
  if (live && _mark.z < 1 && _mark.y > 0.4) { // the scoreboard can cover it too
    const board = (state._boardEl ||= document.getElementById('mainScoreboard')).getBoundingClientRect();
    const px = (_mark.x + 1) / 2 * innerWidth, py = (1 - _mark.y) / 2 * innerHeight;
    if (px > board.left && px < board.right && py < board.bottom) { above = true; top = board.bottom + 4; }
  }
  if (highMark.hidden === above) highMark.hidden = !above;
  if (above) {
    highMark.style.left = `${Math.max(6, Math.min(94, (_mark.x + 1) * 50))}%`;
    highMark.style.top = `${top}px`;
    highMark.textContent = `▲ ${at.y.toFixed(0)}m`;
  }
}

// Visual BWF Singles Service Box Guide (visible during serve: 1.98m short line to 6.70m back boundary line!)
const serveBoxMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(COURT_HALF_X, COURT_HALF_Z - 1.98),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.16, depthWrite: false })
);
serveBoxMesh.rotation.x = -Math.PI / 2;
serveBoxMesh.position.y = 0.016;
serveBoxMesh.visible = false;
scene.add(serveBoxMesh);

// Subtle Glowing Serve Target Reticle inside the Diagonal Service Box (controlled by Left Joystick L/C/R!)
const serveTargetDot = new THREE.Mesh(
  new THREE.RingGeometry(0.16, 0.24, 24),
  new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
);
serveTargetDot.rotation.x = -Math.PI / 2;
serveTargetDot.position.y = 0.022;
serveTargetDot.visible = false;
scene.add(serveTargetDot);

// --- 3D VOLUMETRIC RIBBON TRAIL ("볼줄기") ---
const TRAIL_MAX = 34;
const trailPositions = new Float32Array(TRAIL_MAX * 2 * 3);
const trailColors = new Float32Array(TRAIL_MAX * 2 * 3);
const trailIndices = [];
for (let i = 0; i < TRAIL_MAX - 1; i++) {
  const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
  trailIndices.push(a, b, c, b, d, c);
}
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
trailGeo.setIndex(trailIndices);
const trailMat = new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, opacity: 0.88,
  side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
});
const trailMesh = new THREE.Mesh(trailGeo, trailMat);
trailMesh.frustumCulled = false;
scene.add(trailMesh);

const _tDir = new THREE.Vector3(), _tCam = new THREE.Vector3(), _tSide = new THREE.Vector3();
const _tColHead = new THREE.Color(), _tColTail = new THREE.Color();

function update3DRibbonTrail() {
  const pts = state.shuttleTrail;
  if (pts.length < 2 || (state.phase !== 'rally' && !state.fxPreviewActive)) { trailMesh.visible = false; return; }
  trailMesh.visible = true;

  const st = shuttle.shotStyle;
  let maxHalfWidth = 0.095, hdrBoost = 1.05;
  if (state.fxPreviewActive && _fxPrevItem) {
    _tColHead.set(_fxPrevItem.c1 || '#38bdf8');
    _tColTail.set(_fxPrevItem.c2 || _fxPrevItem.c1 || '#facc15');
    if (_fxPrevItem.id === 'gold') {
      maxHalfWidth = 0.30; hdrBoost = 2.25;
    } else if (_fxPrevItem.id === 'neon') {
      maxHalfWidth = 0.24; hdrBoost = 1.95;
    } else {
      // Shop FX: sleek, clean single-tier color ribbon (clearly distinct from Story Mythic!)
      maxHalfWidth = 0.125; hdrBoost = 1.25;
    }
  } else if (st === 'jumpSmash' || st === 'smash') {
    _tColHead.setHex(0xfef08a); _tColTail.setHex(0xf43f5e);
    maxHalfWidth = shuttle.hitGrade === 'perfect' ? 0.165 : 0.13;
    hdrBoost = shuttle.hitGrade === 'perfect' ? 1.55 : 1.25;
  } else if (st === 'drive') {
    _tColHead.setHex(0xffedd5); _tColTail.setHex(0xf97316); maxHalfWidth = 0.115; hdrBoost = 1.15;
  } else if (st === 'feint') {
    _tColHead.setHex(0xf3e8ff); _tColTail.setHex(0xa855f7); maxHalfWidth = 0.105; hdrBoost = 1.28;
  } else if (st === 'drop' || st === 'hairpin') {
    _tColHead.setHex(0xd1fae5); _tColTail.setHex(0x10b981); maxHalfWidth = 0.088; hdrBoost = 1.08;
  } else if (shuttle.hitGrade === 'bad') {
    _tColHead.setHex(0x94a3b8); _tColTail.setHex(0x334155); maxHalfWidth = 0.055; hdrBoost = 0.65;
  } else {
    _tColHead.setHex(0xe0f2fe); _tColTail.setHex(0x38bdf8); maxHalfWidth = 0.10;
  }

  // Apply hitter's equipped FX skin color directly onto the flying shuttlecock ribbon trail (Solo + P2P synced, Zero-P2W!)
  if (!state.fxPreviewActive && shuttle.hitGrade !== 'bad' && shuttle.lastHitter) {
    let hitterFxId = 'default';
    if (state.mode === 'p2p' && (state.p2pRole === 'spectator' || state.p2pRole === 'spec_host')) {
      hitterFxId = shuttle.lastHitter === 1 ? (state.p2pP1FxSkin || 'default') : (state.p2pP2FxSkin || 'default');
    } else {
      const localId = (state.mode === 'p2p' && state.p2pRole === 'guest') ? 2 : 1;
      hitterFxId = (shuttle.lastHitter === localId)
        ? (userProfile.fxSkin || 'default')
        : (state.mode === 'p2p' ? (state.p2pPeerFxSkin || 'default') : 'default');
    }
    if (hitterFxId && hitterFxId !== 'default') {
      const fxItem = (window._hcFxMap || (window._hcFxMap = Object.fromEntries((SHOP_ITEMS.fx || []).map((f) => [f.id, f]))))[hitterFxId];
      if (fxItem && fxItem.c1) {
        _tColHead.set(fxItem.c1);
        _tColTail.set(fxItem.c2 || fxItem.c1);
        if (fxItem.id === 'gold') {
          maxHalfWidth *= 1.10; hdrBoost = Math.max(hdrBoost, 1.55);
        } else if (fxItem.id === 'neon') {
          maxHalfWidth *= 1.06; hdrBoost = Math.max(hdrBoost, 1.42);
        } else {
          hdrBoost = Math.max(hdrBoost, 1.18);
        }
      }
    }
  }

  const n = pts.length;
  for (let i = 0; i < TRAIL_MAX; i++) {
    const idx = Math.min(i, n - 1);
    const p = pts[idx], prev = pts[Math.max(0, idx - 1)], next = pts[Math.min(n - 1, idx + 1)];
    _tDir.set(next.x - prev.x, next.y - prev.y, next.z - prev.z);
    if (_tDir.lengthSq() < 0.00001) _tDir.set(0, 0, 1); else _tDir.normalize();
    _tCam.set(camera.position.x - p.x, camera.position.y - p.y, camera.position.z - p.z).normalize();
    _tSide.crossVectors(_tDir, _tCam);
    if (_tSide.lengthSq() < 0.00001) _tSide.set(1, 0, 0); else _tSide.normalize();

    const t = n > 1 ? idx / (n - 1) : 0;
    const taper = Math.pow(t, 1.35);
    const hw = maxHalfWidth * 0.76 * taper;
    const vIdx = i * 6;
    trailPositions[vIdx] = p.x + _tSide.x * hw; trailPositions[vIdx + 1] = p.y + _tSide.y * hw; trailPositions[vIdx + 2] = p.z + _tSide.z * hw;
    trailPositions[vIdx + 3] = p.x - _tSide.x * hw; trailPositions[vIdx + 4] = p.y - _tSide.y * hw; trailPositions[vIdx + 5] = p.z - _tSide.z * hw;

    const r = (_tColTail.r + (_tColHead.r - _tColTail.r) * t) * taper * hdrBoost;
    const g = (_tColTail.g + (_tColHead.g - _tColTail.g) * t) * taper * hdrBoost;
    const b = (_tColTail.b + (_tColHead.b - _tColTail.b) * t) * taper * hdrBoost;
    trailColors[vIdx] = r; trailColors[vIdx + 1] = g; trailColors[vIdx + 2] = b;
    trailColors[vIdx + 3] = r; trailColors[vIdx + 4] = g; trailColors[vIdx + 5] = b;
  }
  trailGeo.attributes.position.needsUpdate = true;
  trailGeo.attributes.color.needsUpdate = true;
  trailGeo.setDrawRange(0, (n - 1) * 6);
}

function createShuttle3D() {
  const group = new THREE.Group();
  // Natural tournament cork dome (warm ivory-white with crisp specular catch)
  const cork = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xfffdf7, emissive: 0xffffff, emissiveIntensity: 0.24, roughness: 0.32 })
  );
  group.add(cork);
  // BWF Tournament red-gold collar tape
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.054, 0.028, 16),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xbe123c, emissiveIntensity: 0.28, roughness: 0.34 })
  );
  collar.position.y = 0.036; group.add(collar);
  const goldBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.057, 0.056, 0.008, 16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.5 })
  );
  goldBand.position.y = 0.051; group.add(goldBand);

  // Authentic 16-Goose-Feather Skirt Texture with scalloped feather tips & twin silk thread rings!
  const fc = document.createElement('canvas'); fc.width = 512; fc.height = 256;
  const fg = fc.getContext('2d');
  fg.clearRect(0, 0, 512, 256);
  const nFeathers = 16, fw = 512 / nFeathers;
  for (let i = 0; i < nFeathers; i++) {
    const cx = i * fw + fw * 0.5;
    // Scalloped feather vane (top = 0 is skirt rim, bottom = 256 is cork collar)
    fg.fillStyle = '#ffffff';
    fg.beginPath();
    fg.moveTo(cx - fw * 0.44, 256);
    fg.lineTo(cx - fw * 0.48, 34);
    fg.quadraticCurveTo(cx, 2, cx + fw * 0.48, 34);
    fg.lineTo(cx + fw * 0.44, 256);
    fg.closePath();
    fg.fill();
    // Central feather quill shaft (rachis)
    fg.strokeStyle = 'rgba(148,163,184,0.65)';
    fg.lineWidth = 3;
    fg.beginPath(); fg.moveTo(cx, 16); fg.lineTo(cx, 256); fg.stroke();
    // Subtle feather gap shading
    fg.strokeStyle = 'rgba(100,116,139,0.45)';
    fg.lineWidth = 2;
    fg.beginPath(); fg.moveTo(i * fw, 26); fg.lineTo(i * fw, 256); fg.stroke();
  }
  // Twin horizontal silk thread binding bands
  fg.fillStyle = 'rgba(226,232,240,0.95)';
  fg.fillRect(0, 152, 512, 8);
  fg.fillRect(0, 206, 512, 9);
  const featherTex = new THREE.CanvasTexture(fc);
  featherTex.colorSpace = THREE.SRGBColorSpace;
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.126, 0.052, 0.185, 24, 1, true),
    new THREE.MeshStandardMaterial({
      map: featherTex, alphaTest: 0.45, side: THREE.DoubleSide,
      roughness: 0.38, emissive: 0xffffff, emissiveIntensity: 0.34,
    })
  );
  skirt.position.y = 0.140; group.add(skirt);
  group.scale.setScalar(1.38);
  scene.add(group);
  return group;
}
const shuttleMesh = createShuttle3D();

// Strict 24-Point Equalized Fair Balance across ALL rackets (pwr + ctrl + spd = 24, symmetric trade-offs!)
let selectedRacketId = 'starter';

const racketStringTexCache = new Map();
function getRacketStringTexture(stencilId = 'none') {
  const key = stencilId || 'none';
  if (racketStringTexCache.has(key)) return racketStringTexCache.get(key);
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 512;
  const sg = sc.getContext('2d');
  // 1) Crisp 22x22 pearl-white tournament badminton stringbed (transparent gaps!)
  sg.lineCap = 'butt';
  sg.lineWidth = 6.2;
  for (let i = 18; i < 512; i += 22) {
    sg.strokeStyle = '#f8fafc';
    sg.beginPath(); sg.moveTo(i, 0); sg.lineTo(i, 512); sg.stroke();
    sg.strokeStyle = '#e2e8f0';
    sg.beginPath(); sg.moveTo(0, i); sg.lineTo(512, i); sg.stroke();
  }
  // 2) Authentic stencil ink dyed strictly onto the string lines via source-atop!
  const item = (SHOP_ITEMS.stencil || []).find((x) => x.id === key);
  if (item && item.ink) {
    sg.save();
    sg.globalCompositeOperation = 'source-atop';
    sg.fillStyle = item.ink;
    sg.strokeStyle = item.ink;
    sg.translate(256, 256);
    // Compensate for ovalHead (0.85, 1.15) so stencil proportions look natural on the racket face
    sg.scale(1.14, 0.90);
    if (key === 'heart') {
      sg.beginPath();
      sg.moveTo(0, 125);
      sg.bezierCurveTo(-155, 35, -165, -110, -78, -118);
      sg.bezierCurveTo(-30, -122, -4, -84, 0, -64);
      sg.bezierCurveTo(4, -84, 30, -122, 78, -118);
      sg.bezierCurveTo(165, -110, 155, 35, 0, 125);
      sg.closePath();
      sg.fill();
    } else if (key === 'spade') {
      sg.beginPath();
      sg.moveTo(0, -135);
      sg.bezierCurveTo(155, -25, 155, 92, 62, 92);
      sg.bezierCurveTo(28, 92, 10, 72, 6, 56);
      sg.lineTo(28, 128);
      sg.lineTo(-28, 128);
      sg.lineTo(-6, 56);
      sg.bezierCurveTo(-10, 72, -28, 92, -62, 92);
      sg.bezierCurveTo(-155, 92, -155, -25, 0, -135);
      sg.closePath();
      sg.fill();
    } else if (key === 'clover') {
      const r = 64;
      sg.beginPath(); sg.arc(0, -68, r, 0, Math.PI * 2); sg.fill();
      sg.beginPath(); sg.arc(-68, 26, r, 0, Math.PI * 2); sg.fill();
      sg.beginPath(); sg.arc(68, 26, r, 0, Math.PI * 2); sg.fill();
      sg.beginPath();
      sg.moveTo(-12, 30); sg.lineTo(12, 30); sg.lineTo(30, 134); sg.lineTo(-30, 134);
      sg.closePath(); sg.fill();
    } else if (key === 'v_mark') {
      sg.beginPath();
      sg.moveTo(-144,-84); sg.lineTo(-65,-20); sg.lineTo(0,-132);
      sg.lineTo(65,-20); sg.lineTo(144,-84); sg.lineTo(106,64);
      sg.lineTo(-106,64); sg.closePath(); sg.fill();
      sg.fillRect(-106,84,212,36);
    } else if (key === 'pro_twin') {
      drawHC43(sg,0,0,308);
    } else if (key === 'shuttle') {
      // Bold badminton shuttlecock stencil
      sg.beginPath(); sg.arc(0, 96, 44, 0, Math.PI * 2); sg.fill();
      sg.beginPath();
      sg.moveTo(-36, 74); sg.lineTo(-122, -112); sg.lineTo(-62, -124); sg.lineTo(-16, 62); sg.closePath(); sg.fill();
      sg.beginPath();
      sg.moveTo(36, 74); sg.lineTo(122, -112); sg.lineTo(62, -124); sg.lineTo(16, 62); sg.closePath(); sg.fill();
      sg.beginPath();
      sg.moveTo(-16, 66); sg.lineTo(-36, -132); sg.lineTo(36, -132); sg.lineTo(16, 66); sg.closePath(); sg.fill();
    } else if (key === 'bolt') {
      sg.beginPath();
      sg.moveTo(24, -142);
      sg.lineTo(-110, 16);
      sg.lineTo(-16, 16);
      sg.lineTo(-42, 142);
      sg.lineTo(110, -24);
      sg.lineTo(16, -24);
      sg.closePath();
      sg.fill();
    }
    sg.restore();
  }
  const tex = new THREE.CanvasTexture(sc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  racketStringTexCache.set(key, tex);
  return tex;
}

function applyRacketCustomization(p, stencilId, gripId) {
  const mats = p?.activeRacket?.userData?.mats;
  if (!mats) return;
  if (mats.stringMat) {
    const nextTex = getRacketStringTexture(stencilId || 'none');
    if (mats.stringMat.map !== nextTex) {
      mats.stringMat.map = nextTex;
      mats.stringMat.needsUpdate = true;
    }
  }
  if (mats.gripMat) {
    const gItem = (SHOP_ITEMS.grip || []).find((x) => x.id === (gripId || 'default'));
    if (gItem && gItem.gripHex !== null && gItem.gripHex !== undefined) {
      mats.gripMat.color.setHex(gItem.gripHex);
    } else if (p.racketSpec) {
      mats.gripMat.color.setHex(p.racketSpec.gripColor);
    }
  }
}

function createRacket3D(specOrColor) {
  const spec = typeof specOrColor === 'object' ? specOrColor : RACKETS.bs12;
  const g = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: spec.gripColor, roughness: 0.65 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: spec.shaftColor, metalness: 0.45, roughness: 0.26 });
  const frameMat = new THREE.MeshStandardMaterial({ color: spec.frameColor, metalness: 0.42, roughness: 0.24 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.30, metalness: 0.35 });

  // Spiral-wrapped pro overgrip texture (diagonal Yonex AC102 grip seams!)
  const gc = document.createElement('canvas'); gc.width = 64; gc.height = 128;
  const gg = gc.getContext('2d');
  gg.fillStyle = '#ffffff'; gg.fillRect(0, 0, 64, 128);
  gg.strokeStyle = 'rgba(0,0,0,0.22)'; gg.lineWidth = 3;
  for (let y = -64; y < 192; y += 16) {
    gg.beginPath(); gg.moveTo(0, y); gg.lineTo(64, y + 22); gg.stroke();
  }
  const gripTex = new THREE.CanvasTexture(gc); gripTex.wrapS = gripTex.wrapT = THREE.RepeatWrapping;
  gripMat.map = gripTex; gripMat.needsUpdate = true;

  // Authentic Slim BWF Pro Badminton Racket Proportions (ultra-thin shaft, sleek aerodynamic frame, slim grip!)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0155, 0.20, 14), gripMat);
  grip.position.y = 0.075; g.add(grip);
  // Slim Metallic Butt-Cap Emblem at bottom of handle
  const buttCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.017, 0.014, 14), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.22 }));
  buttCap.position.y = -0.028; g.add(buttCap);
  // Slim badminton tapered front cone + accent collar ring
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0135, 0.044, 14), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32, metalness: 0.3 }));
  cone.position.y = 0.197; g.add(cone);
  const coneRing = new THREE.Mesh(new THREE.TorusGeometry(0.0062, 0.0014, 8, 16), accentMat);
  coneRing.rotation.x = Math.PI / 2; coneRing.position.y = 0.218; g.add(coneRing);

  // Ultra-slim high-modulus graphite badminton shaft (long & whippy, NOT thick tennis throat!)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0052, 0.355, 10), shaftMat);
  shaft.position.y = 0.392; g.add(shaft);
  // Sleek built-in badminton T-joint
  const tJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0065, 0.024, 10), frameMat);
  tJoint.position.y = 0.562; g.add(tJoint);

  const headGroup = new THREE.Group(); headGroup.position.y = 0.705;
  // Sleek aerodynamic isometric badminton oval (thin 6.8mm tube profile!)
  const ovalHead = new THREE.Group(); ovalHead.scale.set(0.85, 1.15, 1.0); headGroup.add(ovalHead);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.0068, 12, 36), frameMat);
  frame.castShadow = true; ovalHead.add(frame);

  const accent = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.0074, 10, 18, Math.PI * 0.44), accentMat);
  accent.rotation.z = Math.PI * 0.28; ovalHead.add(accent);

  const accent2 = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.0074, 10, 18, Math.PI * 0.44), accentMat);
  accent2.rotation.z = Math.PI * 1.28; ovalHead.add(accent2);

  const strTex = getRacketStringTexture('none');
  const stringMat = new THREE.MeshBasicMaterial({ map: strTex, transparent: true, opacity: 0.94, depthWrite: false, side: THREE.DoubleSide });
  const stringbed = new THREE.Mesh(new THREE.CircleGeometry(0.128, 28), stringMat);
  stringbed.scale.set(0.85, 1.15, 1.0); headGroup.add(stringbed);
  g.userData.mats = { gripMat, shaftMat, frameMat, accentMat, stringMat };
  g.add(headGroup);
  return g;
}

// ============================================================
// 4. LEAGUE-OF-LEGENDS / ARCANE STYLIZED HUMAN ATHLETES (ZERO ROBOT!)
//    - Heroic 7.5-head athletic human proportions (sleek long legs, V-taper)
//    - Matte hand-painted skin & fabric (no shiny plastic/metal!)
//    - Expressive stylized hair (Ekko-inspired layered cut / Caitlyn-inspired bangs & long ponytail)
// ============================================================
function makeStylizedHumanFace(isFemale) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  // Warm painterly human skin base with subtle cheekbone shading
  const sk = g.createLinearGradient(0, 0, 0, 512);
  sk.addColorStop(0, isFemale ? '#f6cdb1' : '#eebf99');
  sk.addColorStop(1, isFemale ? '#e8b392' : '#dda77e');
  g.fillStyle = sk; g.fillRect(0, 0, 512, 512);

  // Subtle Arcane-style cheek contour & warm blush
  g.fillStyle = 'rgba(225, 110, 120, 0.14)';
  g.beginPath(); g.ellipse(165, 290, 38, 22, -0.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(347, 290, 38, 22, 0.2, 0, Math.PI * 2); g.fill();

  // Sharp expressive LoL/Arcane eyes (iris + upper lash + catchlight)
  [192, 320].forEach((ex, idx) => {
    const flip = idx === 0 ? 1 : -1;
    // Sclera
    g.fillStyle = '#f8fafc';
    g.beginPath(); g.ellipse(ex, 248, 24, isFemale ? 15 : 13, 0, 0, Math.PI * 2); g.fill();
    // Colored iris
    g.fillStyle = isFemale ? '#2563eb' : '#1e293b';
    g.beginPath(); g.arc(ex, 248, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#090d16';
    g.beginPath(); g.arc(ex, 248, 6.5, 0, Math.PI * 2); g.fill();
    // Expressive Double Catchlights (upper main sparkle + lower rim light)
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex - 4.5, 242.5, 4.2, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.8;
    g.beginPath(); g.arc(ex + 5, 252, 2.2, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1.0;
    // Sharp upper eyelid / lash line
    g.strokeStyle = '#0f172a'; g.lineWidth = isFemale ? 8 : 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ex - 26 * flip, 244); g.quadraticCurveTo(ex, 228, ex + 26 * flip, 246); g.stroke();
    // Expressive brow
    g.lineWidth = isFemale ? 7 : 10;
    g.beginPath(); g.moveTo(ex - 28 * flip, 214); g.quadraticCurveTo(ex, 206, ex + 24 * flip, 218); g.stroke();
  });

  // Nose bridge shadow
  g.strokeStyle = 'rgba(154, 92, 62, 0.42)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(256, 258); g.lineTo(252, 298); g.lineTo(262, 304); g.stroke();

  // Painterly lips
  g.fillStyle = isFemale ? '#c86464' : '#b87660';
  g.beginPath(); g.ellipse(256, 342, 24, isFemale ? 8 : 6, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#7c2d12'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(234, 342); g.quadraticCurveTo(256, 348, 278, 342); g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeJerseyTexture(isFemale) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  if (!isFemale) {
    // 1P Pro Athletic White-Navy-Coral Badminton Jersey (crisp back-view stripes & KOR 01!)
    g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 512, 512);
    // Dynamic shoulder & diagonal V-stripes
    g.fillStyle = '#1d4ed8';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 0); g.lineTo(512, 118); g.lineTo(256, 178); g.lineTo(0, 118); g.closePath(); g.fill();
    g.fillStyle = '#f97316';
    g.beginPath(); g.moveTo(0, 118); g.lineTo(256, 178); g.lineTo(512, 118); g.lineTo(512, 146); g.lineTo(256, 206); g.lineTo(0, 146); g.closePath(); g.fill();
    // Side athletic racing panels
    g.fillStyle = '#1e3a8a'; g.fillRect(0, 150, 44, 362); g.fillRect(468, 150, 44, 362);
    // Crisp back-view & front-view pro team typography
    g.fillStyle = '#0f172a'; g.font = '900 42px Inter, sans-serif'; g.textAlign = 'center';
    g.fillText('KOR', 128, 285); g.fillText('KOR', 384, 285);
    g.fillStyle = '#2563eb'; g.font = '900 76px Inter, sans-serif';
    g.fillText('01', 128, 370); g.fillText('01', 384, 370);
  } else {
    // 2P Pro Obsidian-Navy & Rose-Gold Badminton Jersey (sharp contrast across the net!)
    g.fillStyle = '#0f172a'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#ec4899';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 0); g.lineTo(512, 108); g.lineTo(256, 168); g.lineTo(0, 108); g.closePath(); g.fill();
    g.fillStyle = '#38bdf8';
    g.beginPath(); g.moveTo(0, 108); g.lineTo(256, 168); g.lineTo(512, 108); g.lineTo(512, 130); g.lineTo(256, 190); g.lineTo(0, 130); g.closePath(); g.fill();
    g.fillStyle = '#f8fafc'; g.font = '900 40px Inter, sans-serif'; g.textAlign = 'center';
    g.fillText('ACE', 128, 285); g.fillText('ACE', 384, 285);
    g.fillStyle = '#facc15'; g.font = '900 72px Inter, sans-serif';
    g.fillText('07', 128, 368); g.fillText('07', 384, 368);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTaperedLimbGeo(rTop, rMid, rBot, length, segs = 18) {
  const pts = [
    new THREE.Vector2(rBot * 0.72, -length),
    new THREE.Vector2(rBot, -length * 0.92),
    new THREE.Vector2(rMid, -length * 0.42),
    new THREE.Vector2(rTop, -length * 0.08),
    new THREE.Vector2(rTop * 0.78, 0),
  ];
  return new THREE.LatheGeometry(pts, segs);
}



function createHumanAthleteRig(isFemale) {
  const root = new THREE.Group();
  // Crisp Stylized Cel-Toon Materials (Brawl Stars × Mario Tennis Aces aesthetic!)
  const skinMat   = new THREE.MeshStandardMaterial({ color: isFemale ? 0xffdfc8 : 0xffd4b4, emissive: 0x522914, emissiveIntensity: 0.18, roughness: 0.55, metalness: 0.0, envMapIntensity: 0.38 });
  const inkOutlineMat = new THREE.MeshBasicMaterial({ color: 0x0b1120, side: THREE.BackSide });
  const addBrawlOutline = (mesh, pad = 1.045) => {
    const om = new THREE.Mesh(mesh.geometry, inkOutlineMat);
    om.scale.setScalar(pad);
    mesh.add(om);
    return om;
  };
  if (!window._sharedHairBumpTex) {
    const hbc = document.createElement('canvas'); hbc.width = 256; hbc.height = 128;
    const hbg = hbc.getContext('2d');
    hbg.fillStyle = '#808080'; hbg.fillRect(0, 0, 256, 128);
    for (let hx = 0; hx < 256; hx += 4) {
      const v = 105 + Math.round(Math.sin(hx * 0.55) * 35 + Math.cos(hx * 1.3) * 16);
      hbg.fillStyle = `rgb(${v},${v},${v})`;
      hbg.fillRect(hx, 0, 3, 128);
    }
    const hbt = new THREE.CanvasTexture(hbc);
    hbt.wrapS = THREE.RepeatWrapping; hbt.wrapT = THREE.RepeatWrapping; hbt.repeat.set(3, 1);
    window._sharedHairBumpTex = hbt;
  }
  const hairMat   = new THREE.MeshStandardMaterial({ color: isFemale ? 0xf43f5e : 0xf97316, bumpMap: window._sharedHairBumpTex, bumpScale: 0.012, roughness: 0.36, metalness: 0.10, envMapIntensity: 0.65 });
  // Procedural Shared Woven Fabric BumpMap (gives real cloth micro-weave & soft folds under stadium lighting!)
  if (!window._sharedFabricBumpTex) {
    const bc = document.createElement('canvas'); bc.width = 256; bc.height = 256;
    const bg = bc.getContext('2d');
    bg.fillStyle = '#808080'; bg.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const v = ((x + y) % 8 === 0) ? 148 : 110;
        bg.fillStyle = `rgb(${v},${v},${v})`;
        bg.fillRect(x, y, 2, 2);
      }
    }
    // Subtle vertical cloth drape ridges
    for (let x = 0; x < 256; x += 32) {
      const grd = bg.createLinearGradient(x, 0, x + 32, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0.06)');
      grd.addColorStop(0.5, 'rgba(0,0,0,0.06)');
      grd.addColorStop(1, 'rgba(255,255,255,0.06)');
      bg.fillStyle = grd; bg.fillRect(x, 0, 32, 256);
    }
    const btex = new THREE.CanvasTexture(bc);
    btex.wrapS = THREE.RepeatWrapping; btex.wrapT = THREE.RepeatWrapping; btex.repeat.set(3, 3);
    window._sharedFabricBumpTex = btex;
  }
  const fabBump = window._sharedFabricBumpTex;
  const jerseyTex = makeJerseyTexture(isFemale);
  // Soft Matte Fabric PBR Materials for ALL clothing (replaces flat plastic toon look with real tailored cloth depth!)
  const topMat    = new THREE.MeshStandardMaterial({ map: jerseyTex, bumpMap: fabBump, bumpScale: 0.008, roughness: 0.80, metalness: 0.04, envMapIntensity: 0.42 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0x0f172a : 0xf8fafc, bumpMap: fabBump, bumpScale: 0.007, roughness: 0.82, metalness: 0.04, envMapIntensity: 0.38 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0x1e293b : 0x1d4ed8, bumpMap: fabBump, bumpScale: 0.009, roughness: 0.84, metalness: 0.03, envMapIntensity: 0.35 });
  const trimMat   = new THREE.MeshStandardMaterial({ color: isFemale ? 0xfacc15 : 0xf97316, roughness: 0.58, metalness: 0.14, envMapIntensity: 0.55 });
  const bandMat   = new THREE.MeshStandardMaterial({ color: isFemale ? 0xf8fafc : 0x1d4ed8, bumpMap: fabBump, bumpScale: 0.006, roughness: 0.85, metalness: 0.02, envMapIntensity: 0.35 });
  const shoeMat   = new THREE.MeshStandardMaterial({ color: isFemale ? 0xf43f5e : 0x2563eb, roughness: 0.48, metalness: 0.12, envMapIntensity: 0.60 });
  const soleMat   = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonRamp });
  const gumMat    = new THREE.MeshToonMaterial({ color: 0xd97706, gradientMap: toonRamp });
  const whiteMat  = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonRamp });

  // Visual-only stature difference (ZERO effect on gameplay hitbox, speed, or reach!)
  root.scale.set(isFemale ? 0.96 : 1.03, isFemale ? 0.96 : 1.02, isFemale ? 0.96 : 1.03);

  // 5.3-HEAD ATHLETIC PROPORTIONS (Male: broad V-taper athletic build / Female: sleek tapered hourglass build)
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.78;
  root.add(pelvis);

  let skirtMesh = null;
  const hipPts = isFemale
    ? [new THREE.Vector2(0.168, -0.11), new THREE.Vector2(0.192, 0.01), new THREE.Vector2(0.152, 0.12)]
    : [new THREE.Vector2(0.166, -0.11), new THREE.Vector2(0.174, 0.02), new THREE.Vector2(0.162, 0.12)];
  const hipMesh = new THREE.Mesh(new THREE.LatheGeometry(hipPts, 24), shortsMat);
  hipMesh.scale.set(isFemale ? 0.96 : 0.90, 1.0, isFemale ? 0.80 : 0.74); hipMesh.castShadow = true; pelvis.add(hipMesh);

  // Dynamic Pleated Badminton Skort for Female athletes (sways with movement via skirtMesh!)
  if (isFemale) {
    const skPts = [new THREE.Vector2(0.232, -0.17), new THREE.Vector2(0.200, -0.05), new THREE.Vector2(0.160, 0.09)];
    skirtMesh = new THREE.Mesh(new THREE.LatheGeometry(skPts, 24), shortsMat);
    skirtMesh.scale.set(1.04, 1.0, 0.90); skirtMesh.position.y = 0.01; skirtMesh.castShadow = true;
    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.230, 0.010, 8, 24), trimMat);
    hemRing.rotation.x = Math.PI / 2; hemRing.scale.set(1.04, 0.90, 1.0); hemRing.position.y = -0.165;
    skirtMesh.add(hemRing);
    pelvis.add(skirtMesh);
  }

  const innerShadowMat = new THREE.MeshBasicMaterial({ color: 0x070b14, side: THREE.DoubleSide });

  // Waist inner core (uses shortsMat so topMat NEVER double-prints!)
  const waist = new THREE.Group(); waist.position.y = 0.09; pelvis.add(waist);
  const waistMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.116 : 0.146, isFemale ? 0.136 : 0.152, 0.18, 18),
    shortsMat
  );
  waistMesh.position.y = 0.06; waistMesh.scale.set(isFemale ? 0.86 : 0.92, 1.0, isFemale ? 0.68 : 0.74); waist.add(waistMesh);

  // ONE SINGLE UNIFIED SEAMLESS 3D SHIRT SHELL (collar y=+0.348 all the way down to overhanging hem y=-0.275!)
  // Continuous 0..1 vertical UV -> Gradients, Back Court Print, Mascot & Logos render ONCE with ZERO vertical repeat!
  const spine = new THREE.Group(); spine.position.y = 0.17; waist.add(spine);
  const chestPts = isFemale ? [
    new THREE.Vector2(0.206, -0.265),
    new THREE.Vector2(0.184, -0.15),
    new THREE.Vector2(0.164, -0.025),
    new THREE.Vector2(0.208, 0.125),
    new THREE.Vector2(0.198, 0.245),
    new THREE.Vector2(0.158, 0.318),
    new THREE.Vector2(0.078, 0.348),
  ] : [
    new THREE.Vector2(0.216, -0.265),
    new THREE.Vector2(0.208, -0.15),
    new THREE.Vector2(0.204, -0.02),
    new THREE.Vector2(0.242, 0.13),
    new THREE.Vector2(0.264, 0.245),
    new THREE.Vector2(0.208, 0.318),
    new THREE.Vector2(0.094, 0.348),
  ];
  const chestMesh = new THREE.Mesh(new THREE.LatheGeometry(chestPts, 28, -Math.PI / 2, Math.PI * 2), topMat);
  chestMesh.scale.set(isFemale ? 0.96 : 1.04, 0.98, isFemale ? 0.86 : 0.88); chestMesh.castShadow = true; spine.add(chestMesh); addBrawlOutline(chestMesh, 1.032);
  // Hollow dark underside inside overhanging bottom shirt hem + crisp 3D hem stitch lip
  const hemRad = isFemale ? 0.203 : 0.213;
  const hemShadow = new THREE.Mesh(new THREE.CircleGeometry(hemRad - 0.002, 24), innerShadowMat);
  hemShadow.rotation.x = Math.PI / 2; hemShadow.position.y = -0.263; chestMesh.add(hemShadow);
  const hemLip = new THREE.Mesh(new THREE.TorusGeometry(hemRad, 0.007, 8, 28), trimMat);
  hemLip.rotation.x = Math.PI / 2; hemLip.position.y = -0.262; chestMesh.add(hemLip);

  // Raised 3D Rib-Knit Collar Ring
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.082 : 0.098, 0.019, 10, 24), trimMat);
  collarRing.rotation.x = Math.PI / 2; collarRing.position.y = 0.335; spine.add(collarRing);

  // Real 3D Half-Zip Anorak Sculpted Geometry (Stand-Up High Collar + 3D Zip Pull + Front Kangaroo Pouch — toggled for Anorak!)
  const anorakGroup = new THREE.Group();
  const anorakCollar = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.086 : 0.100, isFemale ? 0.096 : 0.110, 0.082, 20, 1, true), trimMat);
  anorakCollar.position.y = 0.365; anorakGroup.add(anorakCollar);
  const anorakZipTrack = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.17, 0.014), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
  anorakZipTrack.position.set(0, 0.255, isFemale ? 0.184 : 0.216); anorakGroup.add(anorakZipTrack);
  const anorakZipPull = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.018), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 }));
  anorakZipPull.position.set(0, 0.175, isFemale ? 0.191 : 0.223); anorakGroup.add(anorakZipPull);
  const anorakPocket = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.19 : 0.23, 0.105, 0.036), sleeveMat);
  anorakPocket.position.set(0, -0.02, isFemale ? 0.156 : 0.184); anorakPocket.castShadow = true; anorakGroup.add(anorakPocket);
  anorakGroup.visible = false;
  spine.add(anorakGroup);

  // Real 3D Streetwear Hoodie Geometry (Draped Back Hood + Twin Drawstrings + Front Kangaroo Pocket!)
  const hoodieGroup = new THREE.Group();
  const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.132 : 0.146, 18, 14), sleeveMat);
  hoodBack.scale.set(1.12, 0.72, 0.88);
  hoodBack.position.set(0, 0.345, -0.105);
  hoodBack.rotation.x = 0.25;
  hoodBack.castShadow = true;
  hoodieGroup.add(hoodBack);
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.094 : 0.106, 0.022, 10, 20), sleeveMat);
  hoodRim.rotation.x = Math.PI / 2 - 0.18;
  hoodRim.position.set(0, 0.345, -0.015);
  hoodieGroup.add(hoodRim);
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const agletMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 });
  [-0.036, 0.036].forEach((cx) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.145, 8), cordMat);
    cord.position.set(cx, 0.245, isFemale ? 0.186 : 0.214);
    cord.rotation.z = cx < 0 ? 0.08 : -0.08;
    hoodieGroup.add(cord);
    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.022, 8), agletMat);
    aglet.position.set(cx * 1.12, 0.168, isFemale ? 0.188 : 0.216);
    hoodieGroup.add(aglet);
  });
  const hoodiePocket = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.20 : 0.24, 0.115, 0.038), sleeveMat);
  hoodiePocket.position.set(0, -0.06, isFemale ? 0.158 : 0.184);
  hoodiePocket.castShadow = true;
  hoodieGroup.add(hoodiePocket);
  hoodieGroup.visible = false;
  spine.add(hoodieGroup);

  // LEGENDARY 3D STORY-EXCLUSIVE PRESTIGE ORNAMENTS (Makes 12★ & 36★ Story Skins unmistakably superior to Shop items!)
  const storyGoldGroup = new THREE.Group();
  const goldMetalMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xd97706, emissiveIntensity: 0.42, metalness: 0.85, roughness: 0.18 });
  const goldGlowMat  = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.88 });
  // Sculpted 3D 24K Gold Metallic Shoulder Epaulettes
  [-1, 1].forEach((s) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.022, 0.088), goldMetalMat);
    ep.position.set(s * (isFemale ? 0.175 : 0.215), 0.302, 0.0);
    ep.rotation.z = -s * 0.22;
    storyGoldGroup.add(ep);
  });
  // Glowing 24K Gold Championship Chest Medallion + Radiant Hem Aura Ring
  const chestMedal = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), goldMetalMat);
  chestMedal.scale.set(1.0, 1.25, 0.42);
  chestMedal.position.set(0, 0.165, isFemale ? 0.192 : 0.225);
  storyGoldGroup.add(chestMedal);
  const goldHemAura = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.215 : 0.228, 0.011, 8, 32), goldGlowMat);
  goldHemAura.rotation.x = Math.PI / 2;
  goldHemAura.position.y = -0.258;
  storyGoldGroup.add(goldHemAura);
  storyGoldGroup.visible = false;
  spine.add(storyGoldGroup);

  const storyKorGroup = new THREE.Group();
  const korMetalMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, metalness: 0.72, roughness: 0.22 });
  const korRedMat   = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.32, metalness: 0.65, roughness: 0.24 });
  [-1, 1].forEach((s) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.016, 0.068), s < 0 ? korRedMat : korMetalMat);
    bar.position.set(s * (isFemale ? 0.172 : 0.210), 0.300, 0.0);
    bar.rotation.z = -s * 0.22;
    storyKorGroup.add(bar);
  });
  const korCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 16), goldMetalMat);
  korCrest.rotation.x = Math.PI / 2;
  korCrest.position.set(-0.072, 0.185, isFemale ? 0.186 : 0.216);
  storyKorGroup.add(korCrest);
  storyKorGroup.visible = false;
  spine.add(storyKorGroup);

  // Neck & Refined 5.3-Head Expressive Sports Athlete Head (Male: thicker neck & defined jaw / Female: slender neck & V-line oval face)
  const neck = new THREE.Group(); neck.position.y = 0.34; spine.add(neck);
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.044 : 0.060, isFemale ? 0.054 : 0.072, isFemale ? 0.115 : 0.11, 16),
    skinMat
  );
  neckMesh.position.y = 0.04; neck.add(neckMesh);

  const head = new THREE.Group(); head.position.y = 0.242; head.scale.set(1.02, 1.02, 1.02); neck.add(head);
  // Distinct Sculpted Head Silhouette via LatheGeometry (Male: sharper athletic jaw / Female: soft slim V-line chin)
  const headPts = isFemale ? [
    new THREE.Vector2(0.001, -0.184),
    new THREE.Vector2(0.062, -0.166),
    new THREE.Vector2(0.118, -0.124),
    new THREE.Vector2(0.162, -0.058),
    new THREE.Vector2(0.182,  0.012),
    new THREE.Vector2(0.184,  0.078),
    new THREE.Vector2(0.166,  0.136),
    new THREE.Vector2(0.114,  0.178),
    new THREE.Vector2(0.001,  0.194),
  ] : [
    new THREE.Vector2(0.001, -0.194),
    new THREE.Vector2(0.088, -0.178),
    new THREE.Vector2(0.152, -0.132),
    new THREE.Vector2(0.178, -0.062),
    new THREE.Vector2(0.188,  0.015),
    new THREE.Vector2(0.189,  0.082),
    new THREE.Vector2(0.172,  0.140),
    new THREE.Vector2(0.120,  0.182),
    new THREE.Vector2(0.001,  0.198),
  ];
  // Sculpted Brawl Stars Head Silhouette (warm studio-lit skin + crisp dark cartoon ink outline!)
  const headGeo = new THREE.SphereGeometry(0.196, 36, 28);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let hx = hPos.getX(i), hy = hPos.getY(i), hz = hPos.getZ(i);
    if (hy < -0.02) {
      const chinT = Math.min(1, (-hy - 0.02) / 0.17);
      const taper = 1 - chinT * (isFemale ? 0.22 : 0.15);
      hx *= taper;
      hz *= (1 - chinT * 0.10);
      hy -= chinT * 0.014;
    }
    hPos.setXYZ(i, hx, hy, hz);
  }
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(isFemale ? 0.96 : 1.01, isFemale ? 1.00 : 1.03, isFemale ? 0.96 : 0.98);
  headMesh.castShadow = true; head.add(headMesh);
  addBrawlOutline(headMesh, 1.036);

  // HIGH-CRAFT 3D SCULPTED EXPRESSIVE FACE (Upgraded 8322.jpg style: glossy gradient irises, curved 3D lashes, smooth capsule brows, cute 3D nose & bright grin!)
  const faceGrp = new THREE.Group();
  faceGrp.position.set(0, -0.004, isFemale ? -0.002 : 0.004);
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat  = new THREE.MeshBasicMaterial({ color: 0x090d16 });
  const browMat   = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 });
  const blushMat  = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: isFemale ? 0.36 : 0.16 });

  // Glossy radial-gradient anime iris texture for real depth inside 3D eyes!
  const irisC = document.createElement('canvas'); irisC.width = 64; irisC.height = 64;
  const irisG = irisC.getContext('2d');
  const ig = irisG.createRadialGradient(32, 36, 4, 32, 32, 30);
  if (isFemale) { ig.addColorStop(0, '#60a5fa'); ig.addColorStop(0.55, '#2563eb'); ig.addColorStop(1, '#1e1b4b'); }
  else          { ig.addColorStop(0, '#d97706'); ig.addColorStop(0.55, '#78350f'); ig.addColorStop(1, '#1c1917'); }
  irisG.fillStyle = ig; irisG.fillRect(0, 0, 64, 64);
  const irisTex = new THREE.CanvasTexture(irisC); irisTex.colorSpace = THREE.SRGBColorSpace;
  const irisMat = new THREE.MeshBasicMaterial({ map: irisTex });

  [-1, 1].forEach((s) => {
    const ex = s * (isFemale ? 0.064 : 0.068);
    const ey = 0.008;
    // Crisp 3D white eye sclera with dark cartoon eye-rim
    const eyeRim = new THREE.Mesh(new THREE.SphereGeometry(0.039, 16, 12), pupilMat);
    eyeRim.scale.set(isFemale ? 1.12 : 1.08, isFemale ? 1.20 : 1.04, 0.36);
    eyeRim.position.set(ex, ey, 0.166);
    faceGrp.add(eyeRim);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), scleraMat);
    sclera.scale.set(isFemale ? 1.10 : 1.06, isFemale ? 1.18 : 1.02, 0.42);
    sclera.position.set(ex, ey, 0.169);
    faceGrp.add(sclera);

    // Rich glossy gradient 3D iris
    const iris = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.026 : 0.0245, 16, 12), irisMat);
    iris.scale.set(1.0, isFemale ? 1.15 : 1.04, 0.42);
    iris.position.set(ex * 0.97, ey, 0.177);
    faceGrp.add(iris);

    // Deep glossy pupil
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.0135 : 0.013, 12, 10), pupilMat);
    pupil.scale.set(1.0, 1.08, 0.45);
    pupil.position.set(ex * 0.97, ey, 0.183);
    faceGrp.add(pupil);

    // Sparkling twin anime catchlights
    const catchL = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.0088 : 0.0078, 8, 8), scleraMat);
    catchL.position.set(ex - 0.009, ey + 0.012, 0.188);
    faceGrp.add(catchL);
    const catchS = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.0044 : 0.0038, 8, 8), scleraMat);
    catchS.position.set(ex + 0.009, ey - 0.009, 0.187);
    faceGrp.add(catchS);

    // Smooth curved 3D upper eyelash arc (replaces flat boxy bar!)
    const lashArc = new THREE.Mesh(
      new THREE.TorusGeometry(isFemale ? 0.038 : 0.036, isFemale ? 0.0058 : 0.0052, 8, 16, Math.PI * 0.82),
      browMat
    );
    lashArc.position.set(ex, ey + 0.004, 0.176);
    lashArc.rotation.z = Math.PI * 0.09 - s * (isFemale ? 0.04 : 0.08);
    faceGrp.add(lashArc);
    if (isFemale) {
      const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.016, 6, 8), browMat);
      wing.position.set(ex + s * 0.040, ey + 0.022, 0.171);
      wing.rotation.z = -s * 0.95;
      faceGrp.add(wing);
    }

    // Smooth sculpted 3D capsule eyebrows (replaces stiff rectangular LEGO blocks!)
    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.0058 : 0.0092, isFemale ? 0.046 : 0.052, 8, 12),
      browMat
    );
    brow.position.set(ex, isFemale ? 0.068 : 0.064, 0.171);
    brow.rotation.z = Math.PI / 2 + (isFemale ? s * 0.08 : -s * 0.16);
    faceGrp.add(brow);

    // Soft warm cheek blush
    const blush = new THREE.Mesh(new THREE.CircleGeometry(isFemale ? 0.028 : 0.022, 14), blushMat);
    blush.position.set(s * (isFemale ? 0.096 : 0.104), -0.030, 0.156);
    blush.rotation.y = s * 0.45;
    faceGrp.add(blush);
  });

  // Softly sculpted cute 3D nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.0135 : 0.0165, 12, 10), skinMat);
  nose.scale.set(0.85, 1.05, 0.82);
  nose.position.set(0, -0.020, 0.186);
  faceGrp.add(nose);

  // Cheerful 3D Bright Smile with clean white teeth crescent (upgraded 8322.jpg smile!)
  const mouthGrp = new THREE.Group();
  mouthGrp.position.set(0, isFemale ? -0.054 : -0.058, 0.174);
  const mouthBg = new THREE.Mesh(
    new THREE.CircleGeometry(isFemale ? 0.027 : 0.032, 18, Math.PI, Math.PI),
    new THREE.MeshBasicMaterial({ color: isFemale ? 0xe11d48 : 0x991b1b })
  );
  mouthBg.scale.set(1.24, 0.86, 1);
  mouthGrp.add(mouthBg);
  const teeth = new THREE.Mesh(
    new THREE.CircleGeometry(isFemale ? 0.023 : 0.028, 18, Math.PI, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  teeth.scale.set(1.16, 0.44, 1);
  teeth.position.set(0, 0.001, 0.003);
  mouthGrp.add(teeth);
  faceGrp.add(mouthGrp);
  head.add(faceGrp);

  // Athletic sculpted ears (positioned cleanly on male vs female head width)
  const earX = isFemale ? 0.168 : 0.184;
  [-earX, earX].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.032 : 0.037, 12, 10), skinMat);
    ear.scale.set(0.50, 1.08, 0.82); ear.position.set(ex, -0.01, -0.005); head.add(ear);
  });

  // (Protruding 3D face features replaced cleanly by High-Res Painted Face Texture above!)

  // ==================== UNIFIED SCULPTED 3D HAIR SHELL ENGINE (Nintendo Switch Sports / Animal Crossing Clean Mesh!) ====================
  // Builds ONE continuous, smoothly shaded, vertex-sculpted 3D hair shell per style (ZERO glued-on sausages, ZERO horns, ZERO skin clipping!)
  function buildSculptedHairMesh(style) {
    // VISUALLY VERIFIED Dramatically Distinct 11-Style Brawl Stars Hair Engine (with UVs for Anime Gloss Halo Texture!)
    const nu = 44, nv = 22;
    const wX = isFemale ? 0.97 : 1.015;
    const wZ = isFemale ? 1.00 : 1.025;
    const isLong = (style === 'bob' || style === 'hime' || style === 'hippie');
    const isMid  = (style === 'wolf' || style === 'leaf');

    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iv = 0; iv <= nv; iv++) {
      const t = iv / nv;
      const poleS = Math.sin(t * Math.PI);
      for (let iu = 0; iu <= nu; iu++) {
        const u = iu / nu;
        const az = -Math.PI + (Math.PI * 2) * u;
        const nzDir = Math.cos(az);

        let frontCut = 0.36;
        if (style === 'twoblock') {
          const part = Math.exp(-Math.pow((az - 0.36) / 0.22, 2)) * 0.16;
          frontCut = 0.36 + part;
        } else if (style === 'comma') {
          const arch = Math.exp(-Math.pow((az - 0.12) / 0.32, 2)) * 0.24;
          frontCut = 0.35 + arch;
        } else if (style === 'ponytail') {
          frontCut = 0.42 - Math.pow(Math.min(1, Math.abs(az) / 1.2), 2) * 0.08;
        } else if (style === 'bob') {
          frontCut = 0.34 + Math.cos(az * 2.0) * 0.015;
        } else if (style === 'guile') {
          frontCut = az < 0.08 ? 0.58 : 0.34;
        } else if (style === 'pomade') {
          frontCut = 0.58 - Math.abs(az) * 0.04;
        } else if (style === 'leaf') {
          frontCut = 0.36 + Math.exp(-Math.pow(az / 0.32, 2)) * 0.24;
        } else if (style === 'hime') {
          frontCut = 0.33;
        } else if (style === 'hippie') {
          frontCut = 0.35 + Math.sin(az * 7.0) * 0.03;
        } else {
          frontCut = 0.36 + Math.sin(az * 6.0) * 0.03;
        }

        const fw = Math.max(0, Math.min(1, (nzDir + 0.18) / 0.62));
        const backCut = isLong ? -0.86 : (isMid ? -0.68 : (style === 'pomade' ? -0.26 : -0.34));
        let minNy = backCut * (1 - fw) + frontCut * fw;

        const earF = Math.exp(-Math.pow((Math.abs(az) - 1.42) / 0.28, 2));
        if (isLong) minNy -= earF * 0.24;
        else if (isMid) minNy -= earF * 0.22;
        else if (style !== 'pomade') minNy -= earF * 0.12;

        const ny = 1.0 * (1 - t) + minNy * t;
        const horiz = Math.sqrt(Math.max(1e-5, 1 - ny * ny));

        let rad = 0.230 + 0.022 * poleS;
        let yLift = 0.0;

        if (style === 'pomade') {
          // Tall sculpted Colt-style swept-back pompadour crest + super tight faded sides!
          const sideFade = Math.exp(-Math.pow((Math.abs(az) - 1.55) / 0.55, 2));
          rad -= sideFade * 0.022 * poleS;
          if (ny > 0.25) {
            yLift += Math.pow(ny - 0.25, 1.3) * 0.115 * (0.5 + 0.5 * Math.max(0, nzDir));
            rad += (ny - 0.25) * 0.032 * poleS;
          }
        } else if (style === 'leaf') {
          // Vince-style dramatic flared side-wing curtain silhouette!
          const wing = Math.exp(-Math.pow((Math.abs(az) - 1.25) / 0.45, 2));
          rad += wing * 0.068 * Math.sin(t * Math.PI * 0.85);
          yLift += (1 - t) * 0.025;
        } else if (style === 'bob') {
          // Wide lush C-curl bell bob flaring around cheeks & tucking under chin!
          if (nzDir < 0.35) rad += 0.058 * Math.sin(t * Math.PI * 0.82) * (1 - fw * 0.7);
        } else if (style === 'hippie') {
          // Big bouncy wavy perm cloud silhouette!
          rad += 0.052 * poleS + Math.sin(t * 15 + az * 7) * 0.024 * poleS;
          yLift += (1 - t) * 0.035;
        } else if (style === 'hime') {
          rad += 0.026 * poleS;
        } else if (style === 'wolf') {
          rad += Math.sin(az * 9.0) * 0.012 * poleS;
          if (nzDir < -0.1 && ny < 0.0) rad += (-ny) * 0.085;
        } else if (style === 'guile') {
          if (az < 0.1) rad -= 0.014 * poleS;
          else { rad += 0.038 * poleS; yLift += (1 - t) * 0.035; }
        } else if (style === 'twoblock') {
          if (ny < 0.25) rad -= 0.015 * poleS;
          else { rad += (ny - 0.25) * 0.042 * poleS; yLift += (ny - 0.25) * 0.028; }
        }

        const x = Math.sin(az) * horiz * rad * wX;
        let y = ny * rad * 1.06 + 0.018 + yLift;
        const z = Math.cos(az) * horiz * rad * wZ - 0.006;
        if (style === 'hime' && nzDir < -0.10 && ny < -0.18) y -= (-ny - 0.18) * 0.24;
        if (style === 'wolf' && nzDir < -0.25 && ny < -0.20) y -= (-ny - 0.20) * 0.12;
        positions.push(x, y, z);
        uvs.push(u, 1 - t);
      }
    }

    const stride = nu + 1;
    for (let iv = 0; iv < nv; iv++) {
      for (let iu = 0; iu < nu; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = (iv + 1) * stride + iu;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    hairMat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(g, hairMat);
    mesh.castShadow = true;
    addBrawlOutline(mesh, 1.038);
    return mesh;
  }

  // Lightweight dummy refs for 'bald' compatibility (all styles now use their own unified sculpted shell!)
  const hairCap = new THREE.Group(); head.add(hairCap);
  const backHair = new THREE.Group(); head.add(backHair);

  // Sculpted Wide Contoured 3D Fabric Sports Headband (real wide wrap contoured to forehead!)
  const hbPts = [
    new THREE.Vector2(0.224, -0.036),
    new THREE.Vector2(0.246, -0.016),
    new THREE.Vector2(0.248,  0.006),
    new THREE.Vector2(0.242,  0.026),
    new THREE.Vector2(0.222,  0.040),
  ];
  const headBand = new THREE.Mesh(new THREE.LatheGeometry(hbPts, 32, -Math.PI / 2, Math.PI * 2), bandMat);
  headBand.rotation.x = -0.20;
  headBand.position.set(0, 0.098, -0.006);
  headBand.scale.set(isFemale ? 0.97 : 1.01, 0.90, isFemale ? 1.00 : 1.02);
  headBand.castShadow = true;
  head.add(headBand);
  const hbBadge = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.020, 0.010), new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.25 }));
  hbBadge.position.set(0, 0.102, isFemale ? 0.242 : 0.247); hbBadge.rotation.x = -0.20; head.add(hbBadge);

  // 11 SELECTABLE STYLISH 3D HAIRSTYLES
  const hairStyles = {};
  let ponytail1 = null, ponytail2 = null, headbandTails = [];

  // Trailing headband ribbons pivoted at knot
  [-0.024, 0.024].forEach((bx, bi) => {
    const pivot = new THREE.Group();
    pivot.position.set(bx, 0.055, -0.194);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.15, 0.008), trimMat);
    tail.position.set(0, -0.075, -0.01);
    tail.rotation.set(0.28, 0, bi === 0 ? 0.16 : -0.16);
    pivot.add(tail); head.add(pivot); headbandTails.push(pivot);
  });

  // Build all 11 clean, unified sculpted 3D hairstyles (ZERO glued-on capsules/horns!)
  const styleIds = ['twoblock', 'comma', 'bob', 'ponytail', 'wolf', 'leaf', 'guile', 'hippie', 'hime', 'pomade', 'bald'];
  styleIds.forEach((sid) => {
    const grp = new THREE.Group();
    if (sid === 'bald') {
      const domeShine = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 }));
      domeShine.scale.set(1.2, 0.55, 0.85); domeShine.position.set(0.055, 0.168, 0.072); grp.add(domeShine);
    } else {
      grp.add(buildSculptedHairMesh(sid));
      if (sid === 'ponytail') {
        const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.014, 8, 16), trimMat);
        hairTie.position.set(0, 0.095, -0.198); grp.add(hairTie);
        ponytail1 = new THREE.Group(); ponytail1.position.set(0, 0.095, -0.204); grp.add(ponytail1);
        const ptUpper = new THREE.Mesh(createTaperedLimbGeo(0.055, 0.068, 0.044, 0.22, 14), hairMat);
        ptUpper.rotation.x = 0.52; ptUpper.castShadow = true; ponytail1.add(ptUpper);
        ponytail2 = new THREE.Group(); ponytail2.position.set(0, -0.18, -0.10); ponytail1.add(ponytail2);
        const ptLower = new THREE.Mesh(createTaperedLimbGeo(0.046, 0.038, 0.012, 0.20, 12), hairMat);
        ptLower.rotation.x = 0.25; ptLower.castShadow = true; ponytail2.add(ptLower);
      }
    }
    head.add(grp);
    hairStyles[sid] = grp;
  });

  // Initialize default hairstyle visibility based on gender
  const defHairId = isFemale ? 'ponytail' : 'twoblock';
  Object.entries(hairStyles).forEach(([k, grp]) => { grp.visible = (k === defHairId); });

  // Arms (Clavicle -> Shoulder -> Elbow -> Wrist — Male: broader shoulders & muscular arms / Female: sleek narrow shoulders & slender arms)
  function makeArm(isRacketArm) {
    const side = isRacketArm ? -1 : 1; // Facing +Z: anatomical RIGHT is -X, LEFT is +X!
    const armR = isFemale ? 0.040 : 0.052;
    const foreR = isFemale ? 0.033 : 0.043;
    const clavicle = new THREE.Group();
    clavicle.position.set(side * (isFemale ? 0.050 : 0.072), 0.28, 0);
    spine.add(clavicle);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isFemale ? 0.132 : 0.162), -0.01, 0);
    clavicle.add(shoulder);

    // Real 3D Open-Bell Flared Fabric Sleeve (wider opening than skin arm + dark hollow shadow rim!)
    const slTopR = isFemale ? 0.062 : 0.076;
    const slBotR = isFemale ? 0.078 : 0.094;
    const sleeveGrp = new THREE.Group();
    const sleeveCap = new THREE.Mesh(new THREE.SphereGeometry(slTopR * 0.94, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), sleeveMat);
    sleeveCap.scale.set(1.0, 0.72, 1.0); sleeveCap.position.y = 0.002; sleeveGrp.add(sleeveCap);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(slTopR, slBotR, isFemale ? 0.155 : 0.170, 18, 1, false), sleeveMat);
    sleeve.position.y = -0.065; sleeve.castShadow = true; sleeveGrp.add(sleeve);
    const sleeveHole = new THREE.Mesh(new THREE.CircleGeometry(slBotR - 0.003, 18), innerShadowMat);
    sleeveHole.rotation.x = Math.PI / 2; sleeveHole.position.y = isFemale ? -0.141 : -0.149; sleeveGrp.add(sleeveHole);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(slBotR - 0.001, 0.0075, 8, 18), trimMat);
    cuff.rotation.x = Math.PI / 2; cuff.position.y = isFemale ? -0.141 : -0.149; sleeveGrp.add(cuff);
    shoulder.add(sleeveGrp);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(armR, 0.16, 8, 16), skinMat);
    upperArm.position.y = -0.12; upperArm.castShadow = true; shoulder.add(upperArm);

    const elbow = new THREE.Group(); elbow.position.y = -0.235; shoulder.add(elbow);
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(foreR * 1.04, 12, 10), skinMat);
    elbowCap.castShadow = true; elbow.add(elbowCap);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(foreR, 0.15, 8, 16), skinMat);
    forearm.position.y = -0.105; forearm.scale.set(0.95, 1.0, 0.95); forearm.castShadow = true; elbow.add(forearm);

    const wbMat = new THREE.MeshToonMaterial({ color: isFemale ? 0xf8fafc : 0x1d4ed8, gradientMap: toonRamp });
    const wb = new THREE.Mesh(new THREE.CylinderGeometry(foreR + 0.003, foreR + 0.001, 0.064, 14), wbMat);
    wb.position.y = -0.175; wb.visible = isRacketArm; elbow.add(wb);
    // 3D Athletic Compression Arm Sleeve (fitted cleanly to male vs female arm radius!)
    const armSleeveMat = new THREE.MeshToonMaterial({ color: 0x111827, gradientMap: toonRamp });
    const armSleeveAccentMat = new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: toonRamp });
    const armSleeveUpper = new THREE.Mesh(new THREE.CapsuleGeometry(armR + 0.0035, 0.145, 8, 16), armSleeveMat);
    armSleeveUpper.position.y = -0.135; armSleeveUpper.visible = false; shoulder.add(armSleeveUpper);
    const armSleeveGrip = new THREE.Mesh(new THREE.TorusGeometry(armR + 0.0045, 0.0055, 8, 16), armSleeveAccentMat);
    armSleeveGrip.rotation.x = Math.PI / 2; armSleeveGrip.position.y = -0.068; armSleeveGrip.visible = false; shoulder.add(armSleeveGrip);
    const armSleeveFore = new THREE.Mesh(new THREE.CapsuleGeometry(foreR + 0.0035, 0.135, 8, 16), armSleeveMat);
    armSleeveFore.position.y = -0.095; armSleeveFore.visible = false; elbow.add(armSleeveFore);
    const armSleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(foreR + 0.0045, 0.005, 8, 16), armSleeveAccentMat);
    armSleeveCuff.rotation.x = Math.PI / 2; armSleeveCuff.position.y = -0.165; armSleeveCuff.visible = false; elbow.add(armSleeveCuff);

    const wrist = new THREE.Group(); wrist.position.y = -0.22; elbow.add(wrist);
    wrist.add(new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.040 : 0.048, 14, 12), skinMat));

    let racket = null;
    if (isRacketArm) {
      racket = createRacket3D(isFemale ? RACKETS.arc11pro : RACKETS.bs12);
      racket.rotation.x = Math.PI * 0.48;
      wrist.add(racket);
    }
    // Real 3D Long Sleeve Lower Arm + Ribbed Wrist Cuff (toggled for Hoodies, Sweatshirts & Track Jackets!)
    const longSleeveUpper = new THREE.Mesh(new THREE.CylinderGeometry(armR + 0.015, armR + 0.013, 0.14, 16), sleeveMat);
    longSleeveUpper.position.y = -0.175; longSleeveUpper.visible = false; longSleeveUpper.castShadow = true; shoulder.add(longSleeveUpper);
    const longSleeveLower = new THREE.Mesh(new THREE.CylinderGeometry(foreR + 0.015, foreR + 0.010, 0.205, 16), sleeveMat);
    longSleeveLower.position.y = -0.102; longSleeveLower.visible = false; longSleeveLower.castShadow = true; elbow.add(longSleeveLower);
    const longSleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(foreR + 0.011, foreR + 0.007, 0.042, 16), trimMat);
    longSleeveCuff.position.y = -0.195; longSleeveCuff.visible = false; elbow.add(longSleeveCuff);

    return { clavicle, shoulder, elbow, wrist, sleeveGrp, longSleeveUpper, longSleeveLower, longSleeveCuff, wb, wbMat, armSleeveMat, armSleeveAccentMat, armSleeveUpper, armSleeveGrip, armSleeveFore, armSleeveCuff, racket };
  }

  // Legs (Hip -> Knee -> Ankle — Male: stronger athletic thighs & calves / Female: slender agile legs)
  function makeLeg(side) {
    const thighR = isFemale ? 0.060 : 0.074;
    const shinR  = isFemale ? 0.046 : 0.056;
    const hip = new THREE.Group(); hip.position.set(side * (isFemale ? 0.098 : 0.110), -0.04, 0); pelvis.add(hip);
    // Real 3D Loose Flared Badminton Shorts (flares cleanly away from thigh with dark hollow shadow opening!)
    const shTopR = isFemale ? 0.088 : 0.099;
    const shBotR = isFemale ? 0.104 : 0.116;
    const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(shTopR, shBotR, 0.225, 18), shortsMat);
    shortLeg.position.y = -0.095; shortLeg.castShadow = true; hip.add(shortLeg);
    const shortHole = new THREE.Mesh(new THREE.CircleGeometry(shBotR - 0.003, 18), innerShadowMat);
    shortHole.rotation.x = Math.PI / 2; shortHole.position.y = -0.206; hip.add(shortHole);
    const shortHem = new THREE.Mesh(new THREE.TorusGeometry(shBotR - 0.001, 0.007, 8, 18), trimMat);
    shortHem.rotation.x = Math.PI / 2; shortHem.position.y = -0.206; hip.add(shortHem);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(thighR, 0.24, 8, 18), skinMat);
    thigh.position.y = -0.175; thigh.castShadow = true; hip.add(thigh);

    const knee = new THREE.Group(); knee.position.y = -0.345; hip.add(knee);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(shinR * 1.12, 14, 12), skinMat);
    kneeCap.castShadow = true; knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(shinR, 0.24, 8, 18), skinMat);
    shin.position.y = -0.165; shin.castShadow = true; knee.add(shin);

    // 3D Athletic Leg / Calf / Knee Compression Sleeve (fitted cleanly to male vs female leg radius!)
    const legSleeveMat = new THREE.MeshToonMaterial({ color: 0x111827, gradientMap: toonRamp });
    const legSleeveAccentMat = new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: toonRamp });
    const legSleeveKnee = new THREE.Mesh(new THREE.CapsuleGeometry(thighR + 0.0035, 0.095, 8, 16), legSleeveMat);
    legSleeveKnee.position.y = -0.31; legSleeveKnee.visible = false; hip.add(legSleeveKnee);
    const legSleeveKneeTrim = new THREE.Mesh(new THREE.CylinderGeometry(thighR + 0.0045, thighR + 0.0045, 0.016, 16), legSleeveAccentMat);
    legSleeveKneeTrim.position.y = -0.255; legSleeveKneeTrim.visible = false; hip.add(legSleeveKneeTrim);
    const legSleeveCalf = new THREE.Mesh(new THREE.CapsuleGeometry(shinR + 0.005, 0.145, 8, 16), legSleeveMat);
    legSleeveCalf.position.y = -0.13; legSleeveCalf.visible = false; knee.add(legSleeveCalf);
    const legSleeveCalfTrim = new THREE.Mesh(new THREE.CylinderGeometry(shinR + 0.0065, shinR + 0.0065, 0.016, 16), legSleeveAccentMat);
    legSleeveCalfTrim.position.y = -0.055; legSleeveCalfTrim.visible = false; knee.add(legSleeveCalfTrim);

    // Athletic Crew Socks with Twin Sport Stripes!
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(shinR - 0.001, shinR - 0.007, 0.13, 14), whiteMat);
    sock.position.y = -0.255; knee.add(sock);
    const sockStripe = new THREE.Mesh(new THREE.CylinderGeometry(shinR + 0.0005, shinR - 0.0005, 0.018, 14), trimMat);
    sockStripe.position.y = -0.205; knee.add(sockStripe);

    const ankle = new THREE.Group(); ankle.position.y = -0.34; ankle.scale.set(1.06, 1.06, 1.06); knee.add(ankle);

    // Multi-Tone Pro Badminton Court Shoe (Upper + White Midsole + Authentic Gum Non-Marking Outsole!)
    const sneaker = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.138, 8, 16), shoeMat);
    sneaker.rotation.x = Math.PI / 2; sneaker.scale.set(1.06, 1.0, 0.82);
    sneaker.position.set(0, -0.018, 0.054); sneaker.castShadow = true; ankle.add(sneaker); addBrawlOutline(sneaker, 1.045);
    // Sculpted 3D Badminton Shoe Tongue, Twin White Lace Bars & Heel Pull-Tab!
    const shoeTongue = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.095), soleMat);
    shoeTongue.position.set(0, 0.020, 0.048); shoeTongue.rotation.x = 0.26; ankle.add(shoeTongue);
    [0.030, 0.056, 0.082].forEach((lz) => {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.008, 0.010), whiteMat);
      lace.position.set(0, 0.030 - (lz - 0.030) * 0.22, lz); ankle.add(lace);
    });
    const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.016), trimMat);
    heelTab.position.set(0, 0.022, -0.048); heelTab.rotation.x = -0.25; ankle.add(heelTab);
    // 3D Padded Ankle Collar Cushion & Reinforced Court Toe-Drag Guard!
    const shoeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.013, 8, 16), soleMat);
    shoeCollar.rotation.x = Math.PI / 2; shoeCollar.position.set(0, 0.018, -0.008); ankle.add(shoeCollar);
    const toeGuard = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), gumMat);
    toeGuard.scale.set(1.02, 0.62, 0.72); toeGuard.rotation.x = Math.PI / 2;
    toeGuard.position.set(0, -0.030, 0.132); ankle.add(toeGuard);

    const midsole = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.144, 8, 16), soleMat);
    midsole.rotation.x = Math.PI / 2; midsole.scale.set(1.10, 1.0, 0.34);
    midsole.position.set(0, -0.052, 0.054); ankle.add(midsole);

    const gumSole = new THREE.Mesh(new THREE.CapsuleGeometry(0.061, 0.146, 8, 14), gumMat);
    gumSole.rotation.x = Math.PI / 2; gumSole.scale.set(1.10, 1.0, 0.18);
    gumSole.position.set(0, -0.066, 0.054); ankle.add(gumSole);

    // Real 3D Full-Length Streetwear Pants (Wide Denim Jeans / Melange Joggers / 2-Stripe Track Pants!)
    const longPantsUpper = new THREE.Mesh(new THREE.CylinderGeometry(thighR + 0.028, thighR + 0.022, 0.355, 18), shortsMat);
    longPantsUpper.position.y = -0.165; longPantsUpper.visible = false; longPantsUpper.castShadow = true; hip.add(longPantsUpper);
    const longPantsLower = new THREE.Mesh(new THREE.CylinderGeometry(shinR + 0.028, shinR + 0.018, 0.335, 18), shortsMat);
    longPantsLower.position.y = -0.155; longPantsLower.visible = false; longPantsLower.castShadow = true; knee.add(longPantsLower);
    const pantsCuff = new THREE.Mesh(new THREE.TorusGeometry(shinR + 0.018, 0.012, 8, 18), trimMat);
    pantsCuff.rotation.x = Math.PI / 2; pantsCuff.position.y = -0.315; pantsCuff.visible = false; knee.add(pantsCuff);

    return { hip, knee, ankle, shortLeg, shortHole, shortHem, sock, sockStripe, longPantsUpper, longPantsLower, pantsCuff, legSleeveMat, legSleeveAccentMat, legSleeveKnee, legSleeveKneeTrim, legSleeveCalf, legSleeveCalfTrim };
  }

  const rArm = makeArm(true);
  const lArm = makeArm(false);
  const rLeg = makeLeg(-1);
  const lLeg = makeLeg(1);

  // 3D Unlockable Pro Wrap-Around Sports Goggles (Curved Mirror Shield Lens + Matte Black Frame + Nose Bridge + Temple Arms!)
  const accShades = new THREE.Group();
  const gogFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 });
  // Iridescent cyan-sapphire curved mirror lens texture with glossy diagonal specular reflection!
  const lc = document.createElement('canvas'); lc.width = 256; lc.height = 96;
  const lg = lc.getContext('2d');
  const lgr = lg.createLinearGradient(0, 0, 256, 96);
  lgr.addColorStop(0, '#0284c7'); lgr.addColorStop(0.45, '#06b6d4'); lgr.addColorStop(0.75, '#38bdf8'); lgr.addColorStop(1, '#1d4ed8');
  lg.fillStyle = lgr; lg.fillRect(0, 0, 256, 96);
  // Glossy diagonal sports mirror reflection streaks
  lg.fillStyle = 'rgba(255,255,255,0.52)';
  lg.beginPath(); lg.moveTo(46, 0); lg.lineTo(74, 0); lg.lineTo(42, 96); lg.lineTo(14, 96); lg.closePath(); lg.fill();
  lg.fillStyle = 'rgba(255,255,255,0.28)';
  lg.beginPath(); lg.moveTo(164, 0); lg.lineTo(182, 0); lg.lineTo(150, 96); lg.lineTo(132, 96); lg.closePath(); lg.fill();
  const lensTex = new THREE.CanvasTexture(lc); lensTex.colorSpace = THREE.SRGBColorSpace;
  const gogLensMat = new THREE.MeshStandardMaterial({
    map: lensTex, transparent: true, opacity: 0.86, roughness: 0.08, metalness: 0.65, side: THREE.DoubleSide,
  });

  // Curved wrap-around left & right aerodynamic sports lenses (contouring around the face!)
  [-1, 1].forEach((s) => {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), gogLensMat);
    lens.scale.set(1.38, 0.92, 0.42);
    lens.position.set(s * 0.072, 0.014, 0.184);
    lens.rotation.y = s * 0.34;
    accShades.add(lens);

    // Sleek sculpted upper & outer sport frame rim hugging each lens
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.0085, 8, 20), gogFrameMat);
    rim.scale.set(1.38, 0.92, 0.65);
    rim.position.set(s * 0.072, 0.014, 0.183);
    rim.rotation.y = s * 0.34;
    accShades.add(rim);

    // Sporty aerodynamic side temple arm wrapping smoothly back over each ear!
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.175), gogFrameMat);
    temple.position.set(s * 0.168, 0.020, 0.085);
    temple.rotation.y = -s * 0.10;
    accShades.add(temple);
    const earTip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.042), new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.4 }));
    earTip.position.set(s * 0.176, 0.008, -0.012);
    earTip.rotation.x = 0.45;
    accShades.add(earTip);
  });

  // Contoured center nose bridge connecting left & right goggle rims (leaves nose cleanly visible below!)
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 8, 14, Math.PI), gogFrameMat);
  bridge.position.set(0, 0.016, 0.194);
  accShades.add(bridge);
  // Aerodynamic top brow bar accent
  const browBar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 10), gogFrameMat);
  browBar.rotation.z = Math.PI / 2;
  browBar.position.set(0, 0.056, 0.190);
  accShades.add(browBar);

  accShades.scale.set(isFemale ? 0.94 : 1.0, isFemale ? 0.96 : 1.0, isFemale ? 0.97 : 1.0);
  accShades.visible = false;
  head.add(accShades);

  const accCrown = new THREE.Group();
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.22, metalness: 0.75 });
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.10, 0.065, 16), crownMat);
  crownBase.position.y = 0.255;
  accCrown.add(crownBase);
  for (let ci = 0; ci < 5; ci++) {
    const ang = (ci / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 6), crownMat);
    spike.position.set(Math.cos(ang) * 0.095, 0.31, Math.sin(ang) * 0.095);
    accCrown.add(spike);
  }
  accCrown.visible = false;
  head.add(accCrown);

  return {
    group: root, pelvis, waist, spine, neck, head, skirtMesh, ponytail1, ponytail2, headbandTails,
    rArm, lArm, rLeg, lLeg,
    mats: { topMat, sleeveMat, shortsMat, trimMat, bandMat, shoeMat, hairMat, skinMat },
    accs: { shades: accShades, crown: accCrown, headBand, hbBadge },
    garment: { waistMesh, chestMesh, collarRing, anorakGroup, hoodieGroup, storyGoldGroup, storyKorGroup },
    hairStyles,
    hairBase: { hairCap, backHair },
  };
}

function createPlayer(id, z) {
  const isFemale = id === 2;
  const root = new THREE.Group();
  const pivot = new THREE.Group(); // tilts the whole body during a dive
  pivot.add(root);
  scene.add(pivot);

  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.40, 36),
    new THREE.MeshBasicMaterial({ color: isFemale ? 0xf43f5e : 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  groundRing.rotation.x = -Math.PI / 2; groundRing.position.y = 0.018;
  scene.add(groundRing);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 1.0),
    new THREE.MeshBasicMaterial({ map: makeRadialGlowTexture('rgba(0,0,0,0.62)', 'rgba(0,0,0,0.26)'), transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  scene.add(contactShadow);

  // Outfit-Tiered Prestige Outer Ground Ring (Zero gameplay/hitbox effect — pure cosmetic!)
  const groundRingOuter = new THREE.Group();
  groundRingOuter.position.y = 0.016;
  const _grArcMatA = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const _grArcMatB = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const _grArcsA = [];
  const _grArcsB = [];
  for (let k = 0; k < 2; k++) {
    const a1 = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.52, 24, 1, k * Math.PI + 0.14, Math.PI - 0.28), _grArcMatA);
    a1.rotation.x = -Math.PI / 2;
    groundRingOuter.add(a1);
    _grArcsA.push(a1);
    const a2 = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.59, 24, 1, k * Math.PI + Math.PI * 0.5 + 0.22, Math.PI - 0.44), _grArcMatB);
    a2.rotation.x = -Math.PI / 2;
    groundRingOuter.add(a2);
    _grArcsB.push(a2);
  }
  groundRingOuter.visible = false;
  groundRingOuter.userData = { matA: _grArcMatA, matB: _grArcMatB, tier: 'basic' };
  scene.add(groundRingOuter);

  const rig = createHumanAthleteRig(isFemale);
  root.add(rig.group);

  return {
    id, isFemale, charId: isFemale ? 'taehee' : 'taeo', modelKey: isFemale ? 'female' : 'male', root, pivot, groundRing, groundRingOuter, contactShadow, rig,
    customModel: null, customMixer: null, customRacket: null,
    x: 0, y: 0, z, vx: 0, vy: 0, vz: 0, prevVx: 0, prevVz: 0,
    leanX: 0, leanZ: 0, landSquash: 0,
    attackDir: id === 1 ? -1 : 1,
    onGround: true, stamina: 100,
    splitStepTimer: 0, stridePhase: 0,
    swingTimer: 0, swingDuration: 0.34, swingMotion: 'fhOverhead',
    ponytailLag1: 0, ponytailLag2: 0, racketSpec: isFemale ? RACKETS.arc11pro : RACKETS.bs12, handedness: 'right', activeRacket: rig.rArm.racket, brakeSqueakCd: 0, emote: null, emotePhase: 0, jumpStretch: 0, swingArc: [], swingArcColor: '#38bdf8',
    moveX: 0, moveZ: 0, manualAimX: 0, manualAimZ: 0, lastAimX: 0, lastAimZ: 0, lastAimTimer: 0, lastShotAimX: 0, serveAimX: null, serveAimZ: null, serveIsLong: false, serveJoyActive: false, jumpBuffer: 0, swingBufferTimer: 0, swingBufferAct: null, hitTargetPos: null,
    springs: {
      pelvY: { x: 0.78, v: 0 }, pelvRotY: { x: -0.22, v: 0 },
      spnX: { x: 0.18, v: 0 }, spnY: { x: -0.14, v: 0 }, spnZ: { x: 0, v: 0 },
      bodyYaw: { x: 0, v: 0 },
    },
    keyInput: { left: false, right: false, up: false, down: false },
    joyInput: { x: 0, y: 0 },
    aiTargetX: 0, aiTargetZ: z, aiReactTimer: 0, aiThinkTimer: 0, aiJumpIntent: false,
    feintStreak: 0, aiOppDepthHist: [], aiLastTrackedRally: -1, aiAdaptZ: 0,
  };
}

const p1 = createPlayer(1, 2.85);
const p2 = createPlayer(2, -2.85);

// Universal Humanoid .GLB Loader (VRoid / Ready Player Me / Mixamo) with Auto Racket & Swing Rig!
const gltfLoader = new GLTFLoader();

function findHumanoidBone(boneMap, patterns) {
  const entries = Object.entries(boneMap);
  for (const pat of patterns) {
    const re = new RegExp(pat, 'i');
    const hit = entries.find(([name]) => re.test(name));
    if (hit) return hit[1];
  }
  return null;
}

function attachCustomGlbToPlayer(p, file) {
  const url = URL.createObjectURL(file);
  gltfLoader.load(url, (gltf) => {
    if (p.customModel) p.root.remove(p.customModel);
    p.rig.group.visible = false;
    const m = gltf.scene;
    const rawBones = {};
    m.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      if (o.isBone) rawBones[o.name] = o;
    });

    // Normalize avatar height to ~1.78m and plant feet at y = 0
    const box = new THREE.Box3().setFromObject(m);
    const h = Math.max(0.1, box.max.y - box.min.y);
    const scale = (p.isFemale ? 1.72 : 1.80) / h;
    m.scale.setScalar(scale);
    m.position.y = -box.min.y * scale;
    p.root.add(m);
    p.customModel = m;
    p._isUserLocalFileGlb = true;

    // Auto-detect standard humanoid bones (Mixamo / Ready Player Me / VRoid / Blender)
    const cb = {
      hips:     findHumanoidBone(rawBones, ['hips$', 'j_bip_c_hips', 'pelvis']),
      spine:    findHumanoidBone(rawBones, ['spine1$', 'j_bip_c_chest', 'spine2$', 'spine$']),
      head:     findHumanoidBone(rawBones, ['head$', 'j_bip_c_head']),
      rArm:     findHumanoidBone(rawBones, ['rightarm$', 'j_bip_r_upperarm', 'upperarm[_.]?r', 'arm[_.]?r']),
      rFore:    findHumanoidBone(rawBones, ['rightforearm$', 'j_bip_r_lowerarm', 'lowerarm[_.]?r', 'forearm[_.]?r']),
      rHand:    findHumanoidBone(rawBones, ['righthand$', 'j_bip_r_hand', 'hand[_.]?r']),
      lArm:     findHumanoidBone(rawBones, ['leftarm$', 'j_bip_l_upperarm', 'upperarm[_.]?l', 'arm[_.]?l']),
      lFore:    findHumanoidBone(rawBones, ['leftforearm$', 'j_bip_l_lowerarm', 'lowerarm[_.]?l', 'forearm[_.]?l']),
      lHand:    findHumanoidBone(rawBones, ['lefthand$', 'j_bip_l_hand', 'hand[_.]?l']),
      rUpLeg:   findHumanoidBone(rawBones, ['rightupleg$', 'j_bip_r_upperleg', 'thigh[_.]?r']),
      rLeg:     findHumanoidBone(rawBones, ['rightleg$', 'j_bip_r_lowerleg', 'shin[_.]?r', 'calf[_.]?r']),
      lUpLeg:   findHumanoidBone(rawBones, ['leftupleg$', 'j_bip_l_upperleg', 'thigh[_.]?l']),
      lLeg:     findHumanoidBone(rawBones, ['leftleg$', 'j_bip_l_lowerleg', 'shin[_.]?l', 'calf[_.]?l']),
    };
    p.customBones = cb;
    p.customRest = {};
    Object.entries(cb).forEach(([k, bone]) => {
      if (bone) p.customRest[k] = bone.rotation.clone();
    });

    // Auto-mount player's 3D Pro Racket onto detected hand bone (respecting handedness!)
    const mountHand = p.handedness === 'left' ? (cb.lHand || cb.rHand) : (cb.rHand || cb.lHand);
    if (mountHand && p.activeRacket) {
      m.updateMatrixWorld(true);
      const worldScale = new THREE.Vector3();
      mountHand.getWorldScale(worldScale);
      const invS = 1 / Math.max(0.005, worldScale.x);
      p.activeRacket.scale.setScalar(invS);
      p.activeRacket.position.set(0, 0.08 * invS, 0.02 * invS);
      p.activeRacket.rotation.set(Math.PI * 0.48, 0, 0);
      mountHand.add(p.activeRacket);
    }

    if (gltf.animations?.length) {
      p.customMixer = new THREE.AnimationMixer(m);
      p.customMixer.clipAction(gltf.animations[0]).play();
    }
    const _mb = document.getElementById('modelBadge'); if (_mb) _mb.textContent = `✨ ${p.id}P 커스텀 .glb (${file.name}) 라켓·스윙 연동 완료!`;
  });
}

function applyTripoHandGrip(p, fist = 0, thumb = 0) { // thumb: 1 = backhand grip, thumb flat along the handle
  if (!p || !p.customIsTripo || !p.customFingerBones || !p.customFingerRestQ) return;
  const isLeft = p.handedness === 'left';
  const rkPref = isLeft ? 'L_' : 'R_';
  const frPref = isLeft ? 'R_' : 'L_';
  const qCurl = new THREE.Quaternion();
  const axX = new THREE.Vector3(1, 0, 0);
  const axZ = new THREE.Vector3(0, 0, 1);
  const qAux = new THREE.Quaternion();

  const curlFinger = (pref, name, radX, radZ = 0) => {
    const b = p.customFingerBones[pref + name];
    const rq = p.customFingerRestQ[pref + name];
    if (!b || !rq) return;
    // R_ hand curls inward with +X; L_ hand curls inward with -X
    const sgn = pref === 'R_' ? 1 : -1;
    qCurl.setFromAxisAngle(axX, radX * sgn);
    b.quaternion.copy(rq).multiply(qCurl);
    if (radZ !== 0) {
      qAux.setFromAxisAngle(axZ, radZ * sgn);
      b.quaternion.multiply(qAux);
    }
  };

  // Racket hand: fingers solved against the handle once the racket is in this hand.
  const holding = p.customBones?.[isLeft ? 'lHand' : 'rHand'];
  if (p.activeRacket && p.activeRacket.parent === holding && (p.gripPose?.bones !== p.customFingerBones || p.gripPose.hand !== p.handedness)) {
    p.gripPose = { ...solveGrip(p), bones: p.customFingerBones };
  }
  if (p.gripPose?.bones === p.customFingerBones && p.gripPose.hand === p.handedness) {
    for (const [name, q] of Object.entries(thumb ? p.gripPose.backhand : p.gripPose.forehand)) p.customFingerBones[name]?.quaternion.copy(q);
  }

  // Free Hand: Natural relaxed athletic semi-curled fingers (never flat mannequin hands!)
  curlFinger(frPref, 'Thumb1', 0.22 + fist * 0.55, 0.14 + fist * 0.45);
  curlFinger(frPref, 'Thumb2', 0.24 + fist * 0.70, 0.0);
  curlFinger(frPref, 'Thumb3', fist * 0.60, 0.0);
  ['Index', 'Mid', 'Ring', 'Pinky'].forEach((f, idx) => {
    curlFinger(frPref, f + '1', 0.28 + idx * 0.04 + fist * 1.05, 0);
    curlFinger(frPref, f + '2', 0.36 + idx * 0.05 + fist * 1.15, 0);
    curlFinger(frPref, f + '3', 0.22 + idx * 0.03 + fist * 0.75, 0);
  });
}


const _tripoGearTexCache = new Map();
function getTripoGearFabricTex(c1, c2, style = 'tech') {
  const key = `tg_${c1}_${c2}_${style}`;
  if (_tripoGearTexCache.has(key)) return _tripoGearTexCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = c1 || '#111827';
  ctx.fillRect(0, 0, 256, 256);
  if (style === 'ribbed') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let x = 0; x < 256; x += 8) ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 4; x < 256; x += 8) ctx.fillRect(x, 0, 2, 256);
  } else if (style === 'melange') {
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = (y % 8 === 0) ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, y, 256, 2);
    }
  } else {
    // Micro-knit athletic compression weave + crisp pro chevron accent bands
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = c2 || '#38bdf8';
    ctx.fillRect(0, 20, 256, 14);
    ctx.fillRect(0, 222, 256, 14);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = c2 || '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 128); ctx.lineTo(64, 108); ctx.lineTo(128, 128); ctx.lineTo(192, 108); ctx.lineTo(256, 128);
    ctx.stroke();
    ctx.globalAlpha = 1.0;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _tripoGearTexCache.set(key, tex);
  return tex;
}

function disposeTripoGearGroup(grp) {
  if (!grp) return;
  if (grp.parent) grp.parent.remove(grp);
  grp.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((mt) => { if (mt && typeof mt.dispose === 'function') mt.dispose(); });
      }
    }
  });
}


function normalizeCharId(charId, isFemale = false) {
  if (charId === 'sijun') return 'sijun';
  if (charId === 'siyeon') return 'siyeon';
  if (charId === 'taehee' || charId === 'seoyeon' || charId === 'jia') return 'taehee';
  if (charId === 'taeo' || charId === 'minjun') return 'taeo';
  return isFemale ? 'taehee' : 'taeo';
}
function getModelKeyFromCharId(charId, isFemale = false) {
  const cid = normalizeCharId(charId, isFemale);
  if (cid === 'sijun') return 'male2';
  if (cid === 'siyeon') return 'female2';
  return cid === 'taehee' ? 'female' : 'male';
}

const _tripoUvMaskCache = { male: null, female: null, male2: null, female2: null };
const _tripoDynTexCache = new Map();

function hexToRgbArr(hex) {
  if (typeof hex === 'number') return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const s = String(hex || '#ffffff').replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  if (!Number.isFinite(n)) return [255,255,255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildTripoUvRegionMask(sceneRoot, modelKeyOrFem) {
  const gKey = typeof modelKeyOrFem === 'string' ? modelKeyOrFem : (modelKeyOrFem ? 'female' : 'male');
  const isFemale = (gKey === 'female' || gKey === 'female2');
  const isV2 = (gKey === 'male2' || gKey === 'female2');
  if (_tripoUvMaskCache[gKey]) return _tripoUvMaskCache[gKey];
  let mesh = null;
  sceneRoot.traverse((o) => { if (!mesh && o.isMesh && o.geometry && o.material?.map?.image) mesh = o; });
  if (!mesh) return null;

  const S = 1024; // Always 1024px so uniform lines, collars & seams stay razor-sharp on mobile!
  const srcImg = (mesh.material.userData?.origMap || mesh.material.map).image;
  const baseCv = document.createElement('canvas');
  baseCv.width = S; baseCv.height = S;
  const baseCtx = baseCv.getContext('2d', { willReadFrequently: true });
  baseCtx.drawImage(srcImg, 0, 0, S, S);
  const baseData = baseCtx.getImageData(0, 0, S, S).data;
  baseCv.width = 0; baseCv.height = 0;

  // Rasterize 3D vertex (x, y, z) onto UV space using compact Int16Array (x10000) for mobile RAM safety!
  const geom = mesh.geometry;
  const posAttr = geom.attributes.position;
  const uvAttr = geom.attributes.uv;
  if (!posAttr || !uvAttr) return null;
  const index = geom.index;
  const triCount = index ? (index.count / 3) : (posAttr.count / 3);

  const posYMap = new Int16Array(S * S);
  const posXMap = new Int16Array(S * S);
  const posZMap = new Int16Array(S * S);
  const covered = new Uint8Array(S * S);

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const u0 = uvAttr.getX(i0) * S - 0.5, v0 = uvAttr.getY(i0) * S - 0.5;
    const u1 = uvAttr.getX(i1) * S - 0.5, v1 = uvAttr.getY(i1) * S - 0.5;
    const u2 = uvAttr.getX(i2) * S - 0.5, v2 = uvAttr.getY(i2) * S - 0.5;

    const minX = Math.max(0, Math.floor(Math.min(u0, u1, u2)));
    const maxX = Math.min(S - 1, Math.ceil(Math.max(u0, u1, u2)));
    const minY = Math.max(0, Math.floor(Math.min(v0, v1, v2)));
    const maxY = Math.min(S - 1, Math.ceil(Math.max(v0, v1, v2)));

    const denom = (v1 - v2) * (u0 - u2) + (u2 - u1) * (v0 - v2);
    if (Math.abs(denom) < 1e-6) continue;
    const invD = 1 / denom;

    const x0 = posAttr.getX(i0), y0 = posAttr.getY(i0), z0 = posAttr.getZ(i0);
    const x1 = posAttr.getX(i1), y1 = posAttr.getY(i1), z1 = posAttr.getZ(i1);
    const x2 = posAttr.getX(i2), y2 = posAttr.getY(i2), z2 = posAttr.getZ(i2);

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const w0 = ((v1 - v2) * (px - u2) + (u2 - u1) * (py - v2)) * invD;
        const w1 = ((v2 - v0) * (px - u2) + (u0 - u2) * (py - v2)) * invD;
        const w2 = 1 - w0 - w1;
        if (w0 >= -1e-6 && w1 >= -1e-6 && w2 >= -1e-6) {
          const idxP = py * S + px;
          covered[idxP] = 1;
          posXMap[idxP] = Math.round((w0 * x0 + w1 * x1 + w2 * x2) * 10000);
          posYMap[idxP] = Math.round((w0 * y0 + w1 * y1 + w2 * y2) * 10000);
          posZMap[idxP] = Math.round((w0 * z0 + w1 * z1 + w2 * z2) * 10000);
        }
      }
    }
  }

  // Classify each UV pixel: 0=skin/other, 1=SHIRT, 2=SHORTS, 3=SHOES, 4=HAIR
  const region = new Uint8Array(S * S);
  const normY = new Uint8Array(S * S);
  const normX = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) {
    if (!covered[i]) continue;
    const r = baseData[i * 4], g = baseData[i * 4 + 1], b = baseData[i * 4 + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const wy = posYMap[i] * 0.0001, wx = posXMap[i] * 0.0001, wz = posZMap[i] * 0.0001;

    // 4 = HAIR (per-model dedicated hair mask: male/female vivid hair vs male2/female2 dark charcoal hair!)
    if (gKey === 'male2') {
      const isEar2 = (wy >= 0.740 && wy <= 0.815 && wz > -0.025 && wz < 0.025 && Math.abs(wx) > 0.068);
      const inFace2 = (wy >= 0.720 && wy <= 0.848 && wz > 0.028 && Math.abs(wx) < 0.068);
      const isHairDark2 = !isEar2 && !inFace2 && !(wy < .836 && wz > .022 && Math.abs(wx) < .071) && wy > 0.760 && luma < 138 && sat < 0.32;
      const isHairCrown2 = !isEar2 && wy > 0.862 && !(wz > .025 && wy < .905 && r-b > 24 && r-g > 12);
      if (isHairDark2 || isHairCrown2) {
        region[i] = 4;
        continue;
      }
    } else if (gKey === 'female2') {
      const isEarF2 = (wy >= 0.742 && wy <= 0.812 && wz > -0.015 && wz < 0.032 && Math.abs(wx) > 0.064 && luma > 115 && sat > 0.22);
      const inFaceF2 = (wy >= 0.725 && wy <= 0.848 && wz > 0.048 && Math.abs(wx) < 0.062);
      // The ponytail is dark. The light jersey also lies behind z=-.035.
      const tailF2 = wy > .600 && wz < -.035 && Math.abs(wx) < .09 && luma < 113 && sat < .32;
      const isHairDarkF2 = !isEarF2 && !inFaceF2 && wy > .716 && luma < 142 && sat < .32;
      const isHairCrownF2 = !isEarF2 && ((wy > 0.865 && !(wz > .045 && wy < .907 && r-b > 24 && r-g > 12)) || tailF2);
      if (isHairDarkF2 || isHairCrownF2) {
        region[i] = 4;
        continue;
      }
    } else if (!isFemale) {
      const isMaleEar = (wy >= 0.740 && wy <= 0.808 && wz > -0.022 && wz < 0.028 && Math.abs(wx) > 0.068);
      const isMaleHairColor = !isMaleEar && (wy > 0.820 || (wy > 0.762 && wz < 0.014)) && r > 120 && (r - g) > 58 && (r - b) > 92 && sat > 0.45;
      const isMaleCrownTop = !isMaleEar && (wy > 0.878);
      const isMaleSideDome = !isMaleEar && (wy > 0.815 && wz < 0.024 && Math.abs(wx) > 0.052);
      const isMaleBackHeadDome = !isMaleEar && (wy > 0.740 && wy <= 0.985 && wz < 0.008 && Math.abs(wx) < 0.112);
      if (isMaleHairColor || isMaleBackHeadDome || isMaleCrownTop || isMaleSideDome) {
        region[i] = 4;
        continue;
      }
    } else {
      const isFemEar = (wy >= 0.742 && wy <= 0.805 && wz > -0.015 && wz < 0.028 && Math.abs(wx) > 0.068 && (r - g) < 88);
      const isFemHairPink = (r > 110 && (r - g) > 88 && (b - g) > 8 && sat > 0.42);
      const isFemHairDome = !isFemEar && (wy > 0.862 || (wy > 0.792 && wz < 0.032) || (wy > 0.804 && Math.abs(wx) > 0.060) || (wy > 0.650 && wz < -0.025 && (wy > .68 || b > g + 8)));
      if (!isFemEar && wy > 0.605 && (isFemHairPink || isFemHairDome)) {
        region[i] = 4;
        continue;
      }
    }
    // Strict skin-warmth detector: catches BOTH sunlit and shadowed bare skin so arms/neck NEVER bleed into shirts!
    const isWarmSkin = (r - b) > 13 && (r - g) > 3 && sat > 0.10;
    const isNeutralCloth = !isWarmSkin && sat < 0.24;

    // The outer cuff follows the angled arm beyond the frontal torso bounds.
    const outer = Math.abs(wx);
    const sleeveEdge = gKey==='male2' ? .106 : gKey==='female2' ? .098 : isFemale ? .098 : .130;
    const sleeveBase = gKey==='male2' ? .545 : gKey==='female2' ? .56 : isFemale ? .536 : .54;
    const sleeveTop = gKey==='male2' ? .718 : gKey==='female2' ? .716 : isFemale ? .674 : .702;
    if (outer >= sleeveEdge && wy >= sleeveBase && wy <= sleeveTop &&
        sat < .27 && r-b < 20 && luma > 62) {
      region[i]=1;
      normY[i]=Math.min(255,Math.round(255*(wy-sleeveBase)/(sleeveTop-sleeveBase)));
      normX[i]=wx<0?0:255;
      continue;
    }
    // 1 = SHIRT (clean torso + short-sleeve bounds, zero arm bleed, zero waist gap!)
    if (gKey === 'male2') {
      const inM2Torso = Math.abs(wx) < 0.106 && wy >= 0.432 && wy <= 0.718;
      const inM2Slv   = Math.abs(wx) >= 0.106 && Math.abs(wx) < 0.152 && wy >= 0.558 && wy <= 0.708;
      if ((inM2Torso || inM2Slv) && isNeutralCloth && (luma > 102 || (inM2Torso && wy < 0.475 && luma > 68))) {
        region[i] = 1;
        normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.432) / 0.286) * 255)));
        normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.152) / 0.304) * 255)));
        continue;
      }
    } else if (gKey === 'female2') {
      const inF2Torso = Math.abs(wx) < 0.098 && wy >= 0.506 && wy <= 0.716;
      const inF2Slv   = Math.abs(wx) >= 0.098 && Math.abs(wx) < 0.138 && wy >= 0.592 && wy <= 0.708;
      if ((inF2Torso || inF2Slv) && isNeutralCloth && (luma > 104 || (inF2Torso && wy < 0.545 && luma > 68))) {
        region[i] = 1;
        normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.506) / 0.210) * 255)));
        normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.138) / 0.276) * 255)));
        continue;
      }
    } else if (isFemale) {
      const inFTorso = Math.abs(wx) < 0.098 && wy >= 0.490 && wy <= 0.674;
      const inFSlv   = Math.abs(wx) >= 0.098 && Math.abs(wx) < 0.132 && wy >= 0.564 && wy <= 0.668;
      if ((inFTorso || inFSlv) && isNeutralCloth && (luma > 112 || (inFTorso && wy >= .504 && wy < .525 && luma > 80))) {
        region[i] = 1;
        normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.490) / 0.184) * 255)));
        normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.132) / 0.264) * 255)));
        continue;
      }
    } else {
      const inMTorso = Math.abs(wx) < 0.130 && wy >= 0.445 && wy <= 0.702;
      const inMSlv   = Math.abs(wx) >= 0.130 && Math.abs(wx) < 0.168 && wy >= 0.572 && wy <= 0.695;
      if ((inMTorso || inMSlv) && isNeutralCloth && (luma > 104 || (inMTorso && wy < 0.485 && luma > 68))) {
        region[i] = 1;
        normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.445) / 0.257) * 255)));
        normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.168) / 0.336) * 255)));
        continue;
      }
    }
    // 2 = SHORTS / SKORT (seamlessly meets shirt bottom wy -> zero brown/white gap at waist!)
    if (gKey === 'male2') {
      if (wy >= 0.268 && wy <= 0.442 && Math.abs(wx) < 0.124 && !isWarmSkin && (mx < 155 || wy >= 0.415) && sat < 0.34) {
        region[i] = 2;
        normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.268) / 0.174) * 255)));
        normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.124) / 0.248) * 255)));
        continue;
      }
    } else if (gKey === 'female2') {
      if (wy >= 0.332 && wy <= 0.514 && Math.abs(wx) < 0.124 && !isWarmSkin && (mx < 168 || wy >= 0.488) && sat < 0.30) {
        region[i] = 2;
        normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.332) / 0.182) * 255)));
        normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.124) / 0.248) * 255)));
        continue;
      }
    } else if (isFemale) {
      if (wy >= 0.322 && wy <= 0.512 && Math.abs(wx) < 0.124 && !isWarmSkin && (mx < 168 || wy >= 0.432) && sat < 0.28) {
        region[i] = 2;
        normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.322) / 0.190) * 255)));
        normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.124) / 0.248) * 255)));
        continue;
      }
    } else if (wy >= 0.228 && wy <= 0.456 && Math.abs(wx) < 0.142 && !isWarmSkin && (mx < 148 || wy >= 0.425) && sat < 0.36) {
      region[i] = 2;
      normY[i] = Math.max(0, Math.min(255, Math.round(((wy - 0.228) / 0.228) * 255)));
      normX[i] = Math.max(0, Math.min(255, Math.round(((wx + 0.142) / 0.284) * 255)));
      continue;
    }
    // Side hem and shaded underarm. Preserve warm skin on hands and neck.
    if (outer < sleeveEdge && wy < sleeveTop && wy > (gKey==='female2'?.507:gKey==='female'?.502:gKey==='male2'?.432:.442)
        && sat<.28 && r-b<20 && luma>74) {
      region[i]=1;
      continue;
    }
    // 3 = SHOES (sneakers at foot height — fold/shadow safe while keeping warm ankle skin excluded!)
    if (wy < 0.112 && (!isWarmSkin || wy < 0.072) && (sat < 0.28 || luma > 72 || wy < 0.072)) {
      region[i] = 3;
      normY[i] = Math.max(0, Math.min(255, Math.round((wy / 0.112) * 255)));
      continue;
    }
    // 5 = SKIN (face, neck, arms, hands, legs) — exclude eyes/brows/sclera/lips ONLY on the face so shadowed arms/legs stay 100% covered!
    const faceMinZ = gKey === 'female2' ? 0.040 : (gKey === 'male2' ? 0.020 : 0.025);
    const inFaceArea = (wy > 0.715 && wy < 0.858 && wz > faceMinZ && Math.abs(wx) < 0.072);
    const isEyeSclera = inFaceArea && (sat < 0.16 && luma > 160);
    const isDarkFeature = inFaceArea && (luma < (isV2 ? 94 : 86));
    const isInnerLip = (wy > 0.70 && wy < 0.775 && wz > (gKey === 'female2' ? 0.055 : 0.046) && Math.abs(wx) < 0.04 && (r - g) > 40 && luma < 130);
    const keepFeature = inFaceArea && (
      (wy > .758 && wy < .838 && sat < .20 && luma < 146) ||
      (wy < .778 && Math.abs(wx) < .031 && r-g > 43 && b > g-9 && g < 137));
    if (!isEyeSclera && !isDarkFeature && !isInnerLip && !keepFeature) {
      region[i] = 5;
      continue;
    }
  }

  // 2-pass 3x3 Majority-Vote Morphological Denoise inside covered UV islands (removes jagged speckles & sawtooth teeth on collars/hems/shoes!)
  const regClean = new Uint8Array(region);
  const _vote = new Uint8Array(6);
  for (let pass = 0; pass < 2; pass++) {
    const srcC = pass === 0 ? region : regClean;
    const dstC = new Uint8Array(srcC);
    for (let y = 1; y < S - 1; y++) {
      const row = y * S;
      for (let x = 1; x < S - 1; x++) {
        const idx = row + x;
        if (!covered[idx]) continue;
        const cur = srcC[idx];
        if (cur === 0) continue; // Keep facial eyes/brows/lips 100% intact!
        _vote[1] = _vote[2] = _vote[3] = _vote[4] = _vote[5] = 0;
        let sameCnt = 0, validCnt = 0;
        for (let oy = -1; oy <= 1; oy++) {
          const nr = (y + oy) * S;
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oy === 0) continue;
            const nIdx = nr + x + ox;
            if (!covered[nIdx]) continue;
            const nv = srcC[nIdx];
            if (nv > 0) {
              _vote[nv]++;
              validCnt++;
              if (nv === cur) sameCnt++;
            }
          }
        }
        if (validCnt >= 5 && sameCnt <= 2) {
          let bestR = cur, bestV = sameCnt;
          for (let k = 1; k <= 5; k++) {
            if (_vote[k] > bestV) { bestV = _vote[k]; bestR = k; }
          }
          if (bestV >= 5 && bestR !== cur) {
            dstC[idx] = bestR;
            // Recompute clean normY/normX if promoted into shirt/shorts/shoe
            const wyC = posYMap[idx] * 0.0001, wxC = posXMap[idx] * 0.0001;
            if (bestR === 1) {
              const y0 = gKey === 'female2' ? 0.496 : (gKey === 'male2' ? 0.422 : (isFemale ? 0.436 : 0.432));
              const ySpan = gKey === 'female2' ? 0.222 : (gKey === 'male2' ? 0.298 : (isFemale ? 0.239 : 0.273));
              normY[idx] = Math.max(0, Math.min(255, Math.round(((wyC - y0) / ySpan) * 255)));
              normX[idx] = Math.max(0, Math.min(255, Math.round(((wxC + 0.16) / 0.32) * 255)));
            } else if (bestR === 2) {
              const y0 = gKey === 'female2' ? 0.332 : (gKey === 'male2' ? 0.268 : (isFemale ? 0.322 : 0.228));
              const ySpan = gKey === 'female2' ? 0.192 : (gKey === 'male2' ? 0.177 : (isFemale ? 0.142 : 0.267));
              normY[idx] = Math.max(0, Math.min(255, Math.round(((wyC - y0) / ySpan) * 255)));
            } else if (bestR === 3) {
              normY[idx] = Math.max(0, Math.min(255, Math.round((wyC / 0.112) * 255)));
            }
          }
        }
      }
    }
    regClean.set(dstC);
  }

  // 6-pass 8-neighbor dilation onto UV gutter seams: dilate BOTH region AND posX/posY/posZ/normY/normX so zero seam cracks/mipmap bleeding appear!
  const regDil = new Uint8Array(regClean);
  const dilOffsets = [-1, 1, -S, S, -S - 1, -S + 1, S - 1, S + 1];
  for (let pass = 0; pass < 6; pass++) {
    const srcR = regDil.slice();
    for (let y = 1; y < S - 1; y++) {
      const row = y * S;
      for (let x = 1; x < S - 1; x++) {
        const idx = row + x;
        if (covered[idx] || srcR[idx] !== 0) continue;
        let nb = -1;
        for (let oi = 0; oi < 8; oi++) {
          const cand = idx + dilOffsets[oi];
          if (srcR[cand]) { nb = cand; break; }
        }
        if (nb !== -1) {
          regDil[idx] = srcR[nb];
          // Extend source colour with its region to avoid dark mip seams.
          baseData[idx*4]=baseData[nb*4];
          baseData[idx*4+1]=baseData[nb*4+1];
          baseData[idx*4+2]=baseData[nb*4+2];
          normY[idx] = normY[nb];
          normX[idx] = normX[nb];
          posXMap[idx] = posXMap[nb];
          posYMap[idx] = posYMap[nb];
          posZMap[idx] = posZMap[nb];
        }
      }
    }
  }

  const res = { S, baseData, region: regDil, normY, normX, posXMap, posYMap, posZMap };
  _tripoUvMaskCache[gKey] = res;
  return res;
}

function drawHC43(ctx,x,y,size){
  ctx.save();
  ctx.translate(x-size*.44,y-size*.55);
  ctx.scale(size/100,size/100);
  ctx.fill(new Path2D('M58 22A15.556 15.556 0 0 1 80 44L76 48 54 26ZM49 29L54 34 20 64 2 59ZM58 38L64 44 38 84 24 69ZM68 48L73 53 43 100 41 87Z'));
  ctx.restore();
}
const _jerseyStampCache = new Map();
function getJerseyGraphicStamp(key) {
  if (_jerseyStampCache.has(key)) return _jerseyStampCache.get(key);
  const cv = document.createElement('canvas');
  let W = 128, H = 128;
  const isBack = key === 'korea_back' || key === 'hc_back_w' || key === 'hc_back_b';
  if (isBack) { W = 320; H = 160; }
  else if (key === 'taegeuk' || key === 'chest_logo_w' || key === 'chest_logo_b') { W = 128; H = 80; }
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, W, H);

  if (isBack) {
    g.fillStyle = key === 'hc_back_b' ? '#111827' : '#ffffff';
    g.font = key === 'korea_back' ? '900 58px "Arial Black", Impact, sans-serif' : '900 44px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(key === 'korea_back' ? 'K O R E A' : 'HIGHCLEAR', W / 2, 52, W - 16);
    drawHC43(g,W/2,112,76);
  } else if (key === 'taegeuk') {
    g.fillStyle = '#ffffff';
    g.fillRect(12, 8, 104, 64);
    g.strokeStyle = '#cbd5e1'; g.lineWidth = 3; g.strokeRect(12, 8, 104, 64);
    g.beginPath(); g.arc(64, 40, 16, Math.PI, 0); g.fillStyle = '#dc2626'; g.fill();
    g.beginPath(); g.arc(64, 40, 16, 0, Math.PI); g.fillStyle = '#1d4ed8'; g.fill();
    g.strokeStyle = '#111827'; g.lineWidth = 4;
    [[28,20,38,28],[90,28,100,20],[28,60,38,52],[90,52,100,60]].forEach(([x1,y1,x2,y2]) => {
      g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke();
    });
  } else if (key === 'chest_logo_w' || key === 'chest_logo_b') {
    g.fillStyle = key === 'chest_logo_w' ? '#ffffff' : '#111827';
    drawHC43(g,64,40,84);
  }

  const out = { w: W, h: H, data: g.getImageData(0, 0, W, H).data };
  _jerseyStampCache.set(key, out);
  return out;
}

function sampleJerseyStamp(stamp, u, v) {
  if (!stamp || u < 0 || u > 1 || v < 0 || v > 1) return null;
  const fx = Math.min(stamp.w - 1.001, Math.max(0, u * (stamp.w - 1)));
  const fy = Math.min(stamp.h - 1.001, Math.max(0, (1 - v) * (stamp.h - 1)));
  const x0 = fx | 0, y0 = fy | 0;
  const x1 = Math.min(stamp.w - 1, x0 + 1), y1 = Math.min(stamp.h - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
  const d = stamp.data;
  const p00 = (y0 * stamp.w + x0) * 4, p10 = (y0 * stamp.w + x1) * 4;
  const p01 = (y1 * stamp.w + x0) * 4, p11 = (y1 * stamp.w + x1) * 4;
  const a = (d[p00 + 3] * w00 + d[p10 + 3] * w10 + d[p01 + 3] * w01 + d[p11 + 3] * w11) / 255;
  if (a < 0.04) return null;
  const r = d[p00] * w00 + d[p10] * w10 + d[p01] * w01 + d[p11] * w11;
  const g = d[p00 + 1] * w00 + d[p10 + 1] * w10 + d[p01 + 1] * w01 + d[p11 + 1] * w11;
  const b = d[p00 + 2] * w00 + d[p10 + 2] * w10 + d[p01 + 2] * w01 + d[p11 + 2] * w11;
  return [r, g, b, a];
}

// Measured from each model's shoe: turn-out angle, width range, heel-to-toe range, sole top at heel/toe, collar height.
const SHOE_FIT = {
  male:    [0.18, 0.0450, 0.1291, -0.0630, 0.1045, 0.0185, 0.0185, 0.068],
  female:  [0.08, 0.0352, 0.1113, -0.0340, 0.1182, 0.0290, 0.0165, 0.074],
  male2:   [0.19, 0.0477, 0.1309, -0.0706, 0.1075, 0.0210, 0.0210, 0.071],
  female2: [0.08, 0.0394, 0.1189, -0.0556, 0.1213, 0.0340, 0.0170, 0.075],
};
const _shoeRgb = [0, 0, 0];
function paintShoeTexel(style, c1, c2, c3, gKey, x, h, z) {
  const [yaw, l0, l1, a0, a1, soleHeel, soleToe, collar] = SHOE_FIT[gKey] || SHOE_FIT.male;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const u = (x * sn + z * cs - a0) / (a1 - a0);              // 0 = heel, 1 = toe
  const lat = (x * cs - z * sn - l0) / (l1 - l0) * 2 - 1;    // -1 = inner side, 1 = outer side
  const sm = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const o = _shoeRgb;
  const mix = (c, k) => { for (let n = 0; n < 3; n++) o[n] += (c[n] - o[n]) * k; };
  const dim = (k) => { o[0] *= k; o[1] *= k; o[2] *= k; };
  const WHITE = [246, 248, 252];
  const top = u > 0.46 ? 0.097 : collar + 0.005 * sm(0.14, 0.04, u);
  if (h > top) { // sock: white with one clean stripe in the shoe colour
    o[0] = 246; o[1] = 248; o[2] = 252;
    mix(c2, sm(0.1, 0.101, h) * (1 - sm(0.106, 0.107, h)));
    return o;
  }
  const sole = soleHeel + (soleToe - soleHeel) * sm(0.15, 0.75, u);
  o[0] = c1[0]; o[1] = c1[1]; o[2] = c1[2];
  const al = Math.abs(lat);
  if (u > 0.3 && Math.sin(u * 250) * Math.sin(lat * 62) > 0.45) dim(0.9);       // breathable mesh
  mix(c2, 1 - sm(0.17, 0.185, u - (h - sole) * 1.6));                           // heel counter
  const s = (u - 0.2) / 0.5, v = (h - sole) / (collar - sole);                  // side panel, both 0..1
  if (s > 0 && s < 1 && al > 0.42 && v > 0.08) {
    const fade = sm(0, 0.05, s) * sm(1, 0.95, s) * sm(0.08, 0.13, v);
    const line = (d, w) => 1 - sm(w, w + 0.035, Math.abs(d));
    if (style === 'wind') {
      for (let n = 0; n < 3; n++) mix(c3, fade * line(v - (0.24 + n * 0.2 + 0.3 * (s - 0.35) ** 2 - n * s * 0.16), 0.035));
    } else if (style === 'sprint') {
      const k = s * 3.2 - v * 0.9; if (k > 0 && k < 3) mix(Math.floor(k) === 1 ? c3 : c2, fade * line(k - Math.floor(k) - 0.4, 0.2) * sm(0.86, 0.8, v));
    } else if (style === 'flame') {
      const k = s * 4; const tip = 0.2 + 0.62 * (1 - s * 0.7) * Math.pow(k - Math.floor(k), 1.4);
      mix(c2, fade * sm(tip, tip - 0.05, v)); mix([250, 190, 60], fade * sm(tip - 0.26, tip - 0.31, v));
    } else if (style === 'jump') {
      const crest = 0.42 + 0.2 * Math.sin(s * 7.5); const t = sm(0.1, 0.9, s);
      mix([c3[0] + (c2[0] - c3[0]) * t, c3[1] + (c2[1] - c3[1]) * t, c3[2] + (c2[2] - c3[2]) * t], fade * sm(crest, crest - 0.05, v));
      mix(WHITE, fade * line(v - crest - 0.07, 0.015));
    } else if (style === 'cloud') {
      let d = 9; for (const [cx, cy, r] of [[0.2, 0.3, 0.17], [0.4, 0.44, 0.23], [0.63, 0.38, 0.19], [0.8, 0.28, 0.13]]) d = Math.min(d, Math.hypot((s - cx) * 1.5, v - cy) - r);
      if (s > 0.2 && s < 0.8) d = Math.min(d, Math.abs(v - 0.24) - 0.1);
      mix(c3, sm(0.03, 0, d));
    } else if (style === 'star') {
      const dx = (s - 0.42) * 1.6, dy = v - 0.45; const a = Math.atan2(dx, dy) / (Math.PI * 0.4);
      const k = Math.abs(a - Math.round(a)) * 2;
      mix(c3, sm(0.03, 0, Math.hypot(dx, dy) - (0.33 - 0.19 * k)));
    } else if (style === 'wing') {
      const dx = s - 0.02, dy = v - 0.12; const a = Math.atan2(dy, dx * 1.3) / 0.27, r = Math.hypot(dx * 1.3, dy);
      if (a > 0 && a < 4) mix(c3, line(a - Math.floor(a) - 0.5, 0.3) * sm(0.14, 0.18, r) * sm(1.12 - Math.floor(a) * 0.14, 1.07 - Math.floor(a) * 0.14, r));
    }
  }
  if (u > 0.4 && u < 0.8 && al < 0.5) {                                          // tongue, laces and eyelet edge
    const half = 0.36 - 0.1 * sm(0.5, 0.8, u), inside = 1 - sm(half, half + 0.03, al), zone = inside * sm(0.8, 0.785, u);
    mix(c2, zone); if (zone > 0.5) dim(0.82);
    const k = (u - 0.47) / 0.065;
    if (k > 0 && k < 5) mix(WHITE, zone * (1 - sm(0.24, 0.32, Math.abs(k - Math.floor(k) - 0.5 + al * 0.25))));
  }
  if (h > sole && u < 0.45) { mix(c2, sm(top - 0.008, top - 0.0072, h)); if (Math.abs(h - top + 0.0076) < 0.0007) dim(0.7); }
  mix(c2, sm(sole + 0.011 + (u - 0.9) * 0.05, sole + 0.01 + (u - 0.9) * 0.05, h) * sm(0.8, 0.815, u));  // toe guard
  if (h > sole && h < sole + 0.0012) dim(0.62);
  mix(WHITE, sm(sole, sole - 0.0008, h));
  if (Math.abs(h - sole * 0.58) < 0.0009) mix(c2, 0.95);
  mix(c2, sm(0.0062, 0.0052, h));
  return o;
}

function applyTripoDynamicTexture(p, gear) {
  if (!p || !p.customModel || !p.customIsTripo) return;
  const g = gear || p._lastGearSet;
  if (!g) return;
  const isFem = Boolean(p.isFemale);
  const gKey = p.modelKey || getModelKeyFromCharId(g.charId || p.charId, isFem);
  const isV2 = (gKey === 'male2' || gKey === 'female2');
  const isDefaultLook = (g.outfit || 'default') === 'default' && (g.shoe || 'default') === 'default'
    && (g.sleeve || 'none') === 'none' && (g.legsleeve || 'none') === 'none'
    && (g.skinColor || 'orig') === 'orig' && (g.hairColor || 'orig') === 'orig';
  if (isDefaultLook && gKey !== 'male') {
    // Explicitly restore original GLB texture when player switches back to default outfit/shoes!
    p.customModel.traverse((o) => {
      if (o.isSkinnedMesh && o.material && o.material.userData?.origMap && o.material.map !== o.material.userData.origMap) {
        o.material.map = o.material.userData.origMap;
        o.material.needsUpdate = true;
      }
    });
    return;
  }
  const mask = _tripoUvMaskCache[gKey] || buildTripoUvRegionMask(p.customModel, gKey);
  if (!mask) return;

  const outId = g.outfit || 'default';
  const shoeId = g.shoe || 'default';
  const slvId = g.sleeve || 'none';
  const legId = g.legsleeve || 'none';
  const isLeft = p.handedness === 'left';
  const accId = g.acc || 'no_band';
  const skinId = g.skinColor || 'orig';
  const hairColorId = g.hairColor || 'orig';
  // Exclude accId (3D headband/goggles/crown) from UV skin texture cache key -> zero redundant 1024px rebuilds!
  const texKey = `${gKey}|${outId}|${shoeId}|${slvId}|${legId}|${isLeft ? 'L' : 'R'}|${skinId}|${hairColorId}`;

  let dynTex = _tripoDynTexCache.get(texKey);
  if (!dynTex) {
    const { S, baseData, region, normY, posXMap, posYMap, posZMap } = mask;
    const out = (SHOP_ITEMS.outfit || []).find((x) => x.id === outId) || SHOP_ITEMS.outfit[0];
    const shoe = (SHOP_ITEMS.shoe || []).find((x) => x.id === shoeId) || SHOP_ITEMS.shoe[0];
    const slvItem = (SHOP_ITEMS.sleeve || []).find((x) => x.id === slvId);
    const legItem = (SHOP_ITEMS.legsleeve || []).find((x) => x.id === legId);
    const skinPal = SKIN_PALETTES.find((x) => x.id === skinId) || SKIN_PALETTES[0];
    const tintSkin = Boolean(skinPal && !skinPal.isOriginal && skinPal.warm);
    const skinRgb = tintSkin ? skinPal.warm : null;
    const hairPal = HAIR_PALETTES.find((x) => x.id === hairColorId);
    const dyeHair = Boolean(hairPal && !hairPal.isOriginal && hairPal.c1);
    const hairC1 = dyeHair ? hexToRgbArr(hairPal.c1) : null;
    const hairC2 = dyeHair ? hexToRgbArr(hairPal.c2 || hairPal.c1) : null;

    const topC1 = hexToRgbArr(out.c1 || out.top || 0xffffff);
    const topC2 = hexToRgbArr(out.c2 || out.trim || 0x111827);
    const topC3 = hexToRgbArr(out.c3 || out.trim || 0x38bdf8);
    const shCol = hexToRgbArr(out.shorts ?? 0x111827);
    const shoeC1 = hexToRgbArr(shoe.c1 || shoe.shoe || 0xffffff);
    const shoeC2 = hexToRgbArr(shoe.c2 || shoe.accent || 0x2563eb);
    const shoeC3 = hexToRgbArr(shoe.c3 || 0xf8fafc);
    const shoeStyle = shoe.style || 'plain';
    const hasArmSlv = Boolean(slvItem && slvItem.id !== 'none');
    const slvC1 = hasArmSlv ? hexToRgbArr(slvItem.c1 || '#111827') : null;
    const slvC2 = hasArmSlv ? hexToRgbArr(slvItem.c2 || '#38bdf8') : null;
    const hasLegSlv = Boolean(legItem && legItem.id !== 'none');
    const legC1 = hasLegSlv ? hexToRgbArr(legItem.c1 || '#111827') : null;
    const legC2 = hasLegSlv ? hexToRgbArr(legItem.c2 || '#38bdf8') : null;
    const accItem = (SHOP_ITEMS.acc || []).find((x) => x.id === accId);
    const hbStyle = accItem ? (accItem.hbStyle || 'off') : 'off';
    const hasSkinHeadband = Boolean(accItem && ['pro', 'solid', 'ribbed', 'melange'].includes(hbStyle));
    const hbC1 = hasSkinHeadband ? hexToRgbArr(accItem.c1 || '#2563eb') : null;
    const hbC2 = hasSkinHeadband ? hexToRgbArr(accItem.c2 || '#f8fafc') : null;
    const legStyle = hasLegSlv ? (legItem.style || 'calf') : 'none';
    const wear = out.wear || 'plain';
    const isLongSleeve = Boolean(out.longSleeve);
    const isLongPants = Boolean(out.longPants);
    const pantsStyle = out.pantsStyle || 'plain';
    const collarC = hexToRgbArr(out.collar || out.c2 || '#111827');
    const neckZ = isFem ? 0.013 : (gKey === 'male2' ? -0.018 : -0.015), neckR = isFem ? 0.0485 : 0.0585;
    const darkTop = topC1[0] + topC1[1] + topC1[2] < 420;

    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const ctx = cv.getContext('2d');
    const imgData = ctx.createImageData(S, S);
    const dst = imgData.data;

    for (let i = 0; i < S * S; i++) {
      const p4 = i * 4;
      const br = baseData[p4], bg = baseData[p4 + 1], bb = baseData[p4 + 2];
      const reg = region[i];
      const wx = posXMap[i] * 0.0001, wy = posYMap[i] * 0.0001, wz = posZMap[i] * 0.0001;

      if (reg === 1 && outId !== 'default') {
        // AUTHENTIC 2026 BADMINTON COLLECTION RENDERER (9 real Yonex-inspired designs + Rider/Victor/Casual!)
        const shade = Math.max(0.42, Math.min(1.12, (0.299 * br + 0.587 * bg + 0.114 * bb) / 212));
        const torsoYMin = gKey === 'female2' ? 0.506 : (gKey === 'male2' ? 0.432 : (isFem ? 0.490 : 0.445));
        const torsoYMax = gKey === 'female2' ? 0.716 : (gKey === 'male2' ? 0.718 : (isFem ? 0.674 : 0.702));
        const torsoZMid = gKey === 'female2' ? 0.019 : (gKey === 'male2' ? -0.016 : (isFem ? 0.040 : -0.008));
        const torsoHalfW = gKey === 'female2' ? 0.098 : (gKey === 'male2' ? 0.106 : (isFem ? 0.098 : 0.130));
        const sleeveCuffX = gKey === 'female2' ? 0.122 : (gKey === 'male2' ? 0.136 : (isFem ? 0.118 : 0.152));
        const ny = Math.max(0, Math.min(1, (wy - torsoYMin) / (torsoYMax - torsoYMin))); // 0=hem, 1=collar
        const ax = Math.min(1, Math.abs(wx) / torsoHalfW); // 0=center, 1=side flank
        const sx = wx / torsoHalfW; // signed: +X is character's LEFT, -X is character's RIGHT!
        const isSleeve = Math.abs(wx) > torsoHalfW;
        const isFront = wz >= torsoZMid;
        const smJ = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

        let r = topC1[0], gg = topC1[1], b = topC1[2];
        const blendCol = (c, a) => {
          const ka = Math.max(0, Math.min(1, a));
          r = r * (1 - ka) + c[0] * ka; gg = gg * (1 - ka) + c[1] * ka; b = b * (1 - ka) + c[2] * ka;
        };
        const stampAt = (key, xMin, xMax, yMin, yMax, flipX = false) => {
          if (isSleeve || sx < xMin || sx > xMax || ny < yMin || ny > yMax) return;
          let u = (sx - xMin) / (xMax - xMin);
          if (flipX) u = 1 - u;
          const v = (ny - yMin) / (yMax - yMin);
          const sp = sampleJerseyStamp(getJerseyGraphicStamp(key), u, v);
          if (sp) blendCol(sp, sp[3]);
        };

        const isKor = wear === 'ynx_korea_269' || wear === 'ynx_kor_lavender' || wear === 'ynx_kor_orange' || wear === 'pro_kor';
        if (wear === 'ynx_korea_269') {
          // 8428.jpg: 코리아컬렉션 화이트 (앞: 화이트 + 우소매 퍼플 / 좌소매 골드 + 레드 카라 + 태극기 / 뒤: 딥블랙 + KOREA!)
          if (!isFront && !isSleeve) {
            r = 22; gg = 24; b = 30; // Deep black back panel!
            stampAt('korea_back', -0.62, 0.62, 0.44, 0.78, true);
          } else if (isSleeve) {
            r = 248; gg = 250; b = 252;
            if (wx < 0) { // Character's right sleeve: deep purple upper block + dark navy cuff
              if (ny > 0.48) { r = 74; gg = 58; b = 152; }
              if (Math.abs(wx) > (isFem ? 0.128 : 0.178)) { r = 24; gg = 28; b = 46; }
            } else { // Character's left sleeve: gold-amber lower stripe + dark trim
              if (ny < 0.56 && Math.abs(wx) > 0.145) { r = 242; gg = 178; b = 52; }
              if (Math.abs(wx) > (isFem ? 0.130 : 0.182)) { r = 24; gg = 28; b = 46; }
            }
          } else {
            // Front crisp white body + subtle black waist-side contour lines
            r = 248; gg = 250; b = 252;
            if (ax > 0.88 && ny < 0.78) { r = 24; gg = 26; b = 32; }
            // Chest emblems: left chest Taegeukgi (+X), right chest black brand logo (-X)
            stampAt('taegeuk', 0.24, 0.62, 0.66, 0.82, false);
            stampAt('chest_logo_b', -0.62, -0.26, 0.67, 0.80, false);
          }
        } else if (wear === 'ynx_all_black') {
          // 8430.jpg: TS-57 올블랙 프로 (매트 올블랙 + 레이어드 V넥 + 좌측 화이트 로고 + 우하단 화이트 슬릿)
          r = 22; gg = 24; b = 28;
          if (!isSleeve && isFront) {
            const vD = (1 - ny) + ax * 0.52;
            if (vD < 0.18 && ax < 0.42) { r = 36; gg = 38; b = 44; } // subtle matte V-collar sheen
            stampAt('chest_logo_w', 0.25, 0.60, 0.66, 0.79, false);
            if (ny < 0.14 && sx > 0.84) { r = 235; gg = 238; b = 242; } // subtle white side hem slit
          }
        } else if (wear === 'ynx_teal_lime') {
          // TS-20 딥틸→화이트 매끄러운 그라데이션 + 슬림 네온라임 파이핑 (어깨/겨드랑이 번짐 제거!)
          const gT = smJ(0.06, 0.50, 0.50 - ny);
          r = 22 * (1 - gT) + 244 * gT;
          gg = 58 * (1 - gT) + 248 * gT;
          b = 66 * (1 - gT) + 248 * gT;
          if (isSleeve) {
            r = 22; gg = 58; b = 66;
            const cuffA = smJ(sleeveCuffX - 0.006, sleeveCuffX + 0.004, Math.abs(wx));
            blendCol([163, 230, 53], cuffA * 0.95);
          } else {
            const sideA = smJ(0.84, 0.93, ax) * smJ(0.06, 0.14, ny) * (1 - smJ(0.66, 0.74, ny));
            if (sideA > 0.01) {
              const sT = smJ(0.14, 0.64, ny);
              blendCol([45 * (1 - sT) + 163 * sT, 212 * (1 - sT) + 230 * sT, 191 * (1 - sT) + 53 * sT], sideA);
            }
            if (isFront) stampAt('chest_logo_w', 0.24, 0.58, 0.66, 0.79, false);
          }
        } else if (wear === 'ynx_pink_stripe') {
          // 8434.jpg: TS-16 화이트 상단 + 에메랄드틸·핫핑크·코랄 세로 스트라이프 + 딥네이비 V넥 & 사이드!
          r = 248; gg = 250; b = 252;
          if (!isSleeve) {
            // Vertical multi-stripe color gradient on lower 65% of torso!
            if (ny < 0.66 && ax < 0.82) {
              const fade = Math.max(0, Math.min(1, (0.66 - ny) / 0.34));
              let sr = 244, sg = 92, sb = 152; // Hot rose pink center
              if (sx < -0.34) { sr = 18; sg = 148; sb = 136; } // Emerald-teal left stripe
              else if (sx < -0.18) { sr = 94; sg = 185; sb = 175; } // Soft mint-teal transition
              else if (sx > 0.42) { sr = 251; sg = 113; sb = 133; } // Coral-salmon stripe
              else if (sx > 0.22) { sr = 249; sg = 168; sb = 195; } // Soft blush highlight stripe
              blendCol([sr, sg, sb], fade * 0.94);
            }
            // Deep navy side-flank cut
            if (ax > 0.84 && ny > 0.04 && ny < 0.84) { r = 26; gg = 38; b = 74; }
            // Deep navy V-neck collar
            if (isFront) {
              const vD = (1 - ny) + ax * 0.50;
              if (vD < 0.16 && ax < 0.44) { r = 26; gg = 38; b = 74; }
              stampAt('chest_logo_b', 0.24, 0.60, 0.70, 0.82, false);
            }
          } else {
            // White sleeve with navy underarm accent
            if (ny < 0.56 && Math.abs(wx) < 0.16) { r = 26; gg = 38; b = 74; }
          }
        } else if (wear === 'ynx_blk_cyan') {
          // 8436.jpg: TS-11 블랙 + 하단 좌측 로즈글로우 & 우측 아이스민트 글로우 + 화이트 V넥!
          r = 20; gg = 22; b = 26;
          if (!isSleeve) {
            // Bottom-right (+X) ice-cyan glow & bottom-left (-X) rose-pink glow!
            const dCyan = Math.hypot((sx - 0.78) * 0.9, (ny - 0.10) * 1.1);
            const dRose = Math.hypot((sx + 0.72) * 0.9, (ny - 0.06) * 1.2);
            if (dCyan < 0.78) blendCol([94, 234, 212], Math.pow(1 - dCyan / 0.78, 1.55) * 0.88);
            if (dRose < 0.62) blendCol([232, 121, 150], Math.pow(1 - dRose / 0.62, 1.65) * 0.72);
            if (isFront) {
              const vD = (1 - ny) + ax * 0.50;
              if (vD < 0.15 && ax < 0.44) { r = 248; gg = 250; b = 252; } // Crisp white V-neck!
              stampAt('chest_logo_w', 0.24, 0.60, 0.66, 0.79, false);
            }
          } else {
            // Black sleeve with crisp white cuff + cyan/rose highlight
            if (Math.abs(wx) > (isFem ? 0.126 : 0.172)) { r = 245; gg = 248; b = 250; }
            else if (Math.abs(wx) > 0.142 && ny > 0.50) { r = 72; gg = 210; b = 205; }
          }
        } else if (wear === 'ynx_sleeveless') {
          // 8438.jpg: TR-02 미드나잇 블랙 민소매 (소매 영역을 피부톤으로 처리해 진짜 민소매 나시 구현!)
          if (isSleeve) {
            // Paint sleeve area with character's skin tone so it becomes a true sleeveless tank top!
            if (tintSkin && skinRgb) {
              const l01 = (0.299 * br + 0.587 * bg + 0.114 * bb) / 255;
              const tn = Math.pow(Math.max(0.32, Math.min(1.04, l01 * 0.96 + 0.08)), 0.88);
              r = skinRgb[0] * tn; gg = skinRgb[1] * tn; b = skinRgb[2] * tn;
            } else {
              r = 232; gg = 186; b = 152;
            }
          } else {
            // Midnight navy-black body with fine vertical athletic pinstripe sheen
            const stripe = (Math.floor((sx + 1) * 28) % 2 === 0) ? 7 : 0;
            r = 22 + stripe; gg = 30 + stripe; b = 46 + stripe;
            // Curved white side-mesh flank panels!
            if (ax > 0.78 && ny > 0.28 && ny < 0.76) { r = 238; gg = 242; b = 248; }
            // Crisp silver-white neck trim
            if (isFront) stampAt('chest_logo_w', 0.24, 0.60, 0.68, 0.81, false);
          }
        } else if (wear === 'ynx_hangul_char') {
          // 8450 & 8452.jpg: 264 한글에디션 다크차콜 래글런 + 두툼한 화이트 소매 커프스 + 핑크 밑단 슬릿 + 뒷목 태극기!
          r = 48; gg = 50; b = 58;
          if (isSleeve) {
            // Bold crisp white sleeve cuff band (signature look of 8450/8452!)
            if (Math.abs(wx) > (isFem ? 0.126 : 0.170)) { r = 244; gg = 246; b = 248; }
          } else {
            // Subtle raglan shoulder diagonal seam
            const rag = Math.abs((ny - 0.56) - (1 - ax) * 0.58);
            if (rag < 0.022 && ny > 0.55) { r = 36; gg = 38; b = 44; }
            // Hot-pink triangular hem side slit!
            if (ny < 0.16 && ax > 0.84 && (ax - 0.84) * 1.1 > ny) { r = 236; gg = 72; b = 128; }
            if (isFront) {
              stampAt('chest_logo_w', 0.24, 0.58, 0.64, 0.77, false);
            } else {
              // Mini Taegeukgi patch centered at upper back neck!
              stampAt('taegeuk', -0.18, 0.18, 0.82, 0.95, true);
            }
          }
        } else if (wear === 'ynx_kor_lavender') {
          // 에어록스 KR-02 국가대표 라벤더 민소매 (소매 피부톤 + 톤온톤 웨이브 자카드 + 퍼리윙클 넥/암홀 트림 + 네이비 가슴 아크 + 태극기/로고!)
          if (isSleeve) {
            if (tintSkin && skinRgb) {
              const l01 = (0.299 * br + 0.587 * bg + 0.114 * bb) / 255;
              const tn = Math.pow(Math.max(0.32, Math.min(1.04, l01 * 0.96 + 0.08)), 0.88);
              r = skinRgb[0] * tn; gg = skinRgb[1] * tn; b = skinRgb[2] * tn;
            } else {
              r = 232; gg = 186; b = 152;
            }
          } else {
            // Soft pale lavender base with subtle tone-on-tone wave jacquard pattern
            const wv = Math.sin(sx * 16 + Math.sin(ny * 14) * 1.4) * Math.cos(ny * 22 + sx * 6);
            const jq = wv > 0.25 ? -9 : (wv < -0.35 ? 6 : 0);
            r = 232 + jq; gg = 226 + jq; b = 242 + jq;
            // Periwinkle-violet (#6d72c3) neckline & sleeveless armhole binding trim
            const isArmholeTrim = (ax > 0.78 && ny > 0.44 && ny < 0.94);
            if (isArmholeTrim) { r = 109; gg = 114; b = 195; }
            if (isFront) {
              // Signature curved deep navy chest arc (#1e2a54)
              const arcY = 0.58 - (sx * sx) * 0.10;
              if (ax < 0.58 && Math.abs(ny - arcY) < 0.024) { r = 30; gg = 42; b = 84; }
              // Left chest mini Taegeukgi + right chest deep navy twin-wing logo
              stampAt('taegeuk', -0.58, -0.22, 0.72, 0.85, false);
              stampAt('chest_logo_b', 0.24, 0.56, 0.72, 0.84, false);
            }
          }
        } else if (wear === 'ynx_kor_orange') {
          // 에어록스 KR-01 국가대표 코랄 오렌지 반팔 (코랄 오렌지 + 실버화이트 가슴·소매 가로라인 + 태극기 + 등판 화이트 KOREA!)
          r = 246; gg = 99; b = 67;
          if (isSleeve) {
            // Continuation of silver-white gradient stripe across upper sleeve
            const slvDist = Math.abs(ny - 0.66);
            if (slvDist < 0.032) {
              const k = 1 - slvDist / 0.032;
              blendCol([236, 240, 246], k * 0.82);
            }
          } else {
            if (isFront) {
              // Crisp silver-white horizontal gradient stripe across upper chest
              const chDist = Math.abs(ny - 0.68);
              if (chDist < 0.030) {
                const k = 1 - chDist / 0.030;
                blendCol([238, 242, 248], k * 0.88);
              }
              // Left chest mini Taegeukgi + right chest white twin-wing emblem
              stampAt('taegeuk', -0.58, -0.22, 0.73, 0.86, false);
              stampAt('chest_logo_w', 0.24, 0.56, 0.73, 0.85, false);
            } else {
              // Back crisp white curved neckline collar trim + bold white KOREA print
              stampAt('korea_back', -0.56, 0.56, 0.50, 0.80, true);
            }
          }
        } else if (wear === 'pro_kor') {
          // 국가대표 스페셜: 정돈된 네이비 + 슬림 버건디 사이드 곡선 + 매끄러운 화이트 파이핑 & 깔끔한 V넥!
          if (isSleeve) {
            const slvTip = smJ(sleeveCuffX - 0.008, sleeveCuffX + 0.005, Math.abs(wx));
            blendCol(topC2, slvTip * 0.85);
          } else {
            const flankCurve = 0.72 + 0.11 * Math.sin(ny * Math.PI * 0.95);
            const flankMask = smJ(0.06, 0.11, ny) * (1 - smJ(0.76, 0.83, ny));
            const redSide = smJ(flankCurve - 0.025, flankCurve + 0.025, ax) * flankMask;
            blendCol(topC2, redSide);
            const pipeA = (1 - smJ(0.014, 0.036, Math.abs(ax - flankCurve))) * flankMask;
            blendCol(topC3, pipeA * 0.92);
            // Subtle crisp thin hem trim (not thick boxy bar!)
            const hemA = (1 - smJ(0.025, 0.055, ny));
            blendCol(topC3, hemA * 0.88);
            if (isFront) {
              const vD = (1 - ny) + ax * 0.56;
              const vOuter = (1 - smJ(0.145, 0.185, vD)) * (1 - smJ(0.34, 0.40, ax));
              const vInner = (1 - smJ(0.105, 0.140, vD)) * (1 - smJ(0.30, 0.36, ax));
              blendCol(topC2, vOuter * 0.92);
              blendCol(topC3, vInner * 0.95);
              stampAt('taegeuk', -0.56, -0.22, 0.68, 0.81, false);
              stampAt('chest_logo_w', 0.24, 0.56, 0.68, 0.80, false);
            } else {
              stampAt('korea_back', -0.54, 0.54, 0.48, 0.76, true);
            }
          }
        } else if (wear === 'grad_red') {
          // STRIDER ST-10 Red-Black Diagonal Pro Cut
          const k = Math.max(0, Math.min(1, (ny * 1.05 + sx * 0.24 - 0.28) / 0.56));
          r = topC2[0] * (1 - k) + topC1[0] * k;
          gg = topC2[1] * (1 - k) + topC1[1] * k;
          b = topC2[2] * (1 - k) + topC1[2] * k;
          if (isFront && !isSleeve && Math.abs((ny - 0.52) - sx * 0.42) < 0.036) blendCol(topC3, 0.92);
          if (!isSleeve && ny < 0.068) blendCol(topC3, 0.88);
        } else if (wear === 'black_flare' || wear === 'game') {
          // One bold lightning bolt across the chest and back, with a thin echo line beside it
          const seg = Math.abs(((ny * 2.2 + 0.15) % 1) - 0.5) * 2, mid = (seg - 0.5) * 0.62 + (ny - 0.5) * 0.5;
          if (!isSleeve && ny < 0.72) {
            const d = Math.abs(sx - mid);
            blendCol(topC3, 1 - smJ(0.10, 0.125, d)); blendCol(topC2, smJ(0.165, 0.18, d) * (1 - smJ(0.215, 0.235, d)));
            blendCol(topC2, smJ(0.86, 0.9, ax) * 0.9);
          } else if (isSleeve) blendCol(topC2, smJ(sleeveCuffX - 0.006, sleeveCuffX + 0.002, Math.abs(wx)));
        } else if (wear === 'wave') {
          for (let n = 3; n >= 0; n--) {
            const lv = 0.1 + n * 0.125 + 0.028 * Math.sin(sx * 5.5 + n * 1.9), k = 1 - n * 0.24;
            blendCol([topC1[0] + (topC2[0] - topC1[0]) * k, topC1[1] + (topC2[1] - topC1[1]) * k, topC1[2] + (topC2[2] - topC1[2]) * k], isSleeve ? 0 : 1 - smJ(lv, lv + 0.012, ny));
            if (!isSleeve) blendCol(topC3, (1 - smJ(0.006, 0.014, Math.abs(ny - lv - 0.012))) * 0.9);
          }
          if (isSleeve) blendCol(topC2, smJ(sleeveCuffX - 0.008, sleeveCuffX - 0.002, Math.abs(wx)));
        } else if (wear === 'petal' || wear === 'galaxy') {
          const petal = wear === 'petal', cell = petal ? 0.034 : 0.013;
          const t = petal ? smJ(0.75, 0.05, ny) * 0.75 : smJ(0.15, 0.95, ny * 0.75 + (sx + 1) * 0.16);
          blendCol(topC2, t);
          if (!petal) { const band = Math.abs(ny - 0.42 - sx * 0.24 + 0.05 * Math.sin(sx * 7)); blendCol(topC3, (1 - smJ(0, 0.24, band)) * 0.5); }
          const gx = wx / cell + (isFront ? 0 : 7.3), gy = wy / cell, cx = Math.floor(gx), cy = Math.floor(gy);
          const h1 = Math.abs(Math.sin(cx * 127.1 + cy * 311.7) * 43758.5) % 1, h2 = Math.abs(Math.sin(cx * 269.5 + cy * 183.3) * 24634.6) % 1;
          const dx = gx - cx - 0.22 - ((h1 * 97) % 1) * 0.56, dy = gy - cy - 0.22 - h2 * 0.56, rr = Math.hypot(dx, dy);
          if (petal && h1 > 0.35 && (isSleeve || ny < (isFront && sx < 0.1 ? 0.9 : 0.6))) {
            const size = 0.2 + h2 * 0.1;
            blendCol(topC3, 1 - smJ(0, 0.05, rr - size * (0.55 + 0.45 * Math.abs(Math.cos(Math.atan2(dy, dx) * 2.5 + h1 * 6)))));
            blendCol([250, 204, 90], 1 - smJ(0.04, 0.07, rr));
          } else if (!petal && h1 > 0.62) blendCol([255, 255, 255], (1 - smJ(0.05 + h2 * 0.06, 0.12 + h2 * 0.08, rr)) * (0.6 + h2 * 0.4));
        } else if (wear === 'checker') {
          if (isSleeve) blendCol(topC2, 1);
          else if (ny > 0.34 && ny < 0.58) {
            const odd = (Math.floor((sx + 1) * 5) + Math.floor((ny - 0.34) / 0.08)) & 1;
            r = odd ? topC2[0] : topC3[0]; gg = odd ? topC2[1] : topC3[1]; b = odd ? topC2[2] : topC3[2];
          } else if (!isSleeve && (Math.abs(ny - 0.315) < 0.012 || Math.abs(ny - 0.605) < 0.012)) blendCol(topC2, 1);
        } else if (wear === 'track') {
          if ((isSleeve && Math.abs(wz - torsoZMid) < 0.022) || (!isSleeve && (Math.abs(ax - 0.76) < 0.045 || Math.abs(ax - 0.88) < 0.045))) {
            r = topC2[0]; gg = topC2[1]; b = topC2[2];
          } else if (isFront && !isSleeve && ax < 0.045) {
            r = topC3[0]; gg = topC3[1]; b = topC3[2];
          }
        } else if (wear === 'hoodie' || wear === 'sweatshirt') {
          const grain = (((i * 2654435761) >>> 24) & 15) - 7;
          r = Math.max(0, Math.min(255, topC1[0] + grain * 0.6));
          gg = Math.max(0, Math.min(255, topC1[1] + grain * 0.6));
          b = Math.max(0, Math.min(255, topC1[2] + grain * 0.6));
          if (ny < 0.09) { r *= 0.86; gg *= 0.86; b *= 0.86; }
          if (wear === 'hoodie' && isFront && !isSleeve && ny > 0.54 && ny < 0.90 && Math.abs(ax - 0.14) < 0.035) blendCol(topC3, 0.95);
          else if (wear === 'hoodie' && isFront && !isSleeve && ny > 0.12 && ny < 0.36 && ax < 0.52) { r *= 0.90; gg *= 0.90; b *= 0.90; }
        }

        // Finish shared by every jersey: round ribbed collar, back print, stitched hems and side seams, knit texture
        const bare = isSleeve && (wear === 'ynx_sleeveless' || wear === 'ynx_kor_lavender');
        if (!bare) {
          if (['grad_red', 'game', 'wave', 'petal', 'galaxy', 'checker'].includes(wear) && isFront) stampAt(darkTop ? 'chest_logo_w' : 'chest_logo_b', wear === 'grad_red' ? -0.6 : 0.24, wear === 'grad_red' ? -0.24 : 0.60, 0.72, 0.85, false);
          if (!isFront && !isKor) stampAt(darkTop ? 'hc_back_w' : 'hc_back_b', -0.6, 0.6, wear === 'game' ? 0.62 : 0.54, wear === 'game' ? 0.92 : 0.84, true);
          const nk = Math.hypot(wx, wz - neckZ);
          const ca = ny > 0.72 ? 1 - smJ(neckR - 0.0008, neckR + 0.0006, nk) : 0;
          blendCol(collarC, ca);
          let fin = 1 + 0.022 * Math.sin(wx * 2100) * Math.sin(wy * 2100);
          if (ca > 0.5) fin *= Math.sin(Math.atan2(wx, wz - neckZ) * 90) > 0.2 ? 0.93 : 1;
          else if (ny > 0.72 && nk < neckR + 0.002) fin *= 0.76;
          if (!isSleeve && Math.abs(ny - 0.045) < 0.006) fin *= 0.8;
          if (isSleeve && Math.abs(Math.abs(wx) - sleeveCuffX + 0.004) < 0.0009) fin *= 0.8;
          if (!isSleeve && ax > 0.72 && ny < 0.72 && Math.abs(wz - torsoZMid) < 0.0011) fin *= 0.76;
          r *= fin; gg *= fin; b *= fin;
        }
        dst[p4]     = Math.min(255, Math.round(r * shade));
        dst[p4 + 1] = Math.min(255, Math.round(gg * shade));
        dst[p4 + 2] = Math.min(255, Math.round(b * shade));
        dst[p4 + 3] = 255;
      } else if (reg === 2 && outId !== 'default') {
        // SHORTS / SKORT: faithful matching bottom colors (e.g. 8452 Hangul Edition: khaki male / crisp white female skort!)
        const lumaS = 0.299 * br + 0.587 * bg + 0.114 * bb;
        const shadeS = Math.max(0.52, Math.min(1.22, (lumaS + 28) / 68));
        let col = shCol;
        const nyS = normY[i] / 255;
        if (wear === 'ynx_hangul_char' && isFem) col = [246, 248, 250]; // 8452.jpg female crisp white skort!
        else if (wear === 'ynx_kor_lavender') {
          // 8461.jpg: pale lavender skort/shorts with signature deep navy bottom hem!
          col = (nyS < 0.20) ? [30, 42, 84] : [232, 226, 242];
        }
        const axS = Math.min(1, Math.abs(wx) / 0.112);
        const isSideTrim = (pantsStyle === 'track') && (axS > 0.82 && Math.abs(wz - (isFem ? 0.040 : -0.008)) < 0.026);
        if (isSideTrim) col = topC3;
        dst[p4]     = Math.min(255, Math.round(col[0] * shadeS));
        dst[p4 + 1] = Math.min(255, Math.round(col[1] * shadeS));
        dst[p4 + 2] = Math.min(255, Math.round(col[2] * shadeS));
        dst[p4 + 3] = 255;
      } else if (reg === 3 && shoeId !== 'default') {
        const shadeSh = Math.max(0.38, Math.min(1.16, (0.299 * br + 0.587 * bg + 0.114 * bb) / 205));
        const [sr, sg, sb] = paintShoeTexel(shoeStyle, shoeC1, shoeC2, shoeC3, gKey, Math.abs(wx), wy, wz);
        dst[p4]     = Math.min(255, Math.round(sr * shadeSh));
        dst[p4 + 1] = Math.min(255, Math.round(sg * shadeSh));
        dst[p4 + 2] = Math.min(255, Math.round(sb * shadeSh));
        dst[p4 + 3] = 255;
      } else if (reg === 4) {
        if (dyeHair && hairC1) {
          // HAIR DYE: recolor hair preserving 3D strand highlights (normalized for dark charcoal male2/female2 hair too!)
          // Normalize the light rear cap separately from the orange fringe.
          const lumaDiv = isV2 ? 76 : (gKey === 'male' && wz < .008 ? 177 : 160);
          const lumaH = (0.299 * br + 0.587 * bg + 0.114 * bb) / lumaDiv;
          const hi = Math.max(0, Math.min(1, (lumaH - (isV2 ? 0.88 : 0.70)) * 2.0));
          const shadeH = Math.max(isV2 ? 0.44 : 0.34, Math.min(1.22, lumaH));
          const hr = (hairC1[0] * (1 - hi) + hairC2[0] * hi) * shadeH;
          const hg = (hairC1[1] * (1 - hi) + hairC2[1] * hi) * shadeH;
          const hb = (hairC1[2] * (1 - hi) + hairC2[2] * hi) * shadeH;
          dst[p4]     = Math.min(255, Math.round(hr));
          dst[p4 + 1] = Math.min(255, Math.round(hg));
          dst[p4 + 2] = Math.min(255, Math.round(hb));
          dst[p4 + 3] = 255;
        } else if (gKey === 'male' && (wz < .008 || (br - bg) < 75 || (br - bb) < 105)) {
          // Male1 (Taeo) original orange hair on back-of-head dome (never applied to Sijun/male2!)
          const lumaH = Math.max(0.38, Math.min(1.12, (0.299 * br + 0.587 * bg + 0.114 * bb) / 168));
          dst[p4]     = Math.min(255, Math.round(218 * lumaH));
          dst[p4 + 1] = Math.min(255, Math.round(99 * lumaH));
          dst[p4 + 2] = Math.min(255, Math.round(34 * lumaH));
          dst[p4 + 3] = 255;
        } else {
          dst[p4] = br; dst[p4 + 1] = bg; dst[p4 + 2] = bb; dst[p4 + 3] = 255;
        }
      } else if (reg === 5) {
        // SKIN REGION: First check skin-tight spandex Sleeves / Long-Sleeves / Long-Pants!
        const luma01 = (0.299 * br + 0.587 * bg + 0.114 * bb) / 255;
        const absX = Math.abs(wx);

        // Exact bone-axis projection for BOTH arms (measured from all 4 Tripo GLB rest poses!)
        // Guarantees razor-sharp perpendicular wrist & bicep cuffs — ZERO paint on hands or fingers!
        const shX = gKey === 'male2' ? 0.0958 : (gKey === 'female2' ? 0.0843 : (isFem ? 0.0766 : 0.1035));
        const shY = gKey === 'male2' ? 0.6607 : (gKey === 'female2' ? 0.6649 : (isFem ? 0.6306 : 0.6384));
        const shZ = gKey === 'male2' ? -0.0287 : (gKey === 'female2' ? 0.0019 : (isFem ? 0.0096 : -0.0211));
        const hdX = gKey === 'male2' ? 0.1546 : (gKey === 'female2' ? 0.1516 : (isFem ? 0.2237 : 0.2504));
        const hdY = gKey === 'male2' ? 0.4320 : (gKey === 'female2' ? 0.4448 : (isFem ? 0.4737 : 0.5002));
        const hdZ = gKey === 'male2' ? -0.0184 : (gKey === 'female2' ? 0.0095 : (isFem ? 0.0193 : -0.0117));
        const aDx = hdX - shX, aDy = hdY - shY, aDz = hdZ - shZ;
        const aLen2 = aDx * aDx + aDy * aDy + aDz * aDz;
        const pDx = absX - shX, pDy = wy - shY, pDz = wz - shZ;
        const tArm = (pDx * aDx + pDy * aDy + pDz * aDz) / aLen2; // 0.0=shoulder, 0.50=elbow, 1.0=exact wrist joint!
        // Perpendicular distance from arm centerline (ensures torso/head skin is never touched)
        const armPerp2 = (pDx - tArm * aDx) ** 2 + (pDy - tArm * aDy) ** 2 + (pDz - tArm * aDz) ** 2;
        const minArmX = gKey === 'male2' ? 0.102 : (gKey === 'female2' ? 0.095 : (isFem ? 0.095 : 0.118));
        const maxPerp2 = isV2 ? 0.0056 : 0.0110;
        const isArmSkin = absX > minArmX && wy > 0.34 && wy < 0.68 && armPerp2 < maxPerp2;

        // A) LONG-SLEEVE TOP (hoodie / sweatshirt / tracksuit sleeves stopping cleanly at wrist!)
        const inLongSleeveZone = isLongSleeve && outId !== 'default' && isArmSkin && tArm >= 0.18 && tArm <= 0.95;
        // B) PRO ATHLETIC COMPRESSION ARM SLEEVE (racket arm: upper bicep -> cleanly ends BEFORE wrist at tArm=0.92!)
        const onRacketSide = isLeft ? (wx > 0) : (wx < 0);
        const inArmSleeveZone = hasArmSlv && !inLongSleeveZone && isArmSkin && onRacketSide && tArm >= 0.24 && tArm <= 0.92;
        // C) LONG PANTS (denim / jogger / tracksuit covering both legs down to ankle!)
        const inLongPantsZone = isLongPants && outId !== 'default' && wy >= 0.092 && wy <= 0.32 && absX < 0.135;
        // D) PRO ATHLETIC LEG SLEEVE / KNEE BRACE / FULL TIGHTS (calibrated to exact GLB knee & ankle joints!)
        const kneeY = gKey === 'female2' ? 0.255 : (gKey === 'male2' ? 0.243 : (isFem ? 0.243 : 0.247));
        const ankleTopY = gKey === 'female2' ? 0.108 : (gKey === 'male2' ? 0.105 : (isFem ? 0.108 : 0.102));
        const legZCenter = gKey === 'female2' ? 0.013 : (gKey === 'male2' ? -0.017 : (isFem ? 0.022 : -0.010));
        let inLegSleeveZone = false;
        if (hasLegSlv && !inLongPantsZone && absX < 0.135) {
          if (legStyle === 'calf') inLegSleeveZone = (wy >= ankleTopY && wy <= kneeY - 0.028);
          else if (legStyle === 'knee') inLegSleeveZone = (wy >= kneeY - 0.046 && wy <= kneeY + 0.046);
          else if (legStyle === 'full') inLegSleeveZone = (wy >= ankleTopY && wy <= 0.312);
        }

        if (inLongSleeveZone) {
          const sh = Math.max(0.45, Math.min(1.12, luma01 * 1.18 + 0.08));
          const isCuff = tArm > 0.87;
          let col = isCuff ? topC3 : topC1;
          dst[p4]     = Math.min(255, Math.round(col[0] * sh));
          dst[p4 + 1] = Math.min(255, Math.round(col[1] * sh));
          dst[p4 + 2] = Math.min(255, Math.round(col[2] * sh));
          dst[p4 + 3] = 255;
        } else if (inArmSleeveZone) {
          // Smooth Anti-Aliased Compression Arm Sleeve (clean soft cuffs — zero sawtooth edge!)
          const fabricSh = Math.max(0.56, Math.min(1.06, 0.58 + luma01 * 0.48));
          const isWristCuff = (tArm >= 0.875 && tArm <= 0.92);
          const isBicepCuff = (tArm >= 0.24 && tArm <= 0.285);
          const isCuffTrim = (tArm >= 0.862 && tArm < 0.875) || (tArm > 0.285 && tArm <= 0.298);
          const isElbowKnit = (tArm >= 0.46 && tArm <= 0.54);
          const isOuterSeam = Math.abs(pDz - tArm * aDz) < 0.0055 && (pDy - tArm * aDy) > 0.008 && tArm > 0.34 && tArm < 0.82;
          const isEnercore = slvItem && slvItem.brand === 'ENERCORE';
          let col = slvC1;
          let shMul = 1.0;
          if (isCuffTrim) { col = slvC2; }
          else if (isWristCuff || isBicepCuff) { col = slvC1; shMul = 0.86; }
          else if (isOuterSeam && isEnercore) { col = slvC2; }
          else if (isElbowKnit) { shMul = 0.92; }
          // Soft 2-pixel feather at bicep & wrist cuff boundaries!
          const aEdge = Math.min(1, Math.min((tArm - 0.24) / 0.025, (0.92 - tArm) / 0.025));
          const skinR = Math.min(255, br * 1.05 + 6), skinG = Math.min(255, bg * 1.02 + 2), skinB = Math.min(255, bb * 0.98);
          const fr = col[0] * fabricSh * shMul, fg = col[1] * fabricSh * shMul, fb = col[2] * fabricSh * shMul;
          dst[p4]     = Math.min(255, Math.round(skinR * (1 - aEdge) + fr * aEdge));
          dst[p4 + 1] = Math.min(255, Math.round(skinG * (1 - aEdge) + fg * aEdge));
          dst[p4 + 2] = Math.min(255, Math.round(skinB * (1 - aEdge) + fb * aEdge));
          dst[p4 + 3] = 255;
        } else if (inLongPantsZone) {
          const sh = Math.max(0.42, Math.min(1.15, luma01 * 1.12 + 0.08));
          const isSideStripe = (pantsStyle === 'track') && (Math.abs(wz) < 0.022) && (absX > 0.072);
          const col = isSideStripe ? topC3 : shCol;
          const grain = (pantsStyle === 'denim') ? ((((i * 1103515245) >>> 24) & 15) - 7) : 0;
          dst[p4]     = Math.max(0, Math.min(255, Math.round(col[0] * sh + grain)));
          dst[p4 + 1] = Math.max(0, Math.min(255, Math.round(col[1] * sh + grain)));
          dst[p4 + 2] = Math.max(0, Math.min(255, Math.round(col[2] * sh + grain)));
          dst[p4 + 3] = 255;
        } else if (inLegSleeveZone) {
          // Smooth Anti-Aliased Calf Sleeve / Knee Brace / Compression Tights!
          const fabricSh = Math.max(0.56, Math.min(1.06, 0.58 + luma01 * 0.48));
          const legCenterX = wx >= 0 ? (isFem ? 0.060 : 0.067) : (isFem ? -0.056 : -0.063);
          const isOuterSide = Math.abs(wx) > Math.abs(legCenterX) + 0.022;
          const isFrontLeg = (wz - legZCenter) > 0.014;
          const isBackLeg  = (wz - legZCenter) < -0.014;
          const topY = legStyle === 'calf' ? (kneeY - 0.028) : (legStyle === 'knee' ? (kneeY + 0.046) : 0.312);
          const botY = legStyle === 'knee' ? (kneeY - 0.046) : ankleTopY;
          const isElasticCuff = (wy < botY + 0.011 || wy > topY - 0.011);
          const isCuffTrim    = (wy >= botY + 0.011 && wy < botY + 0.016) || (wy <= topY - 0.011 && wy > topY - 0.016);
          const distKnee = Math.hypot((wx - legCenterX) * 1.15, wy - kneeY);
          const isPatellaRing = (legStyle === 'knee') && isFrontLeg && distKnee > 0.014 && distKnee < 0.021;
          const isKneeKnit    = (legStyle === 'full') && Math.abs(wy - kneeY) < 0.018;
          const isSideSeam = (legStyle === 'full') && isOuterSide && Math.abs(wz - legZCenter) < 0.007 && wy > botY + 0.02 && wy < topY - 0.02;
          const isAchillesRib = (legStyle === 'calf') && isBackLeg && Math.abs(wx - legCenterX) < 0.008 && wy > botY + 0.018 && wy < topY - 0.018;
          let col = legC1;
          let shMul = 1.0;
          if (isCuffTrim || isPatellaRing || isSideSeam) { col = legC2; }
          else if (isElasticCuff) { col = legC1; shMul = 0.86; }
          else if (isKneeKnit || isAchillesRib) { shMul = 0.92; }
          const lEdge = Math.min(1, Math.min((wy - botY) / 0.0055, (topY - wy) / 0.0055));
          const skinR = Math.min(255, br * 1.05 + 6), skinG = Math.min(255, bg * 1.02 + 2), skinB = Math.min(255, bb * 0.98);
          const fr = col[0] * fabricSh * shMul, fg = col[1] * fabricSh * shMul, fb = col[2] * fabricSh * shMul;
          dst[p4]     = Math.min(255, Math.round(skinR * (1 - lEdge) + fr * lEdge));
          dst[p4 + 1] = Math.min(255, Math.round(skinG * (1 - lEdge) + fg * lEdge));
          dst[p4 + 2] = Math.min(255, Math.round(skinB * (1 - lEdge) + fb * lEdge));
          dst[p4 + 3] = 255;
        } else if (tintSkin && skinRgb) {
          // User-selected Skin Color Palette (warm, vibrant, zero muddy gray!)
          const tone = Math.pow(Math.max(0.26, Math.min(1.06, luma01 * 1.12 + 0.05)), 0.86);
          const warmSub = (1 - Math.min(1, tone)) * 0.12;
          const sr = skinRgb[0] * Math.min(1.08, tone + warmSub);
          const sg = skinRgb[1] * Math.min(1.05, tone + warmSub * 0.42);
          const sb = skinRgb[2] * Math.min(1.02, tone * 0.96);
          dst[p4]     = Math.min(255, Math.round(sr * 0.85 + br * 0.15));
          dst[p4 + 1] = Math.min(255, Math.round(sg * 0.85 + bg * 0.15));
          dst[p4 + 2] = Math.min(255, Math.round(sb * 0.85 + bb * 0.15));
          dst[p4 + 3] = 255;
        } else {
          // Keep original skin unchanged when only equipment changes.
          dst[p4]     = Math.min(255, br);
          dst[p4 + 1] = Math.min(255, bg);
          dst[p4 + 2] = Math.min(255, bb);
          dst[p4 + 3] = 255;
        }
      } else {
        dst[p4] = br; dst[p4 + 1] = bg; dst[p4 + 2] = bb; dst[p4 + 3] = 255;
      }
    }
    // 1-Pass Region-Boundary Anti-Aliasing Filter (smooths sawtooth seams along collars, sleeves, shorts hems & shoes; keeps eyes/lips 100% sharp!)
    const snapRgb = new Uint8ClampedArray(dst);
    for (let y = 1; y < S - 1; y++) {
      const row = y * S;
      for (let x = 1; x < S - 1; x++) {
        const idx = row + x;
        const rc = region[idx];
        if (rc === 0 || (rc === 5 && !tintSkin && posYMap[idx] > 7150)) continue;
        const rL = region[idx - 1], rR = region[idx + 1], rU = region[idx - S], rD = region[idx + S];
        if ((rL && rL !== rc) || (rR && rR !== rc) || (rU && rU !== rc) || (rD && rD !== rc)) {
          const p4 = idx * 4;
          const pL = (idx - 1) * 4, pR = (idx + 1) * 4, pU = (idx - S) * 4, pD = (idx + S) * 4;
          dst[p4]     = Math.round(snapRgb[p4] * 0.56 + (snapRgb[pL] + snapRgb[pR] + snapRgb[pU] + snapRgb[pD]) * 0.11);
          dst[p4 + 1] = Math.round(snapRgb[p4 + 1] * 0.56 + (snapRgb[pL + 1] + snapRgb[pR + 1] + snapRgb[pU + 1] + snapRgb[pD + 1]) * 0.11);
          dst[p4 + 2] = Math.round(snapRgb[p4 + 2] * 0.56 + (snapRgb[pL + 2] + snapRgb[pR + 2] + snapRgb[pU + 2] + snapRgb[pD + 2]) * 0.11);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    dynTex = new THREE.CanvasTexture(cv);
    dynTex.colorSpace = THREE.SRGBColorSpace;
    dynTex.flipY = false;
    dynTex.anisotropy = maxAniso;
    dynTex.minFilter = THREE.LinearMipmapLinearFilter;
    dynTex.magFilter = THREE.LinearFilter;
    dynTex.generateMipmaps = true;
    dynTex.needsUpdate = true;
    // Strict VRAM cache cap on mobile (5) vs desktop (12)
    const maxDynCache = isMobileViewport ? 4 : 12;
    while (_tripoDynTexCache.size >= maxDynCache) {
      const oldestKey = _tripoDynTexCache.keys().next().value;
      _tripoDynTexCache.get(oldestKey)?.dispose();
      _tripoDynTexCache.delete(oldestKey);
    }
    _tripoDynTexCache.set(texKey, dynTex);
  }

  // CRITICAL: Only apply dynTex to the character's SkinnedMesh body — NEVER overwrite racket strings or accessories!
  p.customModel.traverse((o) => {
    if (o.isSkinnedMesh && o.material && o.material.map !== dynTex) {
      o.material.map = dynTex;
      o.material.needsUpdate = true;
    }
  });
}

function syncTripoGearAttachments(p, gear) {
  if (!p || !p.customModel || !p.customIsTripo || !p.customBones) return;
  const g = gear || p._lastGearSet || (p.id === 1 && typeof getLocalGearSet === 'function' ? getLocalGearSet() : null);
  if (g) p._lastGearSet = { ...g };
  if (!g) return;
  applyTripoDynamicTexture(p, g);

  const cb = p.customBones;
  const isFem = Boolean(p.isFemale);
  const gKey = p.modelKey || getModelKeyFromCharId(g.charId || p.charId, isFem);
  const isLeft = p.handedness === 'left';
  // Optimization: Only rebuild 3D headband/goggles/crown/wristband when those exact slots or model/hand changed!
  const attachSig = `${gKey}|${isLeft ? 'L' : 'R'}|${g.wrist || 'none'}|${g.acc || 'no_band'}`;
  if (p._tripoGearAttachSig === attachSig && Array.isArray(p._tripoGearGroups)) return;
  p._tripoGearAttachSig = attachSig;

  // Clean up previous attached 3D gear meshes cleanly (zero WebGL memory leak!)
  if (p._tripoGearGroups && p._tripoGearGroups.length) {
    p._tripoGearGroups.forEach(disposeTripoGearGroup);
  }
  p._tripoGearGroups = [];
  const rkFore = isLeft ? cb.lFore : cb.rFore;
  const rkArm  = isLeft ? cb.lArm  : cb.rArm;

  // Measured bone-space limb radii (model height ~0.98)
  const rArmRad = isFem ? 0.0285 : 0.0365;
  const rUpRad  = isFem ? 0.0325 : 0.0410;
  const rKneeRad = isFem ? 0.0425 : 0.0465;
  const rCalfRad = isFem ? 0.0385 : 0.0425;

  const reg = (parentBone, grp) => {
    if (!parentBone || !grp) return;
    parentBone.add(grp);
    p._tripoGearGroups.push(grp);
  };

  // 1. WRISTBAND (손목 아대) — plush ribbed terry cuff right above the racket hand!
  const wbItem = (SHOP_ITEMS.wrist || []).find((x) => x.id === (g.wrist || 'none'));
  if (wbItem && wbItem.id !== 'none' && rkFore) {
    const wg = new THREE.Group();
    const wbTex = getTripoGearFabricTex(wbItem.c1 || '#111827', wbItem.c2 || '#f8fafc', 'ribbed');
    const wbMat = new THREE.MeshStandardMaterial({ map: wbTex, roughness: 0.85, metalness: 0.02 });
    const trimMat = new THREE.MeshStandardMaterial({ color: wbItem.c2 || '#f8fafc', roughness: 0.6, metalness: 0.1 });
    // Wrist radius measured on each model; the soft rounded profile sits just above the skin.
    const wr = gKey === 'male2' ? 0.0275 : (gKey === 'female2' ? 0.0245 : (isFem ? 0.0225 : 0.0262));
    const wbY = 0.078, hh = 0.016;
    const prof = [[-1, 0.0005], [-0.94, 0.0032], [-0.72, 0.0052], [-0.3, 0.006], [0.3, 0.006], [0.72, 0.0052], [0.94, 0.0032], [1, 0.0005]];
    const cuff = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([t, d]) => new THREE.Vector2(wr + d, t * hh)), 32), wbMat);
    cuff.position.set(gKey === 'male2' ? -0.0045 : -0.001, wbY, -0.002);
    [-0.42, 0.42].forEach((t) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(wr + 0.0058, 0.0011, 6, 36), trimMat);
      ring.rotation.x = Math.PI * 0.5; ring.position.y = t * hh;
      cuff.add(ring);
    });
    wg.add(cuff);
    reg(rkFore, wg);
  }

  // 2 & 3. ARM SLEEVE & LEG SLEEVE / KNEE BRACE:
  // Rendered 100% skin-tight (spandex compression fit, 360° front & back) directly onto the SkinnedMesh UV texture in applyTripoDynamicTexture!

  // 4. HEAD GEAR (헤어밴드 · 스포츠 고글 · 챔피언 황금 왕관) — level-aligned to character space!
  const accItem = (SHOP_ITEMS.acc || []).find((x) => x.id === (g.acc || 'no_band'));
  if (accItem && accItem.hbStyle && accItem.hbStyle !== 'off' && cb.head && p.customParentRestQ?.head && p.customRestQuat?.head) {
    // Build a level character-space anchor inside Head bone (cancels Head's tilted rest rotation!)
    const headWorldRestQ = p.customParentRestQ.head.clone().multiply(p.customRestQuat.head).normalize();
    const hg = new THREE.Group();
    hg.quaternion.copy(headWorldRestQ).invert();

    const style = accItem.hbStyle;
    const hbRx = gKey === 'male2' ? 0.108 : (gKey === 'female2' ? 0.096 : (isFem ? 0.104 : 0.095));
    const hbRz = gKey === 'male2' ? 0.110 : (gKey === 'female2' ? 0.140 : (isFem ? 0.114 : 0.103));
    const hbY  = gKey === 'male2' ? 0.110 : (gKey === 'female2' ? 0.108 : (isFem ? 0.106 : 0.104));
    const hbZ  = gKey === 'male2' ? 0.022 : (gKey === 'female2' ? -0.010 : (isFem ? 0.018 : 0.002));
    const hbRxRot = gKey === 'male2' ? -0.12 : (gKey === 'female2' ? -0.16 : (isFem ? -0.17 : -0.13));
    const headTop = gKey === 'male2' ? 0.212 : (gKey === 'female2' ? 0.208 : (isFem ? 0.214 : 0.208));
    const headZ = isFem ? 0.0 : 0.012;
    if (style === 'shades') {
      // 8487.jpg: Sleek Curved Wrap-Around Pro Polarized Sports Sunglasses (VN7501CS aerodynamic shield + nose cutout + matte-black frame & temple arms!)
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.34, metalness: 0.32 });
      const lensMat  = new THREE.MeshStandardMaterial({
        color: 0x475569, emissive: 0x0f172a, emissiveIntensity: 0.14,
        roughness: 0.08, metalness: 0.92, transparent: true, opacity: 0.92, side: THREE.DoubleSide
      });

      const eyeY = gKey === 'male2' ? 0.078 : (gKey === 'female2' ? 0.074 : (isFem ? 0.062 : 0.066));
      const frontZ = gKey === 'male2' ? 0.124 : (gKey === 'female2' ? 0.136 : (isFem ? 0.138 : 0.106));
      const bendR = (gKey === 'male2' || gKey === 'female2') ? 0.088 : (isFem ? 0.092 : 0.084);
      const halfW = (gKey === 'male2' || gKey === 'female2') ? 0.072 : (isFem ? 0.072 : 0.066);
      const lensH = isFem ? 0.032 : 0.030;

      const buildCurvedShield = (zOff, scaleX, scaleY, mat) => {
        const segX = 28, segY = 6;
        const positions = [];
        const indices = [];
        for (let iy = 0; iy <= segY; iy++) {
          const ty = iy / segY;
          for (let ix = 0; ix <= segX; ix++) {
            const tx = (ix / segX) * 2 - 1;
            const ax = Math.abs(tx);
            const topY = lensH * (0.48 - 0.08 * ax * ax) * scaleY;
            let botY = -lensH * (0.50 - 0.18 * Math.pow(ax, 1.6)) * scaleY;
            if (ax < 0.24) {
              const nk = 1 - ax / 0.24;
              botY = botY + lensH * 0.56 * nk * nk * scaleY;
            }
            const y = botY + (topY - botY) * ty;
            const ang = tx * (halfW * scaleX) / bendR;
            const x = Math.sin(ang) * (bendR + zOff);
            const z = (frontZ - bendR) + Math.cos(ang) * (bendR + zOff);
            positions.push(x, eyeY + y, z);
          }
        }
        for (let iy = 0; iy < segY; iy++) {
          for (let ix = 0; ix < segX; ix++) {
            const a = iy * (segX + 1) + ix;
            const b = a + 1;
            const c = a + (segX + 1);
            const d = c + 1;
            indices.push(a, b, d, a, d, c);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, mat);
      };

      hg.add(buildCurvedShield(0.002, 1.0, 1.0, lensMat));

      const browPts = [];
      for (let i = 0; i <= 24; i++) {
        const tx = (i / 24) * 2 - 1;
        const ax = Math.abs(tx);
        const ang = tx * (halfW * 1.03) / bendR;
        const bx = Math.sin(ang) * (bendR + 0.003);
        const bz = (frontZ - bendR) + Math.cos(ang) * (bendR + 0.003);
        const by = eyeY + lensH * (0.49 - 0.08 * ax * ax);
        browPts.push(new THREE.Vector3(bx, by, bz));
      }
      hg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(browPts), 28, 0.0034, 8, false), frameMat));

      const botPts = [];
      for (let i = 0; i <= 24; i++) {
        const tx = (i / 24) * 2 - 1;
        const ax = Math.abs(tx);
        const ang = tx * (halfW * 1.01) / bendR;
        const bx = Math.sin(ang) * (bendR + 0.0026);
        const bz = (frontZ - bendR) + Math.cos(ang) * (bendR + 0.0026);
        let by = -lensH * (0.50 - 0.18 * Math.pow(ax, 1.6));
        if (ax < 0.24) { const nk = 1 - ax / 0.24; by += lensH * 0.56 * nk * nk; }
        botPts.push(new THREE.Vector3(bx, eyeY + by, bz));
      }
      hg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botPts), 28, 0.0022, 6, false), frameMat));

      [-1, 1].forEach((sx) => {
        const endAng = sx * (halfW * 1.03) / bendR;
        const x0 = Math.sin(endAng) * (bendR + 0.003);
        const z0 = (frontZ - bendR) + Math.cos(endAng) * (bendR + 0.003);
        const y0 = eyeY + lensH * 0.38;
        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x0, y0, z0),
          new THREE.Vector3(sx * (isFem ? 0.080 : 0.072), y0 - 0.002, z0 - 0.042),
          new THREE.Vector3(sx * (isFem ? 0.078 : 0.070), y0 - 0.014, z0 - 0.088),
        ]);
        hg.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.0030, 6, false), frameMat));
      });
    } else if (style === 'crown') {
      // One continuous band with five points, each tipped with a pearl, pressed down into the hair
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide });
      const gemMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xbe123c, emissiveIntensity: 0.4, roughness: 0.15, metalness: 0.5 });
      const geo = new THREE.CylinderGeometry(0.066, 0.06, 0.04, 60, 1, true);
      const gp = geo.attributes.position;
      for (let i = 0; i < gp.count; i++) {
        if (gp.getY(i) < 0) continue;
        const t = ((Math.atan2(gp.getX(i), gp.getZ(i)) / (Math.PI * 2)) * 5 + 5) % 1;
        gp.setY(i, 0.004 + 0.034 * Math.abs(t - 0.5) * 2);
      }
      geo.computeVertexNormals();
      const crown = new THREE.Group();
      crown.add(new THREE.Mesh(geo, goldMat));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0605, 0.0032, 8, 40), goldMat);
      rim.rotation.x = Math.PI / 2; rim.position.y = -0.019; crown.add(rim);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), goldMat);
        ball.position.set(Math.sin(ang) * 0.068, 0.041, Math.cos(ang) * 0.068); crown.add(ball);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0078, 0), gemMat);
        gem.position.set(Math.sin(ang) * 0.063, -0.003, Math.cos(ang) * 0.063); crown.add(gem);
      }
      crown.position.set(0, headTop + 0.006, headZ); crown.rotation.x = -0.1;
      hg.add(crown);
    } else if (style === 'visor') {
      const mat = new THREE.MeshStandardMaterial({ color: accItem.c1, roughness: 0.7, side: THREE.DoubleSide });
      const trim = new THREE.MeshStandardMaterial({ color: accItem.c2, roughness: 0.6, side: THREE.DoubleSide });
      const band = new THREE.Mesh(new THREE.LatheGeometry([[0.985, -0.015], [1.03, -0.012], [1.04, 0], [1.03, 0.012], [0.985, 0.015]].map(([a, c]) => new THREE.Vector2(a, c)), 48), mat);
      const brimPos = [], brimIdx = [], N = 28, M = 6;
      for (let a = 0; a <= N; a++) for (let k = 0; k <= M; k++) {
        const ang = (a / N - 0.5) * 2.1, t = k / M, out1 = 1.02 + 0.56 * t * Math.cos(ang * 1.48);
        brimPos.push(Math.sin(ang) * out1, -0.006 - 0.006 * t - 0.022 * t * Math.sin(ang) ** 2, Math.cos(ang) * out1);
      }
      for (let a = 0; a < N; a++) for (let k = 0; k < M; k++) { const q = a * (M + 1) + k; brimIdx.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); }
      const brimGeo = new THREE.BufferGeometry();
      brimGeo.setAttribute('position', new THREE.Float32BufferAttribute(brimPos, 3)); brimGeo.setIndex(brimIdx); brimGeo.computeVertexNormals();
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(1.038, 0.0022, 6, 48), trim); stripe.rotation.x = Math.PI / 2;
      const cap = new THREE.Group(); cap.add(band, new THREE.Mesh(brimGeo, mat), stripe);
      cap.scale.set(hbRx, 1, hbRz); stripe.scale.z = 1;
      cap.position.set(0, hbY + 0.004, hbZ); cap.rotation.x = hbRxRot;
      hg.add(cap);
    } else if (style === 'ears' || style === 'sprout') {
      const mat = new THREE.MeshStandardMaterial({ color: accItem.c1, roughness: 0.75 });
      const inner = new THREE.MeshStandardMaterial({ color: accItem.c2, roughness: 0.8 });
      if (style === 'ears') {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 40, Math.PI), mat);
        arch.scale.set(hbRx * 1.0, headTop - hbY + 0.0, 0.1); arch.position.set(0, hbY - 0.004, headZ - 0.012);
        hg.add(arch);
        [-1, 1].forEach((sx) => {
          const ear = new THREE.Group();
          const outer = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.078, 20), mat); outer.scale.z = 0.5;
          const pink = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.052, 20), inner); pink.scale.z = 0.4; pink.position.set(0, -0.005, 0.0115);
          ear.add(outer, pink); ear.position.set(sx * hbRx * 0.58, headTop + 0.03, headZ + 0.004); ear.rotation.z = -sx * 0.38;
          hg.add(ear);
        });
      } else {
        const sprout = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0036, 0.06, 8), mat); sprout.add(stem);
        [-1, 1].forEach((sx) => {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 10), sx > 0 ? mat : inner);
          leaf.scale.set(1, 0.2, 0.58); leaf.position.set(sx * 0.021, 0.036, 0); leaf.rotation.z = sx * 0.5; sprout.add(leaf);
        });
        sprout.position.set(0, headTop + 0.014, headZ);
        hg.add(sprout);
      }
    } else {
      // 3D Sculpted Plush Contoured Athletic Headband (rounded puffy bevel cross-section hugging forehead & back of head like 614f0160 / a2e1a8c8!)
      const hbTex = getTripoGearFabricTex(accItem.c1 || '#2563eb', accItem.c2 || '#f8fafc', style === 'ribbed' ? 'ribbed' : (style === 'melange' ? 'melange' : (style === 'solid' ? 'solid' : 'tech')));
      const hbMat = new THREE.MeshStandardMaterial({ map: hbTex, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide });
      const bh = 0.0155;
      const hbProf = [
        new THREE.Vector2(0.955, -bh),
        new THREE.Vector2(1.010, -bh * 0.82),
        new THREE.Vector2(1.032, -bh * 0.36),
        new THREE.Vector2(1.036,  0.0),
        new THREE.Vector2(1.032,  bh * 0.36),
        new THREE.Vector2(1.010,  bh * 0.82),
        new THREE.Vector2(0.955,  bh),
      ];
      const hbGeo = new THREE.LatheGeometry(hbProf, 48);
      const band = new THREE.Mesh(hbGeo, hbMat);
      band.scale.set(hbRx, 1.0, hbRz);
      band.position.set(0, hbY, hbZ);
      band.rotation.x = hbRxRot;
      hg.add(band);
    }
    reg(cb.head, hg);
  }
}

function bindHumanGltfScene(p, clonedScene, labelText, tintHex = null, modelKey = null) {
  if (p.customModel) p.root.remove(p.customModel);
  p.rig.group.visible = false;
  const m = clonedScene;
  p.lookBlink = null;
  const rawBones = {};
  m.traverse((o) => {
    if (o.isMesh) {
      // On mobile GPUs, skip real-time shadow-map pass for 12k-tri SkinnedMesh (cuts skinning GPU cost ~50%!)
      o.castShadow = canShadow;
      o.receiveShadow = !isMobileViewport;
      if (o.material) {
        const cloneMat = (mt) => {
          const cm = mt.clone();
          cm.userData = { ...(cm.userData || {}), origMap: cm.map || null };
          if (cm.roughness !== undefined) cm.roughness = Math.max(0.86, cm.roughness);
          if (cm.metalness !== undefined) cm.metalness = Math.min(0.04, cm.metalness);
          if (cm.envMapIntensity !== undefined) cm.envMapIntensity = 0.32;
          if (tintHex && cm.color) cm.color.lerp(new THREE.Color(tintHex), 0.34);
          return cm;
        };
        o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material);
        if (modelKey) p.lookBlink = applyCharacterLook(o.material, modelKey);
      }
    }
    if (o.isBone) rawBones[o.name] = o;
  });

  const cb = {
    hips:     findHumanoidBone(rawBones, ['^hip$', 'hips$', 'j_bip_c_hips', '^pelvis$', 'pelvis']),
    waist:    findHumanoidBone(rawBones, ['^waist$', 'waist$']),
    spine:    findHumanoidBone(rawBones, ['^spine01$', '^spine1$', 'spine1$', 'j_bip_c_chest', 'spine$']),
    spine2:   findHumanoidBone(rawBones, ['^spine02$', 'spine2$', 'chest$']),
    neck:     findHumanoidBone(rawBones, ['^necktwist01$', '^neck$', 'neck$']),
    head:     findHumanoidBone(rawBones, ['^head$', 'head$', 'j_bip_c_head']),
    rClav:    findHumanoidBone(rawBones, ['^r_clavicle$', 'rightshoulder$', 'clavicle[_.]?r']),
    lClav:    findHumanoidBone(rawBones, ['^l_clavicle$', 'leftshoulder$', 'clavicle[_.]?l']),
    rArm:     findHumanoidBone(rawBones, ['^r_upperarm$', 'rightarm$', 'j_bip_r_upperarm', 'upperarm[_.]?r', 'arm[_.]?r']),
    rFore:    findHumanoidBone(rawBones, ['^r_forearm$', 'rightforearm$', 'j_bip_r_lowerarm', 'lowerarm[_.]?r', 'forearm[_.]?r']),
    rHand:    findHumanoidBone(rawBones, ['^r_hand$', 'righthand$', 'j_bip_r_hand', 'hand[_.]?r']),
    lArm:     findHumanoidBone(rawBones, ['^l_upperarm$', 'leftarm$', 'j_bip_l_upperarm', 'upperarm[_.]?l', 'arm[_.]?l']),
    lFore:    findHumanoidBone(rawBones, ['^l_forearm$', 'leftforearm$', 'j_bip_l_lowerarm', 'lowerarm[_.]?l', 'forearm[_.]?l']),
    lHand:    findHumanoidBone(rawBones, ['^l_hand$', 'lefthand$', 'j_bip_l_hand', 'hand[_.]?l']),
    rUpLeg:   findHumanoidBone(rawBones, ['^r_thigh$', 'rightupleg$', 'j_bip_r_upperleg', 'thigh[_.]?r']),
    rLeg:     findHumanoidBone(rawBones, ['^r_calf$', 'rightleg$', 'j_bip_r_lowerleg', 'shin[_.]?r', 'calf[_.]?r']),
    rFoot:    findHumanoidBone(rawBones, ['^r_foot$', 'rightfoot$', 'j_bip_r_foot', 'foot[_.]?r']),
    lUpLeg:   findHumanoidBone(rawBones, ['^l_thigh$', 'leftupleg$', 'j_bip_l_upperleg', 'thigh[_.]?l']),
    lLeg:     findHumanoidBone(rawBones, ['^l_calf$', 'leftleg$', 'j_bip_l_lowerleg', 'shin[_.]?l', 'calf[_.]?l']),
    lFoot:    findHumanoidBone(rawBones, ['^l_foot$', 'leftfoot$', 'j_bip_l_foot', 'foot[_.]?l']),
  };
  const isTripoRig = Boolean(rawBones['BoneRoot'] || rawBones['R_Upperarm'] || rawBones['L_Upperarm']);

  // Guaranteed Exact Geometry-Space Box3 Height Normalization (immune to uninitialized SkinnedMesh boneMatrices!)
  m.position.set(0, 0, 0);
  m.scale.setScalar(1);
  m.updateMatrixWorld(true);
  const targetH = p.isFemale ? 1.70 : 1.78;
  const box = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  m.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      if (o.isSkinnedMesh && o.skeleton) {
        try { o.skeleton.update(); } catch (_) {}
      }
      if (o.geometry) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (o.geometry.boundingBox && !o.geometry.boundingBox.isEmpty()) {
          tmpBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
          box.union(tmpBox);
        }
      }
    }
  });
  if (box.isEmpty()) box.setFromObject(m);
  let rawH = box.max.y - box.min.y;
  let minY = box.min.y;
  if (!Number.isFinite(rawH) || rawH < 0.05 || rawH > 5000) {
    rawH = 1.75; minY = 0;
  }
  const scale = Math.max(0.005, Math.min(50, targetH / rawH));
  m.scale.setScalar(scale);
  m.position.y = Number.isFinite(-minY * scale) ? Math.max(-5, Math.min(5, -minY * scale)) : 0;
  p.root.add(m);
  const resolvedModelKey = modelKey || p.modelKey || (p.isFemale ? 'female' : 'male');
  p.modelKey = resolvedModelKey;
  p.customModel = m;
  p.customBones = cb;
  p.customIsTripo = isTripoRig;
  p.customRest = {};
  p.customRestQuat = {};
  p.customParentRestQ = {};
  p.customParentRestInv = {};
  // Compute rest-pose parent orientations in model-local space (immune to arbitrary bone axis conventions!)
  const rootWorldQ = new THREE.Quaternion();
  p.root.updateMatrixWorld(true);
  p.root.getWorldQuaternion(rootWorldQ);
  const rootWorldInv = rootWorldQ.clone().invert();
  // Normalize new characters' narrower rest-pose arms (Sijun ~14.5°, Siyeon ~17°) to match Taeo/Taehee (~45° A-pose)
  // so every badminton idle, ready stance, smash, drive, lunge & racket angle aligns identically!
  if (isTripoRig && (resolvedModelKey === 'male2' || resolvedModelKey === 'female2')) {
    const abductRad = resolvedModelKey === 'male2' ? -0.5585 : -0.4067;
    const zAxis = new THREE.Vector3(0, 0, 1);
    const applyPreAbduct = (bone, rad) => {
      if (!bone || !bone.parent) return;
      const origQ = bone.quaternion.clone();
      const pq = new THREE.Quaternion();
      bone.parent.getWorldQuaternion(pq);
      const localPQ = rootWorldInv.clone().multiply(pq).normalize();
      const localPInv = localPQ.clone().invert();
      const qPre = new THREE.Quaternion().setFromAxisAngle(zAxis, rad);
      bone.quaternion.copy(localPInv).multiply(qPre).multiply(localPQ).multiply(origQ).normalize();
    };
    applyPreAbduct(cb.rArm, abductRad);
    applyPreAbduct(cb.lArm, -abductRad);
    p.root.updateMatrixWorld(true);
  }
  const tmpPQ = new THREE.Quaternion();
  Object.entries(cb).forEach(([k, bone]) => {
    if (!bone) return;
    p.customRest[k] = bone.rotation.clone();
    p.customRestQuat[k] = bone.quaternion.clone();
    if (bone.parent) {
      bone.parent.getWorldQuaternion(tmpPQ);
      const localParentQ = rootWorldInv.clone().multiply(tmpPQ).normalize();
      p.customParentRestQ[k] = localParentQ;
      p.customParentRestInv[k] = localParentQ.clone().invert();
    } else {
      p.customParentRestQ[k] = new THREE.Quaternion();
      p.customParentRestInv[k] = new THREE.Quaternion();
    }
  });
  p.customHipsBaseY = cb.hips ? cb.hips.position.y : 0;
  measureLegs(p, cb);
  p.customBaseModelY = m.position.y;

  // Cache Tripo finger bones & rest quaternions so racket hand curls firmly around the grip
  // and free hand relaxes naturally (zero stiff mannequin open-palm fingers!)
  if (isTripoRig) {
    p.customFingerBones = {};
    p.customFingerRestQ = {};
    ['R_', 'L_'].forEach((pref) => {
      ['Thumb1', 'Thumb2', 'Thumb3', 'Index1', 'Index2', 'Index3', 'Mid1', 'Mid2', 'Mid3', 'Ring1', 'Ring2', 'Ring3', 'Pinky1', 'Pinky2', 'Pinky3'].forEach((fn) => {
        const b = rawBones[pref + fn];
        if (b) {
          p.customFingerBones[pref + fn] = b;
          p.customFingerRestQ[pref + fn] = b.quaternion.clone();
        }
      });
    });
    applyTripoHandGrip(p);
  }

  // Mount Pro Racket cleanly into detected hand bone (respecting Left/Right handedness & Tripo palm crease!)
  const mountHand = p.handedness === 'left' ? (cb.lHand || cb.rHand) : (cb.rHand || cb.lHand);
  if (mountHand && p.activeRacket) {
    m.updateMatrixWorld(true);
    const ws = new THREE.Vector3();
    mountHand.getWorldScale(ws);
    const safeWs = Number.isFinite(ws.x) ? Math.abs(ws.x) : 1;
    const invS = Math.max(0.1, Math.min(200, 1 / Math.max(0.005, safeWs)));
    const isLeftMount = (mountHand === cb.lHand);
    p.activeRacket.scale.setScalar(invS);
    if (isTripoRig) {
      // Verified FK: R_Hand/L_Hand +X points UP, +Y points FORWARD -> rz=-1.18 aligns shaft UP-FORWARD in true shake-hands grip!
      p.activeRacket.position.set(-0.045 * invS, 0.068 * invS, (isLeftMount ? -0.020 : 0.020) * invS);
      p.activeRacket.rotation.set(0.22, 0, -1.18);
    } else {
      p.activeRacket.position.set((isLeftMount ? -0.01 : 0.01) * invS, 0.065 * invS, 0.025 * invS);
      p.activeRacket.rotation.set(0.18, 0, isLeftMount ? Math.PI * 0.42 : -Math.PI * 0.42);
    }
    mountHand.add(p.activeRacket);
  }

  p._tripoGearAttachSig = null;
  if (isTripoRig) syncTripoGearAttachments(p, p._lastGearSet || null);
}

// Production .GLB 3D Humanoid Avatar Loader:
// Priority 1: Local GitHub Pages files (./player_male.glb, ./player_female.glb)
// Priority 2: Official Three.js CDN rigged 3D humanoid models (Xbot.glb / Michelle.glb)
const GLB_AVATAR_SOURCES = {
  male:    ['./player_male.glb?v=20261209g'],
  female:  ['./player_female.glb?v=20261209g'],
  male2:   ['./player_male2.glb?v=20261213a'],
  female2: ['./player_female2.glb?v=20261213a'],
};
const _glbTemplateCache = { male: null, female: null, male2: null, female2: null };
const _glbLoadingState = { male: false, female: false, male2: false, female2: false };
const _glbPendingPlayers = { male: new Set(), female: new Set(), male2: new Set(), female2: new Set() };

function detachCustomGlbFromPlayer(p) {
  if (!p) return;
  const targetWrist = (p.handedness === 'left' && p.rig?.lArm?.wrist) ? p.rig.lArm.wrist : p.rig?.rArm?.wrist;
  if (p.activeRacket && p.activeRacket.parent && p.activeRacket.parent !== targetWrist) {
    p.activeRacket.parent.remove(p.activeRacket);
  }
  if (p.customModel) {
    p.root.remove(p.customModel);
    p.customModel = null;
    p.customBones = null;
    p.customRest = null;
    p.customMixer = null;
    p._glbGenderKey = null;
  }
  if (p.rig && p.rig.group) {
    p.rig.group.visible = true;
    if (p.activeRacket && targetWrist) {
      p.activeRacket.scale.setScalar(1);
      p.activeRacket.position.set(0, 0, 0);
      p.activeRacket.rotation.set(Math.PI * 0.48, 0, 0);
      targetWrist.add(p.activeRacket);
    }
  }
}

function preloadGlbTemplate(gKey) {
  const urls = GLB_AVATAR_SOURCES[gKey];
  if (!urls || !urls.length || _glbTemplateCache[gKey] || _glbLoadingState[gKey]) return;
  _glbLoadingState[gKey] = true;
  gltfLoader.load(
    urls[0],
    (gltf) => {
      _glbLoadingState[gKey] = false;
      if (!gltf || !gltf.scene) return;
      _glbTemplateCache[gKey] = gltf.scene;
      // Build UV mask lazily only when custom cosmetics are actually applied (prevents load hitch!)
      _glbPendingPlayers[gKey].forEach((pl) => {
        if (!pl || pl._isUserLocalFileGlb) return;
        const wantKey = pl.modelKey || getModelKeyFromCharId(pl.charId, pl.isFemale);
        if (wantKey !== gKey) return;
        const cloned = SkeletonUtils.clone(_glbTemplateCache[gKey]);
        const cName = (CHAR_PRESETS[pl.charId] && CHAR_PRESETS[pl.charId].name) || (pl.isFemale ? '여자' : '남자');
        bindHumanGltfScene(pl, cloned, `✨ ${pl.id}P 3D ${cName} 캐릭터 적용 완료!`, null, gKey);
        pl._glbGenderKey = gKey;
      });
      _glbPendingPlayers[gKey].clear();
    },
    undefined,
    () => {
      _glbLoadingState[gKey] = false;
      // Fallback to procedural rig ONLY if GLB download actually fails
      _glbPendingPlayers[gKey].forEach((pl) => {
        if (pl && !pl.customModel && pl.rig && pl.rig.group) pl.rig.group.visible = true;
      });
      _glbPendingPlayers[gKey].clear();
    }
  );
}
function loadGlbAvatarForPlayer(p) {
  if (!p || p._isUserLocalFileGlb) return;
  const gKey = p.modelKey || getModelKeyFromCharId(p.charId, p.isFemale);
  for (const pending of Object.values(_glbPendingPlayers)) pending.delete(p);
  const urls = GLB_AVATAR_SOURCES[gKey];
  if (!urls || !urls.length) return;
  if (_glbTemplateCache[gKey]) {
    if (p._glbGenderKey === gKey && p.customModel) return;
    const cloned = SkeletonUtils.clone(_glbTemplateCache[gKey]);
    const cName = (CHAR_PRESETS[p.charId] && CHAR_PRESETS[p.charId].name) || (p.isFemale ? '여자' : '남자');
    bindHumanGltfScene(p, cloned, `✨ ${p.id}P 3D ${cName} 캐릭터 적용 완료!`, null, gKey);
    p._glbGenderKey = gKey;
    return;
  }
  // Hide old procedural rig immediately while GLB loads so old character NEVER flashes!
  if (p.rig && p.rig.group) p.rig.group.visible = false;
  _glbPendingPlayers[gKey].add(p);
  preloadGlbTemplate(gKey);
}
function loadDefaultHumanAvatars() {
  if (p1) loadGlbAvatarForPlayer(p1);
  if (p2) loadGlbAvatarForPlayer(p2);
}
// Lazy-preload ONLY the player's saved character model on boot (prevents mobile OOM/freeze!)
try {
  const _savedBoot = JSON.parse(window.localStorage?.getItem(window.hcProfileKey || 'highclear_profile_v1') || '{}');
  preloadGlbTemplate(getModelKeyFromCharId(_savedBoot.charId, Boolean(_savedBoot.isFemale)));
} catch (_) {
  preloadGlbTemplate('male');
}

document.getElementById('glbFileInput1')?.addEventListener('change', (e) => {
  if (e.target.files?.[0]) attachCustomGlbToPlayer(p1, e.target.files[0]);
});
document.getElementById('glbFileInput2')?.addEventListener('change', (e) => {
  if (e.target.files?.[0]) attachCustomGlbToPlayer(p2, e.target.files[0]);
});

// ============================================================
// 5. GAME STATE & DIRECTIONAL BIOMECHANICS ANIMATION
// ============================================================
function triggerHaptic(pattern) {
  if (typeof userProfile !== 'undefined' && userProfile.hapticEnabled === false) return;
  try { if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(pattern); } catch (_) {}
}

function speakRefereeCall(phrase) {
  if (audio.muted || !phrase) return;
  try {
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') return;
    window.speechSynthesis.cancel();
    const u = new window.SpeechSynthesisUtterance(phrase);
    u.lang = 'en-US';
    u.rate = 1.06;
    u.pitch = 0.94;
    u.volume = 0.85 * audio.level;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

function playTensionHeartbeat() {
  const ctx = audio.ensure(); if (!ctx) return;
  const t = ctx.currentTime;
  [0, 0.19].forEach((delay, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(idx === 0 ? 74 : 62, t + delay);
    osc.frequency.exponentialRampToValueAtTime(36, t + delay + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + delay);
    g.gain.linearRampToValueAtTime(idx === 0 ? 0.28 : 0.20, t + delay + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + delay + 0.16);
    osc.connect(g); audio.route(g, 0.25);
    osc.start(t + delay); osc.stop(t + delay + 0.17);
  });
}

const state = {
  lobbyView: 'home',
  shopSpinAngle: 0,
  isCreatingChar: false,
  serveClock: 8.0,
  serveWarnSec: 4,
  mode: 'ai', aiDiff: 'normal', winPoints: 11,
  phase: 'menu', paused: false, server: 1,
  p1Score: 0, p2Score: 0, p1Sets: 0, p2Sets: 0,
  p1Challenges: 2, p2Challenges: 2,
  lastPointData: null,
  reviewTimer: 0, reviewTarget: { x: 0, z: 0 }, reviewResolved: false,
  rallyCount: 0, bestRally: 0,
  pointPauseTimer: 0, hitStopTimer: 0, slowMoTimer: 0,
  speedLineTimer: 0, impactLightTimer: 0,
  shakeTimer: 0, shakePower: 0, netRipple: 0, netFlashTimer: 0, netFlashColor: 0x34d399, serveGaugePhase: 0,
  camX: 0, camZFollow: 0, camZoom: 0, camMode: 'hero', calloutTimer: 0,
  fxParticles: [], fxRings: [], fxPopups: [], fxDust: [], fxConfetti: [], fxEmotes: [], shuttleTrail: [],
  p2pRole: null, peer: null, conn: null, fastConn: null, p2pHostReady: false, p2pGuestReady: false, p2pRemoteOutfit: 'default', p2pPeerFxSkin: 'default', fxPreviewActive: false, shopSpinVel: 0, shopSpinTarget: null, isDraggingShowroom: false, storyStageIdx: null, storyRivalName: '', storySpeedMul: null, p2pSendTimer: 0,
  p2pRoomCode: '', p2pPingMs: null, p2pPingTimer: 0, p2pRemoteName: '', p2pRemoteTier: '', specConns: [], spectators: [], specCamMode: 'tv', p1Conn: null, p2Conn: null, p1FastConn: null, p2FastConn: null, lobbyMembers: [], myLobbyId: 'host', isRoomHost: false, specP1Name: '1P (방장)', specP2Name: '2P (대기중)', specP1Title: 'rookie', specP2Title: 'rookie', p2pHostProfileCache: null, p2pGuestProfileCache: null,
  gfxQuality: 'high', tutorialActive: false, tutorialStep: 0,
  lessonIdx: 0, lessonHits: 0, machineDir: 'center', machineTimer: 0, machineCycle: 0,
  lastP1ShotType: '', lastP1WasJump: false, footworkIdx: 0, academyCompleted: false,
  needHomeReturn: false, lessonTarget: null, lessonMenu: false,
  storyStageIdx: null, storyRivalName: '', storySpeedMul: null,
  maxSpeedKmh: 0, perfectCount: 0, smashWinners: 0, speedRadarTimer: 0,
};

const shuttle = {
  x: 1.0, y: 1.10, z: 2.4, vx: 0, vy: 0, vz: 0,
  inPlay: false, lastHitter: 0, hitLockTimer: 0,
  isSmash: false, shotStyle: 'clear', hitGrade: 'good',
  impactSquash: 0, isChanceBall: false, chanceNotified: false, feintReadable: false,
};

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

// ============================================================
// AAA ANIMATION ENGINE: 2nd-Order Spring-Damper + 2-Bone Analytical Leg IK
// ============================================================
function springStep(sp, target, omega, zeta, dt) {
  const safeDt = Math.min(0.033, dt);
  const f = 1 + 2 * safeDt * zeta * omega;
  const oo = omega * omega;
  const hoo = safeDt * oo;
  const hhoo = safeDt * hoo;
  const detInv = 1 / (f + hhoo);
  const detX = f * sp.x + safeDt * sp.v + hhoo * target;
  const detV = sp.v + hoo * (target - sp.x);
  sp.x = detX * detInv;
  sp.v = detV * detInv;
  return sp.x;
}

// Analytical Law-of-Cosines 2-Bone Leg IK (Thigh L1=0.35m, Shin L2=0.34m, Sole=0.05m)
// Locks planted feet strictly on court floor (y=0) with zero sliding & zero clipping!
function solveLegIK(hipXOff, hipY, footX, footY, footZ) {
  const L1 = 0.35, L2 = 0.34;
  const dx = footX - hipXOff;
  const dy = footY - hipY; // negative (pointing downward to court)
  const dz = footZ;
  const down = Math.max(0.14, Math.hypot(dx, Math.max(0.08, -dy)));
  const hipZ = Math.max(-0.52, Math.min(0.52, Math.atan2(dx, Math.max(0.18, -dy))));
  const dist = Math.max(0.18, Math.min(L1 + L2 - 0.008, Math.hypot(dz, down)));
  const cosK = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2)));
  const kneeX = Math.PI - Math.acos(cosK);
  const cosB = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
  const baseAng = Math.atan2(dz, down);
  const hipX = -(baseAng + Math.acos(cosB));
  return { hipX, hipZ, kneeX, levelAnkX: -(hipX + kneeX) };
}

const _strikeAt = new THREE.Vector3();
const shuttleSide = (p) => (shuttle.x - p.x) * (-p.attackDir) * (p.handedness === 'left' ? -1 : 1); // + = forehand
// Seconds until a lifted shuttle comes down on this player, or Infinity: time to get side-on behind it.
function overheadIn(p) {
  if (state.phase !== 'rally' || shuttle.lastHitter === p.id || shuttle.isSmash || shuttle.y < 1.9 || shuttle.vz * p.attackDir > 0) return Infinity;
  const fall = Math.max(0, shuttle.y - 2.1), t = Math.max(fall / 7, (shuttle.vy + Math.sqrt(shuttle.vy ** 2 + 2 * GRAVITY * fall)) / GRAVITY);
  return t < 0.5 && Math.hypot(shuttle.x + shuttle.vx * t * 0.8 - p.x, shuttle.z + shuttle.vz * t * 0.8 - p.z) < 1.5 ? t : Infinity;
}
const PLANT_AHEAD = 0.30; // the racket foot is down behind the body well before the arm goes
// ---- Lunge: the foot goes long, the weight follows onto it, sinks, and only then pushes back out ----
const LUNGE_IN = 0.17, LUNGE_DEEP = 0.15, LUNGE_HOLD = 0.27, LUNGE_OUT = 0.62; // seconds; the last three count from contact
function aimLunge(p, cx, cz, t) { // put the foot where the racket can comfortably reach the contact point from
  const L = p.lungeStep, px = p.x + p.vx * t * 0.7, pz = p.z + p.vz * t * 0.7, d = Math.hypot(cx - px, cz - pz) || 1;
  L.dx = (cx - px) / d; L.dz = (cz - pz) / d;
  const reach = Math.max(0.62, Math.min(1.1, d - 0.62));
  L.x = px + L.dx * reach; L.z = pz + L.dz * reach;
}
function lungeBody(p, dt) { // where the lunge carries the hips, as an offset from the player's position
  const L = p.lungeStep;
  if (!L) return null;
  const waiting = p.stroke && 1 - p.swingTimer / Math.max(0.01, p.swingDuration) < 0.32;
  L.t = waiting ? Math.min(LUNGE_IN, L.t + dt) : Math.max(LUNGE_IN, L.t) + dt;
  const after = L.t - LUNGE_IN;
  if (after > LUNGE_OUT || !p.onGround || state.phase === 'serve' || state.phase === 'menu') { p.lungeStep = null; return null; }
  if (p.hitTargetPos && after > 0 && after < 0.03) aimLunge(p, p.hitTargetPos.x, p.hitTargetPos.z, 0);
  const ease = (v) => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };
  const deep = ease(after / LUNGE_DEEP), out = ease((after - LUNGE_HOLD) / (LUNGE_OUT - LUNGE_HOLD));
  const gap = 0.52 - 0.24 * deep, hold = ease(L.t / LUNGE_IN) * (1 - out);
  const x = (L.x - L.dx * gap - p.x) * hold, z = (L.z - L.dz * gap - p.z) * hold, k = Math.min(1, 0.95 / (Math.hypot(x, z) || 1));
  L.drop = 0.05 + (0.11 + 0.15 * deep) * (1 - ease((after - LUNGE_HOLD + 0.05) / 0.16)); // legs straighten first, that is the push
  return { x: x * k, z: z * k };
}
// Which way the hips face, relative to the net (+ = turned to the player's left), and what kind of stroke the feet are serving.
function bodyTurn(p, h, fwdVel, latVel) {
  if (p.swingTimer > 0) {
    if (!(p.lastSwingTimer > 0) || p.swingTimer > p.lastSwingTimer + 0.12) {
      const t = p.hitTargetPos ? 0 : timeToContact(p), at = p.hitTargetPos || shuttle; // where they will meet
      const x = (at.x - p.x + (t && (shuttle.vx - p.vx) * t)) * p.attackDir, z = (at.z - p.z + (t && (shuttle.vz - p.vz) * t)) * p.attackDir; // x: + = left
      const high = /Overhead|Smash|Drop|Feint/.test(p.swingMotion), far = Math.hypot(x, z);
      p.stroke = p.swingMotion === 'serve' ? null : { high, bh: p.swingMotion.startsWith('bh'), angle: Math.atan2(x, Math.max(0.25, z)), aim: Math.atan2(x, z), far,
        round: high && !p.swingMotion.startsWith('bh') && -x * h < BH_LOW,
        defend: !high && shuttle.isSmash && shuttle.lastHitter !== p.id, retreat: high && fwdVel < -0.8 };
      p.lungeStep = null;
      if (!high) p.plantStep = null; // an overhead keeps the foot it has already planted
      if (p.stroke && !high && !p.stroke.defend && far > 0.4 && p.onGround) {
        p.lungeStep = { foot: h === 1 ? 'r' : 'l', t: 0, angle: p.stroke.angle, x: 0, z: 0, dx: 0, dz: 1 };
        aimLunge(p, at.x + (t && shuttle.vx * t), at.z + (t && shuttle.vz * t), t);
      }
    }
    p.lastSwingTimer = p.swingTimer;
    const st = p.stroke;
    if (!st) return 0;
    const at = 1 - p.swingTimer / Math.max(0.01, p.swingDuration);
    if (st.high) { // side-on until the hips drive through
      const k = Math.max(0, Math.min(1, st.bh ? (at - 0.3) / 0.26 : (at - 0.08) / 0.15)), turn = k * k * (3 - 2 * k);
      return (st.bh ? 1.15 - 1.15 * turn : -1.2 + 1.45 * turn) * h;
    }
    return Math.max(-1.05, Math.min(1.05, st.angle * (st.defend ? 0.3 : 0.75)));
  }
  p.lastSwingTimer = 0; p.stroke = null;
  if (!(overheadIn(p) < PLANT_AHEAD)) p.plantStep = null;
  if (p.lungeStep) return Math.max(-1.05, Math.min(1.05, p.lungeStep.angle * 0.75));
  if (state.phase === 'menu' || state.phase === 'serve') return 0;
  if (overheadIn(p) < 1) return (shuttleSide(p) < BH_HIGH ? 0.7 : -1.2) * h;
  const speed = Math.hypot(fwdVel, latVel);
  if (speed < 0.5) return 0;
  const k = Math.min(1, speed / 3);
  if (fwdVel < -0.35 * speed) { // going back: racket shoulder leads, or the other one toward the backhand corner
    const bhCorner = state.phase === 'rally' && shuttle.lastHitter !== p.id && latVel * h < -0.55 * speed && shuttleSide(p) < BH_HIGH;
    return (bhCorner ? 0.5 : -1.05) * h * k;
  }
  if (fwdVel > 0.35 * speed) return Math.atan2(-latVel, fwdVel) * 0.6 * k;
  return -Math.sign(latVel) * 0.15 * k;
}

const readyBeat = (p) => 0.5 + 0.5 * Math.sin(state.playClock * 13 + p.id * 2); // about two bounces a second while waiting
function footPlan(p, h, fwdVel, latVel, wide, serving) {
  const rk = h === 1 ? 'r' : 'l', fr = h === 1 ? 'l' : 'r', speed = Math.hypot(fwdVel, latVel), st = p.stroke;
  const plan = { [rk]: { x: -wide * h, z: serving ? -0.16 : 0.05 }, [fr]: { x: wide * h, z: serving ? 0.16 : -0.05 }, toe: { r: -0.3, l: 0.3 },
    quick: p.swingTimer > 0, split: false, lunge: null, plant: null, gait: null };
  if (!st && speed <= 0.9 && !serving && state.phase === 'rally') plan.bounce = readyBeat(p);
  const at = 1 - p.swingTimer / Math.max(0.01, p.swingDuration);
  const turned = p.root.rotation.y, toBody = (x, z) => Math.atan2(Math.sin(Math.atan2(x, z) - turned), Math.cos(Math.atan2(x, z) - turned));
  if (p.lungeStep && !p.lungeStep.released) { // the last step is always the racket foot, pointing where it goes
    plan.lunge = p.lungeStep;
    plan.toe[rk] = toBody(p.lungeStep.dx, p.lungeStep.dz);
    plan.toe[fr] = 0.7 * h;
  } else if (p.onGround && (st ? st.high : overheadIn(p) < PLANT_AHEAD)) { // racket foot steps back and takes the weight, then comes through with the hips
    const bh = st ? st.bh : shuttleSide(p) < BH_HIGH, through = st && at > (bh ? 0.6 : 0.17);
    if (!through) {
      const back = -p.attackDir, side = -p.attackDir * h; // world directions: away from the net, toward the racket side
      p.plantStep = p.plantStep || { foot: rk, x: side * (bh ? -0.24 : 0.12), z: back * (bh ? 0.22 : 0.46) };
      plan.plant = p.plantStep;
      plan[fr] = bh ? { x: -0.25 * h, z: -0.02 } : { x: 0.24 * h, z: 0.06 }; // with the back turned, the free foot stays on the net side
      plan.toe[rk] = toBody(side * (bh ? -1 : 1), back * 0.25);
      plan.toe[fr] = 0.5 * h;
    } else {
      plan[rk] = { x: -0.13 * h, z: 0.34 }; plan[fr] = { x: (st.round ? 0.36 : 0.15) * h, z: st.round ? -0.16 : -0.30 }; // round the head the free leg lands out wide
      plan.toe[rk] = 0; plan.toe[fr] = 0.8 * h;
      plan.split = !bh && at < 0.42; // the feet change places in one small jump
    }
  } else if (!st && speed <= 0.9 && overheadIn(p) < 1) { // side-on stance: turned hips put the racket foot behind
    plan[rk] = { x: -0.32 * h, z: 0 }; plan[fr] = { x: 0.24 * h, z: 0.04 };
    plan.toe[rk] = -0.1 * h; plan.toe[fr] = 0.7 * h;
  } else if (st && at < 0.62) { // defending: stay wide and low, open the near foot
    plan[rk].x = -0.34 * h; plan[fr].x = 0.34 * h;
    if (st.far > 0.55) { const side = st.bh ? fr : rk; plan[side].x *= 1.35; plan.toe[side] = (side === 'l' ? 1 : -1) * 0.6; }
  } else if (p.splitStepTimer > 0 && speed < 3.2 && state.phase === 'rally') {
    plan[rk].x = -0.33 * h; plan[fr].x = 0.33 * h; plan.split = true;
  } else if (speed <= 0.9 && !serving && state.phase === 'rally' && Math.abs(p.z) < 2.7) {
    plan[rk].z = 0.20; plan[fr].z = -0.14; // at the net the racket foot stays in front
  } else if (speed > 0.9) {
    const cross = fwdVel > 0.75 * speed || state.phase !== 'rally' && fwdVel > 0;
    // Travelling right: the right foot reaches first. Going straight back, the racket foot does.
    const side = Math.abs(latVel) > 0.3 * speed ? (latVel > 0 ? 'r' : 'l') : rk;
    plan.gait = { x: p.vx / speed, z: p.vz / speed, lead: cross ? rk : side, cross };
    if (cross) plan.toe.r = plan.toe.l = 0;
    else plan.toe[side] = (side === 'l' ? 1 : -1) * 0.75;
  }
  return plan;
}

function updatePlayerRigAnimation(p, dt) {
  const r = p.rig;
  const h = p.handedness === 'left' ? -1 : 1; // +1 = Right-handed, -1 = Left-handed!
  updateBlink(p, performance.now(), p.swingTimer > 0 ? 1 - p.swingTimer / p.swingDuration : 0);
  const speedAbs = Math.hypot(p.vx, p.vz);
  const fwdVel = p.vz * p.attackDir;          // + toward net, - toward baseline
  const latVel = p.vx * (-p.attackDir);       // + toward player's right, - toward player's left
  const relLatVel = latVel * h;               // + toward racket/forehand side, - toward backhand side

  const accLat = ((p.vx - p.prevVx) / Math.max(0.008, dt)) * (-p.attackDir);
  const accFwd = ((p.vz - p.prevVz) / Math.max(0.008, dt)) * p.attackDir;
  p.leanX = damp(p.leanX, Math.max(-0.36, Math.min(0.36, latVel * 0.045 + accLat * 0.011)), 10, dt);
  p.leanZ = damp(p.leanZ, Math.max(-0.28, Math.min(0.38, fwdVel * 0.048 + accFwd * 0.010)), 10, dt);
  if (p.diveT > 0) p.leanX = p.leanZ = 0;
  p.prevVx = p.vx; p.prevVz = p.vz;

  if (p.landSquash > 0) p.landSquash = Math.max(0, p.landSquash - dt * 4.2);
  const squashK = Math.sin(p.landSquash * Math.PI);

  const lagKeep = Math.exp(-9 * dt);
  p.lagX = (p.lagX || 0) * lagKeep; p.lagZ = (p.lagZ || 0) * lagKeep;
  p.root.position.set(p.x + p.lagX, p.y, p.z + p.lagZ);
  const diveAt = p.diveT > 0 ? DIVE_SEC - p.diveT : -1;
  if (diveAt >= 0) {
    tiltDive(p, diveAt);
    if (diveAt >= DIVE_LAND && !p.diveLanded) {
      p.diveLanded = true;
      audio.playSmashBoom(0.35); audio.playShoeSqueak(0.7);
      spawnDustPuff(p.x + p.diveX * 0.5, p.z + p.diveZ * 0.5, 7);
      if (p === getLocalControlledPlayer()) { state.shakeTimer = 0.12; state.shakePower = 0.10; triggerHaptic(30); }
    }
  } else {
    p.diveLanded = false;
    p.pivot.quaternion.identity(); p.pivot.position.set(0, 0, 0);
  }
  p.groundRing.position.set(p.x + p.lagX, 0.018, p.z + p.lagZ);
  const ringScale = Math.max(0.6, 1 - p.y * 0.12);
  p.groundRing.scale.set(ringScale, ringScale, 1);
  p.contactShadow.visible = p.root.visible;
  p.contactShadow.position.set(p.x + p.lagX, 0.013, p.z + p.lagZ);
  p.contactShadow.scale.setScalar(1 + p.y * 0.35);
  p.contactShadow.material.opacity = Math.max(0.2, 1 - p.y * 0.6);
  if (p.groundRingOuter) {
    p.groundRingOuter.position.set(p.x, 0.016, p.z);
    const tier = p.groundRingOuter.userData?.tier || 'basic';
    const showOuter = (tier !== 'basic') && p.groundRing.visible;
    p.groundRingOuter.visible = showOuter;
    if (showOuter) {
      const rotSpd = tier === 'gold36' ? 1.35 : (tier === 'kor12' ? 1.05 : 0.72);
      p.groundRingOuter.rotation.y += dt * rotSpd;
      const pulse = tier === 'gold36' ? (1 + Math.sin(performance.now() * 0.006) * 0.05) : 1;
      p.groundRingOuter.scale.set(ringScale * pulse, 1, ringScale * pulse);
    }
  }

  // Diagonal footwork body facing: turn smoothly into corners while running, square crisply toward net during swings/serve!
  const baseYaw = p.attackDir === -1 ? Math.PI : 0;
  let moveYawBias = 0;
  if (p.swingTimer <= 0 && state.phase === 'rally') {
    moveYawBias = Math.max(-0.36, Math.min(0.36, -latVel * 0.055));
    if (fwdVel < -0.55) {
      moveYawBias = (relLatVel >= -0.35 ? -0.38 : 0.38) * h;
    } else if (fwdVel > 0.55 && Math.abs(latVel) > 0.45) {
      moveYawBias = -Math.sign(latVel) * 0.30;
    }
  }
  let yaw = baseYaw + moveYawBias, turnSpeed = p.swingTimer > 0 ? 15 : 10;
  if (diveAt >= 0 && diveAt < 0.72) { // chest toward the dive, then back to the net while getting up
    const toDive = Math.atan2(p.diveX, p.diveZ) - baseYaw;
    yaw = baseYaw + Math.atan2(Math.sin(toDive), Math.cos(toDive)); turnSpeed = 26;
  }
  if (p.customIsTripo && diveAt < 0) { yaw = baseYaw + bodyTurn(p, h, fwdVel, latVel); turnSpeed = p.stroke?.high ? 26 : p.swingTimer > 0 ? 17 : 12; }
  p.root.rotation.y = damp(p.root.rotation.y, yaw, turnSpeed, dt);

  // Subtle Athletic Squash & Stretch (no excessive distortion on 3D rigged athletes!)
  if (p.jumpStretch > 0) p.jumpStretch = Math.max(0, p.jumpStretch - dt * 3.8);
  const stretchK = Math.sin(p.jumpStretch * Math.PI);
  const sy = p.customModel ? (1 + stretchK * 0.06 - squashK * 0.06) : (1 + stretchK * 0.11 - squashK * 0.13);
  const sxz = 1 / Math.sqrt(Math.max(0.82, sy));
  p.root.scale.set(
    damp(p.root.scale.x, sxz, 18, dt),
    damp(p.root.scale.y, sy, 18, dt),
    damp(p.root.scale.z, sxz, 18, dt)
  );

  // Subtle celebration hop when scoring!
  let emoteHop = 0;
  if (p.emote === 'win') {
    p.emotePhase += dt * 9.5;
    emoteHop = Math.abs(Math.sin(p.emotePhase)) * 0.16;
  } else if (p.emote === 'lose') {
    p.emotePhase += dt * 3.0;
  }

  // Rigged characters play a keyframed reaction instead of the plain hop. Both screens pick the same one from the score.
  const reactT = p.emote && p.customIsTripo ? p.emotePhase / (p.emote === 'win' ? 9.5 : 3.0) : -1;
  const reactKind = (state.p1Score + state.p2Score + p.id) % 2;
  if (reactT >= 0) emoteHop = reactionLeap(p.emote, reactKind, reactT);

  // Ground-locked stride hop (eliminates double landing sink into court floor for Tripo 3D models!)
  const stepHop = p.customIsTripo ? (p.onGround && diveAt < 0 ? p.flight || 0 : 0) : (p.onGround && speedAbs > 0.32) ? Math.abs(Math.sin(p.stridePhase)) * 0.052 : 0;
  const rootSquashDrop = p.customModel ? 0 : (squashK * 0.08);
  // A far shuttle pulls the body out over the front foot: past arm and racket length, the lunge covers the rest.
  let outX = 0, outZ = 0;
  if (p.stroke && p.hitTargetPos) {
    const x = (p.hitTargetPos.x - p.x) * p.attackDir, z = (p.hitTargetPos.z - p.z) * p.attackDir;
    p.stroke.far = Math.hypot(x, z); p.stroke.aim = Math.atan2(x, z);
  }
  const lunge = p.customIsTripo && diveAt < 0 ? lungeBody(p, dt) : null;
  if (lunge) { outX = lunge.x; outZ = lunge.z; } else if (p.customIsTripo && diveAt < 0 && p.stroke?.defend) {
    const at = 1 - p.swingTimer / Math.max(0.01, p.swingDuration), k = Math.max(0, Math.min(1, at < 0.4 ? at / 0.3 : (0.95 - at) / 0.45));
    const out = Math.min(0.6, Math.max(0, p.stroke.far - 1.0)) * k * k * (3 - 2 * k), dir = p.stroke.aim + baseYaw;
    outX = Math.sin(dir) * out; outZ = Math.cos(dir) * out;
  }
  if (p.stroke?.high && !p.stroke.round && p.onGround && diveAt < 0) { // get under a shuttle that is not quite overhead
    const at = 1 - p.swingTimer / Math.max(0.01, p.swingDuration), out = Math.min(0.45, Math.max(0, p.stroke.far - 0.5)) * Math.max(0, Math.min(1, at < 0.3 ? at / 0.12 : (0.8 - at) / 0.4));
    outX = Math.sin(p.stroke.aim + baseYaw) * out; outZ = Math.cos(p.stroke.aim + baseYaw) * out;
  }
  if (p.stroke?.round && p.onGround) { // slide under it: the body moves toward the far shoulder
    const at = 1 - p.swingTimer / Math.max(0.01, p.swingDuration), side = ((p.hitTargetPos || shuttle).x - p.x) * p.attackDir * h; // + = away from the racket
    const k = Math.max(0, Math.min(1, at < 0.3 ? at / 0.07 : (0.9 - at) / 0.5)), ahead = ((p.hitTargetPos || shuttle).z - p.z) * p.attackDir;
    outX = p.attackDir * h * Math.min(0.6, Math.max(0, side - 0.15)) * k; outZ = p.attackDir * Math.min(0.45, Math.max(0, ahead - 0.45)) * k;
  }
  p.outX = outX = damp(p.outX || 0, outX, p.stroke?.round ? 18 : 34, dt); p.outZ = outZ = damp(p.outZ || 0, outZ, 34, dt);
  const front = lunge && !p.lungeStep.released && p.feet?.[p.lungeStep.foot];
  if (front && p.lunging && front.t >= 1) { // the planted foot holds the hips within a leg's length, until it pushes off
    const L = p.lungeStep, x = p.x + p.lagX + outX - L.x, z = p.z + p.lagZ + outZ - L.z, far = Math.hypot(x, z);
    if (L.t > LUNGE_IN + LUNGE_HOLD && far > 0.5 || L.t > LUNGE_OUT || far > 1.3) L.released = true;
    else if (far > 0.5) { p.outX = outX += x * (0.5 / far - 1); p.outZ = outZ += z * (0.5 / far - 1); }
  }
  p.root.position.set(p.x + p.lagX + outX, Math.max(0, p.y + stepHop + emoteHop - rootSquashDrop), p.z + p.lagZ + outZ);
  for (const mark of [p.groundRing, p.groundRingOuter, p.contactShadow]) if (mark) { mark.position.x += outX; mark.position.z += outZ; }

  if (p.customModel) {
    if (p.customMixer) p.customMixer.update(dt);
    if (p.customBones && p.customRest) {
      const cb = p.customBones, rest = p.customRest;
      const rkA  = h === 1 ? cb.rArm  : cb.lArm,  rkRest  = h === 1 ? rest.rArm  : rest.lArm;
      const rkF  = h === 1 ? cb.rFore : cb.lFore, rkFRest = h === 1 ? rest.rFore : rest.lFore;
      const rkH  = h === 1 ? cb.rHand : cb.lHand, rkHRest = h === 1 ? rest.rHand : rest.lHand;
      const frA  = h === 1 ? cb.lArm  : cb.rArm,  frRest  = h === 1 ? rest.lArm  : rest.rArm;
      const frF  = h === 1 ? cb.lFore : cb.rFore, frFRest = h === 1 ? rest.lFore : rest.rFore;
      const rkUp = h === 1 ? cb.rUpLeg : cb.lUpLeg, rkUpR = h === 1 ? rest.rUpLeg : rest.lUpLeg;
      const rkKn = h === 1 ? cb.rLeg   : cb.lLeg,   rkKnR = h === 1 ? rest.rLeg   : rest.lLeg;
      const frUp = h === 1 ? cb.lUpLeg : cb.rUpLeg, frUpR = h === 1 ? rest.lUpLeg : rest.rUpLeg;
      const frKn = h === 1 ? cb.lLeg   : cb.rLeg,   frKnR = h === 1 ? rest.lLeg   : rest.rLeg;

      if (!p.onGround || speedAbs <= 0.28) p.stridePhase += dt * 2.4;

      const amp = Math.min(1, speedAbs / 4.8);
      const s = Math.sin(p.stridePhase), c = Math.cos(p.stridePhase);
      const isSide = Math.abs(latVel) > Math.abs(fwdVel) * 1.15;
      const breathe = Math.sin(performance.now() * 0.0044 + p.id * 1.7) * 0.04;

      const incoming = state.phase === 'rally' && shuttle.lastHitter !== p.id &&
        ((p.id === 1 && shuttle.vz > 0) || (p.id === 2 && shuttle.vz < 0));
      const distToShuttle = Math.hypot(shuttle.x - p.x, shuttle.y - (p.y + 1.48), shuttle.z - p.z);
      const relShuttleSide = (shuttle.x - p.x) * (-p.attackDir) * h; // + forehand, - backhand
      const inServePose = state.phase === 'serve' && state.server === p.id && p.swingTimer <= 0;
      const inReceiveServePose = state.phase === 'serve' && state.server !== p.id && p.swingTimer <= 0;
      const inShowroomIdle = (state.phase === 'menu' && !state.fxPreviewActive && p.swingTimer <= 0);

      // Verified Mixamo Local Axes:
      // Arm: +rotX lowers arm down to side, -rotX raises overhead;
      // RightArm/ForeArm (h=+1): -rotZ swings/bends FORWARD; LeftArm/ForeArm (h=-1): +rotZ swings/bends FORWARD;
      // UpLeg: +rotX lifts thigh FORWARD; Leg: -rotX bends knee BACKWARD!
      const rkFwd = -h;
      const frFwd =  h;

      let hipDrop = squashK * 0.14;
      let spX = inShowroomIdle ? (0.03 + breathe * 0.25) : (0.18 + p.leanZ + breathe * 0.35);
      let spY = inShowroomIdle ? (-0.08 * h) : (-0.18 * h);
      let spZ = inShowroomIdle ? 0 : (p.leanX * 0.65);
      let swX = inShowroomIdle ? (1.08 + breathe * 0.6) : (0.82 + breathe);
      let swZ = inShowroomIdle ? (rkFwd * 0.24) : (rkFwd * 0.62);
      let elZ = inShowroomIdle ? (rkFwd * 0.68) : (rkFwd * 1.15);
      let wrZ = 0;
      let frX = inShowroomIdle ? (1.16 - breathe * 0.6) : (0.94 - breathe);
      let frZ = inShowroomIdle ? (frFwd * 0.14) : (frFwd * 0.45);
      let frElZ = inShowroomIdle ? (frFwd * 0.32) : (frFwd * 0.85);
      let rUX = inShowroomIdle ? 0.04 : 0.26, rUZ = 0, rKX = inShowroomIdle ? -0.06 : -0.50;
      let lUX = inShowroomIdle ? -0.02 : 0.20, lUZ = 0, lKX = inShowroomIdle ? -0.04 : -0.42;
      let hdX = 0, hdY = 0;

      if (!inShowroomIdle) {
        if (inServePose) {
          // Authentic Badminton Serve Hold: free hand holds shuttle forward, racket cocked low & ready!
          hipDrop += 0.06;
          spX = 0.22; spY = -0.26 * h;
          swX = 1.14; swZ = rkFwd * 0.32; elZ = rkFwd * 0.92; wrZ = rkFwd * -0.25;
          frX = 0.72; frZ = frFwd * 0.78; frElZ = frFwd * 0.75;
          rUX = 0.22; rKX = -0.42; lUX = 0.32; lKX = -0.46;
        } else if (inReceiveServePose) {
          // Low Split-Step Receive Stance: knees deeply loaded, racket raised alertly in front!
          hipDrop += 0.12;
          spX = 0.34; spY = -0.14 * h;
          swX = 0.68; swZ = rkFwd * 0.72; elZ = rkFwd * 1.18;
          frX = 0.82; frZ = frFwd * 0.58; frElZ = frFwd * 0.92;
          rUX = 0.42; rKX = -0.76; lUX = 0.36; lKX = -0.70;
        } else if (!p.onGround) {
          // Mid-Air Jump Smash Load!
          spX = -0.22; spY = -0.46 * h;
          rUX = -0.26; rKX = -1.12; lUX = 0.36; lKX = -0.92;
          swX = -1.05; swZ = rkFwd * -0.26; elZ = rkFwd * 1.22; wrZ = rkFwd * -0.35;
          frX = -0.52; frZ = frFwd * 0.62; frElZ = frFwd * 0.62;
        } else if (speedAbs > 0.26) {
          if (isSide) {
            const spr = Math.abs(s) * 0.38 * amp;
            hipDrop += 0.08 * amp;
            rUX = 0.36; rUZ = -spr * h; rKX = -0.68;
            lUX = 0.32; lUZ = spr * h;  lKX = -0.62;
            spY = (relLatVel < -0.3 ? 0.38 : -0.38) * h;
          } else {
            // Full knee-driving badminton sprint footwork!
            hipDrop += 0.06 * amp;
            rUX = s * 0.82 * amp + 0.24; rKX = -Math.max(0.20, -c * 0.95 * amp + 0.48);
            lUX = -s * 0.82 * amp + 0.24; lKX = -Math.max(0.20, c * 0.95 * amp + 0.48);
            spY = (-0.16 - s * 0.20 * amp) * h;
            frZ = frFwd * (0.45 - s * 0.42 * amp);
            frElZ = frFwd * (0.85 + Math.max(0, s) * 0.25 * amp);
          }
        }

        // Incoming Shuttle Trophy Pre-Load (coils torso & raises racket BEFORE impact!)
        if (incoming && p.swingTimer <= 0 && distToShuttle < 5.2 && p.onGround) {
          const prep = Math.max(0, Math.min(1, (5.2 - distToShuttle) / 3.4));
          const isHigh = shuttle.y > 1.85;
          const isBhSide = relShuttleSide < -0.25;
          if (isHigh) {
            spY = (isBhSide ? 0.48 : -0.58) * prep * h;
            spX = 0.18 - 0.28 * prep;
            swX = 0.82 - 1.55 * prep;
            swZ = rkFwd * (isBhSide ? (0.62 + 0.35 * prep) : (0.62 - 0.85 * prep));
            elZ = rkFwd * (1.15 + 0.22 * prep);
            frX = 0.94 - 1.15 * prep;
            frZ = frFwd * (0.45 + 0.25 * prep);
          } else {
            hipDrop += 0.08 * prep;
            spY = (isBhSide ? 0.42 : -0.32) * prep * h;
            swX = 0.82 + 0.22 * prep;
            swZ = rkFwd * (isBhSide ? (0.62 + 0.30 * prep) : (0.62 - 0.35 * prep));
          }
        }

        // Head subtly tracks shuttlecock during rally!
        if (state.phase === 'rally' && shuttle.inPlay) {
          const dySh = shuttle.y - (p.y + 1.55);
          hdX = Math.max(-0.48, Math.min(0.28, -dySh * 0.18));
          hdY = Math.max(-0.42, Math.min(0.42, relShuttleSide * 0.16 * h));
        }
      }

      // Full 14-Stroke Directional Badminton Swing Overlays!
      if (p.swingTimer > 0) {
        const prog = 1 - p.swingTimer / Math.max(0.05, p.swingDuration);
        // Fast explosive acceleration into contact (prog ~0.35) then natural follow-through!
        const whip = prog < 0.38 ? Math.sin((prog / 0.38) * Math.PI * 0.5) : Math.cos(((prog - 0.38) / 0.62) * Math.PI * 0.5);
        const follow = Math.min(1, prog * 1.45);
        const m = p.swingMotion || 'fhOverhead';

        if (m === 'fhJumpSmash' || m === 'fhSmash' || m === 'fhOverhead' || m === 'fhDrop') {
          const isDrop = (m === 'fhDrop');
          const pwr = (m === 'fhJumpSmash' || m === 'fhSmash') ? 1.12 : (isDrop ? 0.72 : 0.96);
          spY = (-0.82 + follow * 1.55 * pwr) * h;
          spX = -0.24 + follow * 0.62 * pwr;
          swX = -1.28 + follow * 2.48 * pwr;
          swZ = rkFwd * (-0.38 + follow * 1.55 * pwr);
          elZ = rkFwd * (1.32 - whip * 1.12);
          wrZ = rkFwd * (-0.35 + whip * 0.95 * pwr);
          frX = -0.35 + follow * 1.48;
          frZ = frFwd * (0.65 - follow * 0.55);
        } else if (m === 'bhOverhead' || m === 'bhDrop') {
          const pwr = m === 'bhDrop' ? 0.75 : 1.05;
          spY = (0.45 + follow * 0.95 * pwr) * h;
          spX = -0.10 + follow * 0.36;
          swX = -0.78 + follow * 1.65 * pwr;
          swZ = rkFwd * (1.12 - follow * 1.68 * pwr);
          elZ = rkFwd * (1.35 - whip * 1.18);
          wrZ = rkFwd * (0.40 - whip * 1.05 * pwr);
        } else if (m === 'fhUnder' || m === 'fhHairpin' || m === 'bhUnder' || m === 'bhHairpin' || m === 'fhFeint' || m === 'bhFeint') {
          const isBh = m.startsWith('bh');
          const isFeint = m.endsWith('Feint');
          hipDrop += 0.24 * whip;
          spX = 0.46 * whip;
          spY = (isBh ? 0.72 : -0.38) * whip * h;
          rUX = 0.95 * whip; rKX = -1.12 * whip; lUX = -0.62 * whip; lKX = -0.38 * whip;
          swX = 1.18 - whip * (isFeint ? 0.48 : 0.32);
          swZ = rkFwd * (isBh ? (0.95 - whip * 1.32) : (0.28 + whip * 0.92));
          elZ = rkFwd * (1.02 - whip * 0.78);
          wrZ = rkFwd * (isFeint ? (-0.45 + whip * 1.15) : (0.35 * whip));
          frX = 1.08; frZ = frFwd * (-0.42 * whip);
        } else if (m === 'fhDrive' || m === 'bhDrive') {
          const isBh = m === 'bhDrive';
          hipDrop += 0.10 * whip;
          spY = (isBh ? (0.42 + follow * 0.55) : (-0.65 + follow * 1.35)) * h;
          spX = 0.24;
          swX = 0.42;
          swZ = rkFwd * (isBh ? (1.15 - follow * 1.68) : (-0.52 + follow * 1.75));
          elZ = rkFwd * (1.12 - whip * 0.88);
          wrZ = rkFwd * (isBh ? (0.35 - whip * 0.95) : (-0.35 + whip * 0.95));
        } else if (m === 'serve') {
          spX = 0.24; spY = (-0.25 + follow * 0.45) * h;
          swX = 1.16 - follow * 0.42;
          swZ = rkFwd * (0.26 + follow * 0.82);
          elZ = rkFwd * (1.02 - whip * 0.62);
          wrZ = rkFwd * (-0.25 + whip * 0.72);
          frX = 0.78 + follow * 0.28; frZ = frFwd * (0.72 - follow * 0.35); frElZ = frFwd * 0.75;
        }
      } else if (p.emote === 'win' && !inShowroomIdle) {
        // Victory Double-Arm Celebration Pump!
        const pump = Math.sin(p.emotePhase * 2.0) * 0.22;
        spX = -0.14;
        swX = -0.95 + pump; swZ = rkFwd * 0.15; elZ = rkFwd * 0.85;
        frX = -0.95 - pump; frZ = frFwd * 0.15; frElZ = frFwd * 0.85;
        hdX = -0.18;
      } else if (p.emote === 'lose' && !inShowroomIdle) {
        // Defeat Shoulder Slump!
        spX = 0.32; hdX = 0.38;
        swX = 1.24; swZ = rkFwd * 0.12; elZ = rkFwd * 0.35;
        frX = 1.24; frZ = frFwd * 0.12; frElZ = frFwd * 0.35;
      }

      const spnSpd = p.swingTimer > 0 ? 18 : 11;
      const armSpd = p.swingTimer > 0 ? 28 : 14;
      if (p.customIsTripo && p.customRestQuat && p.customParentRestQ && p.customParentRestInv) {
        // ============================================================
        // BWF PRO BADMINTON BIOMECHANICS ENGINE (Tripo 78-Bone A-Pose)
        // Character space: +X = left, +Y = up, +Z = forward
        // Verified FK joint trajectories + dynamic hip-drop ground planting
        // ============================================================
        const _eT = p._tripoTmpEuler || (p._tripoTmpEuler = new THREE.Euler(0, 0, 0, 'YXZ'));
        const _qD = p._tripoTmpQD || (p._tripoTmpQD = new THREE.Quaternion());
        const applyTripo = (key, rx, ry, rz, spd, damping = 0.85) => {
          const bone = cb[key], rq = p.customRestQuat[key], pq = p.customParentRestQ[key], pinv = p.customParentRestInv[key];
          if (!bone || !rq || !pq || !pinv) return;
          _eT.set(jointSpring(p, key, 0, rx, spd, damping, dt), jointSpring(p, key, 1, ry, spd, damping, dt), jointSpring(p, key, 2, rz, spd, damping, dt), 'YXZ');
          _qD.setFromEuler(_eT);
          bone.quaternion.copy(pinv).multiply(_qD).multiply(pq).multiply(rq).normalize();
        };
        const rkClavK = h === 1 ? 'rClav' : 'lClav', frClavK = h === 1 ? 'lClav' : 'rClav';
        const rkArmK  = h === 1 ? 'rArm'  : 'lArm',  rkForeK = h === 1 ? 'rFore' : 'lFore', rkHandK = h === 1 ? 'rHand' : 'lHand';
        const frArmK  = h === 1 ? 'lArm'  : 'rArm',  frForeK = h === 1 ? 'lFore' : 'rFore';
        const rkUpK   = h === 1 ? 'rUpLeg' : 'lUpLeg', rkKnK = h === 1 ? 'rLeg' : 'lLeg', rkFtK = h === 1 ? 'rFoot' : 'lFoot';
        const frUpK   = h === 1 ? 'lUpLeg' : 'rUpLeg', frKnK = h === 1 ? 'lLeg' : 'rLeg', frFtK = h === 1 ? 'lFoot' : 'rFoot';

        // Helper: mirror canonical right-handed (h=+1) angles cleanly for left-handed (h=-1) players!
        const M = h;
        const tNow = performance.now() * 0.001;
        const idlePulse = Math.sin(tNow * 3.1 + p.id * 1.7);
        // Light, uneven spring in the knees while waiting
        const readyBounce = (0.5 + 0.5 * Math.sin(tNow * 5.2 + p.id * 1.1)) * (0.012 + 0.008 * Math.sin(tNow * 0.9 + p.id));

        // Canonical Right-Handed Pose Channels (rx, ry, rz) — Full Pelvis-to-Wrist Humanoid Kinetic Chain!
        let hipDropW = 0.075 + squashK * 0.14 + readyBounce;
        let hipX = 0.06, hipY = -0.08, hipZ = 0.0;
        let torsoX = 0.28 + p.leanZ * 0.5, torsoY = -0.16, torsoZ = p.leanX * 0.48 * M;
        let headX = -0.20, headY = 0.18;
        // Racket side: clavicle, upperarm, forearm, wrist
        let rClY = 0, rClZ = 0;
        let rAx = -0.52, rAy = 0.36, rAz = 0.34;
        let rFx = -0.92, rFy = 0.32, rFz = -0.24;
        let rWx = -0.10 + Math.sin(tNow * 3.8 + p.id) * 0.11, rWy = Math.sin(tNow * 2.5 + p.id) * 0.07, rWz = Math.cos(tNow * 2.9 + p.id) * 0.08;
        // Free (balance) arm
        let lClY = 0, lClZ = 0;
        let lAx = -0.38, lAy = -0.28, lAz = -0.30;
        let lFx = -0.78, lFy = -0.28, lFz = 0.22;
        // Legs: thigh (rx<0 = forward), calf (rx>0 = knee bend back), foot
        let rUx = -0.44 - readyBounce * 2.0, rUy = -0.08, rUz = -0.09, rKx = 0.86 + readyBounce * 4.0, rFxA = -0.28;
        let lUx = -0.38 - readyBounce * 2.0, lUy =  0.08, lUz =  0.09, lKx = 0.76 + readyBounce * 4.0, lFxA = -0.24;

        let poseSpd = 13, armMoveSpd = 15, legMoveSpd = 16, torsoLagY = 0, racketPitchExtra = 0, racketRollExtra = 0, fist = 0;
        // Expecting an attack (own lift or clear is up, or a smash is coming): wide, low, racket in front of the stomach.
        const defending = state.phase === 'rally' && (shuttle.lastHitter === p.id ? /clear|under/.test(shuttle.shotStyle) : shuttle.isSmash);
        const swingAt = 1 - p.swingTimer / Math.max(0.01, p.swingDuration);
        let armName = null; // set = arms follow strokePose instead of the joint angles below

        if (inShowroomIdle) {
          // Clean, poised pro athlete showcase stance: racket held cleanly to the side (ZERO face/chest blocking!)
          hipDropW = 0.015 + Math.abs(idlePulse) * 0.006;
          torsoX = 0.04 + idlePulse * 0.018;
          torsoY = -0.06 + Math.sin(tNow * 1.0) * 0.04;
          torsoZ = Math.sin(tNow * 1.2) * 0.02;
          headX = -0.03 + idlePulse * 0.015;
          headY = 0.05 - Math.sin(tNow * 1.0) * 0.05;
          rAx = -0.22 + idlePulse * 0.025; rAy = 0.04; rAz = 0.10;
          rFx = -0.52; rFy = 0.14; rFz = 0.06;
          rWx = -0.08; rWy = 0.0; rWz = 0.18;
          lAx = -0.08 - idlePulse * 0.02; lAy = -0.06; lAz = -0.18;
          lFx = -0.28; lFy = -0.10; lFz = 0.08;
          rUx = -0.06; rUy = -0.05; rUz = -0.05; rKx = 0.12; rFxA = -0.04;
          lUx = -0.02; lUy =  0.05; lUz =  0.05; lKx = 0.08; lFxA = -0.03;
          poseSpd = 8; armMoveSpd = 9; legMoveSpd = 9;
        } else {
          // 1. Base Stance / Footwork Layer
          if (inServePose) {
            hipDropW = 0.075;
            // Shuttle held out in front in the free hand, racket drawn back beside the hip.
            torsoX = 0.20 + readyBounce * 0.6; torsoY = -0.34; torsoZ = 0;
            rAx = 0.42; rAy = 0.22; rAz = 0.18;
            rFx = -0.62; rFy = 0.35; rFz = -0.28;
            rWx = 0.45;
            lAx = -1.02; lAy = 0.12; lAz = -0.12;
            lFx = -0.62; lFy = 0.10; lFz = 0.10;
            headX = 0.10; fist = 0.45;
            rUx = -0.22; rKx = 0.56; lUx = -0.46; lKx = 0.68;
          } else if (inReceiveServePose) {
            // Deep loaded BWF Split-Step Receive Stance
            hipDropW = 0.125 + readyBounce;
            torsoX = 0.44; torsoY = -0.16;
            rAx = -0.76; rAy = 0.58; rAz = 0.15;
            rFx = -1.18; rFy = 0.48; rFz = -0.46;
            lAx = -0.60; lAy = -0.48; lAz = -0.12;
            lFx = -0.95; lFy = -0.45; lFz = 0.34;
            rUx = -0.56; rUz = -0.14; rKx = 1.06; rFxA = -0.36;
            lUx = -0.52; lUz =  0.14; lKx = 0.98; lFxA = -0.34;
          } else if (!p.onGround) {
            // Mid-Air BWF Jump Smash Bow / Scissor-Kick Load!
            hipDropW = 0.0;
            torsoX = -0.28; torsoY = -0.68; torsoZ = -0.14;
            rClY = -0.16; rClZ = -0.28;
            rAx = 0.22; rAy = -0.22; rAz = -1.72;
            rFx = 0.35; rFy = -0.32; rFz = -0.92;
            lAx = -0.92; lAy = -0.12; lAz = 1.38;
            lFx = -0.28; lFy = 0; lFz = 0.15;
            rUx = 0.28; rUz = -0.10; rKx = 1.35; rFxA = 0.35;
            lUx = -0.46; lUz = 0.10; lKx = 1.18; lFxA = 0.28;
            poseSpd = 16; armMoveSpd = 18; legMoveSpd = 18;
          } else if (speedAbs > 0.9 && p.gait) {
            // Upper body stays quiet over the steps: racket carried in front, small counter-turn, lean where the feet push.
            const beat = Math.sin((p.gait.phase + (p.gait.lead === (h === 1 ? 'r' : 'l') ? 0 : 0.5)) * Math.PI * 2);
            hipDropW = 0.07 + 0.05 * amp;
            hipX = 0.08; hipY = (p.gait.cross ? 0.24 : 0.10) * beat * amp; hipZ = 0.07 * beat * amp;
            armName = 'ready';
            torsoX = 0.24 + Math.max(-0.12, Math.min(0.16, fwdVel * 0.035));
            torsoY = -0.12 - (p.gait.cross ? 0.22 : 0.06) * beat * amp;
            torsoZ = p.leanX * 0.9 * M;
          } else if (p.splitStepTimer > 0) {
            // Authentic BWF Split-Step Hop-and-Load when opponent strikes!
            const ss = Math.sin(Math.min(1, p.splitStepTimer / 0.20) * Math.PI);
            hipDropW += 0.075 * ss;
            hipX = 0.14 * ss;
            torsoX += 0.12 * ss;
            rUx = -0.62; rUz = -0.22 * ss - 0.09; rKx = 1.12; rFxA = -0.36;
            lUx = -0.58; lUz =  0.22 * ss + 0.09; lKx = 1.06; lFxA = -0.34;
            armName = defending ? 'guard' : 'ready';
            poseSpd = 22; legMoveSpd = 24;
          } else if (state.phase === 'rally') {
            armName = defending ? 'guard' : 'ready';
            hipDropW = (defending ? 0.15 : 0.10) - 0.028 * readyBeat(p); // light on the toes, never a statue
            [torsoX, torsoY] = strokePose(armName, 1);
          }

          // 2. Readable BWF Pre-Load (Racket Face, Wrist Cock, Elbow Lead & Torso Coil BEFORE Impact!)
          racketPitchExtra = Math.sin(tNow * 4.8 + p.id) * 0.06; // subtle living wrist readiness
          racketRollExtra  = Math.cos(tNow * 3.6 + p.id) * 0.05;
          if (incoming && p.swingTimer <= 0 && distToShuttle < 6.0 && p.onGround) {
            const prep = Math.max(0, Math.min(1, (6.0 - distToShuttle) / 3.6));
            // Overhead only if it will still be high when it gets here, so smashes and drops are met with the racket down.
            const drop = predictShuttleLanding();
            const isHigh = overheadIn(p) < 0.6 || !shuttle.isSmash && shuttle.y > 1.72 && (drop.z - p.z) * p.attackDir < 0.3;
            const isBhSide = relShuttleSide < (isHigh ? BH_HIGH : BH_LOW);
            if (isHigh) armName = isBhSide ? null : 'fhOver';
            const reachLat = Math.max(-1, Math.min(1, relShuttleSide / 1.45)); // real-time lateral body lean toward shuttle!
            const reachHt  = Math.max(-1, Math.min(1, (shuttle.y - 1.55) / 1.15)); // real-time height tracking!
            poseSpd = 19; armMoveSpd = 26;
            hipY = hipY * (1 - prep) + (isBhSide ? 0.36 : -0.40) * prep;
            hipZ = hipZ * (1 - prep) + (-reachLat * 0.16) * prep;
            hipX = hipX * (1 - prep) + (isHigh ? -0.10 : 0.20) * prep;
            if (isHigh) {
              // Overhead Trophy Pre-Load: chest opens side-on, elbow cocks back, wrist cocks 70° so opponent reads overhead threat!
              torsoY = torsoY * (1 - prep) + (isBhSide ? 0.72 : -0.84) * prep;
              torsoX = torsoX * (1 - prep) + (-0.26) * prep;
              torsoZ = torsoZ * (1 - prep) + (isBhSide ? 0.14 : -0.18) * prep;
              torsoLagY = (isBhSide ? -0.18 : 0.20) * prep;
              rClY = (isBhSide ? 0.22 : -0.24) * prep;
              rClZ = -0.34 * prep;
              rAx = rAx * (1 - prep) + (isBhSide ? -0.88 : 0.30) * prep;
              rAy = rAy * (1 - prep) + (isBhSide ? 1.18 : -0.34) * prep;
              rAz = rAz * (1 - prep) + (-1.74) * prep;
              rFx = rFx * (1 - prep) + (isBhSide ? -1.10 : 0.52) * prep;
              rFy = rFy * (1 - prep) + (isBhSide ? 0.65 : -0.58) * prep;
              rFz = rFz * (1 - prep) + (-0.94) * prep;
              rWx = rWx * (1 - prep) + 0.72 * prep;
              rWy = rWy * (1 - prep) + (isBhSide ? -0.35 : 0.42) * prep;
              rWz = rWz * (1 - prep) + (isBhSide ? 0.45 : -0.48) * prep;
              lAx = lAx * (1 - prep) + (-0.94) * prep;
              lAz = lAz * (1 - prep) + 1.42 * prep;
              lFx = lFx * (1 - prep) + (-0.22) * prep;
              racketPitchExtra = -0.38 * prep; // racket head visibly laid back behind head!
              racketRollExtra  = (isBhSide ? 0.35 : -0.28) * prep;
            } else {
              hipDropW += 0.05 * prep;
              torsoY += (isBhSide ? 0.22 : -0.20) * prep;
            }
            torsoZ += (-reachLat * 0.22) * prep;
            rAx += (-reachHt * 0.16) * prep;
          }

          // 4. Full 3-Phase BWF Shot Kinetic Chain (Pelvis/Torso -> Shoulder/Clavicle -> Elbow Lead -> Forearm Pronation & Wrist Whip!)
          torsoLagY = 0; // Authentic spinal twist lag (waist leads chest!)
          if (p.swingTimer > 0) {
            const prog = 1 - p.swingTimer / Math.max(0.01, p.swingDuration);
            const sm = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
            const m = p.swingMotion;
            const reachLatSw = Math.max(-1, Math.min(1, relShuttleSide / 1.50));
            poseSpd = 25; armMoveSpd = 36; legMoveSpd = 24;

            if (m === 'fhSmash' || m === 'fhJumpSmash' || m === 'fhOverhead' || m === 'fhDrop') {
              const isDrop = m === 'fhDrop';
              const isJump = m === 'fhJumpSmash' || !p.onGround;
              const pwr = isDrop ? 0.76 : (m === 'fhJumpSmash' ? 1.15 : 1.02);
              // Impact-Synced Sequential Kinetic Chain (already coiled in pre-load -> instant explosive whip at contact!)
              const kBack = sm(prog / 0.11);
              const kHip  = sm((prog - 0.06) / 0.30);
              const kSh   = sm((prog - 0.10) / 0.30);
              const kWhip = sm((prog - 0.14) / 0.28); // Explosive 120° pronation & wrist snap RIGHT at contact!
              const kFT   = sm((prog - 0.46) / 0.54);
              racketPitchExtra = prog < 0.11 ? -0.45 : (-0.45 + 1.15 * kWhip - 0.55 * kFT);
              racketRollExtra  = -0.32 + 0.92 * kWhip - 0.45 * kFT;

              hipY = -0.48 + 0.60 * kHip - 0.18 * kFT;
              hipX = -0.14 + 0.32 * kHip * pwr;
              hipZ = (-0.14 + 0.26 * kHip - reachLatSw * 0.14) * (1 - 0.4 * kFT);
              if (prog < 0.11) {
                // Phase 1: Deep Side-On Trophy Coil (chest open to sky, elbow drops & loads, wrist fully cocked back!)
                torsoX = -0.28 * kBack; torsoY = -0.92 * kBack; torsoZ = -0.22 * kBack;
                torsoLagY = 0.18 * kBack;
                rClY = -0.26 * kBack; rClZ = -0.34 * kBack;
                rAx = 0.32 * kBack; rAy = -0.36 * kBack; rAz = -1.78 * kBack;
                rFx = 0.54 * kBack; rFy = -0.58 * kBack; rFz = -0.96 * kBack;
                rWx = 0.68 * kBack; rWy = 0.42 * kBack; rWz = -0.45 * kBack;
                lAx = -0.95 * kBack; lAy = -0.14 * kBack; lAz = 1.44 * kBack;
                lFx = -0.22 * kBack; lFy = 0; lFz = 0.16 * kBack;
                if (isJump) {
                  hipDropW = 0.0;
                  rUx = 0.34 * kBack; rKx = 1.48 * kBack; lUx = -0.48 * kBack; lKx = 1.22 * kBack;
                } else {
                  hipDropW = 0.095 * kBack;
                  rUx = 0.24 * kBack; rKx = 0.72 * kBack; lUx = -0.52 * kBack; lKx = 0.78 * kBack;
                }
              } else if (prog < 0.46) {
                // Phase 2: Sequential Kinetic-Chain Whip (Hips -> Clavicle -> Elbow Extension -> Forearm Pronation + 105° Wrist Snap!)
                torsoX = -0.28 + 0.64 * kHip * pwr;
                torsoY = -0.92 + 1.16 * kHip;
                torsoZ = -0.22 + 0.46 * kHip * pwr;
                torsoLagY = 0.18 - 0.38 * kHip;
                rClY = -0.26 + 0.48 * kSh; rClZ = -0.34 - 0.12 * kSh;
                rAx = 0.32 - 0.88 * kSh;
                rAy = -0.36 + 0.68 * kSh;
                rAz = -1.78 - 0.40 * kSh; // Reaches full high extension overhead!
                rFx = 0.54 - 0.64 * kWhip; // Elbow snaps straight at contact!
                rFy = -0.58 + 1.42 * kWhip * pwr; // Explosive forearm pronation!
                rFz = -0.96 + 0.88 * kWhip;
                rWx = 0.68 - 1.78 * kWhip * pwr; // Visible 105° crisp downward wrist snap!
                rWy = 0.42 - 1.24 * kWhip * pwr;
                rWz = -0.45 + 1.08 * kWhip * pwr;
                // Non-racket arm pulls sharply into ribs to drive upper-body torque!
                lClY = 0.18 * kHip; lClZ = 0.16 * kHip;
                lAx = -0.95 + 0.72 * kHip; lAy = -0.14 + 0.58 * kHip; lAz = 1.44 - 1.88 * kHip;
                lFx = -0.22 - 0.98 * kHip; lFy = -0.58 * kHip; lFz = 0.32 * kHip;
                if (isJump) {
                  hipDropW = 0.0;
                  rUx = 0.34 - 1.04 * kHip; rKx = 1.48 - 0.92 * kHip;
                  lUx = -0.48 + 0.96 * kHip; lKx = 1.22 - 0.42 * kHip;
                } else {
                  hipDropW = 0.06;
                  rUx = 0.24 - 0.76 * kHip; rKx = 0.72 - 0.20 * kHip;
                  lUx = -0.52 + 0.84 * kHip; lKx = 0.78;
                }
              } else {
                // Phase 3: Relaxed Cross-Body Deceleration Follow-Through (racket sweeps across left hip!)
                torsoX = 0.36 - 0.06 * kFT;
                torsoY = 0.24 - 0.38 * kFT; // finish just past square to the net, then unwind
                torsoZ = 0.24 * (1 - kFT);
                torsoLagY = -0.20 * (1 - kFT);
                rClY = 0.22 - 0.08 * kFT; rClZ = -0.46 + 0.52 * kFT;
                rAx = -0.56 - 0.12 * kFT;
                rAy = 0.32 + 1.18 * kFT * pwr;
                rAz = -2.18 + 2.86 * kFT * pwr;
                rFx = -0.10 - 0.64 * kFT;
                rFy = 0.84 - 0.28 * kFT;
                rFz = -0.08 - 0.22 * kFT;
                rWx = -1.10 * (1 - kFT * 0.65);
                rWy = -0.82 * (1 - kFT * 0.65);
                rWz =  0.63 * (1 - kFT * 0.70);
                lAx = -0.23 + 0.68 * kFT; lAy = 0.44 - 0.72 * kFT; lAz = -0.44;
                lFx = -1.20 + 0.54 * kFT; lFy = -0.22; lFz = 0.24;
                hipDropW = isJump ? (0.05 * kFT) : (0.10 + 0.03 * kFT);
                rUx = -0.52 - 0.16 * kFT; rKx = 0.52 + 0.38 * kFT;
                lUx = 0.32 + 0.10 * kFT; lKx = 0.78;
              }
            } else if (m === 'fhFeint' || m === 'bhFeint') {
              // Authentic Pro Feint (속임수 홀드 드롭): Big smash wind-up fake -> split-second check -> delicate wrist-only slice!
              const isBh = m === 'bhFeint';
              if (prog < 0.42) {
                const k = sm(prog / 0.38);
                torsoX = -0.24 * k; torsoY = (isBh ? 0.68 : -0.84) * k; torsoZ = (isBh ? 0.14 : -0.18) * k;
                rClY = (isBh ? 0.22 : -0.24) * k; rClZ = -0.32 * k;
                rAx = (isBh ? -0.78 : 0.26) * k; rAy = (isBh ? 1.08 : -0.30) * k; rAz = -1.72 * k;
                rFx = (isBh ? -0.95 : 0.48) * k; rFy = (isBh ? 0.52 : -0.52) * k; rFz = -0.92 * k;
                rWx = 0.64 * k; rWy = 0.35 * k; rWz = (isBh ? 0.42 : -0.42) * k;
                lAx = -0.88 * k; lAz = 1.32 * k; lFx = -0.24 * k;
                hipDropW = 0.08 * k;
              } else {
                // Abrupt shoulder check + pure wrist cut/slice flick!
                const kCut = sm((prog - 0.42) / 0.34);
                const kRec = sm((prog - 0.76) / 0.24);
                torsoX = -0.24 + 0.38 * kCut; torsoY = (isBh ? (0.68 + 0.24 * kCut) : (-0.84 + 0.72 * kCut));
                rClY = isBh ? 0.22 : -0.06; rClZ = -0.32 + 0.22 * kCut;
                rAx = (isBh ? -0.78 : 0.26) - 0.42 * kCut;
                rAy = isBh ? (1.08 - 0.85 * kCut) : (-0.30 + 0.52 * kCut);
                rAz = -1.72 + 0.65 * kCut;
                rFx = (isBh ? -0.95 : 0.48) - 0.45 * kCut;
                rFy = isBh ? (0.52 - 1.15 * kCut) : (-0.52 + 1.18 * kCut);
                rFz = -0.92 + 0.55 * kCut;
                rWx = (0.64 - 1.45 * kCut) * (1 - 0.4 * kRec);
                rWy = (0.35 - 1.10 * kCut) * (1 - 0.4 * kRec);
                rWz = (isBh ? (0.42 - 1.25 * kCut) : (-0.42 + 1.28 * kCut)) * (1 - 0.4 * kRec);
                lAx = -0.88 + 0.65 * kCut; lAz = 1.32 - 1.45 * kCut; lFx = -0.72;
                hipDropW = 0.11;
              }
            } else if (m === 'bhOverhead' || m === 'bhDrop' || m === 'bhDrive') {
              // Authentic 3-Phase BWF Backhand (Clear / Drop / Drive): Shoulder turns to net -> High Elbow Lead -> Crisp Supination Snap!
              const isHighBh = (m === 'bhOverhead' || m === 'bhDrop');
              const bhPwr = m === 'bhDrop' ? 0.72 : 1.0;
              const kLoad = sm(prog / 0.26);
              const kSnap = sm((prog - 0.24) / 0.32) * bhPwr;
              const kFT   = sm((prog - 0.58) / 0.42);
              hipDropW = isHighBh ? 0.075 : 0.12;
              hipY = 0.44 * kLoad + 0.22 * kSnap - 0.28 * kFT; hipX = 0.08; hipZ = 0.14 * kSnap;
              torsoX = (isHighBh ? 0.18 : 0.36) - 0.12 * kSnap;
              torsoY = 0.62 * kLoad + 0.48 * kSnap - 0.22 * kFT;
              torsoZ = 0.16 * kSnap;
              torsoLagY = -0.22 * kLoad + 0.26 * kSnap;
              rClY = 0.26 * kLoad - 0.14 * kSnap; rClZ = isHighBh ? (-0.28 * kLoad) : -0.06;
              rAx = (isHighBh ? -0.96 : -0.62) + 0.34 * kSnap;
              rAy = 1.28 - 1.82 * kSnap;
              rAz = (isHighBh ? -1.56 : -0.52) - 0.28 * kSnap + 0.48 * kFT;
              rFx = -1.24 + 1.16 * kSnap - 0.32 * kFT; // High elbow snaps open!
              rFy = 0.72 - 1.56 * kSnap + 0.35 * kFT;  // Forearm supination!
              rFz = -0.52 + 0.46 * kSnap;
              rWx = 0.62 - 1.58 * kSnap + 0.42 * kFT;  // Explosive thumb-push wrist snap!
              rWy = -0.35 + 0.92 * kSnap - 0.28 * kFT;
              rWz = 0.48 - 1.12 * kSnap + 0.35 * kFT;
              lAx = 0.28 + 0.22 * kSnap; lAy = -0.38; lAz = -0.32;
              lFx = -0.58; lFy = -0.20; lFz = 0.20;
              rUx = -0.56; rKx = 0.88; lUx = 0.32; lKx = 0.68;
            } else if (m === 'fhDrive') {
              // 3-Phase Horizontal Forehand Drive Whip (Coil -> Pronation Snap -> Crisp Recovery)
              const kLoad = sm(prog / 0.24);
              const kSnap = sm((prog - 0.22) / 0.34);
              const kFT   = sm((prog - 0.58) / 0.42);
              hipDropW = 0.12;
              torsoX = 0.34; torsoY = -0.78 * kLoad + 1.42 * kSnap - 0.24 * kFT; torsoZ = -0.12 * kLoad + 0.24 * kSnap;
              torsoLagY = 0.18 * kLoad - 0.26 * kSnap;
              rClY = -0.22 * kLoad + 0.44 * kSnap; rClZ = -0.10;
              rAx = -0.54; rAy = -0.76 * kLoad + 1.98 * kSnap; rAz = -0.68 + 0.92 * kSnap;
              rFx = -1.08 + 0.86 * kSnap - 0.35 * kFT;
              rFy = -0.45 + 1.28 * kSnap - 0.30 * kFT;
              rFz = -0.38 + 0.25 * kSnap;
              rWx = 0.58 - 1.52 * kSnap + 0.42 * kFT;
              rWy = 0.32 - 0.96 * kSnap + 0.28 * kFT;
              rWz = -0.44 + 1.04 * kSnap - 0.32 * kFT;
              lAx = -0.32 + 0.58 * kSnap; lAy = -0.44; lAz = -0.26;
              lFx = -0.78; lFy = -0.25; lFz = 0.24;
              rUx = -0.58; rKx = 0.98; lUx = 0.24; lKx = 0.74;
            } else if (m === 'fhHairpin' || m === 'bhHairpin' || m === 'fhUnder' || m === 'bhUnder') {
              // 3-Phase BWF Deep Lunge + Cocked Low Prep -> Explosive Upward Forearm/Wrist Lift!
              const isUnder = m === 'fhUnder' || m === 'bhUnder';
              const isBh = m === 'bhHairpin' || m === 'bhUnder';
              const kLoad = sm(prog / 0.25);
              const kLift = sm((prog - 0.22) / 0.38);
              const kRec  = sm((prog - 0.64) / 0.36);
              hipDropW = (isUnder ? 0.175 : 0.155) * (1 - 0.24 * kRec);
              hipY = (isBh ? 0.36 : -0.36) * kLoad + (isBh ? 0.16 : 0.42) * kLift; hipX = 0.24 - 0.10 * kLift; hipZ = (isBh ? 0.14 : -0.14) - reachLatSw * 0.12;
              torsoX = 0.62 - (isUnder ? 0.26 * kLift : 0.08 * kLift);
              torsoY = isBh ? (0.42 * kLoad + 0.34 * kLift) : (-0.46 * kLoad + 0.62 * kLift);
              torsoZ = isBh ? 0.12 : -0.10;
              torsoLagY = isBh ? (-0.16 * kLoad + 0.20 * kLift) : (0.16 * kLoad - 0.20 * kLift);
              rClY = isBh ? (0.20 * kLift) : (-0.18 + 0.32 * kLift);
              rClZ = -0.18 * kLift;
              rAx = -0.74 - (isUnder ? 0.78 * kLift : 0.34 * kLift) + 0.24 * kRec;
              rAy = isBh ? (0.98 - 1.08 * kLift) : (0.28 + 0.56 * kLift);
              rAz = (isUnder ? 0.28 : 0.22) - (isUnder ? 0.62 * kLift : 0.24 * kLift);
              rFx = -0.32 - (isUnder ? 0.54 * kLift : 0.24 * kLift) + 0.18 * kRec;
              rFy = isBh ? (0.55 - 1.15 * kLift) : (-0.38 + 0.96 * kLift);
              rFz = -0.22 + 0.14 * kLift;
              // Crisp upward wrist flick for high defensive lift or delicate net tumble!
              rWx = 0.66 - (isUnder ? 1.62 * kLift : 0.96 * kLift) + 0.36 * kRec;
              rWy = (isBh ? -0.38 : 0.32) * (1 - 2.1 * kLift);
              rWz = (isBh ? 0.42 : -0.40) + (isBh ? -0.96 : 0.94) * kLift;
              // Free arm stretches far behind for authentic badminton lunge counterbalance!
              lAx = 0.74; lAy = -0.34; lAz = 0.42;
              lFx = -0.26; lFy = -0.10; lFz = 0.12;
              // Deep racket-leg lunge forward, trailing leg extended back!
              rUx = -0.96; rUy = -0.06; rUz = -0.08; rKx = 1.20; rFxA = -0.24;
              lUx =  0.62; lUy =  0.06; lUz =  0.10; lKx = 0.66; lFxA = 0.34;
            } else if (m === 'serve') {
              // Already drawn back, so the racket comes through at once; then it follows up in front of the chest.
              const kPush = sm(prog / 0.18), kUp = sm((prog - 0.22) / 0.55);
              hipDropW = 0.08 - 0.03 * kUp;
              torsoX = 0.20 + 0.10 * kPush - 0.14 * kUp; torsoY = -0.34 + 0.70 * kPush;
              rAx = 0.42 - 1.15 * kPush - 0.45 * kUp; rAy = 0.22 + 0.42 * kPush; rAz = 0.18 - 0.10 * kPush;
              rFx = -0.62 + 0.36 * kPush - 0.35 * kUp; rFy = 0.35 + 0.25 * kPush; rFz = -0.28;
              rWx = 0.45 - 1.00 * kPush + 0.30 * kUp; rWz = 0.35 * kPush;
              lAx = -1.02 + 0.55 * kUp; lAy = 0.12 - 0.35 * kUp; lAz = -0.12 - 0.20 * kUp;
              lFx = -0.62 - 0.10 * kUp; lFy = 0.10 - 0.35 * kUp; lFz = 0.10;
              headX = -0.12 * kUp;
              rUx = -0.22 - 0.20 * kPush; rKx = 0.58; lUx = -0.46 + 0.16 * kPush; lKx = 0.66;
            }
            if (p.stroke && !p.stroke.high) {
              armName = p.stroke.defend ? m.slice(0, 2) + 'Guard' : m;
              const pose = strokePose(armName, prog);
              if (pose) {
                [torsoX, torsoY] = pose; torsoZ = 0; torsoLagY = hipZ = 0; hipX = 0.10; hipY = torsoY * 0.4;
                hipDropW = p.stroke.defend ? 0.16 : 0.12; poseSpd = 22;
              } else armName = null;
            } else armName = !p.stroke || p.stroke.bh || /Feint/.test(m) ? null : p.stroke.round ? 'fhRound' : 'fhOver';
          } else if (reactT >= 0) {
            armName = null;
            hipX = hipY = hipZ = torsoZ = torsoLagY = 0; rClY = rClZ = lClY = lClZ = rWy = rWz = 0;
            [hipDropW, torsoX, torsoY, headX, headY, rAx, rAy, rAz, rFx, rFy, rFz, rWx, lAx, lAy, lAz, lFx, lFy, lFz, fist] = reactionPose(p.emote, reactKind, reactT);
            rUx = -0.18; rKx = 0.36; lUx = -0.18; lKx = 0.36;
            poseSpd = 17; armMoveSpd = 19;
          }
        }
        p.fist = damp(p.fist || 0, fist, 16, dt);
        if (Math.abs(p.fist - (p.fistShown || 0)) > 0.02) applyTripoHandGrip(p, p.fistShown = p.fist, p.thumbShown || 0);

        if (diveAt < 0 && reactT < 0 && state.phase === 'rally') {
          // The hips are side-on already, so the spine needs only part of its old twist; load the back leg, rise into the hit.
          const st = p.stroke, coiled = st ? (st.high && !st.bh ? Math.max(0, 1 - swingAt / 0.3) : 0) : overheadIn(p) < 1 && relShuttleSide >= BH_HIGH ? 1 : 0;
          if (st?.round) torsoZ += 0.30 * Math.max(0, Math.min(1, swingAt < 0.24 ? swingAt / 0.1 : (0.5 - swingAt) / 0.26)); // bend over toward the other shoulder
          if (torsoY < 0) torsoY *= 1 - 0.55 * coiled;
          if (hipY < 0) hipY *= 1 - 0.8 * coiled;
          if (st?.high && p.onGround) hipDropW = swingAt < 0.12 ? 0.17 : 0.03 + 0.09 * Math.max(0, Math.min(1, (swingAt - 0.35) / 0.2));
          else if (coiled) hipDropW = Math.max(hipDropW, 0.14);
        }
        if (diveAt >= 0) {
          armName = null;
          const d = divePose(diveAt);
          hipX = hipY = hipZ = torsoY = torsoZ = torsoLagY = headY = 0; hipDropW = 0;
          [, , torsoX, headX, rAx, rAy, rAz, rFx, rFy, rFz, rWx, lAx, lAy, lAz, lFx, lFy, lFz, rUx, rKx, lUx, lKx] = d;
          rClY = rClZ = lClY = lClZ = rWy = rWz = 0; rUy = lUy = 0; rUz = -0.08; lUz = 0.08; rFxA = lFxA = diveAt < 0.6 ? 0.75 : -0.1;
          poseSpd = 24; armMoveSpd = 26; legMoveSpd = 24; racketPitchExtra = racketRollExtra = 0;
        }

        // Full Pelvis -> Waist -> Spine01 -> Spine02 Kinetic Chain (eliminates stiff mannequin/plank torso!)
        applyTripo('hips',   hipX, hipY * M, hipZ * M, poseSpd + 3);
        applyTripo('waist',  torsoX * 0.28, (torsoY * 0.34 - torsoLagY * 0.55) * M, torsoZ * 0.28 * M, poseSpd + 2);
        applyTripo('spine',  torsoX * 0.38, (torsoY * 0.36 + torsoLagY * 0.15) * M, torsoZ * 0.38 * M, poseSpd);
        applyTripo('spine2', torsoX * 0.34, (torsoY * 0.30 + torsoLagY * 0.40) * M, torsoZ * 0.34 * M, poseSpd - 1);
        let neckSpd = 14;
        if (state.phase === 'rally' && diveAt < 0 && reactT < 0 && shuttle.inPlay) { [headX, headY] = gazeHead(p, shuttle, dt); headY *= M; neckSpd = 60; }
        else p.gaze = null;
        applyTripo('neck',   headX * 0.38,  headY * 0.38 * M,  0, neckSpd);
        applyTripo('head',   headX * 0.62,  headY * 0.62 * M,  0, neckSpd);

        // Shoulders, Arms, Elbows, Wrist (crisp high-speed wrist snap & forearm pronation!)
        // Hand trails forearm, forearm trails upper arm; low damping lets the racket and free arm swing through and settle.
        applyTripo(rkClavK, 0, rClY * M, rClZ * M, armMoveSpd);
        applyTripo(rkArmK,  rAx, rAy * M, rAz * M, armMoveSpd, 0.72);
        applyTripo(rkForeK, rFx, rFy * M, rFz * M, armMoveSpd + 4, 0.66);
        applyTripo(rkHandK, rWx, rWy * M, rWz * M, armMoveSpd + 6, 0.58);

        applyTripo(frClavK, 0, lClY * M, lClZ * M, poseSpd + 2);
        applyTripo(frArmK,  lAx, lAy * M, lAz * M, poseSpd * 0.8, 0.62);
        applyTripo(frForeK, lFx, lFy * M, lFz * M, poseSpd * 0.8, 0.55);

        // Legs, Knees, Ankles
        applyTripo(rkUpK, rUx, rUy * M, rUz * M, legMoveSpd);
        applyTripo(rkKnK, rKx, 0, 0, legMoveSpd + 2);
        applyTripo(rkFtK, rFxA, 0, 0, legMoveSpd);
        applyTripo(frUpK, lUx, lUy * M, lUz * M, legMoveSpd);
        applyTripo(frKnK, lKx, 0, 0, legMoveSpd + 2);
        applyTripo(frFtK, lFxA, 0, 0, legMoveSpd);

        // Where the feet want to be, in body space (racket side first, mirrored for left-handers)
        const wide = reactT >= 0 ? 0.23 : inReceiveServePose ? 0.26 : inShowroomIdle ? 0.13 : defending ? 0.32 : 0.22;
        if (p.legs) solveLegs(p, footPlan(p, h, fwdVel, latVel, wide, inServePose),
          p.lungeStep ? p.lungeStep.drop || 0 : Math.max(0, Math.min(0.2, hipDropW)), p.onGround && emoteHop < 0.02 && (diveAt < 0 || diveAt > DIVE_UP), dt);
        const low = p.swingTimer > 0 && armName;
        if (low) _strikeAt.copy(p.hitTargetPos || shuttle);
        const meetAt = p.stroke?.high ? 0.21 : 0.34;
        const strike = low ? Math.max(0, Math.min(1, swingAt < meetAt ? (p.stroke?.high ? (swingAt - 0.15) / 0.05 : (swingAt - meetAt + 0.16) / 0.14) : 1 - (swingAt - meetAt - 0.04) / 0.12)) : 0;
        if (p.gripPose?.bones !== p.customFingerBones || p.gripPose.hand !== p.handedness) applyTripoHandGrip(p, p.fistShown || 0, p.thumbShown || 0); // new character or hand
        const thumb = low && armName[0] === 'b' || armName === 'guard' ? 1 : 0;
        if (thumb !== (p.thumbShown || 0)) applyTripoHandGrip(p, p.fistShown || 0, p.thumbShown = thumb);
        const euler = p.racketTurn || (p.racketTurn = new THREE.Euler(0.22, 0, -1.18));
        if (p.activeRacket && p.activeRacket.parent) {
          const baseRx = 0.22, baseRz = -1.18;
          const tRx = inShowroomIdle ? baseRx : (baseRx + racketPitchExtra);
          const tRy = inShowroomIdle ? 0 : (racketRollExtra * M);
          const tRz = inShowroomIdle ? baseRz : (baseRz + racketPitchExtra * 0.35 * M);
          const rSpd = inShowroomIdle ? 14 : 32;
          euler.x = damp(euler.x, tRx, rSpd, dt);
          euler.y = damp(euler.y, tRy, rSpd, dt);
          euler.z = damp(euler.z, tRz, rSpd, dt);
          p.activeRacket.rotation.copy(euler);
          wristTakesTurn(p, h);
          poseArms(p, armName, armName && strokePose(armName, low ? swingAt : armName === 'fhOver' ? 0.07 : 1), h, armName ? 1 : 0, low ? _strikeAt : null, strike, dt, !low && p.onGround);
          if (p.stroke?.high && p.swingTimer > 0) meetShuttle(p, h, _strikeAt.copy(p.hitTargetPos || shuttle), Math.max(0, Math.min(1, p.hitTargetPos ? 1 - (swingAt - 0.24) / 0.09 : (swingAt - 0.15) / 0.05)));
        }
        return;
      }

      if (cb.hips && typeof p.customHipsBaseY === 'number') {
        const hipScale = p.customHipsBaseY > 10 ? 100 : 1; // cm-space vs m-space Mixamo hips
        cb.hips.position.y = damp(cb.hips.position.y, p.customHipsBaseY - hipDrop * hipScale, 14, dt);
      }
      if (cb.spine && rest.spine) {
        cb.spine.rotation.x = damp(cb.spine.rotation.x, rest.spine.x + spX, spnSpd, dt);
        cb.spine.rotation.y = damp(cb.spine.rotation.y, rest.spine.y + spY, spnSpd, dt);
        cb.spine.rotation.z = damp(cb.spine.rotation.z, rest.spine.z + spZ, spnSpd, dt);
      }
      if (cb.head && rest.head) {
        cb.head.rotation.x = damp(cb.head.rotation.x, rest.head.x + hdX, 10, dt);
        cb.head.rotation.y = damp(cb.head.rotation.y, rest.head.y + hdY, 10, dt);
      }
      if (rkA && rkRest) {
        rkA.rotation.x = damp(rkA.rotation.x, rkRest.x + swX, armSpd, dt);
        rkA.rotation.z = damp(rkA.rotation.z, rkRest.z + swZ, armSpd, dt);
      }
      if (rkF && rkFRest) {
        rkF.rotation.x = damp(rkF.rotation.x, rkFRest.x, armSpd + 4, dt);
        rkF.rotation.z = damp(rkF.rotation.z, rkFRest.z + elZ, armSpd + 6, dt);
      }
      if (rkH && rkHRest) {
        rkH.rotation.z = damp(rkH.rotation.z, rkHRest.z + wrZ, armSpd + 8, dt);
      }
      if (frA && frRest) {
        frA.rotation.x = damp(frA.rotation.x, frRest.x + frX, spnSpd + 2, dt);
        frA.rotation.z = damp(frA.rotation.z, frRest.z + frZ, spnSpd + 2, dt);
      }
      if (frF && frFRest) {
        frF.rotation.x = damp(frF.rotation.x, frFRest.x, spnSpd + 4, dt);
        frF.rotation.z = damp(frF.rotation.z, frFRest.z + frElZ, spnSpd + 4, dt);
      }
      if (!p.customMixer) {
        if (rkUp && rkUpR) { rkUp.rotation.x = damp(rkUp.rotation.x, rkUpR.x + rUX, 16, dt); rkUp.rotation.z = damp(rkUp.rotation.z, rkUpR.z + rUZ, 16, dt); }
        if (rkKn && rkKnR) rkKn.rotation.x = damp(rkKn.rotation.x, rkKnR.x + rKX, 18, dt);
        if (frUp && frUpR) { frUp.rotation.x = damp(frUp.rotation.x, frUpR.x + lUX, 16, dt); frUp.rotation.z = damp(frUp.rotation.z, frUpR.z + lUZ, 16, dt); }
        if (frKn && frKnR) frKn.rotation.x = damp(frKn.rotation.x, frKnR.x + lKX, 18, dt);
      }
    }
    return;
  }

        if (!p.onGround || speedAbs <= 0.28) p.stridePhase += dt * 2.4;

  const incoming = state.phase === 'rally' && shuttle.lastHitter !== p.id &&
    ((p.id === 1 && shuttle.vz > 0) || (p.id === 2 && shuttle.vz < 0));
  const distToShuttle = Math.hypot(shuttle.x - p.x, shuttle.y - (p.y + 1.48), shuttle.z - p.z);
  // Relative shuttle side in racket-hand coordinates (+ = forehand side, - = backhand side)
  const relShuttleSide = (shuttle.x - p.x) * (-p.attackDir) * h;
  const shuttleAhead = (shuttle.z - p.z) * p.attackDir; // + = shuttle is in front of player
  const inServePose = state.phase === 'serve' && state.server === p.id && p.swingTimer <= 0;
  const inReceiveServePose = state.phase === 'serve' && state.server !== p.id && p.swingTimer <= 0;

  const basePelvisY = 0.78;
  let pelvisY = basePelvisY - squashK * 0.12;
  let pelvisRotY = -0.22; // defined in right-handed canonical frame, mirrored by * h at apply time!
  let pelvisRotZ = p.leanX * 0.58 * h;
  let spineRotX = 0.18 + p.leanZ + squashK * 0.12;
  let spineRotY = -0.14;
  let spineRotZ = p.leanX * 0.85 * h;

  // Pro Badminton Ready Stance defaults (racket held UP in front of chest, knees actively loaded!)
  let rkShX = -0.90, rkShY = 0, rkShZ = 0.18, rkElX = -1.04, rkElY = 0, rkWrX = -0.18, rkWrZ = 0;
  let frShX = -0.58, frShY = 0, frShZ = -0.32, frElX = -0.78;
  let rkHipX = -0.28, rkHipZ = 0.11, rkKneeX = 0.58 + squashK * 0.42, rkAnkX = -0.26;
  let frHipX = 0.14,  frHipZ = -0.11, frKneeX = 0.44 + squashK * 0.42, frAnkX = -0.22;

  // 1) Authentic Pro Badminton Match Stances & 6-Corner Human Footwork
  if (inServePose) {
    // [BWF 공식 서브 고정 자세] 발 고정, 상체 살짝 숙임, 왼손 셔틀콕 홀딩, 라켓 손목 코킹 대기
    const b = Math.sin(p.stridePhase * 0.7) * 0.012;
    pelvisY = basePelvisY - 0.03 + b;
    pelvisRotY = -0.18; spineRotY = -0.10; spineRotX = 0.21;
    rkHipX = -0.22; rkHipZ = 0.08; rkKneeX = 0.36;
    frHipX = 0.24;  frHipZ = -0.08; frKneeX = 0.28;
    rkShX = -0.68 - b; rkShZ = -0.14; rkElX = -1.08; rkWrX = 0.34;
    frShX = -0.84 - b; frShZ = 0.15;  frElX = -0.58;
  } else if (inReceiveServePose) {
    // [리시브 고정 대기 자세] 낮은 중심, 양발 넓게 고정, 라켓을 가슴/얼굴 앞으로 높게 들어 즉각 반응 준비
    const b = Math.sin(p.stridePhase * 0.85) * 0.015;
    pelvisY = basePelvisY - 0.11 + b;
    pelvisRotY = -0.28; spineRotY = -0.16; spineRotX = 0.28;
    rkHipX = -0.44; rkHipZ = 0.16; rkKneeX = 0.82;
    frHipX = 0.08;  frHipZ = -0.16; frKneeX = 0.68;
    rkShX = -1.14 - b * 1.2; rkShZ = 0.12; rkElX = -1.08; rkWrX = -0.12;
    frShX = -0.72 - b; frShZ = -0.34; frElX = -0.82;
  } else if (!p.onGround) {
    // [점프 스매시 공중 활시위 자세] 가슴 활짝 열고 양다리 뒤로 접어(Tuck) 폭발적 파워 축적!
    pelvisY = basePelvisY + 0.05;
    pelvisRotY = -0.84; spineRotX = -0.32; spineRotY = -0.54;
    rkHipX = 0.46; rkHipZ = 0.12; rkKneeX = 1.36; rkAnkX = 0.45;
    frHipX = 0.28; frHipZ = -0.12; frKneeX = 1.22; frAnkX = 0.42;
    rkShX = -2.52; rkShZ = 0.52; rkElX = -1.52; rkWrX = -0.45;
    frShX = -2.38; frShZ = -0.18; frElX = -0.16;
  } else if (p.splitStepTimer > 0) {
    // [프로 경기 스플릿 스텝] 상대 타격 순간 양발 넓게 착지하며 무릎 탄성 로딩!
    const k = Math.sin((p.splitStepTimer / 0.22) * Math.PI);
    pelvisY = basePelvisY - 0.11 - k * 0.07;
    pelvisRotY = -0.14; spineRotX = 0.26 + k * 0.08;
    rkHipX = -0.48; rkHipZ = 0.22 + k * 0.06; rkKneeX = 0.92 + k * 0.14;
    frHipX = -0.42; frHipZ = -0.22 - k * 0.06; frKneeX = 0.86 + k * 0.14;
    rkShX = -1.04; rkShZ = 0.20; rkElX = -1.05;
    frShX = -0.68; frShZ = -0.38; frElX = -0.78;
  } else if (speedAbs > 0.30) {
    // Real human gait harmonics: asymmetric knee lift on swing phase + counter-rotating hips & chest!
    const s = Math.sin(p.stridePhase), c = Math.cos(p.stridePhase), amp = Math.min(1, speedAbs / 5.8);
    const rkSwing = Math.max(0, s), frSwing = Math.max(0, -s);
    const gaitBob = (1 - Math.abs(s)) * 0.045 * amp; // lowest at mid-stance absorption, highest at push-off!

    if (fwdVel < -0.55) {
      // [후위 사이드 스텝 / 백스텝 + 팔 빼기] 몸을 옆으로 틀어 샤세 스텝으로 후퇴하며 라켓 테이크백!
      const goingBackhandRear = relLatVel < -0.55;
      const chasse = Math.abs(s) * 0.36 * amp;
      pelvisY = basePelvisY - 0.06 + gaitBob - squashK * 0.10;
      if (goingBackhandRear) {
        // Backhand rear crossover sprint (turning back toward net)
        pelvisRotY = 1.12 + s * 0.14 * amp; spineRotY = 0.58 - s * 0.12 * amp; spineRotX = 0.18;
        rkHipX = (s * 0.72 - 0.16) * amp; rkKneeX = 0.34 + rkSwing * 0.82 * amp;
        frHipX = (-s * 0.72 - 0.10) * amp; frKneeX = 0.32 + frSwing * 0.78 * amp;
        rkShX = -1.12; rkShZ = -0.68; rkElX = -1.38;
        frShX = -0.28 + s * 0.28 * amp; frShZ = -0.64; frElX = -0.58;
      } else {
        // Forehand rear side-chasse + 활시위 팔 빼기 + 비라켓 팔 셔틀콕 조준!
        pelvisRotY = -0.96 + s * 0.10 * amp; spineRotY = -0.56 - s * 0.08 * amp; spineRotX = -0.08;
        rkHipX = -0.22 - chasse * 0.45; rkHipZ = 0.12 + chasse; rkKneeX = 0.56 + Math.abs(c) * 0.24 * amp;
        frHipX = 0.18 + chasse * 0.40;  frHipZ = -0.12 - chasse; frKneeX = 0.48 + Math.abs(s) * 0.24 * amp;
        rkShX = -2.14; rkShZ = 0.56; rkElX = -1.46; rkWrX = -0.40;
        frShX = -2.12; frShZ = -0.16; frElX = -0.24;
      }
    } else if (fwdVel > 0.55) {
      // [전위 대시 스텝 & 다이애고날 V-스텝] 낮은 자세로 돌진, 실제 보행처럼 무릎 들기+허리/어깨 반대 회전!
      pelvisY = basePelvisY - 0.09 + gaitBob - squashK * 0.10;
      spineRotX = 0.24 * amp + 0.12;
      pelvisRotY = (relLatVel < -0.45 ? 0.36 : -0.24) + s * 0.16 * amp;
      spineRotY  = (relLatVel < -0.45 ? 0.18 : -0.14) - s * 0.18 * amp; // Natural human hip-chest counter-rotation!
      pelvisRotZ += s * 0.06 * amp;
      rkHipX = s * 0.86 * amp - 0.20; rkKneeX = 0.28 + rkSwing * 0.92 * amp + Math.max(0, -c) * 0.25 * amp;
      frHipX = -s * 0.86 * amp - 0.12; frKneeX = 0.26 + frSwing * 0.88 * amp + Math.max(0, c) * 0.25 * amp;
      // Rhythmic athletic arm pumping synchronized with stride phase!
      rkShX = -1.02 - amp * 0.26 - s * 0.34 * amp; rkShZ = (relLatVel < -0.45 ? -0.38 : 0.26) + c * 0.10 * amp;
      rkElX = -0.78 - Math.max(0, s) * 0.36 * amp; rkWrX = -0.15 + s * 0.18 * amp;
      frShX = 0.28 * amp + s * 0.62 * amp - 0.14; frShZ = -0.46 - Math.abs(s) * 0.12 * amp; frElX = -0.65 - Math.max(0, -s) * 0.45 * amp;
    } else {
      // [좌우 사이드 샤세 스텝] 낮은 중심 유지하며 빠른 측면 풋워크
      const spread = Math.abs(s) * 0.42 * amp;
      pelvisY = basePelvisY - 0.09 + gaitBob - squashK * 0.10;
      spineRotX = 0.22;
      pelvisRotY = (relLatVel < -0.3 ? 0.44 : -0.44) + s * 0.10 * amp;
      spineRotY  = (relLatVel < -0.3 ? 0.22 : -0.22) - s * 0.10 * amp;
      rkHipX = -0.36; rkHipZ = 0.12 + spread; rkKneeX = 0.68 + rkSwing * 0.22 * amp;
      frHipX = -0.30; frHipZ = -0.12 - spread; frKneeX = 0.64 + frSwing * 0.22 * amp;
      if (relLatVel < -0.3) {
        rkShX = -1.04 - s * 0.22 * amp; rkShZ = -0.48 + c * 0.16 * amp; rkElX = -1.08;
        frShX = -0.22 + s * 0.38 * amp; frShZ = -0.64 - Math.abs(s) * 0.18 * amp; frElX = -0.66;
      } else {
        rkShX = -1.18 - s * 0.24 * amp; rkShZ = 0.62 + c * 0.18 * amp; rkElX = -0.94;
        frShX = -0.40 + s * 0.38 * amp; frShZ = -0.52 - Math.abs(s) * 0.16 * amp; frElX = -0.74;
      }
    }
  } else {
    // [프로 배드민턴 리듬 대기 자세] 발볼 리듬 바운스 + 손목 라켓 준비 탄성 + 피로 시 깊은 호흡!
    const fatigueK = p.stamina < 30 ? (1 - p.stamina / 30) : 0;
    const breathFreq = 1.0 + fatigueK * 0.75;
    const breath = Math.sin(p.stridePhase * breathFreq) * (0.022 + fatigueK * 0.022);
    const sway = Math.sin(p.stridePhase * 0.5) * 0.056;
    const wristBounce = Math.sin(p.stridePhase * 1.5) * 0.11;
    pelvisY = basePelvisY - 0.065 - fatigueK * 0.03 + breath - squashK * 0.10;
    spineRotX += fatigueK * 0.12 + breath * 1.1;
    pelvisRotZ += sway * 0.65; spineRotZ -= sway * 0.38;
    rkHipX = -0.34 + sway * 0.38; rkHipZ = 0.13 + sway * 0.24; rkKneeX = 0.66 - breath * 2.2 + squashK * 0.35;
    frHipX = 0.14 - sway * 0.38;  frHipZ = -0.13 + sway * 0.24; frKneeX = 0.54 - breath * 2.2 + squashK * 0.35;
    rkShX = -0.96 - breath * 1.8; rkShZ = 0.22 + sway * 0.40; rkElX = -1.06 + wristBounce * 0.4; rkWrX = -0.18 + wristBounce;
    frShX = -0.60 - breath * 1.4; frShZ = -0.34 - sway * 0.32; frElX = -0.82 - breath * 1.2;
  }

  // 2) Shuttle-Tracking Takeback Preparation ("팔 빼기" & 전위 런지 예비 동작!)
  if (incoming && p.swingTimer <= 0 && p.onGround && distToShuttle < 4.8) {
    if (shuttle.y > 1.85) {
      if (relShuttleSide < -0.28) {
        // Backhand high takeback
        pelvisRotY = 1.18; spineRotY = 0.65; spineRotX = 0.10;
        rkShX = -1.25; rkShZ = -0.78; rkElX = -1.48; rkWrX = 0.35;
        frShX = -0.40; frShZ = -0.68; frElX = -0.52;
      } else {
        // Forehand Trophy Takeback (팔을 뒤로 빼고 비라켓 손으로 셔틀 조준!)
        pelvisRotY = -0.88; spineRotY = -0.55; spineRotX = -0.12;
        rkShX = -2.22; rkShZ = 0.56; rkElX = -1.42; rkWrX = -0.46;
        frShX = -2.28; frShZ = -0.18; frElX = -0.22;
      }
    } else if (shuttle.y < 1.55 && shuttleAhead > 0.3 && distToShuttle < 3.4) {
      // Low front shuttle: extend racket forward & drop center of gravity!
      pelvisY = Math.min(pelvisY, basePelvisY - 0.14);
      spineRotX = Math.max(spineRotX, 0.32);
      rkShX = -0.95; rkShZ = relShuttleSide < -0.22 ? -0.42 : 0.28; rkElX = -0.42;
      frShX = 0.48; frShZ = -0.52; frElX = -0.35;
    }
  }

  // 3) Dedicated Forehand vs Backhand Biomechanics (Unmistakable Silhouette & Kinetic Chain!)
  if (p.swingTimer > 0) {
    const prog = 1 - p.swingTimer / p.swingDuration;
    const m = p.swingMotion;

    if (m === 'fhJumpSmash' || m === 'fhOverhead') {
      // FOREHAND OVERHEAD / JUMP SMASH:
      // Phase 1: Deep open coil + knee load + racket "scratch-the-back" trophy drop
      // Phase 2: Hips fire -> chest unwinds -> high elbow -> full pronation whip!
      // Phase 3: Deep diagonal cross-body follow-through across opposite hip
      const isPower = m === 'fhJumpSmash';
      if (prog < 0.26) {
        const k = Math.sin((prog / 0.26) * Math.PI * 0.5);
        pelvisY = basePelvisY - (p.onGround ? 0.10 * k : -0.06);
        pelvisRotY = -1.08 * k; spineRotY = -0.74 * k; spineRotX = (isPower ? -0.36 : -0.22) * k;
        rkShX = -2.65 - k * 0.35; rkShZ = 0.52; rkElX = -1.82; rkWrX = -0.62;
        frShX = -2.42; frShZ = -0.15; frElX = -0.18;
        if (p.onGround && speedAbs < 0.45) { rkKneeX = 0.78; frKneeX = 0.68; }
      } else if (prog < 0.56) {
        const k = (prog - 0.26) / 0.30;
        const hipLead = Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5); // Hips fire FIRST!
        const armWhip = Math.sin(Math.max(0, (k - 0.08) / 0.92) * Math.PI * 0.5); // Arm whips AFTER hips!
        pelvisY = basePelvisY + (p.onGround ? 0.05 * hipLead : 0.02);
        pelvisRotY = -1.08 + hipLead * 1.72;
        spineRotY = -0.74 + armWhip * 1.48;
        spineRotX = -0.32 + armWhip * (isPower ? 0.74 : 0.48);
        rkShX = -3.00 + armWhip * 2.75;
        rkShZ = 0.45 - armWhip * 0.72;
        rkElX = -1.75 + armWhip * 1.66; // Full arm extension at peak contact!
        rkElY = armWhip * 1.15;         // Pronation snap!
        rkWrX = -0.62 + armWhip * 1.42; // Whippy wrist release!
        frShX = -2.35 + armWhip * 2.55; frElX = -0.20 - armWhip * 1.15;
        if (!p.onGround) {
          // Authentic Pro Badminton Mid-Air Scissor Kick (가위차기): hips swap explosively in mid-air!
          rkHipX = 0.58 - hipLead * 1.62; rkKneeX = 1.05 - hipLead * 0.72; rkAnkX = 0.48 - hipLead * 0.32;
          frHipX = -0.52 + hipLead * 1.48; frKneeX = 0.68 + hipLead * 0.58; frAnkX = 0.42;
        }
      } else {
        const k = (prog - 0.56) / 0.44, ease = 1 - Math.pow(1 - k, 2.2);
        pelvisY = basePelvisY - 0.08 * (1 - ease);
        pelvisRotY = 0.64 * (1 - ease) - 0.26 * ease;
        spineRotY = 0.74 * (1 - ease) - 0.18 * ease;
        spineRotX = (isPower ? 0.40 : 0.24) * (1 - ease) + 0.14 * ease;
        rkShX = -0.25 + (1 - ease) * 0.55;
        rkShZ = -0.68 * (1 - ease) + 0.22 * ease; // Cross-body finish across opposite hip!
        rkElX = -0.25 - ease * 0.60; rkElY = 0.75 * (1 - ease); rkWrX = 0.58 * (1 - ease);
        frShX = 0.20 - ease * 0.62; frElX = -1.2 + ease * 0.48;
      }
    } else if (m === 'bhOverhead') {
      // AUTHENTIC BACKHAND OVERHEAD CLEAR / DROP / SMASH:
      // Phase 1: Full pivot — BACK turned to the net (+1.95 rad!), arm folded tight across chest, elbow HIGH!
      // Phase 2: Elbow leads high -> explosive forearm SUPINATION snap outward -> clean rebound stop!
      if (prog < 0.28) {
        const k = Math.sin((prog / 0.28) * Math.PI * 0.5);
        pelvisY = basePelvisY - 0.09 * k;
        pelvisRotY = 1.92 * k;       // Full back-to-net pivot!
        spineRotY = 0.88 * k;
        spineRotX = 0.16 * k;
        if (speedAbs < 0.45) { rkHipX = -0.48 * k; rkKneeX = 0.86; frHipX = 0.34 * k; frKneeX = 0.52; }
        rkShX = -1.75 - k * 0.45;    // Right elbow aims UP toward shuttle!
        rkShZ = -0.96;               // Folded tight across front of chest!
        rkElX = -1.78; rkWrX = 0.55;
        frShX = -0.20; frShZ = -0.82; frElX = -0.52;
      } else if (prog < 0.60) {
        const k = (prog - 0.28) / 0.32, snap = Math.sin(k * Math.PI * 0.5);
        pelvisY = basePelvisY - 0.02;
        pelvisRotY = 1.92 - snap * 0.45;
        spineRotY = 0.88 - snap * 0.32;
        spineRotX = 0.16 - snap * 0.22;
        rkShX = -2.28 - snap * 0.36;
        rkShZ = -0.96 + snap * 1.78; // Explosive outward backhand whip!
        rkElX = -1.78 + snap * 1.70; // Full elbow extension!
        rkElY = -snap * 1.28;        // Crisp thumb-push SUPINATION!
        rkWrX = 0.55 - snap * 1.38;  // Sharp backhand wrist snap!
        frShX = 0.32 * snap; frShZ = -0.92; frElX = -0.42;
      } else {
        const k = (prog - 0.60) / 0.40, ease = 1 - Math.pow(1 - k, 2.2);
        pelvisRotY = 1.47 * (1 - ease) - 0.26 * ease;
        spineRotY = 0.56 * (1 - ease) - 0.18 * ease;
        rkShX = -2.45 * (1 - ease) - 0.56 * ease;
        rkShZ = 0.82 * (1 - ease) + 0.22 * ease;
        rkElX = -0.10 * (1 - ease) - 0.86 * ease;
        rkElY = -1.05 * (1 - ease);
      }
    } else if (m === 'fhDrive') {
      // FOREHAND FLAT DRIVE: Open-chest horizontal whip on the forehand side
      const w = prog < 0.40 ? Math.sin((prog / 0.40) * Math.PI * 0.5) : Math.cos(((prog - 0.40) / 0.60) * Math.PI * 0.5);
      pelvisY = basePelvisY - 0.12;
      pelvisRotY = -0.82 + w * 1.42; spineRotY = -0.62 + w * 1.22; spineRotX = 0.24;
      if (speedAbs < 0.45) { rkHipX = -0.42; rkHipZ = 0.22; rkKneeX = 0.78; frHipX = -0.28; frHipZ = -0.22; frKneeX = 0.68; }
      rkShX = -1.28; rkShZ = 1.32 - w * 2.05; rkElX = -1.05 + w * 0.95; rkElY = w * 0.78; rkWrX = -0.42 + w * 1.05;
      frShX = -0.22; frShZ = -0.65; frElX = -0.85;
    } else if (m === 'bhDrive') {
      // BACKHAND FLAT DRIVE: Racket shoulder turns sharply toward net, frisbee-like outward snap!
      const w = prog < 0.40 ? Math.sin((prog / 0.40) * Math.PI * 0.5) : Math.cos(((prog - 0.40) / 0.60) * Math.PI * 0.5);
      pelvisY = basePelvisY - 0.12;
      pelvisRotY = 1.15 - w * 0.52; spineRotY = 0.82 - w * 0.38; spineRotX = 0.26;
      if (speedAbs < 0.45) { rkHipX = -0.50; rkHipZ = -0.18; rkKneeX = 0.84; frHipX = 0.26; frKneeX = 0.50; }
      rkShX = -1.22; rkShZ = -1.05 + w * 1.92; rkElX = -1.62 + w * 1.50; rkElY = -w * 1.05; rkWrX = 0.52 - w * 1.18;
      frShX = 0.38; frShZ = -0.75; frElX = -0.40;
    } else if (m === 'fhUnder' || m === 'fhHairpin') {
      // FOREHAND UNDER / HAIRPIN: Deep open lunge forward-right, arm sweeps outside knee!
      const isHp = m === 'fhHairpin';
      const k = Math.min(1, prog / 0.42), lunge = prog < 0.42 ? Math.sin(k * Math.PI * 0.5) : Math.cos(((prog - 0.42) / 0.58) * Math.PI * 0.5);
      pelvisY = basePelvisY - 0.04 - lunge * 0.32;
      pelvisRotY = -0.58 + lunge * 0.28; spineRotY = -0.35 + lunge * 0.18; spineRotX = 0.20 + lunge * 0.40; spineRotZ = 0.20 * lunge;
      if (speedAbs < 0.65) { rkHipX = -0.32 - lunge * 0.96; rkHipZ = 0.24 * lunge; rkKneeX = 0.58 + lunge * 0.82; frHipX = 0.20 + lunge * 0.88; frKneeX = 0.35 - lunge * 0.16; }
      rkShX = -0.25 - lunge * (isHp ? 0.82 : 1.38); rkShZ = 0.46 * lunge; rkElX = -0.78 + lunge * 0.68; rkWrX = isHp ? (0.20 * lunge) : (-0.48 + k * 1.22);
      frShX = 0.82 * lunge - 0.2; frShZ = -0.68; frElX = -0.20;
    } else if (m === 'bhUnder' || m === 'bhHairpin') {
      // BACKHAND UNDER / HAIRPIN: Racket leg lunges forward-left, shoulder turns IN (+1.05), arm sweeps across chest!
      const isHp = m === 'bhHairpin';
      const k = Math.min(1, prog / 0.42), lunge = prog < 0.42 ? Math.sin(k * Math.PI * 0.5) : Math.cos(((prog - 0.42) / 0.58) * Math.PI * 0.5);
      pelvisY = basePelvisY - 0.04 - lunge * 0.34;
      pelvisRotY = 1.02 * lunge; spineRotY = 0.72 * lunge; spineRotX = 0.22 + lunge * 0.38; spineRotZ = -0.22 * lunge;
      if (speedAbs < 0.65) { rkHipX = -0.36 - lunge * 0.98; rkHipZ = -0.22 * lunge; rkKneeX = 0.58 + lunge * 0.84; frHipX = 0.22 + lunge * 0.90; frKneeX = 0.32 - lunge * 0.14; }
      rkShX = -0.48 - lunge * (isHp ? 0.76 : 1.28); rkShZ = -0.78 * lunge + (prog > 0.24 ? 0.52 * lunge : 0);
      rkElX = -0.95 + lunge * 0.84; rkElY = -0.95 * lunge; rkWrX = isHp ? (-0.18 * lunge) : (0.48 - k * 1.15);
      frShX = 0.86 * lunge - 0.15; frShZ = -0.76; frElX = -0.22;
    } else if (m === 'fhFeint' || m === 'bhFeint') {
      // PRO DECEPTIVE FEINT SWING:
      // Phase 1 (0..38%): Full power overhead smash wind-up to fool the opponent!
      // Phase 2 (38..68%): Abrupt elbow brake + soft wrist check-slice right over the net!
      const isBh = m === 'bhFeint';
      if (prog < 0.38) {
        const k = Math.sin((prog / 0.38) * Math.PI * 0.5);
        pelvisY = basePelvisY - (p.onGround ? 0.09 * k : -0.04);
        pelvisRotY = (isBh ? 1.55 : -1.02) * k;
        spineRotY = (isBh ? 0.72 : -0.68) * k;
        spineRotX = (isBh ? 0.14 : -0.26) * k;
        rkShX = (isBh ? -1.85 : -2.62) - k * 0.25;
        rkShZ = isBh ? -0.88 : 0.52;
        rkElX = -1.72; rkWrX = isBh ? 0.45 : -0.52;
        frShX = isBh ? -0.30 : -2.28; frElX = -0.24;
      } else {
        const k = (prog - 0.38) / 0.62, ease = 1 - Math.pow(1 - k, 2.0);
        const slice = Math.sin(Math.min(1, k * 1.65) * Math.PI * 0.5);
        pelvisY = basePelvisY - 0.04 * (1 - ease);
        pelvisRotY = (isBh ? 1.55 : -1.02) * (1 - ease * 0.85) - 0.16 * ease;
        spineRotY = (isBh ? 0.72 : -0.68) * (1 - ease * 0.82) - 0.10 * ease;
        spineRotX = 0.14 * ease;
        // Elbow brakes high instead of smashing down -> delicate wrist check!
        rkShX = (isBh ? -1.95 : -2.15) + slice * 0.88;
        rkShZ = (isBh ? -0.45 : 0.38) * (1 - ease) + (isBh ? 0.32 : -0.18) * ease;
        rkElX = -1.55 + slice * 0.92;
        rkElY = (isBh ? -0.42 : 0.48) * slice;
        rkWrX = (isBh ? -0.35 : 0.58) * slice * (1 - ease * 0.4);
        rkWrZ = (isBh ? -0.52 : 0.56) * slice;
        frShX = -0.65 * ease - 1.2 * (1 - ease);
      }
    } else if (m === 'serve') {
      const snap = prog < 0.38 ? Math.sin((prog / 0.38) * Math.PI * 0.5) : Math.cos(((prog - 0.38) / 0.62) * Math.PI * 0.5);
      pelvisY = basePelvisY - 0.03; pelvisRotY = -0.18 + snap * 0.14; spineRotX = 0.20 - snap * 0.04;
      rkHipX = -0.22; rkHipZ = 0.08; rkKneeX = 0.36;
      frHipX = 0.24;  frHipZ = -0.08; frKneeX = 0.28;
      rkShX = -0.68 - snap * 0.46; rkShZ = -0.14 + snap * 0.22; rkElX = -1.08 + snap * 0.56; rkWrX = 0.36 - snap * 0.92;
      frShX = -0.84 + snap * 0.48; frShZ = 0.15 - snap * 0.38; frElX = -0.58 - snap * 0.22;
    }
  }

  // A) 3D SHUTTLECOCK CONTACT ARM-IK + DIRECTION-ALIGNED RACKET FACE & WRIST SLICE!
  if (p.swingTimer > 0 && p.swingMotion !== 'serve') {
    const tgt = p.hitTargetPos || shuttle;
    const reachY = Math.max(-0.42, Math.min(0.42, (tgt.y - (p.y + 1.52)) * 0.34));
    const reachSide = Math.max(-0.45, Math.min(0.45, ((tgt.x - p.x) * (-p.attackDir) * h) * 0.28));
    const swProg = 1 - p.swingTimer / p.swingDuration;
    const ikWeight = Math.sin(Math.min(1, swProg / 0.65) * Math.PI);
    // Align racket wrist angle & torso follow-through with exact shot aim direction (Left Cross / Straight / Right Cross!)
    const aimDirLocal = (p.lastShotAimX || 0) * (-p.attackDir) * h;
    const followW = Math.min(1, Math.max(0, (swProg - 0.15) / 0.55));
    rkShX -= reachY * 0.72 * ikWeight;
    rkShZ += (reachSide * 0.55 * ikWeight) + (aimDirLocal * 0.34 * followW);
    rkWrZ += aimDirLocal * 0.48 * followW; // Visible wrist slice / cross-court racket face orientation!
    spineRotX -= reachY * 0.24 * ikWeight;
    spineRotY -= aimDirLocal * 0.28 * followW;
    spineRotZ += reachSide * 0.16 * ikWeight;
  } else if (incoming && p.onGround && distToShuttle < 4.5) {
    // Pre-contact racket grip & wrist anticipation (forehand open face vs thumb-up backhand prep!)
    const preSide = Math.max(-1, Math.min(1, relShuttleSide * 0.85));
    rkWrZ += preSide * 0.26;
  }

  // A2) PRO ATHLETE BIOMECHANICAL MOTION SIGNATURES:
  //     - Male (!p.isFemale): Yoo Yeon-seong (유연성) Low Power Defense Stance, Full-Arch Jump Smash & Aggressive Drive
  //     - Female (p.isFemale): An Se-young (안세영) Rock-Solid Core Footwork, Compact Whip Half-Smash & Deep Elastic Lunge
  if (state.phase !== 'menu' || (state.lobbyView !== 'shop' && state.lobbyView !== 'equip')) {
    const swP = p.swingTimer > 0 ? (1 - p.swingTimer / Math.max(0.01, p.swingDuration)) : 0;
    const smType = p.swingMotion || '';
    if (!p.isFemale) {
      // [MALE — YOO YEON-SEONG POWER STYLE]
      if (p.swingTimer <= 0 && p.onGround && !inServePose) {
        // Low, wide aggressive doubles defense stance with racket held high & ready in front of chest/eyes
        pelvisY -= 0.042;
        spineRotX += 0.10;
        rkShX -= 0.16;
        rkElX -= 0.10;
      } else if (p.swingTimer > 0) {
        if (smType === 'fhSmash' || smType === 'fhOverhead') {
          if (swP < 0.36) {
            // Deep heroic chest arch & full backswing coiling + high left-arm shuttle aim
            const k = Math.sin((swP / 0.36) * Math.PI * 0.5);
            spineRotX -= 0.18 * k;
            pelvisRotY -= 0.24 * k;
            frShX -= 0.24 * k;
          } else {
            // Explosive full-body downward pronation smash follow-through!
            const e = Math.min(1, (swP - 0.36) / 0.45);
            rkShX += 0.24 * e;
            spineRotX += 0.16 * e;
            rkWrX += 0.26 * e;
            pelvisRotY += 0.18 * e;
          }
        } else if (smType === 'fhDrive' || smType === 'bhDrive') {
          // Compact, heavy front-of-body power drive push!
          const d = Math.sin(Math.min(1, swP * 1.4) * Math.PI);
          rkShX -= 0.14 * d;
          rkElX += 0.18 * d;
          rkWrX += 0.22 * d;
          spineRotX += 0.08 * d;
        }
      }
      // Power uppercut fist-pump celebration
      if (p.emote === 'win') {
        const pump = Math.sin((p.emotePhase || 0) * 9.0);
        rkShX = -1.45 + pump * 0.35; rkElX = -1.65;
        frShX = -1.25 - pump * 0.28; frElX = -1.55;
        spineRotX = -0.14;
      }
    } else {
      // [FEMALE — AN SE-YOUNG PRECISION FOOTWORK & COMPACT WHIP STYLE]
      if (p.swingTimer <= 0 && p.onGround && !inServePose) {
        // Ultra-stable quiet upper core during rapid footwork (zero wasted side-to-side sway!)
        spineRotZ *= 0.62;
        pelvisRotZ *= 0.65;
        pelvisY -= 0.018;
      } else if (p.swingTimer > 0) {
        if (smType === 'fhSmash' || smType === 'fhOverhead' || smType === 'fhDrop') {
          if (swP < 0.34) {
            // Compact, deceptive short backswing (opponents cannot read Drop vs Half-Smash!)
            spineRotX *= 0.72;
            pelvisRotY *= 0.82;
            spineRotZ += 0.14 * (swP / 0.34); // Graceful round-the-head slight tilt!
          } else {
            // Crisp, lightning-fast wrist whip snap on impact!
            const w = Math.sin(Math.min(1, (swP - 0.34) / 0.42) * Math.PI);
            rkWrX += 0.34 * w;
            rkWrZ += 0.22 * w;
            spineRotZ += 0.10 * (1 - w * 0.5);
          }
        } else if (smType.endsWith('Under') || smType.endsWith('Hairpin') || smType.endsWith('Feint')) {
          // Signature An Se-young Deep Elastic Lunge + Rear-Arm Counterbalance!
          const lng = swP < 0.45 ? Math.sin((swP / 0.45) * Math.PI * 0.5) : Math.cos(((swP - 0.45) / 0.55) * Math.PI * 0.5);
          pelvisY -= 0.055 * lng;
          spineRotX += 0.12 * lng;
          frShX += 0.42 * lng;
          frShZ -= 0.28 * lng;
          frElX += 0.22 * lng;
        }
      }
      // Signature An Se-young wide arms-raised triumphant roar celebration!
      if (p.emote === 'win') {
        const lift = Math.min(1, (p.emotePhase || 0) * 3.5);
        rkShX = -2.35 * lift; rkShZ = 0.55 * lift; rkElX = -0.35;
        frShX = -2.35 * lift; frShZ = -0.55 * lift; frElX = -0.35;
        spineRotX = -0.18 * lift;
      }
    }
  }

  // B) DYNAMIC WHOLE-BODY FACING YAW (Natural 45° athletic turn into sprints, snaps back toward net when striking!)
  const baseFacing = p.id === 1 ? Math.PI : 0;
  let targetBodyYaw = 0;
  if (p.onGround && speedAbs > 0.45 && p.swingTimer <= 0) {
    const turnSign = fwdVel < -0.45 ? -0.85 : 1.0;
    targetBodyYaw = Math.max(-0.76, Math.min(0.76, -latVel * 0.125 * turnSign));
  }
  const smoothYaw = springStep(p.springs.bodyYaw, targetBodyYaw, 12, 0.72, dt);
  p.root.rotation.y = baseFacing + smoothYaw;

  // C) ELASTIC UNDER-DAMPED 2ND-ORDER SPRING-DAMPER (Natural human weight, bounce & follow-through settle!)
  const isSw = p.swingTimer > 0;
  const smPelvY    = springStep(p.springs.pelvY,    pelvisY,        isSw ? 17 : 12.5, 0.68, dt);
  const smPelvRotY = springStep(p.springs.pelvRotY, pelvisRotY * h, isSw ? 18 : 11.5, 0.68, dt);
  const smSpnX     = springStep(p.springs.spnX,     spineRotX,      isSw ? 16 : 11.5, 0.68, dt);
  const smSpnY     = springStep(p.springs.spnY,     spineRotY * h,  isSw ? 17 : 11.5, 0.66, dt);
  const smSpnZ     = springStep(p.springs.spnZ,     spineRotZ * h,  isSw ? 15 : 10.5, 0.70, dt);

  // D) ANALYTICAL 2-BONE FOOT-PLANTING LEG IK SOLVER (Zero foot-sliding, zero floor-clipping!)
  if (p.onGround) {
    const hipWorldY = smPelvY - 0.04;
    const soleY = 0.052;
    const isLungeSwing = isSw && speedAbs < 3.8 && (p.swingMotion.endsWith('Under') || p.swingMotion.endsWith('Hairpin') || p.swingMotion.endsWith('Feint'));

    let rkFx = 0.125, rkFy = soleY, rkFz = 0.10, rkAnkAdd = 0;
    let frFx = -0.125, frFy = soleY, frFz = -0.09, frAnkAdd = 0;

    if (inServePose) {
      rkFx = 0.12; rkFz = 0.16; frFx = -0.12; frFz = -0.17;
    } else if (inReceiveServePose) {
      rkFx = 0.18; rkFz = 0.14; frFx = -0.18; frFz = -0.12;
    } else if (isLungeSwing) {
      const swP = 1 - p.swingTimer / p.swingDuration;
      const lng = swP < 0.42 ? Math.sin((swP / 0.42) * Math.PI * 0.5) : Math.cos(((swP - 0.42) / 0.58) * Math.PI * 0.5);
      const isBh = p.swingMotion.startsWith('bh');
      // Deep athletic badminton lunge: lead racket foot plants forward heel-first, rear foot drags behind!
      const extraLunge = p.isFemale ? 0.13 : 0.0; // An Se-young signature deep elastic front lunge!
      rkFx = isBh ? (0.04 - lng * 0.18) : (0.14 + lng * 0.18);
      rkFz = 0.12 + lng * (0.44 + extraLunge);
      frFx = -0.16; frFz = -0.12 - lng * (0.34 + extraLunge * 0.65);
      rkAnkAdd = -0.24 * lng; frAnkAdd = 0.48 * lng;
    } else if (p.splitStepTimer > 0) {
      const k = Math.sin((p.splitStepTimer / 0.22) * Math.PI);
      rkFx = 0.20 + k * 0.07; rkFz = 0.08;
      frFx = -0.20 - k * 0.07; frFz = -0.06;
    } else if (speedAbs > 0.28) {
      // True Stance vs. Parabolic Swing-Arc Gait Cycle aligned with actual velocity vector!
      const amp = Math.min(1, speedAbs / 5.8);
      const dirF = fwdVel / Math.max(0.01, speedAbs);
      const dirL = relLatVel / Math.max(0.01, speedAbs);
      const strideLen = 0.56 * amp; // Expressive, athletic badminton strides!
      const liftH = 0.22 * amp;

      const evalFoot = (phaseNorm, baseX, baseZ) => {
        const ph = ((phaseNorm % 1) + 1) % 1;
        if (ph < 0.52) {
          // STANCE PHASE: foot planted strictly on floor (y = soleY), moving cleanly from front to rear!
          const u = ph / 0.52;
          const travel = (0.5 - u) * strideLen;
          return { x: baseX + dirL * travel, y: soleY, z: baseZ + dirF * travel, ankAdd: (u - 0.5) * 0.34 };
        } else {
          // SWING PHASE: foot lifts off in smooth parabolic arc & reaches forward for heel-strike!
          const u = (ph - 0.52) / 0.48;
          const travel = (-0.5 + u) * strideLen;
          const lift = Math.sin(u * Math.PI) * liftH;
          return { x: baseX + dirL * travel, y: soleY + lift, z: baseZ + dirF * travel, ankAdd: (0.5 - u) * 0.42 };
        }
      };

      const cycle = p.stridePhase / (Math.PI * 2);
      const f1 = evalFoot(cycle, 0.135, 0.04);
      const f2 = evalFoot(cycle + 0.5, -0.135, -0.04);
      rkFx = f1.x; rkFy = f1.y; rkFz = f1.z; rkAnkAdd = f1.ankAdd;
      frFx = f2.x; frFy = f2.y; frFz = f2.z; frAnkAdd = f2.ankAdd;
    } else {
      // Grounded Athletic Ready Stance: feet locked flat on floor while knees flex with breathing!
      const sway = Math.sin(p.stridePhase * 0.5) * 0.03;
      rkFx = 0.15 + sway; rkFz = 0.11;
      frFx = -0.15 + sway; frFz = -0.10;
    }

    const rkIK = solveLegIK(0.105, hipWorldY, rkFx, rkFy, rkFz);
    const frIK = solveLegIK(-0.105, hipWorldY, frFx, frFy, frFz);
    rkHipX = rkIK.hipX; rkHipZ = rkIK.hipZ; rkKneeX = rkIK.kneeX;
    rkAnkX = Math.max(-0.56, Math.min(0.56, rkIK.levelAnkX + rkAnkAdd));
    frHipX = frIK.hipX; frHipZ = frIK.hipZ; frKneeX = frIK.kneeX;
    frAnkX = Math.max(-0.56, Math.min(0.56, frIK.levelAnkX + frAnkAdd));
  }

  if (p.brakeSqueakCd > 0) p.brakeSqueakCd = Math.max(0, p.brakeSqueakCd - dt);
  if (p.onGround && p.brakeSqueakCd <= 0 && speedAbs > 3.2 && (accLat * latVel < -14 || accFwd * fwdVel < -14)) {
    p.brakeSqueakCd = 0.55; audio.playShoeSqueak(0.48);
    spawnDustPuff(p.x, p.z, 4);
  }

  const rkArm = h === 1 ? r.rArm : r.lArm;
  const frArm = h === 1 ? r.lArm : r.rArm;
  const rkLeg = h === 1 ? r.rLeg : r.lLeg;
  const frLeg = h === 1 ? r.lLeg : r.rLeg;

  // OVERLAPPING ACTION (Staggered Kinetic Chain):
  const shSpd  = isSw ? 24 : 11.5;
  const elSpd  = isSw ? 32 : 14.5;
  const wrSpd  = isSw ? 42 : 16.5;
  const legSpd = p.onGround ? 18 : 13.5;

  // Expressive Pro Win (Fist-Pump Uppercut!) & Lose (Slump + Head-Shake!) Reactions
  if (p.emote === 'win') {
    const pump = Math.sin(p.emotePhase * 1.25);
    const pumpUp = Math.max(0, pump);
    spineRotX = -0.18 - pumpUp * 0.14;
    spineRotY = -0.32 * h + pump * 0.22 * h;
    rkShX = -2.72 + pump * 0.26; rkShZ = 0.48; rkElX = -0.42; rkWrX = -0.25;
    // Non-racket arm energetic fist-pump pull down to chest!
    frShX = -0.85 - pumpUp * 0.55; frShZ = -0.45; frElX = -1.65 - pumpUp * 0.35;
  } else if (p.emote === 'lose') {
    const sigh = Math.sin(p.emotePhase * 1.4) * 0.04;
    pelvisY = basePelvisY - 0.12 + sigh;
    spineRotX = 0.34 + sigh;
    rkShX = -0.05; rkShZ = 0.16; rkElX = -0.22;
    frShX = -0.08; frShZ = -0.16; frElX = -0.28;
  }

  // Sample 3D racket tip for Swing Arc Slash trail during active strokes!
  if (p.swingTimer > 0 && p.swingMotion !== 'serve') {
    const rkPos = getRacketWorldPos(p);
    p.swingArc.push({ x: rkPos.x, y: rkPos.y, z: rkPos.z, life: 0.18 });
    if (p.swingArc.length > 10) p.swingArc.shift();
  }
  for (let i = p.swingArc.length - 1; i >= 0; i--) {
    p.swingArc[i].life -= dt;
    if (p.swingArc[i].life <= 0) p.swingArc.splice(i, 1);
  }

  // Clean Straight Hero Standing Pose in Shop & Equipment Locker (ZERO sideways crouch twist, racket cleanly OUTSIDE body!)
  if (state.phase === 'menu' && (state.lobbyView === 'home' || state.lobbyView === 'shop' || state.lobbyView === 'equip' || state.isCreatingChar) && !state.fxPreviewActive && p.id === 1) {
    const b = Math.sin(performance.now() * 0.0022) * 0.012;
    r.pelvis.position.y = damp(r.pelvis.position.y, 0.78 + b, 12, dt);
    r.pelvis.rotation.set(0, 0, 0);
    const idle = state.lobbyView === 'home' && !state.isCreatingChar ? 1 : 0;
    const tI = performance.now() * 0.001;
    const sway = Math.sin(tI * 0.9) * idle, glance = Math.sin(tI * 0.43) * Math.sin(tI * 0.71) * idle;
    r.waist.rotation.set(0, sway * 0.05, sway * 0.022);
    r.spine.rotation.set(Math.sin(tI * 1.9) * 0.018 * idle, sway * 0.04, -sway * 0.018);
    r.neck.rotation.set(0, 0, 0);
    r.head.rotation.set(-0.03 * idle, glance * 0.34, glance * 0.06);
    // Relaxed athletic leg stance
    r.rLeg.hip.rotation.set(0, 0, -0.06); r.rLeg.knee.rotation.set(0, 0, 0); r.rLeg.ankle.rotation.set(0, 0, 0);
    r.lLeg.hip.rotation.set(0, 0,  0.06); r.lLeg.knee.rotation.set(0, 0, 0); r.lLeg.ankle.rotation.set(0, 0, 0);
    // Left arm relaxed naturally at side
    r.lArm.clavicle.rotation.set(0, 0, 0);
    r.lArm.shoulder.rotation.set(0.04 + sway * 0.05, 0, 0.16);
    r.lArm.elbow.rotation.set(-0.18 - 0.22 * idle, 0, 0);
    r.lArm.wrist.rotation.set(0, 0, 0);
    // Right arm (racket arm on -X side) extended cleanly OUTWARD to the left with racket standing STRAIGHT UP!
    const focusCat = state.lobbyView === 'shop' ? activeShopTab : activeEquipSlot;
    r.rArm.clavicle.rotation.set(0, 0, 0);
    if (focusCat === 'racket') {
      // Mathematically proven 3D FK: wrist(-0.41, 0.91) -> RACKET_HEAD(-0.58, 1.57) facing camera 100% FLAT (nz=1.00)!
      r.rArm.shoulder.rotation.set(0.0, 0, -0.42);
      r.rArm.elbow.rotation.set(0.0, 0, -0.10);
      r.rArm.wrist.rotation.set(-1.508, -0.78, 0.0);
    } else {
      // Mathematically proven 3D FK: wrist(-0.34, 0.88) -> RACKET_HEAD(-0.47, 1.55) upright & cleanly outside shoulder!
      r.rArm.shoulder.rotation.set(0.0, 0, -0.26);
      r.rArm.elbow.rotation.set(0.0, 0, -0.06);
      r.rArm.wrist.rotation.set(-1.508, -0.52, 0.0);
    }
    return;
  }

  // Apply 2nd-order Spring-Damper Torso & Pelvis (True 3-Tier Segmented Torso + Clavicles!)
  r.pelvis.position.y = smPelvY;
  r.pelvis.rotation.y = smPelvRotY;
  r.pelvis.rotation.z = damp(r.pelvis.rotation.z, pelvisRotZ * h, 14, dt);

  r.waist.rotation.x  = smSpnX * 0.48;
  r.waist.rotation.y  = smSpnY * 0.45;
  r.waist.rotation.z  = smSpnZ * 0.45;

  r.spine.rotation.x  = smSpnX * 0.56;
  r.spine.rotation.y  = smSpnY * 0.60;
  r.spine.rotation.z  = smSpnZ * 0.58;

  // Clavicle elevation & protraction when reaching overhead or lunging!
  const rkClavZ = Math.max(-0.28, Math.min(0.28, (-rkShX - 0.8) * 0.14));
  const rkClavY = isSw ? (p.swingMotion.startsWith('bh') ? -0.22 : 0.18) : 0;
  rkArm.clavicle.rotation.z = damp(rkArm.clavicle.rotation.z, rkClavZ * h, shSpd, dt);
  rkArm.clavicle.rotation.y = damp(rkArm.clavicle.rotation.y, rkClavY * h, shSpd, dt);
  const frClavZ = Math.max(-0.22, Math.min(0.22, (-frShX - 0.8) * 0.10));
  frArm.clavicle.rotation.z = damp(frArm.clavicle.rotation.z, -frClavZ * h, 14, dt);

  rkArm.shoulder.rotation.x = damp(rkArm.shoulder.rotation.x, rkShX, shSpd, dt);
  rkArm.shoulder.rotation.y = damp(rkArm.shoulder.rotation.y, rkShY * h, shSpd, dt);
  rkArm.shoulder.rotation.z = damp(rkArm.shoulder.rotation.z, -rkShZ * h, shSpd, dt);
  rkArm.elbow.rotation.x    = damp(rkArm.elbow.rotation.x, rkElX, elSpd, dt);
  rkArm.elbow.rotation.y    = damp(rkArm.elbow.rotation.y, -rkElY * h, elSpd, dt);
  rkArm.wrist.rotation.x    = damp(rkArm.wrist.rotation.x, rkWrX, wrSpd, dt);
  rkArm.wrist.rotation.z    = damp(rkArm.wrist.rotation.z, -rkWrZ * h, wrSpd, dt);

  frArm.shoulder.rotation.x = damp(frArm.shoulder.rotation.x, frShX, 14, dt);
  frArm.shoulder.rotation.y = damp(frArm.shoulder.rotation.y, -frShY * h, 14, dt);
  frArm.shoulder.rotation.z = damp(frArm.shoulder.rotation.z, -frShZ * h, 14, dt);
  frArm.elbow.rotation.x    = damp(frArm.elbow.rotation.x, frElX, shSpd, dt);

  rkLeg.hip.rotation.x   = damp(rkLeg.hip.rotation.x, rkHipX, legSpd, dt);
  rkLeg.hip.rotation.z   = damp(rkLeg.hip.rotation.z, -rkHipZ * h, legSpd, dt);
  rkLeg.knee.rotation.x  = damp(rkLeg.knee.rotation.x, rkKneeX, legSpd + 4, dt);
  rkLeg.ankle.rotation.x = damp(rkLeg.ankle.rotation.x, rkAnkX, legSpd + 6, dt);

  frLeg.hip.rotation.x   = damp(frLeg.hip.rotation.x, frHipX, legSpd, dt);
  frLeg.hip.rotation.z   = damp(frLeg.hip.rotation.z, -frHipZ * h, legSpd, dt);
  frLeg.knee.rotation.x  = damp(frLeg.knee.rotation.x, frKneeX, legSpd + 4, dt);
  frLeg.ankle.rotation.x = damp(frLeg.ankle.rotation.x, frAnkX, legSpd + 6, dt);

  const dz = (shuttle.z - p.z) * p.attackDir, dxShut = (shuttle.x - p.x) * (-p.attackDir), dy = shuttle.y - (p.y + 1.62);
  const horizDist = Math.max(0.65, Math.hypot(dxShut, Math.max(0.4, dz)));
  const lookPitch = Math.max(-0.78, Math.min(0.42, -Math.atan2(dy, horizDist)));
  const lookYawWorld = Math.atan2(-dxShut, Math.max(0.75, Math.abs(dz)));
  const desiredHeadYaw = Math.max(-0.88, Math.min(0.88, lookYawWorld * 0.72 - r.spine.rotation.y * 0.55));
  const loseShakeY = p.emote === 'lose' ? Math.sin(p.emotePhase * 3.8) * 0.28 : 0;
  const losePitchX = p.emote === 'lose' ? 0.28 : 0;
  r.head.rotation.x = damp(r.head.rotation.x, lookPitch * 0.78 + losePitchX, 12, dt);
  r.head.rotation.y = damp(r.head.rotation.y, desiredHeadYaw + loseShakeY, 12, dt);

  // 2D Whip Physics for Ponytail (forward/vertical bounce + lateral whip on side-steps & swings!)
  const swingWhipLat = p.swingTimer > 0 ? Math.sin((1 - p.swingTimer / p.swingDuration) * Math.PI) * 0.45 * h : 0;
  if (r.ponytail1 && r.ponytail2) {
    const t1 = Math.max(-0.55, Math.min(1.05, fwdVel * 0.095 - p.vy * 0.11 + 0.18 + (p.swingTimer > 0 ? 0.25 : 0)));
    const tLat = Math.max(-0.75, Math.min(0.75, -latVel * 0.085 + swingWhipLat));
    p.ponytailLag1 = damp(p.ponytailLag1, t1, 10, dt);
    p.ponytailLag2 = damp(p.ponytailLag2, p.ponytailLag1 * 0.90, 6.5, dt);
    p.ponytailLat = damp(p.ponytailLat || 0, tLat, 9, dt);
    r.ponytail1.rotation.x = p.ponytailLag1;
    r.ponytail1.rotation.z = p.ponytailLat;
    r.ponytail2.rotation.x = p.ponytailLag2 - p.ponytailLag1 * 0.30;
    r.ponytail2.rotation.z = p.ponytailLat * 0.65;
  }
  // Live Flutter Physics for Minjun's Headband Ribbons!
  if (r.headbandTails && r.headbandTails.length) {
    const flutter = Math.sin(p.stridePhase * 2.8) * (0.08 + Math.min(0.28, speedAbs * 0.05));
    const liftX = Math.max(-0.2, Math.min(1.15, speedAbs * 0.12 - p.vy * 0.10 + (p.swingTimer > 0 ? 0.38 : 0.08)));
    const swayZ = Math.max(-0.65, Math.min(0.65, -latVel * 0.08 + swingWhipLat * 0.8));
    r.headbandTails.forEach((piv, idx) => {
      const phaseOff = idx === 0 ? flutter : -flutter * 0.85;
      piv.rotation.x = damp(piv.rotation.x, liftX + Math.abs(phaseOff), 12, dt);
      piv.rotation.z = damp(piv.rotation.z, swayZ + phaseOff * 0.7, 11, dt);
    });
  }
  if (r.skirtMesh) {
    const skBounce = Math.abs(Math.sin(p.stridePhase)) * Math.min(0.06, speedAbs * 0.012);
    r.skirtMesh.rotation.z = damp(r.skirtMesh.rotation.z, -latVel * 0.036 + swingWhipLat * 0.12, 11, dt);
    r.skirtMesh.rotation.x = damp(r.skirtMesh.rotation.x, fwdVel * 0.028 - p.vy * 0.025 + skBounce, 11, dt);
  }
}

const _tmpVec = new THREE.Vector3();
function getRacketWorldPos(p) {
  if (p.activeRacket) {
    _tmpVec.set(0, 0.66, 0);
    p.activeRacket.localToWorld(_tmpVec);
    if (Number.isFinite(_tmpVec.x) && Number.isFinite(_tmpVec.y) && Number.isFinite(_tmpVec.z) &&
        Math.abs(_tmpVec.x - p.x) < 3.0 && Math.abs(_tmpVec.z - p.z) < 3.0) {
      return { x: _tmpVec.x, y: _tmpVec.y, z: _tmpVec.z };
    }
  }
  return { x: p.x + (-p.attackDir) * 0.35, y: p.y + 1.48, z: p.z + p.attackDir * 0.4 };
}

// ============================================================
// 6. CORE GAMEPLAY, BWF RULES & IMPACT JUICE
// ============================================================
function canPlayerHitShuttle(p) {
  if (state.phase === 'serve') return state.server === p.id;
  if (state.phase !== 'rally') return false;
  if (shuttle.lastHitter === p.id) return false;
  if (shuttle.hitLockTimer > 0) return false;
  if (p.diveT > 0 && DIVE_SEC - p.diveT > 0.45 && DIVE_SEC - p.diveT < DIVE_UP) return false; // on the floor
  if (p.id === 1 && shuttle.z <= 0.06) return false; // Strictly must cross net into 1P court!
  if (p.id === 2 && shuttle.z >= -0.06) return false; // Strictly must cross net into 2P court!
  return true;
}

// Physically grounded 3D Badminton Reach Calculation (Arm + 68cm Racket!)
// A high shuttle on the backhand side is taken round the head with the forehand unless it is really wide.
const BH_LOW = -0.22, BH_HIGH = -1.0;
const isBackhandSide = (relSide, height) => relSide < (height > 1.7 ? BH_HIGH : BH_LOW);
function evaluateShuttleReach(p) {
  const h = p.handedness === 'left' ? -1 : 1;
  // Lateral offset toward racket hand (in world X: right-handed P1 is +X, P2 is -X)
  const racketSideWorld = (-p.attackDir) * h;
  const sweetX = p.x + racketSideWorld * 0.34;
  // The racket can meet the shuttle anywhere from chest height to a full overhead stretch, so high balls are taken high.
  const lowY = p.y + (!p.onGround ? 1.70 : shuttle.isSmash ? 0.75 : 1.48), highY = p.y + (p.onGround ? 2.20 : 2.40); // a smash is meant to be taken low
  const sweetY = Math.max(lowY, Math.min(highY, shuttle.y));
  const sweetZ = p.z + p.attackDir * 0.42;

  const relSide = (shuttle.x - p.x) * racketSideWorld; // + forehand side, - backhand side
  const relAhead = (shuttle.z - p.z) * p.attackDir;    // + in front of player, - behind player
  const relHeight = shuttle.y - p.y;

  // Athletic reach envelope (human players get slight outer stretch; early-stage AI has tighter, beatable reach!)
  const isHuman = !(state.mode === 'ai' && p.id === 2);
  const extra = isHuman ? 0.16 : 0;
  let reachMul = 1.0;
  if (!isHuman) {
    if (state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx]) {
      reachMul = state.storyRival.reachMul ?? 1.0;
    } else {
      reachMul = aiVal('reach');
    }
    if (state.rallyCount === 1) reachMul = Math.max(reachMul, 0.94);
  }
  const airBonus = p.onGround ? (p.diveT > 0 ? 0.30 : 0) : 0.24;
  const inLatBox    = relSide >= -(1.52 * reachMul + extra + airBonus * 0.5) && relSide <= (1.68 * reachMul + extra + airBonus * 0.5);
  const inDepthBox  = relAhead >= -(0.85 * reachMul + extra * 0.5 + airBonus * 0.4) && relAhead <= (1.76 * reachMul + extra + airBonus * 0.6);
  const inHeightBox = relHeight >= 0.06 && relHeight <= 2.5; // racket tip at full stretch, feet on the floor or in the air

  const yWeight = p.onGround ? 0.88 : 0.72;
  let dist3D = Math.hypot(shuttle.x - sweetX, (shuttle.y - sweetY) * yWeight, shuttle.z - sweetZ);
  // Round the head there is a second sweet spot over the other shoulder, a little harder to time.
  if (relHeight > 1.7) dist3D = Math.min(dist3D, 0.12 + Math.hypot(relSide + 0.40, (shuttle.y - sweetY) * yWeight, shuttle.z - sweetZ));
  // Up at the net a smash is past before anyone can react; from the middle of the court there is time.
  const past = shuttle.isSmash && Math.abs(p.z) < 2.4 && (shuttle.age ?? 9) < 0.36;
  const hittable = !past && inLatBox && inDepthBox && inHeightBox && dist3D <= (1.76 * reachMul + extra + airBonus);
  return { dist3D, hittable, inLatBox, inDepthBox, inHeightBox };
}

// ---- Swing timing ----
// A stroke starts when the button goes down, but the racket meets the shuttle where it is closest to the sweet spot.
const OVERHEAD_FROM = 1.75;   // below this a standing player meets the shuttle in front, not over the head
const SWEET_DIST = 0.30;     // close enough to strike at once
// Point in the swing animation where racket and shuttle meet: at the top of the arc for overheads.
const contactProg = (motion) => (/Overhead|Smash/.test(motion) ? 0.21 : 0.34);
// Seconds until the best moment to strike (0 = now or already leaving), looking 0.4 s ahead.
// That is the closest pass, except that a falling shuttle is taken at full stretch when waiting would gain little.
function timeToContact(p) {
  const h = 1 / 60, { x, y, z, vx, vy, vz } = shuttle, px = p.x, pz = p.z;
  const stretch = p.onGround ? 2.15 : 2.35;
  let best = 9, t = 0, highT = -1, highDist = 9;
  for (let i = 0; i <= 24; i++) {
    if (i) {
      flyShuttle(shuttle, h, shuttle.isSmash, shuttle.shotStyle);
      p.x += p.vx * h; p.z += p.vz * h;
    }
    const reach = evaluateShuttleReach(p), up = shuttle.y - p.y;
    if (highT < 0 && reach.hittable && reach.dist3D < 1.25 && shuttle.vy < 0 && up <= stretch && up > 1.55) {
      highT = i * h; highDist = reach.dist3D;
    }
    if (reach.dist3D >= best) break;
    best = reach.dist3D; t = i * h;
    if (best <= SWEET_DIST) break;
  }
  Object.assign(shuttle, { x, y, z, vx, vy, vz }); p.x = px; p.z = pz;
  const takeHigh = highT >= 0 && highT < t && highDist - best < 0.4;
  p.strikeDist = takeHigh ? best : 9;
  return takeHigh ? highT : t;
}
function shouldWaitForContact(p, reach) {
  return state.phase === 'rally' && reach.dist3D > SWEET_DIST && timeToContact(p) > 0;
}
function windUpSwing(p, act, dt) {
  const relSide = (shuttle.x - p.x) * (-p.attackDir) * (p.handedness === 'left' ? -1 : 1);
  const soft = act === 'drop' || act === 'short';
  if (!p.windUp) {
    const t = timeToContact(p), y = shuttle.y + shuttle.vy * t - GRAVITY * t * t / 2; // height when it gets here
    const side = isBackhandSide(relSide, y - p.y) ? 'bh' : 'fh';
    p.swingMotion = p.diveT > 0 ? side + 'Under' : act === 'feint' ? side + 'Feint'
      : !p.onGround && side === 'fh' ? 'fhJumpSmash'
      : soft && Math.abs(p.z) < 2.75 && y < 1.88 ? side + 'Hairpin' // the same limits as the shot picked at contact, or the swing changes half way
      : y - p.y > OVERHEAD_FROM ? side + 'Overhead'
      : y < 1.28 && act !== 'smash' ? side + 'Under' : side + 'Drive';
    p.swingArc = [];
  }
  p.swingDuration = 0.46;
  // Coil first, hold the racket back, then whip through so it arrives together with the shuttle.
  const whip = 1 - Math.min(1, timeToContact(p) / 0.13);
  const target = 0.07 + (contactProg(p.swingMotion) - 0.07) * whip;
  p.windUp = Math.min(target, (p.windUp || 0) + dt * 2.6);
  p.swingTimer = p.swingDuration * (1 - p.windUp);
  p.hitTargetPos = null; // arm tracks the live shuttle until contact
}
function getHitDistance(p) {
  return evaluateShuttleReach(p).dist3D;
}

function showCallout(text, colorClass) {
  const el = document.getElementById('calloutBanner');
  el.textContent = text;
  el.className = `pointer-events-none absolute top-[68px] sm:top-[76px] left-1/2 -translate-x-1/2 z-10 px-3 py-0.5 rounded-full border text-[10px] sm:text-xs font-black tracking-wide shadow-lg transition-all duration-150 whitespace-nowrap ${colorClass}`;
  el.style.opacity = '1'; el.style.transform = 'translate(-50%, 0) scale(1)';
  state.calloutTimer = 0.62;
}

function spawnTimingPopup(wx, wy, wz, grade) {
  const cfg = {
    perfect: { text: 'PERFECT!!', color: '#facc15', stroke: '#78350f', size: 14 },
    great:   { text: 'GREAT!',    color: '#22d3ee', stroke: '#164e63', size: 13 },
    good:    { text: 'GOOD',      color: '#34d399', stroke: '#064e3b', size: 11.5 },
    weak:    { text: 'WEAK',      color: '#fdba74', stroke: '#7c2d12', size: 10.5 },
    bad:     { text: 'BAD',       color: '#cbd5e1', stroke: '#0f172a', size: 10 },
  }[grade] || { text: 'GOOD', color: '#34d399', stroke: '#064e3b', size: 11 };
  // Offset cleanly to the outer side & lower than the shuttle so it NEVER blocks sight of the shuttlecock!
  const sideOffset = wx >= 0 ? 0.78 : -0.78;
  state.fxPopups.push({
    x: wx + sideOffset, y: Math.max(0.75, wy - 0.32), z: wz,
    text: cfg.text, color: cfg.color, stroke: cfg.stroke, size: cfg.size,
    life: 0.56, maxLife: 0.56
  });
}

function spawnHitFX(wx, wy, wz, color = '#facc15', grade = 'good', isPower = false) {
  // Trigger realistic cork-compression squash & rebound on the shuttlecock!
  shuttle.impactSquash = isPower ? 1.0 : (grade === 'perfect' ? 0.72 : 0.45);
  // Clean, unobstructed razor-thin expanding shockwave ring on PERFECT / power / feint strokes
  if ((grade === 'perfect' && isPower) || color === '#c084fc') {
    state.fxRings.push({
      x: wx, y: wy, z: wz, r: 6, maxR: isPower ? 42 : 30,
      alpha: 0.78, color: isPower ? '#fde047' : '#c084fc', thick: isPower ? 2.8 : 2.2,
    });
    if (isPower) {
      impactLight.position.set(wx, Math.max(1.2, wy), wz);
      impactLight.color.setHex(0xfef08a);
      impactLight.intensity = 2.6;
      state.impactLightTimer = 0.22;
    }
    // 5 delicate fast outward wind-streaks (stays crisp & never covers the shuttlecock!)
    const cnt=state.gfxQuality==='eco'?2:(isPower?6:4);
    for (let i = 0; i < cnt && state.fxParticles.length<96; i++) {
      const ang = (i / cnt) * Math.PI * 2 + Math.random() * 0.35;
      const spd = (isPower ? 145 : 95) + Math.random() * 45;
      state.fxParticles.push({
        x: wx, y: wy, z: wz,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        size: isPower ? 3.2 : 2.4, color: isPower ? '#fef08a' : '#e9d5ff',
        life: 0.16, maxLife: 0.16, streak: true,
      });
    }
  }
}

function spawnDustPuff(wx, wz, count = 2) {
  count=Math.min(count,state.gfxQuality==='eco'?2:6,Math.max(0,48-state.fxDust.length));
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 8 + Math.random() * 14;
    state.fxDust.push({
      x: wx + (Math.random() - 0.5) * 0.12, y: 0.02, z: wz + (Math.random() - 0.5) * 0.12,
      vx: Math.cos(ang) * spd, vy: 2 + Math.random() * 4,
      r: 2.2 + Math.random() * 1.6, life: 0.20 + Math.random() * 0.07, maxLife: 0.27,
    });
  }
}

function spawnEmoteBubble(playerId, emoji) {
  // Replace any active emote for this player so bubbles never stack messily
  state.fxEmotes = state.fxEmotes.filter((em) => em.playerId !== playerId);
  state.fxEmotes.push({ playerId, emoji, life: 1.9, maxLife: 1.9 });
  audio.playEmotePop();
}

function spawnConfetti(count = 42) {
  count=Math.min(count,state.gfxQuality==='eco'?14:70,Math.max(0,96-state.fxConfetti.length));
  const cols = ['#facc15', '#f43f5e', '#38bdf8', '#34d399', '#c084fc', '#fb923c'];
  for (let i = 0; i < count; i++) {
    state.fxConfetti.push({
      x: Math.random(), y: -0.05 - Math.random() * 0.2,
      vx: (Math.random() - 0.5) * 0.18, vy: 0.28 + Math.random() * 0.32,
      rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 9,
      color: cols[i % cols.length], w: 6 + Math.random() * 5, h: 4 + Math.random() * 3,
      life: 2.2 + Math.random() * 1.0,
    });
  }
}

function triggerJump(p) {
  if (state.phase !== 'rally') return; // BWF Official Rule: NO jumping during serve!
  if (!p.onGround) { p.jumpBuffer = 0.23; return; }
  // Tired players jump lower; the button itself never goes dead.
  const fatigueJump = p.stamina < 8 ? 0.74 : p.stamina < 25 ? 0.88 : 1.0;
  if (p.diveT > 0) return;
  p.vy = 6.85 * fatigueJump; p.onGround = false; p.jumpBuffer = 0; p.jumpStretch = 1.0; p.stamina = Math.max(0, p.stamina - 14);
  if (p.swingBufferTimer > 0 && p.swingBufferAct) p.swingBufferTimer = Math.max(p.swingBufferTimer, hcBuffer(p));
  audio.playShoeSqueak(0.62);
  spawnDustPuff(p.x, p.z, 4);
}

function aimVelocityToTarget(startX, startZ, targetX, targetZ, flightTime, dragMode = 'normal') {
  // Smashes launch at true explosive speed (0.36..0.54s); other shots keep comfortable rally pacing!
  if (dragMode === 'smash') {
    const T = Math.max(0.34, flightTime);
    const dragComp = 1.0 + 0.17 * T;
    return {
      vx: ((targetX - startX) / T) * dragComp,
      vz: ((targetZ - startZ) / T) * dragComp,
      flightTUsed: T,
    };
  }
  const pacedTime = Math.max(0.46, flightTime * 1.32);
  const dragComp = dragMode === 'drive' ? 1.18 : 1.38;
  return {
    vx: ((targetX - startX) / pacedTime) * dragComp,
    vz: ((targetZ - startZ) / pacedTime) * dragComp,
    flightTUsed: pacedTime,
  };
}

// Exact Net-Clearance Vertical Solver: guarantees Jump Drops, Cut Drops, Hairpins & Drives
// skim cleanly over the 1.55m white net tape from ANY court depth & jump height!
function solveVyForNetHeight(startY, startZ, vz, desiredNetY, isSmashOrDrive = false) {
  const distToNet = Math.abs(startZ);
  const speedZ = Math.max(2.5, Math.abs(vz));
  const dragTimeMul = isSmashOrDrive ? 1.06 : 1.18;
  const tNet = Math.max(0.12, Math.min(1.25, (distToNet / speedZ) * dragTimeMul));
  // Solve y(tNet) = startY + vy*tNet - 0.5*gEff*tNet^2 = desiredNetY
  const gEff = GRAVITY * 0.90;
  const neededVy = (desiredNetY - startY + 0.5 * gEff * tNet * tNet) / tNet;
  return Math.max(-4.5, Math.min(11.5, neededVy));
}

// One step of shuttle flight, used by the game and by every prediction. Feathers brake hard: attacking shots and drops leave
// the racket fast and die quickly, which is what lets a smash go down and a drop fall just behind the net.
const SHUTTLE_PACE = 0.94; // the same flight paths, played a little slower
function flyShuttle(s, h, isSmash, style) {
  h *= SHUTTLE_PACE;
  const v = Math.hypot(s.vx, s.vy, s.vz), air = 0.18 + Math.min(0.72, v * 0.036);
  const brake = isSmash ? 0.10 + v * SMASH_DRAG : style === 'drive' ? 0.10 + v * DRIVE_DRAG : style === 'drop' || style === 'feint' ? 0.10 + v * DROP_DRAG : style === 'clear' ? 0.10 + v * CLEAR_DRAG : style === 'under' ? 0.10 + v * LIFT_DRAG : air;
  const side = Math.exp(-brake * h);
  s.vx *= side; s.vz *= side;
  s.vy = Math.max(isSmash ? -24 : -7.6, (s.vy - GRAVITY * h) * Math.exp(-air * 0.42 * h));
  s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
  return s;
}
// A clear leaves the racket far faster than anyone runs, then the feathers stop it and it drops steeply at the back.
const CLEAR_DRAG = 0.13, LIFT_DRAG = 0.07, SMASH_DRAG = 0.085, DRIVE_DRAG = 0.06, DROP_DRAG = 0.15;

function simShuttleTrajectory(x0, y0, z0, vx0, vy0, vz0, isSmash, style) {
  const s = { x: x0, y: y0, z: z0, vx: vx0, vy: vy0, vz: vz0 };
  let crossed = false, yAtNet = -1;
  for (let k = 0; k < 250; k++) {
    const pz = s.z, py = s.y;
    flyShuttle(s, 1 / 60, isSmash, style);
    if (!crossed && ((pz > 0 && s.z <= 0) || (pz < 0 && s.z >= 0))) {
      yAtNet = py + (s.y - py) * Math.abs(pz) / Math.max(1e-5, Math.abs(pz - s.z));
      crossed = true;
    }
    if (s.y <= 0.06) break;
  }
  return { sx: s.x, sz: s.z, crossed, yAtNet };
}

// Flat and falling shots: the height over the net is given, the speed is whatever lands on the target, up to what the arm can
// give. A high contact close to the net cannot reach deep without more speed than that, so it simply comes down steeper.
function solveOverNet(x0, y0, z0, targetX, targetZ, netY, maxSpeed, isSmash, style, minDepth = 0) {
  const dir = targetZ < 0 ? -1 : 1;
  const shoot = (speed, slopeX) => {
    let low = -1.2, high = 1.45, v; // elevation in radians
    for (let k = 0; k < 15; k++) {
      const a = (low + high) / 2, flat = speed * Math.cos(a) / Math.hypot(1, slopeX);
      v = { vx: flat * slopeX, vy: speed * Math.sin(a), vz: flat * dir };
      v.sim = simShuttleTrajectory(x0, y0, z0, v.vx, v.vy, v.vz, isSmash, style);
      if (v.sim.crossed ? v.sim.yAtNet < netY : a < 0.85) low = a; else high = a; // too slow to get there: aiming ever higher does not help
    }
    return v;
  };
  let depth = Math.abs(targetZ), best;
  for (let round = 0; round < 2; round++) {
    const slopeX = Math.max(-1, Math.min(1, (targetX - x0) / (Math.abs(z0) + depth)));
    best = shoot(maxSpeed, slopeX);
    for (let lift = 0; lift < 24 && best.sim.sz * dir < minDepth; lift++) { netY += 0.05; best = shoot(maxSpeed, slopeX); }
    if (!best.sim.crossed || best.sim.sz * dir > Math.abs(targetZ)) {
      let low = 2.5, high = maxSpeed;
      for (let k = 0; k < 13; k++) {
        const speed = (low + high) / 2, v = shoot(speed, slopeX);
        if (v.sim.crossed && v.sim.sz * dir > Math.abs(targetZ)) high = speed; else low = speed;
        const miss = (q) => (q.sim.crossed ? Math.abs(q.sim.sz * dir - Math.abs(targetZ)) + Math.abs(q.sim.yAtNet - netY) * 3 : 99);
        if (miss(v) < miss(best)) best = v;
      }
    }
    depth = Math.max(0.5, best.sim.sz * dir); // it may land shorter than asked: aim sideways for where it really comes down
  }
  return { vx: best.vx, vy: best.vy, vz: best.vz };
}

function solveExactShotVelocity(x0, y0, z0, targetX, targetZ, flightT, vyInit, desiredNetY, isSmash, style, safeInBounds = true, maxSpeed = style === 'drive' ? 20 : 18, minDepth = 0) {
  if (desiredNetY !== null && desiredNetY !== undefined) return solveOverNet(x0, y0, z0, targetX, targetZ, desiredNetY, maxSpeed, isSmash, style, minDepth);
  const isDrive = style === 'drive';
  const dragMode = isSmash ? 'smash' : (isDrive ? 'drive' : 'normal');
  const vel0 = aimVelocityToTarget(x0, z0, targetX, targetZ, flightT, dragMode);
  let vx = vel0.vx, vz = vel0.vz;
  let vy = vyInit > 0 ? vyInit * (style === 'clear' ? 0.80 : 0.88) : vyInit * 0.72;

  const attackDir = targetZ < 0 ? -1 : 1;
  for (let pass = 0; pass < 12; pass++) {
    const sim = simShuttleTrajectory(x0, y0, z0, vx, vy, vz, isSmash, style);
    if (!sim.crossed || sim.yAtNet < NET_H + 0.36) vy += 0.80;

    const dzWant = targetZ - z0;
    const dzAct = sim.sz - z0;
    if (dzAct * attackDir > 0.25) {
      const zRatio = Math.max(0.55, Math.min(1.48, (dzWant * attackDir) / (dzAct * attackDir)));
      vz *= (0.15 + 0.85 * zRatio);
    } else {
      vz = attackDir * Math.max(Math.abs(vz) * 1.25, 4.0);
    }

    const dxWant = targetX - x0;
    const dxAct = sim.sx - x0;
    if (Math.abs(dxWant) < 0.05) {
      vx *= 0.2;
    } else if (Math.abs(dxAct) > 0.12 && (dxAct * dxWant > 0)) {
      const xRatio = Math.max(0.55, Math.min(1.55, Math.abs(dxWant) / Math.abs(dxAct)));
      vx *= (0.15 + 0.85 * xRatio);
    } else {
      const tEst = Math.max(0.35, Math.abs(dzWant) / Math.max(2.5, Math.abs(vz)));
      vx = (dxWant / tEst) * (isSmash ? 1.10 : 1.25);
    }
  }

  // Final hard in-bounds & net-clearance guarantee so GOOD/GREAT/PERFECT smashes & shots NEVER go OUT!
  if (safeInBounds) {
    let chk = simShuttleTrajectory(x0, y0, z0, vx, vy, vz, isSmash, style);
    if (!chk.crossed || chk.yAtNet < NET_H + 0.14) {
      vy += Math.max(0.35, (NET_H + 0.18 - (chk.crossed ? chk.yAtNet : 0.9)) * 2.2);
      chk = simShuttleTrajectory(x0, y0, z0, vx, vy, vz, isSmash, style);
    }
    const maxSafeZ = 6.36;
    const maxSafeX = 2.34;
    if (Math.abs(chk.sz) > maxSafeZ && chk.sz * attackDir > 0) {
      const zScale = Math.max(0.50, Math.min(0.97, Math.abs((attackDir * maxSafeZ) - z0) / Math.max(0.25, Math.abs(chk.sz - z0))));
      vz *= zScale;
      vx *= zScale;
      const reMinVy = solveVyForNetHeight(y0, z0, vz, NET_H + 0.18, isSmash || isDrive);
      if (vy < reMinVy) vy = reMinVy;
    }
    if (Math.abs(chk.sx) > maxSafeX) {
      const xScale = Math.max(0.45, Math.min(0.97, Math.abs((Math.sign(chk.sx) * maxSafeX) - x0) / Math.max(0.25, Math.abs(chk.sx - x0))));
      vx *= xScale;
    }
  }
  return { vx, vy, vz };
}

// Tired arms and legs: 0 when fresh, up to 1 when empty. One or two smashes cost nothing; hammering every shuttle does.
const tiredness = (p) => 1 - Math.min(1, p.stamina / 40);
// Each smash in a row costs more than the last. A clear, lift or drop ends the run. Used for both players, and for a friend's hit that arrives online.
function payForShot(p, smash, style) {
  if (!smash) { if (style !== 'drive') p.smashRun = 0; return; }
  p.smashRun = (p.smashRun || 0) + 1;
  const before = p.stamina;
  p.stamina = Math.max(0, p.stamina - (style === 'jumpSmash' ? 20 : 16) - (state.mode === 'practice' ? 0 : 14 * (p.smashRun - 1)));
  if (before >= 25 && p.stamina < 25 && p.id === getLocalControlledPlayer().id) setTimeout(() => { if (state.phase === 'rally') showCallout('😮‍💨 지쳤어요! 클리어로 숨을 고르세요', 'bg-amber-950/95 border-amber-400 text-amber-200'); }, 350);
}
// Seconds from the opponent's racket within which nobody meets a shuttle cleanly. This is what makes standing at the net a risk.
const REACTION = 0.42;
function attemptHit(p, buttonType, aiAimX = null) {
  if(recovery)return false;
  const _inWasSmash = Boolean(shuttle.isSmash && shuttle.lastHitter !== p.id);
  const _inWasSoft = Boolean((shuttle.shotStyle === 'hairpin' || shuttle.shotStyle === 'drop') && shuttle.lastHitter !== p.id);
  if (state.phase !== 'rally' && state.phase !== 'serve') return false;
  if (!canPlayerHitShuttle(p)) {
    // Wide pre-net input buffer: pressing a shot button while shuttle is flying toward you NEVER gets dropped!
    const incomingPre = state.phase === 'rally' && aiAimX === null && shuttle.lastHitter !== p.id
      && ((p.id === 1 && (shuttle.vz > -0.25 || shuttle.z > -4.8)) || (p.id === 2 && (shuttle.vz < 0.25 || shuttle.z < 4.8)));
    if (incomingPre) {
      p.swingBufferTimer = hcBuffer(p);
      p.swingBufferAct = buttonType;
    }
    return false;
  }

  syncPlayerInputVector(p);
  const manX = Number.isFinite(p.manualAimX) ? p.manualAimX : 0;
  const manZ = Number.isFinite(p.manualAimZ) ? p.manualAimZ : 0;
  const hasManualStick = Math.hypot(manX, manZ) > 0.12;
  // Pure manual Left / Center / Right directional aiming (smartAssist NEVER overrides player's aim!)
  const rawAimX = aiAimX !== null ? aiAimX : (hasManualStick ? (Math.abs(manX) > 0.14 ? manX : 0) : (p.lastAimTimer > 0 ? p.lastAimX : 0));
  const rawAimZ = aiAimX !== null ? 0 : (hasManualStick ? (Math.abs(manZ) > 0.16 ? manZ : 0) : (p.lastAimTimer > 0 ? p.lastAimZ : 0));
  // Responsive diagonal-friendly L/R aim curve so moving diagonally while defending still hits Left/Right cleanly!
  const aimInputX = Math.sign(rawAimX) * Math.pow(Math.min(1, Math.abs(rawAimX) * 1.25), 0.62);
  // Subtle forward/back depth tweak (+ = deeper, - = tighter)
  const aimDepthBias = (rawAimZ * p.attackDir) * 0.35;
  const aimDirWord = aimInputX < -0.28 ? (p.id === 1 ? '왼쪽 ' : '오른쪽 ') : (aimInputX > 0.28 ? (p.id === 1 ? '오른쪽 ' : '왼쪽 ') : '');
  const relSide = (shuttle.x - p.x) * (-p.attackDir) * (p.handedness === 'left' ? -1 : 1);
  const isBackhand = isBackhandSide(relSide, shuttle.y - p.y);
  const handLabel = isBackhand ? '백핸드 ' : relSide < BH_LOW ? '라운드 ' : '포핸드 ';

  if (state.phase === 'serve') {
    p.swingMotion = 'serve'; p.swingDuration = 0.46; p.swingTimer = 0.46;
    shuttle.inPlay = true; shuttle.lastHitter = p.id; shuttle.hitLockTimer = 0.06;
    shuttle.isSmash = false; shuttle.shotStyle = 'clear'; shuttle.hitGrade = 'good';
    state.shuttleTrail = [];

    const isLong = buttonType === 'serve' ? Boolean(p.serveIsLong) : (buttonType === 'long' || buttonType === 'clear' || buttonType === 'smash');
    shuttle.x = p.x + (-p.attackDir) * 0.22; shuttle.y = p.y + 1.10; shuttle.z = p.z + p.attackDir * 0.42;

    // Evaluate Serve Precision Gauge (-1..+1, 0 = exact center sweet spot!)
    // In P2P mode, use Guest's own visual gauge error (p._p2pServeGaugeErr) so Guest's screen matches judgment 100%!
    const isHumanServer = (p.id === getLocalControlledPlayer().id) || state.mode === 'local' || state.mode === 'p2p';
    const guestGaugeErr = (state.mode === 'p2p' && p.id === 2 && typeof p._p2pServeGaugeErr === 'number') ? p._p2pServeGaugeErr : null;
    if (p.id === 2) p._p2pServeGaugeErr = null;
    const gaugeErr = guestGaugeErr !== null
      ? Math.max(0, Math.min(1, guestGaugeErr))
      : (isHumanServer ? Math.abs(Math.sin(state.serveGaugePhase)) : (0.12 + Math.random() * 0.28));
    const serveGrade = gaugeErr <= 0.17 ? 'perfect' : (gaugeErr <= 0.48 ? 'good' : 'bad');

    const srvScore = p.id === 1 ? state.p1Score : state.p2Score;
    const isEven = (srvScore % 2 === 0);
    const diagSign = (p.id === 1 ? -1 : 1) * (isEven ? 1 : -1);

    // Exact 2D serve target from the glowing reticle (or fallback for AI/keyboard)!
    const srvNorm = Math.max(0, Math.min(1, (rawAimX * diagSign + 1) * 0.5));
    const chosenServeX = (buttonType === 'serve' && typeof p.serveAimX === 'number') ? p.serveAimX : (diagSign * (0.30 + srvNorm * 1.96));
    const chosenServeZ = (buttonType === 'serve' && typeof p.serveAimZ === 'number') ? p.serveAimZ : (p.attackDir * (isLong ? 6.05 : 2.38));
    let targetX, targetZ, flightT, vy;
    if (serveGrade === 'perfect') {
      targetX = chosenServeX;
      targetZ = chosenServeZ;
      flightT = isLong ? 1.32 : 0.78;
      vy = isLong ? 9.6 : 5.4;
      shuttle.shotStyle = isLong ? 'clear' : 'hairpin';
    } else if (serveGrade === 'good') {
      targetX = chosenServeX * 0.92 + diagSign * 0.10;
      targetZ = p.attackDir * Math.max(2.35, Math.min(6.15, Math.abs(chosenServeZ) + (isLong ? -0.35 : 0.30)));
      flightT = isLong ? 1.40 : 0.88;
      vy = isLong ? 9.2 : 6.0;
      shuttle.shotStyle = isLong ? 'clear' : 'hairpin';
    } else {
      // Bad timing: real risk of Short Fault (<1.98m) or Long Out (>6.70m)!
      const faultRisk = gaugeErr > 0.78;
      targetX = diagSign * (faultRisk ? 2.78 : 1.10);
      targetZ = p.attackDir * (isLong ? (faultRisk ? 7.25 : 4.35) : (faultRisk ? 1.45 : 3.25));
      flightT = isLong ? 1.48 : 0.82;
      vy = faultRisk && !isLong ? 4.2 : (isLong ? 9.8 : 6.6);
      shuttle.shotStyle = 'clear';
    }
    shuttle.hitGrade = serveGrade;

    if (!isLong) shuttle.shotStyle = 'hairpin';
    const vel = isLong ? solveExactShotVelocity(shuttle.x, shuttle.y, shuttle.z, targetX, targetZ, flightT, vy, null, false, 'clear', serveGrade !== 'bad')
      : aimVelocityToTarget(shuttle.x, shuttle.z, targetX, targetZ, flightT, 'normal');
    shuttle.vx = vel.vx; shuttle.vz = vel.vz;
    if (isLong) shuttle.vy = vel.vy;
    else if (serveGrade !== 'bad') {
      // Guarantee legal short serve clears net cleanly & lands past 1.98m front service line!
      shuttle.vy = solveVyForNetHeight(shuttle.y, shuttle.z, vel.vz, NET_H + (serveGrade === 'perfect' ? 0.14 : 0.26), false);
    } else {
      shuttle.vy = vy * 0.88;
    }

    state.phase = 'rally'; state.rallyCount = 1; updateHud();
    (p.id === 1 ? p2 : p1).splitStepTimer = 0.22;
    audio.playShuttleHit('serve', serveGrade);
    spawnHitFX(shuttle.x, shuttle.y, shuttle.z, serveGrade === 'perfect' ? '#facc15' : '#38bdf8', serveGrade, false);
    if (isHumanServer) spawnTimingPopup(shuttle.x, shuttle.y, shuttle.z, serveGrade);

    if (serveGrade === 'perfect') {
      showCallout(isLong ? '🔥 PERFECT 플릭 롱 서브!' : '🔥 PERFECT 칼날 숏 서브!', 'bg-amber-950/95 border-amber-400 text-amber-300');
    } else if (serveGrade === 'bad') {
      showCallout('BAD · 흔들린 서브!', 'bg-slate-900/90 border-slate-500 text-slate-300');
    } else {
      showCallout(isLong ? 'GOOD · 롱 서브' : 'GOOD · 숏 서브', 'bg-sky-950/90 border-sky-400 text-sky-200');
    }
    if (state.mode === 'p2p' && state.conn && state.conn.open) {
      const r2 = (n) => Math.round((n || 0) * 100) / 100;
      if (state.p2pRole === 'host' && p.id === 1) {
        state.p2pSendTimer = 0.040;
        const _htSrv = {
          t: 'ht', sq: ++_p2pTxSeq, id: 1, isSrv: 1, m: 'serve', d: 0.30,
          st: shuttle.shotStyle, gr: serveGrade, col: serveGrade === 'perfect' ? '#facc15' : '#38bdf8', pw: 0,
          sx: r2(shuttle.x), sy: r2(shuttle.y), sz: r2(shuttle.z),
          vx: r2(shuttle.vx), vy: r2(shuttle.vy), vz: r2(shuttle.vz),
          lbl: '', kmh: 0,
        }; sendHit(state.conn, state.fastConn, _htSrv); broadcastSpecs(_htSrv);
      } else if ((state.p2pRole === 'guest' && p.id === 2) || (state.p2pRole === 'client_p1' && p.id === 1)) {
        state._guestLocalHitHold = HIT_ACK_MAX;
        sendHit(state.conn, state.fastConn, {
          t: 'ghit', isSrv: 1, m: 'serve', d: 0.30,
          st: shuttle.shotStyle, gr: serveGrade, sm: 0, col: serveGrade === 'perfect' ? '#facc15' : '#38bdf8', pw: 0,
          sx: r2(shuttle.x), sy: r2(shuttle.y), sz: r2(shuttle.z),
          vx: r2(shuttle.vx), vy: r2(shuttle.vy), vz: r2(shuttle.vz),
          lbl: '', kmh: 0,
        });
      }
    }
    return true;
  }

  const reach = evaluateShuttleReach(p);
  const dist = reach.dist3D;
  if (reach.hittable && aiAimX === null && shouldWaitForContact(p, reach)) {
    p.swingBufferAct = buttonType;
    p.swingBufferTimer = Math.max(p.swingBufferTimer, 0.2);
    return false;
  }
  if (!reach.hittable) {
    const incomingToP = shuttle.lastHitter !== p.id && ((p.id === 1 && (shuttle.vz > -0.25 || shuttle.z > -1.2)) || (p.id === 2 && (shuttle.vz < 0.25 || shuttle.z < 1.2)));
    // 0.15s Pro Input Buffer + Auto-Lunge Assist: pressing slightly early buffers the shot instead of punishing with a whiff!
    if (aiAimX === null && incomingToP && dist < (p.onGround ? 7.8 : 8.2)) {
      p.swingBufferTimer = hcBuffer(p);
      p.swingBufferAct = buttonType;
      // Gentle micro-lunge nudge toward shuttle if just half a step short!
      const dxS = shuttle.x - p.x, dzS = shuttle.z - p.z, dH = Math.hypot(dxS, dzS);
      if (dH > 0.35 && dH < 2.2 && p.onGround) {
        p.vx += (dxS / dH) * 2.1;
        p.vz += (dzS / dH) * 2.1;
      }
      return false;
    }
    if (p.swingTimer <= 0) {
      const isShortBtn = buttonType === 'short' || buttonType === 'drop'; p.swingMotion = isBackhand ? (isShortBtn ? 'bhHairpin' : 'bhOverhead') : (isShortBtn ? 'fhHairpin' : 'fhOverhead');
      p.swingDuration = 0.24; p.swingTimer = 0.24;
      audio.playWhiff();
    }
    return false;
  }
  p.swingBufferTimer = 0; p.swingBufferAct = null;

  // 5-Tier Precision Timing Evaluation (Sweet-Spot Distance -> Speed, Sharpness & Depth!)
  const rkSpec = p.racketSpec || RACKETS.bs12;
  const rkCtrl = hcFactor(rkSpec,'ctrlMul');
  const rkPwr  = hcFactor(rkSpec,'powerMul');
  const rkSpd  = hcFactor(rkSpec,'speedMul');
  // Early presses still connect; they only soften the grade. Holding a special shot is not counted as early.
  const early = (p.swingHeld || 0) - (buttonType === 'feint' || buttonType === 'drivenClear' ? 0.27 : 0.06);
  const adjDist = (Math.max(Math.min(dist, p.strikeDist || 9), p.aiFirstDist || 0) + Math.min(0.9, Math.max(0, early) * 2.4) + Math.max(0, REACTION - (shuttle.age ?? 9)) * 5 + Math.max(0, -p.vz * p.attackDir - 2.2) * 0.45) / rkCtrl; // the last part: still running backwards, off balance
  p.swingHeld = 0; p.aiFirstDist = 0; p.windUp = 0; p.strikeDist = 9;
  // One press per shuttle, a few nervous ones are forgiven. Hammering the button used to return everything.
  const presses = aiAimX === null && state.mode !== 'practice' && p.pressedFor === state.rallyCount ? p.presses : 1;
  const mashed = presses >= 5;
  const grade = mashed ? 'bad' : p.diveT > 0 ? (dist <= 1.2 ? 'good' : 'weak') : adjDist <= 0.44 && presses < 4 ? 'perfect'
              : (adjDist <= 0.78 && presses < 4 ? 'great'
              : (adjDist <= 1.18 ? 'good'
              : (adjDist <= 1.48 ? 'weak' : 'bad')));
  // Timing quality scalar q in [0.0 .. 1.0]: 1.0 = PERFECT!!, 0.78 = GREAT!, 0.56 = GOOD, 0.28 = WEAK, 0.0 = BAD
  const timingQ = { perfect: 1.0, great: 0.78, good: 0.56, weak: 0.28, bad: 0.0 }[grade];
  // Smooth velocity lunge impulse (ZERO instant position teleporting!)
  if (p.onGround && dist > 0.85 && !(state.mode === 'ai' && p.id === 2)) {
    p.vx += Math.max(-2.4, Math.min(2.4, (shuttle.x - p.x) * 1.6));
    p.vz += Math.max(-2.4, Math.min(2.4, (shuttle.z - p.z) * 1.4));
  }
  const isPerfect = grade === 'perfect', isGreat = grade === 'great', isWeak = grade === 'weak', isBad = grade === 'bad';
  const distToNet = Math.abs(p.z);
  const isHigh = shuttle.y >= 1.92 || !p.onGround;
  const isLow = shuttle.y < 1.28;

  // Unified Timing-Scaled Directional Targeting (PERFECT -> ±2.28m corner, GREAT ±1.83m, GOOD ±1.39m, WEAK ±0.82m, BAD ±0.25m center!)
  const cornerSpread = 0.25 + timingQ * 2.03;
  const targetX = Math.max(-2.28, Math.min(2.28, aimInputX * cornerSpread));

  let shotType = 'clear', swingMotion = isBackhand ? 'bhOverhead' : 'fhOverhead';
  let label = `${handLabel}클리어`, fxColor = '#38bdf8', targetZ = p.attackDir * 5.85, flightT = 1.22, vy = 9.0;

  const isShortBtn = buttonType === 'short' || buttonType === 'drop';
  const horizSpeed = Math.hypot(shuttle.vx, shuttle.vz);
  const defendingSmash = shuttle.isSmash && shuttle.lastHitter !== p.id;

  if (defendingSmash) {
    // Full Directional Smash Defense (Left / Center / Right fully unlocked & timing-scaled!):
    // - Smash button on PERFECT/GREAT -> Counter Drive to aimed corner!
    // - Drop button -> Directional Net Block (PERFECT: side corner low & tight; BAD: center high & far from net!)
    // - Clear button -> Directional Defensive Clear/Lift (PERFECT: deep back corner; BAD: short center!)
    const tooClose = distToNet < 2.4; // a smash is on top of a player at the net before the racket can swing: it can only be blocked
    const isCounterDrive = (buttonType === 'smash') && (isPerfect || isGreat) && !tooClose && shuttle.y >= 0.35 && shuttle.y <= 2.35;
    const failedCounter = (buttonType === 'smash') && !isCounterDrive && (isWeak || isBad || tooClose);
    const defTimingQ = failedCounter ? Math.min(timingQ, 0.28) : timingQ;
    const defSpread = 0.25 + defTimingQ * 2.03; // PERFECT ±2.28m -> GREAT ±1.83m -> GOOD ±1.39m -> WEAK ±0.82m -> BAD ±0.25m!
    const defTargetX = Math.max(-2.28, Math.min(2.28, aimInputX * defSpread));
    let defExactNetY = null;

    shuttle.isCounterDrive = Boolean(isCounterDrive);
    shuttle.isNetPush = false;
    shuttle.isDrivenClear = false;
    shuttle.feintReadable = false;
    if (buttonType !== 'feint') p.feintStreak = 0;
    if (isCounterDrive) {
      const _isLocDef = (state.mode === 'p2p' && state.p2pRole === 'guest') ? (p.id === 2) : (p.id === 1);
      if (_isLocDef && typeof recordAchievementStat === 'function') recordAchievementStat('counters', 1);
      shotType = 'drive'; swingMotion = isBackhand ? 'bhDrive' : 'fhDrive';
      label = `⚡ ${handLabel}${aimDirWord}카운터 드라이브!`; fxColor = '#facc15';
      targetZ = p.attackDir * (3.20 + timingQ * 2.95); // GREAT 5.50m -> PERFECT 6.15m
      flightT = 0.90 - timingQ * 0.44;
      defExactNetY = NET_H + (1.02 - timingQ * 0.85); // PERFECT +17cm razor-flat!
      shuttle.isSmash = false;
    } else if (buttonType === 'feint') {
      p.feintStreak = (p.feintStreak || 0) + 1;
      const isSpamFeintDef = p.feintStreak >= 2;
      shotType = 'feint'; swingMotion = isBackhand ? 'bhFeint' : 'fhFeint';
      label = isSpamFeintDef ? `⚠️ 연속 페인트 간파됨!` : `🎭 ${handLabel}${aimDirWord}카운터 페인트!`;
      fxColor = '#c084fc';
      targetZ = p.attackDir * (3.45 - timingQ * 2.40 + (isSpamFeintDef ? 0.45 : 0));
      flightT = 1.12 - timingQ * 0.28;
      defExactNetY = NET_H + (1.18 - timingQ * 1.00) + (isSpamFeintDef ? 0.24 : 0);
      shuttle.isSmash = false;
      shuttle.feintReadable = isSpamFeintDef;
      p.stamina = Math.max(0, p.stamina - (isSpamFeintDef ? 12 : 4));
      const oppDef = p.id === 1 ? p2 : p1;
      oppDef.feintStunTimer = isSpamFeintDef ? 0 : (isPerfect ? 0.30 : (isGreat ? 0.22 : 0.14));
    } else if (isShortBtn) {
      shotType = 'hairpin'; swingMotion = isBackhand ? 'bhHairpin' : 'fhHairpin';
      label = `${handLabel}${aimDirWord}수비 블록`; fxColor = '#34d399';
      targetZ = p.attackDir * (3.55 - timingQ * 2.58); // PERFECT 0.97m tight -> BAD 3.55m far!
      flightT = 1.08 - timingQ * 0.30;
      defExactNetY = NET_H + (1.28 - timingQ * 1.10); // PERFECT +18cm low -> BAD +128cm high pop-up!
      shuttle.isSmash = false;
    } else {
      // Directional High Defensive Clear/Lift: PERFECT -> back corner (6.45m, ±2.40m); BAD -> short center (3.35m, ±0.25m)!
      shotType = 'under'; swingMotion = isBackhand ? 'bhUnder' : 'fhUnder';
      label = failedCounter ? `${handLabel}불안한 리시브` : (timingQ >= 0.78 ? `${handLabel}${aimDirWord}수비 클리어!` : `${handLabel}${aimDirWord}수비 리시브`);
      fxColor = failedCounter ? '#fdba74' : '#38bdf8';
      const liftDepth = failedCounter ? (3.25 + defTimingQ * 1.10) : (3.35 + timingQ * 3.10) + (isBad || isWeak ? 0 : 0.25 * (1 - timingQ));
      targetZ = p.attackDir * liftDepth;
      flightT = 1.50 - defTimingQ * 0.14;
      vy = 8.4 + defTimingQ * 3.4 + (isBad || isWeak ? 0 : 0.8); // a sound return goes up over a net rusher
      shuttle.isSmash = false;
    }

    const defFinalZ = Math.sign(targetZ) * Math.max(0.88, Math.min(6.30, Math.abs(targetZ) + aimDepthBias * (shotType === 'under' ? 1 : 0.5)));
    const velDef = solveExactShotVelocity(
      shuttle.x, shuttle.y, shuttle.z,
      defTargetX, defFinalZ, flightT, vy, defExactNetY,
      false, shotType, !isBad && !isWeak
    );
    shuttle.vx = velDef.vx; shuttle.vy = velDef.vy; shuttle.vz = velDef.vz;
    shuttle.lastHitter = p.id; shuttle.hitLockTimer = 0.06; shuttle.isChanceBall = false; shuttle.chanceNotified = false;
  state._p2pFloorGrace = 0; state._p2pFloorGraceDone = false;
    payForShot(p, shuttle.isSmash, shotType);
    shuttle.shotStyle = shotType; shuttle.hitGrade = grade;
  if (p.id === 1) {
    state.lastP1ShotType = shotType; state.lastP1WasJump = !p.onGround; state.lastP1WasDrivenClear = Boolean(shuttle.isDrivenClear);
    if (state.mode === 'practice' && Math.hypot(p1.x, p1.z - 3.35) > 0.95) {
      state.needHomeReturn = true;
      showCallout('⚡ 치고 바로 중앙(홈 포지션)으로 복귀 준비!', 'bg-sky-950/95 border-sky-400 text-sky-200');
    }
  }
    state.shuttleTrail = [{ x: shuttle.x, y: shuttle.y, z: shuttle.z }];
    p.hitTargetPos = { x: shuttle.x, y: shuttle.y, z: shuttle.z }; p.lastShotAimX = aimInputX;
    p.swingMotion = swingMotion; p.swingArc = []; p.swingArcColor = fxColor;
    p.swingDuration = 0.48; p.swingTimer = 0.48 * (1 - contactProg(swingMotion));
    (p.id === 1 ? p2 : p1).splitStepTimer = 0.20;
    state.rallyCount++; if (state.rallyCount > state.bestRally) state.bestRally = state.rallyCount;
  hcContact(p.id,grade);
  if (state.rallyCount >= 4 && state.rallyCount % 2 === 0) audio.playRallyTensionSwell(state.rallyCount);
    audio.playShuttleHit(shotType, grade);
  if ((shotType === 'under' || shotType === 'hairpin' || shotType === 'feint') && p.onGround && p.brakeSqueakCd <= 0) {
    p.brakeSqueakCd = 0.45;
    audio.playShoeSqueak(0.62);
  }
    const localP = getLocalControlledPlayer();
    if (p.id === localP.id || state.mode === 'local') spawnTimingPopup(shuttle.x, shuttle.y, shuttle.z, grade);
  if (p.id === localP.id || state.mode === 'local') {
    if (shuttle.isDrivenClear) showCallout('💨 드리븐 클리어 발동!', 'bg-sky-500/95 border-slate-950 text-slate-950');
    else if (shotType === 'feint') showCallout(shuttle.feintReadable ? '⚠️ 연속 페인트 간파됨! (다른 구질을 섞어보세요)' : '🎭 속임수 페인트 발동!', shuttle.feintReadable ? 'bg-amber-950/95 border-amber-400 text-amber-200' : 'bg-fuchsia-500/95 border-slate-950 text-white');
    else if (shuttle.isCounterDrive) showCallout('⚡ 카운터 드라이브 발동!', 'bg-cyan-400/95 border-slate-950 text-slate-950');
    else if (shuttle.isNetPush) showCallout('💥 네트 푸시 발동!', 'bg-rose-500/95 border-slate-950 text-white');
  }
    let defKmh = 0;
    if (isCounterDrive) {
      if (p.id === localP.id) state.perfectCount++;
      state.shakeTimer = 0.12; state.shakePower = 0.12;
      audio.playCrowdCheer(0.85);
      defKmh = Math.round(258 + Math.random() * 26);
      if (defKmh > state.maxSpeedKmh) state.maxSpeedKmh = defKmh;
      const radEl = document.getElementById('speedRadarPill');
      if (radEl) {
        document.getElementById('speedRadarVal').textContent = `${defKmh} km/h`;
        document.getElementById('speedRadarSub').textContent = 'COUNTER DRIVE';
        radEl.style.opacity = '1'; radEl.style.transform = 'scale(1.04)';
        state.speedRadarTimer = 1.65;
      }
      showCallout(label, 'bg-amber-950/95 border-amber-400 text-amber-300');
    } else {
      showCallout(label, failedCounter ? 'bg-orange-950/90 border-orange-400/70 text-orange-200' : 'bg-sky-950/90 border-sky-400 text-sky-200');
    }
    if (state.mode === 'p2p' && state.conn && state.conn.open) {
      const r2d = (n) => Math.round((n || 0) * 100) / 100;
      if (state.p2pRole === 'host' && p.id === 1) {
        state.p2pSendTimer = 0.040;
        const _htDef = {
          t: 'ht', sq: ++_p2pTxSeq, id: 1, m: swingMotion, d: p.swingDuration,
          st: shotType, gr: grade, sm: 0, dv: p.diveT > 0 ? 1 : 0, fr: shuttle.feintReadable ? 1 : 0, col: fxColor, pw: isCounterDrive ? 1 : 0,
          sx: r2d(shuttle.x), sy: r2d(shuttle.y), sz: r2d(shuttle.z),
          vx: r2d(shuttle.vx), vy: r2d(shuttle.vy), vz: r2d(shuttle.vz),
          lbl: label, kmh: defKmh,
        }; sendHit(state.conn, state.fastConn, _htDef); broadcastSpecs(_htDef);
      } else if ((state.p2pRole === 'guest' && p.id === 2) || (state.p2pRole === 'client_p1' && p.id === 1)) {
        state._guestLocalHitHold = HIT_ACK_MAX;
        sendHit(state.conn, state.fastConn, {
          t: 'ghit', isSrv: 0, m: swingMotion, d: p.swingDuration,
          st: shotType, gr: grade, sm: 0, dc: 0, np: 0, cd: isCounterDrive ? 1 : 0, dv: p.diveT > 0 ? 1 : 0, fr: shuttle.feintReadable ? 1 : 0, col: fxColor, pw: isCounterDrive ? 1 : 0,
          sx: r2d(shuttle.x), sy: r2d(shuttle.y), sz: r2d(shuttle.z),
          vx: r2d(shuttle.vx), vy: r2d(shuttle.vy), vz: r2d(shuttle.vz),
          lbl: label, kmh: defKmh,
        });
      }
    }
    updateHud();
    return true;
  }

  let desiredNetY = null;
  shuttle.feintReadable = false;
  const isFeintShot = buttonType === 'feint' || (isShortBtn && !p.onGround && !isBackhand);
  if (!isFeintShot) p.feintStreak = 0;
  if (isFeintShot) {
    // PRO FEINT SHOT with Consecutive Spam Guard:
    // 1st Feint -> Full deception (delayed opponent landing ring + AI hesitation)
    // 2nd+ Consecutive Feint -> Opponent reads it (no ring hide, no stun, slight pop-up & extra stamina)
    p.feintStreak = (p.feintStreak || 0) + 1;
    const isSpamFeint = p.feintStreak >= 2;
    shotType = 'feint';
    swingMotion = isBackhand ? 'bhFeint' : 'fhFeint';
    label = isSpamFeint ? `⚠️ 연속 페인트 간파됨!` : (!p.onGround ? `🎭 ${aimDirWord}점프 페인트!` : `🎭 ${handLabel}${aimDirWord}페인트 드롭!`);
    fxColor = '#c084fc';
    targetZ = p.attackDir * (3.55 - timingQ * 2.50 + (isSpamFeint ? 0.45 : 0));
    flightT = 1.08 - timingQ * 0.30;
    desiredNetY = NET_H + (0.95 - timingQ * 0.79) + (isSpamFeint ? 0.22 : 0);
    shuttle.isSmash = false;
    shuttle.feintReadable = isSpamFeint;
    p.stamina = Math.max(0, p.stamina - (isSpamFeint ? 12 : 4));
    const oppP = p.id === 1 ? p2 : p1;
    oppP.feintStunTimer = isSpamFeint ? 0 : (isPerfect ? 0.34 : (isGreat ? 0.26 : 0.18));
    if (state.tutorialActive && state.tutorialStep === 2 && p.id === 1) advanceTutorial(3);
  } else if (isShortBtn) {
    // DROP / HAIRPIN: PERFECT -> razor-low sideline tight to net; BAD -> pops high & floats far from net toward center!
    if (distToNet < 2.75 && shuttle.y < 1.88 && p.onGround) {
      shotType = 'hairpin'; swingMotion = isBackhand ? 'bhHairpin' : 'fhHairpin';
      label = `${handLabel}${aimDirWord}헤어핀`; fxColor = '#34d399';
      targetZ = p.attackDir * (3.45 - timingQ * 2.50); // PERFECT 0.95m -> BAD 3.45m
      flightT = 1.08 - timingQ * 0.34;
      desiredNetY = NET_H + 0.16 + 0.75 * (1 - timingQ) ** 1.6; // PERFECT +16cm, GOOD +36cm, BAD +91cm pop-up!
      shuttle.isSmash = false;
    } else {
      shotType = 'drop'; swingMotion = isBackhand ? 'bhOverhead' : 'fhOverhead';
      label = `${handLabel}${aimDirWord}컷 드롭`; fxColor = '#2dd4bf';
      targetZ = p.attackDir * (3.80 - timingQ * 2.52); // PERFECT 1.28m -> BAD 3.80m
      flightT = 1.12 - timingQ * 0.32;
      desiredNetY = NET_H + 0.16 + 0.75 * (1 - timingQ) ** 1.6; // PERFECT +16cm, GOOD +36cm, BAD +91cm pop-up!
      shuttle.isSmash = false;
    }
  } else if (buttonType === 'long') {
    if (!p.onGround && shuttle.y >= 1.48 && relSide >= -1.05) {
      shotType = 'jumpSmash'; swingMotion = 'fhJumpSmash';
      label = `${aimDirWord}점프 스매시!`; fxColor = '#f43f5e';
      targetZ = p.attackDir * (3.60 + timingQ * 1.40);
      flightT = 0.66 - timingQ * 0.28;
      shuttle.isSmash = timingQ >= 0.52;
    } else if (isHigh && distToNet < 5.35 && !isBackhand) {
      shotType = 'smash'; swingMotion = 'fhOverhead';
      label = `${handLabel}${aimDirWord}스매시!`; fxColor = '#fb7185';
      targetZ = p.attackDir * (3.60 + timingQ * 1.40);
      flightT = 0.72 - timingQ * 0.29;
      shuttle.isSmash = timingQ >= 0.52;
    } else if (!isLow && !isHigh && horizSpeed > 4.4) {
      shotType = 'drive'; swingMotion = isBackhand ? 'bhDrive' : 'fhDrive';
      label = `${handLabel}${aimDirWord}드라이브`; fxColor = '#fb923c';
      targetZ = p.attackDir * (3.20 + timingQ * 2.95);
      flightT = 0.90 - timingQ * 0.44;
      desiredNetY = NET_H + (0.75 - timingQ * 0.59);
      shuttle.isSmash = false;
    } else if (isLow) {
      shotType = 'under'; swingMotion = isBackhand ? 'bhUnder' : 'fhUnder';
      label = `${handLabel}${aimDirWord}언더 리프트`; fxColor = '#60a5fa';
      targetZ = p.attackDir * (3.45 + timingQ * 3.00);
      flightT = 1.52 - timingQ * 0.16;
      vy = 7.6 + timingQ * 3.2;
      shuttle.isSmash = false;
    } else {
      shotType = 'clear'; swingMotion = isBackhand ? 'bhOverhead' : 'fhOverhead';
      label = `${handLabel}${aimDirWord}하이 클리어`; fxColor = '#38bdf8';
      targetZ = p.attackDir * (3.45 + timingQ * 3.00);
      flightT = 1.48 - timingQ * 0.20;
      vy = 7.4 + timingQ * 3.2;
      shuttle.isSmash = false;
    }
  } else if (buttonType === 'smash') {
    const atFrontNet = distToNet < 2.70 && Math.abs(shuttle.z) < 2.55;
    const canNetKill = atFrontNet && Math.abs(shuttle.z) < 2.05 && shuttle.y >= 1.72;
    const canNetPush = atFrontNet && shuttle.y >= NET_H && shuttle.y < 1.72; // anything higher is a chance: kill or smash it
    const underTape = atFrontNet && p.onGround && shuttle.y < NET_H; // from below the tape a shuttle can only go up: no attack from there
    const canSmash = shuttle.y >= OVERHEAD_FROM || !p.onGround; // lower than this there is no downward line over the net: drive it
    if (canNetKill) {
      shotType = 'smash'; swingMotion = isBackhand ? 'bhDrive' : 'fhSmash';
      label = `⚡ ${handLabel}${aimDirWord}네트 킬!`; fxColor = '#facc15';
      targetZ = p.attackDir * (3.60 + timingQ * 1.40);
      flightT = 0.40 - timingQ * 0.10;
      shuttle.isSmash = true;
    } else if (canNetPush && p.onGround) {
      shotType = 'drive'; swingMotion = isBackhand ? 'bhDrive' : 'fhDrive';
      label = `⚡ ${handLabel}${aimDirWord}네트 푸시!`; fxColor = '#fb923c';
      targetZ = p.attackDir * (3.50 + timingQ * 2.55); // PERFECT 6.05m corner -> BAD 3.50m center
      flightT = 0.72 - timingQ * 0.28;
      desiredNetY = NET_H + (0.70 - timingQ * 0.55); // PERFECT +17cm -> BAD +85cm
      shuttle.isSmash = false;
    } else if (!p.onGround && shuttle.y >= 1.48 && relSide >= -1.05) {
      shotType = 'jumpSmash'; swingMotion = 'fhJumpSmash';
      label = `${aimDirWord}점프 스매시!`; fxColor = '#f43f5e';
      targetZ = p.attackDir * (3.60 + timingQ * 1.40);
      flightT = 0.66 - timingQ * 0.28; // 0.38s explosive downward rocket on PERFECT!!
      shuttle.isSmash = timingQ >= 0.52;
    } else if (underTape) {
      shotType = 'drive'; swingMotion = isBackhand ? 'bhDrive' : 'fhDrive';
      label = `${handLabel}${aimDirWord}밀어 올리기`; fxColor = '#fdba74';
      targetZ = p.attackDir * (3.40 + timingQ * 1.80);
      flightT = 1.10;
      desiredNetY = NET_H + 0.35 + (NET_H - shuttle.y) * 0.8;
      shuttle.isSmash = false;
    } else if (canSmash) {
      shotType = 'smash'; swingMotion = isBackhand ? 'bhOverhead' : 'fhOverhead';
      label = `${handLabel}${aimDirWord}스매시!`; fxColor = '#fb7185';
      targetZ = p.attackDir * (3.60 + timingQ * 1.40);
      flightT = 0.72 - timingQ * 0.29; // 0.43s sharp piercing smash on PERFECT!!
      shuttle.isSmash = timingQ >= 0.52;
    } else {
      // DRIVE: PERFECT -> deep 6.15m sideline corner & low (+18cm); BAD -> short 3.20m center & floaty (+102cm)!
      shotType = 'drive'; swingMotion = isBackhand ? 'bhDrive' : 'fhDrive';
      label = `${handLabel}${aimDirWord}드라이브`; fxColor = '#fb923c';
      targetZ = p.attackDir * (3.20 + timingQ * 2.95);
      flightT = 0.90 - timingQ * 0.44;
      desiredNetY = NET_H + (0.75 - timingQ * 0.59);
      shuttle.isSmash = false;
    }
  } else {
    // CLEAR / UNDER LIFT: PERFECT -> deep backline corner (6.45m, ±2.40m); BAD -> short center (3.45m, ±0.25m)!
    if (isLow) {
      shotType = 'under'; swingMotion = isBackhand ? 'bhUnder' : 'fhUnder';
      label = `${handLabel}${aimDirWord}언더 리프트`; fxColor = '#60a5fa';
      targetZ = p.attackDir * (3.45 + timingQ * 3.00);
      flightT = 1.52 - timingQ * 0.16;
      vy = 7.6 + timingQ * 3.2;
      shuttle.isSmash = false;
    } else {
      shotType = 'clear'; swingMotion = isBackhand ? 'bhOverhead' : 'fhOverhead';
      label = `${handLabel}${aimDirWord}클리어`; fxColor = '#38bdf8';
      targetZ = p.attackDir * (3.45 + timingQ * 3.00);
      flightT = 1.48 - timingQ * 0.20;
      vy = 7.4 + timingQ * 3.2;
      shuttle.isSmash = false;
    }
  }

  // A lift from the front goes up over the opponent's racket first; poor timing costs depth, not height.
  if ((shotType === 'under' || shotType === 'clear') && distToNet < 3.2) vy = Math.max(vy, 12.8);

  // Pro Driven Clear (attacking flat deep clear to back corner!), Counter-Drive, & Net-Push!
  shuttle.isCounterDrive = false;
  shuttle.isNetPush = false;
  shuttle.isDrivenClear = false;
  if (buttonType === 'drivenClear' && shuttle.y >= 0.82) {
    shotType = 'drive';
    swingMotion = isBackhand ? 'bhOverhead' : 'fhOverhead';
    shuttle.isSmash = false;
    shuttle.isDrivenClear = true;
    targetZ = p.attackDir * (4.10 + timingQ * 2.35);
    flightT = Math.max(0.68, 0.96 - timingQ * 0.24);
    desiredNetY = NET_H + (1.75 - timingQ * 0.45); // over the racket of a player standing at the net
    label = `💨 ${handLabel}${aimDirWord}드리븐 클리어!`;
    fxColor = '#0ea5e9';
  } else if (_inWasSmash && !isBad && (grade === 'perfect' || grade === 'great') && buttonType !== 'drop') {
    shotType = 'drive';
    shuttle.isSmash = false;
    shuttle.isCounterDrive = true;
    targetZ = p.attackDir * (3.20 + timingQ * 2.95);
    flightT = 0.90 - timingQ * 0.44;
    desiredNetY = NET_H + (1.02 - timingQ * 0.85);
    label = `⚡ ${aimDirWord}카운터 드라이브!`;
    fxColor = '#22d3ee';
  } else if (_inWasSoft && Math.abs(p.z) < 2.55 && !isBad && buttonType === 'smash' && shuttle.y >= NET_H + 0.1) { // only a shuttle above the tape can be killed; the clear button always lifts
    shotType = 'smash';
    shuttle.isSmash = true;
    shuttle.isNetPush = true;
    targetZ = p.attackDir * (2.65 + timingQ * 2.45);
    flightT = 0.42 - timingQ * 0.08;
    desiredNetY = null;
    label = `💥 ${aimDirWord}네트 푸시!`;
    fxColor = '#f43f5e';
  }

  // Apply subtle joystick up/down depth tweak clamped cleanly inside singles court
  const finalTargetZ = Math.sign(targetZ) * Math.max(0.86, Math.min(6.30, Math.abs(targetZ) + aimDepthBias));
  const fatigueShotAdj = shuttle.isSmash ? 1 + 0.35 * tiredness(p) : 1.0;
  payForShot(p, shuttle.isSmash, shotType);
  const rkFlightAdj = (shuttle.isSmash ? (1 / rkPwr) : (shotType === 'drive' ? (1 / rkSpd) : 1.0)) * fatigueShotAdj;
  const isLocalHitter = (state.mode === 'p2p' && state.p2pRole === 'guest') ? (p.id === 2) : (p.id === 1);
  if (isLocalHitter) {
    triggerHaptic(shuttle.isSmash ? (!p.onGround ? [20, 26, 36] : 26) : 12);
    if (typeof trackDailyMission === 'function') {
      if (shuttle.isSmash) trackDailyMission('smash', 1);
      if (shuttle.hitGrade === 'perfect') trackDailyMission('perfect', 1);
    }
    if (typeof recordAchievementStat === 'function') {
      if (shuttle.isSmash) recordAchievementStat('smashes', 1);
      if (grade === 'perfect') recordAchievementStat('perfects', 1);
      if (shuttle.isCounterDrive) recordAchievementStat('counters', 1);
      if (shuttle.isNetPush) recordAchievementStat('netPushes', 1);
    }
  }
  let aiPaceAdj = 1.0;
  if (state.mode === 'ai' && p.id === 2) {
    if (state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx]) {
      aiPaceAdj = state.storyRival.paceSlow ?? 1.0;
    } else {
      aiPaceAdj = aiVal('pace');
    }
  }
  const rallyFlightT = ((state.rallyCount === 1 && p.id === 2) ? flightT * 1.16 : flightT) * rkFlightAdj * aiPaceAdj;
  // Clean contact is fast and skims the tape; tired arms, weak rackets and easy opponents hit slower and higher.
  const slow = rkFlightAdj * aiPaceAdj;
  if (shuttle.isSmash) desiredNetY = NET_H + Math.max(0.07, 0.09 + 0.45 * (1 - timingQ) + (slow - 1) * 0.6);
  const solvedVel = solveExactShotVelocity(
    shuttle.x, shuttle.y, shuttle.z,
    targetX, finalTargetZ, rallyFlightT, vy, desiredNetY,
    shuttle.isSmash, shotType, !isBad && !isWeak, shuttle.isSmash ? (p.onGround ? 27 : 30) * (0.42 + 0.58 * timingQ) / slow : undefined,
    // only close to the net is there room to hit almost straight down; from the back a smash carries into the court
    shuttle.isSmash ? (Math.abs(finalTargetZ) - 0.2) * Math.max(0, Math.min(1, (distToNet - 1.2) / 3)) : 0
  );
  shuttle.vx = solvedVel.vx;
  shuttle.vy = solvedVel.vy;
  shuttle.vz = solvedVel.vz;
  // Nobody trades net shots, or rallies, for ever: after a while the hand slips and the shuttle stays in the net.
  const atNet = distToNet < 2.6 && !shuttle.isSmash;
  state.netRun = atNet ? (state.rallyCount <= 1 ? 1 : (state.netRun || 0) + (state.mode === 'p2p' ? 2 : 1)) : 0; // online each phone only counts its own player's hits
  const strain = Math.max(0, state.netRun - 10, state.rallyCount - 60);
  const slip = (mashed ? 0.35 : 0) + strain * (isPerfect ? 0.012 : 0.03);
  if (Math.random() < slip) { shuttle.isSmash = false; shuttle.vy = solveVyForNetHeight(shuttle.y, shuttle.z, shuttle.vz, NET_H - 0.4, false); }
  shuttle.lastHitter = p.id; shuttle.hitLockTimer = 0.06; shuttle.isChanceBall = false; shuttle.chanceNotified = false;
  shuttle.shotStyle = shotType; shuttle.hitGrade = grade;
  if (p.id === 1) {
    state.lastP1ShotType = shotType; state.lastP1WasJump = !p.onGround; state.lastP1WasDrivenClear = Boolean(shuttle.isDrivenClear);
    if (state.mode === 'practice' && Math.hypot(p1.x, p1.z - 3.35) > 0.95) {
      state.needHomeReturn = true;
      showCallout('⚡ 치고 바로 중앙(홈 포지션)으로 복귀 준비!', 'bg-sky-950/95 border-sky-400 text-sky-200');
    }
  }
  state.shuttleTrail = [{ x: shuttle.x, y: shuttle.y, z: shuttle.z }];

  if (p.onGround && /Overhead|Smash/.test(swingMotion) && shuttle.y - p.y <= OVERHEAD_FROM) swingMotion = (isBackhand ? 'bh' : 'fh') + 'Drive';
  const _fxMap = {
    flame:   ['#f97316', '#ef4444'],
    ice:     ['#7dd3fc', '#e0f2fe'],
    emerald: ['#34d399', '#a7f3d0'],
    neon:    ['#22d3ee', '#c084fc'],
    gold:    ['#fde047', '#f59e0b'],
  };
  const _curFxCol = (isLocalHitter && _fxMap[userProfile.fxSkin]) ? _fxMap[userProfile.fxSkin] : null;
  if (_curFxCol && (shuttle.isSmash || isPerfect || shotType === 'drive')) {
    fxColor = isPerfect ? _curFxCol[1] : _curFxCol[0];
  }
  p.hitTargetPos = { x: shuttle.x, y: shuttle.y, z: shuttle.z }; p.lastShotAimX = aimInputX; p.swingMotion = swingMotion; p.swingArc = []; p.swingArcColor = _curFxCol ? _curFxCol[0] : (isPerfect ? '#facc15' : fxColor);
  p.swingDuration = (shotType === 'jumpSmash' || shotType === 'smash' || shotType === 'feint' || swingMotion === 'bhOverhead') ? 0.54 : 0.46;
  p.swingTimer = p.swingDuration * (1 - contactProg(p.swingMotion));

  (p.id === 1 ? p2 : p1).splitStepTimer = 0.22;
  state.rallyCount++; if (state.rallyCount > state.bestRally) state.bestRally = state.rallyCount;
  hcContact(p.id,grade);

  const isPowerShot = shotType === 'jumpSmash' || shotType === 'smash';
  audio.playShuttleHit(shotType, grade);
  if (p.id === getLocalControlledPlayer().id && grade === 'perfect') state.perfectCount++;
  let shotKmh = 0;
  if (shotType === 'jumpSmash' || shotType === 'smash' || shotType === 'drive') {
    const launchSpd = Math.hypot(shuttle.vx, shuttle.vy, shuttle.vz);
    const wasChanceKill = Boolean(shuttle.isChanceBall && (shotType === 'jumpSmash' || shotType === 'smash'));
    const kmh = Math.round(
      (shotType === 'jumpSmash' ? 285 : (shotType === 'smash' ? 245 : 195))
      + timingQ * (shotType === 'jumpSmash' ? 128 : (shotType === 'smash' ? 105 : 75))
      + Math.min(24, launchSpd * 0.9)
      + (wasChanceKill ? 18 : 0)
      + Math.round((rkPwr - 1.0) * 185)
    );
    if (wasChanceKill) {
      state.shakeTimer = 0.24; state.shakePower = 0.22; state.camZoom = 1.25;
      audio.playCrowdCheer(1.35);
      showCallout(`💥 CHANCE KILL!! ${kmh} km/h`, 'bg-amber-400 border-slate-950 text-slate-950');
    }
    if (kmh > state.maxSpeedKmh) state.maxSpeedKmh = kmh;
    const radEl = document.getElementById('speedRadarPill');
    if (radEl) {
      document.getElementById('speedRadarVal').textContent = `${kmh} km/h`;
      shotKmh = kmh;
      const radarSubTxt = label.includes('네트 킬') ? 'NET KILL' : (label.includes('네트 푸시') ? 'NET PUSH' : (shotType === 'jumpSmash' ? 'JUMP SMASH' : (shotType === 'smash' ? 'SMASH SPEED' : 'DRIVE SPEED')));
      document.getElementById('speedRadarSub').textContent = radarSubTxt;
      if (label.includes('네트 킬')) { state.shakeTimer = Math.max(state.shakeTimer, 0.14); state.shakePower = Math.max(state.shakePower, 0.14); state.camZoom = Math.max(state.camZoom, 0.72); }
      radEl.style.opacity = '1'; radEl.style.transform = 'scale(1.04)';
      state.speedRadarTimer = 1.65;
    }
  }
  spawnHitFX(shuttle.x, shuttle.y, shuttle.z, fxColor, grade, isPowerShot);
  if (isLocalHitter && (userProfile.fxSkin === 'neon' || userProfile.fxSkin === 'gold') && (isPowerShot || isPerfect)) {
    spawnHitFX(shuttle.x, shuttle.y, shuttle.z, userProfile.fxSkin === 'gold' ? '#fde047' : '#c084fc', 'perfect', true);
  }
  if (state.mode === 'p2p' && state.conn && state.conn.open) {
    const r2 = (n) => Math.round((n || 0) * 100) / 100;
    if (state.p2pRole === 'host' && p.id === 1) {
      state.p2pSendTimer = 0.040;
      const _htNor = {
        t: 'ht', sq: ++_p2pTxSeq, id: 1, m: swingMotion, d: p.swingDuration,
        st: shotType, gr: grade, sm: shuttle.isSmash ? 1 : 0, dv: p.diveT > 0 ? 1 : 0, fr: shuttle.feintReadable ? 1 : 0, col: fxColor, pw: isPowerShot ? 1 : 0,
        sx: r2(shuttle.x), sy: r2(shuttle.y), sz: r2(shuttle.z),
        vx: r2(shuttle.vx), vy: r2(shuttle.vy), vz: r2(shuttle.vz),
        lbl: label, kmh: shotKmh,
      }; sendHit(state.conn, state.fastConn, _htNor); broadcastSpecs(_htNor);
    } else if ((state.p2pRole === 'guest' && p.id === 2) || (state.p2pRole === 'client_p1' && p.id === 1)) {
      state._guestLocalHitHold = HIT_ACK_MAX;
      sendHit(state.conn, state.fastConn, {
        t: 'ghit', isSrv: 0, m: swingMotion, d: p.swingDuration,
        st: shotType, gr: grade, sm: shuttle.isSmash ? 1 : 0, dc: shuttle.isDrivenClear ? 1 : 0, np: shuttle.isNetPush ? 1 : 0, cd: shuttle.isCounterDrive ? 1 : 0, dv: p.diveT > 0 ? 1 : 0, fr: shuttle.feintReadable ? 1 : 0, col: fxColor, pw: isPowerShot ? 1 : 0,
        sx: r2(shuttle.x), sy: r2(shuttle.y), sz: r2(shuttle.z),
        vx: r2(shuttle.vx), vy: r2(shuttle.vy), vz: r2(shuttle.vz),
        lbl: label, kmh: shotKmh,
      });
    }
  }

  const localP = getLocalControlledPlayer();
  if (p.id === localP.id || state.mode === 'local') {
    spawnTimingPopup(shuttle.x, shuttle.y, shuttle.z, grade);
    if (shuttle.isDrivenClear) showCallout('💨 드리븐 클리어 발동!', 'bg-sky-500/95 border-slate-950 text-slate-950');
    else if (shotType === 'feint') showCallout(shuttle.feintReadable ? '⚠️ 연속 페인트 간파됨! (다른 구질을 섞어보세요)' : '🎭 속임수 페인트 발동!', shuttle.feintReadable ? 'bg-amber-950/95 border-amber-400 text-amber-200' : 'bg-fuchsia-500/95 border-slate-950 text-white');
    else if (shuttle.isCounterDrive) showCallout('⚡ 카운터 드라이브 발동!', 'bg-cyan-400/95 border-slate-950 text-slate-950');
    else if (shuttle.isNetPush) showCallout('💥 네트 푸시 발동!', 'bg-rose-500/95 border-slate-950 text-white');
  }

  if (state.tutorialActive && state.tutorialStep === 1 && p.id === 1) advanceTutorial(2);
  if (isPerfect && isPowerShot) {
    const jumped = shotType === 'jumpSmash';
    state.shakeTimer = 0.22; state.shakePower = jumped ? 0.28 : 0.20; state.camZoom = jumped ? 1.75 : 1.25;
    if (state.mode !== 'p2p') state.hitStopTimer = jumped ? 0.085 : 0.06;
    if (isLocalHitter) state.speedLineTimer = Math.max(state.speedLineTimer, jumped ? 0.34 : 0.24);
    audio.playSmashBoom(jumped ? 1 : 0.7);
    navigator.vibrate?.([18, 22, 30]);
    showCallout(`🔥 PERFECT!! ${label}`, 'bg-amber-950/95 border-amber-400 text-amber-300'); audio.playCrowdCheer(0.85);
  } else if (isFeintShot && (isPerfect || isGreat)) {
    state.shakeTimer = 0.08; state.shakePower = 0.06; state.camZoom = 0.42;
    showCallout(label, 'bg-purple-950/95 border-purple-400 text-purple-200');
  } else if (isPerfect) {
    state.shakeTimer = 0.10; state.shakePower = 0.08; state.camZoom = 0.32;
    showCallout(`✨ PERFECT!! ${label}`, 'bg-amber-950/95 border-amber-400 text-amber-300');
  } else if (isGreat) {
    state.shakeTimer = isPowerShot ? 0.12 : 0.06; state.shakePower = isPowerShot ? 0.11 : 0.05;
    if (isPowerShot) {
      state.camZoom = 0.6;
      if (state.mode !== 'p2p') state.hitStopTimer = 0.034;
      audio.playSmashBoom(0.4);
    }
    showCallout(`⚡ GREAT! ${label}`, 'bg-cyan-950/95 border-cyan-400 text-cyan-200');
  } else if (isWeak) {
    showCallout(`WEAK · ${label}`, 'bg-orange-950/90 border-orange-400/70 text-orange-200');
  } else if (mashed) {
    showCallout('빗맞음! 한 번만 눌러요', 'bg-slate-900/90 border-slate-500 text-slate-300');
  } else if (isBad) {
    state.shakeTimer = 0.06; state.shakePower = 0.05;
    showCallout(`BAD · ${label}`, 'bg-slate-900/90 border-slate-500 text-slate-300');
  } else {
    showCallout(`GOOD · ${label}`, 'bg-emerald-950/90 border-emerald-400 text-emerald-200');
  }
  updateHud();
  return true;
}

// ============================================================
// 7. PREDICTION, AI, PHYSICS & BWF SERVE RULES
// ============================================================
let _predCacheKey = '', _predCacheRes = { x: 0, z: 0 }, _predFrameSkip = 0;
function predictShuttleLanding() {
  const key = `${shuttle.lastHitter}|${state.rallyCount}|${Math.round(shuttle.vx * 4)}|${Math.round(shuttle.vz * 4)}|${shuttle.isSmash ? 1 : 0}`;
  if (key === _predCacheKey && ++_predFrameSkip < 4) return _predCacheRes;
  _predCacheKey = key; _predFrameSkip = 0;
  const s = { ...shuttle };
  for (let i = 0; i < 95 && s.y > 0.12; i++) flyShuttle(s, 0.025, shuttle.isSmash, shuttle.shotStyle);
  _predCacheRes.x = s.x; _predCacheRes.z = s.z;
  return _predCacheRes;
}

function predictShuttleAtHeight(targetY) {
  const s = { ...shuttle };
  for (let i = 0; i < 100; i++) {
    flyShuttle(s, 0.022, shuttle.isSmash, shuttle.shotStyle);
    if (s.vy < 0 && s.y <= targetY && s.z < 0) return { x: s.x, y: s.y, z: s.z, t: i * 0.022 };
    if (s.y <= 0.12) break;
  }
  return { x: s.x, y: s.y, z: s.z, t: 1.5 };
}

// Opponent strength runs smoothly from 0 (first day) over 1 easy, 2 normal to 3 hard. Columns are those four points.
const AI_TABLE = {
  react: [0.72, 0.52, 0.28, 0.15], err: [1.05, 0.74, 0.34, 0.12], jumpProb: [0, 0.05, 0.35, 0.75], cornerAim: [0.08, 0.35, 0.68, 0.92],
  smashProb: [0, 0.14, 0.42, 0.78], hitWindow: [1.25, 1.18, 0.98, 0.82], recovSpd: [0.38, 0.45, 0.66, 0.85], missSmash: [0.6, 0.38, 0.14, 0.04],
  missAny: [0.45, 0, 0, 0], speed: [0.34, 0.46, 0.68, 0.88], reach: [0.66, 0.78, 0.93, 1.04], pace: [1.34, 1.22, 1.06, 0.98], dive: [0, 0.05, 0.22, 0.42], counter: [0, 0, 0.16, 0.55],
};
const AI_STEP = { easy: 1, normal: 2, hard: 3 };
// Within the chosen difficulty the opponent follows the player: won points make it stronger, lost ones weaker, so matches stay close.
// up/down set where that settles: about 60% of points for the player on easy, 50% on normal, 40% on hard (beyond from/to it stops following).
const AI_RANGE = { easy: { from: 0, to: 1.7, start: 0.2, up: 0.08, down: 0.12 }, normal: { from: 1.2, to: 2.6, start: 1.9, up: 0.08, down: 0.08 }, hard: { from: 2.3, to: 3.4, start: 2.8, up: 0.09, down: 0.06 } };
const aiFollows = () => state.mode === 'ai' && state.storyStageIdx === null;
function aiVal(key) {
  const row = AI_TABLE[key], range = AI_RANGE[state.aiDiff];
  const level = aiFollows() ? userProfile.aiLevel?.[state.aiDiff] ?? range.start : AI_STEP[state.aiDiff];
  const i = Math.min(2, Math.floor(level));
  return row[i] + (row[i + 1] - row[i]) * (level - i);
}
function followPlayer(playerWon) {
  if (!aiFollows()) return;
  const { from, to, start, up, down } = AI_RANGE[state.aiDiff];
  const now = userProfile.aiLevel?.[state.aiDiff] ?? start;
  const next = Math.max(from, Math.min(to, now + (playerWon ? up : -down)));
  userProfile.aiLevel = { ...userProfile.aiLevel, [state.aiDiff]: next };
  const harder = { easy: '보통', normal: '어려움' }[state.aiDiff];
  if (harder && now < to && next === to) setTimeout(() => { if (aiFollows()) showCallout(`💪 너무 잘해요! 다음엔 난이도 '${harder}'에 도전해 보세요`, 'bg-amber-950/95 border-amber-400 text-amber-200'); }, 1800); // after the point's own message
}
// How each kind of rival plays: shot mix for a high and a low shuttle, and the shot it is slow to answer.
const RIVAL_PLAY = {
  clear:     { high: { clear: 7, drop: 2, smash: 1 }, low: { clear: 8, drop: 2 }, weak: 'drop' },
  defense:   { high: { clear: 6, drop: 4 }, low: { clear: 8, drop: 2 }, weak: 'drop' },
  iron:      { high: { clear: 4, drop: 3, drivenClear: 2, smash: 1 }, low: { clear: 6, drop: 4 }, weak: 'drop', legs: 1.08 },
  stamina:   { high: { clear: 6, drop: 4 }, low: { clear: 6, drop: 4 }, weak: 'smash', legs: 1.08 },
  net:       { high: { drop: 6, smash: 2, clear: 2 }, low: { drop: 8, clear: 2 }, weak: 'clear' },
  drive:     { high: { drivenClear: 5, smash: 4, drop: 1 }, low: { smash: 7, drop: 1, clear: 2 }, weak: 'clear', counter: 0.4 },
  corner:    { high: { clear: 4, drop: 4, smash: 2 }, low: { drop: 5, clear: 5 }, weak: 'smash' },
  smash:     { high: { smash: 8, clear: 1, drop: 1 }, low: { clear: 7, smash: 2, drop: 1 }, weak: 'drop', early: true },
  jumpsmash: { high: { smash: 7, drop: 2, clear: 1 }, low: { clear: 8, drop: 2 }, weak: 'drop', early: true },
  power:     { high: { smash: 7, drivenClear: 3 }, low: { smash: 5, clear: 5 }, weak: 'drop', early: true },
  feint:     { high: { feint: 5, smash: 2, clear: 3 }, low: { feint: 4, drop: 3, clear: 3 }, weak: 'smash' },
  legend:    { high: { smash: 4, drop: 2, feint: 2, drivenClear: 2 }, low: { drop: 4, clear: 3, smash: 3 } },
};
const WEAK_PACE = { drop: 0.82, clear: 0.5, smash: 0.82 }; // a clear hangs so long that it takes a much slower runner to lose it
const WEAK_TIP = { drop: '네트 앞 짧은 공', clear: '뒤로 높이 민 다음 때리기', smash: '빠른 스매시' };
const rivalStyle = () => state.storyStageIdx !== null ? STORY_STAGES[state.storyStageIdx]?.style : userProfile.aiStyle;
function hitsWeakSpot(style) {
  const kind = shuttle.isSmash ? 'smash' : { hairpin: 'drop', drop: 'drop', feint: 'drop', clear: 'clear', under: 'clear' }[shuttle.shotStyle];
  return Boolean(kind) && RIVAL_PLAY[style]?.weak === kind;
}
function pickRivalShot(play, smashProb) {
  if (play.weak === 'clear' && hitsWeakSpot(rivalStyle())) return Math.random() < 0.75 ? 'clear' : 'drop'; // caught going backwards: no attack from there
  const mix = { ...(shuttle.y > OVERHEAD_FROM || !p2.onGround ? play.high : play.low) };
  if (mix.smash) mix.smash *= (0.3 + smashProb) * (1 - 0.8 * tiredness(p2));
  if (mix.feint && p2.feintStreak) mix.feint = 0; // a second feint in a row fools nobody
  if (mix.drop) mix.drop *= p1.z > 4.2 ? 1.5 : p1.z < 2.6 ? 0.6 : 1;
  if (mix.clear) mix.clear *= p1.z < 2.8 ? 1.5 : p1.z > 4.6 ? 0.6 : 1;
  let roll = Math.random() * Object.values(mix).reduce((a, b) => a + b, 0);
  for (const shot in mix) if ((roll -= mix[shot]) < 0) return shot;
  return 'clear';
}
// Running speed of the opponent: quick when a pattern is read, slow to its weak spot.
function aiPace() {
  const base = state.storySpeedMul || aiVal('speed');
  if (state.rallyCount === 1) return Math.max(base, 0.58);
  return base * (RIVAL_PLAY[rivalStyle()]?.legs || 1) * (p2.aiReadPattern ? 1.2 : 1) * (shuttle.lastHitter === 1 && hitsWeakSpot(rivalStyle()) ? WEAK_PACE[RIVAL_PLAY[rivalStyle()].weak] : 1);
}
function updateAI(dt) {
  let cfg = {
    react: aiVal('react'), err: aiVal('err'), jumpProb: aiVal('jumpProb'), cornerAim: aiVal('cornerAim'),
    smashProb: aiVal('smashProb'), hitWindow: aiVal('hitWindow'), recovSpd: aiVal('recovSpd'),
  };
  if (state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx]) {
    const stg = state.storyRival;
    cfg = {
      ...cfg,
      react: stg.react,
      err: stg.err,
      jumpProb: stg.jumpProb,
      cornerAim: stg.cornerAim,
      smashProb: stg.smashProb,
      hitWindow: stg.hitWindow ?? cfg.hitWindow,
      missSmash: stg.missSmash ?? 0, missAny: stg.missAny || 0,
      allowEmerg: stg.idx >= 3,
      recovSpd: Math.min(0.88, stg.spd * 0.85),
    };
  } else {
    cfg = { ...cfg, missSmash: aiVal('missSmash'), missAny: aiVal('missAny'), allowEmerg: state.aiDiff !== 'easy' };
  }
  const tactic=state.storyStageIdx==null?(userProfile.aiStyle||'auto'):'auto';
  if(tactic!=='auto')cfg=hcAI(cfg,tactic);
  const play = RIVAL_PLAY[rivalStyle()];
  const smashRun = shuttle.isSmash && shuttle.lastHitter === 1 ? p1.smashRun || 0 : 0; // the next smash in a row is expected

  if (state.phase === 'serve' && state.server === 2) {
    p2.aiThinkTimer += dt;
    if (p2.aiThinkTimer > 0.72) {
      p2.aiThinkTimer = 0;
      const aimX = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5);
      attemptHit(p2, Math.random() < 0.48 ? 'clear' : 'drop', aimX);
    }
    p2.moveX = 0; p2.moveZ = 0; return;
  }
  if (state.phase !== 'rally') { p2.moveX = 0; p2.moveZ = 0; return; }

  // Feint deception effect: AI momentarily bites on the smash wind-up and hesitates back!
  if (p2.feintStunTimer > 0) {
    p2.feintStunTimer = Math.max(0, p2.feintStunTimer - dt);
    p2.moveX = 0; p2.moveZ = -0.35;
    return;
  }

  // Real human split-step pause: AI cannot instantaneously teleport-sprint before reacting!
  // On serve receive (rallyCount === 1), skip the reaction freeze so AI always receives legal serves cleanly!
  if (p2.splitStepTimer > 0.04 && state.rallyCount !== 1) {
    p2.moveX = 0; p2.moveZ = 0;
    p2.aiReactTimer = Math.max(p2.aiReactTimer, cfg.react * 0.72);
    return;
  }

  const incomingToAi = shuttle.lastHitter !== 2 && shuttle.vz < 0;
  const isServeReceive = incomingToAi && state.rallyCount === 1;
  if (isServeReceive && p2.aiReactTimer > 0.16) p2.aiReactTimer = 0.16;
  p2.aiReactTimer -= dt;
  if (p2.aiReactTimer <= 0) {
    p2.aiReactTimer = isServeReceive ? Math.min(0.16, cfg.react) : cfg.react * (p2.aiReadPattern || smashRun >= 3 ? 0.6 : 1) * (incomingToAi && hitsWeakSpot(rivalStyle()) ? 1.4 : 1);
    if (incomingToAi) {
      let inter = predictShuttleAtHeight(isServeReceive ? 1.45 : 1.65);
      if (play?.early && !isServeReceive && !shuttle.isSmash) { // attackers take it high, when they can get there
        const high = predictShuttleAtHeight(2.15);
        if (high.y > 2 && high.t * aiPace() * MOVE_SPEED > Math.hypot(high.x - p2.x, high.z - p2.z) - 0.5) inter = high;
      }
      // Anti-Cheese Pattern Reading: track player's consecutive front/back depth (ignore opening serve!)
      if (!isServeReceive && p2.aiLastTrackedRally !== state.rallyCount) {
        p2.aiLastTrackedRally = state.rallyCount;
        const depthZone = inter.z > -2.85 ? 'front' : (inter.z < -4.75 ? 'back' : 'mid');
        if (!Array.isArray(p2.aiOppDepthHist)) p2.aiOppDepthHist = [];
        p2.aiOppDepthHist.push(depthZone);
        if (p2.aiOppDepthHist.length > 3) p2.aiOppDepthHist.shift();
        const nH = p2.aiOppDepthHist.length;
        // Three shots in a row to the same depth: the AI has read the pattern and gets there sooner.
        p2.aiReadPattern = nH === 3 && p2.aiOppDepthHist.every((zone) => zone === depthZone);
        if (nH >= 2 && p2.aiOppDepthHist[nH - 1] === 'front' && p2.aiOppDepthHist[nH - 2] === 'front') {
          p2.aiAdaptZ = 0.70; // Player spamming front drops -> step forward to guard net!
        } else if (nH >= 2 && p2.aiOppDepthHist[nH - 1] === 'back' && p2.aiOppDepthHist[nH - 2] === 'back') {
          p2.aiAdaptZ = -0.75; // Player spamming back clears -> drop deeper to punish!
        } else if (depthZone === 'mid' || (nH >= 2 && p2.aiOppDepthHist[nH - 1] !== p2.aiOppDepthHist[nH - 2])) {
          p2.aiAdaptZ = (p2.aiAdaptZ || 0) * 0.35; // Mixed rally -> gradually return to signature stance
        }
      }
      const sideOffset = inter.x > 0.2 ? -0.20 : 0.20;
      const effErr = isServeReceive ? cfg.err * 0.22 : cfg.err;
      p2.aiTargetX = Math.max(-PLAYER_MAX_X + 0.25, Math.min(PLAYER_MAX_X - 0.25, inter.x + sideOffset + (Math.random() - 0.5) * effErr));
      p2.aiTargetZ = Math.max(-PLAYER_MAX_Z + 0.25, Math.min(-PLAYER_MIN_Z - 0.12, inter.z - 0.26 + (Math.random() - 0.5) * effErr));
      p2.aiJumpIntent = !isServeReceive && !shuttle.isSmash && (shuttle.y > 2.25 && inter.z < -2.0) && Math.random() < cfg.jumpProb;
    } else {
      // Tactical Style-Based Waiting Position (Stance) + Anti-Cheese Adaptation!
      const bossStylePos = (state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx])
        ? STORY_STAGES[state.storyStageIdx].style
        : tactic!=='auto'?tactic : (state.aiDiff === 'hard' ? 'legend' : (state.aiDiff === 'easy' ? 'clear' : 'corner'));
      const stanceMap = {
        net:       { z: -2.80, trackX: 0.20 }, // Front-court hunter (punishes drops, open to deep clears)
        drive:     { z: -3.08, trackX: 0.24 }, // Flat mid-front interceptor
        feint:     { z: -3.22, trackX: 0.26 }, // Agile deception stance
        legend:    { z: -3.35, trackX: 0.25 }, // Adaptive world-champ center
        corner:    { z: -3.45, trackX: 0.12 }, // Balanced center anchor
        clear:     { z: -3.55, trackX: 0.16 }, // Classic mid-rear clear base
        smash:     { z: -3.92, trackX: 0.15 }, // Rear-court smash coil
        jumpsmash: { z: -3.96, trackX: 0.15 }, // Deep jump-smash coil
        power:     { z: -4.00, trackX: 0.15 }, // Heavy back-court power base
        defense:   { z: -4.12, trackX: 0.20 }, // Deep defensive wall (more space in front!)
        iron:      { z: -4.15, trackX: 0.22 }, // Iron defense rear wall
        stamina:   { z: -4.10, trackX: 0.18 }, // Patient deep endurance wall
      };
      const stPos = stanceMap[bossStylePos] || { z: -3.45, trackX: 0.15 };
      const adaptMul = (state.storyStageIdx !== null && state.storyStageIdx < 4) ? 0.45 : 1.0;
      const desiredHomeZ = Math.max(-4.35, Math.min(-2.65, stPos.z + (p2.aiAdaptZ || 0) * adaptMul));
      p2.aiTargetX = Math.max(-0.55, Math.min(0.55, p1.x * stPos.trackX));
      p2.aiTargetZ = desiredHomeZ;
      p2.aiJumpIntent = false;
    }
  }

  const dx = p2.aiTargetX - p2.x, dz = p2.aiTargetZ - p2.z, d = Math.hypot(dx, dz);
  const pace = incomingToAi ? 1.0 : cfg.recovSpd;
  if (d > 0.18) { p2.moveX = (dx / d) * pace; p2.moveZ = (dz / d) * pace; } else { p2.moveX = 0; p2.moveZ = 0; }

  if (canPlayerHitShuttle(p2)) {
    if (p2.aiDiveRally !== state.rallyCount && shuttle.vy < 0 && shuttle.y < 1.6) {
      p2.aiDiveRally = state.rallyCount;
      p2.aiWillDive = Math.random() < aiVal('dive');
    }
    if (p2.aiWillDive) tryDive(p2);
    const reach = evaluateShuttleReach(p2);
    const dist = reach.dist3D;
    if (p2.aiJumpIntent && p2.onGround && dist < 2.2 && shuttle.y > 2.15 && shuttle.vy < 2.2) {
      triggerJump(p2);
    }
    // Strike near sweet-spot (disable superhuman emergency saves on early stages!)
    const emergencySave = (cfg.allowEmerg || state.rallyCount === 1) && reach.hittable && shuttle.y < 1.18 && shuttle.vy < -0.6;
    if (reach.hittable && (p2.aiFirstDist || dist <= cfg.hitWindow || emergencySave)) {
      // Beginner/early-stage AI can genuinely whiff fast player smashes (rolled once per rally shot!)
      const missChance = shuttle.lastHitter === 2 ? 0 : shuttle.isSmash ? cfg.missSmash * 0.65 ** Math.max(0, smashRun - 1) : state.rallyCount > 1 ? cfg.missAny || 0 : 0;
      if (missChance > 0) {
        if (p2.aiLastWhiffRally !== state.rallyCount) {
          p2.aiLastWhiffRally = state.rallyCount;
          p2.aiWhiffThisShot = Math.random() < missChance;
        }
        if (p2.aiWhiffThisShot) {
          if (p2.swingTimer <= 0) {
            p2.swingTimer = 0.36; p2.swingDuration = 0.36; p2.swingMotion = 'bhDrive';
          }
          return;
        }
      } else {
        p2.aiWhiffThisShot = false;
      }
      if (!emergencySave && !(play?.early && shuttle.y > OVERHEAD_FROM && shuttle.y < 2.3) && shouldWaitForContact(p2, reach)) {
        p2.aiFirstDist = p2.aiFirstDist || dist;
        windUpSwing(p2, 'clear', dt);
        return;
      }
      const openSide = p1.x >= 0.15 ? -1 : (p1.x <= -0.15 ? 1 : (Math.random() < 0.5 ? -1 : 1));
      if (shuttle.isSmash && shuttle.lastHitter !== 2) {
        // Defending a hard smash: high defensive lift or soft block, never an aggressive counter-smash!
        const defAimX = openSide * (0.12 + Math.random() * 0.30) * Math.max(0.35, cfg.cornerAim);
        const defChoice = Math.random() < (tactic==='defense'?.91:tactic==='net'?.38:.72) - 0.16 * Math.max(0, smashRun - 1) ? 'clear' : 'drop';
        // A third smash in a row is expected: some block it short, and normal and stronger opponents step in and counter-drive it into the open side.
        const counterProb = Math.max(play?.counter || 0, aiVal('counter'));
        if (smashRun >= 3 && Math.random() < counterProb) attemptHit(p2, 'smash', openSide * 0.9);
        else attemptHit(p2, defChoice, defAimX);
      } else if (state.rallyCount === 1 && shuttle.hitGrade !== 'bad') {
        // Opening serve return: smooth rally-building clear or gentle drop
        const rcvAimX = openSide * (0.20 + Math.random() * 0.30) * Math.max(0.35, cfg.cornerAim);
        const rcvChoice = Math.random() < 0.75 ? 'clear' : 'drop';
        attemptHit(p2, rcvChoice, rcvAimX);
      } else {
        // Early-stage AI frequently returns toward center instead of sniping open corners every time
        const aimX = (cfg.cornerAim < 0.45 && Math.random() < 0.55)
          ? (Math.random() - 0.5) * 0.55
          : openSide * (0.68 + Math.random() * 0.32) * cfg.cornerAim;
        let choice = 'clear';
        const spProb = cfg.smashProb ?? 0.42;
        if (play) choice = pickRivalShot(play, cfg.smashProb);
        else if (state.aiDiff === 'hard' && p1.z < 3.0 && shuttle.y >= 1.58 && Math.random() < 0.34) {
          choice = 'drivenClear';
        } else if ((!p2.onGround || shuttle.y > 2.0) && p2.z > -5.5 && Math.random() < Math.min(0.95, spProb)) {
          choice = 'smash';
        } else if (p1.z > 4.2 && Math.random() < Math.min(0.78, spProb + 0.12)) {
          choice = 'drop';
        } else if (Math.abs(p2.z) < 2.4 && shuttle.y < 1.65) {
          choice = p1.z < 2.8 ? 'clear' : 'drop';
        } else {
          choice = Math.random() < (spProb * 0.65) ? 'smash' : 'clear';
        }
        attemptHit(p2, choice, aimX);
      }
    }
  }
}

function syncPlayerInputVector(p) {
  if (state.mode === 'ai' && p.id === 2) return;
  let ix = p.joyInput.x, iz = p.joyInput.y;
  if (Math.abs(ix) < 0.06 && Math.abs(iz) < 0.06) {
    ix = (p.keyInput.right ? 1 : 0) - (p.keyInput.left ? 1 : 0);
    iz = (p.keyInput.down ? 1 : 0) - (p.keyInput.up ? 1 : 0);
  }
  const len = Math.hypot(ix, iz);
  if (len > 1) { ix /= len; iz /= len; }
  // On Host, p2 input from Guest is ALREADY world-space (-ix, -iy).
  // On Guest (for 0ms local Dual-Authority hits), convert Guest's own screen input to world-space (-1).
  const guestLocalFlip = (state.mode === 'p2p' && state.p2pRole === 'guest' && p.id === 2) ? -1 : 1;
  const manX = ix * guestLocalFlip;
  const manZ = iz * guestLocalFlip;
  p.manualAimX = manX;
  p.manualAimZ = manZ;
  p.moveX = manX; p.moveZ = manZ;

  // Subtle First-Step Assist ONLY in solo AI/Story mode (moves feet only — NEVER overrides manual shot direction!)
  if (state.mode === 'ai' && p.id === 1 && userProfile.smartAssist !== false && state.phase === 'rally' && len < 0.08 && shuttle.inPlay) {
    const incoming = (shuttle.lastHitter !== 1 && shuttle.vz > 0.2);
    if (incoming) {
      const pred = predictShuttleAtHeight(1.35);
      const tx = Math.max(-PLAYER_MAX_X + 0.2, Math.min(PLAYER_MAX_X - 0.2, pred.x));
      const tz = Math.max(PLAYER_MIN_Z + 0.15, Math.min(PLAYER_MAX_Z - 0.15, pred.z + 0.25));
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d > 0.95) {
        p.moveX = (dx / d) * 0.26;
        p.moveZ = (dz / d) * 0.26;
      }
    }
  }

  if (Math.hypot(manX, manZ) > 0.12) {
    p.lastAimX = Math.abs(manX) > 0.12 ? manX : 0;
    p.lastAimZ = manZ;
    p.lastAimTimer = 0.32;
  }
}

// ---- Diving save: a pressed shot throws the player at a shuttle that running cannot reach ----
const DIVE_COST = 20;
function shuttleDropsTo(height, maxT) {
  const s = { ...shuttle }, h = 1 / 60;
  for (let t = h; t <= maxT; t += h) {
    flyShuttle(s, h, shuttle.isSmash, shuttle.shotStyle);
    if (s.vy < 0 && s.y <= height) return { x: s.x, z: s.z, t };
  }
  return null;
}
function startDive(p, dx, dz, dist) {
  p.diveT = DIVE_SEC; p.windUp = 0;
  p.diveX = dx / dist; p.diveZ = dz / dist;
  p.diveSpeed = Math.min(8, Math.max(2.2, (dist - 0.9) / 0.24));
  audio.playShoeSqueak(0.9);
  spawnDustPuff(p.x, p.z, 4);
}
function showRemoteDive(p, hit) {
  const dx = (Number(hit.sx) || 0) - p.x, dz = (Number(hit.sz) || 0) - p.z, d = Math.hypot(dx, dz) || 1;
  p.diveT = DIVE_SEC - 0.12; p.diveX = dx / d; p.diveZ = dz / d; p.diveSpeed = 0;
}
function tryDive(p) {
  if (p.diveT > 0 || !p.onGround || p.stamina < DIVE_COST || state.phase !== 'rally' || shuttle.lastHitter === p.id) return false;
  const spot = shuttleDropsTo(0.55, 0.34);
  if (!spot || Math.sign(spot.z) !== -p.attackDir) return false;
  if (Math.abs(spot.x) > COURT_HALF_X + 0.25 || Math.abs(spot.z) > COURT_HALF_Z + 0.25) return false; // let it go out
  const dx = spot.x - p.x, dz = spot.z - p.z, dist = Math.hypot(dx, dz);
  if (dist < 1.45 + 3.2 * spot.t || dist > 3.3) return false;
  startDive(p, dx, dz, dist);
  p.stamina -= DIVE_COST;
  if (p.id === getLocalControlledPlayer().id || state.mode === 'local') {
    showCallout('🤸 다이빙!', 'bg-amber-400 border-slate-950 text-slate-950');
    triggerHaptic([14, 20, 22]);
  }
  return true;
}

// Runs a pressed shot from wind-up to contact (or to a whiff if the shuttle never arrives).
function updateSwingBuffer(p, dt) {
  if (!p.swingBufferAct) {
    p.swingHeld = 0;
    if (!p.aiFirstDist) p.windUp = 0;
    return;
  }
  p.swingHeld = (p.swingHeld || 0) + dt;
  p.swingBufferTimer = Math.max(0, p.swingBufferTimer - dt);
  if (canPlayerHitShuttle(p) && tryDive(p)) p.swingBufferTimer = 0.4;
  if (state.phase !== 'rally') { if (p.swingBufferTimer <= 0) p.swingBufferAct = null; return; }
  if (canPlayerHitShuttle(p)) {
    const reach = evaluateShuttleReach(p);
    if (reach.hittable) {
      windUpSwing(p, p.swingBufferAct, dt);
      if (shouldWaitForContact(p, reach)) { p.swingBufferTimer = Math.max(p.swingBufferTimer, 0.05); return; }
      const act = p.swingBufferAct;
      p.swingBufferTimer = 0; p.swingBufferAct = null;
      attemptHit(p, act, null);
      return;
    }
    if (reach.dist3D < 3.2) windUpSwing(p, p.swingBufferAct, dt);
    if (state.mode !== 'p2p' && state.mode !== 'local' && userProfile.smartAssist !== false && reach.dist3D <= 2.15) {
      // Subtle athletic lunge-step in solo mode (pure manual positioning in Friend 1:1 & Local 2P!)
      const dx = shuttle.x - p.x, dz = shuttle.z - p.z, dd = Math.hypot(dx, dz);
      if (dd > 0.20) {
        p.vx += (dx / dd) * 16.8 * dt;
        p.vz += (dz / dd) * 16.8 * dt;
      }
    }
  }
  if (p.swingBufferTimer <= 0) {
    // An early press is kept (at a lower grade) for as long as the shuttle is still on its way to this player.
    const coming = shuttle.lastHitter !== p.id && shuttle.vz * p.attackDir < 0 && (shuttle.z - p.z) * p.attackDir > -0.6 && shuttle.y > 0.25;
    if (coming && p.swingHeld < 1.1) return;
    p.swingBufferAct = null;
    p.swingDuration = 0.34; p.swingTimer = p.swingDuration * (1 - (p.windUp || 0));
    p.windUp = 0;
    audio.playWhiff();
  }
}

// Weighty but quick footwork: push off, glide to a stop, and plant before changing direction.
const MOVE_SPEED = 4.8; // m/s at full stick
// Running back is slower than running in: a player who stays at the net pays for it on the next clear.
const legSpeed = (p) => MOVE_SPEED * (1 - 0.18 * tiredness(p)) * (0.5 + 0.5 * hcFactor(p.racketSpec, 'speedMul')) * (1 - 0.22 * Math.max(0, -p.moveZ * p.attackDir));
function steerPlayer(p, moveSpeed, dt) {
  if (p.diveT > 0) {
    p.diveT = Math.max(0, p.diveT - dt);
    const since = DIVE_SEC - p.diveT;
    if (since < DIVE_UP) {
      const push = since < 0.22 ? p.diveSpeed : 0; // carried through the air, then the floor slows the slide
      p.vx = damp(p.vx, p.diveX * push, push ? 40 : 7, dt);
      p.vz = damp(p.vz, p.diveZ * push, push ? 40 : 7, dt);
      return;
    }
  }
  const want = Math.hypot(p.moveX, p.moveZ);
  const turning = p.vx * p.moveX + p.vz * p.moveZ < -0.2;
  const pushing = p.lungeStep && !p.lungeStep.released && p.lungeStep.t > LUNGE_IN ? 0.6 : 1; // weight is on the front foot
  const grip = !p.onGround ? 1 : want < 0.08 ? 0.50 : turning ? 0.62 : 0.56; // light on the feet: first step and turns in about 0.1 s
  p.vx = damp(p.vx, p.moveX * moveSpeed, hcAccel(p) * grip * pushing, dt);
  p.vz = damp(p.vz, p.moveZ * moveSpeed, hcAccel(p) * grip * pushing, dt);
}

function serviceSpot(id) {
  const even = (state.server === 1 ? state.p1Score : state.p2Score) % 2 === 0;
  const x = even ? 1.05 : -1.05;
  return id === 1 ? { x, z: 2.85 } : { x: -x, z: -2.85 };
}
const WALK_BACK_SEC = 1.35;
const isWalkingBack = () => state.phase === 'pointPause' && !state.pendingLine && state.mode !== 'practice' && state.pointPauseTimer < WALK_BACK_SEC;

function updatePlayerPhysics(p, dt, speedScale = 1.0) {
  syncPlayerInputVector(p);
  if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
  if (p.splitStepTimer > 0) p.splitStepTimer = Math.max(0, p.splitStepTimer - dt);
  if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  updateSwingBuffer(p, dt);
  if (p.lastAimTimer > 0) p.lastAimTimer = Math.max(0, p.lastAimTimer - dt);

  // BWF Serve Lock: both server & receiver stay strictly planted during serve (joystick only aims direction!)
  if (state.phase === 'serve') {
    p.vx = 0; p.vy = 0; p.vz = 0; p.y = 0; p.onGround = true;
    p.stamina = Math.min(100, p.stamina + 18 * dt);
    return;
  }

  // Smooth athletic inertia (responsive yet weighty — zero twitchy '샤샤샥' snapping!)
  if (isWalkingBack()) {
    const spot = serviceSpot(p.id), dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
    const pace = Math.min(d * 7, 7.5, Math.max(2.6, d / Math.max(0.15, state.pointPauseTimer - 0.25)));
    p.moveX = d > 0.02 ? (dx / d) * pace / MOVE_SPEED : 0;
    p.moveZ = d > 0.02 ? (dz / d) * pace / MOVE_SPEED : 0;
    p.emote = null;
  }
  steerPlayer(p, isWalkingBack() ? MOVE_SPEED : legSpeed(p) * speedScale, dt);

  if (!p.onGround) {
    p.vy -= 19.5 * dt; p.y += p.vy * dt;
    if (p.y <= 0) { p.y = 0; p.vy = 0; p.onGround = true; p.landSquash = 1.0; audio.playFootstep(); if (p.jumpBuffer > 0) triggerJump(p); }
  }
  // Gentle, natural athletic stride propulsion (no jerky speed pulsing!)
  const spdNow = Math.hypot(p.vx, p.vz);
  const stepPulse = (p.onGround && spdNow > 0.40)
    ? (0.93 + 0.14 * Math.abs(Math.sin(p.stridePhase)))
    : 1.0;
  const stepDx = p.vx * dt * stepPulse;
  const stepDz = p.vz * dt * stepPulse;
  p.x += stepDx; p.z += stepDz;

  // True human athletic running cadence (~2.15 rad/m -> long, deliberate badminton steps instead of rapid scurrying!)
  if (p.onGround && spdNow > 0.28) {
    const prevSin = Math.sin(p.stridePhase);
    p.stridePhase += Math.hypot(stepDx, stepDz) * 2.15;
    const currSin = Math.sin(p.stridePhase);
    if ((prevSin < 0 && currSin >= 0) || (prevSin > 0 && currSin <= 0)) {
      const footSide = (prevSin < 0 && currSin >= 0) ? 0.14 : -0.14;
      spawnDustPuff(p.x + footSide, p.z, 2);
      if (p.id === getLocalControlledPlayer().id && state.phase === 'rally') audio.playFootstep();
    }
  }

  p.x = Math.max(-PLAYER_MAX_X, Math.min(PLAYER_MAX_X, p.x));
  if (p.id === 1) p.z = Math.max(PLAYER_MIN_Z, Math.min(PLAYER_MAX_Z, p.z));
  else p.z = Math.max(-PLAYER_MAX_Z, Math.min(-PLAYER_MIN_Z, p.z));
  const isSprinting = Math.hypot(p.vx, p.vz) > 3.5 && state.phase === 'rally';
  const stamDelta = state.phase === 'rally' ? (isSprinting ? -4.5 : 15.0) : 26.0;
  p.stamina = Math.max(0, Math.min(100, p.stamina + stamDelta * dt));
}

function beginResultCycle() {
  state.resultCycle = (state.resultCycle || 0) + 1;
  state.resultHandled = false;
  state.pendingLine = null;
  state.hcStats=[hcBlank(),hcBlank()];
  document.getElementById('reviewOverlay')?.classList.add('hidden');
}
function resolveLine(reviewed) {
  const d = state.pendingLine;
  if (!d) return;
  state.pendingLine = null;
  const winner = reviewed ? d.trueWinner : d.calledWinner;
  const inside = reviewed ? d.trueIn : d.calledIn;
  state.phase = 'rally';
  awardPoint(winner, inside ? winner + 'P 득점! (IN)' : 'OUT! 아웃');
  if (state.phase === 'pointPause') state.pointPauseTimer = 2.0;
}
function awardPoint(winnerId, reasonText, allowChallenge = false) {
  if (state.phase !== 'rally') return;
  if (state.mode === 'practice') {
    handlePracticePoint(winnerId, reasonText);
    return;
  }
  followPlayer(winnerId === 1);
  state.phase = 'pointPause';
  const localId = (state.mode === 'p2p' && state.p2pRole === 'guest') ? 2 : 1;
  const myCh = localId === 1 ? state.p1Challenges : state.p2Challenges;
  const canChallenge = allowChallenge && myCh > 0 && state.mode === 'ai';
  if (canChallenge) {
    state.pendingLine = state.lastPointData;
    state.pointPauseTimer = 3.2;
    document.getElementById('challengeCountBadge').textContent = '남은 ' + myCh + '회';
    document.getElementById('btnChallenge').classList.remove('hidden');
    showCallout('잠정 판정 · ' + reasonText, 'bg-sky-950 text-white');
    return;
  }
  state.pointPauseTimer = 2.55;
  const smashWinner = !!shuttle.isSmash && shuttle.lastHitter === winnerId;
  hcPoint(winnerId);

  const serviceOver = state.server !== winnerId;
  state.server = winnerId;
  const btnCh = document.getElementById('btnChallenge');
  btnCh.classList.add('hidden');





  if (winnerId === 1) state.p1Score++; else state.p2Score++;
  const isHighlightWinner = Boolean(smashWinner || shuttle.isNetPush || shuttle.isCounterDrive || shuttle.isDrivenClear);
  if (isHighlightWinner) {
    if (smashWinner || shuttle.isNetPush) spawnCourtScorch(shuttle.x, shuttle.z, shuttle.hitGrade === 'perfect');
    // Cinematic Kill-Cam Slow-Mo + Dramatic Zoom on Smash / Net-Push / Counter Winners!
    state.slowMoTimer = Math.max(state.slowMoTimer || 0, 0.62);
    state.camZoom = Math.max(state.camZoom || 0, 1.48);
    state.speedLineTimer = Math.max(state.speedLineTimer || 0, 0.42);
    triggerHaptic([22, 26, 40]);
  }
  if (typeof recordAchievementStat === 'function' && state.rallyCount >= 12) {
    recordAchievementStat('maxRally', state.rallyCount, true);
  }
  if (winnerId === getLocalControlledPlayer().id && smashWinner) state.smashWinners++;
  p1.emote = winnerId === 1 ? 'win' : 'lose'; p1.emotePhase = 0;
  p2.emote = winnerId === 2 ? 'win' : 'lose'; p2.emotePhase = 0;
  const emBtn = document.getElementById('btnEmoteToggle');
  if (emBtn) emBtn.classList.add('border-amber-400', 'ring-2', 'ring-amber-400/50');
  // Playful occasional AI emote reaction on big rallies or smashes!
  if (state.mode === 'ai' && (state.rallyCount >= 5 || smashWinner || Math.random() < 0.35)) {
    const winPool = ['🔥', '😤', '😎', '💪', '👑'];
    const losePool = smashWinner ? ['😱', '😭', '👏'] : ['👏', '👍', '🫡', '🙏'];
    const pool = winnerId === 2 ? winPool : losePool;
    const aiPick = pool[Math.floor(Math.random() * pool.length)];
    setTimeout(() => { if (state.phase === 'pointPause') spawnEmoteBubble(2, aiPick); }, 320);
  }
  audio.playCrowdCheer(state.rallyCount >= 6 ? 1.25 : 0.90);
  triggerSpectatorCheer();
  audio.playScore(winnerId === 1);
  const _winnerStoryFx = (winnerId === 1)
    ? (userProfile.fxSkin || 'default')
    : (state.mode === 'p2p' ? (state.p2pPeerFxSkin || 'default') : 'default');
  const _mythicFx = (_winnerStoryFx === 'neon' || _winnerStoryFx === 'gold') ? _winnerStoryFx : '';
  if (_mythicFx) {
    spawnStoryScorePillar(shuttle.x, shuttle.z, _mythicFx);
  }
  if (isP2PAuthoritativeHost()) {
    const _ptPkt = { t: 'pt', w: winnerId, r: reasonText, sm: smashWinner ? 1 : 0, x: shuttle.x, z: shuttle.z, fx: _mythicFx }; sendToP2PPlayers(_ptPkt, false);
  }
  const tiedAll = state.p1Score === state.p2Score ? ` · ${state.p1Score} ALL` : '';
  const srvOverTag = serviceOver ? ' · SERVICE OVER' : '';
  const isMatchEnded = (Math.max(state.p1Score, state.p2Score) >= state.winPoints && Math.abs(state.p1Score - state.p2Score) >= 2) || Math.max(state.p1Score, state.p2Score) >= (state.winPoints + (state.winPoints === 21 ? 9 : 4));
  const isDeuceNow = !isMatchEnded && state.p1Score >= state.winPoints - 1 && state.p1Score === state.p2Score;
  const isMatchPtNow = !isMatchEnded && !isDeuceNow && (state.p1Score >= state.winPoints - 1 || state.p2Score >= state.winPoints - 1);
  if (isMatchEnded) {
    state.slowMoTimer = Math.max(state.slowMoTimer || 0, 0.78);
    state.camZoom = Math.max(state.camZoom || 0, 1.65);
    if (winnerId === localId && Math.min(state.p1Score, state.p2Score) >= state.winPoints - 1 && typeof recordAchievementStat === 'function') {
      recordAchievementStat('deuceWins', 1);
    }
    speakRefereeCall((winnerId === 1 ? state.p1Sets : state.p2Sets) >= 1 ? 'Game, set, and match!' : 'Game!');
  } else if (isMatchPtNow) {
    playTensionHeartbeat();
    speakRefereeCall((state.p1Score > state.p2Score ? state.p1Sets : state.p2Sets) >= 1 ? 'Match point!' : 'Game point!');
    const sbEl = document.getElementById('mainScoreboard');
    if (sbEl) { sbEl.style.boxShadow = '0 6px 0 #020617, 0 0 24px rgba(244, 63, 94, 0.72)'; }
  } else if (isDeuceNow) {
    playTensionHeartbeat();
    speakRefereeCall('Deuce!');
  } else if (serviceOver && state.rallyCount >= 5) {
    speakRefereeCall('Service over!');
  } else {
    const sbEl = document.getElementById('mainScoreboard');
    if (sbEl) sbEl.style.boxShadow = '';
  }
  const winPrefix = shuttle.isNetPush ? '💥 네트 푸시 위너! ' : (shuttle.isCounterDrive ? '⚡ 카운터 위너! ' : (shuttle.isDrivenClear ? '💨 드리븐 클리어 위너! ' : (smashWinner ? '🔥 스매시 위너! ' : '')));
  const bannerTitle = (winPrefix && !isMatchEnded) ? `${winPrefix}${reasonText}` : `${reasonText}${tiedAll}${srvOverTag}`;
  showCallout(bannerTitle, smashWinner ? 'bg-amber-400 border-slate-950 text-slate-950' : (winnerId === 1 ? 'bg-sky-950/95 border-sky-400 text-sky-200' : 'bg-rose-950/95 border-rose-400 text-rose-200'));
  const target = state.winPoints;
  // BWF Law 7.5: 2-point lead to win, capped at 30 points for 21pt games (+4 cap for 7/11pt games)!
  const cap = target === 21 ? 30 : (target + 4);
  const p1WonSet = (state.p1Score >= target && state.p1Score - state.p2Score >= 2) || state.p1Score >= cap;
  const p2WonSet = (state.p2Score >= target && state.p2Score - state.p1Score >= 2) || state.p2Score >= cap;
  if (p1WonSet || p2WonSet) {
    if (state.mode !== 'p2p') { state.slowMoTimer = 0.45; state.camZoom = 1.25; }
    if (p1WonSet) state.p1Sets++; else state.p2Sets++;
    if (state.p1Sets >= 2 || state.p2Sets >= 2) {
      const matchWinner = state.p1Sets >= 2 ? 1 : 2;
      state.phase = 'matchOver'; audio.playWin(); audio.playCrowdCheer(1.3); spawnConfetti(60);
      if (isP2PAuthoritativeHost()) {
        const _ovPkt = { t: 'over', stats:state.hcStats, w: matchWinner, s1: state.p1Sets, s2: state.p2Sets, br: state.bestRally }; sendToP2PPlayers(_ovPkt, false);
      }
      const cycle = state.resultCycle;
      setTimeout(() => {
        if (state.resultCycle === cycle && state.phase === 'matchOver') showResultModal(matchWinner);
      }, 750);
    } else { state.p1Score = 0; state.p2Score = 0; state.p1Challenges = 2; state.p2Challenges = 2; }
  }
  updateHud();
}

// BWF Official Singles Service Court Validator:
// - Must cross into receiver's half
// - Short Service Line: |z| >= 1.98m (short of 1.98m = SHORT FAULT!)
// - Singles Long Service Line: |z| <= 6.70m (back boundary line in singles; past 6.70m = LONG OUT!)
// - Diagonal Box: x between center line (0) and singles sideline (2.59m) on diagonal side!
const SHORT_SERVICE_Z = 1.98;
const LINE_TOL = 0.04; // BWF Official Rule: touching any part of the 4cm white line is IN!
function checkSinglesServeBox(x, z, serverId) {
  const srvScore = serverId === 1 ? state.p1Score : state.p2Score;
  const isEven = (srvScore % 2 === 0);
  const diagSign = (serverId === 1 ? -1 : 1) * (isEven ? 1 : -1);
  const inReceiverHalf = serverId === 1 ? (z < 0) : (z > 0);
  const absZ = Math.abs(z);
  const absX = Math.abs(x);
  if (!inReceiverHalf) return { isIn: false, reason: 'NET FAULT! (네트 미통과)', minEdgeDist: 9.9 };
  const minZ = SHORT_SERVICE_Z - LINE_TOL;
  const maxZ = COURT_HALF_Z + LINE_TOL;
  const maxX = COURT_HALF_X + LINE_TOL;
  const dxOut = (x * diagSign < -LINE_TOL) ? Math.abs(x) - LINE_TOL : Math.max(0, absX - maxX);
  const dzOut = absZ < minZ ? (minZ - absZ) : Math.max(0, absZ - maxZ);
  if (dxOut > 0 || dzOut > 0) {
    const trueEdge = Math.hypot(dxOut, dzOut);
    let reason = 'SERVE FAULT! (대각 서브 박스 아웃)';
    if (absZ < minZ && dxOut <= 0) reason = 'SHORT FAULT! (숏 서브 라인 미달)';
    else if (absZ > maxZ && dxOut <= 0) reason = 'SERVE OUT! (롱 서브 라인 아웃)';
    return { isIn: false, reason, minEdgeDist: trueEdge };
  }
  const minEdge = Math.min(absZ - minZ, maxZ - absZ, Math.abs(x) + LINE_TOL, maxX - absX);
  return { isIn: true, reason: '', minEdgeDist: minEdge };
}

// Corrections move the simulation at once and let the picture catch up, so nothing jumps on screen.
const shuttleLag = { x: 0, y: 0, z: 0 };
// Online: how long a guest's own hit or serve stands while the host's confirmation is under way (normally one round trip).
const HIT_ACK_MAX = 1.0;
const oneWay = () => Math.min(0.15, (state.p2pPingMs || 28) * 0.0005);
// Flies the shuttle on by the time the packet spent travelling, stopping short of the net so clearance is judged normally.
function advanceShuttle(seconds) {
  const side = Math.sign(shuttle.z);
  for (let left = seconds; left > 0.001;) {
    const h = Math.min(1 / 120, left), next = flyShuttle({ ...shuttle }, h, shuttle.isSmash, shuttle.shotStyle);
    if (side !== 0 && Math.sign(next.z) !== side) return;
    next.y = Math.max(0.12, next.y);
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) shuttle[k] = next[k];
    left -= h;
  }
}
function correctShuttle(change) {
  const { x, y, z } = shuttle;
  change();
  shuttleLag.x += x - shuttle.x; shuttleLag.y += y - shuttle.y; shuttleLag.z += z - shuttle.z;
}
function correctPlayer(p, x, z) {
  p.lagX = (p.lagX || 0) + p.x - x; p.lagZ = (p.lagZ || 0) + p.z - z;
  p.x = x; p.z = z;
}
function clearVisualLag() {
  shuttleLag.x = shuttleLag.y = shuttleLag.z = 0;
  p1.lagX = p1.lagZ = p2.lagX = p2.lagZ = 0;
}
function clearActions() {
  for(const pl of [p1,p2]){pl.diveT=0;pl.windUp=0;pl.swingBufferAct=null;pl.swingBufferTimer=0;pl.jumpBuffer=0;pl.presses=0;pl.pressedFor=-1;}
}
function resetServePosition() {
  p1._netTargetAt = 0; p2._netTargetAt = 0; p1.feintStreak = 0; p2.feintStreak = 0; p1.smashRun = 0; p2.smashRun = 0; p2.aiLastTrackedRally = -1; p1.emote = null; p2.emote = null; for (const p of [p1, p2]) { const spot = serviceSpot(p.id); correctPlayer(p, spot.x, spot.z); } p1.y = 0; p1.vx = 0; p1.vy = 0; p1.vz = 0; p1.onGround = true; p1.swingTimer = 0;
  p2.y = 0; p2.vx = 0; p2.vy = 0; p2.vz = 0; p2.onGround = true; p2.swingTimer = 0;
  const srv = state.server === 1 ? p1 : p2;
  correctShuttle(() => { shuttle.x = srv.x + (-srv.attackDir) * 0.22; shuttle.y = 1.10; shuttle.z = srv.z + srv.attackDir * 0.42; });
  shuttle.vx = 0; shuttle.vy = 0; shuttle.vz = 0;
  shuttle.inPlay = false; shuttle.lastHitter = 0; shuttle.hitLockTimer = 0; shuttle.isSmash = false; shuttle.isCounterDrive = false; shuttle.isNetPush = false; shuttle.isDrivenClear = false; shuttle.feintReadable = false;
  state.shuttleTrail = []; state.rallyCount = 0; state.phase = 'serve'; state.serveClock = 8.0; state.serveWarnSec = 4; document.getElementById('btnChallenge').classList.add('hidden'); document.getElementById('reviewOverlay').classList.add('hidden'); const _eb = document.getElementById('emoteBar'); if (_eb) _eb.classList.add('hidden');
  clearActions();
  updateHud();
}

// Deceptive Landing Ring Visualizer:
// - Practice / Easy / Early Story (Stage 1~4): always shows exact landing ring immediately.
// - Normal / Hard / Story Stage 5+ / Friend 1:1 / Ranked:
//   When opponent hits a FEINT (1st non-spammed) or DROP toward you, masks the exact landing spot
//   with a wide, soft translucent zone until the shuttle crosses the net — preserving real badminton
//   mind-games while still keeping 3D mobile depth perception 100% fair once it enters your court!
function updateLandingRingVisual(pred, predIn) {
  const localIdNow = getLocalControlledPlayer().id;
  const comingToLocal = shuttle.lastHitter !== localIdNow && ((localIdNow === 1 && shuttle.vz > 0) || (localIdNow === 2 && shuttle.vz < 0));
  const crossedToMe = localIdNow === 1 ? (shuttle.z > 0.08) : (shuttle.z < -0.08);
  const isEasyAssist = (state.mode === 'practice')
    || (state.mode === 'ai' && state.storyStageIdx === null && state.aiDiff === 'easy')
    || (state.mode === 'ai' && state.storyStageIdx !== null && state.storyStageIdx < 4);
  const isSpectating = state.mode === 'p2p' && (state.p2pRole === 'spectator' || state.p2pRole === 'spec_host');

  const isDeceptiveFeint = !isEasyAssist && !isSpectating && comingToLocal && !crossedToMe
    && shuttle.shotStyle === 'feint' && !shuttle.feintReadable;
  const isDeceptiveDrop = !isEasyAssist && !isSpectating && comingToLocal && !crossedToMe
    && shuttle.shotStyle === 'drop';

  landingRing.visible = true;
  if (isDeceptiveFeint) {
    // Wide faint purple ambiguity zone shifted slightly deeper so defender reads swing & flight first!
    const midBiasZ = localIdNow === 1 ? 2.45 : -2.45;
    landingRing.position.set(pred.x * 0.52, 0.02, pred.z * 0.45 + midBiasZ);
    landingRing.scale.setScalar(2.35);
    landingRing.material.color.setHex(0xc084fc);
    landingRing.userData.maskedOpacity = 0.24;
    landingRing.material.opacity = 0.24;
    return;
  }
  if (isDeceptiveDrop) {
    // Soft semi-masked drop zone until shuttle clears the net tape
    const dropBiasZ = localIdNow === 1 ? 1.15 : -1.15;
    landingRing.position.set(pred.x * 0.78, 0.02, pred.z * 0.72 + dropBiasZ);
    landingRing.scale.setScalar(1.72);
    landingRing.material.color.setHex(0x38bdf8);
    landingRing.userData.maskedOpacity = 0.34;
    landingRing.material.opacity = 0.34;
    return;
  }

  landingRing.userData.maskedOpacity = null;
  landingRing.position.set(pred.x, 0.02, pred.z);
  if (shuttle.isChanceBall && predIn) {
    const pulse = 1.15 + Math.sin(performance.now() * 0.016) * 0.22;
    landingRing.scale.setScalar(pulse);
    landingRing.material.color.setHex(0xf97316);
  } else {
    landingRing.scale.setScalar(1.0);
    landingRing.material.color.setHex(predIn ? 0xfacc15 : 0xf43f5e);
  }
}

// Flies the live shuttle in small steps, so a fast smash neither jumps past the tape nor past the floor within one frame.
// Returns its height where it crossed the net, or null.
function advanceLiveShuttle(dt) {
  const n = Math.max(1, Math.ceil(dt * 240));
  if (shuttle.ageFrom !== shuttle.lastHitter) { shuttle.ageFrom = shuttle.lastHitter; shuttle.age = 0; }
  shuttle.age += dt;
  let yNet = null;
  for (let i = 0; i < n && shuttle.y > 0.04; i++) {
    const py = shuttle.y, pz = shuttle.z;
    flyShuttle(shuttle, dt / n, shuttle.isSmash, shuttle.shotStyle);
    if ((pz > 0 && shuttle.z <= 0) || (pz < 0 && shuttle.z >= 0)) yNet = py + (shuttle.y - py) * Math.abs(pz / (pz - shuttle.z));
  }
  return yNet;
}
function updateShuttlePhysics(dt) {
  if (shuttle.hitLockTimer > 0) shuttle.hitLockTimer = Math.max(0, shuttle.hitLockTimer - dt);
  if (state.phase === 'serve') {
    const srv = state.server === 1 ? p1 : p2;
    shuttle.x = srv.x + (-srv.attackDir) * 0.22;
    shuttle.y = srv.y + 1.10 + Math.sin(performance.now() * 0.006) * 0.025;
    shuttle.z = srv.z + srv.attackDir * 0.42;
    landingRing.visible = false; shuttleFloorShadow.visible = true; shuttleFloorShadow.position.set(shuttle.x, 0.014, shuttle.z); shuttleFloorShadow.scale.setScalar(0.85); shuttleFloorShadow.material.opacity = 0.28; const sSc = state.server === 1 ? state.p1Score : state.p2Score; const dSgn = (state.server === 1 ? -1 : 1) * (sSc % 2 === 0 ? 1 : -1); const zDir = state.server === 1 ? -1 : 1; serveBoxMesh.visible = true;
    serveBoxMesh.position.set(dSgn * (COURT_HALF_X * 0.5), 0.016, zDir * ((1.98 + COURT_HALF_Z) * 0.5));
    const localSrv = state.server === getLocalControlledPlayer().id;
    if (localSrv) {
      const sp = getLocalControlledPlayer();
      syncPlayerInputVector(sp);
      const joyMag = Math.hypot(sp.joyInput.x, sp.joyInput.y);
      const keyMag = (sp.keyInput.left || sp.keyInput.right || sp.keyInput.up || sp.keyInput.down) ? 1 : 0;
      sp.serveJoyActive = joyMag > 0.06 || keyMag > 0;

      const tNormX = Math.max(0, Math.min(1, (sp.moveX * dSgn + 1) * 0.5));
      const fwdPush = Math.max(0, Math.min(1, (sp.moveZ * zDir + 0.15) / 1.15));
      const aimXWorld = dSgn * (0.30 + tNormX * 1.96);
      const aimZWorld = zDir * (2.35 + fwdPush * 3.75);
      sp.serveAimX = aimXWorld;
      sp.serveAimZ = aimZWorld;
      sp.serveIsLong = Math.abs(aimZWorld) > 4.15;

      const srvBtnEl = document.getElementById('btnServeOnly');
      const modeEl = document.getElementById('serveModeHint');
      if (srvBtnEl) srvBtnEl.style.opacity = '1';
      if (modeEl) modeEl.textContent = sp.serveJoyActive ? (sp.serveIsLong ? '롱 서브' : '숏 서브') : '조이스틱 조준!';

      serveTargetDot.visible = true;
      serveTargetDot.position.set(aimXWorld, 0.022, aimZWorld);
      serveTargetDot.material.color.setHex(sp.serveJoyActive ? (sp.serveIsLong ? 0x38bdf8 : 0xfacc15) : 0x94a3b8);
    } else {
      serveTargetDot.visible = false;
    }
    return;
  }
  if (state.phase !== 'rally') { state._p2pFloorGrace = 0; state._p2pFloorGraceDone = false; landingRing.visible = false; shuttleFloorShadow.visible = false; serveBoxMesh.visible = false; serveTargetDot.visible = false; return; }
  if ((state._p2pFloorGrace || 0) > 0) {
    state._p2pFloorGrace -= dt;
    if (state._p2pFloorGrace > 0) return;
    state._p2pFloorGrace = 0;
    state._p2pFloorGraceDone = true;
  }
  serveBoxMesh.visible = (state.rallyCount === 1); serveTargetDot.visible = false;

  const prevZ = shuttle.z;
  const yNet = advanceLiveShuttle(dt);

  const lastTr = state.shuttleTrail[state.shuttleTrail.length - 1];
  if (!lastTr || Math.hypot(shuttle.x - lastTr.x, shuttle.y - lastTr.y, shuttle.z - lastTr.z) > 0.045) {
    state.shuttleTrail.push({ x: shuttle.x, y: shuttle.y, z: shuttle.z });
    if (state.shuttleTrail.length > TRAIL_MAX) state.shuttleTrail.shift();
  }

  const pred = predictShuttleLanding();
  const hScale = Math.max(0.45, Math.min(1.25, 1.15 - shuttle.y * 0.11));
  shuttleFloorShadow.visible = true;
  shuttleFloorShadow.position.set(shuttle.x, 0.014, shuttle.z);
  shuttleFloorShadow.scale.setScalar(hScale);
  shuttleFloorShadow.material.opacity = Math.max(0.14, 0.42 - shuttle.y * 0.05);
  const predIn = state.rallyCount === 1
    ? checkSinglesServeBox(pred.x, pred.z, state.server).isIn
    : (Math.abs(pred.x) <= COURT_HALF_X + LINE_TOL && Math.abs(pred.z) <= COURT_HALF_Z + LINE_TOL);
  // Detect high hanging CHANCE BALL for local player!
  const localIdNow = getLocalControlledPlayer().id;
  const comingToMe = shuttle.lastHitter !== localIdNow && ((localIdNow === 1 && shuttle.vz > 0) || (localIdNow === 2 && shuttle.vz < 0));
  if (comingToMe && predIn && Math.abs(shuttle.z) < 2.35 && shuttle.y >= 1.52 && shuttle.y <= 2.25 && Math.abs(shuttle.vz) < 7.8 && !shuttle.isSmash) {
    shuttle.isChanceBall = true;
    if (!shuttle.chanceNotified) {
      shuttle.chanceNotified = true;
      audio.playChanceChime();
      showCallout('⚡ 네트 앞 뜬 볼! 스매시(푸시)로 처리!', 'bg-amber-400 border-slate-950 text-slate-950');
    }
  } else if (comingToMe && predIn && shuttle.y > 2.25 && shuttle.vy < 1.8 && Math.abs(pred.z) < 4.8 && !shuttle.isSmash) {
    shuttle.isChanceBall = true;
    if (!shuttle.chanceNotified) {
      shuttle.chanceNotified = true;
      audio.playChanceChime();
      showCallout('🔥 CHANCE BALL! 점프 스매시 기회!', 'bg-amber-400 border-slate-950 text-slate-950');
    }
  }
  updateLandingRingVisual(pred, predIn);

  if (yNet !== null) {
    const _isSoftNetShot = shuttle.shotStyle === 'hairpin' || shuttle.shotStyle === 'drop' || shuttle.shotStyle === 'feint';
    if (yNet < NET_H + 0.02) {
      state.netRipple = 1.0; state.netFlashTimer = 0.35; state.netFlashColor = 0xf43f5e; audio.playNet();
      if (yNet > NET_H - 0.18 && Math.abs(shuttle.vz) > (_isSoftNetShot ? 1.45 : 2.8)) {
        shuttle.vz *= 0.34; shuttle.vx *= 0.48; shuttle.vy = Math.max(1.75, shuttle.vy * 0.38 + 2.1);
        shuttle.z = prevZ > 0 ? -0.14 : 0.14;
        state.netFlashColor = 0xfacc15; state.netFlashTimer = 0.55;
        if (state.mode !== 'p2p') state.slowMoTimer = Math.max(state.slowMoTimer || 0, 0.22);
        state.fxRings.push({ x: shuttle.x, y: NET_H, z: 0, r: 6, maxR: 46, alpha: 0.95, color: '#facc15', thick: 3.2 });
        showCallout('🍀 네트 인! (NET CORD)', 'bg-amber-400 border-slate-950 text-slate-950');
        audio.playCrowdGasp(); triggerHaptic([14, 24, 18]);
      } else { shuttle.z = prevZ > 0 ? 0.10 : -0.10; shuttle.vz = -shuttle.vz * 0.25; shuttle.vy = -1.2; }
    } else {
      // Cleanly cleared the net! Flash net tape crisp emerald-white + subtle crossing ring!
      state.netFlashTimer = 0.28; state.netFlashColor = 0x34d399;
      state.fxRings.push({ x: shuttle.x, y: shuttle.y, z: 0, r: 4, maxR: 26, alpha: 0.72, color: '#6ee7b7', thick: 2.2 });
    }
  }
  if (shuttle.y > 8.2) { shuttle.y = 8.2; shuttle.vy = -Math.abs(shuttle.vy) * 0.3; }
  if (shuttle.y <= 0.06) {
    const _remoteDefending = state.mode === 'p2p' && (
      (state.p2pRole === 'host' && shuttle.z < 0 && shuttle.lastHitter === 1)
      || (state.p2pRole === 'spec_host' && ((shuttle.z < 0 && shuttle.lastHitter === 1) || (shuttle.z > 0 && shuttle.lastHitter === 2)))
    );
    if (_remoteDefending && !state._p2pFloorGraceDone) {
      shuttle.y = 0.06; shuttle.vx *= 0.25; shuttle.vz *= 0.25; shuttle.vy = 0;
      state._p2pFloorGrace = Math.min(0.40, 0.06 + (state.p2pPingMs || 30) * 0.001); // a hit made in time on the other phone is up to a round trip away
      return;
    }
    state._p2pFloorGrace = 0; state._p2pFloorGraceDone = false;
    shuttle.y = 0.06; shuttle.vx *= 0.08; shuttle.vz *= 0.08; shuttle.vy = 0; audio.playShuttleFloorBounce();
    let trueIn, edgeDist = 9.9, isCloseCall = false, outLabel = 'OUT! 아웃';
    const maxX = COURT_HALF_X + LINE_TOL;
    const maxZ = COURT_HALF_Z + LINE_TOL;
    if (state.rallyCount === 1 && shuttle.lastHitter === state.server) {
      // BWF Official Singles Serve Boundary Check (Short 1.98m / Long 6.70m / Diagonal Box)
      const srvChk = checkSinglesServeBox(shuttle.x, shuttle.z, state.server);
      trueIn = srvChk.isIn;
      edgeDist = srvChk.minEdgeDist;
      if (!trueIn) outLabel = srvChk.reason;
      isCloseCall = edgeDist <= 0.16;
    } else {
      // Regular Rally Singles Court Check with True Euclidean Boundary Distance (zero false wide-ball IN calls!)
      const inOpponentSide = shuttle.lastHitter === 1 ? (shuttle.z < 0) : (shuttle.z > 0);
      const absX = Math.abs(shuttle.x), absZ = Math.abs(shuttle.z);
      if (!inOpponentSide) {
        trueIn = false; edgeDist = 9.9; isCloseCall = false; outLabel = 'NET FAULT! (네트 걸림)';
      } else if (absX <= maxX && absZ <= maxZ) {
        trueIn = true;
        edgeDist = Math.min(maxX - absX, maxZ - absZ);
        isCloseCall = edgeDist <= 0.16;
      } else {
        trueIn = false;
        edgeDist = Math.hypot(Math.max(0, absX - maxX), Math.max(0, absZ - maxZ));
        isCloseCall = edgeDist <= 0.16;
      }
    }

    // Strict, Fair Line Judging: human line-judge mis-call ONLY on true razor-thin <= 9cm line kisses (~18%),
    // NEVER on a ball clearly inside or clearly outside the court!
    let calledIn = trueIn;
    if (state.mode === 'ai' && state.p1Challenges > 0 && edgeDist <= 0.09 && Math.random() < 0.18) calledIn = !trueIn;

    const calledWinner = calledIn ? (shuttle.z < 0 ? 1 : 2) : (shuttle.lastHitter === 1 ? 2 : 1);
    const trueWinner   = trueIn   ? (shuttle.z < 0 ? 1 : 2) : (shuttle.lastHitter === 1 ? 2 : 1);

    state.lastPointData = {
      x: shuttle.x, z: shuttle.z,
      trueIn, calledIn, calledWinner, trueWinner, isCloseCall,
    };
    triggerOfficialSignals(!calledIn, calledWinner);
    awardPoint(calledWinner, calledIn ? `${calledWinner}P 득점! (IN)` : outLabel, isCloseCall);
  }
}

// ============================================================
// 8. 2D OVERLAY FX
// ============================================================
const _proj = new THREE.Vector3();
function worldToScreen(wx, wy, wz) {
  _proj.set(wx, wy, wz); _proj.project(camera);
  return { x: (_proj.x * 0.5 + 0.5) * fxCanvas.width, y: (-_proj.y * 0.5 + 0.5) * fxCanvas.height };
}

let _fxWasDirty = true;
function renderOverlayFX(dt) {
  const hasActive2D = state.speedLineTimer > 0
    || state.phase === 'serve'
    || state.phase === 'rally'
    || state.fxRings.length > 0
    || state.fxParticles.length > 0
    || state.fxDust.length > 0
    || state.fxPopups.length > 0
    || state.fxEmotes.length > 0
    || state.fxConfetti.length > 0
    || (p1.swingArc && p1.swingArc.length > 1)
    || (p2.swingArc && p2.swingArc.length > 1);
  if (!hasActive2D && !_fxWasDirty) return;
  const w = fxCanvas.width, h = fxCanvas.height, dpr = w / Math.max(1, window.innerWidth);
  fxCtx.clearRect(0, 0, w, h);
  _fxWasDirty = hasActive2D;
  if (!hasActive2D) return;

  if (state.speedLineTimer > 0) {
    state.speedLineTimer = Math.max(0, state.speedLineTimer - dt);
    const alpha = Math.min(1, state.speedLineTimer / 0.22);
    const cx = w * 0.5, cy = h * 0.48, outerR = Math.hypot(cx, cy), innerR = Math.min(w, h) * 0.38;
    fxCtx.save();
    for (let i = 0; i < 32; i++) {
      const ang = (Math.PI * 2 * i) / 32 + (i % 3) * 0.03;
      const r1 = innerR + ((i * 37) % 60) * dpr;
      fxCtx.beginPath();
      fxCtx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      fxCtx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
      fxCtx.strokeStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${alpha * 0.34})` : `rgba(255, 255, 255, ${alpha * 0.22})`;
      fxCtx.lineWidth = (2.2 + (i % 3) * 1.2) * dpr; fxCtx.stroke();
    }
    fxCtx.restore();
  }

  const activePlayer = getLocalControlledPlayer();

  // Unobtrusive On-Character 5-Second Radial Serve Countdown (appears beside server from 5s -> 1s, escalating emphasis!)
  if (state.phase === 'serve' && state.mode !== 'practice' && !state.paused && (state.serveClock ?? 8) <= 5.0 && (state.serveClock ?? 8) > 0) {
    const srvP = state.server === 1 ? p1 : p2;
    const rem = Math.max(0, state.serveClock);
    const sec = Math.min(5, Math.max(1, Math.ceil(rem)));
    const frac = rem - Math.floor(rem); // 1.0 -> 0.0 within each second
    // Place cleanly on the opposite shoulder of the vertical Serve Precision Bar so vision is NEVER blocked!
    const offsetSide = srvP.attackDir * 0.80;
    const cp = worldToScreen(srvP.x + offsetSide, srvP.y + 1.54, srvP.z);
    const cx = Math.max(36 * dpr, Math.min(w - 36 * dpr, cp.x));
    const cy = Math.max(54 * dpr, Math.min(h - 90 * dpr, cp.y));

    // Progressive emphasis as seconds drop (5/4 = calm gold -> 3 = vivid orange -> 2 = bright crimson -> 1 = intense pulsing neon red + micro-shake!)
    const urgency = 5 - sec; // 0, 1, 2, 3, 4
    const popPulse = Math.pow(frac, 3) * (0.14 + urgency * 0.065);
    const baseScale = 1.0 + urgency * 0.085 + popPulse;
    const shakeAmp = sec === 1 ? 2.6 * dpr : (sec === 2 ? 1.1 * dpr : 0);
    const jx = shakeAmp ? (Math.sin(performance.now() * 0.055) * shakeAmp) : 0;
    const jy = shakeAmp ? (Math.cos(performance.now() * 0.068) * shakeAmp) : 0;

    const ringColor = sec <= 1 ? '#ef4444' : (sec === 2 ? '#f43f5e' : (sec === 3 ? '#fb923c' : '#facc15'));
    const glowColor = sec <= 1 ? 'rgba(239, 68, 68, 0.72)' : (sec === 2 ? 'rgba(244, 63, 94, 0.55)' : (sec === 3 ? 'rgba(251, 146, 60, 0.42)' : 'rgba(250, 204, 21, 0.30)'));
    const radius = 19 * dpr * baseScale;

    fxCtx.save();
    fxCtx.translate(cx + jx, cy + jy);

    // Translucent dark badge disc (high contrast without blocking court view)
    fxCtx.beginPath();
    fxCtx.arc(0, 0, radius, 0, Math.PI * 2);
    fxCtx.fillStyle = sec <= 2 ? 'rgba(30, 6, 14, 0.78)' : 'rgba(10, 16, 30, 0.72)';
    fxCtx.shadowColor = glowColor;
    /* zero-blur fast path */
    fxCtx.fill();

    // Subtle background ring track
    fxCtx.shadowBlur = 0;
    fxCtx.beginPath();
    fxCtx.arc(0, 0, radius - 3 * dpr, 0, Math.PI * 2);
    fxCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    fxCtx.lineWidth = (3.2 + urgency * 0.4) * dpr;
    fxCtx.stroke();

    // Smooth radial draining arc (5.0s -> 0.0s)
    const progress = Math.max(0, Math.min(1, rem / 5.0));
    fxCtx.beginPath();
    fxCtx.arc(0, 0, radius - 3 * dpr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    fxCtx.strokeStyle = ringColor;
    fxCtx.lineWidth = (3.8 + urgency * 0.55) * dpr;
    fxCtx.lineCap = 'round';
    fxCtx.shadowColor = glowColor;
    /* zero-blur fast path */
    fxCtx.stroke();

    // Crisp countdown digit in center
    fxCtx.shadowBlur = 0;
    fxCtx.fillStyle = sec <= 2 ? '#ffffff' : ringColor;
    fxCtx.font = `900 ${Math.round((18 + urgency * 1.8) * dpr * (1 + popPulse * 0.6))}px "Black Han Sans", "Noto Sans KR", sans-serif`;
    fxCtx.textAlign = 'center';
    fxCtx.textBaseline = 'middle';
    fxCtx.fillText(String(sec), 0, 1 * dpr);
    fxCtx.restore();
  }

  // Vertical Serve Precision Bar Gauge next to server (hit center gold zone for pro serve!)
  if (state.phase === 'serve' && state.server === activePlayer.id) {
    const sp = worldToScreen(activePlayer.x + (-activePlayer.attackDir) * 0.72, activePlayer.y + 1.15, activePlayer.z);
    const barW = 14 * dpr, barH = 112 * dpr;
    const bx = sp.x - barW / 2, by = sp.y - barH / 2;
    const cursor = Math.sin(state.serveGaugePhase); // -1..+1
    const cy = sp.y + cursor * (barH * 0.46);
    const absC = Math.abs(cursor);

    fxCtx.save();
    // Outer dark capsule
    fxCtx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    fxCtx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
    fxCtx.lineWidth = 2 * dpr;
    fxCtx.beginPath();
    fxCtx.roundRect(bx, by, barW, barH, 7 * dpr);
    fxCtx.fill(); fxCtx.stroke();

    // Colored precision zones (Red outer -> Green mid -> Gold center sweet spot!)
    const pad = 2.5 * dpr, innerW = barW - pad * 2, innerH = barH - pad * 2;
    fxCtx.fillStyle = 'rgba(239, 68, 68, 0.65)';
    fxCtx.fillRect(bx + pad, by + pad, innerW, innerH);
    fxCtx.fillStyle = 'rgba(16, 185, 129, 0.80)';
    fxCtx.fillRect(bx + pad, sp.y - innerH * 0.25, innerW, innerH * 0.50);
    fxCtx.fillStyle = '#facc15';
    fxCtx.fillRect(bx + pad, sp.y - innerH * 0.085, innerW, innerH * 0.17);

    // Moving crisp white/gold indicator bar
    fxCtx.fillStyle = absC <= 0.17 ? '#fef08a' : '#ffffff';
    fxCtx.strokeStyle = '#020617';
    fxCtx.lineWidth = 1.8 * dpr;
    fxCtx.beginPath();
    fxCtx.roundRect(bx - 4 * dpr, cy - 3.5 * dpr, barW + 8 * dpr, 7 * dpr, 3 * dpr);
    fxCtx.fill(); fxCtx.stroke();

    fxCtx.font = `900 ${10 * dpr}px Inter, sans-serif`;
    fxCtx.textAlign = 'center';
    fxCtx.fillStyle = absC <= 0.17 ? '#fde047' : '#e2e8f0';
    fxCtx.fillText('서브 타이밍', sp.x, by - 8 * dpr);
    fxCtx.restore();
  }
  // Subtle Live Aim Direction Pointer on court (shows exact L/R direction your joystick will send the shot!)
  if (state.phase === 'rally') {
    const isGuestAim = (state.mode === 'p2p' && state.p2pRole === 'guest');
    const guestAx = isGuestAim ? (-getGuestInputVec().ix) : 0;
    const locManX = Number.isFinite(activePlayer.manualAimX) ? activePlayer.manualAimX : 0;
    const ax = isGuestAim
      ? (Math.abs(guestAx) > 0.14 ? guestAx : 0)
      : (Math.abs(locManX) > 0.14 ? locManX : (activePlayer.lastAimTimer > 0 ? activePlayer.lastAimX : 0));
    if (Math.abs(ax) > 0.14) {
      const curved = Math.sign(ax) * Math.pow(Math.min(1, Math.abs(ax)), 0.72);
      const pBase = worldToScreen(activePlayer.x, 0.05, activePlayer.z + activePlayer.attackDir * 0.55);
      const pTip  = worldToScreen(activePlayer.x + curved * 1.35, 0.05, activePlayer.z + activePlayer.attackDir * 2.15);
      fxCtx.save();
      fxCtx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
      fxCtx.fillStyle = 'rgba(250, 204, 21, 0.72)';
      fxCtx.lineWidth = 3 * dpr;
      fxCtx.lineCap = 'round';
      fxCtx.setLineDash([6 * dpr, 5 * dpr]);
      fxCtx.beginPath(); fxCtx.moveTo(pBase.x, pBase.y); fxCtx.lineTo(pTip.x, pTip.y); fxCtx.stroke();
      fxCtx.setLineDash([]);
      const ang = Math.atan2(pTip.y - pBase.y, pTip.x - pBase.x);
      const hs = 8 * dpr;
      fxCtx.beginPath();
      fxCtx.moveTo(pTip.x, pTip.y);
      fxCtx.lineTo(pTip.x - Math.cos(ang - 0.5) * hs, pTip.y - Math.sin(ang - 0.5) * hs);
      fxCtx.lineTo(pTip.x - Math.cos(ang + 0.5) * hs, pTip.y - Math.sin(ang + 0.5) * hs);
      fxCtx.closePath(); fxCtx.fill();
      fxCtx.restore();
    }
  }

  // Pro Sports Curved Side-Arc Timing Meter (NBA 2K / Mario Tennis style) + Synchronized Foot-Ring Glow!
  // Positioned cleanly beside the player's body — ZERO obstruction over the shuttlecock!
  let footRingHex = activePlayer.isFemale ? 0xf43f5e : 0x38bdf8;
  let footRingScale = 1.0, footRingOp = 0.52;
  const shuttleOnMyHalf = (activePlayer.id === 1 && shuttle.z > 0.0) || (activePlayer.id === 2 && shuttle.z < 0.0);
  const shuttleHeadingToMe = state.phase === 'rally' && shuttle.inPlay && shuttle.lastHitter !== activePlayer.id && (
    shuttleOnMyHalf ||
    (activePlayer.id === 1 && shuttle.z > -2.2 && shuttle.vz >= -0.3) ||
    (activePlayer.id === 2 && shuttle.z < 2.2 && shuttle.vz <= 0.3)
  );
  if (shuttleHeadingToMe) {
    const reach = evaluateShuttleReach(activePlayer);
    const dist = reach.dist3D;
    const maxMeterDist = 5.6;
    if (shuttleOnMyHalf || dist <= maxMeterDist) {
      const fill = Math.pow(Math.max(0.03, Math.min(1, 1 - dist / maxMeterDist)), 1.25); // Zero-flicker continuous climb even on 6.5m high clears!
      const canHitNow = canPlayerHitShuttle(activePlayer) && reach.hittable;
      const isPerf  = canHitNow && dist <= 0.44;
      const isGreat = canHitNow && !isPerf && dist <= 0.78;
      const isGood  = canHitNow && !isPerf && !isGreat && dist <= 1.18;
      const isWeak  = canHitNow && !isPerf && !isGreat && !isGood && dist <= 1.48;
      const meterCol = isPerf ? '#facc15' : (isGreat ? '#22d3ee' : (isGood ? '#34d399' : (isWeak ? '#fdba74' : '#94a3b8')));

      // Synchronized Foot-Ring Glow at player's feet (peripheral timing cue!)
      if (isPerf)       { footRingHex = 0xfacc15; footRingScale = 1.24; footRingOp = 0.95; }
      else if (isGreat) { footRingHex = 0x22d3ee; footRingScale = 1.14; footRingOp = 0.82; }
      else if (isGood)  { footRingHex = 0x34d399; footRingScale = 1.08; footRingOp = 0.72; }

      // Curved Side-Arc Gauge beside player's outer shoulder (never touches shuttlecock!)
      const sp = worldToScreen(activePlayer.x + (-activePlayer.attackDir) * 0.56, activePlayer.y + 1.12, activePlayer.z);
      const arcR = 34 * dpr;
      const startAng = 0.68;   // bottom-right of arc
      const endAng   = -0.68;  // top-right of arc (PERFECT sweet-spot!)
      const curAng   = startAng + (endAng - startAng) * fill;

      fxCtx.save();
      fxCtx.translate(sp.x - arcR * 0.35, sp.y);
      fxCtx.lineCap = 'round';

      // Dark translucent curved track
      fxCtx.beginPath();
      fxCtx.arc(0, 0, arcR, endAng, startAng, false);
      fxCtx.strokeStyle = 'rgba(2, 6, 23, 0.62)';
      fxCtx.lineWidth = 9.5 * dpr;
      fxCtx.stroke();

      // Gold PERFECT sweet-spot zone cap at top of arc
      const perfZoneAng = startAng + (endAng - startAng) * Math.pow(1 - 0.44 / maxMeterDist, 1.25);
      fxCtx.beginPath();
      fxCtx.arc(0, 0, arcR, endAng, perfZoneAng, false);
      fxCtx.strokeStyle = isPerf ? '#fef08a' : 'rgba(250, 204, 21, 0.55)';
      fxCtx.lineWidth = (isPerf ? 7.5 : 5.5) * dpr;
      fxCtx.stroke();

      // Live rising timing fill bar
      fxCtx.beginPath();
      fxCtx.arc(0, 0, arcR, curAng, startAng, false);
      fxCtx.strokeStyle = meterCol;
      fxCtx.lineWidth = (isPerf ? 6.5 : 5.0) * dpr;
      fxCtx.stroke();

      // Crisp glowing tip dot at current timing position
      const tx = Math.cos(curAng) * arcR, ty = Math.sin(curAng) * arcR;
      fxCtx.beginPath();
      fxCtx.arc(tx, ty, (isPerf ? 5.2 : 3.8) * dpr, 0, Math.PI * 2);
      fxCtx.fillStyle = isPerf ? '#ffffff' : meterCol;
      fxCtx.fill();
      fxCtx.restore();
    }
  }
  if (activePlayer.groundRing) {
    activePlayer.groundRing.material.color.setHex(footRingHex);
    activePlayer.groundRing.material.opacity = footRingOp;
    activePlayer.groundRing.scale.setScalar(footRingScale);
  }
  const isSweetNow = footRingHex === 0xfacc15 || footRingHex === 0x22d3ee;
  if (state._lastSweetGlow !== isSweetNow) {
    state._lastSweetGlow = isSweetNow;
    document.querySelectorAll('.shot-pad-btn').forEach((b) => b.classList.toggle('sweet-ready', isSweetNow));
  }

  for (let i = state.fxRings.length - 1; i >= 0; i--) {
    const rg = state.fxRings[i];
    rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 15); rg.alpha -= dt * 2.9;
    if (rg.alpha <= 0) { state.fxRings.splice(i, 1); continue; }
    const sp = worldToScreen(rg.x, rg.y, rg.z);
    fxCtx.beginPath(); fxCtx.arc(sp.x, sp.y, rg.r * dpr, 0, Math.PI * 2);
    fxCtx.strokeStyle = rg.color; fxCtx.globalAlpha = Math.max(0, rg.alpha);
    fxCtx.lineWidth = rg.thick * dpr; fxCtx.stroke(); fxCtx.globalAlpha = 1;
  }

  for (let i = state.fxParticles.length - 1; i >= 0; i--) {
    const pt = state.fxParticles[i]; pt.life -= dt;
    if (pt.life <= 0) { state.fxParticles.splice(i, 1); continue; }
    const sp = worldToScreen(pt.x, pt.y, pt.z), el = pt.maxLife - pt.life;
    const px = sp.x + pt.vx * el * dpr, py = sp.y + pt.vy * el * dpr + 140 * el * el * dpr;
    fxCtx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.streak) {
      fxCtx.strokeStyle = pt.color; fxCtx.lineWidth = pt.size * 0.7 * dpr; fxCtx.lineCap = 'round';
      fxCtx.beginPath(); fxCtx.moveTo(px, py); fxCtx.lineTo(px - pt.vx * 0.032 * dpr, py - pt.vy * 0.032 * dpr); fxCtx.stroke();
    } else {
      fxCtx.fillStyle = pt.color; fxCtx.beginPath(); fxCtx.arc(px, py, pt.size * dpr, 0, Math.PI * 2); fxCtx.fill();
    }
    fxCtx.globalAlpha = 1;
  }

  for (let i = state.fxPopups.length - 1; i >= 0; i--) {
    const pop = state.fxPopups[i]; pop.life -= dt;
    if (pop.life <= 0) { state.fxPopups.splice(i, 1); continue; }
    const prog = 1 - pop.life / pop.maxLife;
    const sp = worldToScreen(pop.x, pop.y + prog * 0.38, pop.z);
    const scale = prog < 0.16 ? (0.65 + (prog / 0.16) * 0.43) : (1.08 - Math.min(0.12, (prog - 0.16) * 0.3));
    const alpha = prog > 0.60 ? Math.max(0, (1 - prog) / 0.40) : 0.92;
    fxCtx.save(); fxCtx.translate(sp.x, sp.y); fxCtx.scale(scale, scale); fxCtx.globalAlpha = alpha;
    fxCtx.font = `400 ${Math.round(pop.size * 1.12) * dpr}px 'Black Han Sans', 'Do Hyeon', sans-serif`; fxCtx.textAlign = 'center'; fxCtx.textBaseline = 'middle';
    fxCtx.lineWidth = 3 * dpr; fxCtx.strokeStyle = pop.stroke; fxCtx.strokeText(pop.text, 0, 0);
    fxCtx.fillStyle = pop.color; fxCtx.fillText(pop.text, 0, 0); fxCtx.restore();
  }

  // 6) Sleek Dual-Layer Racket Swoosh Blade (Outer colored energy + crisp white inner core!)
  [p1, p2].forEach((pl) => {
    if (pl.swingArc && pl.swingArc.length > 2) {
      const pts = pl.swingArc.map((pt) => ({ ...worldToScreen(pt.x, pt.y, pt.z), life: pt.life }));
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const t = i / pts.length;
        const alpha = Math.max(0, (b.life / 0.18) * t);
        // Outer colored swoosh
        fxCtx.beginPath(); fxCtx.moveTo(a.x, a.y); fxCtx.lineTo(b.x, b.y);
        fxCtx.strokeStyle = pl.swingArcColor || '#facc15';
        fxCtx.globalAlpha = alpha * 0.62;
        fxCtx.lineWidth = (14 * t + 2) * dpr; fxCtx.lineCap = 'round';
        fxCtx.stroke();
        // Crisp white inner blade core
        fxCtx.beginPath(); fxCtx.moveTo(a.x, a.y); fxCtx.lineTo(b.x, b.y);
        fxCtx.strokeStyle = '#ffffff';
        fxCtx.globalAlpha = alpha * 0.82;
        fxCtx.lineWidth = (4.2 * t + 0.8) * dpr; fxCtx.lineCap = 'round';
        fxCtx.stroke();
      }
      fxCtx.globalAlpha = 1;
    }
  });

  // 7) Subtle Sole-Level Walking Footstep Dust Puffs (stays low on floor, never blocks shuttle!)
  for (let i = state.fxDust.length - 1; i >= 0; i--) {
    const ds = state.fxDust[i]; ds.life -= dt;
    if (ds.life <= 0) { state.fxDust.splice(i, 1); continue; }
    const sp = worldToScreen(ds.x, ds.y, ds.z);
    const el = ds.maxLife - ds.life;
    const px = sp.x + ds.vx * el * dpr, py = sp.y + ds.vy * el * dpr;
    const prog = el / ds.maxLife;
    fxCtx.globalAlpha = Math.max(0, (1 - prog) * 0.28);
    fxCtx.fillStyle = '#f8fafc';
    const rx = ds.r * (0.85 + prog * 0.55) * dpr;
    const ry = rx * 0.55;
    fxCtx.beginPath();
    fxCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    fxCtx.fill();
    fxCtx.globalAlpha = 1;
  }

  // 7B) Point-Only Character Emote Speech Bubbles (3D-anchored above player's head!)
  for (let i = state.fxEmotes.length - 1; i >= 0; i--) {
    const em = state.fxEmotes[i]; em.life -= dt;
    if (em.life <= 0) { state.fxEmotes.splice(i, 1); continue; }
    const pl = em.playerId === 1 ? p1 : p2;
    const prog = 1 - em.life / em.maxLife;
    const popScale = prog < 0.14 ? (0.35 + (prog / 0.14) * 0.78) : (prog < 0.24 ? (1.13 - ((prog - 0.14) / 0.10) * 0.13) : 1.0);
    const alpha = prog > 0.78 ? Math.max(0, (1 - prog) / 0.22) : 1.0;
    const floatY = Math.sin(prog * Math.PI * 2.5) * 0.05;
    const sp = worldToScreen(pl.x, pl.y + 2.08 + floatY, pl.z);
    const rBub = 24 * dpr;
    fxCtx.save();
    fxCtx.translate(sp.x, sp.y);
    fxCtx.scale(popScale, popScale);
    fxCtx.globalAlpha = alpha;
    // Crisp comic speech bubble with little pointer tail
    fxCtx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    fxCtx.strokeStyle = '#0f172a';
    fxCtx.lineWidth = 2.8 * dpr;
    fxCtx.beginPath();
    fxCtx.roundRect(-rBub, -rBub * 0.82, rBub * 2, rBub * 1.56, 12 * dpr);
    fxCtx.fill(); fxCtx.stroke();
    fxCtx.beginPath();
    fxCtx.moveTo(-6 * dpr, rBub * 0.72);
    fxCtx.lineTo(0, rBub * 1.08);
    fxCtx.lineTo(6 * dpr, rBub * 0.72);
    fxCtx.closePath();
    fxCtx.fill(); fxCtx.stroke();
    // Emoji icon
    fxCtx.font = `${24 * dpr}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    fxCtx.textAlign = 'center'; fxCtx.textBaseline = 'middle';
    fxCtx.fillText(em.emoji, 0, -1 * dpr);
    fxCtx.restore();
  }

  // 8) Victory Confetti Shower!
  for (let i = state.fxConfetti.length - 1; i >= 0; i--) {
    const cf = state.fxConfetti[i]; cf.life -= dt;
    if (cf.life <= 0) { state.fxConfetti.splice(i, 1); continue; }
    cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.rot += cf.vr * dt;
    fxCtx.save();
    fxCtx.translate(cf.x * w, cf.y * h);
    fxCtx.rotate(cf.rot);
    fxCtx.fillStyle = cf.color;
    fxCtx.globalAlpha = Math.min(1, cf.life);
    fxCtx.fillRect(-cf.w * 0.5 * dpr, -cf.h * 0.5 * dpr, cf.w * dpr, cf.h * dpr);
    fxCtx.restore();
  }
}

// ============================================================
// 9. P2P MULTIPLAYER, CONTROLS & HUD
// ============================================================
// School mode (?school): made-up names, and rooms with longer codes that the public game cannot reach.
const SCHOOL = document.documentElement.classList.contains('school');
const ROOM_PREFIX = SCHOOL ? 'highclear-school-v1-' : 'highclear-bwf-v2-', CODE_LEN = SCHOOL ? 6 : 4;
const isRoomCode = (code) => new RegExp(`^\\d{${CODE_LEN}}$`).test(code || '');
const roomLink = () => `${window.location.origin}${window.location.pathname}?${SCHOOL ? 'school&' : ''}room=${state.p2pRoomCode}`;
const SCHOOL_NAME = /^(빨간|파란|초록|노란|하얀|보라) (셔틀|라켓|네트|스매시|드롭|클리어) \d\d$/;
function schoolName() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  return `${pick(['빨간', '파란', '초록', '노란', '하얀', '보라'])} ${pick(['셔틀', '라켓', '네트', '스매시', '드롭', '클리어'])} ${10 + Math.floor(Math.random() * 90)}`;
}
const P2P_PEER_OPTS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ]
  }
};

window.hcPeerOpts = P2P_PEER_OPTS; // the matchmaking page script connects the same way
if (RELAY_URL) fetch(RELAY_URL).then((res) => res.json()).then((list) => {
  if (Array.isArray(list)) P2P_PEER_OPTS.config.iceServers.push(...list.filter((x) => x?.urls));
}).catch(() => {}); // without the relay, direct connections still work
// Sending the room code means leaving for a messenger, and phones cut the page off there: put the room back on the server on return.
let _hiddenAt = 0;
function keepRoomOpen(refresh) {
  const peer = state.peer;
  if (!peer || peer.destroyed || document.hidden) return;
  if (refresh && !peer.disconnected) { try { peer.disconnect(); } catch (_) {} }
  if (peer.disconnected) { try { peer.reconnect(); } catch (_) {} }
}
setInterval(() => keepRoomOpen(false), 3000);
window.addEventListener('online', () => keepRoomOpen(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) _hiddenAt = performance.now();
  else keepRoomOpen(state.isRoomHost && state.phase === 'readyWait' && performance.now() - _hiddenAt > 5000);
});

// Shown beside the ping when the phones cannot reach each other directly and the match runs through the relay.
let _routeOf = null, _relayed = false;
function checkRoute(conn) {
  const pc = conn?.peerConnection;
  if (!pc?.getStats || _routeOf === conn) return;
  _routeOf = conn; _relayed = false;
  pc.getStats().then((stats) => stats.forEach((x) => {
    if (x.type === 'candidate-pair' && x.nominated && x.state === 'succeeded') _relayed = [x.localCandidateId, x.remoteCandidateId].some((id) => stats.get(id)?.candidateType === 'relay');
  })).catch(() => {});
}

function updatePingUI(ms) {
  const pill = document.getElementById('p2pPingPill');
  const dot = document.getElementById('p2pPingDot');
  const txt = document.getElementById('p2pPingText');
  if (!pill || !dot || !txt) return;
  if (state.mode !== 'p2p') { pill.classList.add('hidden'); return; }
  pill.classList.remove('hidden');
  if (ms === null || ms === undefined) {
    txt.textContent = 'P2P 연결 중';
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
    pill.className = 'pointer-events-auto absolute top-14 left-2 sm:top-16 sm:left-4 z-10 px-2.5 py-1 rounded-full bg-slate-950/82 border border-amber-400/45 backdrop-blur-md shadow-lg flex items-center gap-1.5 text-[10px] font-black text-amber-300';
  } else {
    const r = Math.max(1, Math.round(ms));
    checkRoute(state.conn);
    txt.textContent = `${r}ms${_relayed ? ' · 중계' : ''}`;
    const isGood = r < 75, isMid = r < 150;
    dot.className = `w-2 h-2 rounded-full ${isGood ? 'bg-emerald-400' : (isMid ? 'bg-amber-400' : 'bg-rose-500')}`;
    pill.className = `pointer-events-auto absolute top-14 left-2 sm:top-16 sm:left-4 z-10 px-2.5 py-1 rounded-full bg-slate-950/82 border ${isGood ? 'border-emerald-400/45 text-emerald-300' : (isMid ? 'border-amber-400/45 text-amber-300' : 'border-rose-500/50 text-rose-300')} backdrop-blur-md shadow-lg flex items-center gap-1.5 text-[10px] font-black`;
  }
}

let _p2pConnectTimeout = null;
function safeP2PSend(conn, payload) {
  if (!conn || !conn.open) return false;
  try { conn.send(payload); return true; } catch (_) { return false; }
}

// A hit must not wait for a lost packet to be sent again (half a second or more on mobile): it goes out on both channels, and the receiver takes the first copy.
let _hitNo = Date.now(); // keeps rising when a phone reloads and comes back
const _hitSeen = {};
function sendHit(conn, fast, pkt) {
  pkt.n = ++_hitNo;
  safeP2PSend(conn, pkt);
  if (safeP2PSend(fast, pkt)) setTimeout(() => safeP2PSend(fast, pkt), 45);
}
function isRepeatedHit(conn, msg) {
  if (!msg.n || (msg.t !== 'ht' && msg.t !== 'ghit')) return false;
  if (msg.n <= (_hitSeen[conn.peer] || 0)) return true;
  _hitSeen[conn.peer] = msg.n;
  return false;
}

function isP2PAuthoritativeHost() {
  return state.mode === 'p2p' && (state.p2pRole === 'host' || state.p2pRole === 'spec_host');
}
function isP2PMatchLocked() {
  return state.mode === 'p2p' && (state.phase === 'serve' || state.phase === 'rally' || state.phase === 'pointPause' || state.phase === 'review' || state.phase === 'matchOver');
}
function updateSpecRoomPill() {
  const pill = document.getElementById('specRoomCodePill');
  if (!pill) return;
  if (state.p2pRole === 'spec_host' && state.p2pRoomCode) {
    pill.classList.remove('hidden');
    if (isP2PMatchLocked()) {
      pill.textContent = `🔒 방 ${state.p2pRoomCode} · 경기 중 (입장 잠금)`;
    } else {
      const p1Ok = Boolean(state.p1Conn && state.p1Conn.open);
      const p2Ok = Boolean(state.p2Conn && state.p2Conn.open);
      pill.textContent = `방 코드 ${state.p2pRoomCode} · 1P${p1Ok ? '✅' : '⏳'} 2P${p2Ok ? '✅' : '⏳'}`;
    }
  } else {
    pill.classList.add('hidden');
  }
}
function sendToP2PPlayers(payload, useFast = false) {
  const allowFast = useFast && (performance.now() > (state._p2pRelGraceUntil || 0));
  if (state.p2pRole === 'spec_host') {
    const c1 = (allowFast && state.p1FastConn && state.p1FastConn.open) ? state.p1FastConn : state.p1Conn;
    const c2 = (allowFast && state.p2FastConn && state.p2FastConn.open) ? state.p2FastConn : state.p2Conn;
    if (c1 && c1.open) safeP2PSend(c1, payload);
    if (c2 && c2.open) safeP2PSend(c2, payload);
    broadcastSpecs(payload);
  } else if (state.p2pRole === 'host') {
    const c = (allowFast && state.fastConn && state.fastConn.open) ? state.fastConn : state.conn;
    if (c && c.open) safeP2PSend(c, payload);
    broadcastSpecs(payload);
  }
}
function broadcastSpecs(payload) {
  if ((state.p2pRole !== 'host' && state.p2pRole !== 'spec_host') || !Array.isArray(state.specConns) || !state.specConns.length) return;
  for (let i = state.specConns.length - 1; i >= 0; i--) {
    const sc = state.specConns[i];
    if (!sc || !sc.open) { state.specConns.splice(i, 1); continue; }
    safeP2PSend(sc, payload);
  }
}

function buildLocalP2PProfilePayload() {
  return {
    t: 'hi', v: BUILD,
    n: getDisplayNickname(),
    r: getRankTier(userProfile.wins),
    fem: Boolean(userProfile.isFemale),
    ch: normalizeCharId(userProfile.charId, userProfile.isFemale),
    rk: getActiveP2PRacketId(),
    out: getActiveP2POutfitId(),
    sh: userProfile.equippedShoe || 'default',
    ac: userProfile.equippedAcc || 'no_band',
    sl: userProfile.equippedSleeve || 'none',
    lg: userProfile.equippedLegSleeve || 'none',
    wr: userProfile.equippedWrist || 'none',
    st: userProfile.equippedStencil || 'none',
    gr: userProfile.equippedGrip || 'default',
    hr: userProfile.equippedHair || (userProfile.isFemale ? 'ponytail' : 'twoblock'),
    sk: userProfile.skinColor || 'orig',
    hc: userProfile.hairColor || 'orig',
    hd: userProfile.handedness || 'right',
    wp: userProfile.winPoints || state.winPoints || 11,
    fx: userProfile.fxSkin || 'default',
    tl: userProfile.equippedTitle || 'rookie',
  };
}

function sendSpecInitTo(targetConn = null) {
  if (state.p2pRole !== 'host' && state.p2pRole !== 'spec_host') return;
  const hostP = state.p2pRole === 'spec_host' ? (state.p2pHostProfileCache || null) : buildLocalP2PProfilePayload();
  const payload = {
    t: 'spec_init',
    p1: hostP,
    p2: state.p2pGuestProfileCache || null,
    wp: state.winPoints || 11,
    ph: state.phase,
    sc: [state.p1Score, state.p2Score, state.p1Sets, state.p2Sets],
    sv: state.server,
    rc: state.rallyCount,
    br: state.bestRally,
    specs: state.spectators || [],
  };
  if (targetConn) safeP2PSend(targetConn, payload);
  else broadcastSpecs(payload);
}

function broadcastSpecList() {
  const list = [];
  if (state.p2pRole === 'spec_host') {
    list.push({
      isHost: true,
      n: getDisplayNickname(),
      out: getActiveP2POutfitId(),
      hr: userProfile.equippedHair || (userProfile.isFemale ? 'ponytail' : 'twoblock'),
    sk: userProfile.skinColor || 'orig',
    hc: userProfile.hairColor || 'orig',
      fem: Boolean(userProfile.isFemale),
    });
  }
  (state.specConns || []).forEach((c) => { if (c && c.open && c._specInfo) list.push(c._specInfo); });
  syncSpectatorCrowd(list);
  if (state.p2pRole === 'spec_host') {
    if (state.p1Conn && state.p1Conn.open) safeP2PSend(state.p1Conn, { t: 'specs', list });
    if (state.p2Conn && state.p2Conn.open) safeP2PSend(state.p2Conn, { t: 'specs', list });
  } else if (state.conn && state.conn.open) {
    safeP2PSend(state.conn, { t: 'specs', list });
  }
  broadcastSpecs({ t: 'specs', list });
}

function setSpectatorCamMode(mode) {
  state.specCamMode = (mode === 'wide' || mode === 'stand') ? mode : 'tv';
  const map = { tv: 'btnSpecCamTv', wide: 'btnSpecCamWide', stand: 'btnSpecCamStand' };
  Object.entries(map).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = (k === state.specCamMode)
      ? 'spec-cam-btn px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black whitespace-nowrap'
      : 'spec-cam-btn px-2.5 py-1 rounded-xl bg-slate-800 text-slate-200 text-[11px] font-black whitespace-nowrap';
  });
}

function cleanupP2P() {
  liveRoom++;
  document.getElementById("roomCodeBox")?.classList.add("hidden");
  if(rankingRoom)window.dispatchEvent(new Event('highclear:closed'));
  rankingRoom=null;
  if(recovery)clearRecovery();
  if(state.conn)state.conn._obsolete=true;
  if (_p2pConnectTimeout) { clearTimeout(_p2pConnectTimeout); _p2pConnectTimeout = null; }
  if (state.fastConn) { try { state.fastConn.close(); } catch (_) {} state.fastConn = null; }
  if (Array.isArray(state.specConns)) {
    state.specConns.forEach((sc) => { try { sc.close(); } catch (_) {} });
    state.specConns = [];
  }
  syncSpectatorCrowd([]);
  state._p2pRxInSeq1 = 0; _p2pLastInAt = 0;
  _p2pTxSeq = 0; _p2pRxStSeq = 0; _p2pRxInSeq = 0; _p2pLastInX = 9; _p2pLastInY = 9;
  if (_p2pFlushTimer) { clearTimeout(_p2pFlushTimer); _p2pFlushTimer = null; }
  if (state.conn) { try { state.conn.close(); } catch (_) {} state.conn = null; }
  if (state.p1Conn) { try { state.p1Conn.close(); } catch (_) {} state.p1Conn = null; }
  if (state.p2Conn) { try { state.p2Conn.close(); } catch (_) {} state.p2Conn = null; }
  if (state.p1FastConn) { try { state.p1FastConn.close(); } catch (_) {} state.p1FastConn = null; }
  if (state.p2FastConn) { try { state.p2FastConn.close(); } catch (_) {} state.p2FastConn = null; }
  state.p2pHostProfileCache = null;
  state.lobbyMembers = []; state.isRoomHost = false; state.myLobbyId = 'host';
  if (state.peer) { try { state.peer.destroy(); } catch (_) {} state.peer = null; }
  state.p2pRole = null; state.p2pRoomCode = ''; state.p2pPingMs = null;
  state.p2pRemoteName = ''; state.p2pRemoteTier = '';
  state.p2pHostReady = false; state.p2pGuestReady = false; state._p2pCourtRevealed = false;
  state.p2pGuestProfileCache = null;
  clearP2PCountdown();
  updatePingUI(null);
  document.getElementById('p2pReadyModal')?.classList.add('hidden');
  document.getElementById('p2pPingPill')?.classList.add('hidden');
  document.getElementById('spectatorHudBar')?.classList.add('hidden');
  document.getElementById('touchControls')?.classList.remove('hidden');
}

let _p2pCdTimers = [];
function clearP2PCountdown() {
  _p2pCdTimers.forEach((id) => clearTimeout(id));
  _p2pCdTimers = [];
  state._p2pCountingDown = false;
}

// ============================================================
// UNIFIED 3-COLUMN TOURNAMENT LOBBY (경기자 | 로비 | 관전자)
// ============================================================
function getAllHostMemberConns() {
  const seen = new Set();
  const list = [];
  const pushC = (c) => { if (c && c.open && !seen.has(c)) { seen.add(c); list.push(c); } };
  pushC(state.conn); pushC(state.p1Conn); pushC(state.p2Conn);
  (state.specConns || []).forEach(pushC);
  (state.lobbyMembers || []).forEach((m) => pushC(m._conn));
  return list;
}

function applyHostLobbyLayoutAndSync() {
  if (!state.isRoomHost) return;
  const members = state.lobbyMembers || [];
  if(rankingRoom)for(const member of members)member.slot=member.id==='host'?'p1':'p2';
  const mP1 = members.find((m) => m.slot === 'p1') || null;
  const mP2 = members.find((m) => m.slot === 'p2') || null;
  const hostM = members.find((m) => m.id === 'host');
  const hostSlot = hostM ? hostM.slot : 'lobby';

  state.p1Conn = null; state.p2Conn = null; state.conn = null;
  state.p1FastConn = null; state.p2FastConn = null; state.fastConn = null;
  state.specConns = [];

  if (hostSlot === 'p1') {
    state.p2pRole = 'host';
    state.conn = (mP2 && mP2._conn && mP2._conn.open) ? mP2._conn : null;
    state.fastConn = mP2?._fastConn || null; // may still be opening: senders check .open and use the slow channel until then
    if (state.conn) state.conn._playerSlot = 2;
    if (state.fastConn) state.fastConn._playerSlot = 2;
    state.p2pRemoteName = mP2 ? mP2.name : '';
    document.getElementById('spectatorHudBar')?.classList.add('hidden');
    document.getElementById('touchControls')?.classList.remove('hidden');
  } else if (hostSlot === 'p2') {
    state.p2pRole = 'host';
    state.conn = (mP1 && mP1._conn && mP1._conn.open) ? mP1._conn : null;
    state.fastConn = mP1?._fastConn || null;
    if (state.conn) state.conn._playerSlot = 2;
    if (state.fastConn) state.fastConn._playerSlot = 2;
    state.p2pRemoteName = mP1 ? mP1.name : '';
    document.getElementById('spectatorHudBar')?.classList.add('hidden');
    document.getElementById('touchControls')?.classList.remove('hidden');
  } else {
    state.p2pRole = 'spec_host';
    state.p1Conn = (mP1 && mP1._conn && mP1._conn.open) ? mP1._conn : null;
    state.p2Conn = (mP2 && mP2._conn && mP2._conn.open) ? mP2._conn : null;
    state.p1FastConn = mP1?._fastConn || null;
    state.p2FastConn = mP2?._fastConn || null;
    if (state.p1Conn) state.p1Conn._playerSlot = 1;
    if (state.p2Conn) state.p2Conn._playerSlot = 2;
    if (state.p1FastConn) state.p1FastConn._playerSlot = 1;
    if (state.p2FastConn) state.p2FastConn._playerSlot = 2;
    state.specP1Name = mP1 ? mP1.name : '빈 자리';
    state.specP2Name = mP2 ? mP2.name : '빈 자리';
    document.getElementById('touchControls')?.classList.add('hidden');
    document.getElementById('spectatorHudBar')?.classList.remove('hidden');
    setSpectatorCamMode(state.specCamMode || 'tv');
  }

  const specList = [];
  members.forEach((m) => {
    if (m.slot === 'spec') {
      specList.push({
        isHost: m.id === 'host',
        n: m.name,
        out: (m.profile && m.profile.out) || 'default',
        hr: (m.profile && m.profile.hr) || 'twoblock',
        fem: Boolean(m.profile && m.profile.fem),
      });
    }
    if (m.id !== 'host' && m._conn && m._conn.open && (m.slot === 'spec' || m.slot === 'lobby')) {
      m._conn._playerSlot = 0;
      m._conn._specInfo = {
        n: m.name,
        out: (m.profile && m.profile.out) || 'default',
        hr: (m.profile && m.profile.hr) || 'twoblock',
        fem: Boolean(m.profile && m.profile.fem),
      };
      state.specConns.push(m._conn);
    }
  });
  syncSpectatorCrowd(specList);

  const publicMembers = members.map((m) => ({
    id: m.id, name: m.name, slot: m.slot, ready: Boolean(m.ready), isHost: m.id === 'host',
  }));
  const lobbyPkt = {
    t: 'lobby_sync',
    code: state.p2pRoomCode,
    members: publicMembers,
    p1Ready: Boolean(mP1 && mP1.ready),
    p2Ready: Boolean(mP2 && mP2.ready),
    specs: specList,
  };
  state.p2pHostReady = lobbyPkt.p1Ready;
  state.p2pGuestReady = lobbyPkt.p2Ready;

  members.forEach((m) => {
    if (m.id === 'host' || !m._conn || !m._conn.open) return;
    let assignSlot = 'spec';
    if (m.slot === 'p1') assignSlot = (hostSlot === 'p1' || hostSlot === 'p2') ? 2 : 1;
    else if (m.slot === 'p2') assignSlot = 2;
    else assignSlot = m.slot;
    safeP2PSend(m._conn, { t: 'role_assign', slot: assignSlot, myId: m.id, wp: state.winPoints || 11 });
    safeP2PSend(m._conn, lobbyPkt);
  });

  if (mP1) state.p2pP1FxSkin = (mP1.id === 'host' ? userProfile.fxSkin : (mP1.profile && mP1.profile.fx)) || 'default';
  if (mP2) state.p2pP2FxSkin = (mP2.id === 'host' ? userProfile.fxSkin : (mP2.profile && mP2.profile.fx)) || 'default';
  if (mP1 && mP2) {
    const p1Prof = mP1.id === 'host' ? buildLocalP2PProfilePayload() : mP1.profile;
    const p2Prof = mP2.id === 'host' ? buildLocalP2PProfilePayload() : mP2.profile;
    if (mP1.id !== 'host' && mP1._conn?.open && p2Prof) safeP2PSend(mP1._conn, p2Prof);
    if (mP2.id !== 'host' && mP2._conn?.open && p1Prof) safeP2PSend(mP2._conn, p1Prof);
    const applyProfHost = (tp, pf) => {
      if (!pf) return;
      const wantCh = normalizeCharId(pf.ch, typeof pf.fem === 'boolean' ? pf.fem : tp.isFemale);
      const wantMk = getModelKeyFromCharId(wantCh, typeof pf.fem === 'boolean' ? pf.fem : tp.isFemale);
      if (tp.modelKey !== wantMk || tp.charId !== wantCh) swapPlayerCharacter(tp, Boolean(CHAR_PRESETS[wantCh]?.isFemale ?? pf.fem), wantCh);
      if (pf.rk && RACKETS[pf.rk]) applyRacketToPlayer(tp, pf.rk);
      applyGearSetToPlayer(tp, {
        charId: wantCh,
        outfit: pf.out || 'default', shoe: pf.sh || 'default', acc: pf.ac || 'no_band',
        sleeve: pf.sl || 'none', legsleeve: pf.lg || 'none', wrist: pf.wr || 'none', stencil: pf.st || 'none', grip: pf.gr || 'default',
        hair: pf.hr || (tp.isFemale ? 'ponytail' : 'twoblock'), backName: pf.n || 'PLAYER',
      });
      if (pf.hd === 'left' || pf.hd === 'right') applyHandednessToPlayer(tp, pf.hd);
    };
    applyProfHost(p1, p1Prof);
    applyProfHost(p2, p2Prof);
  }
  updateSpecRoomPill();
  updateP2PReadyUI();
  updateHud();
}

// Both seats filled and both ready: start on every screen.
function startIfReady() {
  const members = state.lobbyMembers || [], room = liveRoom;
  const ready = () => ['p1', 'p2'].every((slot) => members.find((m) => m.slot === slot)?.ready);
  if (!ready()) return;
  setTimeout(() => {
    if (room !== liveRoom || state.phase !== 'readyWait' || recovery || !ready()) return;
    getAllHostMemberConns().forEach((c) => safeP2PSend(c, { t: 'go' }));
    launchP2PCountdown();
    updateSpecRoomPill();
  }, 60);
}
// "Play again": everyone goes back to the waiting room and only the one who pressed it counts as ready.
function hostRematch(memberId) {
  const members = state.lobbyMembers || [], m = members.find((x) => x.id === memberId);
  const plays = m?.slot === 'p1' || m?.slot === 'p2';
  if (!m || (!plays && memberId !== 'host')) return;
  if (state.phase === 'matchOver') {
    members.forEach((x) => { x.ready = false; });
    startMatch('p2p');
    getAllHostMemberConns().forEach((c) => safeP2PSend(c, { t: 'rematch' }));
    if (memberId !== 'host') showCallout('🔁 한 판 더! 준비를 눌러 주세요', 'bg-sky-950/95 border-sky-400 text-sky-200');
  }
  if (state.phase !== 'readyWait') return;
  m.ready = plays;
  applyHostLobbyLayoutAndSync();
  startIfReady();
}

function hostMoveMember(memberId, dir) {
  if(rankingRoom)return;
  if (!state.isRoomHost || isP2PMatchLocked()) return;
  const members = state.lobbyMembers || [];
  const m = members.find((x) => x.id === memberId);
  if (!m) return;
  const hasP1 = members.some((x) => x.slot === 'p1');
  const hasP2 = members.some((x) => x.slot === 'p2');
  const specCnt = members.filter((x) => x.slot === 'spec').length;

  if (m.slot === 'lobby') {
    if (dir === 'left') {
      if (!hasP1) { m.slot = 'p1'; m.ready = false; }
      else if (!hasP2) { m.slot = 'p2'; m.ready = false; }
      else return;
    } else if (dir === 'right') {
      if (specCnt >= 4) return;
      m.slot = 'spec'; m.ready = false;
    }
  } else if (m.slot === 'p1' || m.slot === 'p2') {
    if (dir === 'right') { m.slot = 'lobby'; m.ready = false; }
  } else if (m.slot === 'spec') {
    if (dir === 'left') { m.slot = 'lobby'; m.ready = false; }
  }
  applyHostLobbyLayoutAndSync();
}

function sendLobbyMove(memberId, dir) {
  if (state.mode !== 'p2p' || isP2PMatchLocked()) return;
  if (state.isRoomHost) {
    hostMoveMember(memberId, dir);
  } else if (state.conn && state.conn.open) {
    safeP2PSend(state.conn, { t: 'lobby_move', id: memberId, dir });
  }
}

function updateP2PReadyUI() {
  const modal = document.getElementById('p2pReadyModal');
  if (!modal) return;
  const codeBadge = document.getElementById('p2pLobbyCodeBadge');
  if (codeBadge) codeBadge.textContent = state.p2pRoomCode ? `방 코드 ${state.p2pRoomCode}` : '방 코드 ----';

  const members = Array.isArray(state.lobbyMembers) ? state.lobbyMembers : [];
  const mP1 = members.find((m) => m.slot === 'p1') || null;
  const mP2 = members.find((m) => m.slot === 'p2') || null;
  const lobbyList = members.filter((m) => m.slot === 'lobby');
  const specList = members.filter((m) => m.slot === 'spec');
  const myId = state.isRoomHost ? 'host' : (state.myLobbyId || '');
  const myM = members.find((m) => m.id === myId) || null;
  const hasOpenPlayer = !mP1 || !mP2;
  const esc = (s) => String(s || '').replace(/</g, '&lt;');

  const n1 = document.getElementById('p2pReadyName1');
  const n2 = document.getElementById('p2pReadyName2');
  const s1 = document.getElementById('p2pReadyState1');
  const s2 = document.getElementById('p2pReadyState2');
  const c1 = document.getElementById('p2pReadyCard1');
  const c2 = document.getElementById('p2pReadyCard2');
  const bP1R = document.getElementById('btnMoveP1ToSpec');
  const bP2R = document.getElementById('btnMoveP2ToSpec');

  if (n1) n1.textContent = mP1 ? `${mP1.isHost ? '👑' : ''}${mP1.name}` : '빈 자리';
  if (n2) n2.textContent = mP2 ? `${mP2.isHost ? '👑' : ''}${mP2.name}` : '빈 자리';
  if (s1) {
    s1.textContent = !mP1 ? '비어있음' : (mP1.ready ? '✅ 준비!' : '⏳ 대기');
    s1.className = !mP1
      ? 'inline-block mt-0.5 px-1 py-0.5 rounded bg-slate-800/80 text-[8.5px] font-black text-slate-500'
      : (mP1.ready ? 'inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[8.5px] font-black' : 'inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-800 text-[8.5px] font-black text-slate-300');
  }
  if (s2) {
    s2.textContent = !mP2 ? '비어있음' : (mP2.ready ? '✅ 준비!' : '⏳ 대기');
    s2.className = !mP2
      ? 'inline-block mt-0.5 px-1 py-0.5 rounded bg-slate-800/80 text-[8.5px] font-black text-slate-500'
      : (mP2.ready ? 'inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[8.5px] font-black' : 'inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-800 text-[8.5px] font-black text-slate-300');
  }
  if (c1) c1.style.borderColor = mP1 ? (mP1.ready ? '#34d399' : '#38bdf8') : '#334155';
  if (c2) c2.style.borderColor = mP2 ? (mP2.ready ? '#34d399' : '#fb7185') : '#334155';

  if (bP1R) {
    const can1 = Boolean(mP1) && (state.isRoomHost || mP1.id === myId);
    bP1R.classList.toggle('hidden', !can1);
    bP1R.onclick = () => { if (mP1) sendLobbyMove(mP1.id, 'right'); };
  }
  if (bP2R) {
    const can2 = Boolean(mP2) && (state.isRoomHost || mP2.id === myId);
    bP2R.classList.toggle('hidden', !can2);
    bP2R.onclick = () => { if (mP2) sendLobbyMove(mP2.id, 'right'); };
  }

  const centerBox = document.getElementById('p2pCenterLobbyList');
  if (centerBox) {
    if (!lobbyList.length) {
      centerBox.innerHTML = '<div class="text-[9.5px] font-bold text-slate-500 text-center py-6">로비 비어있음</div>';
    } else {
      centerBox.innerHTML = lobbyList.map((m) => {
        const canCtrl = state.isRoomHost || m.id === myId;
        const leftBtn = (canCtrl && hasOpenPlayer)
          ? `<button type="button" data-lm-id="${esc(m.id)}" data-lm-dir="left" title="경기자로 이동" class="flex-1 py-1 rounded-lg bg-sky-500/30 hover:bg-sky-400/60 border border-sky-400/70 text-sky-200 font-black text-[10px] text-center">◀ 경기</button>`
          : `<span class="flex-1 py-1 rounded-lg bg-slate-800/60 text-slate-600 font-black text-[10px] text-center">◀</span>`;
        const rightBtn = (canCtrl && specList.length < 4)
          ? `<button type="button" data-lm-id="${esc(m.id)}" data-lm-dir="right" title="관전자로 이동" class="flex-1 py-1 rounded-lg bg-fuchsia-500/30 hover:bg-fuchsia-400/60 border border-fuchsia-400/70 text-fuchsia-200 font-black text-[10px] text-center">관전 ▶</button>`
          : `<span class="flex-1 py-1 rounded-lg bg-slate-800/60 text-slate-600 font-black text-[10px] text-center">▶</span>`;
        return `<div class="rounded-xl bg-slate-900/95 border border-amber-400/55 p-1.5 space-y-1.5"><div class="text-xs font-black text-white text-center leading-tight break-all">${m.isHost ? '👑 ' : ''}${esc(m.name)}</div><div class="flex items-center gap-1">${leftBtn}${rightBtn}</div></div>`;
      }).join('');
      centerBox.querySelectorAll('button[data-lm-id]').forEach((b) => {
        b.onclick = () => sendLobbyMove(b.dataset.lmId, b.dataset.lmDir);
      });
    }
  }

  const specBox = document.getElementById('p2pSpecLobbyList');
  if (specBox) {
    if (!specList.length) {
      specBox.innerHTML = '<div class="text-[9.5px] font-bold text-slate-500 text-center py-6">관전자 없음</div>';
    } else {
      specBox.innerHTML = specList.map((m) => {
        const canCtrl = state.isRoomHost || m.id === myId;
        const leftBtn = canCtrl
          ? `<button type="button" data-lm-id="${esc(m.id)}" data-lm-dir="left" title="로비로 이동" class="w-full py-1 rounded-lg bg-amber-500/25 hover:bg-amber-400/50 border border-amber-400/60 text-amber-200 font-black text-[10px] text-center">◀ 로비</button>`
          : '';
        return `<div class="rounded-xl bg-slate-900/95 border border-fuchsia-400/50 p-1.5 space-y-1.5"><div class="text-xs font-black text-fuchsia-100 text-center leading-tight break-all">${m.isHost ? '👑 ' : '📺 '}${esc(m.name)}</div>${leftBtn}</div>`;
      }).join('');
      specBox.querySelectorAll('button[data-lm-id]').forEach((b) => {
        b.onclick = () => sendLobbyMove(b.dataset.lmId, b.dataset.lmDir);
      });
    }
  }

  const btn = document.getElementById('btnP2pReady');
  const sub = document.getElementById('p2pReadySub');
  const amPlayer = Boolean(myM && (myM.slot === 'p1' || myM.slot === 'p2'));
  if (btn) {
    if (!amPlayer) {
      btn.disabled = true;
      btn.textContent = (myM && myM.slot === 'spec')
        ? '📺 관전석 대기 중 (1P·2P 준비 시 자동 중계)'
        : '🏠 로비 대기 중 (◀ 경기자 또는 ▶ 관전자 선택)';
      btn.className = 'w-full py-3 rounded-2xl bg-slate-800/90 border-2 border-amber-400/40 text-amber-200 font-black text-xs';
    } else if (!mP1 || !mP2) {
      btn.disabled = true;
      btn.textContent = '⏳ 1P·2P 경기자 2명이 모여야 준비 가능';
      btn.className = 'w-full py-3 rounded-2xl bg-slate-800/90 border-2 border-slate-600 text-slate-300 font-black text-xs';
    } else {
      btn.disabled = false;
      const myRdy = Boolean(myM.ready);
      btn.textContent = myRdy ? '✅ 준비 완료 (눌러서 취소)' : '🏸 경기 준비 완료!';
      btn.className = myRdy
        ? 'arcade-btn w-full py-3.5 rounded-2xl bg-slate-800 border-2 border-emerald-400 text-emerald-300 font-black text-sm'
        : 'arcade-btn w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-black text-base';
    }
  }
  if (sub) {
    sub.textContent = (mP1 && mP2 && mP1.ready && mP2.ready)
      ? '양쪽 모두 준비 완료! 방이 잠기고 경기가 시작됩니다!'
      : (state.isRoomHost
        ? '👑 방장 권한: 모든 참가자의 ◀ ▶ 화살표를 눌러 자리를 배치할 수 있어요!'
        : '가운데 로비에서 ◀(경기자) 또는 ▶(관전자) 화살표를 눌러 이동하세요!');
  }
}

function requestMoveSlot(action, specIdx = 0) {
  if (state.mode !== 'p2p' || isP2PMatchLocked()) return;
  if(rankingRoom)return;
  // Non-host client sends move request to Host!
  if (state.p2pRole === 'guest' || state.p2pRole === 'client_p1' || state.p2pRole === 'spectator') {
    if (state.conn && state.conn.open) {
      safeP2PSend(state.conn, { t: 'move_slot', act: action });
    }
    return;
  }
  // Authoritative Host (host or spec_host) performs slot swap!
  if (action === 'p1_to_spec') {
    if (state.p2pRole === 'host') {
      // Host moves itself from 1P -> Spectator Host!
      const prevGuestConn = state.conn;
      const prevGuestFast = state.fastConn;
      state.conn = null; state.fastConn = null;
      state.p2pRole = 'spec_host';
      state.p2pHostReady = false;
      state.p1Conn = null; state.p1FastConn = null;
      state.specP1Name = '1P 대기 중...';
      if (prevGuestConn && prevGuestConn.open) {
        prevGuestConn._playerSlot = 2;
        state.p2Conn = prevGuestConn;
        state.p2FastConn = prevGuestFast;
        state.specP2Name = state.p2pRemoteName || '2P';
      }
      document.getElementById('touchControls')?.classList.add('hidden');
      document.getElementById('spectatorHudBar')?.classList.remove('hidden');
      setSpectatorCamMode('tv');
      broadcastSpecList();
      updateSpecRoomPill();
      updateP2PReadyUI();
      showCallout('📺 방장이 관전석으로 이동했습니다! (1P 자리 비어 있음)', 'bg-fuchsia-950/95 border-fuchsia-400 text-fuchsia-200');
    } else if (state.p2pRole === 'spec_host' && state.p1Conn && state.p1Conn.open) {
      // Move remote 1P player -> Spectator!
      const movedC = state.p1Conn;
      state.p1Conn = null; state.p1FastConn = null;
      state.p2pHostReady = false;
      state.specP1Name = '1P 대기 중...';
      movedC._playerSlot = 0;
      movedC._specInfo = {
        n: (state.p2pHostProfileCache && state.p2pHostProfileCache.n) || '관전자',
        out: (state.p2pHostProfileCache && state.p2pHostProfileCache.out) || 'default',
        hr: (state.p2pHostProfileCache && state.p2pHostProfileCache.hr) || 'twoblock',
        fem: Boolean(state.p2pHostProfileCache && state.p2pHostProfileCache.fem),
      };
      state.p2pHostProfileCache = null;
      if (!state.specConns.includes(movedC)) state.specConns.push(movedC);
      safeP2PSend(movedC, { t: 'role_assign', slot: 'spec', wp: state.winPoints || 11 });
      broadcastSpecList();
      sendSpecInitTo(movedC);
      updateSpecRoomPill();
      updateP2PReadyUI();
    }
  } else if (action === 'p2_to_spec') {
    const movedC = (state.p2pRole === 'spec_host') ? state.p2Conn : state.conn;
    if (movedC && movedC.open) {
      if (state.p2pRole === 'spec_host') { state.p2Conn = null; state.p2FastConn = null; }
      else { state.conn = null; state.fastConn = null; }
      state.p2pGuestReady = false;
      state.specP2Name = '2P 대기 중...';
      state.p2pRemoteName = '';
      movedC._playerSlot = 0;
      movedC._specInfo = {
        n: (state.p2pGuestProfileCache && state.p2pGuestProfileCache.n) || '관전자',
        out: (state.p2pGuestProfileCache && state.p2pGuestProfileCache.out) || 'default',
        hr: (state.p2pGuestProfileCache && state.p2pGuestProfileCache.hr) || 'twoblock',
        fem: Boolean(state.p2pGuestProfileCache && state.p2pGuestProfileCache.fem),
      };
      state.p2pGuestProfileCache = null;
      if (!state.specConns.includes(movedC)) state.specConns.push(movedC);
      safeP2PSend(movedC, { t: 'role_assign', slot: 'spec', wp: state.winPoints || 11 });
      broadcastSpecList();
      sendSpecInitTo(movedC);
      updateSpecRoomPill();
      updateP2PReadyUI();
    }
  } else if (action === 'to_player') {
    const specs = Array.isArray(state.spectators) ? state.spectators : [];
    const targetInfo = specs[specIdx];
    if (!targetInfo) return;
    // Case A: Host itself is in spectator seat and clicks ◀ to join 1P!
    if (state.p2pRole === 'spec_host' && targetInfo.isHost && (!state.p1Conn || !state.p1Conn.open)) {
      state.p2pRole = 'host';
      state.conn = state.p2Conn; state.fastConn = state.p2FastConn;
      state.p2Conn = null; state.p2FastConn = null;
      state.p2pHostReady = false;
      document.getElementById('spectatorHudBar')?.classList.add('hidden');
      document.getElementById('touchControls')?.classList.remove('hidden');
      if (state.conn && state.conn.open) sendP2PProfile(state.conn);
      broadcastSpecList();
      updateSpecRoomPill();
      updateP2PReadyUI();
      showCallout('🏸 방장이 1P 경기자로 복귀했습니다!', 'bg-sky-950/95 border-sky-400 text-sky-200');
      return;
    }
    // Case B: Remote spectator moves into an open 1P or 2P slot!
    const remoteIdx = (state.p2pRole === 'spec_host') ? (specIdx - 1) : specIdx;
    const specConn = (state.specConns || []).filter((c) => c && c.open && c._specInfo)[remoteIdx];
    if (!specConn) return;
    const openSlot = (state.p2pRole === 'spec_host' && (!state.p1Conn || !state.p1Conn.open)) ? 1
      : ((state.p2pRole === 'spec_host' && (!state.p2Conn || !state.p2Conn.open)) || (state.p2pRole === 'host' && (!state.conn || !state.conn.open)) ? 2 : 0);
    if (!openSlot) return;
    state.specConns = state.specConns.filter((c) => c !== specConn);
    specConn._playerSlot = openSlot;
    if (state.p2pRole === 'spec_host') {
      if (openSlot === 1) { state.p1Conn = specConn; state.specP1Name = specConn._specInfo.n; }
      else { state.p2Conn = specConn; state.specP2Name = specConn._specInfo.n; }
    } else {
      state.conn = specConn;
      state.p2pRemoteName = specConn._specInfo.n;
    }
    setupConn(specConn);
    safeP2PSend(specConn, { t: 'role_assign', slot: openSlot, wp: state.winPoints || 11 });
    if (state.p2pRole === 'host') sendP2PProfile(specConn);
    broadcastSpecList();
    updateSpecRoomPill();
    updateP2PReadyUI();
  }
}

function launchP2PCountdown() {
  if(recovery||state._p2pCountingDown||state.phase!=='readyWait')return;lastPulse=Date.now();
  if(rankingRoom && !state.conn?.open)return;
  beginResultCycle();
  clearP2PCountdown();
  applyCourtTheme('green');
  state._p2pCountingDown = true;
  document.body.classList.remove('in-menu');
  document.getElementById('menuModal')?.classList.add('hidden');
  document.getElementById('p2pReadyModal')?.classList.add('hidden');
  if (state.p2pRole === 'guest' || state.p2pRole === 'client_p1' || state.p2pRole === 'host') {
    document.getElementById('spectatorHudBar')?.classList.add('hidden');
    document.getElementById('touchControls')?.classList.remove('hidden');
  }
  if (p1.root) p1.root.visible = true;
  if (p2.root) p2.root.visible = true;
  if (p1.groundRing) p1.groundRing.visible = true;
  if (p2.groundRing) p2.groundRing.visible = true;
  if (shuttleMesh) shuttleMesh.visible = true;
  setLobbyShowcaseAtmosphere(false);
  if (typeof showroomPodium !== 'undefined') showroomPodium.visible = false;
  if (typeof shuttleMachine !== 'undefined' && shuttleMachine.group) shuttleMachine.group.visible = false;
  if (typeof footworkPad !== 'undefined') footworkPad.visible = false;
  if (typeof shotTargetZone !== 'undefined') shotTargetZone.visible = false;
  if (typeof homePosPad !== 'undefined') homePosPad.visible = false;
  document.getElementById('mainScoreboard')?.classList.remove('hidden');
  document.getElementById('topRightHudBar')?.classList.remove('hidden');
  document.getElementById('resultModal')?.classList.add('hidden');
  state._p2pRelGraceUntil = performance.now() + 3500;
  state.p1Score = 0; state.p2Score = 0;
  state.p1Sets = 0; state.p2Sets = 0;
  state.server = 1; state.rallyCount = 0; state.bestRally = 0;
  state.p1Challenges = 2; state.p2Challenges = 2;
  state.perfectCount = 0; state.smashWinners = 0; state.maxSpeedKmh = 0;
  p1.stamina = 100; p2.stamina = 100;
  p1.emote = null; p2.emote = null;
  state.shuttleTrail = [];
  resetServePosition();
  state.phase = 'readyWait';
  updateHud();
  audio.playScore(true);
  showCallout('⏱️ 3', 'bg-amber-400 border-slate-950 text-slate-950');
  _p2pCdTimers.push(setTimeout(() => {
    if (state.mode !== 'p2p' || state.phase !== 'readyWait') return;
    audio.playScore(true);
    showCallout('⏱️ 2', 'bg-amber-400 border-slate-950 text-slate-950');
  }, 650));
  _p2pCdTimers.push(setTimeout(() => {
    if (state.mode !== 'p2p' || state.phase !== 'readyWait') return;
    audio.playScore(true);
    showCallout('⏱️ 1', 'bg-emerald-400 border-slate-950 text-slate-950');
  }, 1300));
  _p2pCdTimers.push(setTimeout(() => {
    if (state.mode !== 'p2p' || state.phase !== 'readyWait') return;
    state._p2pCountingDown = false;
    state.phase = 'serve';
    updateSpecRoomPill();
    state.serveClock = 8.0;
    state.serveWarnSec = 4;
    state.p2pSendTimer = 0.040;
    updateHud();
    audio.playWin();
    showCallout('🏸 LOVE ALL, PLAY! (0:0 경기 시작)', 'bg-amber-950/95 border-amber-400 text-amber-200');
  }, 1950));
}

// Single-host two-player rooms. Keep the score; replay the interrupted rally.
let rankingRoom=null, recovery=null, lastPulse=0, liveRoom=0;
const activeDuel=()=>state.mode==='p2p' && ['host','guest'].includes(state.p2pRole) && (['serve','rally','pointPause'].includes(state.phase)||state._p2pCountingDown);
window.hcMatch={
  opened(code){return !!state.peer?.open && state.isRoomHost && code===state.p2pRoomCode;},
  host(id,ready,connected){initP2P('host','',0,{id,ready,connected});},
  join(id,code,connected){initP2P('guest',code,0,{id,connected});},
  cancel(){if(rankingRoom){document.getElementById('p2pReadyModal')?.classList.add('hidden'); executeReturnToLobbyHome();}}
};
function rankLinked(){
  const fn=rankingRoom?.connected;
  if(fn){rankingRoom.connected=null;fn();}
}
// Leaving a live ranked match is a loss for the player who leaves. Lost connections still void the match.
function forfeitRanked(){
  if(recovery||state.resultHandled||!window.hcIsRanked?.()||!activeDuel()||state._p2pCountingDown)return false;
  state.resultHandled=true;
  window.dispatchEvent(new CustomEvent('highclear:result',{detail:{cycle:state.resultCycle,didWin:false,mode:'p2p',story:false}}));
  return true;
}
function leaveDuel(){
  const live=activeDuel(),forfeit=forfeitRanked();
  if(live)safeP2PSend(state.conn,{t:'hc-leave',forfeit});
  return forfeit;
}
function winByForfeit(){
  if(recovery)clearRecovery();
  state.phase='matchOver';
  audio.playWin();
  showResultModal(getLocalControlledPlayer().id);
  document.getElementById('resultSub').textContent='상대가 경기를 떠나 기권승으로 처리됐어요.';
}
// The host's browser runs the match, so a hidden host tab freezes both players.
const HOST_AWAY_MS=15000;
let _hostAwayTimer=null;
document.addEventListener('visibilitychange',()=>{
  clearTimeout(_hostAwayTimer);
  if(!document.hidden||state.p2pRole!=='host'||!activeDuel())return;
  safeP2PSend(state.conn,{t:'hc-away'});
  _hostAwayTimer=setTimeout(()=>{
    if(!document.hidden||!activeDuel())return;
    const lost=leaveDuel();
    setTimeout(()=>{
      executeReturnToLobbyHome();
      showCallout(lost?'자리를 비워 기권 처리됐어요':'자리를 비워 경기가 종료됐어요','bg-rose-950 text-white');
    },200);
  },HOST_AWAY_MS);
});
function endInterrupted(){
  if(!recovery&&!activeDuel())return;
  document.getElementById('p2pReadyModal')?.classList.add('hidden');
  executeReturnToLobbyHome();
  showCallout('연결 종료 · 무효 경기 (점수 변동 없음)','bg-rose-950 text-white');
}
function clearRecovery(){
  const r=recovery;recovery=null;
  if(r){clearInterval(r.timer);if(r.pending && r.pending!==state.conn)try{r.pending.close()}catch{}}
  state.paused=false;lastPulse=Date.now();
  document.getElementById('hcRecovery')?.remove();
}
function showRecovery(){
  if(!recovery)return;
  let el=document.getElementById('hcRecovery');
  if(!el){
    el=document.createElement('div');el.id='hcRecovery';
    el.style.cssText='position:fixed;top:27%;left:50%;transform:translateX(-50%);background:#102344f5;padding:16px 20px;border:1px solid #38bdf8;border-radius:16px;color:white;text-align:center;z-index:9999;font-weight:700;min-width:260px;white-space:pre-line;pointer-events:none';
    document.body.append(el);
  }
  el.textContent='연결 복구 중 · '+Math.max(0,Math.ceil((recovery.until-Date.now())/1000))+'초\n점수 유지 · 복귀 시 다시 서브';
}
function loseLink(conn){
  if(recovery||!activeDuel()||state.conn!==conn||!conn)return;
  clearP2PCountdown();
  const r=recovery={until:Date.now()+30000,old:conn,next:Date.now()+1000};
  state.paused=true;state.resetDuelInputs?.();showRecovery();
  conn._obsolete=true;
  if(state.fastConn){state.fastConn._obsolete=true;try{state.fastConn.close()}catch{}state.fastConn=null;}
  try{conn.close()}catch{}
  r.timer=setInterval(()=>{
    if(recovery!==r)return;
    const now=Date.now();if(now>=r.until)return endInterrupted();
    showRecovery();
    if(state.p2pRole!=='guest'||now<r.next||!state.peer||state.peer.destroyed)return;
    r.next=now+5000;
    try{
      if(r.pending)r.pending.close();
      if(state.peer.disconnected){state.peer.reconnect();return;}
      const c=state.peer.connect(r.old.peer,{label:'hc-resume',reliable:true,metadata:{key:r.old._resume}});
      r.pending=c;
      c.on('data',m=>{
        if(recovery!==r||r.pending!==c||m?.t!=='hc-snapshot')return;
        state.conn=c;c._resume=r.old._resume;
        setupConn(c);
        [state.p1Score,state.p2Score,state.p1Sets,state.p2Sets,state.server,state.bestRally,p1.stamina,p2.stamina]=m.score;
        state._guestSnap=null;state._guestLocalHitHold=0;
        finishRecovery();safeP2PSend(c,{t:'hc-ok'});
      });
    }catch{}
  },500);
}
function finishRecovery(){
  clearRecovery();resetServePosition();state.p2pSendTimer=0.04;
  updateHud();showCallout('연결 복구 완료 · 다시 서브','bg-emerald-950 text-white');
}
function acceptReturn(c){
  if(c.label!=='hc-resume')return false;
  const old=state.conn;
  if(state.p2pRole!=='host'||!old||old.peer!==c.peer||!old._resume||old._resume!==c.metadata?.key||(!activeDuel()&&!recovery)){
    c.on('open',()=>c.close());return true;
  }
  if(!recovery)loseLink(old);
  const r=recovery;if(!r)return true;
  if(r.pending)try{r.pending.close()}catch{}
  r.pending=c;
  c.on('open',()=>{
    if(recovery!==r||r.pending!==c)return c.close();
    safeP2PSend(c,{t:'hc-snapshot',score:[state.p1Score,state.p2Score,state.p1Sets,state.p2Sets,state.server,state.bestRally,p1.stamina,p2.stamina]});
  });
  c.on('data',m=>{
    if(m?.t!=='hc-ok'||recovery!==r||r.pending!==c)return;
    c._memberId=old._memberId;c._playerSlot=2;c._resume=old._resume;
    state.conn=c;setupConn(c);
    const member=state.lobbyMembers?.find(v=>v.id===c._memberId);
    if(member){member._conn=c;member._fastConn=null;}
    finishRecovery();
  });
  return true;
}
setInterval(()=>{
  if(recovery||!activeDuel()||!state.conn){lastPulse=Date.now();return;}
  if(!lastPulse)lastPulse=Date.now();
  if(!state.conn.open||Date.now()-lastPulse>8000)return loseLink(state.conn);
  safeP2PSend(state.conn,{t:'hc-pulse'});
},1500);

const NET_BLOCKED='방은 찾았지만 두 기기의 통신망이 서로 연결을 막고 있어요. 두 기기를 같은 와이파이에 연결해 보세요.';
function initP2P(role, code, retryCount=0, rank=null){
  if(!window.hcOnline474?.())return;
  firstMinute.stop(); closeLessonMenu();
  if(rank&&!String(rank.id).startsWith('casual-')&&!window.currentUserData)return;
  const statusEl = document.getElementById('p2pStatus');
  if (typeof window.Peer !== 'function') {
    statusEl.textContent = '네트워크 문제로 온라인 서버를 불러오지 못했습니다. 새로고침해 주세요.';
    return;
  }
  cleanupP2P();
  rankingRoom=rank; const epoch=liveRoom;
  let opened475=false,done475=false;
  const manual475=!rank && (role==='guest'||role==='spectator');
  function arm475(fn,ms){
    clearTimeout(_p2pConnectTimeout);
    _p2pConnectTimeout=setTimeout(()=>{if(epoch===liveRoom)fn()},ms);
  }
  function fail475(reason){
    if(epoch!==liveRoom||done475||!manual475)return;
    done475=true;
    cleanupP2P();
    const ticket=liveRoom;
    if(retryCount<1 && window.navigator?.onLine!==false){
      statusEl.textContent=reason+' 같은 방에 자동 재시도 중 (1/1)…';
      _p2pConnectTimeout=setTimeout(()=>{
        if(liveRoom===ticket)initP2P(role,code,1);
      },1100);
    }else{
      statusEl.textContent=window.navigator?.onLine===false?'인터넷 연결을 확인하고 다시 참가해 주세요.':reason+' 방 번호를 확인하거나 Wi-Fi와 모바일 데이터를 바꿔 다시 참가해 주세요.';
    }
  }
  function connect475(options){
    let c;
    try{c=state.peer.connect(prefix+code,options)}catch{}
    if(!c){if(manual475)fail475('연결을 시작하지 못했어요.');return null}
    if(manual475){
      c.on('error',()=>fail475(NET_BLOCKED));
      c.on('close',()=>fail475('입장 중 연결이 끊겼어요.'));
      c.on('open',()=>{
        if(epoch!==liveRoom)return;
        done475=true;
      });
    }
    return c;
  }
  state.mode = 'p2p';
  state.p2pRole = role;
  const prefix = ROOM_PREFIX;
  if (role === 'host' || role === 'spec_host') {
    const isSpecHost = (role === 'spec_host');
    const roomCode = String(crypto.getRandomValues(new Uint32Array(1))[0] % (9 * 10 ** (CODE_LEN - 1)) + 10 ** (CODE_LEN - 1));
    state.p2pRoomCode = roomCode;
    document.getElementById('roomCodeBox').classList.add('hidden');
    document.getElementById('roomCodeDisplay').textContent = roomCode;
    statusEl.textContent = isSpecHost ? '📺 대회 중계방 생성 중...' : '방 생성 중...';
    state.peer = new window.Peer(prefix + roomCode, P2P_PEER_OPTS);
    if(!rank)arm475(()=>{
      cleanupP2P();statusEl.textContent='방 생성 시간이 초과됐어요. 네트워크를 확인하고 다시 만들어 주세요.';
    },14000);
    state.peer.on('open', () => {
    if(epoch===liveRoom&&opened475)statusEl.textContent=`방 ${roomCode} 열려 있음 · 친구를 기다리는 중`;
    if(epoch!==liveRoom||opened475)return;
      opened475=true;
      clearTimeout(_p2pConnectTimeout);_p2pConnectTimeout=null;
      document.getElementById('roomCodeBox').classList.remove('hidden');
      if (isSpecHost) {
        statusEl.textContent = `📺 중계방 ${roomCode} 오픈! 1P·2P 선수가 코드로 입장하면 경기가 시작됩니다.`;
        state.mode = 'p2p';
        state.paused = false;
        state.phase = 'readyWait';
        state.p2pHostReady = false; state.p2pGuestReady = false;
        state.specP1Name = '1P 대기 중...'; state.specP2Name = '2P 대기 중...';
        document.body.classList.remove('in-menu');
        document.getElementById('menuModal')?.classList.add('hidden');
        document.getElementById('p2pReadyModal')?.classList.remove('hidden');
        updateP2PReadyUI();
        document.getElementById('touchControls')?.classList.add('hidden');
        document.getElementById('spectatorHudBar')?.classList.remove('hidden');
        setSpectatorCamMode('tv');
        broadcastSpecList();
        updateSpecRoomPill();
        if (p1.root) p1.root.visible = true;
        if (p2.root) p2.root.visible = true;
        if (shuttleMesh) shuttleMesh.visible = true;
        updateHud();
        showCallout(`📺 대회 중계방 [${roomCode}] 오픈! 선수 2명 입장 대기 중`, 'bg-fuchsia-950/95 border-fuchsia-400 text-fuchsia-200');
      } else {
        statusEl.textContent = `방 ${roomCode} 생성 완료! 로비에서 경기자·관전자를 배치하세요.`;
        state.isRoomHost = true;
        state.myLobbyId = 'host';
        state.mode = 'p2p';
        state.paused = false;
        state.phase = 'readyWait';
        state.p2pRole = 'spec_host';
        state.p2pHostReady = false; state.p2pGuestReady = false;
        state.p2pRemoteName = '';
        state.lobbyMembers = [{
          id: 'host', name: getDisplayNickname(), slot: isSpecHost ? 'spec' : 'p1', ready: false, isHost: true,
          profile: buildLocalP2PProfilePayload(), _conn: null,
        }];
        document.body.classList.remove('in-menu');
        document.getElementById('menuModal')?.classList.add('hidden');
        document.getElementById('p2pReadyModal')?.classList.remove('hidden');
        document.getElementById('p2pPingPill')?.classList.remove('hidden');
        if (p1.root) p1.root.visible = true;
        if (p2.root) p2.root.visible = true;
        if (shuttleMesh) shuttleMesh.visible = true;
        applyHostLobbyLayoutAndSync();
        if(rank)rank.ready(roomCode);
        showCallout(`🏠 방 [${roomCode}] 생성! 친구가 들어오면 준비를 눌러 주세요`, 'bg-sky-950/95 border-sky-400 text-sky-200');
      }
    });
    state.peer.on('connection', (conn) => {
    if(epoch!==liveRoom)return;
      if(acceptReturn(conn))return;
      if(rank && conn.label!=='fast' && (conn.metadata?.rank!==rank.id || state.lobbyMembers.length>=2)){
        conn.on('open',()=>conn.close());return;
      }
      // STRICT MATCH-STARTED ROOM LOCK: Once the match has started, NO new players or spectators can enter!
      if (conn.label !== 'fast' && isP2PMatchLocked()) {
        conn.on('open', () => {
          safeP2PSend(conn, { t: 'full', msg: '이미 경기가 시작된 방입니다! 경기 중에는 입장할 수 없습니다.' });
          setTimeout(() => { try { conn.close(); } catch (_) {} }, 250);
        });
        return;
      }
      // Accept Tournament Broadcast Spectators (up to 4) before match starts!
      if (conn.label === 'spec') {
        if ((state.specConns || []).length >= 4) {
          conn.on('open', () => {
            safeP2PSend(conn, { t: 'full', msg: '관전석(최대 4명)이 가득 찼습니다.' });
            setTimeout(() => { try { conn.close(); } catch (_) {} }, 250);
          });
          return;
        }
        state.specConns.push(conn);
        conn.on('data', (sMsg) => {
          if (!sMsg || typeof sMsg !== 'object') return;
          if (sMsg.t === 'spec_hi') {
            conn._specInfo = {
              n: String(sMsg.n || '관전자').trim().slice(0, 10),
              out: String(sMsg.out || 'default'),
              hr: String(sMsg.hr || 'twoblock'),
              fem: Boolean(sMsg.fem),
            };
            broadcastSpecList();
            sendSpecInitTo(conn);
            showCallout(`📺 ${conn._specInfo.n}님이 스탠드에서 관전을 시작했습니다!`, 'bg-fuchsia-950/95 border-fuchsia-400 text-fuchsia-200');
          } else if (sMsg.t === 'move_slot' && sMsg.act === 'to_player' && !isP2PMatchLocked()) {
            const idxS = (state.specConns || []).filter((c) => c && c.open && c._specInfo).indexOf(conn);
            if (idxS >= 0) requestMoveSlot('to_player', (state.p2pRole === 'spec_host' ? idxS + 1 : idxS));
          } else if (sMsg.t === 'pg') {
            safeP2PSend(conn, { t: 'po', ts: sMsg.ts });
          }
        });
        conn.on('close', () => {
          state.specConns = (state.specConns || []).filter((c) => c !== conn);
          broadcastSpecList();
        });
        return;
      }
      // Accept secondary UDP-style unreliable 'fast' channel for EVERY lobby member (ZERO TCP Head-of-Line Blocking!)
      if (conn.label === 'fast') {
        const lm = (state.lobbyMembers || []).find((m) => m._conn && m._conn.peer === conn.peer);
        if (lm) {
          lm._fastConn = conn;
          conn._memberId = lm.id;
          conn._playerSlot = lm.slot === 'p1' ? 1 : (lm.slot === 'p2' ? 2 : 0);
          setupConn(conn);
          if (state.p2pRole === 'host' && state.conn && state.conn.peer === conn.peer) state.fastConn = conn;
          else if (state.p2pRole === 'spec_host') {
            if (state.p1Conn && state.p1Conn.peer === conn.peer) state.p1FastConn = conn;
            else if (state.p2Conn && state.p2Conn.peer === conn.peer) state.p2FastConn = conn;
          }
          return;
        }
        if (state.conn && state.conn.peer === conn.peer) {
          state.fastConn = conn;
          setupConn(conn);
        } else {
          try { conn.close(); } catch (_) {}
        }
        return;
      }
      // Unified 3-Column Lobby Entry: Every joining friend starts in CENTER LOBBY ('lobby')!
      if (state.isRoomHost) {
        if ((state.lobbyMembers || []).length >= 6) {
          conn.on('open', () => {
            safeP2PSend(conn, { t: 'full', msg: '방 인원(최대 6명)이 가득 찼습니다!' });
            setTimeout(() => { try { conn.close(); } catch (_) {} }, 250);
          });
          return;
        }
        const newId = 'm_' + Math.random().toString(36).slice(2, 7);
        conn._memberId = newId;
        const newMember = { id: newId, name: '입장 중...', slot: 'lobby', ready: false, isHost: false, profile: null, _conn: conn };
        state.lobbyMembers.push(newMember);
        if(!rank){
          const pending475=setTimeout(()=>{
            if(epoch!==liveRoom||conn.open||conn._obsolete||state.phase!=='readyWait')return;
            conn._obsolete=true;
            state.lobbyMembers=state.lobbyMembers.filter(x=>x!==newMember);
            try{conn.close()}catch{}
            applyHostLobbyLayoutAndSync();
          },13000);
          conn.on('open',()=>clearTimeout(pending475));
          conn.on('close',()=>clearTimeout(pending475));
        }
        setupConn(conn);
        conn.on('close', () => {
        if(epoch!==liveRoom||conn._obsolete)return;
        if(rank && state.phase==='readyWait'&&!state._p2pCountingDown){executeReturnToLobbyHome();return;}
          state.lobbyMembers = (state.lobbyMembers || []).filter((m) => m.id !== newId);
          if (state.phase === 'readyWait') applyHostLobbyLayoutAndSync();
        });
        const onMemOpen = () => {
        if(epoch!==liveRoom||conn._obsolete)return;
          const seat = ['p1', 'p2'].find((slot) => !state.lobbyMembers.some((m) => m.slot === slot));
          if (seat && newMember.slot === 'lobby' && state.phase === 'readyWait') newMember.slot = seat;
          applyHostLobbyLayoutAndSync();
          setTimeout(() => { if (state.isRoomHost && state.phase === 'readyWait') applyHostLobbyLayoutAndSync(); }, 350);
        };
        conn.on('open', onMemOpen);
        if (conn.open) onMemOpen();
        return;
      }
    });
    state.peer.on('disconnected', () => {
    if(epoch!==liveRoom)return;
      if (state.peer && !state.peer.destroyed) {
        statusEl.textContent = '시그널링 서버 재연결 중...';
        try { state.peer.reconnect(); } catch (_) {}
      }
    });
    state.peer.on('error', (err) => {
    if(epoch!==liveRoom)return;
      if(opened475)return;
      if (err && err.type === 'unavailable-id' && retryCount < 5) {
        statusEl.textContent = '방 코드가 겹쳐 새 번호를 발급 중입니다...';
      setTimeout(()=>{if(epoch===liveRoom)initP2P(role,'',retryCount+1,rank)},220);
      } else {
        if(!rank)cleanupP2P();
        statusEl.textContent = '연결 오류. 다시 방 만들기를 눌러주세요.';
      }
    });
  } else {
    if (!isRoomCode(code)) { statusEl.textContent = CODE_LEN + '자리 숫자 코드를 입력해주세요.'; return; }
    state.p2pRoomCode = code;
    statusEl.textContent = `${code}번 방에 연결 중... (모바일/와이파이 자동 최적화)`;
    state.peer = new window.Peer(P2P_PEER_OPTS);
    if(manual475)arm475(()=>fail475(opened475?NET_BLOCKED:'연결 서버 응답이 늦어요.'),12000);
    state.peer.on('open', () => {
      if(epoch!==liveRoom||opened475)return;
      opened475=true;
      statusEl.textContent=code+'번 방과 연결 중…'+(retryCount?' (재시도 1/1)':'');
      if (role === 'spectator') {
        const conn = connect475({ label: 'spec', reliable: true });if(!conn)return;
        state.conn = conn; setupConn(conn);
        conn.on('open', () => {
          if(epoch!==liveRoom)return;
          if (_p2pConnectTimeout) { clearTimeout(_p2pConnectTimeout); _p2pConnectTimeout = null; }
          safeP2PSend(conn, {
            t: 'spec_hi',
            n: getDisplayNickname(),
            out: getActiveP2POutfitId(),
            hr: userProfile.equippedHair || (userProfile.isFemale ? 'ponytail' : 'twoblock'),
            fem: Boolean(userProfile.isFemale),
          });
          statusEl.textContent = '📺 관전 중계 연결 완료!';
        });
        return;
      }
      const resumeKey=crypto.randomUUID();
      const conn=connect475({label:'rel',reliable:true,metadata:{key:resumeKey,rank:rank?.id||''}});if(!conn)return;
      conn._resume=resumeKey;
      state.conn = conn; setupConn(conn);
      conn.on('open', () => {
        if(epoch!==liveRoom)return;
        if (_p2pConnectTimeout) { clearTimeout(_p2pConnectTimeout); _p2pConnectTimeout = null; }
        if(manual475)arm475(()=>{
          if(state.conn!==conn)return;
          cleanupP2P();statusEl.textContent='대기실 응답이 늦어요. 다시 참가해 주세요.';
        },7000);
        sendP2PProfile(conn);
        statusEl.textContent = '방 입장 확인 중...';
        // Open secondary UDP-style 'fast' channel 600ms after 'rel' stabilizes (avoids mobile dual-ICE collision!)
        setTimeout(() => {
          if(epoch!==liveRoom||state.conn!==conn||recovery)return;
          if (state.mode !== 'p2p' || !state.peer || state.peer.destroyed || !state.conn || !state.conn.open) return;
          try {
            const fConn = state.peer.connect(prefix + code, { label: 'fast', reliable: false });
            state.fastConn = fConn; setupConn(fConn);
          } catch (_) {}
        }, 600);
      });
    });
    state.peer.on('disconnected', () => {
    if(epoch!==liveRoom)return;
      if (state.peer && !state.peer.destroyed) {
        try { state.peer.reconnect(); } catch (_) {}
      }
    });
    state.peer.on('error', (err) => {
    if(epoch!==liveRoom||done475)return;
      if(manual475)return fail475(err?.type==='peer-unavailable'?code+'번 방을 찾지 못했어요.':'연결 서버 오류입니다.');
      statusEl.textContent = (err && err.type === 'peer-unavailable')
        ? `${code}번 방을 찾을 수 없습니다. 친구가 방을 열어뒀는지 확인해 주세요.`
        : '연결에 실패했습니다. 잠시 후 다시 시도해 주세요.';
    });
  }
}

const BUILD = new URL(import.meta.url).searchParams.get('v') || ''; // the ?v= this page loaded, so both phones can tell if one is stale
function sendP2PProfile(conn) {
  safeP2PSend(conn, {
    t: 'hi', v: BUILD,
    n: getDisplayNickname(),
    r: getRankTier(userProfile.wins),
    fem: Boolean(userProfile.isFemale),
    ch: normalizeCharId(userProfile.charId, userProfile.isFemale),
    rk: getActiveP2PRacketId(),
    out: getActiveP2POutfitId(),
    sh: userProfile.equippedShoe || 'default',
    ac: userProfile.equippedAcc || 'no_band',
    sl: userProfile.equippedSleeve || 'none',
    lg: userProfile.equippedLegSleeve || 'none',
    wr: userProfile.equippedWrist || 'none',
    st: userProfile.equippedStencil || 'none',
    gr: userProfile.equippedGrip || 'default',
    hr: userProfile.equippedHair || (userProfile.isFemale ? 'ponytail' : 'twoblock'),
    sk: userProfile.skinColor || 'orig',
    hc: userProfile.hairColor || 'orig',
    hd: userProfile.handedness || 'right',
    wp: userProfile.winPoints || state.winPoints || 11,
    fx: userProfile.fxSkin || 'default', tl: userProfile.equippedTitle || 'rookie',
  });
}

function setupConn(conn) {
  const epoch=liveRoom;
  if(conn.metadata?.key)conn._resume=conn.metadata.key;
  conn.on('close',()=>{
    if(epoch!==liveRoom||conn._obsolete||state.conn!==conn)return;
    if(activeDuel())loseLink(conn);
    else if(state.phase==='readyWait'&&rankingRoom)executeReturnToLobbyHome();
  });
  conn.on('data', (msg) => {
    if (!msg || typeof msg !== 'object') return;
    if(epoch!==liveRoom||conn._obsolete)return;
    if(conn===state.conn)lastPulse=Date.now();
    if(msg.t==='hc-pulse'||isRepeatedHit(conn,msg))return;
    if(msg.t==='hc-leave'&&conn===state.conn){
      if(msg.forfeit===true&&window.hcIsRanked?.()&&activeDuel()&&!state._p2pCountingDown)winByForfeit();
      else endInterrupted();
      return;
    }
    if(msg.t==='hc-away'&&conn===state.conn){showCallout('상대가 잠시 자리를 비웠어요 · 15초 뒤 종료','bg-slate-900/95 border-amber-400 text-amber-200');return;}
    if(recovery)return;
    if (msg.t === 'full') {
      if (_p2pConnectTimeout) { clearTimeout(_p2pConnectTimeout); _p2pConnectTimeout = null; }
      cleanupP2P();
      state.phase = 'menu';
      document.getElementById('menuModal')?.classList.remove('hidden');
      showLobbyScreen('p2p');
      const st = document.getElementById('p2pStatus');
      if (st) st.textContent = msg.msg || '이미 2명이 경기 중인 방입니다. 새 방을 만들어 주세요!';
      return;
    }
    if (msg.t === 'lobby_move' && state.isRoomHost && !isP2PMatchLocked()) {
      if (conn._memberId && msg.id === conn._memberId) {
        hostMoveMember(conn._memberId, msg.dir);
      }
      return;
    }
    if (msg.t === 'lobby_sync' && !state.isRoomHost) {
      if(conn===state.conn){clearTimeout(_p2pConnectTimeout);_p2pConnectTimeout=null;}
      if (msg.code) state.p2pRoomCode = msg.code;
      state.lobbyMembers = Array.isArray(msg.members) ? msg.members : [];
      state.p2pHostReady = Boolean(msg.p1Ready);
      state.p2pGuestReady = Boolean(msg.p2Ready);
      if (Array.isArray(msg.specs)) syncSpectatorCrowd(msg.specs);
      if (!state._p2pCountingDown && (state.phase === 'menu' || state.phase === 'readyWait')) {
        state.mode = 'p2p';
        state.paused = false;
        state.phase = 'readyWait';
        applyCourtTheme('green');
        document.body.classList.remove('in-menu');
        document.getElementById('menuModal')?.classList.add('hidden');
        document.getElementById('p2pReadyModal')?.classList.remove('hidden');
        document.getElementById('p2pPingPill')?.classList.remove('hidden');
        if (p1.root) p1.root.visible = true;
        if (p2.root) p2.root.visible = true;
        if (shuttleMesh) shuttleMesh.visible = true;
      }
      updateP2PReadyUI();
    if(state.p2pRole==='guest')rankLinked();
      updateHud();
      if (msg.p1Ready && msg.p2Ready && !state._p2pCountingDown && (state.phase === 'readyWait' || state.phase === 'menu')) {
        launchP2PCountdown();
      }
      return;
    }
    if (msg.t === 'hi' && (msg.v || '') !== BUILD) showCallout('⚠️ 상대와 게임 버전이 달라요 · 둘 다 새로고침해 주세요', 'bg-amber-950/95 border-amber-400 text-amber-200');
    if (msg.t === 'hi' && state.isRoomHost && conn._memberId) {
      const mObj = (state.lobbyMembers || []).find((m) => m.id === conn._memberId);
      if (mObj) {
        mObj.name = String(msg.n || '친구').trim().slice(0, 10);
        mObj.profile = { ...msg };
        if (mObj.slot === 'p1') state.p2pHostProfileCache = { ...msg };
        if (mObj.slot === 'p2') state.p2pGuestProfileCache = { ...msg };
        applyHostLobbyLayoutAndSync();
      rankLinked();
      }
      return;
    }
    if (msg.t === 'move_slot' && (state.p2pRole === 'host' || state.p2pRole === 'spec_host') && !isP2PMatchLocked()) {
      if(rankingRoom)return;
      if (msg.act === 'p1_to_spec' || msg.act === 'p2_to_spec') {
        requestMoveSlot(msg.act, 0);
      } else if (msg.act === 'to_player') {
        const idxS = (state.specConns || []).filter((c) => c && c.open && c._specInfo).indexOf(conn);
        if (idxS >= 0) requestMoveSlot('to_player', (state.p2pRole === 'spec_host' ? idxS + 1 : idxS));
      }
      return;
    }
    if (msg.t === 'role_assign') {
      if (msg.myId) state.myLobbyId = msg.myId;
      if (msg.slot === 'spec' || msg.slot === 'lobby') {
        state.p2pRole = 'spectator';
        document.getElementById('touchControls')?.classList.add('hidden');
        document.getElementById('spectatorHudBar')?.classList.remove('hidden');
        setSpectatorCamMode('tv');
        updateP2PReadyUI();
        updateHud();
        return;
      }
      if (msg.slot === 1) {
        state.p2pRole = 'client_p1';
      } else {
        state.p2pRole = 'guest';
      }
      applyCourtTheme('green');
      document.getElementById('spectatorHudBar')?.classList.add('hidden');
      document.getElementById('touchControls')?.classList.remove('hidden');
      if (msg.wp === 7 || msg.wp === 11 || msg.wp === 21) state.winPoints = msg.wp;
      const stEl = document.getElementById('p2pStatus');
      if (stEl) stEl.textContent = `${msg.slot}P 선수로 입장했습니다!`;
      if (state.phase === 'menu') startMatch('p2p');
      updateHud();
      if (state.phase === 'readyWait') updateP2PReadyUI();
      return;
    }
    if (msg.t === 'hi' && (state.p2pRole === 'host' || state.p2pRole === 'spec_host') && state.specConns && state.specConns.includes(conn)) {
      conn._specInfo = {
        n: String(msg.n || '관전자').trim().slice(0, 10),
        out: String(msg.out || 'default'),
        hr: String(msg.hr || 'twoblock'),
        fem: Boolean(msg.fem),
      };
      broadcastSpecList();
      sendSpecInitTo(conn);
      return;
    }
    if (msg.t === 'hi' && state.p2pRole === 'spec_host') {
      const slot = conn._playerSlot === 1 ? 1 : 2;
      const targetP = slot === 1 ? p1 : p2;
      const nm = String(msg.n || (slot === 1 ? '1P' : '2P')).trim().slice(0, 10);
      if (slot === 1) { state.p2pHostProfileCache = { ...msg }; state.specP1Name = nm; state.specP1Title = String(msg.tl || 'rookie'); }
      else { state.p2pGuestProfileCache = { ...msg }; state.specP2Name = nm; state.specP2Title = String(msg.tl || 'rookie'); }
      const wantChSpec = normalizeCharId(msg.ch, typeof msg.fem === 'boolean' ? msg.fem : targetP.isFemale);
      const wantMkSpec = getModelKeyFromCharId(wantChSpec, typeof msg.fem === 'boolean' ? msg.fem : targetP.isFemale);
      if (targetP.modelKey !== wantMkSpec || targetP.charId !== wantChSpec) swapPlayerCharacter(targetP, Boolean(CHAR_PRESETS[wantChSpec]?.isFemale ?? msg.fem), wantChSpec);
      if (msg.rk && RACKETS[msg.rk]) applyRacketToPlayer(targetP, msg.rk);
      applyGearSetToPlayer(targetP, {
        charId: wantChSpec,
        outfit: msg.out || 'default',
        shoe: msg.sh || 'default',
        acc: msg.ac || 'no_band',
        sleeve: msg.sl || 'none',
        legsleeve: msg.lg || 'none',
        wrist: msg.wr || 'none', stencil: msg.st || 'none', grip: msg.gr || 'default',
        hair: msg.hr || (targetP.isFemale ? 'ponytail' : 'twoblock'),
        backName: nm,
      });
      if (msg.hd === 'left' || msg.hd === 'right') applyHandednessToPlayer(targetP, msg.hd);
      // Forward profile to the opposite player & all spectators!
      const otherConn = slot === 1 ? state.p2Conn : state.p1Conn;
      if (otherConn && otherConn.open) safeP2PSend(otherConn, msg);
      sendSpecInitTo(null);
      updateSpecRoomPill();
      updateHud();
      return;
    }
    if (msg.t === 'hi') {
      _p2pRxStSeq = 0; _p2pRxInSeq = 0;
      state.p2pRemoteName = String(msg.n || '').trim().slice(0, 10);
      state.p2pRemoteTier = String(msg.r || '').trim().slice(0, 12);
      state.p2pRemoteOutfit = String(msg.out || 'default');
      if (msg.fx) state.p2pPeerFxSkin = String(msg.fx);
          state.p2pRemoteTitle = String(msg.tl || 'rookie');
      const remoteP = state.p2pRole === 'guest' ? p1 : p2;
      const myP = state.p2pRole === 'guest' ? p2 : p1;
      // If Guest hasn't entered the court yet (waiting for Host confirmation), start match now!
      if ((state.p2pRole === 'guest' || state.p2pRole === 'client_p1') && state.phase === 'menu') {
        if (msg.wp === 7 || msg.wp === 11 || msg.wp === 21) state.winPoints = msg.wp;
        const st = document.getElementById('p2pStatus');
        if (st) st.textContent = '연결 성공!';
        startMatch('p2p');
      }
      try {
      const wantRemCh = normalizeCharId(msg.ch, typeof msg.fem === 'boolean' ? msg.fem : remoteP.isFemale);
      const wantRemMk = getModelKeyFromCharId(wantRemCh, typeof msg.fem === 'boolean' ? msg.fem : remoteP.isFemale);
      if (remoteP.modelKey !== wantRemMk || remoteP.charId !== wantRemCh) swapPlayerCharacter(remoteP, Boolean(CHAR_PRESETS[wantRemCh]?.isFemale ?? msg.fem), wantRemCh);
      if (msg.rk && RACKETS[msg.rk]) applyRacketToPlayer(remoteP, msg.rk);
      applyGearSetToPlayer(remoteP, {
        charId: wantRemCh,
        outfit: msg.out || 'default',
        shoe: msg.sh || 'default',
        acc: msg.ac || 'no_band',
        sleeve: msg.sl || 'none',
        legsleeve: msg.lg || 'none',
        wrist: msg.wr || 'none', stencil: msg.st || 'none', grip: msg.gr || 'default',
        hair: msg.hr || (remoteP.isFemale ? 'ponytail' : 'twoblock'),
        skinColor: msg.sk || 'orig',
        hairColor: msg.hc || 'orig',
        backName: state.p2pRemoteName || 'PLAYER',
      });
      if (msg.hd === 'left' || msg.hd === 'right') applyHandednessToPlayer(remoteP, msg.hd);
      // Apply local player's full 7-slot gear + P2P free-pick racket & outfit!
      const myCidP2p = normalizeCharId(userProfile.charId, userProfile.isFemale);
      const myMkP2p = getModelKeyFromCharId(myCidP2p, userProfile.isFemale);
      if (myP.modelKey !== myMkP2p || myP.charId !== myCidP2p) swapPlayerCharacter(myP, Boolean(userProfile.isFemale), myCidP2p);
      applyRacketToPlayer(myP, getActiveP2PRacketId());
      applyGearSetToPlayer(myP, getLocalGearSet(getActiveP2POutfitId()));
      applyHandednessToPlayer(myP, userProfile.handedness || 'right');
      } catch (gearErr) { console.warn('P2P gear sync warn:', gearErr); }
      if (state.p2pRole === 'guest' && (msg.wp === 7 || msg.wp === 11 || msg.wp === 21)) {
        state.winPoints = msg.wp;
      }
      if (state.p2pRole === 'host') {
        state.p2pGuestProfileCache = { ...msg };
        sendSpecInitTo(null);
        broadcastSpecList();
      }
      updateHud();
      if (state.phase === 'readyWait') updateP2PReadyUI();
      return;
    }
    if (msg.t === 'specs' && Array.isArray(msg.list)) {
      syncSpectatorCrowd(msg.list);
      return;
    }
    if (msg.t === 'spec_init' && state.p2pRole === 'spectator') {
      _p2pRxStSeq = 0;
      const applySpecPlayer = (targetP, pData, fallbackName) => {
        if (!pData) return;
        const nm = String(pData.n || fallbackName).trim().slice(0, 10);
        if (targetP.id === 1) { state.specP1Name = nm; state.specP1Title = String(pData.tl || 'rookie'); state.p2pP1FxSkin = String(pData.fx || 'default'); }
        else { state.specP2Name = nm; state.specP2Title = String(pData.tl || 'rookie'); state.p2pP2FxSkin = String(pData.fx || 'default'); }
        const spCh = normalizeCharId(pData.ch, typeof pData.fem === 'boolean' ? pData.fem : targetP.isFemale);
        const spMk = getModelKeyFromCharId(spCh, typeof pData.fem === 'boolean' ? pData.fem : targetP.isFemale);
        if (targetP.modelKey !== spMk || targetP.charId !== spCh) swapPlayerCharacter(targetP, Boolean(CHAR_PRESETS[spCh]?.isFemale ?? pData.fem), spCh);
        if (pData.rk && RACKETS[pData.rk]) applyRacketToPlayer(targetP, pData.rk);
        applyGearSetToPlayer(targetP, {
          charId: spCh,
          outfit: pData.out || 'default',
          shoe: pData.sh || 'default',
          acc: pData.ac || 'no_band',
          sleeve: pData.sl || 'none',
          legsleeve: pData.lg || 'none',
          wrist: pData.wr || 'none', stencil: pData.st || 'none', grip: pData.gr || 'default',
          hair: pData.hr || (targetP.isFemale ? 'ponytail' : 'twoblock'),
          backName: nm,
        });
        if (pData.hd === 'left' || pData.hd === 'right') applyHandednessToPlayer(targetP, pData.hd);
      };
      if (msg.wp === 7 || msg.wp === 11 || msg.wp === 21) state.winPoints = msg.wp;
      if (Array.isArray(msg.sc)) {
        state.p1Score = msg.sc[0] || 0; state.p2Score = msg.sc[1] || 0;
        state.p1Sets = msg.sc[2] || 0; state.p2Sets = msg.sc[3] || 0;
      }
      if (typeof msg.sv === 'number') state.server = msg.sv;
      if (typeof msg.rc === 'number') state.rallyCount = msg.rc;
      if (typeof msg.br === 'number') state.bestRally = msg.br;
      applySpecPlayer(p1, msg.p1, '1P (방장)');
      if (msg.p2) applySpecPlayer(p2, msg.p2, '2P (도전자)');
      else { state.specP2Name = '2P 대기 중...'; state.specP2Title = 'rookie'; }
      if (Array.isArray(msg.specs)) syncSpectatorCrowd(msg.specs);
      // Enter TV Broadcast View immediately!
      state.mode = 'p2p';
      state.paused = false;
      state.phase = (msg.ph && msg.ph !== 'menu') ? msg.ph : 'readyWait';
      document.body.classList.remove('in-menu');
      document.getElementById('menuModal')?.classList.add('hidden');
      if (state.phase === 'readyWait') {
        document.getElementById('p2pReadyModal')?.classList.remove('hidden');
        updateP2PReadyUI();
      } else {
        document.getElementById('p2pReadyModal')?.classList.add('hidden');
      }
      document.getElementById('touchControls')?.classList.add('hidden');
      document.getElementById('spectatorHudBar')?.classList.remove('hidden');
      document.getElementById('p2pPingPill')?.classList.remove('hidden');
      setSpectatorCamMode(state.specCamMode || 'tv');
      if (p1.root) p1.root.visible = true;
      if (p2.root) p2.root.visible = true;
      if (shuttleMesh) shuttleMesh.visible = true;
      updateHud();
      showCallout('📺 대회 중계(관전) 모드로 입장했습니다!', 'bg-fuchsia-950/95 border-fuchsia-400 text-fuchsia-200');
      return;
    }
    if (msg.t === 'rdy') {
      if (msg.fx) state.p2pPeerFxSkin = msg.fx;
      if (state.isRoomHost && conn._memberId) {
        const mR = (state.lobbyMembers || []).find((m) => m.id === conn._memberId);
        if (mR && (mR.slot === 'p1' || mR.slot === 'p2')) {
          mR.ready = Boolean(msg.v);
          applyHostLobbyLayoutAndSync();
          startIfReady();
        }
        return;
      }
      if (state.p2pRole === 'spec_host') {
        const slot = conn._playerSlot === 1 ? 1 : 2;
        if (slot === 1) state.p2pHostReady = Boolean(msg.v);
        else state.p2pGuestReady = Boolean(msg.v);
        const otherConn = slot === 1 ? state.p2Conn : state.p1Conn;
        if (otherConn && otherConn.open) safeP2PSend(otherConn, msg);
        if (state.phase === 'readyWait' && state.p2pHostReady && state.p2pGuestReady && state.p1Conn?.open && state.p2Conn?.open) {
          sendToP2PPlayers({ t: 'go' });
          launchP2PCountdown();
          updateSpecRoomPill();
        }
        return;
      }
      if (state.p2pRole === 'host' || state.p2pRole === 'client_p1') state.p2pGuestReady = Boolean(msg.v);
      else state.p2pHostReady = Boolean(msg.v);
      updateP2PReadyUI();
      if (state.p2pRole === 'host' && state.phase === 'readyWait' && state.p2pHostReady && state.p2pGuestReady) {
        sendToP2PPlayers({ t: 'go' });
        launchP2PCountdown();
      }
      return;
    }
    if (msg.t === 'go' && !state.isRoomHost) {
      state.p2pHostReady = true; state.p2pGuestReady = true;
      if (!state._p2pCountingDown && state.phase !== 'serve' && state.phase !== 'rally') {
        launchP2PCountdown();
      }
      return;
    }
    if (msg.t === 'over' && (state.p2pRole === 'guest' || state.p2pRole === 'client_p1' || state.p2pRole === 'spectator')) {
    if(state.phase==='matchOver' && state.resultHandled)return;
      hcAcceptStats(msg.stats);
      state.p1Sets = msg.s1 || 0; state.p2Sets = msg.s2 || 0;
      if (typeof msg.br === 'number') state.bestRally = msg.br;
      state.phase = 'matchOver';
      audio.playWin(); audio.playCrowdCheer(1.3); spawnConfetti(60);
      showResultModal(msg.w === 2 ? 2 : 1);
      return;
    }
    if (msg.t === 'rematch') {
      if (state.isRoomHost) hostRematch(conn._memberId);
      else if (state.phase === 'matchOver') {
        startMatch('p2p');
        showCallout('🔁 한 판 더! 준비를 눌러 주세요', 'bg-sky-950/95 border-sky-400 text-sky-200');
      }
      return;
    }
    if (msg.t === 'pg') {
      safeP2PSend(conn, { t: 'po', ts: msg.ts });
      return;
    }
    if (msg.t === 'po' && typeof msg.ts === 'number') {
      const ping = Math.max(1, Math.min(1000, performance.now() - msg.ts)); // one slow packet must not shift every prediction
      state.p2pPingMs = Math.round(state.p2pPingMs ? state.p2pPingMs * 0.75 + ping * 0.25 : ping);
      updatePingUI(state.p2pPingMs);
      return;
    }
    if (msg.t === 'em' && msg.e) {
      spawnEmoteBubble(msg.id === 2 ? 2 : 1, String(msg.e).slice(0, 4));
      if (state.p2pRole === 'host') broadcastSpecs(msg);
      return;
    }
    if ((state.p2pRole === 'host' || state.p2pRole === 'spec_host') && msg.t === 'ghit') {
      const hId = (state.p2pRole === 'spec_host' && conn._playerSlot === 1) ? 1 : 2;
      const hPl = hId === 1 ? p1 : p2;
      const oPl = hId === 1 ? p2 : p1;
      const validSrv = Boolean(msg.isSrv) && state.phase === 'serve' && state.server === hId;
      const validRly = !msg.isSrv && state.phase === 'rally' && shuttle.lastHitter !== hId;
      if (validSrv || validRly) {
        correctShuttle(() => { shuttle.x = Number(msg.sx) || 0; shuttle.y = Math.max(0.15, Number(msg.sy) || 1.2); shuttle.z = Number(msg.sz) || -1.5; });
        shuttle.vx = Number(msg.vx) || 0; shuttle.vy = Number(msg.vy) || 4; shuttle.vz = Number(msg.vz) || 8;
        shuttle.inPlay = true; shuttle.lastHitter = hId; shuttle.hitLockTimer = 0.06;
        shuttle.shotStyle = msg.st || 'clear'; shuttle.hitGrade = msg.gr || 'good';
        shuttle.isSmash = Boolean(msg.sm); shuttle.isDrivenClear = Boolean(msg.dc); shuttle.isNetPush = Boolean(msg.np); shuttle.isCounterDrive = Boolean(msg.cd); shuttle.feintReadable = Boolean(msg.fr);
        state.phase = 'rally';
        state.rallyCount = validSrv ? 1 : (state.rallyCount + 1);
      if(validRly){hcContact(hId,shuttle.hitGrade);payForShot(hPl,shuttle.isSmash,shuttle.shotStyle);}
        if (state.rallyCount > state.bestRally) state.bestRally = state.rallyCount;
        state.shuttleTrail = [{ x: shuttle.x, y: shuttle.y, z: shuttle.z }];
        hPl.swingMotion = msg.m || 'fhOverhead'; hPl.swingDuration = msg.d || 0.33; hPl.swingTimer = hPl.swingDuration * (msg.isSrv ? 1 : 1 - contactProg(hPl.swingMotion));
        if (validRly && msg.dv) showRemoteDive(hPl, msg);
        hPl.swingArc = []; hPl.swingArcColor = msg.gr === 'perfect' ? '#facc15' : (msg.col || '#38bdf8');
        hPl.hitTargetPos = { x: shuttle.x, y: shuttle.y, z: shuttle.z };
        oPl.splitStepTimer = 0.22;
        state._p2pFloorGrace = 0; state._p2pFloorGraceDone = false;
        correctShuttle(() => advanceShuttle(Math.min(0.08, oneWay())));
        audio.playShuttleHit(validSrv ? 'serve' : shuttle.shotStyle, shuttle.hitGrade);
        spawnHitFX(shuttle.x, shuttle.y, shuttle.z, msg.col || '#facc15', shuttle.hitGrade, Boolean(msg.pw));
        if (msg.kmh && msg.kmh > 0) {
          const radEl = document.getElementById('speedRadarPill');
          if (radEl) {
            document.getElementById('speedRadarVal').textContent = `${msg.kmh} km/h`;
            document.getElementById('speedRadarSub').textContent = shuttle.shotStyle === 'jumpSmash' ? 'JUMP SMASH' : (shuttle.shotStyle === 'smash' ? 'SMASH SPEED' : 'DRIVE SPEED');
            radEl.style.opacity = '1'; radEl.style.transform = 'scale(1.04)';
            state.speedRadarTimer = 1.65;
          }
        }
        if (msg.lbl) showCallout(msg.lbl, 'bg-rose-950/95 border-rose-400 text-rose-200');
        const _htMir = {
          t: 'ht', sq: ++_p2pTxSeq, id: hId, isSrv: validSrv ? 1 : 0, m: hPl.swingMotion, d: hPl.swingDuration,
          st: shuttle.shotStyle, gr: shuttle.hitGrade, sm: shuttle.isSmash ? 1 : 0, col: msg.col || '#facc15', pw: msg.pw ? 1 : 0,
          sx: shuttle.x, sy: shuttle.y, sz: shuttle.z, vx: shuttle.vx, vy: shuttle.vy, vz: shuttle.vz,
          lbl: msg.lbl || '', kmh: msg.kmh || 0, dv: msg.dv ? 1 : 0,
        };
        broadcastSpecs(_htMir);
        if (state.p2pRole === 'spec_host') {
          sendHit(hId === 1 ? state.p2Conn : state.p1Conn, hId === 1 ? state.p2FastConn : state.p1FastConn, _htMir);
        }
        state.p2pSendTimer = 0.040;
        updateHud();
      }
      return;
    }
    if ((state.p2pRole === 'host' || state.p2pRole === 'spec_host') && msg.t === 'in') {
      const inSlot = (state.p2pRole === 'spec_host' && conn._playerSlot === 1) ? 1 : 2;
      const inPl = inSlot === 1 ? p1 : p2;
      const previous=inSlot===1?(state._p2pRxInSeq1||0):_p2pRxInSeq;
      const newer=!Number.isFinite(msg.sq)||msg.sq>previous;
      if(!newer&&!msg.s&&!msg.j&&!msg.b)return;
      if(newer){
        if(Number.isFinite(msg.sq)){
          if(inSlot===1)state._p2pRxInSeq1=msg.sq;else _p2pRxInSeq=msg.sq;
        }
      inPl.joyInput.x = msg.x || 0; inPl.joyInput.y = msg.y || 0;
      if (state.phase === 'rally' && typeof msg.px === 'number' && typeof msg.pz === 'number') {
        const cpx = Math.max(-PLAYER_MAX_X, Math.min(PLAYER_MAX_X, msg.px));
        const cpz = inSlot === 1
          ? Math.max(PLAYER_MIN_Z, Math.min(PLAYER_MAX_Z, msg.pz))
          : Math.max(-PLAYER_MAX_Z, Math.min(-PLAYER_MIN_Z, msg.pz));
        inPl._netTargetX = cpx;
        inPl._netTargetZ = cpz;
        inPl._netTargetAt = performance.now();
      }
      }
      if (typeof msg.ge === 'number') inPl._p2pServeGaugeErr = Math.max(0, Math.min(1, msg.ge));
      if (msg.b || msg.j) triggerJump(inPl); if (msg.s) attemptHit(inPl, msg.s, typeof msg.ax === 'number' ? msg.ax : null);
    } else if ((state.p2pRole === 'guest' || state.p2pRole === 'client_p1' || state.p2pRole === 'spectator') && msg.t === 'ht') {
      const late = msg.sq < _p2pRxStSeq; // a newer picture of the court is already here: this must not move the shuttle back
      if (!late) _p2pRxStSeq = msg.sq; // snapshots sent before this hit are out of date now
      const hp = msg.id === 2 ? p2 : p1;
      hp.swingMotion = msg.m || 'fhOverhead';
      hp.swingDuration = msg.d || 0.34;
      hp.swingTimer = hp.swingDuration * (msg.isSrv ? 1 : 1 - contactProg(hp.swingMotion));
      if (msg.dv && hp !== getLocalControlledPlayer()) showRemoteDive(hp, msg);
      hp.swingArc = [];
      hp.swingArcColor = msg.gr === 'perfect' ? '#facc15' : (msg.col || '#38bdf8');
      hp.hitTargetPos = { x: msg.sx, y: msg.sy, z: msg.sz };
      shuttle.shotStyle = msg.st || 'clear';
      shuttle.hitGrade = msg.gr || 'good';
      shuttle.feintReadable = Boolean(msg.fr);
      if ((state.p2pRole === 'spectator' || (state.p2pRole === 'guest' && msg.id === 1) || (state.p2pRole === 'client_p1' && msg.id === 2)) && typeof msg.vx === 'number' && !late) {
        state._guestLocalHitHold = 0;
        correctShuttle(() => {
          shuttle.x = msg.sx; shuttle.y = msg.sy; shuttle.z = msg.sz;
          shuttle.vx = msg.vx; shuttle.vy = msg.vy; shuttle.vz = msg.vz; shuttle.isSmash = Boolean(msg.sm);
          advanceShuttle(oneWay());
        });
        if (msg.isSrv && Math.hypot(shuttleLag.x, shuttleLag.z) > 1) shuttleLag.x = shuttleLag.y = shuttleLag.z = 0; // served before we saw the last point end
        state._shDrift = 0;
        shuttle.lastHitter = msg.id || 1; shuttle.hitLockTimer = 0.06; shuttle.inPlay = true;
        shuttle.isSmash = Boolean(msg.sm);
        state.phase = 'rally';
        state.shuttleTrail = [{ x: shuttle.x, y: shuttle.y, z: shuttle.z }];
      }
      audio.playShuttleHit(shuttle.shotStyle, shuttle.hitGrade);
      spawnHitFX(msg.sx, msg.sy, msg.sz, msg.col || '#facc15', shuttle.hitGrade, Boolean(msg.pw));
      if (msg.id === 2) {
        spawnTimingPopup(msg.sx, msg.sy, msg.sz, shuttle.hitGrade);
        if (shuttle.hitGrade === 'perfect') state.perfectCount++;
        if (typeof trackDailyMission === 'function') {
          if (shuttle.shotStyle === 'smash' || shuttle.shotStyle === 'jumpSmash') trackDailyMission('smash', 1);
          if (shuttle.hitGrade === 'perfect') trackDailyMission('perfect', 1);
        }
      }
      if (msg.kmh && msg.kmh > 0) {
        if (msg.kmh > state.maxSpeedKmh) state.maxSpeedKmh = msg.kmh;
        const radEl = document.getElementById('speedRadarPill');
        if (radEl) {
          document.getElementById('speedRadarVal').textContent = `${msg.kmh} km/h`;
          document.getElementById('speedRadarSub').textContent = shuttle.shotStyle === 'jumpSmash' ? 'JUMP SMASH' : (shuttle.shotStyle === 'smash' ? 'SMASH SPEED' : 'DRIVE SPEED');
          radEl.style.opacity = '1'; radEl.style.transform = 'scale(1.04)';
          state.speedRadarTimer = 1.65;
        }
      }
      if (msg.pw && shuttle.hitGrade === 'perfect') {
        state.shakeTimer = 0.16; state.shakePower = 0.16; state.camZoom = 0.85;
        audio.playCrowdCheer(0.85);
      }
      if (msg.lbl) showCallout(msg.lbl, 'bg-sky-950/95 border-sky-400 text-sky-200');
      return;
    } else if ((state.p2pRole === 'guest' || state.p2pRole === 'client_p1' || state.p2pRole === 'spectator') && msg.t === 'pt') {
      audio.playCrowdCheer(0.95); triggerSpectatorCheer();
      const _myWinId = state.p2pRole === 'client_p1' ? 1 : 2;
      audio.playScore(msg.w === _myWinId);
      if (msg.sm) {
        spawnCourtScorch(msg.x || 0, msg.z || 0, true);
        if (state.p2pRole !== "spectator" && msg.w === _myWinId) state.smashWinners++;
      }
      const _guestMythicFx = (msg.fx === 'neon' || msg.fx === 'gold')
        ? msg.fx
        : (msg.w === 2 && (userProfile.fxSkin === 'neon' || userProfile.fxSkin === 'gold') ? userProfile.fxSkin : '');
      if (_guestMythicFx) {
        spawnStoryScorePillar(msg.x || shuttle.x, msg.z || shuttle.z, _guestMythicFx);
      }
      p1.emote = msg.w === 1 ? 'win' : 'lose'; p1.emotePhase = 0;
      p2.emote = msg.w === 2 ? 'win' : 'lose'; p2.emotePhase = 0;
      showCallout(String(msg.r || 'POINT!'), msg.w === _myWinId ? 'bg-sky-950/95 border-sky-400 text-sky-200' : 'bg-rose-950/95 border-rose-400 text-rose-200');
      return;
    } else if ((state.p2pRole === 'guest' || state.p2pRole === 'client_p1' || state.p2pRole === 'spectator') && msg.t === 'st') {
    if(state.phase==='matchOver'&&state.resultHandled)return;
      if (typeof msg.sq === 'number') {
        if (msg.sq < _p2pRxStSeq) return; // Drop stale out-of-order UDP snapshot
        _p2pRxStSeq = msg.sq;
      }
      if (msg.cm) for (const [list, count] of [[msg.p1, 5], [msg.p2, 5], [msg.sh, 6]]) for (let i = 0; i < count; i++) list[i] /= 100;
      state._guestSnap = msg;
      state._guestSnapAt = performance.now();
      // Snapshots sent before the host heard of our own hit or serve would undo it: keep ours, take only the rest.
      const myHitId = state.p2pRole === 'client_p1' ? 1 : 2;
      if (msg.sh[6] === myHitId && msg.ph === 'rally') state._guestLocalHitHold = 0;
      const holdLocalHit = (state._guestLocalHitHold || 0) > 0 && state.phase === 'rally' && (msg.ph === 'rally' || msg.ph === 'serve');
      if (holdLocalHit) msg.ph = 'rally';
      // Snap immediately on phase change (serve reset) to avoid flying across court
      const phaseChanged = state.phase !== msg.ph;
      if ((phaseChanged || !state._p2pCourtRevealed) && (msg.ph === 'serve' || msg.ph === 'rally')) {
        state._p2pCourtRevealed = true;
        state._p2pCountingDown = false;
        document.body.classList.remove('in-menu');
        document.getElementById('menuModal')?.classList.add('hidden');
        document.getElementById('p2pReadyModal')?.classList.add('hidden');
        if (state.p2pRole === 'guest' || state.p2pRole === 'client_p1') {
          document.getElementById('spectatorHudBar')?.classList.add('hidden');
          document.getElementById('touchControls')?.classList.remove('hidden');
        }
        if (p1.root) p1.root.visible = true;
        if (p2.root) p2.root.visible = true;
        if (shuttleMesh) shuttleMesh.visible = true;
      }
      if (phaseChanged && msg.ph === 'serve') {
        correctPlayer(p1, msg.p1[0], msg.p1[2]); p1.y = msg.p1[1];
        correctPlayer(p2, msg.p2[0], msg.p2[2]); p2.y = msg.p2[1];
        correctShuttle(() => { shuttle.x = msg.sh[0]; shuttle.y = msg.sh[1]; shuttle.z = msg.sh[2]; });
        p1.vy = 0; p2.vy = 0; p1.onGround = true; p2.onGround = true;
        p1.emote = null; p2.emote = null; state.shuttleTrail = [];
        clearActions(); p1.swingTimer = 0; p2.swingTimer = 0;
      }
      const isC1Role = state.p2pRole === 'client_p1';
      const isG2Role = state.p2pRole === 'guest';
      p1.stamina = msg.p1[5]; p2.stamina = msg.p2[5];
      if (!isC1Role || msg.ph !== 'rally') { p1.vx = msg.p1[3]; p1.vz = msg.p1[4]; p1.onGround = msg.p1[1] <= 0.02; }
      if (!isG2Role || msg.ph !== 'rally') { p2.vx = msg.p2[3]; p2.vz = msg.p2[4]; p2.onGround = msg.p2[1] <= 0.02; }
      if (!holdLocalHit) {
        const ahead = oneWay();
        const targetShX = msg.sh[0] + (msg.sh[3] || 0) * ahead;
        const targetShY = Math.max(0.06, msg.sh[1] + (msg.sh[4] || 0) * ahead);
        const targetShZ = msg.sh[2] + (msg.sh[5] || 0) * ahead;
        // Between hits both phones fly the same shuttle, so a stray late packet is no reason to move it: only lasting drift is.
        const allowed = 0.35 + Math.hypot(msg.sh[3], msg.sh[4], msg.sh[5]) * 0.05;
        const off = Math.hypot(shuttle.x - targetShX, shuttle.y - targetShY, shuttle.z - targetShZ) > allowed;
        state._shDrift = off ? (state._shDrift || 0) + 1 : 0;
        const ours = msg.sh[6] === myHitId && shuttle.lastHitter === myHitId; // on its way to the host: ours runs ahead, leave it
        if (phaseChanged || msg.ph !== 'rally' || shuttle.lastHitter !== msg.sh[6] || state._shDrift >= (ours ? 45 : 4)) {
          state._shDrift = 0;
          correctShuttle(() => { shuttle.x = targetShX; shuttle.y = targetShY; shuttle.z = targetShZ; });
          shuttle.vx = msg.sh[3]; shuttle.vy = msg.sh[4]; shuttle.vz = msg.sh[5];
        }
        shuttle.lastHitter = msg.sh[6]; if (msg.sh[7]) shuttle.shotStyle = msg.sh[7];
        shuttle.isSmash = Boolean(msg.sm);
      }
      if (typeof msg.clk === 'number') state.serveClock = msg.clk;
      const hudDirty = phaseChanged
        || state.server !== msg.sv
        || state.p1Score !== msg.sc[0] || state.p2Score !== msg.sc[1]
        || state.p1Sets !== msg.sc[2] || state.p2Sets !== msg.sc[3]
        || (typeof msg.rc === 'number' && state.rallyCount !== msg.rc)
        || (typeof msg.br === 'number' && state.bestRally !== msg.br);
      state.p1Score = msg.sc[0]; state.p2Score = msg.sc[1]; state.p1Sets = msg.sc[2]; state.p2Sets = msg.sc[3];
      if (typeof msg.rc === 'number' && !holdLocalHit) state.rallyCount = msg.rc;
      if (typeof msg.br === 'number') state.bestRally = msg.br;
      shuttle.inPlay = (msg.ph === 'rally');
      if (!(state.phase === 'readyWait' && msg.ph === 'readyWait')) state.phase = msg.ph;
      state.server = msg.sv;
      if (hudDirty) updateHud();
    }
  });
}

function getGuestInputVec() {
  let ix = p2.joyInput.x, iy = p2.joyInput.y;
  if (Math.abs(ix) < 0.05 && Math.abs(iy) < 0.05) {
    ix = (p2.keyInput.right ? 1 : 0) - (p2.keyInput.left ? 1 : 0);
    iy = (p2.keyInput.down ? 1 : 0) - (p2.keyInput.up ? 1 : 0);
  }
  const len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; }
  return { ix, iy };
}

let _p2pLastInAt = 0, _p2pLastInX = 9, _p2pLastInY = 9, _p2pFlushTimer = null, _p2pTxSeq = 0, _p2pRxStSeq = 0, _p2pRxInSeq = 0;
function sendP2PAction(extra = {}) {
  if(recovery)return;
  if (state.mode !== 'p2p' || (state.p2pRole !== 'guest' && state.p2pRole !== 'client_p1')) return;
  const isC1 = state.p2pRole === 'client_p1';
  const locPl = isC1 ? p1 : p2;
  let ix = locPl.joyInput.x, iy = locPl.joyInput.y;
  if (Math.abs(ix) < 0.05 && Math.abs(iy) < 0.05) {
    ix = (locPl.keyInput.right ? 1 : 0) - (locPl.keyInput.left ? 1 : 0);
    iy = (locPl.keyInput.down ? 1 : 0) - (locPl.keyInput.up ? 1 : 0);
  }
  const lenI = Math.hypot(ix, iy);
  if (lenI > 1) { ix /= lenI; iy /= lenI; }
  const flip = isC1 ? 1 : -1;
  const nx = Math.round((ix * flip) * 100) / 100;
  const ny = Math.round((iy * flip) * 100) / 100;
  const isAction = Boolean(extra.s || extra.j || extra.b);
  const isStop = (nx === 0 && ny === 0);
  const nowMs = performance.now();
  // 0ms Local Client-Side Prediction for Guest & Client-P1 Jump & Swing!
  if (extra.j && state.phase === 'rally' && locPl.onGround && locPl.stamina >= 8) {
    locPl.vy = 6.85 * (locPl.stamina < 25 ? 0.88 : 1.0);
    locPl.onGround = false; locPl.jumpStretch = 1.0;
  }
  if (extra.s && state.phase === 'rally' && locPl.swingTimer <= 0.04) {
    locPl.swingMotion = extra.s === 'drop' ? 'fhDrop' : (extra.s === 'feint' ? 'fhFeint' : (extra.s === 'smash' ? 'fhSmash' : (extra.s === 'drivenClear' ? 'fhDrive' : 'fhOverhead')));
    locPl.swingDuration = 0.24; locPl.swingTimer = 0.24;
  }
  // Prevent 120Hz touchmove bufferbloat while GUARANTEEING zero dropped-UDP stuck keys via 100ms movement heartbeat!
  if (!isAction) {
    const dirUnchanged = (Math.abs(nx - _p2pLastInX) < 0.02 && Math.abs(ny - _p2pLastInY) < 0.02);
    if (dirUnchanged && (isStop || (nowMs - _p2pLastInAt) < 60)) return;
    const _hasUdpFast = Boolean(state.fastConn && state.fastConn.open);
    const waitMs = (_hasUdpFast ? 22 : 45) - (nowMs - _p2pLastInAt);
    if (!isStop && waitMs > 0) {
      if (!_p2pFlushTimer) {
        _p2pFlushTimer = setTimeout(() => { _p2pFlushTimer = null; sendP2PAction(); }, waitMs + 1);
      }
      return;
    }
  }
  if (_p2pFlushTimer) { clearTimeout(_p2pFlushTimer); _p2pFlushTimer = null; }

  const r2p = (n) => Math.round((n || 0) * 100) / 100;
  const inCh = (!isAction && !isStop && state.fastConn && state.fastConn.open) ? state.fastConn : state.conn;
  const packet = { t: 'in', sq: ++_p2pTxSeq, x: nx, y: ny, px: r2p(locPl.x), pz: r2p(locPl.z), ...extra };
  if (safeP2PSend(inCh, packet) || (inCh !== state.conn && safeP2PSend(state.conn, packet))) {
    _p2pLastInAt = nowMs; _p2pLastInX = nx; _p2pLastInY = ny;
  }
}
function refreshMovement(now) {
  if (now - _p2pLastInAt < 100 || !state.conn?.open) return;
  if (state.p2pRole !== 'guest' && state.p2pRole !== 'client_p1') return;
  const {joyInput:j,keyInput:k} = getLocalControlledPlayer();
  if (_p2pLastInX || _p2pLastInY || j.x || j.y || k.left || k.right || k.up || k.down) sendP2PAction();
}

function getLocalControlledPlayer() {
  return (state.mode === 'p2p' && state.p2pRole === 'guest') ? p2 : p1;
}

let releaseStick, releaseMagnet;
function bindJoystick() {
  const pad = document.getElementById('joyPad');
  const zone = document.getElementById('joyZone');
  const knob = document.getElementById('joyKnob');
  let activeTouchId = null;
  let mouseDown = false;
  let originX = 0, originY = 0;
  let joyMaxR = 36;

  const placeFloatingOrigin = (clientX, clientY) => {
    if (typeof userProfile !== 'undefined' && userProfile.fixedJoy === true) {
      const zRect = zone.getBoundingClientRect();
      originX = zRect.left + zRect.width / 2;
      originY = zRect.top + zRect.height / 2;
      joyMaxR = Math.max(28, zRect.width * 0.30);
      zone.style.opacity = '0.92';
      return;
    }
    const padRect = pad.getBoundingClientRect();
    const zw = zone.offsetWidth || 120;
    const zh = zone.offsetHeight || 120;
    joyMaxR = Math.max(28, zw * 0.30);
    const halfW = zw / 2;
    const halfH = zh / 2;
    const localX = Math.max(halfW + 6, Math.min(padRect.width - halfW - 6, clientX - padRect.left));
    const localY = Math.max(halfH + 6, Math.min(padRect.height - halfH - 6, clientY - padRect.top));
    zone.style.left = `${localX - halfW}px`;
    zone.style.top = `${localY - halfH}px`;
    zone.style.bottom = 'auto';
    zone.style.opacity = '0.88';
    originX = padRect.left + localX;
    originY = padRect.top + localY;
  };

  const updateJoy = (cx0, cy0) => {
    const maxR = joyMaxR;
    let dx = cx0 - originX, dy = cy0 - originY;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    knob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    const p = getLocalControlledPlayer();
    const normD = d > 2 ? Math.min(1, (Math.min(d, maxR) / maxR) * 1.35) : 0;
    const ang = Math.atan2(dy, dx);
    p.joyInput.x = normD ? Math.cos(ang) * normD : 0;
    p.joyInput.y = normD ? Math.sin(ang) * normD : 0;
    sendP2PAction();
  };

  const resetJoy = (notify = true) => {
    activeTouchId = null; mouseDown = false;
    knob.style.transform = 'translate3d(0px, 0px, 0)';
    zone.style.left = ''; zone.style.top = ''; zone.style.bottom = '';
    zone.style.opacity = '';
    const p = getLocalControlledPlayer();
    p.joyInput.x = 0; p.joyInput.y = 0;
    if (notify) sendP2PAction();
  };
  releaseStick = () => resetJoy(false);

  // Native multi-touch tracking on the wide left #joyPad (touch ANYWHERE on bottom-left!)
  pad.addEventListener('touchstart', (e) => {
    e.preventDefault(); audio.ensure();
    // The system can swallow a touchend (calls, notifications); never let that lock the stick.
    if (activeTouchId !== null && !Array.from(e.touches).some((t) => t.identifier === activeTouchId)) resetJoy(false);
    if (activeTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      activeTouchId = t.identifier;
      placeFloatingOrigin(t.clientX, t.clientY);
      updateJoy(t.clientX, t.clientY);
    }
  }, { passive: false });
  window.addEventListener('touchmove', (e) => {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === activeTouchId) { updateJoy(t.clientX, t.clientY); break; }
    }
  }, { passive: true });
  const endTouch = (e) => {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchId) { resetJoy(); break; }
    }
  };
  window.addEventListener('touchend', endTouch, { passive: true });
  window.addEventListener('touchcancel', endTouch, { passive: true });

  // Desktop mouse fallback
  pad.addEventListener('mousedown', (e) => {
    e.preventDefault(); audio.ensure();
    mouseDown = true;
    placeFloatingOrigin(e.clientX, e.clientY);
    updateJoy(e.clientX, e.clientY);
  });
  window.addEventListener('mousemove', (e) => { if (mouseDown) updateJoy(e.clientX, e.clientY); });
  window.addEventListener('mouseup', () => { if (mouseDown) resetJoy(); });
}

function nextShotIntent(p) {
  // Solo play: a shot button skips the rest of the pause between points.
  if (state.phase === 'pointPause' && state.mode !== 'p2p' && !state.pendingLine) state.pointPauseTimer = Math.min(state.pointPauseTimer, Math.max(0.55, state.pointPauseTimer - 1.2));
  const now = performance.now(); // a fresh press replaces an early one; hammering the button does not
  if (now - (p.lastPressAt || 0) > 300) p.swingHeld = 0;
  p.lastPressAt = now;
  if (p.pressedFor !== state.rallyCount) { p.pressedFor = state.rallyCount; p.presses = 0; }
  p.presses++; // how often the button went down for this one shuttle
  p.shotIntent = (p.shotIntent || 0) + 1;
  return p.shotIntent;
}
function cancelPendingPadShot(btn) {
  const p = btn._pendingPlayer;
  if (p && p.swingBufferAct === btn._pendingShot) {
    p.swingBufferAct = null;
    p.swingBufferTimer = 0;
  }
  btn._pendingPlayer = null;
}
function bindTouchControls() {
  document.querySelectorAll('#touchControls button[data-act]').forEach((btn) => {
    const act = btn.dataset.act;
    const spans = btn.querySelectorAll('span');
    const origTexts = Array.from(spans, (s) => s.textContent);
    btn._activeTouchId = null;
    const restoreBtnText = () => {
      for (let i = 0; i < spans.length; i++) {
        if (spans[i].textContent !== origTexts[i]) spans[i].textContent = origTexts[i];
      }
    };
    btn._restoreLabel = restoreBtnText;
    const setBtnText = (a, b, c) => {
      if (spans[0]) spans[0].textContent = a;
      if (spans[1]) spans[1].textContent = b;
      if (spans[2]) spans[2].textContent = c;
    };

    const fire = (e, explicitTid = null) => {
      if (e && e.cancelable) e.preventDefault();
      if (e) e.stopPropagation();
      audio.ensure();
      const tid = explicitTid !== null
        ? explicitTid
        : (e && e.changedTouches && e.changedTouches.length ? e.changedTouches[0].identifier : 'mouse');
      if (btn._activeTouchId !== null) {
        if (tid === btn._activeTouchId || tid === 'mouse') return; // a new finger always counts, even if the old one never reported lifting
      }
      btn._pendingPlayer = null;
      btn._activeTouchId = tid;
      btn.classList.add('pressed');
      const p = getLocalControlledPlayer();
      if (act === 'jump') {
        triggerHaptic(10);
        if (state.mode === 'p2p' && (state.p2pRole === 'guest' || state.p2pRole === 'client_p1')) { triggerJump(p); sendP2PAction({ j: 1 }); } else { triggerJump(p); }
      } else if (act === 'serve') {
        const isP2pGuestNow = state.mode === 'p2p' && state.p2pRole === 'guest';
        if (isP2pGuestNow) {
          const { ix, iy } = getGuestInputVec();
          triggerHaptic(14);
          const srvAct = iy < -0.25 ? 'clear' : 'drop';
          attemptHit(p2, srvAct, -ix);
          return;
        }
        // One-tap instant serve works immediately even without dragging joystick (joystick still aims left/right/long!)
        triggerHaptic(14);
        if (state.tutorialActive && state.tutorialStep === 0) advanceTutorial(1);
        attemptHit(p, 'serve', null);
      } else if (act === 'smash') {
        nextShotIntent(p);
        triggerHaptic(16);
        if (!attemptHit(p, 'smash', null) && state.phase === 'rally' && shuttle.lastHitter !== p.id) {
          p.swingBufferAct = 'smash';
          p.swingBufferTimer = hcBuffer(p);
        }
      } else if (act === 'clear' || act === 'drop') {
        if (btn._holdTimer) { clearTimeout(btn._holdTimer); btn._holdTimer = null; }
        btn._holdArmed = false;
        triggerHaptic(10);
        // 0ms Instant Hit OR immediate buffer on touchstart (eliminates swallowed/delayed quick taps!)
        btn._shotIntent = nextShotIntent(p);
        if (attemptHit(p, act, null)) {
          btn._holdActive = false;
          return;
        }
        if (state.phase === 'rally') {
          btn._pendingPlayer = p; btn._pendingShot = act;
          p.swingBufferAct = act;
          p.swingBufferTimer = hcBuffer(p);
        }
        const isClearBtn = (act === 'clear');
        const specialAct = isClearBtn ? 'drivenClear' : 'feint';
        const armedCls = isClearBtn ? 'armed-driven' : 'armed-feint';
        btn._holdActive = true;
        btn._holdTimer = setTimeout(() => {
          btn._holdTimer = null;
          if (!btn._holdActive || btn._shotIntent !== p.shotIntent) return;
          btn._holdArmed = true;
          btn.classList.add(armedCls);
          if (isClearBtn) setBtnText('💨', '드리븐!', '발동 준비');
          else setBtnText('🎭', '페인트!', '발동 준비');
          triggerHaptic([12, 16, 12]);
          audio.playChargeReady(!isClearBtn);
          const curP = getLocalControlledPlayer();
          const hitNow = attemptHit(curP, specialAct, null);
          if (!hitNow) {
            btn._pendingPlayer = curP; btn._pendingShot = specialAct;
            curP.swingBufferAct = specialAct;
            curP.swingBufferTimer = 1.25;
          }
        }, 210);
      }
    };
    const onUp = (e, explicitTid = null) => {
      // Per-finger touch ID guard: lifting an unrelated finger (e.g. joystick or another button) NEVER cancels this button!
      if (btn._activeTouchId === null || (explicitTid !== null && explicitTid !== btn._activeTouchId)) return;
      if (btn._activeTouchId !== 'mouse') {
        if (explicitTid !== null) {
          if (explicitTid !== btn._activeTouchId) return;
        } else if (e && e.changedTouches) {
          let matched = false;
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === btn._activeTouchId) { matched = true; break; }
          }
          if (!matched) return;
        }
      }
      btn._activeTouchId = null;
      btn.classList.remove('pressed', 'armed-feint', 'armed-driven');
      restoreBtnText();
      if (act === 'clear' || act === 'drop') {
        if (btn._holdTimer) { clearTimeout(btn._holdTimer); btn._holdTimer = null; }
        if (e?.type === 'touchcancel') cancelPendingPadShot(btn);
        else btn._pendingPlayer = null;
        const wasQuickTap = e?.type !== 'touchcancel' && btn._holdActive && !btn._holdArmed;
        btn._holdActive = false;
        btn._holdArmed = false;
        if (wasQuickTap && btn._shotIntent === getLocalControlledPlayer().shotIntent) {
          triggerHaptic(10);
          const curP = getLocalControlledPlayer();
          // Already struck while the finger was down: lifting it must not queue another swing.
          if (shuttle.lastHitter !== curP.id && !attemptHit(curP, act, null)) {
            curP.swingBufferAct = act;
            curP.swingBufferTimer = hcBuffer(curP);
          }
        }
      }
    };
    btn.addEventListener('touchstart', (e) => {
      btn._lastTouchAt = performance.now();
      const tList = e.changedTouches?.length ? e.changedTouches : e.targetTouches;
      const tid = (tList && tList.length) ? tList[tList.length - 1].identifier : null;
      if(btn._activeTouchId!==null&&e.touches&&!Array.from(e.touches).some(t=>t.identifier===btn._activeTouchId)){
        onUp({type:'touchcancel'},btn._activeTouchId);
      }
      btn._slideFired = false;
      fire(e, tid);
    }, { passive: false });
    if (act === 'jump') {
      // One-Thumb Jump Smash: sliding thumb directly from Jump down onto Smash/Clear/Drop fires it instantly!
      btn.addEventListener('touchmove', (e) => {
        if (btn._activeTouchId === null || btn._slideFired || !e.changedTouches) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier !== btn._activeTouchId) continue;
          const elUnder = document.elementFromPoint(t.clientX, t.clientY);
          const shotBtn = elUnder && elUnder.closest && elUnder.closest('#rightActionPad button[data-act]');
          if (shotBtn && shotBtn !== btn && shotBtn.dataset.act !== 'jump' && shotBtn._firePad) {
            btn._slideFired = true;
            shotBtn._lastTouchAt = performance.now();
            shotBtn._firePad(null, t.identifier);
          }
          break;
        }
      }, { passive: true });
    }
    btn.addEventListener('touchend', (e) => onUp(e, null), { passive: true });
    btn.addEventListener('touchcancel', (e) => onUp(e, null), { passive: true });
    btn.addEventListener('mousedown', (e) => { if (performance.now() - (btn._lastTouchAt || 0) < 480) return; fire(e, 'mouse'); });
    btn.addEventListener('mouseup', (e) => onUp(e, 'mouse'));
    btn.addEventListener('mouseleave', (e) => { if (btn._activeTouchId === 'mouse') onUp(e, 'mouse'); });
    btn._firePad = fire;
    btn._onUpPad = onUp;
  });
  // Magnetic Dead-Zone Recovery (per-finger touch.identifier paired so simultaneous presses are NEVER eaten!)
  const rightPad = document.getElementById('rightActionPad');
  if (rightPad) {
    const _magActive = new Map();
    releaseMagnet = () => _magActive.clear();
    rightPad.addEventListener('touchstart', (e) => {
      if (e.target && e.target.closest('button[data-act]')) return;
      if (!e.changedTouches || !e.changedTouches.length) return;
      const btns = rightPad.querySelectorAll('button[data-act]');
      for (let ti = 0; ti < e.changedTouches.length; ti++) {
        const t = e.changedTouches[ti];
        let bestBtn = null, bestDist = 48; // nearest button wins: 48px for shots, 24px for jump
        for (let bi = 0; bi < btns.length; bi++) {
          const b = btns[bi];
          if (b.offsetParent === null) continue;
          const r = b.getBoundingClientRect();
          const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5;
          const edgeDist = Math.max(0, Math.hypot(t.clientX - cx, t.clientY - cy) - Math.max(r.width, r.height) * 0.5);
          if (b.dataset.act === 'jump' && edgeDist > 24) continue;
          if (edgeDist < bestDist) { bestDist = edgeDist; bestBtn = b; }
        }
        if (bestBtn && bestBtn._firePad) {
          bestBtn._lastTouchAt = performance.now();
          _magActive.set(t.identifier, bestBtn);
          bestBtn._firePad(e, t.identifier);
        }
      }
    }, { passive: false });
    const releaseMag = (e) => {
      if (!e.changedTouches) return;
      const padBtns = rightPad.querySelectorAll('button[data-act]');
      for (let ti = 0; ti < e.changedTouches.length; ti++) {
        const tid = e.changedTouches[ti].identifier;
        const b = _magActive.get(tid);
        if (b) {
          _magActive.delete(tid);
          if (b._onUpPad) b._onUpPad(e, tid);
        }
        // Also release any slide-activated button holding this exact touch ID
        for (let bi = 0; bi < padBtns.length; bi++) {
          const pb = padBtns[bi];
          if (pb._activeTouchId === tid && pb._onUpPad) pb._onUpPad(e, tid);
        }
      }
    };
    window.addEventListener('touchend', releaseMag, { capture: true, passive: true });
    window.addEventListener('touchcancel', releaseMag, { capture: true, passive: true });
  }
}

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const code = e.code;
  if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat || document.getElementById('quickBox474')?.open || document.getElementById('hcNews')?.open) return; audio.ensure();

  if (state.mode === 'p2p' && (state.p2pRole === 'spectator' || state.p2pRole === 'spec_host')) {
    if (code === 'Digit1') setSpectatorCamMode('tv');
    else if (code === 'Digit2') setSpectatorCamMode('wide');
    else if (code === 'Digit3') setSpectatorCamMode('stand');
    else if (code === 'KeyC') setSpectatorCamMode(state.specCamMode === 'tv' ? 'wide' : (state.specCamMode === 'wide' ? 'stand' : 'tv'));
    return;
  }
  const p = getLocalControlledPlayer();
  const isP2pGuest = state.mode === 'p2p' && (state.p2pRole === 'guest' || state.p2pRole === 'client_p1');
  let moved = false;

  // Physical key codes (works 100% even when Korean IME is active!)
  if (code === 'KeyA' || (state.mode !== 'local' && code === 'ArrowLeft'))  { p.keyInput.left = true; moved = true; }
  if (code === 'KeyD' || (state.mode !== 'local' && code === 'ArrowRight')) { p.keyInput.right = true; moved = true; }
  if (code === 'KeyW' || (state.mode !== 'local' && code === 'ArrowUp'))    { p.keyInput.up = true; moved = true; }
  if (code === 'KeyS' || (state.mode !== 'local' && code === 'ArrowDown'))  { p.keyInput.down = true; moved = true; }
  if (moved && isP2pGuest) sendP2PAction();

  const _bufShot = (pl, act) => {
    if (!firstMinute.allows(act)) return;
    nextShotIntent(pl);
    if (!attemptHit(pl, act) && state.phase === 'rally' && (act !== 'smash' || shuttle.lastHitter !== pl.id)) {
      pl.swingBufferAct = act;
      pl.swingBufferTimer = hcBuffer(pl);
    }
  };
  if (code === 'Space' && !firstMinute.active) { triggerJump(p); if (isP2pGuest) sendP2PAction({ j: 1 }); }
  if (code === 'KeyF')  _bufShot(p, 'smash');
  if (code === 'KeyG')  _bufShot(p, 'clear');
  if (code === 'KeyH')  _bufShot(p, 'drop');
  if (code === 'KeyE')  _bufShot(p, 'feint');
  if (code === 'KeyR')  _bufShot(p, 'drivenClear');

  if (state.mode === 'local') {
    if (code === 'ArrowLeft')  p2.keyInput.left = true;
    if (code === 'ArrowRight') p2.keyInput.right = true;
    if (code === 'ArrowUp')    p2.keyInput.up = true;
    if (code === 'ArrowDown')  p2.keyInput.down = true;
    if (code === 'KeyJ') _bufShot(p2, 'smash');
    if (code === 'KeyU') _bufShot(p2, 'clear');
    if (code === 'KeyK') triggerJump(p2);
    if (code === 'KeyL') _bufShot(p2, 'drop');
    if (code === 'KeyO') _bufShot(p2, 'feint');
    if (code === 'KeyI') _bufShot(p2, 'drivenClear');
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  const p = getLocalControlledPlayer();
  const isP2pGuest = state.mode === 'p2p' && (state.p2pRole === 'guest' || state.p2pRole === 'client_p1');
  let moved = false;

  if (code === 'KeyA' || (state.mode !== 'local' && code === 'ArrowLeft'))  { p.keyInput.left = false; moved = true; }
  if (code === 'KeyD' || (state.mode !== 'local' && code === 'ArrowRight')) { p.keyInput.right = false; moved = true; }
  if (code === 'KeyW' || (state.mode !== 'local' && code === 'ArrowUp'))    { p.keyInput.up = false; moved = true; }
  if (code === 'KeyS' || (state.mode !== 'local' && code === 'ArrowDown'))  { p.keyInput.down = false; moved = true; }
  if (moved && isP2pGuest) sendP2PAction();

  if (state.mode === 'local') {
    if (code === 'ArrowLeft')  p2.keyInput.left = false;
    if (code === 'ArrowRight') p2.keyInput.right = false;
    if (code === 'ArrowUp')    p2.keyInput.up = false;
    if (code === 'ArrowDown')  p2.keyInput.down = false;
  }
});

const _clearAllStuckInputs = () => {
  if (typeof resetArmedShotButtons === 'function') resetArmedShotButtons();
  [p1, p2].forEach((pl) => {
    pl.keyInput.left = pl.keyInput.right = pl.keyInput.up = pl.keyInput.down = false;
    pl.joyInput.x = 0; pl.joyInput.y = 0;
    if (state.mode==='local'||pl===getLocalControlledPlayer()) {
      pl.swingBufferAct=null;pl.swingBufferTimer=0;pl.jumpBuffer=0;
    }
  });
  document.querySelectorAll('#touchControls button[data-act]').forEach((b) => {
    b._activeTouchId = null;
    b._holdActive = false;
    b._holdArmed = false;
    if (b._holdTimer) { clearTimeout(b._holdTimer); b._holdTimer = null; }
    b.classList.remove('pressed', 'armed-feint', 'armed-driven');
  });
  if (state.mode === 'p2p' && (state.p2pRole === 'guest' || state.p2pRole === 'client_p1')) sendP2PAction();
};
window.addEventListener('blur', _clearAllStuckInputs);
  state.resetDuelInputs=_clearAllStuckInputs;
document.addEventListener('visibilitychange', () => { if (document.hidden) _clearAllStuckInputs(); });

function updateHud() {
  document.getElementById('p1ScoreHud').textContent = state.p1Score;
  document.getElementById('p2ScoreHud').textContent = state.p2Score;
  document.getElementById('p1SetsHud').textContent = state.p1Sets;
  document.getElementById('p2SetsHud').textContent = state.p2Sets;
  document.getElementById('bestRallyHud').textContent = state.bestRally;
  const comboEl = document.getElementById('rallyComboPill');
  if (comboEl) {
    if (state.phase === 'rally' && state.rallyCount >= 3) {
      comboEl.classList.remove('hidden');
      comboEl.textContent = state.rallyCount >= 10 ? `⚡ ${state.rallyCount} RALLY · 명승부!!` : (state.rallyCount >= 6 ? `🔥 ${state.rallyCount} RALLY!` : `🔥 ${state.rallyCount} RALLY`);
    } else {
      comboEl.classList.add('hidden');
    }
  }
  const storyLabel = (state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx]) ? `${STORY_STAGES[state.storyStageIdx].short} · ` : '';
  document.getElementById('matchMetaHud').textContent = `${storyLabel}${state.p1Sets + state.p2Sets + 1}세트 · ${state.winPoints}점제`;
  const tb = document.getElementById('tensionBadge');
  if (tb) {
    const tgt = state.winPoints;
    const isDeuce = state.p1Score >= tgt - 1 && state.p2Score >= tgt - 1 && state.p1Score === state.p2Score;
    const p1SP = state.p1Score >= tgt - 1 && state.p1Score > state.p2Score;
    const p2SP = state.p2Score >= tgt - 1 && state.p2Score > state.p1Score;
    const isMP = (p1SP && state.p1Sets >= 1) || (p2SP && state.p2Sets >= 1);
    if (isMP) { tb.textContent = '🔥 MATCH POINT'; tb.classList.remove('hidden'); }
    else if (p1SP || p2SP) { tb.textContent = '⚡ SET POINT'; tb.classList.remove('hidden'); }
    else if (isDeuce) { tb.textContent = '⚔ DEUCE!'; tb.classList.remove('hidden'); }
    else { tb.classList.add('hidden'); }
  }
  const _s1 = state.server === 1;
  const _s2 = state.server === 2;
  document.getElementById('p1ServeDot').classList.toggle('hidden', !_s1);
  document.getElementById('p2ServeDot').classList.toggle('hidden', !_s2);
  const _b1 = document.getElementById('p1BoardSide');
  _b1?.parentElement.classList.toggle('mineRight', getLocalControlledPlayer() === p2); // own score always on the left
  const _b2 = document.getElementById('p2BoardSide');
  if (_b1) {
    _b1.classList.toggle('ring-2', _s1);
    _b1.classList.toggle('ring-amber-300', _s1);
    _b1.classList.toggle('opacity-80', !_s1);
  }
  if (_b2) {
    _b2.classList.toggle('ring-2', _s2);
    _b2.classList.toggle('ring-amber-300', _s2);
    _b2.classList.toggle('opacity-80', !_s2);
  }
  const inActiveMatch = (state.mode !== 'practice' && (state.phase === 'serve' || state.phase === 'rally' || state.phase === 'pointPause'));
  const emDock = document.getElementById('emoteDock');
  const emBtnHud = document.getElementById('btnEmoteToggle');
  const emBarHud = document.getElementById('emoteBar');
  if (emDock) emDock.classList.toggle('hidden', !inActiveMatch);
  if (!inActiveMatch && emBarHud) emBarHud.classList.add('hidden');
  if (emBtnHud) {
    const isPt = (state.phase === 'pointPause');
    emBtnHud.classList.toggle('border-amber-400', isPt);
    emBtnHud.classList.toggle('ring-2', isPt);
    emBtnHud.classList.toggle('ring-amber-400/50', isPt);
  }
  const myServeNow = state.phase === 'serve' && state.server === getLocalControlledPlayer().id;
  const srvBtn = document.getElementById('btnServeOnly');
  const rlyWrap = document.getElementById('rallyButtonsWrap');
  if (srvBtn && rlyWrap) {
    srvBtn.classList.toggle('hidden', !myServeNow);
    rlyWrap.classList.toggle('hidden', myServeNow);
  }
  const jumpBtn = document.getElementById('btnJumpTouch');
  if (jumpBtn) jumpBtn.style.opacity = state.phase === 'serve' ? '0.45' : '1';
  const p1Side = document.getElementById('p1BoardSide');
  const p2Side = document.getElementById('p2BoardSide');
  if (p1Side && p2Side) {
    p1Side.style.boxShadow = state.server === 1 ? '0 0 12px rgba(250, 204, 21, 0.45)' : 'none';
    p1Side.style.borderColor = state.server === 1 ? '#facc15' : 'rgba(56, 189, 248, 0.5)';
    p2Side.style.boxShadow = state.server === 2 ? '0 0 12px rgba(250, 204, 21, 0.45)' : 'none';
    p2Side.style.borderColor = state.server === 2 ? '#facc15' : 'rgba(244, 63, 94, 0.5)';
  }
  document.getElementById('p1StaminaBar').style.width = `${Math.round(p1.stamina)}%`;
  document.getElementById('p2StaminaBar').style.width = `${Math.round(p2.stamina)}%`;
  if (state.phase !== 'rally' && typeof syncTitleNamecards === 'function') syncTitleNamecards();
  const diffKr = { easy: '쉬움', normal: '보통', hard: '어려움' }[state.aiDiff];
  const isP2pGuest = state.mode === 'p2p' && (state.p2pRole === 'guest' || state.p2pRole === 'client_p1');
  const myName = getDisplayNickname();
  const oppLabel = state.p2pRemoteName
    ? (state.p2pRemoteTier && window.hcIsRanked?.() ? `[${state.p2pRemoteTier}] ${state.p2pRemoteName}` : state.p2pRemoteName)
    : (isP2pGuest ? '친구 (1P)' : '친구 (2P)');
  const isP2pSpec = state.mode === 'p2p' && (state.p2pRole === 'spectator' || state.p2pRole === 'spec_host');
  document.getElementById('p1NameHud').textContent = isP2pSpec ? (state.specP1Name || '1P (방장)') : (isP2pGuest ? oppLabel : myName);
  document.getElementById('mainScoreboard')?.classList.toggle('hidden', state.mode === 'practice' || state.isCreatingChar || (state.phase === 'menu' && (state.lobbyView === 'shop' || state.lobbyView === 'equip')));
  const aiNameLabel = state.storyRivalName ? state.storyRivalName : `AI (${diffKr})`;
  document.getElementById('p2NameHud').textContent = state.mode === 'practice' ? '🤖 피딩 머신' : (state.mode === 'ai' ? aiNameLabel : (state.mode === 'p2p' ? (isP2pSpec ? (state.specP2Name || '2P 대기 중') : (isP2pGuest ? myName : oppLabel)) : '2P'));
}

const PROFILE_KEY = window.hcProfileKey || 'highclear_profile_v1';
const userProfile = {
  nickname: '',
  charId: 'taeo', ownedChars: ['taeo', 'taehee', 'sijun', 'siyeon'],
  isFemale: false, racketId: 'starter', handedness: 'right',
  aiDiff: 'normal', winPoints: 11, muted: false, bgmEnabled: false, camMode: 'hero',
  gfxQuality: 'high', tutorialDone: false,
  wins: 0, losses: 0, winStreak: 0, bestStreak: 0,
  recordSpeedKmh: 0, totalPerfects: 0, trophies: 0,
  coins: 0, storyCleared: 0, storyStars: {}, fxSkin: 'default', ownedFx: ['default'],
  ownedOutfits: ['default'], equippedOutfit: 'default',
  ownedShoes: ['default'], equippedShoe: 'default',
  ownedRackets: ['starter'],
  ownedAccs: ['no_band'], equippedAcc: 'no_band',
  ownedSleeves: ['none'], equippedSleeve: 'none',
  ownedLegSleeves: ['none'], equippedLegSleeve: 'none',
  ownedWrists: ['none'], equippedWrist: 'none',
  ownedStencils: ['none'], equippedStencil: 'none',
  ownedGrips: ['default'], equippedGrip: 'default',
  ownedHairs: ['twoblock', 'ponytail'], equippedHair: 'twoblock',
  skinColor: 'orig', hairColor: 'orig',
  boardBannerText: '',
  dailyMissions: null,
  weeklyMissions: null,
  hapticEnabled: true,
  smartAssist: true,
  charLocked: false,
  demotionShield: false,
  onboardingDone: false,
};

const STORY_CHAPTERS = [
  { id: 1, code: 'oa',  icon: '🌍', shortName: '아프리카·오세아니아', title: 'CH 1 · 아프리카 & 오세아니아', sub: 'Stage 1~6 · 입문~초중급',     badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40', color: '#34d399', mx: 296, my: 144 },
  { id: 2, code: 'am',  icon: '🌎', shortName: '아메리카',            title: 'CH 2 · 아메리카 팬암 투어',    sub: 'Stage 7~12 · 중급~상급',      badgeCls: 'bg-teal-500/20 text-teal-300 border-teal-400/40',         color: '#2dd4bf', mx: 84,  my: 78  },
  { id: 3, code: 'eu',  icon: '🇪🇺', shortName: '유럽',                title: 'CH 3 · 유럽 슈퍼시리즈',       sub: 'Stage 13~18 · 전영 오픈',     badgeCls: 'bg-sky-500/20 text-sky-300 border-sky-400/40',            color: '#38bdf8', mx: 182, my: 52  },
  { id: 4, code: 'sea', icon: '🌏', shortName: '동남아시아',          title: 'CH 4 · 동남아시아 성지 투어',  sub: 'Stage 19~24 · 월드 클래스',   badgeCls: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',   color: '#818cf8', mx: 266, my: 108 },
  { id: 5, code: 'ea',  icon: '🇰🇷', shortName: '동아시아 최강전',     title: 'CH 5 · 동아시아 최강전',       sub: 'Stage 25~30 · 한·중·일 정점', badgeCls: 'bg-rose-500/20 text-rose-300 border-rose-400/40',         color: '#fb7185', mx: 288, my: 68  },
  { id: 6, code: 'wtf', icon: '🏆', shortName: '월드 파이널',          title: 'CH 6 · 월드 투어 파이널',      sub: 'Stage 31~36 · 세계 최강전',   badgeCls: 'bg-amber-500/20 text-amber-300 border-amber-400/40',      color: '#facc15', mx: 216, my: 88  },
];
let activeStoryRegion = null;



function makeShopItemSVG(tab, item) {
  if (tab === 'character') {
    const isFem = Boolean(item.isFemale);
    const isV2 = item.modelKey === 'male2' || item.modelKey === 'female2';
    const hairCol = isV2 ? '#23262f' : (isFem ? '#f43f5e' : '#f97316');
    const hairHi  = isV2 ? '#475569' : (isFem ? '#fda4af' : '#fdba74');
    const skinCol = isFem ? '#ffd7be' : '#f5c7a3';
    const bgA = item.c2 || '#38bdf8';
    const bgB = item.c3 || '#0f172a';
    const uid = `ch_${item.id}`;
    const ponytail = isFem
      ? `<path d="${isV2 ? 'M54 24 Q66 28 63 45 Q57 42 54 32 Z' : 'M53 26 Q65 30 62 46 Q56 42 53 33 Z'}" fill="${hairCol}" stroke="#0f172a" stroke-width="1.6"/>`
      : '';
    const hairTop = isFem
      ? `<path d="M24 31 Q24 14 40 13 Q56 14 56 31 Q51 23 40 24 Q29 23 24 31 Z" fill="${hairCol}" stroke="#0f172a" stroke-width="1.8"/>`
      : (isV2
        ? `<path d="M25 30 Q24 14 40 13 Q56 14 55 30 Q50 22 42 25 Q35 20 25 30 Z" fill="${hairCol}" stroke="#0f172a" stroke-width="1.8"/>`
        : `<path d="M24 31 Q23 13 40 12 Q57 13 56 31 Q51 22 44 26 Q38 19 32 26 Q28 22 24 31 Z" fill="${hairCol}" stroke="#0f172a" stroke-width="1.8"/>`);
    return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
      <defs><linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgA}"/><stop offset="100%" stop-color="${bgB}"/></linearGradient></defs>
      <circle cx="40" cy="36" r="30" fill="url(#${uid})" stroke="#0f172a" stroke-width="2.4"/>
      <path d="M18 62 Q23 46 40 46 Q57 46 62 62 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
      <path d="M33 46 L40 53 L47 46" fill="none" stroke="${bgA}" stroke-width="2.6" stroke-linecap="round"/>
      ${ponytail}
      <circle cx="40" cy="31" r="14.5" fill="${skinCol}" stroke="#0f172a" stroke-width="2"/>
      ${hairTop}
      <path d="M31 18 Q40 15 49 18" fill="none" stroke="${hairHi}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
      <circle cx="34.5" cy="32.5" r="2.1" fill="#0f172a"/><circle cx="45.5" cy="32.5" r="2.1" fill="#0f172a"/>
      <circle cx="33.8" cy="31.7" r="0.7" fill="#ffffff"/><circle cx="44.8" cy="31.7" r="0.7" fill="#ffffff"/>
      <path d="M36.5 38 Q40 41 43.5 38" fill="none" stroke="#9a3412" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }
  if (tab === 'stencil') {
    const ink = item.ink || '#94a3b8';
    let mark = '';
    if (item.id === 'heart') mark = `<path d="M40 47 C29 40 27 29 33 27 C36 26 39 29 40 31 C41 29 44 26 47 27 C53 29 51 40 40 47 Z" fill="${ink}"/>`;
    else if (item.id === 'spade') mark = `<path d="M40 24 C50 32 51 42 45 43 C42 43 41 41 41 40 L43 47 L37 47 L39 40 C39 41 38 43 35 43 C29 42 30 32 40 24 Z" fill="${ink}"/>`;
    else if (item.id === 'clover') mark = `<circle cx="40" cy="30" r="5" fill="${ink}"/><circle cx="34.5" cy="37" r="5" fill="${ink}"/><circle cx="45.5" cy="37" r="5" fill="${ink}"/><path d="M38.5 38 L41.5 38 L43 47 L37 47 Z" fill="${ink}"/>`;
    else if (item.id === 'v_mark') mark = `<path d="M25.6 27.6 L33.5 34 L40 22.8 L46.5 34 L54.4 27.6 L50.6 42.4 L29.4 42.4 Z M29.4 44.4 h21.2 v3.6 h-21.2 Z" fill="${ink}"/>`;
    else if (item.id === 'pro_twin') mark = `<path transform="translate(21 13) scale(.42)" fill="${ink}" d="M58 22A15.556 15.556 0 0 1 80 44L76 48 54 26ZM49 29L54 34 20 64 2 59ZM58 38L64 44 38 84 24 69ZM68 48L73 53 43 100 41 87Z"/>`;
    else if (item.id === 'shuttle') mark = `<circle cx="40" cy="43.5" r="3.6" fill="${ink}"/><polygon points="37,41 30,26 35,25 39,40" fill="${ink}"/><polygon points="43,41 50,26 45,25 41,40" fill="${ink}"/><polygon points="38.5,40 37,24 43,24 41.5,40" fill="${ink}"/>`;
    else if (item.id === 'bolt') mark = `<polygon points="42,24 31,37 39,37 37,48 49,34 41,34" fill="${ink}"/>`;
    else mark = `<line x1="33" y1="36" x2="47" y2="36" stroke="#94a3b8" stroke-width="2" stroke-dasharray="3,2"/>`;
    return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
      <rect x="38.5" y="57" width="3" height="12" rx="1.5" fill="#64748b"/>
      <ellipse cx="40" cy="35" rx="20" ry="24" fill="#0f172a" stroke="#e2e8f0" stroke-width="3.2"/>
      <g stroke="#e2e8f0" stroke-width="0.9" opacity="0.55">
        <line x1="26" y1="20" x2="26" y2="50"/><line x1="33" y1="13" x2="33" y2="57"/><line x1="40" y1="11" x2="40" y2="59"/><line x1="47" y1="13" x2="47" y2="57"/><line x1="54" y1="20" x2="54" y2="50"/>
        <line x1="22" y1="22" x2="58" y2="22"/><line x1="20" y1="29" x2="60" y2="29"/><line x1="20" y1="36" x2="60" y2="36"/><line x1="20" y1="43" x2="60" y2="43"/><line x1="23" y1="50" x2="57" y2="50"/>
      </g>
      ${mark}
    </svg>`;
  }
  if (tab === 'grip') {
    return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
      <rect x="37" y="4" width="6" height="16" rx="2" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
      <path d="M33 18 L47 18 L49 62 Q40 66 31 62 Z" fill="${item.c1}" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/>
      <g stroke="${item.c2}" stroke-width="2.2" opacity="0.65">
        <line x1="33" y1="24" x2="47" y2="30"/><line x1="32.5" y1="33" x2="47.5" y2="39"/><line x1="32" y1="42" x2="48" y2="48"/><line x1="31.5" y1="51" x2="48.5" y2="57"/>
      </g>
      <rect x="30" y="61" width="20" height="5.5" rx="2" fill="#facc15" stroke="#0f172a" stroke-width="1.6"/>
    </svg>`;
  }
  if (tab === 'fx') {
    const uid = item.id;
    return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
      <defs><radialGradient id="fxg_${uid}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${item.c2}"/><stop offset="100%" stop-color="${item.c1}" stop-opacity="0.1"/></radialGradient></defs>
      <circle cx="40" cy="36" r="28" fill="url(#fxg_${uid})"/>
      <polygon points="40,8 46,28 66,30 50,42 56,62 40,50 24,62 30,42 14,30 34,28" fill="${item.c1}" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="40" cy="36" r="7" fill="${item.c2}"/>
    </svg>`;
  }
  if (tab === 'outfit') {
    if (item.longPants) {
      // Dedicated Casual Streetwear Full-Set SVG (Top/Hoodie + Full-Length Denim/Jogger/Track Pants!)
      const isHood = item.wear === 'hoodie';
      const isTrk  = item.wear === 'track';
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        ${isHood ? `<path d="M30 8 Q40 2 50 8 L48 16 L32 16 Z" fill="${item.c1}" stroke="#0f172a" stroke-width="1.8"/>` : ''}
        <path d="M26 12 L12 22 L15 39 L23 38 L24 26 L24 41 L56 41 L56 26 L57 38 L65 39 L68 22 L54 12 Q40 18 26 12 Z" fill="${item.c1}" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
        ${isTrk ? `<line x1="40" y1="14" x2="40" y2="41" stroke="#f8fafc" stroke-width="2"/>` : ''}
        <path d="M26 42 L54 42 L56 68 L44 68 L40 52 L36 68 L24 68 Z" fill="${item.c2}" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
        ${isTrk ? `<line x1="27" y1="43" x2="25" y2="67" stroke="#f8fafc" stroke-width="2"/><line x1="53" y1="43" x2="55" y2="67" stroke="#f8fafc" stroke-width="2"/>` : ''}
        ${item.pantsStyle === 'denim' ? `<line x1="28" y1="45" x2="26" y2="66" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="2,2"/><line x1="52" y1="45" x2="54" y2="66" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="2,2"/>` : ''}
      </svg>`;
    }
    const uid = item.id;
    if (item.wear === 'ynx_korea_269') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 Q40 19 24 10 Z" fill="#f8fafc" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M24 10 L10 22 L18 32 L24 27 Z" fill="#4f46e5"/><path d="M56 20 L70 22 L62 32 L56 27 Z" fill="#f59e0b"/>
        <path d="M26 11 L32 15 M54 11 L48 15" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
        <circle cx="48" cy="24" r="3.5" fill="#dc2626"/><path d="M44.5 24 A3.5 3.5 0 0 0 51.5 24 Z" fill="#1d4ed8"/>
      </svg>`;
    }
    if (item.wear === 'ynx_all_black') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L46 18 L40 23 L34 18 Z" fill="#18181b" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="48" cy="25" r="2.2" fill="#f8fafc"/><circle cx="52" cy="25" r="2.2" fill="#f8fafc"/>
      </svg>`;
    }
    if (item.wear === 'ynx_teal_lime') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <defs><linearGradient id="gt_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17363d"/><stop offset="60%" stop-color="#1e4d56"/><stop offset="100%" stop-color="#f8fafc"/></linearGradient></defs>
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 Q40 19 24 10 Z" fill="url(#gt_${uid})" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <line x1="25" y1="28" x2="25" y2="61" stroke="#a3e635" stroke-width="2.8"/><line x1="55" y1="28" x2="55" y2="61" stroke="#a3e635" stroke-width="2.8"/>
        <line x1="11" y1="23" x2="18" y2="31" stroke="#a3e635" stroke-width="2.4"/><line x1="69" y1="23" x2="62" y2="31" stroke="#a3e635" stroke-width="2.4"/>
      </svg>`;
    }
    if (item.wear === 'ynx_pink_stripe') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <defs><linearGradient id="gp_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="45%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#f43f8e"/></linearGradient></defs>
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L46 18 L40 22 L34 18 Z" fill="url(#gp_${uid})" stroke="#1e294b" stroke-width="2.6" stroke-linejoin="round"/>
        <rect x="26" y="38" width="6" height="23" fill="#0d9488" opacity="0.85"/>
        <path d="M28 12 L40 22 L52 12" fill="none" stroke="#1e294b" stroke-width="3"/>
      </svg>`;
    }
    if (item.wear === 'ynx_blk_cyan') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <defs>
          <radialGradient id="gc_${uid}" cx="85%" cy="88%" r="55%"><stop offset="0%" stop-color="#5eead4"/><stop offset="100%" stop-color="#141519" stop-opacity="0"/></radialGradient>
          <radialGradient id="gr_${uid}" cx="15%" cy="92%" r="45%"><stop offset="0%" stop-color="#f472b6"/><stop offset="100%" stop-color="#141519" stop-opacity="0"/></radialGradient>
        </defs>
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L46 18 L40 22 L34 18 Z" fill="#141519" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <rect x="24" y="28" width="32" height="33" fill="url(#gc_${uid})"/><rect x="24" y="28" width="32" height="33" fill="url(#gr_${uid})"/>
        <path d="M28 12 L40 22 L52 12" fill="none" stroke="#ffffff" stroke-width="2.8"/>
      </svg>`;
    }
    if (item.wear === 'ynx_sleeveless') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M26 10 L22 24 L24 62 L56 62 L58 24 L54 10 Q40 19 26 10 Z" fill="#161e2e" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M23 30 L27 36 L24 50 Z" fill="#f8fafc"/><path d="M57 30 L53 36 L56 50 Z" fill="#f8fafc"/>
        <path d="M28 11 Q40 19 52 11" fill="none" stroke="#e2e8f0" stroke-width="2.2"/>
      </svg>`;
    }
    if (item.wear === 'ynx_hangul_char') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 Q40 19 24 10 Z" fill="#2f323a" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <line x1="11" y1="23" x2="18" y2="31" stroke="#f8fafc" stroke-width="4"/><line x1="69" y1="23" x2="62" y2="31" stroke="#f8fafc" stroke-width="4"/>
        <polygon points="56,55 56,62 51,62" fill="#ec4899"/>
      </svg>`;
    }
    if (item.wear === 'ynx_kor_lavender') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M27 10 L23 23 L21 62 L59 62 L57 23 L53 10 Q40 18 27 10 Z" fill="#e8e2f2" stroke="#020617" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M28 11 Q40 18 52 11" fill="none" stroke="#6d72c3" stroke-width="2.4"/>
        <path d="M23 23 L27 10 M57 23 L53 10" stroke="#6d72c3" stroke-width="2.4"/>
        <path d="M27 32 Q40 28 53 32" fill="none" stroke="#1e2a54" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="43" y="18" width="7" height="5" rx="0.8" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6"/><circle cx="46.5" cy="20.5" r="1.5" fill="#dc2626"/>
        <line x1="21" y1="60" x2="59" y2="60" stroke="#1e2a54" stroke-width="3.2"/>
      </svg>`;
    }
    if (item.wear === 'ynx_kor_orange') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 Q40 19 24 10 Z" fill="#f66343" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <line x1="15" y1="27" x2="65" y2="27" stroke="#f1f5f9" stroke-width="2.6" opacity="0.9"/>
        <rect x="44" y="17" width="7" height="5" rx="0.8" fill="#ffffff"/><circle cx="47.5" cy="19.5" r="1.5" fill="#dc2626"/>
        <circle cx="31" cy="20" r="1.5" fill="#ffffff"/><circle cx="34.5" cy="20" r="1.5" fill="#ffffff"/>
      </svg>`;
    }
    if (item.wear === 'pro_kor') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L46 18 L40 22 L34 18 Z" fill="#1d2d4e" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M24 27 Q31 44 25 60 L24 60 Z" fill="#7f1d2e" stroke="#f8fafc" stroke-width="1.6"/>
        <path d="M56 27 Q49 44 55 60 L56 60 Z" fill="#7f1d2e" stroke="#f8fafc" stroke-width="1.6"/>
        <line x1="24" y1="60" x2="56" y2="60" stroke="#f8fafc" stroke-width="2.6"/>
      </svg>`;
    }
    const art = {
      game: `<path d="M44 20 L31 42 L40 42 L34 62 L50 37 L41 37 L50 20 Z" fill="${item.c3}"/>`,
      wave: `<path d="M24 40 Q32 34 40 40 T56 40 L56 62 L24 62 Z" fill="${item.c2}" opacity="0.5"/><path d="M24 50 Q32 44 40 50 T56 50 L56 62 L24 62 Z" fill="${item.c2}"/><path d="M24 50 Q32 44 40 50 T56 50" fill="none" stroke="${item.c3}" stroke-width="2"/>`,
      petal: [[33, 30], [47, 38], [32, 48], [46, 55], [49, 25]].map(([x, y]) => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - 3}" rx="1.9" ry="3" fill="${item.c3}" transform="rotate(${a} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.3" fill="#facc15"/>`).join(''),
      galaxy: `<path d="M24 56 L56 30 L56 46 L36 62 L24 62 Z" fill="${item.c3}" opacity="0.55"/>` + [[30, 32], [38, 27], [49, 33], [35, 44], [51, 48], [43, 54], [29, 53], [44, 41]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1 + (i % 3) * 0.4}" fill="#fff"/>`).join(''),
      checker: Array.from({ length: 12 }, (_, i) => `<rect x="${24 + (i % 6) * 5.33}" y="${34 + Math.floor(i / 6) * 6}" width="5.4" height="6" fill="${(i + Math.floor(i / 6)) % 2 ? item.c2 : item.c3}"/>`).join(''),
    }[item.wear];
    if (art) {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L48 16 Q40 21 32 16 Z" fill="${item.c1}"/>${art}
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L48 16 Q40 21 32 16 Z" fill="none" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <path d="M32 15 Q40 21 48 15" fill="none" stroke="${item.collar}" stroke-width="3"/>
      </svg>`;
    }
    if (item.wear === 'grad_red') {
      // Ryder ST-10 Black -> Crimson -> White Diagonal Streak Gradient!
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <defs><linearGradient id="g_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#111827"/><stop offset="55%" stop-color="#dc2626"/><stop offset="100%" stop-color="#f8fafc"/></linearGradient></defs>
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L48 16 Q40 21 32 16 Z" fill="url(#g_${uid})" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <line x1="25" y1="52" x2="55" y2="34" stroke="#ffffff" stroke-width="3.5" opacity="0.75"/>
      </svg>`;
    }
    if (item.wear === 'sidemesh') {
      // Yonex KR-26YX National Team Jersey (Clean Solid + Side Contrast Mesh Panel!)
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L48 16 Q40 21 32 16 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <path d="M24 27 L30 30 L30 61 L24 61 Z" fill="${item.c2}"/>
        <path d="M56 27 L50 30 L50 61 L56 61 Z" fill="${item.c2}"/>
        <circle cx="48" cy="24" r="2.2" fill="${item.c3}"/>
      </svg>`;
    }
    if (item.wear === 'black_flare') {
      // Yonex AX-26029M Black Honeycomb + White/Magenta Side Flare + Neon Yellow Sleeve Trim!
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L48 16 Q40 21 32 16 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <path d="M24 26 L30 38 L24 58 Z" fill="#ffffff"/><path d="M24 38 L29 44 L24 50 Z" fill="${item.c3}"/>
        <path d="M56 26 L50 38 L56 58 Z" fill="#ffffff"/><path d="M56 38 L51 44 L56 50 Z" fill="${item.c3}"/>
        <line x1="11" y1="23" x2="18" y2="31" stroke="#eab308" stroke-width="2.5"/>
        <line x1="69" y1="23" x2="62" y2="31" stroke="#eab308" stroke-width="2.5"/>
      </svg>`;
    }
    if (item.wear === 'casual') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M24 11 L8 23 L17 34 L23 29 L23 63 L57 63 L57 29 L63 34 L72 23 L56 11 Q40 21 24 11 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <path d="M31 12 Q40 20 49 12" fill="none" stroke="${item.c2}" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="28" y="25" width="24" height="14" rx="3" fill="${item.c2}" stroke="${item.c3}" stroke-width="1.8"/>
      </svg>`;
    }
    if (item.wear === 'anorak') {
      return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
        <path d="M25 8 L55 8 L56 14 L71 24 L64 35 L57 30 L57 63 L23 63 L23 30 L16 35 L9 24 L24 14 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <rect x="24" y="22" width="32" height="12" fill="${item.c2}"/>
        <rect x="24" y="34" width="32" height="4" fill="${item.c3}"/>
        <line x1="40" y1="10" x2="40" y2="36" stroke="#020617" stroke-width="2.5"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 80 72" class="w-16 h-14 drop-shadow-md">
      <path d="M24 10 L10 22 L18 32 L24 27 L24 62 L56 62 L56 27 L62 32 L70 22 L56 10 L48 16 Q40 21 32 16 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
      <path d="M24 22 L40 32 L56 22 L56 30 L40 40 L24 30 Z" fill="${item.c3}"/>
      <path d="M10 22 L18 32 L24 27 L24 16 Z" fill="${item.c2}" opacity="0.85"/>
      <path d="M70 22 L62 32 L56 27 L56 16 Z" fill="${item.c2}" opacity="0.85"/>
    </svg>`;
  }
  if (tab === 'shoe') {
    const side = {
      wind: `<path d="M26 40 Q44 30 62 40 M28 35 Q42 27 54 34 M30 30 Q38 25 46 29" fill="none" stroke="${item.c3}" stroke-width="2"/>`,
      sprint: `<path d="M32 43 L37 29 L42 29 L37 43 Z M48 43 L52 33 L57 33 L53 43 Z" fill="${item.c2}"/><path d="M40 43 L45 30 L49 31 L45 43 Z" fill="${item.c3}"/>`,
      flame: `<path d="M24 44 L32 28 L34 38 L44 31 L45 40 L56 35 L58 44 Z" fill="${item.c2}"/><path d="M28 44 L33 36 L35 41 L43 37 L45 44 Z" fill="#fbbf24"/>`,
      jump: `<path d="M24 44 Q32 28 42 38 T62 40 L62 44 Z" fill="${item.c3}"/><path d="M42 44 Q50 34 62 40 L62 44 Z" fill="${item.c2}"/>`,
      cloud: `<path d="M28 43 a5 5 0 0 1 2 -9 a8 8 0 0 1 14 -1 a6 6 0 0 1 9 10 Z" fill="${item.c3}"/>`,
      star: `<path d="M42 27 l2.6 5.4 5.9 .8 -4.3 4.1 1.1 5.9 -5.3 -2.9 -5.3 2.9 1.1 -5.9 -4.3 -4.1 5.9 -.8 Z" fill="${item.c3}"/>`,
      wing: `<path d="M26 43 Q44 42 60 36 Q48 36 42 37 Q50 33 54 29 Q44 31 36 35 Q42 29 43 25 Q32 30 26 43 Z" fill="${item.c3}"/>`,
    }[item.style] || '';
    return `<svg viewBox="0 0 88 64" class="w-16 h-14 drop-shadow-md">
      <path d="M12 45 L14 22 Q24 27 33 18 L49 30 L74 34 Q82 36 80 46 L12 46 Z" fill="${item.c1}" stroke="#020617" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M14 22 Q18 25 22 24 L21 44 L13 44 Z" fill="${item.c2}"/><path d="M72 35 Q81 37 79 44 L68 44 Z" fill="${item.c2}"/>${side}
      <path d="M36 23 l6 -3 M41 27 l6 -3 M46 31 l6 -3" stroke="#f8fafc" stroke-width="2.6" stroke-linecap="round"/>
      <rect x="10" y="45" width="70" height="6" rx="3" fill="#f8fafc" stroke="#020617" stroke-width="2"/><rect x="12" y="50.5" width="66" height="3" rx="1.5" fill="${item.c2}"/>
    </svg>`;
  }
  if (tab === 'racket') {
    return `<svg viewBox="0 0 76 76" class="w-16 h-14 drop-shadow-md">
      <g transform="rotate(32 38 38)">
        <ellipse cx="38" cy="23" rx="15" ry="19" fill="rgba(255,255,255,0.14)" stroke="${item.c1}" stroke-width="4.5"/>
        <path d="M26 14 Q38 6 50 14" fill="none" stroke="${item.c2}" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="29" y1="9" x2="29" y2="37" stroke="#e2e8f0" stroke-width="0.9" opacity="0.7"/>
        <line x1="38" y1="5" x2="38" y2="41" stroke="#e2e8f0" stroke-width="0.9" opacity="0.7"/>
        <line x1="47" y1="9" x2="47" y2="37" stroke="#e2e8f0" stroke-width="0.9" opacity="0.7"/>
        <line x1="24" y1="16" x2="52" y2="16" stroke="#e2e8f0" stroke-width="0.9" opacity="0.7"/>
        <line x1="24" y1="24" x2="52" y2="24" stroke="#e2e8f0" stroke-width="0.9" opacity="0.7"/>
        <line x1="26" y1="32" x2="50" y2="32" stroke="#e2e8f0" stroke-width="0.9" opacity="0.7"/>
        <rect x="36.2" y="41" width="3.6" height="17" fill="${item.c1}"/>
        <rect x="34.5" y="57" width="7" height="15" rx="2" fill="${item.c3}" stroke="#020617" stroke-width="2"/>
      </g>
    </svg>`;
  }
  if (tab === 'sleeve') {
    if (item.id === 'none') {
      return `<svg viewBox="0 0 76 64" class="w-16 h-14 opacity-60"><circle cx="38" cy="32" r="20" fill="none" stroke="#94a3b8" stroke-width="3" stroke-dasharray="5 4"/><line x1="24" y1="46" x2="52" y2="18" stroke="#94a3b8" stroke-width="3"/></svg>`;
    }
    if (item.brand === 'ENERCORE') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md">
        <path d="M18 14 L34 10 L58 52 L44 58 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <path d="M23 19 L35 16 M27 26 L41 22 M32 34 L46 30 M37 42 L51 38 M42 50 L55 46" stroke="${item.c2}" stroke-width="2.6" stroke-linecap="round" opacity="0.92"/>
        <path d="M25 14 L49 54" stroke="${item.c2}" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.75"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md">
      <path d="M18 14 L34 10 L58 52 L44 58 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
      <path d="M26 22 L38 19 L49 41 L37 45 Z" fill="${item.c2}" opacity="0.88"/>
      <line x1="18" y1="14" x2="34" y2="10" stroke="${item.c2}" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="44" y1="58" x2="58" y2="52" stroke="${item.c2}" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (tab === 'legsleeve') {
    if (item.id === 'none') {
      return `<svg viewBox="0 0 76 64" class="w-16 h-14 opacity-60"><circle cx="38" cy="32" r="20" fill="none" stroke="#94a3b8" stroke-width="3" stroke-dasharray="5 4"/><line x1="24" y1="46" x2="52" y2="18" stroke="#94a3b8" stroke-width="3"/></svg>`;
    }
    if (item.style === 'knee') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md">
        <path d="M26 14 Q40 10 54 14 L52 54 Q40 58 28 54 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="40" cy="34" rx="9" ry="7" fill="none" stroke="${item.c2}" stroke-width="3"/>
        <line x1="27" y1="20" x2="53" y2="20" stroke="${item.c2}" stroke-width="3"/>
        <line x1="28" y1="48" x2="52" y2="48" stroke="${item.c2}" stroke-width="3"/>
      </svg>`;
    }
    if (item.style === 'full') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md">
        <path d="M26 8 L54 8 L50 32 L47 60 L33 60 L30 32 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
        <path d="M29 18 L51 18 L49 25 L31 25 Z" fill="${item.c2}" opacity="0.9"/>
        <ellipse cx="40" cy="34" rx="7" ry="5" fill="none" stroke="${item.c2}" stroke-width="2.5"/>
        <path d="M33 48 L47 48 L46 53 L34 53 Z" fill="${item.c2}" opacity="0.85"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md">
      <path d="M24 12 L56 12 L50 58 L30 58 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
      <path d="M26 18 L54 18 L53 24 L27 24 Z" fill="${item.c2}" opacity="0.92"/>
      <path d="M34 30 L46 30 L44 48 L36 48 Z" fill="${item.c2}" opacity="0.35"/>
      <line x1="30" y1="53" x2="50" y2="53" stroke="${item.c2}" stroke-width="2.5"/>
    </svg>`;
  }
  if (tab === 'hair') {
    if (item.id === 'bob') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M22 36 Q20 12 40 12 Q60 12 58 36 L61 54 Q52 58 48 52 L48 34 Q40 28 32 34 L32 52 Q28 58 19 54 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    if (item.id === 'ponytail') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M22 38 Q22 14 42 14 Q58 14 58 34 Z" fill="${item.c1}" stroke="#020617" stroke-width="3"/><path d="M54 22 Q72 22 68 52 Q58 46 56 30 Z" fill="${item.c1}" stroke="#020617" stroke-width="3"/><circle cx="55" cy="24" r="4.5" fill="${item.c2}" stroke="#020617" stroke-width="2"/></svg>`;
    }
    if (item.id === 'comma') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M20 40 Q18 12 40 12 Q62 12 60 40 Q52 26 42 36 Q38 22 20 40 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    if (item.id === 'bald') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><circle cx="40" cy="36" r="20" fill="${item.c1}" stroke="#020617" stroke-width="3"/><ellipse cx="47" cy="24" rx="5.5" ry="2.8" transform="rotate(-25 47 24)" fill="#ffffff" opacity="0.85"/><path d="M52 14 L56 10 M58 19 L63 17" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    }
    if (item.id === 'leaf') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M18 46 Q18 12 40 12 Q62 12 62 46 Q52 44 48 32 Q40 24 32 32 Q28 44 18 46 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    if (item.id === 'guile') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M20 42 Q18 14 38 10 L58 18 Q62 32 56 44 Q48 32 42 36 Q34 22 20 42 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    if (item.id === 'hippie') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><circle cx="24" cy="30" r="9" fill="${item.c1}" stroke="#020617" stroke-width="2.5"/><circle cx="22" cy="44" r="9" fill="${item.c1}" stroke="#020617" stroke-width="2.5"/><circle cx="56" cy="30" r="9" fill="${item.c1}" stroke="#020617" stroke-width="2.5"/><circle cx="58" cy="44" r="9" fill="${item.c1}" stroke="#020617" stroke-width="2.5"/><path d="M24 28 Q40 8 56 28 Q40 22 24 28 Z" fill="${item.c1}" stroke="#020617" stroke-width="2.5"/></svg>`;
    }
    if (item.id === 'hime') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M20 18 Q40 8 60 18 L62 58 L50 58 L50 30 L30 30 L30 58 L18 58 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    if (item.id === 'pomade') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M22 36 Q24 10 56 14 Q62 22 58 36 Q42 26 22 36 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/><path d="M30 22 Q44 16 54 22" fill="none" stroke="${item.c2}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    }
    if (item.id === 'wolf') {
      return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M18 48 L22 18 Q40 8 58 18 L62 48 L52 56 L48 34 Q40 26 32 34 L28 56 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    return `<svg viewBox="0 0 80 68" class="w-16 h-14 drop-shadow-md"><path d="M22 38 Q20 12 40 12 Q60 12 58 38 L52 30 Q40 24 28 32 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/></svg>`;
  }
  if (tab === 'wrist') {
    return `<svg viewBox="0 0 80 64" class="w-16 h-14 drop-shadow-md">
      <rect x="18" y="16" width="44" height="32" rx="10" fill="${item.c1}" stroke="#020617" stroke-width="3"/>
      <rect x="20" y="28" width="40" height="8" fill="${item.c2}"/>
      <line x1="28" y1="18" x2="28" y2="46" stroke="#020617" stroke-width="1.2" opacity="0.25"/>
      <line x1="52" y1="18" x2="52" y2="46" stroke="#020617" stroke-width="1.2" opacity="0.25"/>
    </svg>`;
  }
  if (item.id === 'shades') {
    return `<svg viewBox="0 0 84 56" class="w-16 h-14 drop-shadow-md">
      <path d="M8 22 Q42 14 76 22 L72 38 Q56 42 45 32 L39 32 Q28 42 12 38 Z" fill="${item.c1}" stroke="#020617" stroke-width="3"/>
      <path d="M16 25 L34 23 L26 33 Z" fill="#ffffff" opacity="0.45"/>
      <path d="M50 23 L68 25 L60 33 Z" fill="#ffffff" opacity="0.45"/>
    </svg>`;
  }
  if (item.id === 'crown') {
    return `<svg viewBox="0 0 80 64" class="w-16 h-14 drop-shadow-md">
      <path d="M12 48 L8 20 L26 32 L40 12 L54 32 L72 20 L68 48 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="40" cy="36" r="4.5" fill="${item.c3}"/>
      <circle cx="24" cy="39" r="3" fill="#38bdf8"/>
      <circle cx="56" cy="39" r="3" fill="#38bdf8"/>
    </svg>`;
  }
  if (item.id === 'no_band') {
    return `<svg viewBox="0 0 76 64" class="w-16 h-14 opacity-60"><circle cx="38" cy="32" r="20" fill="none" stroke="#94a3b8" stroke-width="3" stroke-dasharray="5 4"/><line x1="24" y1="46" x2="52" y2="18" stroke="#94a3b8" stroke-width="3"/></svg>`;
  }
  const hat = {
    visor: `<path d="M16 32 Q42 12 68 32 L66 40 Q42 24 18 40 Z" fill="${item.c1}"/><path d="M22 38 Q48 22 66 38 Q80 46 76 50 Q50 38 24 46 Z" fill="${item.c1}"/><path d="M18 36 Q42 18 66 36" fill="none" stroke="${item.c2}" stroke-width="3"/>`,
    ears: `<path d="M14 50 Q14 20 42 20 Q70 20 70 50" fill="none" stroke="${item.c1}" stroke-width="6"/><path d="M18 30 L20 6 L38 20 Z M66 30 L64 6 L46 20 Z" fill="${item.c1}"/><path d="M22 24 L23 13 L31 20 Z M62 24 L61 13 L53 20 Z" fill="${item.c2}"/>`,
    sprout: `<path d="M42 52 L42 30" stroke="${item.c1}" stroke-width="5" stroke-linecap="round"/><path d="M42 30 Q44 10 68 12 Q66 32 42 30 Z" fill="${item.c1}"/><path d="M42 30 Q40 14 18 16 Q20 34 42 30 Z" fill="${item.c2}"/>`,
  }[item.hbStyle];
  if (hat) return `<svg viewBox="0 0 84 58" class="w-16 h-14 drop-shadow-md"><g stroke-linejoin="round">${hat}</g></svg>`;
  if (item.hbStyle === 'ribbed') {
    // Wide Beige Ribbed-Knit Headband SVG (like 8220.jpg!)
    return `<svg viewBox="0 0 84 58" class="w-16 h-14 drop-shadow-md">
      <path d="M10 34 Q42 12 74 34 L70 48 Q42 30 14 48 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
      <path d="M22 28 L20 43 M30 24 L29 39 M38 22 L38 37 M46 22 L46 37 M54 24 L55 39 M62 28 L64 43" stroke="${item.c2}" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }
  if (item.hbStyle === 'melange') {
    // Wide Cooling Melange Gray Headband SVG (like 8222.jpg!)
    return `<svg viewBox="0 0 84 58" class="w-16 h-14 drop-shadow-md">
      <path d="M10 34 Q42 12 74 34 L70 48 Q42 30 14 48 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
      <path d="M18 33 Q42 18 66 33" fill="none" stroke="${item.c2}" stroke-width="2.4" stroke-dasharray="6 4"/>
      <path d="M16 39 Q42 24 68 39" fill="none" stroke="${item.c3}" stroke-width="2.4" stroke-dasharray="5 3"/>
      <path d="M18 44 Q42 29 66 44" fill="none" stroke="${item.c2}" stroke-width="2" stroke-dasharray="7 4"/>
    </svg>`;
  }
  if (item.hbStyle === 'solid') {
    // Wide Matte Black Athletic Wrap SVG (like 8218.jpg!)
    return `<svg viewBox="0 0 84 58" class="w-16 h-14 drop-shadow-md">
      <path d="M10 34 Q42 12 74 34 L70 48 Q42 30 14 48 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
      <path d="M14 35 Q42 17 70 35" fill="none" stroke="${item.c2}" stroke-width="1.6" stroke-dasharray="4 3"/>
      <path d="M16 44 Q42 27 68 44" fill="none" stroke="${item.c2}" stroke-width="1.6" stroke-dasharray="4 3"/>
    </svg>`;
  }
  // Wide Pro Team / National / Gold Headband SVG
  return `<svg viewBox="0 0 84 58" class="w-16 h-14 drop-shadow-md">
    <path d="M10 34 Q42 12 74 34 L70 48 Q42 30 14 48 Z" fill="${item.c1}" stroke="#020617" stroke-width="3" stroke-linejoin="round"/>
    <path d="M14 38 Q42 21 70 38" fill="none" stroke="${item.c2}" stroke-width="4" stroke-linecap="round"/>
    <rect x="36" y="25" width="12" height="7" rx="2" fill="${item.c2}" stroke="#020617" stroke-width="1.5"/>
  </svg>`;
}
let activeShopTab = 'outfit';

function getLocalGearSet(overrideOutfitId) {
  return {
    backName: userProfile.nickname || '',
    charId: normalizeCharId(userProfile.charId, userProfile.isFemale),
    outfit: overrideOutfitId || userProfile.equippedOutfit || 'default',
    shoe: userProfile.equippedShoe || 'default',
    acc: userProfile.equippedAcc || 'no_band',
    sleeve: userProfile.equippedSleeve || 'none',
    legsleeve: userProfile.equippedLegSleeve || 'none',
    wrist: userProfile.equippedWrist || 'none',
    stencil: userProfile.equippedStencil || 'none',
    grip: userProfile.equippedGrip || 'default',
    hair: userProfile.equippedHair || (userProfile.isFemale ? 'ponytail' : 'twoblock'),
    skinColor: userProfile.skinColor || 'orig',
    hairColor: userProfile.hairColor || 'orig',
  };
}

// Cached Procedural 3D Pattern Textures so Shop/Locker patterns appear identically on the 3D character!
const gearTexCache = new Map();
function setGearTexCache(k, tex) {
  const maxC = isMobileViewport ? 10 : 20;
  while (gearTexCache.size >= maxC) {
    const oldK = gearTexCache.keys().next().value;
    gearTexCache.get(oldK)?.dispose?.();
    gearTexCache.delete(oldK);
  }
  gearTexCache.set(k, tex);
  return tex;
}
function hexNumToCss(n) {
  return '#' + Number(n).toString(16).padStart(6, '0');
}

function getJerseyPatternTexture(out, cp, backName = '') {
  const cleanName = String(backName || '').trim().slice(0, 8);
  const key = `jersey_real_${out.id}_${cp.id}_${cleanName}`;
  if (gearTexCache.has(key)) return gearTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const baseCol = out.top !== null ? out.c1 : hexNumToCss(cp.defTop);
  const accCol  = out.top !== null ? out.c2 : hexNumToCss(cp.defSleeve);
  const strCol  = out.top !== null ? out.c3 : hexNumToCss(cp.defTrim);
  g.fillStyle = baseCol; g.fillRect(0, 0, 512, 512);

  if (out.wear === 'plain') {
    // Pure Unbranded Plain White Basic Tee (clean cotton texture + subtle collar seam only!)
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#f1f5f9'; g.fillRect(0, 0, 512, 18);
    g.strokeStyle = 'rgba(148,163,184,0.22)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 20); g.lineTo(512, 20); g.stroke();
  } else if (out.wear === 'cas_court') {
    // Photo 1: Yonex AX-25042U White Oversized Tee + Iconic Green Badminton Court & Blue Net Back Illustration!
    g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#e2e8f0'; g.fillRect(0, 0, 512, 18);
    // Subtle small blue chest mark (front x ~ 160)
    g.fillStyle = '#2563eb'; g.font = '900 18px "Noto Sans KR", sans-serif'; g.textAlign = 'center';
    g.fillText('CLEAR', 166, 130);
    // ICONIC BACK GREEN COURT GRAPHIC (back x ~ 384)
    g.fillStyle = '#10b981';
    g.beginPath(); g.moveTo(324, 130); g.lineTo(444, 130); g.lineTo(476, 360); g.lineTo(292, 360); g.closePath(); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 4;
    g.strokeRect(326, 132, 116, 226);
    g.beginPath(); g.moveTo(384, 132); g.lineTo(384, 358); g.stroke();
    // Blue checkered net across the illustrated court
    g.fillStyle = '#2563eb'; g.fillRect(306, 200, 156, 36);
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    for (let nx = 314; nx < 460; nx += 14) { g.beginPath(); g.moveTo(nx, 200); g.lineTo(nx, 236); g.stroke(); }
    g.fillStyle = '#2563eb'; g.font = '900 20px "Black Han Sans", sans-serif'; g.fillText('GAME · SET · MATCH', 384, 396);
  } else if (out.wear === 'cas_mascot') {
    // Photo 3: Technist 25SS Pastel Sky-Blue Casual Tee + Cute Mascot Back Print!
    g.fillStyle = '#dbeafe'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#bfdbfe'; g.fillRect(0, 0, 512, 18);
    // Cute pastel badminton mascot graphic on back (x ~ 384)
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1e293b'; g.lineWidth = 6;
    g.beginPath(); g.arc(384, 210, 56, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(344, 162, 18, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(424, 162, 18, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#0f172a';
    g.beginPath(); g.arc(366, 205, 6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(402, 205, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fda4af';
    g.beginPath(); g.arc(352, 222, 8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(416, 222, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f59e0b'; g.fillRect(354, 266, 60, 44);
    g.fillStyle = '#1e3a8a'; g.font = 'italic 800 20px "Noto Sans KR", sans-serif'; g.textAlign = 'center';
    g.fillText('HC PRO', 384, 344);
  } else if (out.wear === 'grad_red') {
    // Photo 6: Ryder ST-10 Jet Black -> Crimson Red -> Crisp White Diagonal Light-Streak Gradient!
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#0f172a'); gr.addColorStop(0.32, '#111827'); gr.addColorStop(0.68, '#dc2626'); gr.addColorStop(0.92, '#f8fafc'); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    // Diagonal radiant white streak across chest & back
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 22;
    g.beginPath(); g.moveTo(0, 420); g.lineTo(256, 260); g.lineTo(512, 420); g.stroke();
    g.fillStyle = '#ffffff'; g.font = '900 34px "Black Han Sans", sans-serif'; g.textAlign = 'center';
    g.fillText('HICLEAR', 128, 172); if (out.id !== 'story_kor_pro') g.fillText('HICLEAR', 384, 172);
  } else if (out.wear === 'grad_pink') {
    // Photo 5: Victor White -> Hot-Pink Shoulder Speed Lines -> Black Lower Gradient!
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#f8fafc'); gr.addColorStop(0.45, '#fdf2f8'); gr.addColorStop(0.68, '#f472b6'); gr.addColorStop(0.88, '#18181b'); gr.addColorStop(1, '#09090b');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    // Hot-pink horizontal speed stripes across shoulders
    g.fillStyle = '#ec4899';
    for (let y = 18; y < 102; y += 14) g.fillRect(0, y, 512, 6);
    g.fillStyle = '#18181b'; g.font = '900 30px "Black Han Sans", sans-serif'; g.textAlign = 'center';
    g.fillText('HICLEAR', 128, 174); g.fillText('HICLEAR', 384, 174);
  } else if (out.wear === 'sidemesh') {
    // Photo 2: Yonex KR-26YX National Team Navy/Mint or Peach/Pink with Clean Side Contrast Panels!
    g.fillStyle = baseCol; g.fillRect(0, 0, 512, 512);
    // Subtle geometric jacquard diamond weave
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2;
    for (let y = 0; y < 512; y += 36) for (let x = 0; x < 512; x += 36) { g.strokeRect(x, y, 26, 26); }
    // Crisp side-rib contrast mesh panels (left & right torso flanks at x=0, 256, 512)
    g.fillStyle = accCol; g.fillRect(0, 110, 38, 402); g.fillRect(220, 110, 72, 402); g.fillRect(474, 110, 38, 402);
    // Crisp V-neck piping
    g.fillStyle = strCol; g.fillRect(0, 0, 512, 16);
    g.fillStyle = strCol; g.font = '900 26px "Noto Sans KR", sans-serif'; g.textAlign = 'center';
    g.fillText('KOREA', 384, 168);
  } else if (out.wear === 'black_flare') {
    // Photo 4: Yonex AX-26029M Stealth Black Honeycomb + White/Magenta Side Flare + Neon Yellow Logo!
    g.fillStyle = '#111827'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2;
    for (let y = 0; y < 512; y += 28) for (let x = 0; x < 512; x += 28) { g.strokeRect(x, y, 20, 20); }
    // White collar trim + side white/magenta gradient flare panels
    g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 512, 18);
    [0, 234, 476].forEach((sx) => {
      const fl = g.createLinearGradient(0, 140, 0, 480);
      fl.addColorStop(0, '#ffffff'); fl.addColorStop(0.5, '#ec4899'); fl.addColorStop(1, '#ffffff');
      g.fillStyle = fl; g.fillRect(sx, 140, 36, 350);
    });
    g.fillStyle = '#eab308'; g.font = '900 22px "Black Han Sans", sans-serif'; g.textAlign = 'center';
    g.fillText('CLEAR', 166, 134); if (out.id !== 'story_olympic_gold') g.fillText('HIGH CLEAR', 384, 150);
  } else if (out.wear === 'casual') {
    // Trendy Casual Cotton Tee: soft matte cotton knit + minimalist retro chest box graphic + clean back!
    g.fillStyle = 'rgba(0,0,0,0.03)';
    for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 512, 2);
    // Clean rib-knit round collar
    g.fillStyle = accCol; g.fillRect(0, 0, 512, 24);
    // Front Chest Retro Box Logo Graphic (x ~ 128 center on Lathe/Cylinder UV)
    g.fillStyle = accCol; g.beginPath(); g.roundRect(62, 140, 132, 82, 12); g.fill();
    g.strokeStyle = strCol; g.lineWidth = 6; g.stroke();
    g.fillStyle = strCol; g.font = '900 26px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CLEAR', 128, 172);
    g.fillStyle = baseCol; g.font = '800 15px "Noto Sans KR", sans-serif';
    g.fillText('CLUB DAILY', 128, 202);
    // Back Minimalist Street Graphic Tag (x ~ 384)
    g.fillStyle = accCol; g.globalAlpha = 0.85;
    g.font = '900 22px "Black Han Sans", sans-serif';
    g.fillText('GAME ROUTINE', 384, 150);
    g.fillStyle = strCol; g.fillRect(334, 172, 100, 6);
    g.globalAlpha = 1.0;
  } else if (out.wear === 'anorak') {
    // 2026 S/S Half-Zip Anorak Warmup: bold horizontal chest color-block + center zipper + kangaroo pocket!
    g.fillStyle = accCol; g.fillRect(0, 110, 512, 98);
    g.fillStyle = strCol; g.fillRect(0, 208, 512, 18);
    // High stand-collar trim
    g.fillStyle = '#0f172a'; g.fillRect(0, 0, 512, 34);
    g.fillStyle = strCol; g.fillRect(0, 34, 512, 8);
    // Front half-zipper track + pull tab (x ~ 128)
    g.fillStyle = '#0f172a'; g.fillRect(123, 0, 10, 224);
    g.fillStyle = strCol; g.beginPath(); g.roundRect(119, 214, 18, 22, 5); g.fill();
    // Front kangaroo pouch pocket
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.roundRect(66, 300, 124, 92, 12); g.fill();
    g.strokeStyle = accCol; g.lineWidth = 4; g.stroke();
    // Back subtle warm-up print
    g.fillStyle = '#0f172a'; g.font = '900 28px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('HIGH CLEAR PRO', 384, 158);
  } else {
    // Tournament Game Wear: breathable honeycomb mesh + dynamic V-chevron + Korea/High Clear back print!
    g.fillStyle = 'rgba(255,255,255,0.065)';
    for (let y = 0; y < 512; y += 16) for (let x = (y % 32 === 0 ? 0 : 8); x < 512; x += 16) g.fillRect(x, y, 3, 3);
    g.fillStyle = strCol;
    g.beginPath(); g.moveTo(0, 156); g.lineTo(128, 232); g.lineTo(256, 156); g.lineTo(384, 232); g.lineTo(512, 156);
    g.lineTo(512, 212); g.lineTo(384, 288); g.lineTo(256, 212); g.lineTo(128, 288); g.lineTo(0, 212); g.closePath(); g.fill();
    g.fillStyle = accCol;
    g.beginPath(); g.moveTo(0, 224); g.lineTo(128, 300); g.lineTo(256, 224); g.lineTo(384, 300); g.lineTo(512, 224);
    g.lineTo(512, 246); g.lineTo(384, 322); g.lineTo(256, 246); g.lineTo(128, 322); g.lineTo(0, 246); g.closePath(); g.fill();
    g.fillStyle = accCol; g.fillRect(0, 0, 512, 42);
    g.fillStyle = strCol; g.fillRect(0, 42, 512, 14);
    g.fillStyle = accCol; g.fillRect(0, 0, 20, 512); g.fillRect(246, 0, 20, 512); g.fillRect(492, 0, 20, 512);
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.92;
    g.font = '900 28px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(out.id.startsWith('kor') || out.id.includes('kor') ? 'KOREA' : 'HIGH CLEAR', 384, 118);
    g.font = '900 76px "Black Han Sans", sans-serif';
    g.strokeStyle = 'rgba(2,6,23,0.65)'; g.lineWidth = 8;
    g.strokeText('01', 384, 368); g.fillText('01', 384, 368);
    g.fillStyle = accCol; g.beginPath(); g.arc(166, 120, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(166, 120, 7, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1.0;
  }

  // Dedicated Trendy Streetwear Tops: Melange Hoodie, Collegiate Sweatshirt, Retro 2-Stripe Track Jacket!
  if (out.wear === 'hoodie') {
    g.fillStyle = baseCol; g.fillRect(0, 0, 512, 512);
    // Authentic Korean Heather-Gray Melange speckled fleece knit texture!
    for (let i = 0; i < 4200; i++) {
      const mx = (i * 73) % 512, my = (i * 137) % 512;
      g.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.22)' : 'rgba(30,41,59,0.12)';
      g.fillRect(mx, my, 2, 1);
    }
    // Subtle minimal left-chest woven emblem + ribbed waist hem band
    g.fillStyle = '#334155'; g.font = '900 18px "Black Han Sans", sans-serif'; g.textAlign = 'center';
    g.fillText('HC · 26', 164, 150);
    g.fillStyle = 'rgba(15,23,42,0.14)'; g.fillRect(0, 456, 512, 56);
    g.fillStyle = 'rgba(15,23,42,0.16)';
    for (let x = 0; x < 512; x += 6) g.fillRect(x, 458, 2, 54);
  } else if (out.wear === 'sweatshirt') {
    g.fillStyle = baseCol; g.fillRect(0, 0, 512, 512);
    // Heavyweight French terry cotton grain + V-gusset rib collar + clean collegiate chest graphic
    for (let i = 0; i < 2400; i++) {
      const mx = (i * 97) % 512, my = (i * 151) % 512;
      g.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
      g.fillRect(mx, my, 2, 1);
    }
    const isLightTop = (out.top === 0xf5f0e6 || out.top === 0xf8fafc);
    const inkCol = isLightTop ? '#1e293b' : '#f8fafc';
    // Classic sweatshirt V-stitch triangle under collar
    g.strokeStyle = isLightTop ? 'rgba(30,41,59,0.25)' : 'rgba(255,255,255,0.28)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(108, 42); g.lineTo(128, 72); g.lineTo(148, 42); g.stroke();
    // Minimalist Korean streetwear chest typography
    g.fillStyle = inkCol; g.globalAlpha = 0.88;
    g.font = '900 24px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('HIGH CLEAR', 128, 178);
    g.font = '700 11px "Noto Sans KR", sans-serif';
    g.fillText('SEOUL BADMINTON CLUB · EST. 2026', 128, 206);
    g.globalAlpha = 1.0;
    // Ribbed bottom waistband
    g.fillStyle = isLightTop ? 'rgba(30,41,59,0.10)' : 'rgba(0,0,0,0.22)'; g.fillRect(0, 456, 512, 56);
    for (let x = 0; x < 512; x += 6) g.fillRect(x, 458, 2, 54);
  } else if (out.wear === 'track') {
    g.fillStyle = baseCol; g.fillRect(0, 0, 512, 512);
    // Classic retro athletic tricot sheen + center full-zip line + twin crisp side stripes!
    g.fillStyle = '#f8fafc';
    g.fillRect(126, 20, 4, 492);
    // Side twin racing stripes
    g.fillRect(0, 0, 10, 512); g.fillRect(16, 0, 10, 512);
    g.fillRect(244, 0, 10, 512); g.fillRect(260, 0, 10, 512);
    g.fillRect(486, 0, 10, 512); g.fillRect(502, 0, 10, 512);
    // Left chest vintage crest
    g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(174, 152, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = '900 12px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('HC', 174, 153);
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(0, 464, 512, 48);
  }

  // STORY-EXCLUSIVE BACK-OF-JERSEY NICKNAME MARKING (ONLY for Story 12★ Korea & 36★ Olympic Gold! Zero stat effect!)
  if (out.id === 'story_olympic_gold' || out.id === 'story_kor_pro') {
    const displayNick = cleanName || 'PLAYER';
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const isGold36 = (out.id === 'story_olympic_gold');
    // Huge, crisp, undistorted back typography centered on the flat mid-upper torso (y = 268)
    const fontSize = displayNick.length <= 3 ? 64 : (displayNick.length <= 5 ? 52 : 40);

    if (isGold36) {
      // 👑 36★ Olympic Gold Champion
      g.fillStyle = '#fde047';
      g.font = '900 22px "Pretendard Variable", "Noto Sans KR", sans-serif';
      g.strokeStyle = '#020617'; g.lineWidth = 6;
      g.strokeText('★ ★ ★  CHAMPION  ★ ★ ★', 384, 198);
      g.fillText('★ ★ ★  CHAMPION  ★ ★ ★', 384, 198);

      const goldGrad = g.createLinearGradient(290, 232, 478, 304);
      goldGrad.addColorStop(0, '#fef9c3');
      goldGrad.addColorStop(0.5, '#facc15');
      goldGrad.addColorStop(1, '#f59e0b');
      g.font = `900 ${fontSize}px "Pretendard Variable", "Black Han Sans", "Noto Sans KR", sans-serif`;
      g.strokeStyle = '#020617'; g.lineWidth = 11;
      g.strokeText(displayNick, 384, 268);
      g.fillStyle = goldGrad;
      g.fillText(displayNick, 384, 268);

      // Metallic 24K Gold Underline + 36★ Prestige Sub-mark
      g.fillStyle = '#fde047';
      g.fillRect(304, 316, 160, 7);
      g.font = '900 22px "Black Han Sans", "Noto Sans KR", sans-serif';
      g.strokeStyle = '#020617'; g.lineWidth = 6;
      g.strokeText('36★ LEGEND', 384, 352);
      g.fillStyle = '#fef08a';
      g.fillText('36★ LEGEND', 384, 352);
    } else {
      // 🏆 12★ Korea National Team
      g.fillStyle = '#f8fafc';
      g.font = '900 26px "Black Han Sans", "Noto Sans KR", sans-serif';
      g.strokeStyle = '#020617'; g.lineWidth = 6;
      g.strokeText('KOREA', 384, 198);
      g.fillText('KOREA', 384, 198);

      g.font = `900 ${fontSize}px "Pretendard Variable", "Black Han Sans", "Noto Sans KR", sans-serif`;
      g.strokeStyle = '#020617'; g.lineWidth = 11;
      g.strokeText(displayNick, 384, 268);
      g.fillStyle = '#ffffff';
      g.fillText(displayNick, 384, 268);

      // Bold Taegeuk Red + Blue Twin Bar + National Team Sub-mark
      g.fillStyle = '#ef4444'; g.fillRect(304, 316, 80, 8);
      g.fillStyle = '#38bdf8'; g.fillRect(384, 316, 80, 8);
      g.font = '900 20px "Pretendard Variable", "Noto Sans KR", sans-serif';
      g.strokeStyle = '#020617'; g.lineWidth = 5;
      g.strokeText('NATIONAL TEAM', 384, 352);
      g.fillStyle = '#bae6fd';
      g.fillText('NATIONAL TEAM', 384, 352);
    }
    g.restore();
  }

  // HIGH-CRAFT REAL GARMENT DETAILS PASS (Makes Shop Jerseys & Streetwear Look Like Real Desirable Clothes!)
  if (out.wear !== 'plain') {
    g.save();
    const isProJersey = (out.wear === 'game' || out.wear === 'grad_red' || out.wear === 'grad_pink' || out.wear === 'sidemesh' || out.wear === 'black_flare');
    if (isProJersey) {
      // 1) Tailored Pro BWF V-Neck Collar & Henley Placket with Micro-Buttons (front center x=128)
      g.fillStyle = '#0f172a';
      g.beginPath(); g.moveTo(96, 0); g.lineTo(128, 72); g.lineTo(160, 0); g.closePath(); g.fill();
      g.strokeStyle = strCol; g.lineWidth = 6;
      g.beginPath(); g.moveTo(96, 0); g.lineTo(128, 72); g.lineTo(160, 0); g.stroke();
      // Placket tab + 2 crisp buttons
      g.fillStyle = 'rgba(15,23,42,0.55)'; g.fillRect(120, 68, 16, 52);
      g.fillStyle = '#f8fafc';
      g.beginPath(); g.arc(128, 84, 3.2, 0, Math.PI * 2); g.arc(128, 104, 3.2, 0, Math.PI * 2); g.fill();

      // 2) Dynamic Asymmetric BWF 2026 Speed-Brush Shards across Front Chest
      g.globalAlpha = 0.28;
      g.fillStyle = strCol;
      g.beginPath(); g.moveTo(28, 290); g.lineTo(228, 130); g.lineTo(240, 168); g.lineTo(42, 336); g.closePath(); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.moveTo(52, 355); g.lineTo(212, 215); g.lineTo(220, 232); g.lineTo(62, 372); g.closePath(); g.fill();
      g.globalAlpha = 1.0;

      // 3) Authentic Breathable Micro-Vent Mesh Dots along Side Ribs
      g.fillStyle = 'rgba(255,255,255,0.16)';
      for (let my = 120; my < 460; my += 14) {
        for (let mx = 8; mx < 36; mx += 10) g.fillRect(mx, my, 3, 3);
        for (let mx = 238; mx < 274; mx += 10) g.fillRect(mx, my, 3, 3);
        for (let mx = 478; mx < 504; mx += 10) g.fillRect(mx, my, 3, 3);
      }

      // 4) Woven Left-Chest Pro Club Shield Crest (front-left x=176, y=132)
      g.fillStyle = '#0f172a';
      g.beginPath(); g.moveTo(164, 118); g.lineTo(190, 118); g.lineTo(190, 138); g.lineTo(177, 150); g.lineTo(164, 138); g.closePath(); g.fill();
      g.strokeStyle = strCol; g.lineWidth = 3; g.stroke();
      g.fillStyle = strCol; g.beginPath(); g.arc(177, 131, 5, 0, Math.PI * 2); g.fill();
    } else if (out.wear === 'hoodie') {
      // Real Korean Melange Hoodie: Stitched Front Kangaroo Pocket + Metallic Drawstring Eyelets + Clean Back Street Graphic!
      g.fillStyle = 'rgba(15,23,42,0.08)';
      g.beginPath(); g.moveTo(64, 318); g.lineTo(192, 318); g.lineTo(206, 444); g.lineTo(50, 444); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(15,23,42,0.28)'; g.lineWidth = 3; g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]);
      // Metallic grommet eyelets near collar
      g.fillStyle = '#64748b'; g.strokeStyle = '#e2e8f0'; g.lineWidth = 2;
      g.beginPath(); g.arc(114, 52, 5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(142, 52, 5, 0, Math.PI * 2); g.fill(); g.stroke();
      // Back minimalist Seoul Athletics typography
      g.fillStyle = '#1e293b'; g.globalAlpha = 0.78; g.textAlign = 'center';
      g.font = '900 28px "Black Han Sans", sans-serif'; g.fillText('SEOUL CLUB', 384, 210);
      g.font = '800 13px "Pretendard Variable", sans-serif'; g.fillText('ATHLEISURE · EDITION 2026', 384, 238);
      g.fillStyle = '#334155'; g.fillRect(334, 254, 100, 3);
      g.globalAlpha = 1.0;
    } else if (out.wear === 'track') {
      // Retro Track Jacket: Silver Zipper Teeth + Angled Side Zip Pockets!
      g.fillStyle = '#cbd5e1';
      for (let zy = 24; zy < 495; zy += 10) g.fillRect(124, zy, 8, 4);
      g.strokeStyle = 'rgba(248,250,252,0.55)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(56, 330); g.lineTo(84, 415); g.moveTo(200, 330); g.lineTo(172, 415); g.stroke();
    }
    g.restore();
  }

  // UNIVERSAL REAL-CLOTHES FABRIC & DRAPE FINISHING PASS (Upgrades ALL uniforms & casual tops from flat plastic to real garments!)
  // 1) Soft upper-collarbone & shoulder ambient shading + lower-hem depth shadow
  const topAO = g.createLinearGradient(0, 0, 0, 88);
  topAO.addColorStop(0, 'rgba(15,23,42,0.28)');
  topAO.addColorStop(1, 'rgba(15,23,42,0)');
  g.fillStyle = topAO; g.fillRect(0, 0, 512, 88);
  const botAO = g.createLinearGradient(0, 410, 0, 512);
  botAO.addColorStop(0, 'rgba(15,23,42,0)');
  botAO.addColorStop(1, 'rgba(15,23,42,0.24)');
  g.fillStyle = botAO; g.fillRect(0, 410, 512, 102);

  // 2) Natural subtle draped fabric fold creases (chest/waist/back drape depth!)
  const drawFold = (x1, y1, x2, y2, alpha) => {
    const fg = g.createLinearGradient(x1, y1, x2, y2);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, `rgba(15,23,42,${alpha})`);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.strokeStyle = fg; g.lineWidth = 14; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 18, x2, y2); g.stroke();
  };
  drawFold(62, 185, 118, 295, 0.085);
  drawFold(194, 185, 138, 295, 0.085);
  drawFold(76, 360, 124, 462, 0.075);
  drawFold(180, 360, 134, 462, 0.075);
  drawFold(328, 210, 384, 345, 0.075);
  drawFold(440, 210, 384, 345, 0.075);

  // 3) Crisp double-needle tailored side seams, shoulder seam & bottom hem stitch + tiny woven authentic hem tag!
  g.strokeStyle = 'rgba(15,23,42,0.22)'; g.lineWidth = 2; g.setLineDash([5, 4]);
  g.beginPath(); g.moveTo(0, 488); g.lineTo(512, 488); g.stroke();
  g.beginPath(); g.moveTo(0, 495); g.lineTo(512, 495); g.stroke();
  g.beginPath(); g.moveTo(256, 30); g.lineTo(256, 512); g.stroke();
  g.setLineDash([]);
  // Subtle woven side-hem authenticity label tag
  g.fillStyle = '#0f172a'; g.fillRect(198, 466, 26, 16);
  g.fillStyle = '#f8fafc'; g.fillRect(202, 471, 18, 3); g.fillRect(202, 476, 12, 2);

  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = maxAniso;
  setGearTexCache(key, tex);
  return tex;
}

function getSleevePatternTexture(item, isLeg = false) {
  const key = `slv_${isLeg ? 'leg' : 'arm'}_${item.id}`;
  if (gearTexCache.has(key)) return gearTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = item.c1 || '#111827'; g.fillRect(0, 0, 256, 256);
  const pat = item.c2 || '#38bdf8';
  if (item.brand === 'ENERCORE') {
    // Signature ENERSKIN C75 Geometric Silicone Taping Ribs!
    g.strokeStyle = pat; g.lineWidth = 10; g.lineCap = 'round';
    for (let y = 26; y <= 230; y += 34) {
      g.beginPath(); g.moveTo(12, y); g.lineTo(128, y - 16); g.lineTo(244, y); g.stroke();
    }
    g.strokeStyle = pat; g.lineWidth = 5; g.setLineDash([12, 8]);
    g.beginPath(); g.moveTo(64, 10); g.lineTo(64, 246); g.moveTo(192, 10); g.lineTo(192, 246); g.stroke();
    g.setLineDash([]);
  } else {
    // Signature ZAMST Dual Compression Bands + Patella / Knit Accent!
    g.fillStyle = pat;
    g.fillRect(0, 18, 256, 16);
    g.fillRect(0, 222, 256, 14);
    g.globalAlpha = 0.35; g.fillRect(0, 112, 256, 32); g.globalAlpha = 1.0;
    if (isLeg && (item.style === 'knee' || item.style === 'full')) {
      // 3D Patella Support Ring (ZG-MOTION style)
      g.strokeStyle = pat; g.lineWidth = 12;
      g.beginPath(); g.ellipse(128, 128, 44, 34, 0, 0, Math.PI * 2); g.stroke();
    } else {
      // Sleek vertical compression seam stripe
      g.fillStyle = pat; g.fillRect(118, 34, 20, 188);
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  setGearTexCache(key, tex);
  return tex;
}

function getShortsPatternTexture(out, cp) {
  const key = `shorts_v2_${out.id}_${cp.id}`;
  if (gearTexCache.has(key)) return gearTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  if (out.wear === 'plain') {
    g.fillStyle = '#111827'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, c.width, 14);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
    setGearTexCache(key, tex);
    return tex;
  }
  const base = out.shorts !== null ? hexNumToCss(out.shorts) : hexNumToCss(cp.defShorts);
  const trim = out.trim !== null ? hexNumToCss(out.trim) : hexNumToCss(cp.defTrim);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);

  if (out.pantsStyle === 'denim') {
    // Authentic Korean Washed Denim Fades + Contrast Ochre-Gold Topstitching + Curved Front Pockets & Rivets!
    const _dWash = g.createRadialGradient(128, 128, 18, 128, 128, 125);
    _dWash.addColorStop(0, 'rgba(255,255,255,0.16)');
    _dWash.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = _dWash; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#d97706'; g.lineWidth = 3; g.setLineDash([6, 4]);
    // Side outseam double-stitch & front curved jean pockets
    g.beginPath(); g.moveTo(10, 0); g.lineTo(10, c.height); g.moveTo(246, 0); g.lineTo(246, c.height); g.stroke();
    g.beginPath(); g.arc(46, 22, 44, 0, Math.PI * 0.55); g.stroke();
    g.beginPath(); g.arc(210, 22, 44, Math.PI * 0.45, Math.PI); g.stroke();
    g.setLineDash([]);
    // Copper pocket rivets
    g.fillStyle = '#f59e0b';
    g.beginPath(); g.arc(82, 48, 4, 0, Math.PI * 2); g.arc(174, 48, 4, 0, Math.PI * 2); g.fill();
    // Authentic Washed Denim Jeans (Diagonal twill weave + thigh/knee fade + golden-orange contrast stitching & rivets!)
    for (let i = 0; i < 3200; i++) {
      const dx = (i * 59) % 256, dy = (i * 113) % 256;
      g.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.14)';
      g.fillRect(dx, dy, 2, 1);
    }
    // Soft natural washed thigh/knee fade highlight
    const wash = g.createRadialGradient(128, 128, 12, 128, 128, 95);
    wash.addColorStop(0, 'rgba(255,255,255,0.16)');
    wash.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = wash; g.fillRect(0, 0, 256, 256);
    // Classic golden-orange denim outer double-stitching & pocket arc!
    g.strokeStyle = '#f59e0b'; g.lineWidth = 2.5; g.setLineDash([5, 3]);
    g.beginPath(); g.moveTo(8, 0); g.lineTo(8, 256); g.moveTo(248, 0); g.lineTo(248, 256); g.stroke();
    g.beginPath(); g.arc(46, 26, 36, 0.2, Math.PI * 0.65); g.stroke();
    g.setLineDash([]);
    // Metallic copper jean pocket rivet + folded hem shadow
    g.fillStyle = '#fbbf24'; g.beginPath(); g.arc(76, 48, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 232, 256, 24);
  } else if (out.pantsStyle === 'melange') {
    // Authentic Melange Heather Fleece Jogger Sweatpants!
    for (let i = 0; i < 3600; i++) {
      const mx = (i * 67) % 256, my = (i * 131) % 256;
      g.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.20)' : 'rgba(15,23,42,0.12)';
      g.fillRect(mx, my, 2, 1);
    }
    // Crisp vertical side-seam + diagonal pocket slit shadow + ribbed cuff
    g.strokeStyle = 'rgba(15,23,42,0.22)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(12, 0); g.lineTo(12, 256); g.moveTo(244, 0); g.lineTo(244, 256); g.stroke();
    g.strokeStyle = 'rgba(15,23,42,0.30)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(28, 12); g.lineTo(52, 74); g.stroke();
    g.fillStyle = 'rgba(15,23,42,0.16)'; g.fillRect(0, 228, 256, 28);
  } else if (out.pantsStyle === 'track') {
    // Classic Retro 2-Stripe Track Pants!
    g.fillStyle = '#f8fafc';
    g.fillRect(4, 0, 10, 256); g.fillRect(20, 0, 10, 256);
    g.fillRect(226, 0, 10, 256); g.fillRect(242, 0, 10, 256);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < 256; y += 8) g.fillRect(0, y, 256, 2);
  } else {
    // Upgraded Realistic Athletic Tournament Shorts (micro-weave + fabric drape shadow + stitched hem!)
    g.fillStyle = 'rgba(255,255,255,0.045)';
    for (let y = 0; y < 256; y += 6) g.fillRect(0, y, 256, 2);
    const sAO = g.createLinearGradient(0, 0, 0, 256);
    sAO.addColorStop(0, 'rgba(15,23,42,0.20)');
    sAO.addColorStop(0.5, 'rgba(0,0,0,0)');
    sAO.addColorStop(1, 'rgba(15,23,42,0.22)');
    g.fillStyle = sAO; g.fillRect(0, 0, 256, 256);
    g.fillStyle = trim; g.fillRect(0, 0, 14, 256); g.fillRect(242, 0, 14, 256);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.setLineDash([5, 3]);
    g.beginPath(); g.moveTo(0, 236); g.lineTo(256, 236); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.88;
    g.beginPath(); g.arc(46, 206, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = trim; g.beginPath(); g.arc(46, 206, 4, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1.0;
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  setGearTexCache(key, tex);
  return tex;
}

function getJerseySleeveTexture(out, cp) {
  const key = `jslv_${out.id}_${cp.id}`;
  if (gearTexCache.has(key)) return gearTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const base = out.sleeve !== null ? hexNumToCss(out.sleeve) : hexNumToCss(cp.defSleeve);
  const trim = out.trim !== null ? hexNumToCss(out.trim) : hexNumToCss(cp.defTrim);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  // Subtle fabric micro-weave
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < 256; y += 10) g.fillRect(0, y, 256, 2);
  if (out.wear === 'grad_pink') {
    // Pink shoulder speed stripes flowing onto the sleeve!
    g.fillStyle = '#ec4899';
    for (let y = 16; y < 96; y += 16) g.fillRect(0, y, 256, 6);
  } else if (out.wear === 'black_flare') {
    // Neon yellow cuff edge + subtle white sleeve print (like 8202!)
    g.fillStyle = '#eab308'; g.fillRect(0, 230, 256, 26);
    g.fillStyle = '#ffffff'; g.font = '900 22px "Black Han Sans", sans-serif'; g.textAlign = 'center';
    g.fillText('CLEAR', 128, 186);
  } else if (out.wear !== 'cas_court' && out.wear !== 'cas_mascot' && out.wear !== 'casual') {
    // Sporty game-wear sleeve cuff accent stripe
    g.fillStyle = trim; g.fillRect(0, 224, 256, 20);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, 214, 256, 6);
  } else if (out.wear === 'hoodie') {
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.22)' : 'rgba(30,41,59,0.12)';
      g.fillRect((i * 53) % 256, (i * 97) % 256, 2, 1);
    }
  } else if (out.wear === 'track') {
    g.fillStyle = '#f8fafc'; g.fillRect(108, 0, 12, 256); g.fillRect(136, 0, 12, 256);
  } else {
    // Clean casual cotton double-stitched cuff seam
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 232, 256, 4); g.fillRect(0, 242, 256, 3);
  }
  const slAO = g.createLinearGradient(0, 0, 0, 256);
  slAO.addColorStop(0, 'rgba(15,23,42,0.18)'); slAO.addColorStop(0.5, 'rgba(0,0,0,0)'); slAO.addColorStop(1, 'rgba(15,23,42,0.22)');
  g.fillStyle = slAO; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  setGearTexCache(key, tex);
  return tex;
}

function getShoePatternTexture(sh, cp) {
  const key = `shoe_hd_${sh.id}_${cp.id}`;
  if (gearTexCache.has(key)) return gearTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const base = sh.color !== null ? sh.c1 : hexNumToCss(cp.defShoe);
  const acc  = sh.color !== null ? sh.c2 : '#ffffff';
  const trim = sh.color !== null ? sh.c3 : hexNumToCss(cp.defTrim);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  // Breathable engineered court-shoe mesh perforations
  g.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 70; y < 440; y += 22) for (let x = (y % 44 === 0 ? 12 : 24); x < 512; x += 24) {
    g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill();
  }
  // Sharp Aerodynamic Side Claw Slashes + Contrast Piping
  g.fillStyle = acc;
  g.beginPath(); g.moveTo(0, 290); g.lineTo(512, 165); g.lineTo(512, 226); g.lineTo(0, 355); g.closePath(); g.fill();
  g.fillStyle = trim;
  g.beginPath(); g.moveTo(0, 366); g.lineTo(512, 240); g.lineTo(512, 274); g.lineTo(0, 400); g.closePath(); g.fill();
  // Lateral forefoot stabilizer overlay & heel counter
  g.fillStyle = trim; g.fillRect(0, 0, 512, 46); g.fillRect(0, 456, 512, 56);
  g.fillStyle = '#ffffff'; g.globalAlpha = 0.7; g.fillRect(0, 48, 512, 8); g.globalAlpha = 1.0;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  setGearTexCache(key, tex);
  return tex;
}

function getHeadbandPatternTexture(accItem, cp) {
  const key = `hb_${accItem.id}_${cp.id}`;
  if (gearTexCache.has(key)) return gearTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const base = accItem.id === 'none' ? hexNumToCss(cp.defBand) : (accItem.c1 || '#18181b');
  const acc  = accItem.c2 || '#ffffff';
  const dark = accItem.c3 || '#09090b';
  g.fillStyle = base; g.fillRect(0, 0, 256, 128);
  if (accItem.hbStyle === 'ribbed') {
    // Cozy vertical ribbed-knit texture (like 8220.jpg!)
    for (let x = 0; x < 256; x += 8) {
      g.fillStyle = (x % 16 === 0) ? acc : dark;
      g.globalAlpha = 0.48; g.fillRect(x, 0, 4, 128);
    }
    g.globalAlpha = 1.0;
  } else if (accItem.hbStyle === 'melange') {
    // Heathered cooling melange horizontal marl weave (like 8222.jpg!)
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 256; x += 14) {
        const hash = ((x * 37 + y * 17) % 100);
        g.fillStyle = hash < 42 ? acc : (hash < 76 ? dark : base);
        g.globalAlpha = 0.72;
        g.fillRect(x + (y % 8), y, 10 + (hash % 8), 3);
      }
    }
    g.globalAlpha = 1.0;
  } else if (accItem.hbStyle === 'solid') {
    // Sleek matte black fabric + crisp top/bottom stitched seams (like 8218.jpg!)
    g.strokeStyle = acc; g.lineWidth = 3; g.setLineDash([8, 5]);
    g.beginPath(); g.moveTo(0, 12); g.lineTo(256, 12); g.moveTo(0, 116); g.lineTo(256, 116); g.stroke();
    g.setLineDash([]);
  } else {
    // Pro athletic wide band with bold center twin stripes
    g.fillStyle = acc; g.fillRect(0, 52, 256, 24);
    g.fillStyle = dark; g.globalAlpha = 0.25; g.fillRect(0, 10, 256, 6); g.fillRect(0, 112, 256, 6); g.globalAlpha = 1.0;
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  setGearTexCache(key, tex);
  return tex;
}

function getWristPatternTexture(wb, cp) {
  const key = `wrist_${wb.id}_${cp.id}`;
  if (gearTexCache.has(key)) return gearTexCache.get(key);
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = wb.color !== null ? wb.c1 : hexNumToCss(cp.defBand);
  g.fillRect(0, 0, 128, 128);
  // Bold center athletic stripe matching Shop SVG!
  g.fillStyle = wb.color !== null ? wb.c2 : '#ffffff';
  g.fillRect(0, 48, 128, 32);
  // Authentic terry-cloth vertical ribs + crisp center mini sport emblem!
  g.fillStyle = 'rgba(0,0,0,0.15)';
  for (let x = 0; x < 128; x += 8) g.fillRect(x, 0, 2, 128);
  g.fillStyle = '#0f172a'; g.beginPath(); g.roundRect(48, 50, 32, 28, 6); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 6, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  setGearTexCache(key, tex);
  return tex;
}

function applyGearSetToPlayer(p, gear) {
  if (p && gear) p._lastGearSet = { ...gear };
  if (p && gear) applyRacketCustomization(p, gear.stencil || 'none', gear.grip || 'default');
  if (p && p.customIsTripo && p.customModel) syncTripoGearAttachments(p, gear);
  if (!p || !p.rig || !p.rig.mats || !gear) return;
  const m = p.rig.mats;
  const cp = CHAR_PRESETS[normalizeCharId(gear.charId, p.isFemale)] || CHAR_PRESETS.taeo;
  if (m.hairMat) {
    const chosenHairId = gear.hair || (p.isFemale ? 'ponytail' : 'twoblock');
    const hItem = (SHOP_ITEMS.hair || []).find((x) => x.id === chosenHairId);
    // Free default styles (twoblock/ponytail) keep character's signature color; Shop styles apply their signature pro salon color + glossy anime halo sheen!
    const useSalonHex = (hItem && hItem.price > 0 && hItem.c1) ? hItem.c1 : ('#' + cp.hair.toString(16).padStart(6, '0'));
    const hiCol = (hItem && hItem.price > 0 && hItem.c2) ? hItem.c2 : '#ffffff';
    const hKey = `hair_gloss_${useSalonHex}_${hiCol}`;
    let hTex = gearTexCache.get(hKey);
    if (!hTex) {
      const hc = document.createElement('canvas'); hc.width = 256; hc.height = 256;
      const hg = hc.getContext('2d');
      // Rich multi-tone vertical hair gradient (deep crown -> vibrant body -> crisp anime halo highlight -> darker tips!)
      const gr = hg.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0.00, useSalonHex);
      gr.addColorStop(0.28, useSalonHex);
      gr.addColorStop(0.38, hiCol);
      gr.addColorStop(0.46, useSalonHex);
      gr.addColorStop(1.00, '#0f172a');
      hg.fillStyle = gr; hg.fillRect(0, 0, 256, 256);
      // Blend main color back over bottom so tips stay rich rather than pitch black
      hg.globalAlpha = 0.65; hg.fillStyle = useSalonHex; hg.fillRect(0, 120, 256, 136);
      // Crisp vertical hair strand highlights
      hg.globalAlpha = 0.14; hg.fillStyle = '#ffffff';
      for (let sx = 0; sx < 256; sx += 12) hg.fillRect(sx, 0, 4, 256);
      // Bright glossy anime halo highlight strip
      hg.globalAlpha = 0.34; hg.fillStyle = '#ffffff';
      hg.fillRect(0, 76, 256, 18);
      hg.globalAlpha = 1.0;
      hTex = new THREE.CanvasTexture(hc);
      hTex.colorSpace = THREE.SRGBColorSpace;
      hTex.wrapS = THREE.RepeatWrapping;
      setGearTexCache(hKey, hTex);
    }
    m.hairMat.map = hTex;
    m.hairMat.color.setHex(0xffffff);
    m.hairMat.needsUpdate = true;
  }
  if (m.skinMat) m.skinMat.color.setHex(cp.skin);
  if (m.faceMat && m.makePaintedFaceTexture && m.faceMat.userData?.lastSkin !== cp.skin) {
    const fKey = `face_${p.isFemale ? 'f' : 'm'}_${cp.skin}`;
    let fTex = gearTexCache.get(fKey);
    if (!fTex) { fTex = m.makePaintedFaceTexture(p.isFemale, cp.skin); setGearTexCache(fKey, fTex); }
    m.faceMat.map = fTex;
    m.faceMat.userData = { lastSkin: cp.skin };
    m.faceMat.needsUpdate = true;
  }

  const out = SHOP_ITEMS.outfit.find((x) => x.id === gear.outfit) || SHOP_ITEMS.outfit[0];
  // Apply patterned jersey CanvasTexture AND physically morph 3D garment fit (Athletic vs Oversized Tee vs 3D Anorak)!
  const _backNick = (typeof gear.backName === 'string') ? gear.backName : (p.id === 1 ? (userProfile.nickname || '') : '');
  m.topMat.map = getJerseyPatternTexture(out, cp, _backNick);
  m.topMat.color.setHex(0xffffff);
  m.topMat.needsUpdate = true;
  if (p.rig.garment) {
    const isCasual = (out.wear === 'casual' || out.wear === 'cas_court' || out.wear === 'cas_mascot' || out.wear === 'sweatshirt');
    const isAnorak = (out.wear === 'anorak' || out.wear === 'track');
    const isHoodie = (out.wear === 'hoodie');
    const gX = p.isFemale ? 0.925 : 1.02;
    const gZ = p.isFemale ? 0.96 : 1.02;
    if (p.rig.garment.hoodieGroup) p.rig.garment.hoodieGroup.visible = isHoodie;
    if (p.rig.garment.storyGoldGroup) p.rig.garment.storyGoldGroup.visible = (out.id === 'story_olympic_gold');
    if (p.rig.garment.storyKorGroup)  p.rig.garment.storyKorGroup.visible  = (out.id === 'story_kor_pro');
    if (isHoodie) {
      // Cozy oversized Korean melange hoodie silhouette + 3D back hood & drawstrings!
      p.rig.garment.waistMesh.scale.set(1.18 * gX, 1.14, 1.00 * gZ);
      p.rig.garment.chestMesh.scale.set(1.16 * gX, 1.04, 0.97 * gZ);
      p.rig.garment.anorakGroup.visible = false;
      [p.rig.rArm, p.rig.lArm].forEach((arm) => { if (arm && arm.sleeveGrp) arm.sleeveGrp.scale.set(1.18, 1.22, 1.18); });
    } else if (isCasual) {
      // Boxy, relaxed oversized streetwear T-shirt / sweatshirt silhouette preserving male/female frame!
      p.rig.garment.waistMesh.scale.set(1.16 * gX, 1.14, 0.98 * gZ);
      p.rig.garment.chestMesh.scale.set(1.14 * gX, 1.02, 0.94 * gZ);
      p.rig.garment.anorakGroup.visible = false;
      [p.rig.rArm, p.rig.lArm].forEach((arm) => { if (arm && arm.sleeveGrp) arm.sleeveGrp.scale.set(1.18, 1.26, 1.18); });
    } else if (isAnorak) {
      // Structured windbreaker / track jacket fit + raised 3D Stand-Collar & Zip-Pull!
      p.rig.garment.waistMesh.scale.set(1.14 * gX, 1.10, 0.96 * gZ);
      p.rig.garment.chestMesh.scale.set(1.13 * gX, 1.03, 0.95 * gZ);
      p.rig.garment.anorakGroup.visible = true;
      [p.rig.rArm, p.rig.lArm].forEach((arm) => { if (arm && arm.sleeveGrp) arm.sleeveGrp.scale.set(1.14, 1.18, 1.14); });
    } else {
      // Tailored athletic tournament Game Wear silhouette preserving male V-taper vs female sleek contour!
      p.rig.garment.waistMesh.scale.set(1.04 * gX, 1.0, 0.86 * gZ);
      p.rig.garment.chestMesh.scale.set(1.06 * gX, 1.0, 0.88 * gZ);
      p.rig.garment.anorakGroup.visible = false;
      [p.rig.rArm, p.rig.lArm].forEach((arm) => { if (arm && arm.sleeveGrp) arm.sleeveGrp.scale.set(1.0, 1.0, 1.0); });
    }
  }
  // Toggle 3D Long Sleeves (for Hoodies, Sweatshirts & Track Jackets)
  const isLongSlv = Boolean(out.longSleeve);
  [p.rig.rArm, p.rig.lArm].forEach((arm) => {
    if (!arm) return;
    if (arm.longSleeveUpper) arm.longSleeveUpper.visible = isLongSlv;
    if (arm.longSleeveLower) arm.longSleeveLower.visible = isLongSlv;
    if (arm.longSleeveCuff)  arm.longSleeveCuff.visible  = isLongSlv;
  });
  // Toggle 3D Full-Length Streetwear Pants (Wide Denim Jeans / Melange Joggers / 2-Stripe Track Pants)!
  const isLongPants = Boolean(out.longPants);
  if (p.rig.skirtMesh) p.rig.skirtMesh.visible = !isLongPants;
  [p.rig.rLeg, p.rig.lLeg].forEach((leg) => {
    if (!leg) return;
    if (leg.shortLeg)  leg.shortLeg.visible  = !isLongPants;
    if (leg.shortHole) leg.shortHole.visible = !isLongPants;
    if (leg.shortHem)  leg.shortHem.visible  = !isLongPants;
    if (leg.sock)      leg.sock.visible      = !isLongPants;
    if (leg.sockStripe)leg.sockStripe.visible= !isLongPants;
    if (leg.longPantsUpper) leg.longPantsUpper.visible = isLongPants;
    if (leg.longPantsLower) leg.longPantsLower.visible = isLongPants;
    if (leg.pantsCuff)      leg.pantsCuff.visible      = isLongPants;
  });
  // Apply matching patterned 3D textures to Jersey Sleeves & Pro Shorts!
  m.sleeveMat.map = getJerseySleeveTexture(out, cp);
  m.sleeveMat.color.setHex(0xffffff);
  m.sleeveMat.needsUpdate = true;
  m.shortsMat.map = getShortsPatternTexture(out, cp);
  m.shortsMat.color.setHex(0xffffff);
  m.shortsMat.needsUpdate = true;
  m.trimMat.color.setHex(out.trim !== null ? out.trim : cp.defTrim);

  const sh = SHOP_ITEMS.shoe.find((x) => x.id === gear.shoe) || SHOP_ITEMS.shoe[0];
  m.shoeMat.map = getShoePatternTexture(sh, cp);
  m.shoeMat.color.setHex(0xffffff);
  m.shoeMat.needsUpdate = true;

  const acc = (!gear.acc || gear.acc === 'none') ? 'no_band' : gear.acc;
  const accItem = SHOP_ITEMS.acc.find((x) => x.id === acc) || SHOP_ITEMS.acc[0];
  const showBand = ['pro', 'solid', 'ribbed', 'melange'].includes(accItem.hbStyle);
  if (p.rig.accs) {
    p.rig.accs.shades.visible = (acc === 'shades');
    p.rig.accs.crown.visible = (acc === 'crown');
    if (p.rig.accs.headBand) p.rig.accs.headBand.visible = showBand;
    if (p.rig.accs.hbBadge) p.rig.accs.hbBadge.visible = showBand && (accItem.hbStyle === 'pro');
  }
  if (p.rig.headbandTails) {
    const showTails = showBand && (accItem.hbStyle === 'pro');
    p.rig.headbandTails.forEach((t) => { t.visible = showTails; });
  }
  if (showBand) {
    m.bandMat.map = getHeadbandPatternTexture(accItem, cp);
    m.bandMat.color.setHex(0xffffff);
    m.bandMat.needsUpdate = true;
  }

  // 3D Compression Arm Sleeve with ENERSKIN Silicone Taping / ZAMST Band Pattern!
  const slv = SHOP_ITEMS.sleeve.find((x) => x.id === gear.sleeve) || SHOP_ITEMS.sleeve[0];
  [p.rig.rArm, p.rig.lArm].forEach((arm) => {
    if (!arm || !arm.armSleeveUpper) return;
    const showSlv = slv.color !== null;
    arm.armSleeveUpper.visible = showSlv;
    arm.armSleeveFore.visible = showSlv;
    if (arm.armSleeveGrip) arm.armSleeveGrip.visible = showSlv;
    if (arm.armSleeveCuff) arm.armSleeveCuff.visible = showSlv;
    if (showSlv) {
      arm.armSleeveMat.map = getSleevePatternTexture(slv, false);
      arm.armSleeveMat.color.setHex(0xffffff);
      arm.armSleeveMat.needsUpdate = true;
      if (arm.armSleeveAccentMat && slv.c2) arm.armSleeveAccentMat.color.set(slv.c2);
    }
  });

  // 3D Leg / Calf / Knee Sleeve with ENERSKIN Taping / ZAMST ZG-MOTION Patella Ring Pattern!
  const legSlv = SHOP_ITEMS.legsleeve.find((x) => x.id === gear.legsleeve) || SHOP_ITEMS.legsleeve[0];
  [p.rig.rLeg, p.rig.lLeg].forEach((leg) => {
    if (!leg || !leg.legSleeveCalf) return;
    const showKnee = legSlv.color !== null && (legSlv.style === 'knee' || legSlv.style === 'full');
    const showCalf = legSlv.color !== null && (legSlv.style === 'calf' || legSlv.style === 'full');
    leg.legSleeveKnee.visible = showKnee;
    leg.legSleeveKneeTrim.visible = showKnee;
    leg.legSleeveCalf.visible = showCalf;
    leg.legSleeveCalfTrim.visible = showCalf;
    if (legSlv.color !== null) {
      leg.legSleeveMat.map = getSleevePatternTexture(legSlv, true);
      leg.legSleeveMat.color.setHex(0xffffff);
      leg.legSleeveMat.needsUpdate = true;
      leg.legSleeveAccentMat.color.setHex(legSlv.accent || legSlv.color);
    }
  });

  // 3D Wrist Guard with Center Athletic Stripe Pattern!
  const wbItem = SHOP_ITEMS.wrist.find((x) => x.id === gear.wrist) || SHOP_ITEMS.wrist[0];
  const showWb = (wbItem.id !== 'none');
  [p.rig.rArm, p.rig.lArm].forEach((arm) => {
    if (arm && arm.wb) arm.wb.visible = (arm === p.rig.rArm && showWb);
    if (arm && arm.wbMat && showWb) {
      arm.wbMat.map = getWristPatternTexture(wbItem, cp);
      arm.wbMat.color.setHex(0xffffff);
      arm.wbMat.needsUpdate = true;
    }
  });
  // Switch 3D Hairstyle cleanly (and hide hairCap/backHair for authentic 빡빡머리 'bald'!)
  if (p.rig.hairStyles) {
    const chosenHair = gear.hair || (p.isFemale ? 'ponytail' : 'twoblock');
    const isBald = (chosenHair === 'bald');
    if (p.rig.hairBase) {
      p.rig.hairBase.hairCap.visible = !isBald;
      p.rig.hairBase.backHair.visible = !isBald;
    }
    Object.entries(p.rig.hairStyles).forEach(([hk, hGrp]) => { hGrp.visible = (hk === chosenHair); });
  }
  if (typeof applyOutfitGroundRingStyle === 'function') {
    applyOutfitGroundRingStyle(p, gear.outfit || 'default');
  }

}

function getOutfitPrestigeTier(outfitId) {
  if (outfitId === 'story_olympic_gold') return 'gold36';
  if (outfitId === 'story_kor_pro') return 'kor12';
  return 'basic';
}

function applyOutfitGroundRingStyle(p, outfitId) {
  if (!p || !p.groundRingOuter) return;
  const tier = getOutfitPrestigeTier(outfitId);
  const ud = p.groundRingOuter.userData;
  ud.tier = tier;
  if (tier === 'gold36') {
    ud.matA.color.setHex(0xfde047); ud.matA.opacity = 0.88;
    ud.matB.color.setHex(0xf59e0b); ud.matB.opacity = 0.78;
    p.groundRingOuter.visible = p.groundRing.visible;
  } else if (tier === 'kor12') {
    ud.matA.color.setHex(0xef4444); ud.matA.opacity = 0.84;
    ud.matB.color.setHex(0x38bdf8); ud.matB.opacity = 0.84;
    p.groundRingOuter.visible = p.groundRing.visible;
  } else if (tier === 'premium') {
    const out = (SHOP_ITEMS.outfit || []).find((x) => x.id === outfitId);
    const accentHex = (out && typeof out.trim === 'number') ? out.trim : 0x38bdf8;
    ud.matA.color.setHex(accentHex); ud.matA.opacity = 0.58;
    ud.matB.color.setHex(0xe2e8f0); ud.matB.opacity = 0.42;
    p.groundRingOuter.visible = p.groundRing.visible;
  } else {
    p.groundRingOuter.visible = false;
  }
}

function applyOutfitNamecardFrame() {
  const outfitId = userProfile.equippedOutfit || 'default';
  const tier = getOutfitPrestigeTier(outfitId);

  // 1) Home Profile Card (#btnOpenRecord)
  const recBtn = document.getElementById('btnOpenRecord');
  if (recBtn) {
    recBtn.style.borderColor = '';
    recBtn.style.boxShadow = '';
    recBtn.style.background = '';
    if (tier === 'gold36') {
      recBtn.style.borderColor = '#fde047';
      recBtn.style.boxShadow = '0 3px 0 #0b1120, 0 0 18px rgba(251, 191, 36, 0.55), inset 0 1.5px 0 rgba(254, 240, 138, 0.55)';
      recBtn.style.background = 'linear-gradient(135deg, rgba(24,20,10,0.95), rgba(120,53,15,0.58) 55%, rgba(15,23,42,0.95))';
    } else if (tier === 'kor12') {
      recBtn.style.borderColor = '#38bdf8';
      recBtn.style.boxShadow = '0 3px 0 #0b1120, 0 0 16px rgba(56, 189, 248, 0.48), inset 0 1.5px 0 rgba(248, 113, 113, 0.45)';
      recBtn.style.background = 'linear-gradient(135deg, rgba(127,29,29,0.55), rgba(15,23,42,0.94) 50%, rgba(30,58,138,0.62))';
    } else if (tier === 'premium') {
      recBtn.style.borderColor = '#22d3ee';
      recBtn.style.boxShadow = '0 3px 0 #0b1120, 0 0 12px rgba(34, 211, 238, 0.30), inset 0 1.5px 0 rgba(255,255,255,0.28)';
    }
  }

  // 2) In-Game Scoreboard Player & P2P Opponent Namecards (Syncs Story 12★ / 36★ Frames on BOTH sides!)
  const localBoardId = (state.mode === 'p2p' && state.p2pRole === 'guest') ? 'p2BoardSide' : 'p1BoardSide';
  const otherBoardId = localBoardId === 'p1BoardSide' ? 'p2BoardSide' : 'p1BoardSide';
  const myActiveOutfit = (state.mode === 'p2p') ? getActiveP2POutfitId() : outfitId;
  const myBoardTier = getOutfitPrestigeTier(myActiveOutfit);
  const oppBoardTier = (state.mode === 'p2p') ? getOutfitPrestigeTier(state.p2pRemoteOutfit || 'default') : 'basic';

  const applyBoardFrame = (el, bTier) => {
    if (!el) return;
    el.style.borderColor = '';
    el.style.boxShadow = '';
    if (bTier === 'gold36') {
      el.style.borderColor = '#fde047';
      el.style.boxShadow = '0 0 14px rgba(250, 204, 21, 0.62), inset 0 0 10px rgba(250, 204, 21, 0.24)';
    } else if (bTier === 'kor12') {
      el.style.borderColor = '#f87171';
      el.style.boxShadow = '0 0 12px rgba(56, 189, 248, 0.55), inset 0 0 8px rgba(239, 68, 68, 0.25)';
    }
  };
  applyBoardFrame(document.getElementById(localBoardId), myBoardTier);
  applyBoardFrame(document.getElementById(otherBoardId), oppBoardTier);
}

function applyCosmeticsToPlayer(p) {
  if (!p || !p.rig || !p.rig.mats || p.id !== 1) return;
  const g = getLocalGearSet();
  applyGearSetToPlayer(p, g);
  applyOutfitGroundRingStyle(p, g.outfit || 'default');
  applyOutfitNamecardFrame();
  const _p2pOSel = document.getElementById('p2pOutfitSelect');
  if (_p2pOSel && _p2pOSel.options.length > 0) _p2pOSel.value = userProfile.equippedOutfit || 'default';
  const _p2pRSel = document.getElementById('p2pRacketSelect');
  if (_p2pRSel && _p2pRSel.options.length > 0) _p2pRSel.value = selectedRacketId;
}

function applyOutfitIdToPlayer(p, outfitId) {
  if (!p || !p.rig || !p.rig.mats) return;
  const m = p.rig.mats;
  const out = SHOP_ITEMS.outfit.find((x) => x.id === outfitId) || SHOP_ITEMS.outfit[0];
  if (out.top !== null) {
    m.topMat.color.setHex(out.top);
    m.sleeveMat.color.setHex(out.sleeve);
    m.shortsMat.color.setHex(out.shorts);
    m.trimMat.color.setHex(out.trim);
  } else {
    m.topMat.color.setHex(0xffffff);
    m.sleeveMat.color.setHex(p.isFemale ? 0x0f172a : 0xf8fafc);
    m.shortsMat.color.setHex(p.isFemale ? 0x1e293b : 0x1d4ed8);
    m.trimMat.color.setHex(p.isFemale ? 0xfacc15 : 0xf97316);
  }
}

function getActiveP2PRacketId() {
  const sel = document.getElementById('p2pRacketSelect');
  return (sel && sel.value && RACKETS[sel.value]) ? sel.value : selectedRacketId;
}

function getActiveP2POutfitId() {
  const sel = document.getElementById('p2pOutfitSelect');
  return (sel && sel.value) ? sel.value : (userProfile.equippedOutfit || 'default');
}

function populateP2PLoadoutSelectors() {
  const rSel = document.getElementById('p2pRacketSelect');
  const oSel = document.getElementById('p2pOutfitSelect');
  if (rSel && rSel.options.length === 0) {
    Object.values(RACKETS).forEach((rk) => {
      const opt = document.createElement('option');
      opt.value = rk.id;
      opt.textContent = `${rk.balance.split(' ')[0]} ${rk.short} (${rk.pwr}/${rk.ctrl}/${rk.spd})`;
      rSel.appendChild(opt);
    });
  }
  if (rSel) rSel.value = selectedRacketId;
  if (oSel && oSel.options.length === 0) {
    SHOP_ITEMS.outfit.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.id;
      opt.textContent = o.name;
      oSel.appendChild(opt);
    });
  }
  if (oSel) oSel.value = userProfile.equippedOutfit || 'default';
}

function getTotalStoryStars() {
  const stMap = userProfile.storyStars || {};
  return Object.values(stMap).reduce((sum, v) => sum + Math.max(0, Math.min(3, Number(v) || 0)), 0);
}

function syncStoryStarRewards() {
  const totalStars = getTotalStoryStars();
  const newlyUnlocked = [];
  if (!Array.isArray(userProfile.ownedOutfits)) userProfile.ownedOutfits = ['default'];
  if (totalStars >= 18 && !userProfile.ownedOutfits.includes('story_kor_pro')) {
    userProfile.ownedOutfits.push('story_kor_pro');
    newlyUnlocked.push('🇰🇷 국가대표 스페셜 에디션 (18★)');
  }
  if (totalStars >= 36 && !userProfile.ownedOutfits.includes('ynx_kor_orange')) {
    userProfile.ownedOutfits.push('ynx_kor_orange');
    newlyUnlocked.push('🇰🇷 국대 코랄 오렌지 (36★)');
  }
  if (!Array.isArray(userProfile.ownedFx)) userProfile.ownedFx = ['default'];
  if (totalStars >= 54 && !userProfile.ownedFx.includes('neon')) {
    userProfile.ownedFx.push('neon');
    newlyUnlocked.push('⚡ 사이버 네온 레전드 이펙트 (54★)');
  }
  if (totalStars >= 72 && !userProfile.ownedOutfits.includes('ynx_kor_lavender')) {
    userProfile.ownedOutfits.push('ynx_kor_lavender');
    newlyUnlocked.push('🇰🇷 국대 라벤더 민소매 (72★)');
  }
  if (totalStars >= 90 && !userProfile.ownedOutfits.includes('ynx_kor_wht')) {
    userProfile.ownedOutfits.push('ynx_kor_wht');
    newlyUnlocked.push('🇰🇷 코리아 컬렉션 (90★)');
  }
  if (totalStars >= 108 && !userProfile.ownedFx.includes('gold')) {
    userProfile.ownedFx.push('gold');
    newlyUnlocked.push('👑 황금 불꽃 레전드 이펙트 (108★)');
  }
  return { totalStars, newlyUnlocked };
}

function renderStorySheet() {
  const wrap = document.getElementById('storyStageList');
  if (!wrap) return;
  wrap.innerHTML = '';
  const cleared = userProfile.storyCleared || 0;
  const stMap = userProfile.storyStars || {};
  const totalStars = getTotalStoryStars();
  const maxStars = STORY_STAGES.length * 3; // 108★
  const curFx = userProfile.fxSkin || 'default';
  const pct = Math.min(100, Math.round((totalStars / maxStars) * 100));

  // Top World Tour Milestone & National Team Skin Unlock Bar
  const mileCard = document.createElement('div');
  mileCard.className = 'rounded-2xl p-3 bg-slate-900/95 border-2 border-amber-400/40 space-y-2 mb-2';
  mileCard.innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <div class="text-xs font-black text-amber-300">🌍 월드 투어 누적 별 · ${totalStars} / ${maxStars} ★</div>
      <div class="text-[9px] font-bold text-slate-300">${cleared} / ${STORY_STAGES.length} 클리어</div>
    </div>
    <div class="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
      <div class="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-400 transition-all duration-500" style="width:${pct}%"></div>
    </div>
    <div class="grid grid-cols-4 gap-1 text-center text-[9px] font-black">
      <div class="rounded-xl p-1 border ${totalStars >= 18 ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200' : 'bg-slate-950/80 border-slate-800 text-slate-400'}">
        <div>18★ ${totalStars >= 18 ? '✅' : '🔒'}</div>
        <div class="mt-0.5 truncate">🇰🇷 국대스페셜</div>
      </div>
      <div class="rounded-xl p-1 border ${totalStars >= 36 ? 'bg-orange-950/60 border-orange-400 text-orange-200' : 'bg-slate-950/80 border-slate-800 text-slate-400'}">
        <div>36★ ${totalStars >= 36 ? '✅' : '🔒'}</div>
        <div class="mt-0.5 truncate">🇰🇷 국대오렌지</div>
      </div>
      <div class="rounded-xl p-1 border ${totalStars >= 72 ? 'bg-violet-950/60 border-violet-400 text-violet-200' : 'bg-slate-950/80 border-slate-800 text-slate-400'}">
        <div>72★ ${totalStars >= 72 ? '✅' : '🔒'}</div>
        <div class="mt-0.5 truncate">🇰🇷 국대라벤더</div>
      </div>
      <div class="rounded-xl p-1 border ${totalStars >= 90 ? 'bg-amber-950/60 border-amber-400 text-amber-200' : 'bg-slate-950/80 border-slate-800 text-slate-400'}">
        <div>90★ ${totalStars >= 90 ? '✅' : '🔒'}</div>
        <div class="mt-0.5 truncate">🇰🇷 코리아컬렉션</div>
      </div>
    </div>
    <div class="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800">
      <span class="text-[10px] font-black text-slate-300 shrink-0">✨ 스매시 이펙트</span>
      <div class="flex items-center gap-1">
        <button type="button" data-fx="default" class="fx-pick-btn px-2 py-1 rounded-lg text-[10px] font-black border ${curFx === 'default' ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-800 text-slate-300 border-slate-700'}">기본</button>
        <button type="button" data-fx="neon" ${(totalStars >= 54 || (userProfile.ownedFx || []).includes('neon') || !(SHOP_ITEMS.fx || []).find((f) => f.id === 'neon')?.storyOnly) ? '' : 'disabled'} class="fx-pick-btn px-2 py-1 rounded-lg text-[10px] font-black border ${curFx === 'neon' ? 'bg-cyan-400 text-slate-950 border-cyan-300' : ((totalStars >= 54 || (userProfile.ownedFx || []).includes('neon') || !(SHOP_ITEMS.fx || []).find((f) => f.id === 'neon')?.storyOnly) ? 'bg-slate-800 text-cyan-300 border-cyan-500/40' : 'bg-slate-950 text-slate-600 border-slate-800')}">⚡네온</button>
        <button type="button" data-fx="gold" ${(totalStars >= 108 || (userProfile.ownedFx || []).includes('gold') || !(SHOP_ITEMS.fx || []).find((f) => f.id === 'gold')?.storyOnly) ? '' : 'disabled'} class="fx-pick-btn px-2 py-1 rounded-lg text-[10px] font-black border ${curFx === 'gold' ? 'bg-amber-400 text-slate-950 border-amber-300' : ((totalStars >= 108 || (userProfile.ownedFx || []).includes('gold') || !(SHOP_ITEMS.fx || []).find((f) => f.id === 'gold')?.storyOnly) ? 'bg-slate-800 text-amber-300 border-amber-500/40' : 'bg-slate-950 text-slate-600 border-slate-800')}">👑골드</button>
      </div>
    </div>`;
  mileCard.querySelectorAll('.fx-pick-btn').forEach((b) => {
    b.onclick = () => {
      const pick = b.dataset.fx;
      const neonOpen = totalStars >= 54 || (userProfile.ownedFx || []).includes('neon') || !(SHOP_ITEMS.fx || []).find((f) => f.id === 'neon')?.storyOnly;
      const goldOpen = totalStars >= 108 || (userProfile.ownedFx || []).includes('gold') || !(SHOP_ITEMS.fx || []).find((f) => f.id === 'gold')?.storyOnly;
      if (pick === 'neon' && !neonOpen) return;
      if (pick === 'gold' && !goldOpen) return;
      userProfile.fxSkin = pick;
      saveProfile();
      renderStorySheet();
    };
  });
  const next = STORY_STAGES[cleared];
  if (next) {
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'arcade-btn w-full min-h-[60px] mb-2 px-4 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 text-left flex items-center gap-3';
    go.innerHTML = `<span class="text-[26px]">${next.icon}</span><span class="flex-1 min-w-0"><span class="brawl-title block text-[20px] leading-tight">${cleared ? '이어서 하기' : '투어 시작'}</span><span class="block text-[13px] font-bold truncate">${next.name} · ${next.rival}</span></span><span class="text-[22px] font-black">▶</span>`;
    go.onclick = () => { audio.ensure(); document.getElementById('menuModal').classList.add('hidden'); startStoryStage(next.idx); };
    wrap.appendChild(go);
  }
  wrap.appendChild(mileCard);

  // Helper to compute per-continent progress
  const getRegionStats = (ch) => {
    const stages = STORY_STAGES.filter((s) => s.ch === ch.id);
    const firstIdx = stages[0]?.idx ?? 0;
    const unlocked = firstIdx <= cleared;
    const doneCnt = stages.filter((s) => s.idx < cleared).length;
    const regStars = stages.reduce((sum, s) => sum + Number(stMap[s.idx] || 0), 0);
    const isCurrent = unlocked && doneCnt < stages.length;
    const isComplete = doneCnt >= stages.length;
    return { stages, unlocked, doneCnt, regStars, maxRegStars: stages.length * 3, isCurrent, isComplete };
  };

  // VIEW A: INTERACTIVE WORLD MAP (when no specific continent is selected)
  if (activeStoryRegion === null) {
    const mapBox = document.createElement('div');
    mapBox.className = 'rounded-2xl p-2.5 bg-gradient-to-b from-slate-950 via-sky-950/60 to-slate-950 border border-sky-400/35 shadow-xl space-y-2';

    // Build SVG world map with stylized continents, flight tour routes, and clickable pins!
    const routePath = 'M296,144 Q190,142 84,78 Q132,44 182,52 Q228,74 266,108 Q284,88 288,68 Q252,72 216,88';
    let pinsSvg = '';
    STORY_CHAPTERS.forEach((ch) => {
      const st = getRegionStats(ch);
      const fillCol = st.isComplete ? '#facc15' : (st.unlocked ? ch.color : '#334155');
      const strokeCol = st.isCurrent ? '#ffffff' : (st.unlocked ? '#0f172a' : '#475569');
      const pulse = st.isCurrent ? `<circle cx="${ch.mx}" cy="${ch.my}" r="14" fill="${ch.color}" opacity="0.28"><animate attributeName="r" values="10;18;10" dur="1.8s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.45;0.05;0.45" dur="1.8s" repeatCount="indefinite"/></circle>` : '';
      pinsSvg += `
        <g class="world-pin cursor-pointer" data-ch="${ch.id}" style="cursor:pointer;">
          ${pulse}
          <circle cx="${ch.mx}" cy="${ch.my}" r="10.5" fill="${fillCol}" stroke="${strokeCol}" stroke-width="2"/>
          <text x="${ch.mx}" y="${ch.my + 3.5}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#020617">${st.unlocked ? (st.isComplete ? '👑' : ch.id) : '🔒'}</text>
          <rect x="${ch.mx - 28}" y="${ch.my + 12}" width="56" height="13" rx="6.5" fill="rgba(2,6,23,0.88)" stroke="${st.unlocked ? ch.color : '#334155'}" stroke-width="1"/>
          <text x="${ch.mx}" y="${ch.my + 21}" text-anchor="middle" font-size="7.5" font-weight="900" fill="${st.unlocked ? '#f8fafc' : '#64748b'}">${ch.shortName}</text>
        </g>`;
    });

    mapBox.innerHTML = `
      <div class="flex items-center justify-between px-1">
        <span class="text-[11px] font-black text-sky-300">🗺️ 세계지도 · 대륙을 터치해 투어를 시작하세요!</span>
        <span class="text-[9px] font-bold text-slate-400">6대륙 · 36스테이지</span>
      </div>
      <div class="relative rounded-xl overflow-hidden border border-sky-500/25 bg-[#061326]">
        <svg viewBox="0 0 360 185" class="w-full h-auto block select-none">
          <defs>
            <radialGradient id="oceanGlow" cx="50%" cy="48%" r="65%">
              <stop offset="0%" stop-color="#0c2d4d"/>
              <stop offset="100%" stop-color="#040d1c"/>
            </radialGradient>
            <linearGradient id="landGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1e3a5f"/>
              <stop offset="100%" stop-color="#13253e"/>
            </linearGradient>
          </defs>
          <rect width="360" height="185" fill="url(#oceanGlow)"/>
          <!-- Subtle latitude/longitude grid -->
          <g stroke="#1e3a5f" stroke-width="0.5" opacity="0.45">
            <line x1="0" y1="46" x2="360" y2="46"/><line x1="0" y1="92" x2="360" y2="92"/><line x1="0" y1="138" x2="360" y2="138"/>
            <line x1="72" y1="0" x2="72" y2="185"/><line x1="144" y1="0" x2="144" y2="185"/><line x1="216" y1="0" x2="216" y2="185"/><line x1="288" y1="0" x2="288" y2="185"/>
          </g>
          <!-- Stylized World Continents -->
          <g fill="url(#landGrad)" stroke="#38bdf8" stroke-opacity="0.32" stroke-width="0.9" stroke-linejoin="round">
            <!-- North America -->
            <path d="M24,38 L58,24 L106,26 L124,44 L108,68 L94,84 L82,94 L66,86 L46,72 L28,58 Z"/>
            <!-- South America -->
            <path d="M88,98 L112,102 L126,120 L118,148 L102,170 L90,164 L84,132 L82,110 Z"/>
            <!-- Europe -->
            <path d="M154,34 L184,26 L212,34 L218,54 L204,66 L176,68 L158,60 L150,48 Z"/>
            <!-- Africa -->
            <path d="M162,74 L198,72 L220,90 L214,122 L198,152 L182,150 L168,122 L156,96 Z"/>
            <!-- Asia (East + South + West) -->
            <path d="M214,32 L268,26 L316,40 L322,68 L300,88 L272,94 L248,96 L224,84 L214,62 Z"/>
            <!-- Southeast Asia Islands -->
            <path d="M254,102 L274,100 L282,112 L268,118 L254,112 Z"/>
            <path d="M286,106 L300,108 L296,118 L284,116 Z"/>
            <!-- Oceania / Australia -->
            <path d="M276,128 L314,126 L326,144 L314,162 L284,160 L272,144 Z"/>
          </g>
          <!-- Glowing World Tour Flight Path -->
          <path d="${routePath}" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.65"/>
          ${pinsSvg}
        </svg>
      </div>`;

    mapBox.querySelectorAll('.world-pin').forEach((pin) => {
      pin.onclick = () => {
        const chId = Number(pin.dataset.ch);
        activeStoryRegion = chId;
        renderStorySheet();
      };
    });
    wrap.appendChild(mapBox);

    // Quick-Select 6 Continent Cards below the World Map
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 gap-2';
    STORY_CHAPTERS.forEach((ch) => {
      const st = getRegionStats(ch);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = st.unlocked
        ? `text-left rounded-2xl p-2.5 bg-slate-900/95 border-2 ${st.isCurrent ? 'border-amber-400 shadow-lg shadow-amber-500/10' : 'border-slate-700 hover:border-sky-400'} transition active:scale-[0.98]`
        : 'text-left rounded-2xl p-2.5 bg-slate-950/80 border border-slate-800 opacity-65 transition active:scale-[0.98]';
      card.innerHTML = `
        <div class="flex items-center justify-between gap-1">
          <span class="text-xs font-black text-white truncate">${ch.icon} ${ch.shortName}</span>
          <span class="text-[10px] font-black ${st.isComplete ? 'text-amber-300' : (st.unlocked ? 'text-emerald-300' : 'text-slate-500')}">${st.unlocked ? (st.isComplete ? '👑 완료' : `${st.doneCnt}/6`) : '🔒'}</span>
        </div>
        <div class="text-[9px] text-slate-400 mt-0.5 truncate">${ch.sub}</div>
        <div class="flex items-center justify-between mt-1.5 text-[10px] font-black">
          <span class="text-amber-300">★ ${st.regStars}/${st.maxRegStars}</span>
          <span class="text-sky-300">${st.unlocked ? '입장 →' : '미리보기'}</span>
        </div>`;
      card.onclick = () => {
        activeStoryRegion = ch.id;
        renderStorySheet();
      };
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    return;
  }

  // VIEW B: SELECTED CONTINENT'S 6 STAGES LIST (with Back to World Map button!)
  const ch = STORY_CHAPTERS.find((c) => c.id === activeStoryRegion) || STORY_CHAPTERS[0];
  const regSt = getRegionStats(ch);

  const navBar = document.createElement('div');
  navBar.className = `px-3 py-2 rounded-2xl border ${ch.badgeCls} flex items-center justify-between gap-2`;
  navBar.innerHTML = `
    <div class="min-w-0">
      <div class="text-xs font-black truncate">${ch.icon} ${ch.title}</div>
      <div class="text-[9px] font-bold opacity-85">${ch.sub} · ${regSt.doneCnt}/6 클리어 · ★ ${regSt.regStars}/${regSt.maxRegStars}</div>
    </div>
    <button id="btnBackWorldMap" type="button" class="px-2.5 py-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-sky-400/50 text-[10px] font-black text-sky-200 shrink-0">🗺️ 세계지도</button>`;
  navBar.querySelector('#btnBackWorldMap').onclick = () => {
    activeStoryRegion = null;
    renderStorySheet();
  };
  wrap.appendChild(navBar);

  regSt.stages.forEach((st) => {
    const unlocked = st.idx <= cleared;
    const isDone = st.idx < cleared;
    const stars = Number(stMap[st.idx] || 0);
    const starStr = [1, 2, 3].map((k) => (k <= stars ? '★' : '☆')).join('');
    const card = document.createElement('div');
    card.className = unlocked
      ? 'brawl-card rounded-2xl p-3 bg-slate-900/95 flex items-center justify-between gap-2.5'
      : 'rounded-2xl p-3 bg-slate-950/75 border border-slate-800 opacity-60 flex items-center justify-between gap-2.5';
    card.innerHTML = `
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5">
          <span class="text-base">${st.icon}</span>
          <span class="text-xs sm:text-sm font-black text-white truncate">${st.name}</span>
          <span class="text-[11px] font-black ${stars > 0 ? 'text-amber-300' : 'text-slate-600'} shrink-0 tracking-tight">${starStr}</span>
        </div>
        <div class="text-[10px] text-slate-300 mt-0.5">${st.desc}</div>
        <div class="text-[10px] text-amber-300 font-bold mt-0.5">${st.city || ''} · 라이벌: ${st.rival} <span class="text-sky-300">(${st.styleTag})</span> · ${RIVAL_PLAY[st.style].weak ? `<span class="text-emerald-300">약점: ${WEAK_TIP[RIVAL_PLAY[st.style].weak]}</span>` : '약점 없음'} · ${st.pts}점제 · 🪙 ${isDone ? Math.round(st.reward * 0.4) : st.reward} P</div>
      </div>
      <button type="button" ${unlocked ? '' : 'disabled'} class="${unlocked ? 'arcade-btn px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black shrink-0' : 'px-3 py-2 rounded-xl bg-slate-800 text-slate-500 text-xs font-black shrink-0'}">
        ${unlocked ? (isDone ? '재도전' : '도전!') : '🔒 잠김'}
      </button>`;
    if (unlocked) {
      card.querySelector('button').onclick = () => {
        audio.ensure();
        startStoryStage(st.idx);
      };
    }
    wrap.appendChild(card);
  });
}

// Unique Signature Wardrobe & Pro Form for All 36 World Tour Rivals!
const STORY_RIVAL_LOADOUTS = (() => {
  const outfits = ['default', 'kor_red', 'cyber_neon', 'ynx_all_blk', 'ynx_teal_grad', 'emerald_pro', 'ynx_sleeveless', 'royal_gold', 'ynx_hangul_char', 'story_kor_pro', 'ynx_kor_orange', 'ynx_kor_lavender', 'ynx_kor_wht'];
  const shoes   = ['default', 'ynx_65z3_bl', 'ynx_65z4', 'crimson_fire', 'lime_volt', 'gold_24k'];
  const accs    = ['no_band', 'none', 'wide_blk', 'wide_beige', 'wide_melange', 'kor_band', 'shades', 'gold_band', 'crown'];
  const sleeves = ['none', 'blk_pro', 'wht_pro', 'red_kor', 'neon_cyan', 'gold_slv'];
  const legs    = ['none', 'calf_blk', 'calf_wht', 'knee_pro', 'full_red', 'full_gold'];
  const wrists  = ['none', 'default', 'ynx_wht', 'vic_lime', 'red_tape', 'gold_wb'];
  const rackets = ['starter', 'bs12', 'arc11pro', 'ax77pro', 'ax88dpro', 'nf700pro', 'ars100x', 'ax100zz', 'ryuga2p', 'nf1000z', 'axforce100', 'dragon_gold'];
  const skins   = ['orig', 'fair', 'peach', 'warm', 'tan', 'bronze', 'cocoa'];
  const hairs   = ['orig', 'black', 'brown', 'orange', 'crimson', 'gold', 'silver', 'blue'];
  const femIdx  = new Set([3, 7, 12, 15, 21, 27, 29, 34]);
  const arr = [];
  for (let i = 0; i < 36; i++) {
    const isFem = femIdx.has(i);
    const tier = Math.floor(i / 6);
    const outPick = i === 35 ? 'ynx_kor_wht' : (i === 34 ? 'ynx_kor_lavender' : (i === 30 ? 'story_kor_pro' : outfits[Math.min(outfits.length - 1, Math.floor((i / 35) * (outfits.length - 2)) + (i % 2))]));
    const accPick = i === 35 ? 'crown' : (i >= 28 ? accs[6 + (i % 2)] : accs[i % 6]);
    const rkPick  = i === 35 ? 'dragon_gold' : rackets[Math.min(rackets.length - 1, Math.floor((i / 35) * (rackets.length - 1)))];
    arr.push({
      fem: isFem,
      charId: isFem ? 'taehee' : 'taeo',
      hair: isFem ? 'ponytail' : 'twoblock',
      outfit: outPick,
      shoe: shoes[Math.min(shoes.length - 1, tier + (i % 2))],
      acc: accPick,
      sleeve: i < 4 ? 'none' : sleeves[Math.min(sleeves.length - 1, 1 + (i % 5))],
      legsleeve: i < 6 ? 'none' : legs[Math.min(legs.length - 1, 1 + (i % 5))],
      wrist: wrists[Math.min(wrists.length - 1, 1 + (i % 5))],
      racket: rkPick,
      skinColor: skins[(i * 2 + tier) % skins.length],
      hairColor: hairs[(i + tier) % hairs.length],
    });
  }
  return arr;
})();

// A rival who has beaten the player several times in a row comes in a little weaker each time (up to five steps), so no stage is a dead end.
const STORY_HELP_MAX = 5;
const STORY_EASE = [0, 2, 3, 1, 5, 2, 5, 4, 5, 4, 4, 3, 2, 1]; // the same kind of steps, given from the start: first-week players meet the early rivals
function rivalFor(idx) {
  const st = STORY_STAGES[idx], help = (STORY_EASE[idx] || 0) + Math.min(STORY_HELP_MAX, userProfile.storyLosses?.[idx] || 0);
  if (!help) return st;
  return { ...st, spd: st.spd * (1 - 0.04 * help), react: st.react + 0.03 * help, err: st.err + 0.07 * help, reachMul: st.reachMul - 0.018 * help,
    missSmash: st.missSmash + 0.045 * help, missAny: (st.missAny || 0) + 0.028 * help, smashProb: st.smashProb * (1 - 0.08 * help), cornerAim: st.cornerAim * (1 - 0.06 * help), paceSlow: st.paceSlow + 0.02 * help };
}
function startStoryStage(idx) {
  const st = STORY_STAGES[idx];
  if (!st) return;
  state.storyRival = rivalFor(idx);
  state.storyStageIdx = idx;
  state.storyRivalName = st.rival;
  state.storySpeedMul = state.storyRival.spd;
  state.aiDiff = st.diff;
  state.winPoints = st.pts;
  startMatch('ai');
  applyCourtTheme(st.theme || 'green');
  const rv = STORY_RIVAL_LOADOUTS[idx];
  if (rv) {
    const rvMk = getModelKeyFromCharId(rv.charId, rv.fem);
    if (p2.modelKey !== rvMk || p2.isFemale !== rv.fem) swapPlayerCharacter(p2, rv.fem, rv.charId);
    applyRacketToPlayer(p2, rv.racket);
    applyGearSetToPlayer(p2, rv);
  }
  const chColors = ['#22c55e', '#14b8a6', '#38bdf8', '#818cf8', '#e879f9', '#facc15'];
  updateArenaBoardBanner(`${st.icon} ${st.name.replace(/^\d+\.\s*/, '')}   •   HIGH CLEAR`, chColors[(st.ch || 1) - 1] || '#f59e0b');
  showCallout(`${st.icon} ${st.rival}: ${st.intro}`, 'bg-amber-400 border-slate-950 text-slate-950');
}

// ==================== LIVE 3D CHARACTER FX SWING & SCORE-PILLAR PREVIEW ====================
let _fxPrevItem = null;
let _fxPrevMode = 'swing'; // 'swing' | 'score'
let _fxPrevTimer = 0;
let _fxPrevContactFired = false;
let _fxPrevPillarFired = false;

function triggerFxPreviewCycle() {
  _fxPrevTimer = 0;
  _fxPrevContactFired = false;
  _fxPrevPillarFired = false;
  if (!_fxPrevItem) return;
  if (_fxPrevMode === 'swing') {
    p1.emote = null;
    p1.swingMotion = 'fhOverhead';
    p1.swingDuration = 0.44;
    p1.swingTimer = 0.44;
    p1.swingArc = [];
    p1.swingArcColor = _fxPrevItem.c1 || '#38bdf8';
    if (shuttleMesh) shuttleMesh.visible = true;
    shuttle.x = p1.x + 0.15;
    shuttle.y = 2.55;
    shuttle.z = p1.z + 0.45;
    shuttle.vx = 0; shuttle.vy = 0; shuttle.vz = 0;
    shuttle.shotStyle = 'smash';
    shuttle.isSmash = true;
    state.shuttleTrail = [];
  } else {
    p1.y = 0;
    p1.onGround = true;
    p1.root.position.set(p1.x, 0, p1.z);
    p1.swingTimer = 0;
    p1.swingArc = [];
    if (shuttleMesh) shuttleMesh.visible = false;
    state.shuttleTrail = [];
    if (_fxPrevItem.id === 'neon' || _fxPrevItem.id === 'gold') {
      p1.emote = 'win';
      p1.emotePhase = 0;
      spawnStoryScorePillar(p1.x, p1.z - 0.55, _fxPrevItem.id);
      _fxPrevPillarFired = true;
    } else {
      p1.emote = null;
    }
  }
}

function updateFxPreview3D(rawDt) {
  if (!state.fxPreviewActive || !_fxPrevItem) return;
  _fxPrevTimer += rawDt;

  if (_fxPrevMode === 'swing') {
    const cycleDur = (_fxPrevItem && (_fxPrevItem.id === 'neon' || _fxPrevItem.id === 'gold')) ? 2.85 : 2.15;
    if (_fxPrevTimer >= cycleDur) {
      triggerFxPreviewCycle();
      return;
    }
    // Decrement real 3D swing timer so real 3D arm/torso/racket rig plays full smash swing!
    if (p1.swingTimer > 0) p1.swingTimer = Math.max(0, p1.swingTimer - rawDt);

    // Clean grounded standing smash (feet firmly planted on court — zero jumpy jitter!)
    p1.y = 0;
    p1.onGround = true;
    p1.root.position.set(p1.x, 0, p1.z);

    // Exact racket contact frame (t = 0.14s): clear 3-tier visual prestige!
    const isGold = _fxPrevItem.id === 'gold';
    const isNeon = _fxPrevItem.id === 'neon';
    const isMythic = isGold || isNeon;
    if (!_fxPrevContactFired && _fxPrevTimer >= 0.14) {
      _fxPrevContactFired = true;
      const rk = getRacketWorldPos(p1);
      const c1 = _fxPrevItem.c1 || '#38bdf8';
      const c2 = _fxPrevItem.c2 || '#facc15';
      // Shop FX: crisp single burst | 24★ Neon: amplified dual burst | 36★ Gold: massive triple 24K burst!
      spawnHitFX(rk.x, rk.y, rk.z, c1, isMythic ? 'perfect' : 'good', isMythic);
      if (isNeon) {
        spawnHitFX(rk.x + 0.14, rk.y + 0.06, rk.z - 0.18, c2, 'perfect', true);
      } else if (isGold) {
        spawnHitFX(rk.x + 0.18, rk.y + 0.08, rk.z - 0.18, '#fef08a', 'perfect', true);
        spawnHitFX(rk.x - 0.16, rk.y + 0.14, rk.z - 0.28, '#f59e0b', 'perfect', true);
      }
      shuttle.x = rk.x; shuttle.y = rk.y; shuttle.z = rk.z;
      // High, sweeping Clear arc so players can admire the full glowing FX ribbon trail across the court!
      shuttle.vx = 0.55;
      shuttle.vy = 5.35;
      shuttle.vz = -6.15;
      shuttle.isSmash = false;
      shuttle.shotStyle = 'clear';
      state.shuttleTrail = [{ x: shuttle.x, y: shuttle.y, z: shuttle.z }];
      try { audio.playShuttleHit('clear', 'perfect'); } catch (e) {}
    }

    if (_fxPrevContactFired && _fxPrevTimer < 1.85) {
      if (!_fxPrevPillarFired) {
        shuttle.x += shuttle.vx * rawDt;
        shuttle.y = Math.max(0.08, shuttle.y + shuttle.vy * rawDt);
        shuttle.vy -= 7.6 * rawDt;
        shuttle.z += shuttle.vz * rawDt;
        if (shuttleMesh) {
          shuttleMesh.visible = true;
          shuttleMesh.position.set(shuttle.x, shuttle.y, shuttle.z);
        }
        state.shuttleTrail.push({ x: shuttle.x, y: shuttle.y, z: shuttle.z });
        if (state.shuttleTrail.length > (isMythic ? 30 : 22)) state.shuttleTrail.shift();
        // Story Mythic exclusive: sparkling mid-flight comet embers trailing behind the shuttle!
        if (isMythic && Math.random() < (isGold ? 0.55 : 0.38)) {
          spawnHitFX(shuttle.x, shuttle.y, shuttle.z, isGold ? '#fde047' : '#c084fc', 'good', false);
        }
        // Landing impact on the far court!
        if (shuttle.y <= 0.09) {
          _fxPrevPillarFired = true;
          if (isMythic) {
            // STORY EXCLUSIVE: PUBG-style Skyward Light Pillar + Crown/Lightning erupts on landing!!
            spawnStoryScorePillar(shuttle.x, shuttle.z, _fxPrevItem.id);
            spawnCourtScorch(shuttle.x, shuttle.z, true);
          } else {
            // Normal Shop FX: clean floor spark only (no light pillar!)
            spawnHitFX(shuttle.x, 0.22, shuttle.z, _fxPrevItem.c1 || '#38bdf8', 'good', false);
          }
        }
      } else {
        if (shuttleMesh) shuttleMesh.visible = false;
        if (state.shuttleTrail.length) state.shuttleTrail.shift();
      }
    } else if (!_fxPrevContactFired && shuttleMesh) {
      // Shuttle hovering right above racket before impact
      const pre = _fxPrevTimer / 0.14;
      shuttle.x = p1.x + 0.10;
      shuttle.y = 2.25 - pre * 0.25;
      shuttle.z = p1.z - 0.28;
      shuttleMesh.visible = true;
      shuttleMesh.position.set(shuttle.x, shuttle.y, shuttle.z);
    } else {
      if (shuttleMesh) shuttleMesh.visible = false;
      if (state.shuttleTrail.length) state.shuttleTrail.shift();
    }
  } else {
    // Score Finisher 3D Light Pillar loop (repeats every 2.45s for Story 24★ & 36★)
    if (_fxPrevTimer >= 2.45) {
      triggerFxPreviewCycle();
    }
  }
}

function closeFxPreviewModal(restoreShop = true) {
  state.fxPreviewActive = false;
  _fxPrevItem = null;
  p1.y = 0;
  p1.onGround = true;
  p1.root.position.set(p1.x, 0, p1.z);
  p1.swingTimer = 0;
  p1.swingArc = [];
  p1.emote = null;
  if (shuttleMesh) shuttleMesh.visible = false;
  state.shuttleTrail = [];
  document.getElementById('fxPreviewModal')?.classList.add('hidden');
  if (restoreShop && state.lobbyView === 'shop') {
    document.getElementById('shopSheet')?.classList.remove('hidden');
  }
}

function _updateFxPreviewButtons() {
  if (!_fxPrevItem) return;
  const item = _fxPrevItem;
  const owned = userProfile.ownedFx || ['default'];
  const isOwned = (!item.storyOnly && item.price === 0) || owned.includes(item.id);
  const isEq = (userProfile.fxSkin || 'default') === item.id;
  const canBuy = (userProfile.coins || 0) >= item.price;
  const isStoryMythic = (item.id === 'neon' || item.id === 'gold');

  const bSwing = document.getElementById('btnFxPrevSwing');
  const bScore = document.getElementById('btnFxPrevScore');
  if (bSwing && bScore) {
    bSwing.className = _fxPrevMode === 'swing'
      ? 'py-1.5 px-2 rounded-xl text-[11px] font-black border bg-amber-400 text-slate-950 border-amber-300 transition'
      : 'py-1.5 px-2 rounded-xl text-[11px] font-black border bg-slate-800 text-slate-300 border-slate-700 transition';
    bScore.className = _fxPrevMode === 'score'
      ? (isStoryMythic
        ? 'py-1.5 px-2 rounded-xl text-[11px] font-black border bg-gradient-to-r from-cyan-400 to-amber-300 text-slate-950 border-amber-200 transition'
        : 'py-1.5 px-2 rounded-xl text-[11px] font-black border bg-slate-700 text-amber-200 border-slate-500 transition')
      : 'py-1.5 px-2 rounded-xl text-[11px] font-black border bg-slate-800 text-slate-300 border-slate-700 transition';
  }
  const noteEl = document.getElementById('fxPrevOverlayNote');
  if (noteEl) noteEl.classList.toggle('hidden', !(_fxPrevMode === 'score' && !isStoryMythic));

  const actBtn = document.getElementById('btnFxPrevAction');
  if (!actBtn) return;
  if (isEq) {
    actBtn.className = 'arcade-btn flex-1 py-2.5 px-3 rounded-xl bg-emerald-400 text-slate-950 text-xs font-black';
    actBtn.textContent = '✓ 현재 장착 중';
  } else if (isOwned) {
    actBtn.className = 'arcade-btn flex-1 py-2.5 px-3 rounded-xl bg-sky-400 text-slate-950 text-xs font-black';
    actBtn.textContent = '✨ 이펙트 장착하기';
  } else if (item.storyOnly) {
    actBtn.className = 'arcade-btn flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-violet-400 to-amber-300 text-slate-950 text-xs font-black';
    actBtn.textContent = `🏆 스토리 투어 도전 (${item.brand})`;
  } else if (canBuy) {
    actBtn.className = 'arcade-btn flex-1 py-2.5 px-3 rounded-xl bg-amber-400 text-slate-950 text-xs font-black';
    actBtn.textContent = `🪙 ${item.price.toLocaleString()} P 구매 · 장착`;
  } else {
    actBtn.className = 'flex-1 py-2.5 px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 text-xs font-black';
    actBtn.textContent = `🪙 ${item.price.toLocaleString()} P (포인트 부족)`;
  }
}

function openFxPreviewModal(item, startMode = 'swing') {
  _fxPrevItem = item;
  _fxPrevMode = startMode;
  state.fxPreviewActive = true;
  // Temporarily hide shop drawer so the REAL 3D character & court fill the center viewport cleanly!
  document.getElementById('shopSheet')?.classList.add('hidden');
  const isMythic = (item.id === 'neon' || item.id === 'gold');
  const badge = document.getElementById('fxPrevBadge');
  if (badge) badge.textContent = item.brand || 'FX';
  document.getElementById('fxPrevMythicTag')?.classList.toggle('hidden', !isMythic);
  const title = document.getElementById('fxPrevTitle');
  if (title) title.textContent = item.name;
  const desc = document.getElementById('fxPrevDesc');
  if (desc) desc.textContent = item.desc || '스윙·타격 시 전용 컬러 이펙트가 적용됩니다.';
  _updateFxPreviewButtons();
  document.getElementById('fxPreviewModal')?.classList.remove('hidden');
  triggerFxPreviewCycle();
}

document.getElementById('btnCloseFxPrev')?.addEventListener('click', () => closeFxPreviewModal(true));
document.getElementById('btnFxPrevSwing')?.addEventListener('click', () => {
  audio.ensure();
  _fxPrevMode = 'swing';
  _updateFxPreviewButtons();
  triggerFxPreviewCycle();
});
document.getElementById('btnFxPrevScore')?.addEventListener('click', () => {
  audio.ensure();
  _fxPrevMode = 'score';
  _updateFxPreviewButtons();
  triggerFxPreviewCycle();
});
document.getElementById('btnFxPrevReplay')?.addEventListener('click', () => {
  audio.ensure();
  triggerFxPreviewCycle();
});
document.getElementById('btnFxPrevAction')?.addEventListener('click', () => {
  if (!_fxPrevItem) return;
  audio.ensure();
  const item = _fxPrevItem;
  const owned = userProfile.ownedFx || (userProfile.ownedFx = ['default']);
  const isOwned = (!item.storyOnly && item.price === 0) || owned.includes(item.id);
  const isEq = (userProfile.fxSkin || 'default') === item.id;
  if (isEq) { closeFxPreviewModal(true); return; }
  if (!isOwned) {
    if (item.storyOnly) {
      closeFxPreviewModal(false);
      showLobbyScreen('story');
      showCallout(`🏆 스토리 투어 ${item.brand} 달성 시 자동 해금됩니다!`, 'bg-purple-950/95 border-amber-400 text-amber-200');
      return;
    }
    if ((userProfile.coins || 0) < item.price) {
      showCallout(`🪙 ${(item.price - (userProfile.coins || 0)).toLocaleString()} P만 더 모으면 살 수 있어요!`, 'bg-rose-950/95 border-rose-400 text-rose-200');
      return;
    }
    userProfile.coins -= item.price;
    owned.push(item.id);
    audio.playWin();
    showCallout(`🛍️ [${item.name}] 구매 완료!`, 'bg-emerald-400 border-slate-950 text-slate-950');
  }
  userProfile.fxSkin = item.id;
  saveProfile();
  renderShopSheet();
  _updateFxPreviewButtons();
  triggerFxPreviewCycle();
});

function renderShopSheet() {
  if (activeShopTab === 'hair' || activeShopTab === 'skin' || activeShopTab === 'casual') activeShopTab = 'outfit';
  const coinsEl = document.getElementById('shopCoinsBadge');
  if (coinsEl) coinsEl.textContent = `🪙 ${userProfile.coins || 0} P`;
  document.querySelectorAll('.shop-tab-btn').forEach((b) => {
    b.className = b.dataset.shopTab === activeShopTab
      ? 'shop-tab-btn shrink-0 whitespace-nowrap py-1.5 px-3 rounded-xl text-[11px] font-black border bg-amber-400 text-slate-950 border-amber-300'
      : 'shop-tab-btn shrink-0 whitespace-nowrap py-1.5 px-3 rounded-xl text-[11px] font-black border bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700';
  });
  const grid = document.getElementById('shopItemGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const list = SHOP_ITEMS[activeShopTab] || [];
  if (!userProfile.ownedSleeves) userProfile.ownedSleeves = ['none'];
  if (!userProfile.ownedLegSleeves) userProfile.ownedLegSleeves = ['none'];
  if (!userProfile.ownedWrists) userProfile.ownedWrists = ['default'];
  if (!userProfile.ownedStencils) userProfile.ownedStencils = ['none'];
  if (!userProfile.ownedGrips) userProfile.ownedGrips = ['default'];
  if (!userProfile.ownedHairs) userProfile.ownedHairs = ['twoblock', 'ponytail'];
  if (SHOP_ITEMS.character) SHOP_ITEMS.character.forEach((c) => { c.price = 0; });
  const _curNormChar = normalizeCharId(userProfile.charId, userProfile.isFemale);
  if (!Array.isArray(userProfile.ownedChars) || !userProfile.ownedChars.length) userProfile.ownedChars = [_curNormChar];
  if (!userProfile.ownedChars.includes(_curNormChar)) userProfile.ownedChars.push(_curNormChar);
  const ownedMap = {
    character: userProfile.ownedChars,
    outfit: userProfile.ownedOutfits || ['default'],
    shoe: userProfile.ownedShoes || ['default'],
    racket: userProfile.ownedRackets || ['bs12', 'arc11pro'],
    acc: userProfile.ownedAccs || ['none'],
    sleeve: userProfile.ownedSleeves,
    legsleeve: userProfile.ownedLegSleeves,
    wrist: userProfile.ownedWrists,
    stencil: userProfile.ownedStencils,
    grip: userProfile.ownedGrips,
    hair: userProfile.ownedHairs,
    fx: userProfile.ownedFx || ['default'],
  };
  const eqMap = {
    character: _curNormChar,
    outfit: userProfile.equippedOutfit || 'default',
    shoe: userProfile.equippedShoe || 'default',
    racket: selectedRacketId,
    acc: userProfile.equippedAcc || 'no_band',
    sleeve: userProfile.equippedSleeve || 'none',
    legsleeve: userProfile.equippedLegSleeve || 'none',
    wrist: userProfile.equippedWrist || 'none',
    stencil: userProfile.equippedStencil || 'none',
    grip: userProfile.equippedGrip || 'default',
    hair: userProfile.equippedHair || 'twoblock',
    fx: userProfile.fxSkin || 'default', tl: userProfile.equippedTitle || 'rookie',
  };
  const shopKey = activeShopTab;
  const owned = ownedMap[shopKey];
  const equipped = eqMap[shopKey];

  list.forEach((item) => {
    const isOwned = (!item.storyOnly && item.price === 0) || owned.includes(item.id);
    const isEq = equipped === item.id;
    const canBuy = (userProfile.coins || 0) >= item.price;
    const isPreviewing = shopPreviewState && shopPreviewState.tab === shopKey && shopPreviewState.item.id === item.id;
    const card = document.createElement('div');
    card.className = isPreviewing
      ? 'cursor-pointer rounded-2xl p-2.5 bg-cyan-500/15 border-2 border-cyan-400 flex flex-col items-center justify-between gap-1.5 text-center transition'
      : (isEq
        ? 'cursor-pointer rounded-2xl p-2.5 bg-amber-500/15 border-2 border-amber-400 flex flex-col items-center justify-between gap-1.5 text-center transition'
        : 'cursor-pointer rounded-2xl p-2.5 bg-slate-900/90 border border-slate-700 hover:border-cyan-400/70 flex flex-col items-center justify-between gap-1.5 text-center transition');
    card.onclick = (ev) => {
      if (ev.target && ev.target.closest('button')) return;
      triggerHaptic(10);
      if (activeShopTab === 'fx') {
        audio.ensure();
        openFxPreviewModal(item, 'swing');
        return;
      }
      applyShopPreview(shopKey, item);
      renderShopSheet();
    };
    const bCol = item.brand === 'NEW' ? 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/60' : (item.brand === 'CLASSIC' ? 'bg-sky-500/25 text-sky-200 border-sky-400/50' : (item.brand === 'CLEAR' ? 'bg-sky-500/25 text-sky-300 border-sky-400/50' : (item.brand === 'HICLEAR' ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400/50' : (item.brand === 'ENERCORE' ? 'bg-rose-500/25 text-rose-300 border-rose-400/50' : (item.brand === 'Z-GUARD' ? 'bg-violet-500/25 text-violet-300 border-violet-400/50' : (item.brand === 'HICLEAR' ? 'bg-red-500/25 text-red-300 border-red-400/50' : (item.brand === 'TECHPRO' ? 'bg-cyan-500/25 text-cyan-300 border-cyan-400/50' : 'bg-amber-500/25 text-amber-300 border-amber-400/50')))))));
    card.innerHTML = `
      <div class="w-full flex items-center justify-between">
        <span class="px-1.5 py-0.5 rounded text-[9px] font-black border ${bCol}">${item.brand || 'PRO'}</span>
        ${isEq ? '<span class="text-[9px] font-black text-emerald-300">장착됨</span>' : ''}
      </div>
      <div class="py-0.5 flex items-center justify-center">${makeShopItemSVG(shopKey, item)}</div>
      ${item.wearLabel ? `<span class="px-1.5 py-0.5 rounded-md text-[8px] font-black ${item.wear === 'casual' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : (item.wear === 'anorak' ? 'bg-orange-500/20 text-orange-300 border border-orange-400/40' : 'bg-sky-500/20 text-sky-300 border border-sky-400/40')}">${item.wearLabel}</span>` : ''}
      <div class="text-[11px] font-black text-white leading-tight min-h-[26px] flex items-center justify-center">${item.name}</div>
      ${activeShopTab === 'fx' ? `<span class="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">▶ 스윙 미리보기</span>` : ''}
      ${activeShopTab === 'racket' && RACKETS[item.id] ? (() => {
        const rs = RACKETS[item.id];
        return `<div class="w-full space-y-0.5 text-[9px] text-left bg-slate-950/75 rounded-lg p-1.5 border border-slate-800">
          <div class="text-center font-black text-amber-300 mb-0.5">${rs.balance}</div>
          <div class="flex items-center gap-1"><span class="w-7 text-rose-300">파워</span><div class="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden"><div class="h-full bg-rose-500" style="width:${rs.pwr * 10}%"></div></div></div>
          <div class="flex items-center gap-1"><span class="w-7 text-emerald-300">컨트롤</span><div class="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden"><div class="h-full bg-emerald-400" style="width:${rs.ctrl * 10}%"></div></div></div>
          <div class="flex items-center gap-1"><span class="w-7 text-sky-300">스피드</span><div class="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden"><div class="h-full bg-sky-400" style="width:${rs.spd * 10}%"></div></div></div>
        </div>`;
      })() : ''}
      <button type="button" class="w-full py-1.5 rounded-xl text-[11px] font-black ${isEq ? 'bg-emerald-400 text-slate-950' : (isOwned ? 'bg-sky-400 text-slate-950' : (canBuy ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'))}">
        ${isEq ? '✓ 장착 중' : (isOwned ? '장착하기' : (item.storyOnly ? `🏆 ${item.brand} 해금` : `🪙 ${item.price} P`))}
      </button>`;
    card.querySelector('button').onclick = () => {
      audio.ensure();
      if (isEq) return;
      if (!isOwned) {
        if (item.storyOnly) {
          if (activeShopTab === 'fx' && (item.id === 'neon' || item.id === 'gold')) {
            openFxPreviewModal(item, 'swing');
            return;
          }
          showCallout('🏆 스토리 투어 누적 별 달성 시 자동 해금되는 한정 스킨입니다!', 'bg-purple-950/95 border-purple-400 text-purple-200');
          return;
        }
        if ((userProfile.coins || 0) < item.price) {
          showCallout(`🪙 ${(item.price - (userProfile.coins || 0)).toLocaleString()} P만 더 모으면 살 수 있어요!`, 'bg-rose-950/95 border-rose-400 text-rose-200');
          return;
        }
        userProfile.coins -= item.price;
        owned.push(item.id);
        audio.playWin();
        showCallout(`🛍️ [${item.name}] 구매 완료!`, 'bg-emerald-400 border-slate-950 text-slate-950');
      }
      if (shopKey === 'character') {
        const cpPick = CHAR_PRESETS[item.id] || CHAR_PRESETS.taeo;
        userProfile.charId = cpPick.id;
        userProfile.isFemale = cpPick.isFemale;
        userProfile.equippedHair = cpPick.isFemale ? 'ponytail' : 'twoblock';
        shopPreviewState = null;
        document.getElementById('btnShopResetPreview')?.classList.add('hidden');
        swapPlayerCharacter(p1, cpPick.isFemale, cpPick.id);
        updateLockedCharBadge();
        updateHomeSummary();
        renderColorPalettePanel('equip');
      } else if (shopKey === 'outfit') userProfile.equippedOutfit = item.id;
      else if (activeShopTab === 'shoe') userProfile.equippedShoe = item.id;
      else if (activeShopTab === 'acc') userProfile.equippedAcc = item.id;
      else if (activeShopTab === 'sleeve') userProfile.equippedSleeve = item.id;
      else if (activeShopTab === 'legsleeve') userProfile.equippedLegSleeve = item.id;
      else if (activeShopTab === 'wrist') userProfile.equippedWrist = item.id;
      else if (activeShopTab === 'stencil') userProfile.equippedStencil = item.id;
      else if (activeShopTab === 'grip') userProfile.equippedGrip = item.id;
      else if (activeShopTab === 'hair') userProfile.equippedHair = item.id;
      else if (activeShopTab === 'fx') { userProfile.fxSkin = item.id; if (item.id === 'neon' || item.id === 'gold') spawnStoryScorePillar(p1.x, p1.z, item.id); else spawnHitFX(p1.x, 1.35, p1.z, item.c1 || '#facc15', 'perfect', true); }
      else if (activeShopTab === 'racket') {
        selectedRacketId = item.id;
        userProfile.racketId = item.id;
        applyRacketToPlayer(p1, item.id);
        renderRacketSelector();
      }
      applyCosmeticsToPlayer(p1);
      saveProfile();
      renderShopSheet();
    };
    grid.appendChild(card);
  });
}

let activeEquipSlot = 'racket';
function renderEquipSheet() {
  const _eqNormCid = normalizeCharId(userProfile.charId, userProfile.isFemale);
  const cp = CHAR_PRESETS[_eqNormCid] || CHAR_PRESETS.taeo;
  const emojiMap = { minjun: '👦', seoyeon: '👧', taeo: '👦', taehee: '👧', sijun: '🧑', siyeon: '👩', jia: '👧' };
  document.getElementById('equipCharAvatar').textContent = emojiMap[cp.id] || '👦';
  document.getElementById('equipCharName').textContent = `${getDisplayNickname()} (${cp.name})`;
  window.hcSyncRank?.();
  document.getElementById('equipRecordMini').textContent = `최고 ${userProfile.recordSpeedKmh || 0}km/h · 스토리 ${userProfile.storyCleared || 0}/${STORY_STAGES.length} · ${getTotalStoryStars()}★`;

  const eqOut = SHOP_ITEMS.outfit.find((x) => x.id === userProfile.equippedOutfit) || SHOP_ITEMS.outfit[0];
  const eqShoe = SHOP_ITEMS.shoe.find((x) => x.id === userProfile.equippedShoe) || SHOP_ITEMS.shoe[0];
  const eqAcc = SHOP_ITEMS.acc.find((x) => x.id === userProfile.equippedAcc) || SHOP_ITEMS.acc[0];
  const eqSlv = SHOP_ITEMS.sleeve.find((x) => x.id === userProfile.equippedSleeve) || SHOP_ITEMS.sleeve[0];
  const eqLeg = SHOP_ITEMS.legsleeve.find((x) => x.id === userProfile.equippedLegSleeve) || SHOP_ITEMS.legsleeve[0];
  const eqWb  = SHOP_ITEMS.wrist.find((x) => x.id === userProfile.equippedWrist) || SHOP_ITEMS.wrist[0];
  const eqSt  = SHOP_ITEMS.stencil.find((x) => x.id === (userProfile.equippedStencil || 'none')) || SHOP_ITEMS.stencil[0];
  const eqGr  = SHOP_ITEMS.grip.find((x) => x.id === (userProfile.equippedGrip || 'default')) || SHOP_ITEMS.grip[0];
  const eqHr  = SHOP_ITEMS.hair.find((x) => x.id === userProfile.equippedHair) || SHOP_ITEMS.hair[0];
  const eqRkItem = SHOP_ITEMS.racket.find((x) => x.id === selectedRacketId) || SHOP_ITEMS.racket[0];
  const rkSpec = RACKETS[selectedRacketId] || RACKETS.bs12;

  document.getElementById('slotImgOutfit').innerHTML = makeShopItemSVG('outfit', eqOut);
  document.getElementById('slotNameOutfit').textContent = eqOut.name;
  document.getElementById('slotImgSleeve').innerHTML = makeShopItemSVG('sleeve', eqSlv);
  document.getElementById('slotNameSleeve').textContent = eqSlv.name;
  document.getElementById('slotImgLegSleeve').innerHTML = makeShopItemSVG('legsleeve', eqLeg);
  document.getElementById('slotNameLegSleeve').textContent = eqLeg.name;
  document.getElementById('slotImgShoe').innerHTML = makeShopItemSVG('shoe', eqShoe);
  document.getElementById('slotNameShoe').textContent = eqShoe.name;
  document.getElementById('slotImgAcc').innerHTML = makeShopItemSVG('acc', eqAcc);
  document.getElementById('slotNameAcc').textContent = eqAcc.name;
  document.getElementById('slotImgWrist').innerHTML = makeShopItemSVG('wrist', eqWb);
  document.getElementById('slotNameWrist').textContent = eqWb.name;
  const _eqSkinPal = SKIN_PALETTES.find((x) => x.id === (userProfile.skinColor || 'orig')) || SKIN_PALETTES[0];
  const _eqHairPal = HAIR_PALETTES.find((x) => x.id === (userProfile.hairColor || 'orig')) || HAIR_PALETTES[0];
  const _dotSk = document.getElementById('slotDotSkin');
  const _dotHr = document.getElementById('slotDotHair');
  if (_dotSk) _dotSk.style.background = _eqSkinPal.hex;
  const _origHairDotHex = (userProfile.charId === 'sijun' || userProfile.charId === 'siyeon') ? '#262930' : (userProfile.isFemale ? '#f43f5e' : '#f97316');
  if (_dotHr) _dotHr.style.background = _eqHairPal.isOriginal ? _origHairDotHex : _eqHairPal.hex;
  document.getElementById('slotImgRacket').innerHTML = makeShopItemSVG('racket', eqRkItem);
  document.getElementById('slotNameRacket').textContent = rkSpec.short;
  document.getElementById('slotBalRacket').textContent = rkSpec.balance;
  const _snCh = document.getElementById('slotNameChar'); if (_snCh) _snCh.textContent = cp.name;
  const _snSt = document.getElementById('slotNameStencil'); if (_snSt) _snSt.textContent = eqSt.name;
  const _snGr = document.getElementById('slotNameGrip'); if (_snGr) _snGr.textContent = eqGr.name;

  // Update live stat bars
  document.getElementById('statBarPwr').style.width = `${rkSpec.pwr * 10}%`;
  document.getElementById('statValPwr').textContent = `${rkSpec.pwr} / 10`;
  document.getElementById('statBarCtrl').style.width = `${rkSpec.ctrl * 10}%`;
  document.getElementById('statValCtrl').textContent = `${rkSpec.ctrl} / 10`;
  document.getElementById('statBarSpd').style.width = `${rkSpec.spd * 10}%`;
  document.getElementById('statValSpd').textContent = `${rkSpec.spd} / 10`;

  // Highlight active slot
  document.querySelectorAll('.eq-slot-btn').forEach((b) => {
    const on = b.dataset.eqSlot === activeEquipSlot;
    b.classList.toggle('border-amber-400', on);
    b.classList.toggle('bg-amber-500/15', on);
    b.classList.toggle('border-slate-700', !on);
  });

  // Populate owned inventory bag OR Skin/Hair Color Customize Palette!
  const bag = document.getElementById('equipBagGrid');
  const palPanel = document.getElementById('equipStylePalettePanel');
  if (activeEquipSlot === 'style') {
    document.getElementById('equipBagTitle').textContent = '🎨 피부 · 헤어 컬러 꾸미기 (스타일 고정)';
    document.getElementById('equipBagCount').textContent = '미리보기 후 반영하기';
    if (bag) bag.classList.add('hidden');
    if (palPanel) palPanel.classList.remove('hidden');
    renderColorPalettePanel('equip');
    return;
  }
  if (bag) bag.classList.remove('hidden');
  if (palPanel) palPanel.classList.add('hidden');
  const labelMap = { character: '캐릭터', outfit: '유니폼', shoe: '배드민턴화', racket: '라켓', stencil: '거트 스텐실', grip: '그립 컬러', acc: '헤어밴드', sleeve: '암 슬리브', legsleeve: '레그 슬리브', wrist: '손목 보호대', hair: '헤어스타일' };
  if (!Array.isArray(userProfile.ownedChars) || !userProfile.ownedChars.length) userProfile.ownedChars = [_eqNormCid];
  if (!userProfile.ownedChars.includes(_eqNormCid)) userProfile.ownedChars.push(_eqNormCid);
  const ownedMap = {
    character: userProfile.ownedChars,
    outfit: userProfile.ownedOutfits || ['default'],
    shoe: userProfile.ownedShoes || ['default'],
    racket: userProfile.ownedRackets || ['bs12', 'arc11pro'],
    acc: userProfile.ownedAccs || ['none'],
    sleeve: userProfile.ownedSleeves || ['none'],
    legsleeve: userProfile.ownedLegSleeves || ['none'],
    wrist: userProfile.ownedWrists || ['default'],
    stencil: userProfile.ownedStencils || ['none'],
    grip: userProfile.ownedGrips || ['default'],
    hair: userProfile.ownedHairs || ['twoblock', 'ponytail'],
  };
  const curIdMap = {
    character: _eqNormCid,
    outfit: userProfile.equippedOutfit || 'default',
    shoe: userProfile.equippedShoe || 'default',
    racket: selectedRacketId,
    acc: userProfile.equippedAcc || 'no_band',
    sleeve: userProfile.equippedSleeve || 'none',
    legsleeve: userProfile.equippedLegSleeve || 'none',
    wrist: userProfile.equippedWrist || 'none',
    stencil: userProfile.equippedStencil || 'none',
    grip: userProfile.equippedGrip || 'default',
    hair: userProfile.equippedHair || 'twoblock',
  };
  if (SHOP_ITEMS.character) SHOP_ITEMS.character.forEach((c) => { c.price = 0; });
  const ownedIds = ownedMap[activeEquipSlot];
  const curId = curIdMap[activeEquipSlot];
  const ownedItems = (SHOP_ITEMS[activeEquipSlot] || []).filter((it) => it.price === 0 || ownedIds.includes(it.id));

  document.getElementById('equipBagTitle').textContent = `🎒 보유 중인 ${labelMap[activeEquipSlot]} (클릭해 장착)`;
  document.getElementById('equipBagCount').textContent = `${ownedItems.length}개 보유`;
  if (bag) bag.innerHTML = '';
  ownedItems.forEach((it) => {
    const isEq = it.id === curId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isEq
      ? 'rounded-xl p-1.5 bg-emerald-500/20 border-2 border-emerald-400 flex flex-col items-center gap-0.5 text-center transition'
      : 'rounded-xl p-1.5 bg-slate-900/90 border border-slate-700 hover:border-amber-400 flex flex-col items-center gap-0.5 text-center transition';
    btn.innerHTML = `<div class="scale-75 -my-2">${makeShopItemSVG(activeEquipSlot, it)}</div><div class="text-[10px] font-bold text-white truncate w-full">${it.name}</div><div class="text-[9px] font-black ${isEq ? 'text-emerald-300' : 'text-slate-400'}">${isEq ? '✓ 장착 중' : '장착'}</div>`;
    btn.onclick = () => {
      audio.ensure();
      if (activeEquipSlot === 'character') {
        const cpPick = CHAR_PRESETS[it.id] || CHAR_PRESETS.taeo;
        userProfile.charId = cpPick.id;
        userProfile.isFemale = cpPick.isFemale;
        userProfile.equippedHair = cpPick.isFemale ? 'ponytail' : 'twoblock';
        swapPlayerCharacter(p1, cpPick.isFemale, cpPick.id);
        updateLockedCharBadge();
        updateHomeSummary();
      } else if (activeEquipSlot === 'outfit') userProfile.equippedOutfit = it.id;
      else if (activeEquipSlot === 'shoe') userProfile.equippedShoe = it.id;
      else if (activeEquipSlot === 'acc') userProfile.equippedAcc = it.id;
      else if (activeEquipSlot === 'sleeve') userProfile.equippedSleeve = it.id;
      else if (activeEquipSlot === 'legsleeve') userProfile.equippedLegSleeve = it.id;
      else if (activeEquipSlot === 'wrist') userProfile.equippedWrist = it.id;
      else if (activeEquipSlot === 'stencil') userProfile.equippedStencil = it.id;
      else if (activeEquipSlot === 'grip') userProfile.equippedGrip = it.id;
      else if (activeEquipSlot === 'hair') userProfile.equippedHair = it.id;
      else if (activeEquipSlot === 'racket') {
        selectedRacketId = it.id;
        userProfile.racketId = it.id;
        applyRacketToPlayer(p1, it.id);
        renderRacketSelector();
      }
      applyCosmeticsToPlayer(p1);
      saveProfile();
      renderEquipSheet();
    };
    bag.appendChild(btn);
  });
}

function makeTierEmblemSVG(tierIdx = 0, size = 32) {
  const t = RANK_TIERS[Math.max(0, Math.min(RANK_TIERS.length - 1, tierIdx))] || RANK_TIERS[0];
  const gid = `tg_${t.idx}_${size}`;
  const isNat = t.group === 'national';
  const isSemi = t.group === 'semipro';
  const isPro = t.group === 'pro';
  const wings = (isNat || isSemi || isPro)
    ? `<path d="M12 24 L2 18 L6 30 L2 38 L14 42 Z" fill="${t.rim}" opacity="0.92"/>
       <path d="M52 24 L62 18 L58 30 L62 38 L50 42 Z" fill="${t.rim}" opacity="0.92"/>`
    : '';
  const proWings = (isSemi || isPro)
    ? `<path d="M10 18 L1 10 L5 22 Z" fill="${t.c1}" opacity="0.95"/>
       <path d="M54 18 L63 10 L59 22 Z" fill="${t.c1}" opacity="0.95"/>`
    : '';
  const crown = isPro
    ? `<path d="M21 12 L25 4 L32 9 L39 4 L43 12 Z" fill="#fde047" stroke="#92400e" stroke-width="1.5"/>`
    : (isSemi
      ? `<polygon points="32,3 37,10 32,14 27,10" fill="#f5d0fe" stroke="#581c87" stroke-width="1.4"/>`
      : (isNat
        ? `<polygon points="32,4 34.5,9 40,9.5 35.8,13 37,18 32,15 27,18 28.2,13 24,9.5 29.5,9" fill="#fde047" stroke="#78350f" stroke-width="1"/>`
        : `<circle cx="32" cy="10" r="3.2" fill="${t.rim}" opacity="0.9"/>`));
  const ribbonTxt = t.group === 'local' ? '지역' : (t.group === 'national' ? '전국' : (isSemi ? 'SEMI' : 'KING'));
  const fontSize = t.letter.length >= 2 ? 15 : 22;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${t.c1}"/>
        <stop offset="100%" stop-color="${t.c2}"/>
      </linearGradient>
    </defs>
    ${wings}${proWings}${crown}
    <path d="M32 11 L52 18 L49 41 L32 56 L15 41 L12 18 Z" fill="url(#${gid})" stroke="${t.rim}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M32 16 L47 21 L44.5 39 L32 50 L19.5 39 L17 21 Z" fill="#0f172a" fill-opacity="0.34"/>
    <text x="32" y="38" text-anchor="middle" fill="${t.txt}" font-family="'Black Han Sans','Noto Sans KR',sans-serif" font-size="${fontSize}" font-weight="900" stroke="#0f172a" stroke-width="1.2" paint-order="stroke">${t.letter}</text>
    <rect x="20" y="45" width="24" height="10" rx="4" fill="#0f172a" stroke="${t.rim}" stroke-width="1.2"/>
    <text x="32" y="52.5" text-anchor="middle" fill="${t.rim}" font-family="'Noto Sans KR',sans-serif" font-size="6.8" font-weight="900">${ribbonTxt}</text>
  </svg>`;
}
function getRankInfo(trophies = userProfile.trophies || 0) {
  const rp = Math.max(0, Math.floor(trophies || 0));
  let cur = RANK_TIERS[0];
  for (const tier of RANK_TIERS) { if (rp >= tier.min) cur = tier; }
  const isMax = cur.idx === RANK_TIERS.length - 1;
  const tierRp = rp - cur.min;
  const span = isMax ? 100 : (cur.next - cur.min);
  const pct = isMax ? 100 : Math.min(100, Math.round((tierRp / span) * 100));
  const nextTier = !isMax ? RANK_TIERS[cur.idx + 1] : null;
  return {
    idx: cur.idx, name: cur.name, short: cur.short, group: cur.group,
    min: cur.min, next: cur.next, isMax, tierRp, totalRp: rp,
    pct, rem: isMax ? 0 : Math.max(0, cur.next - rp),
    nextName: nextTier ? nextTier.name : '',
    c1: cur.c1, rim: cur.rim,
  };
}
function getRankTier() {
  return window.hcTierName?.() || '게스트';
}

function loadProfile() {
  try {
    const raw = window.localStorage?.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      Object.assign(userProfile, parsed);
      if (typeof parsed.trophies !== 'number') userProfile.trophies = (userProfile.wins || 0) * 25;
      userProfile.charId = normalizeCharId(userProfile.charId, userProfile.isFemale);
      userProfile.isFemale = Boolean(CHAR_PRESETS[userProfile.charId]?.isFemale ?? userProfile.isFemale);
      const validCharIds = new Set((SHOP_ITEMS.character || []).map((x) => x.id));
      if (!Array.isArray(userProfile.ownedChars)) userProfile.ownedChars = [userProfile.charId];
      userProfile.ownedChars = [...new Set(userProfile.ownedChars.map((id) => normalizeCharId(id, false)).filter((id) => validCharIds.has(id)))];
      if (!userProfile.ownedChars.includes(userProfile.charId)) userProfile.ownedChars.unshift(userProfile.charId);
      if (!Array.isArray(userProfile.ownedOutfits)) userProfile.ownedOutfits = ['default'];
      if (!Array.isArray(userProfile.ownedShoes)) userProfile.ownedShoes = ['default'];
      if (!Array.isArray(userProfile.ownedRackets)) userProfile.ownedRackets = ['bs12', 'arc11pro'];
      if (!Array.isArray(userProfile.ownedAccs)) userProfile.ownedAccs = ['none'];
      if (!Array.isArray(userProfile.ownedSleeves)) userProfile.ownedSleeves = ['none'];
      if (!Array.isArray(userProfile.ownedLegSleeves)) userProfile.ownedLegSleeves = ['none'];
      if (!Array.isArray(userProfile.ownedWrists)) userProfile.ownedWrists = ['default'];
      if (!Array.isArray(userProfile.ownedHairs)) userProfile.ownedHairs = ['twoblock', 'ponytail'];
      if (!userProfile.equippedHair) userProfile.equippedHair = userProfile.isFemale ? 'ponytail' : 'twoblock';
      if (!userProfile.skinColor) userProfile.skinColor = 'orig';
      if (!userProfile.hairColor) userProfile.hairColor = 'orig';
      if (!userProfile.equippedLegSleeve) userProfile.equippedLegSleeve = 'none';
      if (typeof userProfile.boardBannerText !== 'string') userProfile.boardBannerText = '';
      if (!userProfile.storyStars || typeof userProfile.storyStars !== 'object') userProfile.storyStars = {};
      if (!userProfile.fxSkin) userProfile.fxSkin = 'default';
      if (!Array.isArray(userProfile.ownedFx)) userProfile.ownedFx = ['default'];
      // Prune removed legacy casual/olympic outfit IDs so old saved profiles stay clean
      const validOutfitIds = new Set((SHOP_ITEMS.outfit || []).map((x) => x.id));
      userProfile.ownedOutfits = [...new Set(userProfile.ownedOutfits.filter((id) => validOutfitIds.has(id)))];
      if (!userProfile.ownedOutfits.includes('default')) userProfile.ownedOutfits.unshift('default');
      if (!validOutfitIds.has(userProfile.equippedOutfit)) userProfile.equippedOutfit = 'default';
    }
  } catch (_) {}

}

let _profileSaveDirty = false;
let _profileSaveTimer = null;
function flushProfileSave(skipUI = false) {
  if(window.hcStopSave473)return;
  if (_profileSaveTimer) { clearTimeout(_profileSaveTimer); _profileSaveTimer = null; }
  if (!_profileSaveDirty) return;
  _profileSaveDirty = false;
  try { window.localStorage?.setItem(PROFILE_KEY, JSON.stringify(userProfile)); } catch (_) {}
  if (!skipUI) refreshProfileUI();
}
function saveProfile() {
  _profileSaveDirty = true;
  if (typeof state !== 'undefined' && state.phase === 'rally') {
    if (!_profileSaveTimer) {
      const deferFlush = () => {
        _profileSaveTimer = null;
        if (typeof state !== 'undefined' && state.phase === 'rally') {
          _profileSaveTimer = setTimeout(deferFlush, 450);
          return;
        }
        flushProfileSave(false);
      };
      _profileSaveTimer = setTimeout(deferFlush, 650);
    }
    return;
  }
  flushProfileSave(false);
}
window.addEventListener('pagehide', () => flushProfileSave(true));
window.addEventListener('beforeunload', () => flushProfileSave(true));

function getDisplayNickname() {
  const n = (userProfile.nickname || '').trim();
  if (SCHOOL && !SCHOOL_NAME.test(n)) applyNickname(''); // a restored save may carry a real name
  if (SCHOOL) return userProfile.nickname;
  return n ? n.slice(0, 10) : '1P (나)';
}

function applyNickname(raw) {
  const clean = String(raw || '').trim().slice(0, 10);
  userProfile.nickname = SCHOOL ? (SCHOOL_NAME.test(userProfile.nickname) ? userProfile.nickname : schoolName()) : clean || '플레이어';
  saveProfile();
  updateHud();
  if (state.mode === 'p2p' && state.conn && state.conn.open) sendP2PProfile(state.conn);
}

function refreshProfileUI() {
  hcXPView();window.hcSyncRank?.();
  const hc = document.getElementById('homeCoinsText'); if (hc) hc.textContent = `${userProfile.coins || 0} P`;
  const sni = document.getElementById('settingsNickInput'); if (sni && document.activeElement !== sni) sni.value = userProfile.nickname || '';

  const rw = document.getElementById('recWinLoss'); if (rw) rw.textContent = `${userProfile.wins}승 ${userProfile.losses}패`;
  const rs = document.getElementById('recBestStreak'); if (rs) rs.textContent = `${userProfile.bestStreak}연승`;
  const rm = document.getElementById('recMaxSpeed'); if (rm) rm.textContent = `${userProfile.recordSpeedKmh} km/h`;
  const rp = document.getElementById('recPerfects'); if (rp) rp.textContent = `${userProfile.totalPerfects}회`;
}

// Device development and rally statistics. Only the scoring host counts online contacts.
function hcXP(){return Math.max(0,Math.floor(Number(userProfile.playerXP)||0));}
function hcLevel(x){return 1+Math.floor(x/200);}
function hcGrant(value){
  const prev=hcXP(); userProfile.playerXP=prev+value;
  return hcLevel(prev)<hcLevel(hcXP());
}
function hcXPView(){
  const x=hcXP(),label='Lv.'+hcLevel(x)+' · '+x%200+'/200 EXP';
  const el=document.getElementById('hcXP');if(el)el.textContent=label;
  const bar=document.getElementById('hcXPBar');if(bar)bar.style.width=(x%200/2)+'%';
  const note=document.getElementById('hcXPInfo');if(note)note.textContent='선수 레벨 '+hcLevel(x)+'  ·  누적 '+x+' EXP  ·  이 기기에 저장';
}
function hcBlank(){return {points:0,contacts:0,perfect:0,smash:0,drop:0,net:0,out:0,serve:0};}
function hcContact(id,grade){
  if(state.mode==='practice'||(state.mode==='p2p'&&!isP2PAuthoritativeHost()))return;
  const a=state.hcStats?.[id-1]; if(!a)return;
  a.contacts++;if(grade==='perfect')a.perfect++;
}
function hcPoint(id){
  const stats=state.hcStats;if(!stats)return;
  stats[id-1].points++;
  const h=shuttle.lastHitter;
  if(!h){stats[2-id].serve++;return;}
  const a=stats[h-1];if(!a)return;
  if(h===id){
    if(shuttle.isSmash)a.smash++;
    else if(shuttle.shotStyle==='drop' && state.rallyCount>1)a.drop++;
  }else if(state.rallyCount===1)a.serve++;
  else if(h===1?shuttle.z>=0:shuttle.z<=0)a.net++;
  else a.out++;
}
function hcAcceptStats(rows){
  if(!Array.isArray(rows)||rows.length!==2)return;
  const keys=Object.keys(hcBlank());
  if(rows.every(a=>a&&keys.every(k=>Number.isSafeInteger(a[k])&&a[k]>=0&&a[k]<=100000)))
    state.hcStats=rows.map(a=>Object.fromEntries(keys.map(k=>[k,a[k]])));
}
function hcReport(watching,localId){
  const box=document.getElementById('hcReport');
  if(!box)return;
  const rows=state.hcStats||[hcBlank(),hcBlank()];
  const local=state.mode==='local'||watching;
  const [a,b]=local||localId===1?rows:[rows[1],rows[0]];
  const row=(label,x,y)=>'<div><b>'+x+'</b><span>'+label+'</span><b>'+y+'</b></div>';
  const rate=t=>t.contacts?Math.round(100*t.perfect/t.contacts)+'%':'—';
  const valid=t=>t.contacts?Math.round(100*Math.max(0,t.contacts-t.out-t.net)/t.contacts)+'%':'—';
  document.getElementById('hcRows').innerHTML=row('경기 분석',local?'1P':'나',local?'2P':'상대')+
    row('전체 득점',a.points,b.points)+row('스매시 득점',a.smash,b.smash)+row('드롭 득점',a.drop,b.drop)+
    row('네트 실수',a.net,b.net)+row('아웃',a.out,b.out)+row('서브 실수',a.serve,b.serve)+
    row('랠리 타격',a.contacts,b.contacts)+row('유효 타구율',valid(a),valid(b))+row('퍼펙트 비율',rate(a),rate(b));
  box.open=false;
  const xp=document.getElementById('hcGain');
  xp.textContent=local?'':('Lv.'+hcLevel(hcXP())+'   +'+state.hcGain+' EXP'+(state.hcUp?'  ·  레벨 업!':''));
}
function hcFactor(spec,key){
  if(state.mode==='p2p' && window.hcIsRanked?.())return 1;
  const x=Number(spec?.[key])||1;
  return Math.max(.94,Math.min(1.06,1+(x-1)*.70));
}
function hcAI(base,style){
  const cfg={...base};
  if(style==='smash'){cfg.smashProb+=.20;cfg.jumpProb+=.12;cfg.err*=1.10;}
  if(style==='defense'){cfg.smashProb*=.55;cfg.missSmash*=.6;cfg.recovSpd+=.08;cfg.hitWindow+=.05;}
  if(style==='net'){cfg.smashProb*=.6;cfg.cornerAim+=.06;cfg.jumpProb*=.65;}
  if(style==='corner'){cfg.cornerAim+=.14;cfg.smashProb*=.76;cfg.err*=.90;}
  for(const k of ['cornerAim','jumpProb','smashProb','recovSpd'])cfg[k]=Math.min(.98,cfg[k]);
  return cfg;
}
function hcPreferences(){
  const style=document.getElementById('hcStyle'), response=document.getElementById('hcResponse');
  if(!style||!response)return;
  const explain=()=>{
    document.getElementById('hcStyleHint').textContent=({
      auto:'난이도에 맞춰 전술을 선택해요.',smash:'후방에서 점프 스매시를 자주 시도해요.',
      defense:'수비 범위가 넓고 높은 클리어를 선호해요.',net:'네트 가까이에서 짧은 드롭을 노려요.',
      corner:'빈 곳과 코트 양 끝으로 공격해요.'
    })[style.value]||'';
  };
  style.value=userProfile.aiStyle||'auto';response.value=userProfile.response||'balanced';explain();
  style.onchange=()=>{userProfile.aiStyle=style.value;explain();saveProfile();};
  response.onchange=()=>{userProfile.response=response.value;saveProfile();};
}
function hcBuffer(p){
  if(state.mode==='p2p'||state.mode==='local')return p.onGround?.45:.55;
  return (userProfile.response==='quick'?.26:userProfile.response==='assist'?.56:.42)+(p.onGround?0:.10);
}
function hcAccel(p){
  if(!p.onGround)return 12;
  if(state.mode==='p2p'||state.mode==='local'||p.id!==1)return 26;
  return userProfile.response==='quick'?38:userProfile.response==='assist'?23:28;
}
function hcDpr(q,mobile){
  return q==='eco'?1:q==='standard'?1.35:q==='high'?(mobile?1.65:2):(_autoDprDown?1.2:mobile?1.5:2);
}
function applyGraphicsQuality(q) {
  const modes=['auto','eco','standard','high'];
  state.gfxQuality=modes.includes(q)?q:'auto';
  userProfile.gfxQuality=state.gfxQuality;userProfile.graphicsV3=true;
  _autoShadowDown=false;_autoDprDown=false;_lowFpsAccum=0;_fpsEmaMs=16.6;
  const shadow=canShadow&&['auto','high'].includes(state.gfxQuality);
  renderer.shadowMap.enabled=shadow;mainLight.castShadow=shadow;
  document.querySelectorAll('[data-hcgfx]').forEach(el=>{
    el.setAttribute('aria-pressed',String(el.dataset.hcgfx===state.gfxQuality));
  });
  handleResize();saveProfile();
}



function planNextMachineFeed() {
  const L = ACADEMY_LESSONS[state.lessonIdx] || ACADEMY_LESSONS[0];
  if (L.id === 'footwork') { shuttleMachine.nextFeed = null; return; }
  state.machineCycle++;
  let tx = 0, tz = 3.35, apexY = 4.6, flightT = 1.32;
  const dir = state.machineDir;
  if (dir === 'front') {
    tx = (Math.random() - 0.5) * 1.15;
    tz = 1.65 + Math.random() * 0.55;
    apexY = 3.55; flightT = 1.06;
  } else if (dir === 'back') {
    tx = (Math.random() - 0.5) * 1.75;
    tz = 5.45 + Math.random() * 0.85;
    apexY = 5.35; flightT = 1.58;
  } else if (dir === 'edge') {
    // Pro Out-Line Edge Drill: kisses sidelines (±2.34m) & deep back boundary (6.28m) / tight front corners!
    const corners = [
      { x: -2.32, z: 6.28, a: 5.45, ft: 1.62 },
      { x:  2.32, z: 6.28, a: 5.45, ft: 1.62 },
      { x: -2.28, z: 1.85, a: 3.65, ft: 1.12 },
      { x:  2.28, z: 1.85, a: 3.65, ft: 1.12 },
      { x: -2.36, z: 4.15, a: 4.55, ft: 1.36 },
      { x:  2.36, z: 4.15, a: 4.55, ft: 1.36 },
    ];
    const pick = corners[(state.machineCycle - 1) % corners.length];
    tx = pick.x; tz = pick.z; apexY = pick.a; flightT = pick.ft;
  } else if (dir === 'lr') {
    tx = (state.machineCycle % 2 === 1 ? -1 : 1) * 2.15;
    tz = 3.65;
  } else if (dir === 'fb') {
    const isFront = (state.machineCycle % 2 === 1);
    tx = (Math.random() - 0.5) * 1.45;
    tz = isFront ? 1.75 : 6.05;
    apexY = isFront ? 3.60 : 5.35;
    flightT = isFront ? 1.06 : 1.58;
  } else if (dir === 'random') {
    tx = (Math.random() * 2 - 1) * 2.28;
    tz = 1.75 + Math.random() * 4.50;
    apexY = 3.60 + ((tz - 1.75) / 4.50) * 1.80;
    flightT = 1.06 + (tz - 1.75) * 0.12;
  } else {
    tx = (Math.random() - 0.5) * 0.45 * (L.id === 'defend' ? 4 : 1);
    tz = L.id === 'defend' ? 3.9 : (L.id === 'smash' || L.id === 'feint') ? 3.15 : (L.id === 'drop' ? 2.85 : 3.55);
  }
  if (L.id === 'smash' && dir === 'center') { apexY = 5.1; flightT = 1.45; }
  else if (L.id === 'drop' && dir === 'center') { apexY = 3.9; flightT = 1.24; }

  const startX = shuttleMachine.group.position.x;
  const startZ = shuttleMachine.group.position.z + 0.35;
  shuttleMachine.targetYaw = Math.atan2(tx - startX, tz - startZ);
  // Natural barrel elevation pitch: tilts slightly higher for deep backcourt feeds, flatter for front net feeds!
  shuttleMachine.targetPitch = Math.PI / 2 - (0.22 + Math.min(0.32, (apexY - 3.3) * 0.14));
  shuttleMachine.nextFeed = { tx, tz, apexY, flightT };
}

function setMachineDir(dir) {
  state.machineDir = dir;
  document.querySelectorAll('.mdir-btn').forEach((b) => {
    b.className = b.dataset.mdir === dir
      ? 'mdir-btn flex-1 py-1 rounded-md text-[11px] font-bold border bg-amber-400 text-slate-950 border-amber-300'
      : 'mdir-btn flex-1 py-1 rounded-md text-[11px] font-bold border bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700';
  });
  if (state.mode === 'practice' && !shuttle.inPlay) planNextMachineFeed();
}

function renderLessonHUD() {
  const ov = document.getElementById('tutorialOverlay');
  if (!ov) return;
  if (state.mode !== 'practice') { ov.classList.add('hidden'); return; }
  const L = ACADEMY_LESSONS[state.lessonIdx];
  document.getElementById('tutTitleShort').textContent = `${L.icon} ${L.title}`;
  document.getElementById('tutPips').innerHTML = L.goal < 9 ? Array.from({ length: L.goal }, (_, i) => `<i class="${i < state.lessonHits ? 'on' : ''}"></i>`).join('') : '';
  document.getElementById('machineDirRow').classList.toggle('hidden', L.id !== 'free');
  state.lessonTarget = L.targets ? L.targets[state.lessonHits % L.targets.length] : null;
  shotTargetZone.visible = Boolean(state.lessonTarget);
  if (state.lessonTarget) shotTargetZone.position.set(state.lessonTarget.x, 0.026, state.lessonTarget.z);
  homePosPad.visible = L.id === 'multi' || L.id === 'free';
  ov.classList.toggle('hidden', state.lessonMenu);
  cueLesson();
}

// Until the first success the hand shows what to press; the words come back after a miss.
function cueLesson(word = '') {
  const L = ACADEMY_LESSONS[state.lessonIdx];
  if (state.lessonMenu || L.id === 'free') { firstMinute.cue(null); return; }
  let hand = state.lessonHits > 0 ? null : L.hand, drag = L.hold ? 'hold' : '';
  if (L.id === 'smash' && hand && !p1.onGround) hand = 'smash';
  if (L.id === 'serve') {
    const long = state.lessonHits % 2 === 1, keys = matchMedia('(hover:hover) and (pointer:fine)').matches; // on a keyboard G serves long and H short
    hand = state.phase === 'serve' && state.lessonHits < 2 ? (long && !keys && p1.joyInput.y > -0.25 ? 'joy' : 'serve') : null;
    drag = !long ? '' : hand === 'joy' ? 'top' : 'long';
    word = word || (state.phase !== 'serve' ? '' : long ? (keys ? '길게!' : '위로 밀고 길게!') : state.lessonHits ? '짧게!' : '노란색일 때!');
  } else if (hand === 'joy') {
    const to = L.id === 'footwork' ? footworkPad.position.x - p1.x : L.id === 'course' ? state.lessonTarget.x : shuttle.x - p1.x;
    drag = to < 0 ? 'left' : 'right';
  }
  firstMinute.cue(hand, word, drag);
}

function openLessonMenu() {
  state.lessonMenu = true;
  shuttle.inPlay = false; shuttle.y = -5; state.phase = 'rally';
  landingRing.visible = false; shuttleFloorShadow.visible = false; footworkPad.visible = false;
  const done = userProfile.lessonsDone || {};
  const grid = document.getElementById('lessonGrid');
  grid.innerHTML = ACADEMY_LESSONS.map((L, i) => `<button type="button" data-lesson="${i}" class="${done[L.id] ? 'done' : ''}${L.id === 'free' ? ' wide' : ''}"><span>${L.icon}</span><b>${L.title}</b>${done[L.id] ? '<em aria-label="완료">✓</em>' : ''}</button>`).join('');
  grid.querySelectorAll('button').forEach((b) => { b.onclick = () => { audio.ensure(); selectLesson(Number(b.dataset.lesson)); }; });
  const left = ACADEMY_LESSONS.filter((L) => L.goal < 9 && !done[L.id]).length;
  document.getElementById('lessonLeft').textContent = left ? `${left}개 남음 · 하나에 🪙${LESSON_GIFT}` : '모두 완료! 👏';
  document.getElementById('lessonMenu').hidden = false;
  renderLessonHUD();
}
function closeLessonMenu() {
  state.lessonMenu = false;
  document.getElementById('lessonMenu').hidden = true;
}

function selectLesson(idx) {
  closeLessonMenu();
  state.lessonIdx = Math.max(0, Math.min(ACADEMY_LESSONS.length - 1, idx));
  state.lessonHits = 0;
  state.footworkIdx = 0;
  state.machineTimer = 1.15;
  state.machineCycle = 0;
  const L = ACADEMY_LESSONS[state.lessonIdx];
  setMachineDir(L.dir || 'center');
  p1.x = 0; p1.y = 0; p1.z = 3.2; p1.vx = 0; p1.vz = 0; p1.onGround = true; p1.emote = null;
  shuttle.inPlay = false; shuttle.x = 0; shuttle.y = -5; shuttle.z = -3.5; shuttle.vx = 0; shuttle.vy = 0; shuttle.vz = 0;
  state.shuttleTrail = [];
  state.phase = 'rally';
  shuttleMachine.group.visible = L.id !== 'serve';
  footworkPad.visible = (L.id === 'footwork');
  if (L.id === 'footwork') {
    const ft = FOOTWORK_TARGETS[0];
    footworkPad.position.set(ft.x, 0.025, ft.z);
  } else if (L.id === 'serve') practiceServe();
  else planNextMachineFeed();
  updateHud();
  renderLessonHUD();
  cueLesson(L.id === 'serve' ? '' : L.cue);
}
// One serve from alternating sides, as in a match.
function practiceServe() {
  state.server = 1; state.p1Score = state.lessonHits; state.p2Score = 0;
  resetServePosition();
}
function finishLesson(L) {
  const gift = userProfile.lessonsDone?.[L.id] ? 0 : LESSON_GIFT;
  userProfile.coins = (userProfile.coins || 0) + gift;
  userProfile.lessonsDone = { ...userProfile.lessonsDone, [L.id]: true };
  if (!userProfile.tutorialDone && ACADEMY_LESSONS.every((x) => x.goal > 9 || userProfile.lessonsDone[x.id])) { userProfile.tutorialDone = true; hcGrant(30); }
  saveProfile();
  audio.playWin(); spawnConfetti(40);
  firstMinute.cue(null, gift ? `성공! +${gift} P` : '성공!', '', true);
  state.machineTimer = 99;
  setTimeout(() => { if (state.mode === 'practice' && ACADEMY_LESSONS[state.lessonIdx] === L && !state.lessonMenu) openLessonMenu(); }, 1500);
}

function launchMachineShuttle() {
  const L = ACADEMY_LESSONS[state.lessonIdx] || ACADEMY_LESSONS[0];
  if (L.id === 'footwork') return;
  if (!shuttleMachine.nextFeed) planNextMachineFeed();
  const { tx, tz, apexY, flightT } = shuttleMachine.nextFeed;
  shuttleMachine.nextFeed = null;

  const startX = shuttleMachine.group.position.x;
  const startZ = shuttleMachine.group.position.z + 0.35;
  shuttleMachine.recoil = 1.0;
  shuttleMachine.ledMat.color.setHex(0x34d399);

  shuttle.x = startX; shuttle.y = 1.32; shuttle.z = startZ;
  const hard = L.id === 'defend'; // a smash from the machine: fast and falling, but playable
  const vel = hard ? solveExactShotVelocity(startX, 2.6, startZ, tx, tz, 0.8, 0, NET_H + 0.45, true, 'smash') : aimVelocityToTarget(startX, startZ, tx, tz, flightT, 'normal');
  shuttle.vx = vel.vx; shuttle.vz = vel.vz;
  shuttle.vy = hard ? vel.vy : Math.max(7.2, Math.min(10.8, (apexY - 1.32) * 2.15 + 1.8));
  if (hard) shuttle.y = 2.6;
  shuttle.inPlay = true; shuttle.lastHitter = 2; shuttle.hitLockTimer = 0.06;
  shuttle.isSmash = hard; shuttle.shotStyle = hard ? 'smash' : 'clear'; shuttle.hitGrade = 'good';
  shuttle.isChanceBall = (L.id === 'smash'); shuttle.chanceNotified = false;
  state.shuttleTrail = [{ x: shuttle.x, y: shuttle.y, z: shuttle.z }];
  state.rallyCount = 1;
  audio.playMachineFeed();
}

const firstMinute = createFirstMinute({
  state, player: p1, shuttle, ring: footworkPad, machine: shuttleMachine, aim: aimVelocityToTarget, reach: evaluateShuttleReach, timeToContact,
  sound: audio, confetti: spawnConfetti, physics: updateShuttlePhysics,
  onDone: () => { // the whole thing, not a skip
    if (userProfile.firstGift) return '';
    userProfile.firstGift = true; userProfile.coins = (userProfile.coins || 0) + FIRST_GIFT; saveProfile();
    return `🎁 선물 ${FIRST_GIFT} P · 상점에서 써보세요`;
  },
  onPlay: () => { finishFirstMinute(); if (joinPendingInvite()) return; state.storyStageIdx = null; state.storyRivalName = ''; state.storySpeedMul = null; state.aiDiff = 'easy'; startMatch('ai'); state.winPoints = 5; updateHud(); }, // a short first match
  onHome: () => { finishFirstMinute(); if (joinPendingInvite()) return; document.getElementById('btnBackLobby').click(); },
});
// Coins for learning: a first present to spend in the shop, and a little for every lesson done once.
const FIRST_GIFT = 300, LESSON_GIFT = 40;
function finishFirstMinute() {
  if (!userProfile.wins && !userProfile.losses) applyDiffSelection('easy'); // normal is too strong for a first day
  userProfile.onboardingDone = true; userProfile.firstMinuteDone = true;
  saveProfile();
  refreshProfileUI();
}
function startFirstMinute() {
  enterPractice();
  closeLessonMenu();
  document.getElementById('tutorialOverlay')?.classList.add('hidden');
  homePosPad.visible = false; shotTargetZone.visible = false;
  firstMinute.start(pendingInviteRoom ? '친구 방으로 가기' : undefined);
}
function joinPendingInvite() {
  if (!pendingInviteRoom) return false;
  const room = pendingInviteRoom;
  pendingInviteRoom = null;
  document.getElementById('menuModal')?.classList.remove('hidden');
  joinInviteRoomNow(room);
  return true;
}
const mustLearn = () => SCHOOL && !userProfile.firstMinuteDone; // school: everyone does it once, also through an invite link

function handlePracticePoint(winnerId, reasonText) {
  if (firstMinute.active) return firstMinute.landed();
  const L = ACADEMY_LESSONS[state.lessonIdx];
  shuttle.inPlay = false;
  state.machineTimer = 1.25;
  planNextMachineFeed();
  if (state.lessonMenu || state.lessonHits >= L.goal) return;
  const shot = state.lastP1ShotType, goal = state.lessonTarget, far = Math.abs(shuttle.z);
  let hint = '한 번 더!';
  let good = winnerId === 1;
  if (good) {
    const wanted = {
      clear: shot === 'clear' || shot === 'under', drop: shot === 'drop' || shot === 'hairpin', feint: shot === 'feint',
      drivenClear: state.lastP1WasDrivenClear, smash: shot === 'jumpSmash' || (shot === 'smash' && state.lastP1WasJump),
      serve: state.lessonHits % 2 ? far > 5 : far < 3.6,
    }[L.id];
    if (wanted === false) { good = false; hint = L.cue; }
    else if (goal && Math.hypot(shuttle.x - goal.x, shuttle.z - goal.z) > goal.r) { good = false; hint = L.id === 'clear' ? '더 깊게!' : L.id === 'drop' ? '더 짧게!' : goal.x < 0 ? '왼쪽으로!' : '오른쪽으로!'; }
  }
  if (!good) { audio.playShuttleFloorBounce(); if (L.id !== 'free') cueLesson(hint); return; }
  state.lessonHits++;
  audio.playScore(true);
  renderLessonHUD();
  if (state.lessonHits >= L.goal) finishLesson(L);
  else if (L.id !== 'free') firstMinute.cue(null, '좋아요!', '', true);
}

function enterPractice() {
  state.mode = 'practice';
  state.tutorialActive = true;
  state.paused = false;
  setLobbyShowcaseAtmosphere(false);
  if (typeof showroomPodium !== 'undefined') showroomPodium.visible = false;
  if (typeof netGroup !== 'undefined') netGroup.visible = true;
  if (typeof farBoard !== 'undefined') farBoard.visible = true;
  p2.root.visible = false; p2.groundRing.visible = false; if (p2.groundRingOuter) p2.groundRingOuter.visible = false;
  shuttleMachine.group.visible = true;
  document.getElementById('topRightHudBar')?.classList.remove('hidden');
  document.getElementById('menuModal').classList.add('hidden');
  document.getElementById('resultModal').classList.add('hidden');
  document.getElementById('p2pPingPill')?.classList.add('hidden');
  document.getElementById('btnChallenge')?.classList.add('hidden');
  document.getElementById('reviewOverlay')?.classList.add('hidden');
  document.getElementById('emoteBar')?.classList.add('hidden'); document.getElementById('emoteDock')?.classList.add('hidden');
  updateHud();
}
function startTutorial() {
  enterPractice();
  openLessonMenu();
}

function advanceTutorial() { /* Handled by selectLesson & handlePracticePoint */ }

function showResultModal(winnerId) {
  if (state.resultHandled) return;
  state.resultHandled = true;

  const watching = state.mode === 'p2p' && ['spec_host','spectator'].includes(state.p2pRole);
  for (const el of [document.getElementById('trophyRewardCard'), document.getElementById('statMaxSpeed')?.parentElement?.parentElement, document.getElementById('btnRematch')]) {
    if (el) el.style.display = watching ? 'none' : '';
  }
  if (watching) {
    hcReport(true,1);
    document.getElementById('resultEmoji').textContent = '🏸';
    document.getElementById('resultTitle').textContent = '관전 종료 · ' + winnerId + 'P 승리';
    document.getElementById('resultSub').textContent = '세트 ' + state.p1Sets + ' : ' + state.p2Sets + ' · 최장 랠리 ' + state.bestRally + '회';
    document.getElementById('resultModal').classList.remove('hidden');
    return;
  }
  const localId = getLocalControlledPlayer().id;
  const didWin = winnerId === localId;
  if(state.hcStats){
    const own=state.hcStats[localId-1];
    state.perfectCount=own.perfect;state.smashWinners=own.smash;
  }
  let isNewRecord = false, storyNote = '', earnedStarsNow = 0;
  state.hcGain=0;state.hcUp=false;
  if (state.mode !== 'local') {
    const isP2pMatch = (state.mode === 'p2p');
    if (didWin) {
      userProfile.wins++;
      trackDailyMission('win', 1);
      userProfile.winStreak++;
      if (userProfile.winStreak > userProfile.bestStreak) userProfile.bestStreak = userProfile.winStreak;

    } else {
      userProfile.losses++;
      userProfile.winStreak = 0;

    }
    state.hcGain=(isP2pMatch?(didWin?50:20):(didWin?30:12))+Math.min(15,Math.max(0,userProfile.winStreak-1)*5);
    state.hcUp=hcGrant(state.hcGain);
    if(state.hcUp)spawnConfetti(50);
    let coinDelta = 0;
    let unlockedStoryRewards = [];
    if (state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx]) {
      const stObj = STORY_STAGES[state.storyStageIdx];
      if (didWin) {
        const firstClear = state.storyStageIdx >= (userProfile.storyCleared || 0);
        coinDelta = firstClear ? stObj.reward : Math.round(stObj.reward * 0.4);
        if (firstClear) userProfile.storyCleared = state.storyStageIdx + 1;
        if (userProfile.storyLosses) delete userProfile.storyLosses[state.storyStageIdx];
        // 3-Star Challenge Evaluation: ★ Win | ★★ 2:0 or +4pt margin | ★★★ Smash/NetKill>=2 or Perfect>=3
        earnedStarsNow = 1;
        const margin = state.p1Score - state.p2Score;
        if (state.p2Sets === 0 || margin >= 4) earnedStarsNow = 2;
        if (earnedStarsNow === 2 && (state.smashWinners >= 2 || state.perfectCount >= 3)) earnedStarsNow = 3;
        if (!userProfile.storyStars || typeof userProfile.storyStars !== 'object') userProfile.storyStars = {};
        const prevTotalStars = Object.values(userProfile.storyStars).reduce((a, b) => a + (Number(b) || 0), 0);
        const prevS = Number(userProfile.storyStars[state.storyStageIdx] || 0);
        if (earnedStarsNow > prevS) userProfile.storyStars[state.storyStageIdx] = earnedStarsNow;
        const syncRes = syncStoryStarRewards();
        if (prevTotalStars < 24 && syncRes.totalStars >= 24) {
          showCallout('🏅 새 업적 칭호 해금! [🏆 하이클리어 레전드]', 'bg-amber-400 border-slate-950 text-slate-950');
        }
        unlockedStoryRewards = [...(syncRes.newlyUnlocked || [])];
        const stMeta = STORY_STAGES[state.storyStageIdx];
        if (stMeta && earnedStarsNow > prevS) {
          const tGrade = earnedStarsNow >= 3 ? '🏆 골드 트로피' : (earnedStarsNow === 2 ? '🥈 실버 트로피' : '🥉 브론즈 트로피');
          unlockedStoryRewards.unshift(`${tGrade} · ${stMeta.short} 우승 장식 획득!`);
        }
        if (typeof renderTrophyCabinet === 'function') renderTrophyCabinet();
        if (syncRes.totalStars >= 24 && userProfile.fxSkin === 'default') {
          unlockedStoryRewards.push('⚡ 사이버 네온 스매시 이펙트 (24★)');
        }
      } else {
        coinDelta = 25;
        const lost = (userProfile.storyLosses?.[state.storyStageIdx] || 0) + 1;
        userProfile.storyLosses = { ...userProfile.storyLosses, [state.storyStageIdx]: lost };
        const weak = WEAK_TIP[RIVAL_PLAY[STORY_STAGES[state.storyStageIdx].style].weak];
        storyNote = (weak ? `💡 약점: ${weak}` : '') + (lost <= STORY_HELP_MAX ? ' · 다시 도전하면 조금 약해져요' : '');
      }
    } else {
      coinDelta = didWin ? (isP2pMatch ? 65 : 50) : 15;
    }
    userProfile.coins = (userProfile.coins || 0) + coinDelta;
    const cEl = document.getElementById('resCoinDelta');
    if (cEl) { cEl.textContent = `+${coinDelta} P`; cEl.classList.remove('hidden'); }
    userProfile.totalPerfects += state.perfectCount;
    if (state.maxSpeedKmh > userProfile.recordSpeedKmh) {
      userProfile.recordSpeedKmh = state.maxSpeedKmh;
      isNewRecord = true;
    }
    saveProfile();
  }
  document.getElementById('trophyRewardCard').classList.toggle('hidden',state.mode==='local');
  hcReport(false,localId);
  document.getElementById('resultModal').classList.remove('hidden');
  document.getElementById('resultEmoji').textContent = didWin ? '🏆' : '🔥';
  document.getElementById('resultTitle').textContent = state.mode === 'local' ? (winnerId === 1 ? '1P 승리!' : '2P 승리!') : (didWin ? '승리했습니다!' : '아쉬운 패배!');
  const _stDone = (state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx]) ? STORY_STAGES[state.storyStageIdx] : null;
  if (_stDone && didWin) {
    const _sStr = [1, 2, 3].map((k) => (k <= (Number((userProfile.storyStars || {})[state.storyStageIdx] || 1)) ? '★' : '☆')).join('');
    const more = earnedStarsNow === 1 ? '2:0이나 4점 차로 이기면 ★★' : earnedStarsNow === 2 ? '스매시 득점 2번이나 퍼펙트 3번이면 ★★★' : `${_stDone.rival}: ${_stDone.winQuote}`;
    document.getElementById('resultSub').textContent = `${_sStr} · ${more}`;
  } else {
    document.getElementById('resultSub').textContent = `세트 ${localId === 2 ? `${state.p2Sets} : ${state.p1Sets}` : `${state.p1Sets} : ${state.p2Sets}`} · 최장 랠리 ${state.bestRally}회${storyNote ? ` · ${storyNote}` : ''}`;
  }
  state.storyNext = _stDone && didWin && STORY_STAGES[state.storyStageIdx + 1] ? state.storyStageIdx + 1 : null;
  document.getElementById('btnRematch').textContent = state.storyNext !== null ? '다음 대회 →' : '다시 경기';
  const sSpd = document.getElementById('statMaxSpeed'); if (sSpd) sSpd.textContent = `${state.maxSpeedKmh} km/h`;
  const sNr = document.getElementById('statNewRecordBadge'); if (sNr) sNr.classList.toggle('hidden', !isNewRecord);
  const sPrf = document.getElementById('statPerfects'); if (sPrf) sPrf.textContent = `${state.perfectCount}회`;
  const sSmw = document.getElementById('statSmashWins'); if (sSmw) sSmw.textContent = `${state.smashWinners}회`;
  window.dispatchEvent(new CustomEvent('highclear:result', {detail: {
    cycle: state.resultCycle, didWin, mode: state.mode, story: state.storyStageIdx != null
  }}));
}

function resetArmedShotButtons() {
  releaseStick?.();
  releaseMagnet?.();
  document.querySelectorAll('#touchControls button[data-act]').forEach((b) => {
    b.classList.remove('pressed', 'armed-feint', 'armed-driven');
    if (b._holdTimer) { clearTimeout(b._holdTimer); b._holdTimer = null; }
    b._holdActive = false; b._holdArmed = false;
    b._activeTouchId = null;
    b._slideFired = false;
    cancelPendingPadShot(b);
    b._restoreLabel?.();
  });
}

function startMatch(mode = state.mode) {
  firstMinute.stop(); closeLessonMenu();
  beginResultCycle();
  if (mode !== 'p2p') {
    document.getElementById('spectatorHudBar')?.classList.add('hidden');
    document.getElementById('touchControls')?.classList.remove('hidden');
    if (typeof syncSpectatorCrowd === 'function') syncSpectatorCrowd([]);
  }
  resetArmedShotButtons();
  if (state.fxPreviewActive && typeof closeFxPreviewModal === 'function') closeFxPreviewModal(false);
  while (typeof storyScorePillars !== 'undefined' && storyScorePillars.length > 0) {
    disposeStoryPillar(storyScorePillars.shift());
  }
  if (mode !== 'p2p') {
    state.p2pRemoteOutfit = 'default';
    state.p2pPeerFxSkin = 'default';
    state.p2pRemoteTitle = 'rookie';
    if (typeof applyOutfitGroundRingStyle === 'function') applyOutfitGroundRingStyle(p2, 'default');
  }
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  state.mode = mode;
  if (mode !== 'ai') {
    // Prevent Story Mode stage, rival name, or speed overrides from leaking into Friend 1:1 / Local / Practice!
    state.storyStageIdx = null;
    state.storyRivalName = '';
    state.storySpeedMul = null;
    if (mode !== 'p2p' || state.p2pRole === 'host') state.winPoints = userProfile.winPoints || 11;
    updateArenaBoardBanner('', '#f59e0b');
    applyCourtTheme('green');
  }
  if (mode === 'p2p') {
    const myP2p = getLocalControlledPlayer();
    applyRacketToPlayer(myP2p, getActiveP2PRacketId());
    applyGearSetToPlayer(myP2p, getLocalGearSet(getActiveP2POutfitId()));
  } else {
    // Restore clean profile gear on p1 and strip any leftover P2P friend gear from p2!
    const _mCid = normalizeCharId(userProfile.charId, userProfile.isFemale);
    const _mKey = getModelKeyFromCharId(_mCid, userProfile.isFemale);
    if (p1.modelKey !== _mKey || p1.charId !== _mCid) swapPlayerCharacter(p1, Boolean(userProfile.isFemale), _mCid);
    applyRacketToPlayer(p1, selectedRacketId);
    applyCosmeticsToPlayer(p1);
    applyGearSetToPlayer(p2, { charId: p2.isFemale ? 'seoyeon' : 'minjun', outfit: 'default', shoe: 'default', acc: 'no_band', sleeve: 'none', legsleeve: 'none', wrist: 'default' });
    applyRacketToPlayer(p2, 'arc11pro');
  }
  p2.root.visible = true; p2.groundRing.visible = true;
  shuttleMachine.group.visible = false; footworkPad.visible = false; shotTargetZone.visible = false; homePosPad.visible = false; state.needHomeReturn = false;
  const _sb = document.getElementById('mainScoreboard'); if (_sb) { _sb.classList.remove('hidden'); _sb.style.boxShadow = ''; } state.slowMoTimer = 0;
  document.getElementById('topRightHudBar')?.classList.remove('hidden');
  if (p1 && p1.groundRing) p1.groundRing.visible = true;
  if (typeof shuttleMesh !== 'undefined' && shuttleMesh) shuttleMesh.visible = true;
  setLobbyShowcaseAtmosphere(false);
  if (typeof showroomPodium !== 'undefined') showroomPodium.visible = false;
  document.getElementById('tutorialOverlay')?.classList.add('hidden'); state.p1Score = 0; state.p2Score = 0; state.p1Sets = 0; state.p2Sets = 0;
  state.bestRally = 0; state.maxSpeedKmh = 0; state.perfectCount = 0; state.smashWinners = 0; state.speedRadarTimer = 0; state.server = 1; state.paused = false; document.getElementById('icoPause').textContent = '⏸'; document.getElementById('lblPause').textContent = '정지'; state.p1Challenges = 2; state.p2Challenges = 2; document.getElementById('btnChallenge').classList.add('hidden'); document.getElementById('reviewOverlay').classList.add('hidden'); const _eb = document.getElementById('emoteBar'); if (_eb) _eb.classList.add('hidden');
  document.getElementById('menuModal').classList.add('hidden');
  document.getElementById('resultModal').classList.add('hidden');
  updatePingUI(mode === 'p2p' ? state.p2pPingMs : null);
  p2.aiOppDepthHist = []; p2.aiReadPattern = false; p2.aiAdaptZ = 0;
  resetServePosition();
  clearVisualLag();
  renderer.compile(scene, camera); // build every shader now, not during the first rally

  if (mode === 'p2p') {
    clearP2PCountdown();
    state.phase = 'readyWait';
    state.p2pHostReady = false;
    state.p2pGuestReady = false;
    (state.lobbyMembers || []).forEach((m) => { m.ready = false; }); // last match's ticks: a quick tap would have taken one away
    document.getElementById('p2pReadyModal')?.classList.remove('hidden');
    updateP2PReadyUI();
    updateHud();
  } else {
    document.getElementById('p2pReadyModal')?.classList.add('hidden');
    showCallout('LOVE ALL, PLAY! (0:0 경기 시작)', 'bg-amber-950/95 border-amber-400 text-amber-200');
  }
}

let shopPreviewState = null;

function getTodayDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getWeekKey() {
  const d = new Date();
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1 - day); // Monday as week start
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff);
  return `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;
}

function ensureDailyMissions() {
  const today = getTodayDateKey();
  if (!userProfile.dailyMissions || userProfile.dailyMissions.date !== today || userProfile.dailyMissions.ver !== 2) {
    userProfile.dailyMissions = {
      date: today,
      ver: 2,
      list: [
        { id: 'smash',   title: '🔥 스매시 5회 성공',       target: 5, prog: 0, reward: 40, claimed: false },
        { id: 'perfect', title: '⚡ 퍼펙트 타이밍 4회',     target: 4, prog: 0, reward: 50, claimed: false },
        { id: 'win',     title: '🏆 오늘 경기 1승 달성',    target: 1, prog: 0, reward: 60, claimed: false },
      ],
    };
  }
  return userProfile.dailyMissions;
}

function ensureWeeklyMissions() {
  const wk = getWeekKey();
  if (!userProfile.weeklyMissions || userProfile.weeklyMissions.week !== wk) {
    userProfile.weeklyMissions = {
      week: wk,
      list: [
        { id: 'smash',   title: '🔥 주간 스매시 30회 성공',   target: 30, prog: 0, reward: 350, claimed: false },
        { id: 'perfect', title: '⚡ 주간 퍼펙트 정타 25회',   target: 25, prog: 0, reward: 400, claimed: false },
        { id: 'win',     title: '🏆 주간 경기 10승 달성',     target: 10, prog: 0, reward: 500, claimed: false },
      ],
    };
  }
  return userProfile.weeklyMissions;
}

function updateMissionBadgeDot() {
  const dm = ensureDailyMissions();
  const wm = ensureWeeklyMissions();
  const claimCount = dm.list.filter((m) => m.prog >= m.target && !m.claimed).length
    + wm.list.filter((m) => m.prog >= m.target && !m.claimed).length;
  const hasClaimable = claimCount > 0;
  const dot = document.getElementById('missionBadgeDot');
  if (dot) {
    dot.classList.toggle('hidden', !hasClaimable);
    const numEl = document.getElementById('missionBadgeCount');
    if (numEl) numEl.textContent = claimCount > 9 ? '9+' : String(claimCount);
  }
  const mBtn = document.getElementById('btnOpenMissions');
  if (mBtn) {
    mBtn.classList.toggle('hc-mission-ready', hasClaimable);
  }
}

function trackDailyMission(id, amount = 1) {
  if (state.mode === 'practice') return;
  let changed = false;
  [ensureDailyMissions(), ensureWeeklyMissions()].forEach((pack) => {
    const q = pack.list.find((m) => m.id === id);
    if (!q || q.claimed) return;
    const prev = q.prog;
    q.prog = Math.min(q.target, q.prog + amount);
    if (q.prog !== prev) changed = true;
  });
  if (changed) {
    saveProfile();
    updateMissionBadgeDot();
  }
}


function ensureAchievementStats() {
  if (!userProfile.achStats || typeof userProfile.achStats !== 'object') {
    userProfile.achStats = { smashes: 0, perfects: 0, netPushes: 0, counters: 0, deuceWins: 0, maxRally: 0 };
  }
  if (!userProfile.equippedTitle) userProfile.equippedTitle = 'rookie';
  return userProfile.achStats;
}

function getAchievementValue(statKey) {
  if (statKey === 'always') return 1;
  if (statKey === 'storyStars') {
    const st = userProfile.storyStars || {};
    return Object.values(st).reduce((a, b) => a + (Number(b) || 0), 0);
  }
  const st = ensureAchievementStats();
  return Number(st[statKey] || 0);
}

function isAchievementUnlocked(titleObj) {
  return getAchievementValue(titleObj.stat) >= titleObj.target;
}

function recordAchievementStat(statKey, val, isMax = false) {
  const st = ensureAchievementStats();
  const prevUnlocked = new Set(ACHIEVEMENT_TITLES.filter(isAchievementUnlocked).map((t) => t.id));
  if (isMax) st[statKey] = Math.max(Number(st[statKey] || 0), val);
  else st[statKey] = Number(st[statKey] || 0) + val;
  ACHIEVEMENT_TITLES.forEach((t) => {
    if (!prevUnlocked.has(t.id) && isAchievementUnlocked(t)) {
      showCallout(`🏅 새 업적 칭호 해금! [${t.name}]`, 'bg-amber-400 border-slate-950 text-slate-950');
      audio.playScore(true);
    }
  });
  saveProfile();
}

function syncTitleNamecards() {
  ensureAchievementStats();
  const myTitle = ACHIEVEMENT_TITLES.find((t) => t.id === userProfile.equippedTitle) || ACHIEVEMENT_TITLES[0];
  const homePill = document.getElementById('homeTitlePill');
  const homePillTxt = document.getElementById('homeTitlePillText');
  if (homePillTxt) homePillTxt.textContent = myTitle.name;
  if (homePill) {
    const borderCol = myTitle.id === 'story_champ' ? 'border-yellow-300 shadow-[0_0_14px_rgba(253,224,71,0.45)]'
      : myTitle.id === 'smash_king' ? 'border-amber-400'
      : myTitle.id === 'perfect_machine' ? 'border-sky-400'
      : myTitle.id === 'net_killer' ? 'border-rose-400'
      : myTitle.id === 'counter_master' ? 'border-cyan-400'
      : myTitle.id === 'deuce_clutch' ? 'border-violet-400'
      : myTitle.id === 'rally_wall' ? 'border-emerald-400'
      : 'border-sky-400/80';
    homePill.className = `lobby-mini-pill bg-slate-900/90 hover:bg-slate-800 border ${borderCol} backdrop-blur-md text-white gap-1 min-w-0 transition`;
  }
  const p1Tag = document.getElementById('p1TitleTag');
  const p2Tag = document.getElementById('p2TitleTag');
  const isGuestP2P = (state.mode === 'p2p' && state.p2pRole === 'guest');
  const remTitle = (state.mode === 'p2p')
    ? (ACHIEVEMENT_TITLES.find((t) => t.id === (state.p2pRemoteTitle || 'rookie')) || ACHIEVEMENT_TITLES[0])
    : null;
  const applyTag = (el, tObj) => {
    if (!el) return;
    if (!tObj) { el.classList.add('hidden'); return; }
    el.textContent = tObj.name;
    el.className = `mt-0.5 inline-block max-w-full px-1.5 py-0.2 rounded-full border text-[7.5px] sm:text-[8.5px] font-black leading-tight truncate ${tObj.cls}`;
  };
  applyTag(p1Tag, isGuestP2P ? remTitle : myTitle);
  applyTag(p2Tag, isGuestP2P ? myTitle : remTitle);
}

function renderTrophyCabinet() {
  const starsMap = (userProfile && userProfile.storyStars && typeof userProfile.storyStars === 'object') ? userProfile.storyStars : {};
  let wonCount = 0;
  let goldCount = 0;
  STORY_STAGES.forEach((st, idx) => {
    const s = Number(starsMap[idx] || 0);
    if (s >= 1) wonCount++;
    if (s >= 3) goldCount++;
  });
  const homeTxt = document.getElementById('homeTrophyPillText');
  if (homeTxt) homeTxt.textContent = `${wonCount}/${STORY_STAGES.length}`;
  const cntEl = document.getElementById('settingsTrophyCount');
  if (cntEl) {
    cntEl.textContent = wonCount >= STORY_STAGES.length
      ? `👑 그랜드 슬램 (${wonCount}/${STORY_STAGES.length})`
      : `${wonCount} / ${STORY_STAGES.length} 우승` + (goldCount > 0 ? ` · 골드 ${goldCount}` : '');
    cntEl.className = wonCount >= STORY_STAGES.length
      ? 'text-[9.5px] font-black text-yellow-300 tabular-nums'
      : 'text-[9.5px] font-black text-amber-200 tabular-nums';
  }
  const grid = document.getElementById('settingsTrophyCabinet');
  if (!grid) return;
  grid.innerHTML = '';
  STORY_STAGES.forEach((st, idx) => {
    const s = Number(starsMap[idx] || 0);
    const cell = document.createElement('div');
    let icon = '🏆', tierCls = 'bg-slate-900/70 border-slate-800 text-slate-600 opacity-50', starStr = '미우승';
    if (s >= 3) {
      icon = '🏆';
      tierCls = 'bg-gradient-to-b from-amber-500/25 to-yellow-600/15 border-yellow-300/90 text-yellow-200 shadow-[0_0_10px_rgba(250,204,21,0.28)]';
      starStr = '★★★';
    } else if (s === 2) {
      icon = '🥈';
      tierCls = 'bg-gradient-to-b from-slate-300/20 to-slate-500/15 border-slate-300/80 text-slate-100';
      starStr = '★★';
    } else if (s === 1) {
      icon = '🥉';
      tierCls = 'bg-gradient-to-b from-orange-500/20 to-amber-800/20 border-orange-400/75 text-orange-200';
      starStr = '★';
    }
    cell.className = `rounded-xl border p-1.5 flex flex-col items-center justify-center text-center gap-0.5 ${tierCls}`;
    cell.innerHTML = `
      <span class="text-base leading-none ${s === 0 ? 'grayscale opacity-35' : ''}">${icon}</span>
      <span class="text-[8px] font-black leading-tight truncate w-full">${st.short}</span>
      <span class="text-[7.5px] font-extrabold leading-none ${s >= 3 ? 'text-yellow-300' : (s > 0 ? 'text-amber-200/90' : 'text-slate-500')}">${starStr}</span>`;
    grid.appendChild(cell);
  });
}


function renderMissionSheet() {
  const dm = ensureDailyMissions();
  const wm = ensureWeeklyMissions();
  const wrap = document.getElementById('missionList');
  if (!wrap) return;
  wrap.innerHTML = '';

  const renderSection = (titleText, subText, accentCls, list) => {
    const hdr = document.createElement('div');
    hdr.className = `px-3 py-1.5 rounded-xl border ${accentCls} flex items-center justify-between`;
    hdr.innerHTML = `<span class="text-[11px] font-black">${titleText}</span><span class="text-[9px] font-bold opacity-85">${subText}</span>`;
    wrap.appendChild(hdr);

    list.forEach((m) => {
      const done = m.prog >= m.target;
      const pct = Math.min(100, Math.round((m.prog / m.target) * 100));
      const row = document.createElement('div');
      row.className = 'rounded-2xl p-3 bg-slate-900/90 border ' + (done && !m.claimed ? 'border-emerald-400 bg-emerald-500/10' : 'border-slate-700');
      row.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0 flex-1">
            <div class="text-xs font-black text-white">${m.title}</div>
            <div class="mt-1.5 flex items-center gap-2">
              <div class="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div class="h-full ${done ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width:${pct}%"></div>
              </div>
              <span class="text-[10px] font-black text-slate-300 tabular-nums">${m.prog}/${m.target}</span>
            </div>
          </div>
          <button type="button" class="shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-black ${m.claimed ? 'bg-slate-800 text-slate-500' : (done ? 'arcade-btn bg-emerald-400 text-slate-950' : 'bg-slate-800 text-amber-300')}">
            ${m.claimed ? '✓ 완료' : (done ? `🪙 +${m.reward} P` : `+${m.reward} P`)}
          </button>
        </div>`;
      const btn = row.querySelector('button');
      btn.onclick = () => {
        if (m.claimed || !done) return;
        m.claimed = true;
        userProfile.coins = (userProfile.coins || 0) + m.reward;
        triggerHaptic([16, 24, 20]);
        audio.playScore(true);
        saveProfile();
        updateMissionBadgeDot();
        renderMissionSheet();
      };
      wrap.appendChild(row);
    });
  };

  renderSection('📅 일일 미션', '매일 00시 초기화 · 총 150 P', 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40', dm.list);
  renderSection('🗓️ 주간 미션', '매주 월요일 초기화 · 총 1,250 P', 'text-amber-300 border-amber-500/40 bg-amber-950/40 mt-2', wm.list);

  // Achievement Titles & Namecard Showcase (Zero-P2W Pure Prestige!)
  ensureAchievementStats();
  const tHdr = document.createElement('div');
  tHdr.className = 'px-3 py-1.5 rounded-xl border text-violet-300 border-violet-500/40 bg-violet-950/40 mt-2 flex items-center justify-between';
  const unlockedCnt = ACHIEVEMENT_TITLES.filter(isAchievementUnlocked).length;
  tHdr.innerHTML = `<span class="text-[11px] font-black">🏅 업적 칭호 · 네임카드 자랑</span><span class="text-[9px] font-bold opacity-85">${unlockedCnt}/${ACHIEVEMENT_TITLES.length} 해금</span>`;
  wrap.appendChild(tHdr);

  const tGrid = document.createElement('div');
  tGrid.className = 'grid grid-cols-2 gap-1.5';
  ACHIEVEMENT_TITLES.forEach((t) => {
    const val = getAchievementValue(t.stat);
    const unlocked = val >= t.target;
    const equipped = userProfile.equippedTitle === t.id;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'text-left rounded-2xl p-2.5 border transition ' + (
      equipped ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/60' :
      (unlocked ? 'border-slate-700 bg-slate-900/90 hover:border-violet-400/70' : 'border-slate-800 bg-slate-950/60 opacity-65')
    );
    card.innerHTML = `
      <div class="flex items-center justify-between gap-1">
        <span class="px-1.5 py-0.5 rounded-full border text-[9px] font-black leading-none ${t.cls}">${t.name}</span>
        <span class="text-[9px] font-black ${equipped ? 'text-amber-300' : (unlocked ? 'text-emerald-300' : 'text-slate-500')}">${equipped ? '장착중' : (unlocked ? '장착' : `${Math.min(val, t.target)}/${t.target}`)}</span>
      </div>
      <div class="mt-1.5 text-[9.5px] font-bold text-slate-300 leading-snug">${t.desc}</div>`;
    card.onclick = () => {
      if (!unlocked) {
        showCallout(`🔒 조건 미달성 (${Math.min(val, t.target)}/${t.target}) · ${t.desc}`, 'bg-slate-900/95 border-slate-500 text-slate-200');
        return;
      }
      userProfile.equippedTitle = t.id;
      saveProfile();
      syncTitleNamecards();
      triggerHaptic(14);
      audio.playScore(true);
      showCallout(`🏅 [${t.name}] 네임카드 칭호 장착 완료!`, 'bg-violet-950/95 border-violet-400 text-violet-200');
      renderMissionSheet();
    };
    tGrid.appendChild(card);
  });
  wrap.appendChild(tGrid);
}

function applyShopPreview(tab, item) {
  if (tab === 'fx') {
    spawnHitFX(p1.x, 1.38, p1.z, item.c1 || '#facc15', 'perfect', true);
    if (item.id === 'neon' || item.id === 'gold') spawnHitFX(p1.x, 1.38, p1.z, item.c2 || '#fde047', 'perfect', true);
    showCallout(`✨ ${item.name} 미리보기!`, 'bg-slate-900/95 border-amber-400 text-amber-200');
    return;
  }
  shopPreviewState = { tab, item };
  const gear = getLocalGearSet();
  if (tab === 'character') {
    const cpPrev = CHAR_PRESETS[item.id] || CHAR_PRESETS.taeo;
    gear.charId = cpPrev.id;
    if (p1.modelKey !== cpPrev.modelKey || p1.charId !== cpPrev.id) {
      swapPlayerCharacter(p1, cpPrev.isFemale, cpPrev.id);
    }
    applyGearSetToPlayer(p1, gear);
  } else if (tab === 'racket') {
    applyRacketToPlayer(p1, item.id);
  } else {
    gear[tab] = item.id;
    applyGearSetToPlayer(p1, gear);
  }
  const pill = document.getElementById('shopPreviewPill');
  if (pill) pill.textContent = `✨ 3D 미리보기 · ${item.name} (${item.price > 0 ? item.price + ' P' : '무료'})`;
  document.getElementById('btnShopResetPreview')?.classList.remove('hidden');
}

function clearShopPreview() {
  shopPreviewState = null;
  const _restCid = normalizeCharId(userProfile.charId, userProfile.isFemale);
  const _restMk = getModelKeyFromCharId(_restCid, userProfile.isFemale);
  if (p1 && (p1.modelKey !== _restMk || p1.charId !== _restCid)) {
    swapPlayerCharacter(p1, Boolean(userProfile.isFemale), _restCid);
  }
  applyRacketToPlayer(p1, selectedRacketId);
  applyCosmeticsToPlayer(p1);
  const pill = document.getElementById('shopPreviewPill');
  if (pill) pill.textContent = '✨ 카드를 누르면 3D 캐릭터에 미리 입어볼 수 있어요!';
  document.getElementById('btnShopResetPreview')?.classList.add('hidden');
}

function showLobbyScreen(view = 'home') {
  firstMinute.stop(); closeLessonMenu();
  resetArmedShotButtons();
  if (state.fxPreviewActive) closeFxPreviewModal(false);
  state.lobbyView = view;
  document.getElementById('homeView').classList.toggle('hidden', view !== 'home');
  document.getElementById('p2pSheet').classList.toggle('hidden', view !== 'p2p');
  document.getElementById('settingsSheet').classList.toggle('hidden', view !== 'settings');
  document.getElementById('storySheet').classList.toggle('hidden', view !== 'story');
  document.getElementById('shopSheet').classList.toggle('hidden', view !== 'shop');
  document.getElementById('equipSheet').classList.toggle('hidden', view !== 'equip');
  document.getElementById('missionSheet')?.classList.toggle('hidden', view !== 'missions');
  // Option 2 Live 3D Showcase Lobby: Real-time 3D stadium + your customized 3D character on podium in Home, Shop & Equip!
  const isShowroom = (view === 'shop' || view === 'equip');
  const isLiveStage = (view === 'home' || isShowroom);
  const posterEl = document.getElementById('lobbyPosterBg');
  if (posterEl) {
    posterEl.classList.add('opacity-0');
    posterEl.classList.remove('opacity-100');
  }
  const mm = document.getElementById('menuModal');
  if (mm) {
    mm.classList.remove(
      'from-slate-950/75', 'via-slate-950/10', 'via-slate-950/30', 'to-slate-950/88',
      'from-slate-950/60', 'via-slate-950/15', 'to-slate-950/80',
      'from-slate-950/50', 'to-slate-950/78', 'from-slate-950/15', 'via-transparent', 'to-slate-950/75'
    );
    if (isShowroom) {
      mm.classList.add('from-slate-950/15', 'via-transparent', 'to-slate-950/75');
    } else if (view === 'home') {
      mm.classList.add('from-slate-950/50', 'via-transparent', 'to-slate-950/78');
    } else {
      mm.classList.add('from-slate-950/75', 'via-slate-950/30', 'to-slate-950/88');
    }
  }
  if (view !== 'shop') {
    clearShopPreview();
  } else {
    renderShopSheet();
  }
  document.getElementById('mainScoreboard')?.classList.toggle('hidden', true);
  document.getElementById('topRightHudBar')?.classList.toggle('hidden', true);
  if (typeof p2 !== 'undefined' && p2.root) {
    p2.root.visible = !isLiveStage;
    if (p2.groundRing) p2.groundRing.visible = !isLiveStage;
    if (p2.groundRingOuter && isLiveStage) p2.groundRingOuter.visible = false;
  }
  if (typeof shuttleMesh !== 'undefined' && shuttleMesh) shuttleMesh.visible = !isLiveStage;
  shuttleFloorShadow.visible = false;
  shuttleShadow.visible = !isLiveStage;
  setLobbyShowcaseAtmosphere(isLiveStage);
  if (typeof showroomPodium !== 'undefined') {
    showroomPodium.visible = isLiveStage;
    showroomPodium.position.set(0, 0, 2.85);
  }
  if (isLiveStage) {
    state.shopSpinAngle = 0;
    state.shopSpinVel = 0;
    state.shopSpinTarget = null;
    document.querySelectorAll('.showroom-flip-btn').forEach((b) => { b.textContent = '🔄 뒤태'; });
    p1.x = 0; p1.y = 0; p1.z = 2.85; p1.vx = 0; p1.vy = 0; p1.vz = 0; p1.onGround = true; p1.swingTimer = 0; p1.emote = null; p1.root.position.set(0, 0, 2.85);
    if (p1.groundRing) p1.groundRing.visible = false;
    if (p1.groundRingOuter) p1.groundRingOuter.visible = false;
    if (typeof showroomPodium !== 'undefined') showroomPodium.position.set(0, 0, 2.85);
    if (view === 'home' && !state.isCreatingChar && typeof camera !== 'undefined') {
      const _isp = window.innerWidth < window.innerHeight;
      p1.root.rotation.y = 0;
      camera.position.set(0, _isp ? 1.06 : 1.18, 2.85 + (_isp ? 5.35 : 5.10));
      camera.lookAt(0, _isp ? 0.50 : 0.68, 2.85);
    }
  } else {
    p1.root.rotation.y = 0;
  }
  if (view === 'p2p') populateP2PLoadoutSelectors();
  if (view === 'story') { activeStoryRegion = null; renderStorySheet(); }
  if (view === 'equip') renderEquipSheet();
  if (view === 'missions') renderMissionSheet();
  if (view === 'settings' || view === 'home') renderTrophyCabinet();
  if (view === 'home') { const _hCid = normalizeCharId(userProfile.charId, userProfile.isFemale); const _hMk = getModelKeyFromCharId(_hCid, userProfile.isFemale); if (p1 && (p1.modelKey !== _hMk || p1.charId !== _hCid)) swapPlayerCharacter(p1, Boolean(userProfile.isFemale), _hCid); applyRacketToPlayer(p1, selectedRacketId); applyCosmeticsToPlayer(p1); }
  updateMissionBadgeDot();
  updateHomeSummary();
  if (typeof applyOutfitNamecardFrame === 'function') applyOutfitNamecardFrame();
}

function updateHomeSummary() {
  const el = document.getElementById('homeSummaryText');
  if (!el) return;
  const rk = (RACKETS[selectedRacketId] || RACKETS.bs12).short;
  el.textContent = `${rk} · ${state.winPoints}점제`;
}

document.getElementById('btnPlayAi').onclick = () => { audio.ensure(); state.storyStageIdx = null; state.storyRivalName = ''; state.storySpeedMul = null; state.aiDiff = userProfile.aiDiff || 'normal'; state.winPoints = userProfile.winPoints || 11; updateArenaBoardBanner('', '#f59e0b'); startMatch('ai'); };
document.getElementById('btnPlayLocal').onclick = () => { audio.ensure(); state.storyStageIdx = null; state.storyRivalName = ''; state.storySpeedMul = null; startMatch('local'); };
document.getElementById('btnOpenStory').onclick = () => { audio.ensure(); showLobbyScreen('story'); };
document.getElementById('btnCloseStory').onclick = () => showLobbyScreen('home');
document.getElementById('btnOpenMissions')?.addEventListener('click', () => { audio.ensure(); showLobbyScreen('missions'); });
document.getElementById('btnCloseMissions')?.addEventListener('click', () => showLobbyScreen('home'));
document.getElementById('btnShopResetPreview')?.addEventListener('click', () => { clearShopPreview(); renderShopSheet(); });
document.getElementById('btnOpenShop').onclick = () => { audio.ensure(); showLobbyScreen('shop'); };
document.getElementById('btnCloseShop').onclick = () => showLobbyScreen('home');
document.querySelectorAll('.shop-tab-btn').forEach((b) => {
  b.onclick = () => { activeShopTab = b.dataset.shopTab; renderShopSheet(); };
});
document.getElementById('btnOpenP2p').onclick = () => { audio.ensure(); state.mode = 'p2p'; showLobbyScreen('p2p'); };
document.getElementById('btnCloseP2p').onclick = () => { cleanupP2P(); document.getElementById('roomCodeBox')?.classList.add('hidden'); showLobbyScreen('home'); };
document.getElementById('btnOpenSettings').onclick = () => showLobbyScreen('settings');
document.getElementById('btnQuickSummary').onclick = () => showLobbyScreen('equip');
const _syncMenuHudVisibility = () => {
  const mm = document.getElementById('menuModal');
  const nm = document.getElementById('nicknameModal');
  const anyOverlayOpen = (mm && !mm.classList.contains('hidden'))
    || (nm && !nm.classList.contains('hidden'));
  document.body.classList.toggle('in-menu', Boolean(anyOverlayOpen));
};
_syncMenuHudVisibility();
if (typeof MutationObserver !== 'undefined') {
  const _hudObs = new MutationObserver(_syncMenuHudVisibility);
  ['menuModal', 'nicknameModal'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) _hudObs.observe(el, { attributes: true, attributeFilter: ['class'] });
  });
}
const _lockedCharEl = document.getElementById('homeLockedCharBadge');
if (_lockedCharEl) _lockedCharEl.onclick = () => showLobbyScreen('equip');
document.getElementById('btnCloseEquip').onclick = () => showLobbyScreen('home');
document.getElementById('btnEquipToShop').onclick = () => showLobbyScreen('shop');
// UTF-8 safe Save Code Export / Import (preserves Korean nicknames, 36★ Story, RP, Coins, Gear!)
const _encodeSaveCode = (obj) => {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'HC1:' + btoa(bin);
};
const _decodeSaveCode = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed.startsWith('HC1:')) throw new Error('BAD_PREFIX');
  const bin = atob(trimmed.slice(4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('BAD_OBJ');
  return parsed;
};
document.getElementById('btnExportSaveCode')?.addEventListener('click', async () => {
  audio.ensure();
  triggerHaptic(12);
  const inp = document.getElementById('saveCodeInput');
  const stEl = document.getElementById('saveCodeStatus');
  try {
    const code = _encodeSaveCode(userProfile);
    if (inp) { inp.value = code; inp.focus(); inp.select(); }
    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(code); copied = true; } catch (_) {}
    }
    if (stEl) {
      stEl.textContent = copied
        ? '✅ 백업 코드 복사 완료! 개인 채팅방이나 메모장에 보관해 두세요.'
        : '✅ 코드가 생성되었어요! 위 입력칸을 길게 눌러 복사해 보관하세요.';
      stEl.className = 'text-[10.5px] font-bold text-emerald-300 text-center';
      stEl.classList.remove('hidden');
    }
  } catch (_) {
    if (stEl) {
      stEl.textContent = '⚠️ 백업 코드 생성 중 오류가 발생했습니다.';
      stEl.className = 'text-[10.5px] font-bold text-rose-300 text-center';
      stEl.classList.remove('hidden');
    }
  }
});
document.getElementById('btnImportSaveCode')?.addEventListener('click', () => {
  audio.ensure();
  triggerHaptic(14);
  const inp = document.getElementById('saveCodeInput');
  const stEl = document.getElementById('saveCodeStatus');
  const raw = inp ? inp.value : '';
  try {
    const restored = _decodeSaveCode(raw);
    Object.assign(userProfile, restored);
    if (!Array.isArray(userProfile.ownedOutfits)) userProfile.ownedOutfits = ['default'];
    if (!Array.isArray(userProfile.ownedShoes)) userProfile.ownedShoes = ['default'];
    if (!Array.isArray(userProfile.ownedRackets)) userProfile.ownedRackets = ['starter'];
    if (!Array.isArray(userProfile.ownedFx)) userProfile.ownedFx = ['default'];
    if (userProfile.racketId && RACKETS[userProfile.racketId]) selectedRacketId = userProfile.racketId;
    userProfile.charId = normalizeCharId(userProfile.charId, userProfile.isFemale);
    if (!Array.isArray(userProfile.ownedChars) || !userProfile.ownedChars.length) userProfile.ownedChars = [userProfile.charId];
    if (!userProfile.ownedChars.includes(userProfile.charId)) userProfile.ownedChars.unshift(userProfile.charId);
    const _impMk = getModelKeyFromCharId(userProfile.charId, userProfile.isFemale);
    if (p1 && (p1.modelKey !== _impMk || p1.charId !== userProfile.charId)) swapPlayerCharacter(p1, Boolean(userProfile.isFemale), userProfile.charId);
    if (typeof applyRacketToPlayer === 'function') applyRacketToPlayer(p1, selectedRacketId);
    if (typeof syncStoryStarRewards === 'function') syncStoryStarRewards();
    if (typeof applyCosmeticsToPlayer === 'function') applyCosmeticsToPlayer(p1);
    saveProfile();
    if (typeof updateLockedCharBadge === 'function') updateLockedCharBadge();
    if (typeof renderRacketSelector === 'function') renderRacketSelector();
    const _sNick = document.getElementById('settingsNickInput');
    if (_sNick) _sNick.value = userProfile.nickname || '';
    if (typeof renderSettingsRankCard === 'function') renderSettingsRankCard();
    if (typeof syncHapticUI === 'function') syncHapticUI();
    if (typeof syncAssistUI === 'function') syncAssistUI();
    if (typeof syncJoyUI === 'function') syncJoyUI();
    if (typeof syncTitleNamecards === 'function') syncTitleNamecards();
    if (typeof renderTrophyCabinet === 'function') renderTrophyCabinet();
    if (typeof applyOutfitNamecardFrame === 'function') applyOutfitNamecardFrame();
    updateHud();
    if (inp) inp.value = '';
    if (stEl) {
      stEl.textContent = `🎉 [${userProfile.nickname || '플레이어'}] 데이터 복원 완료!`;
      stEl.className = 'text-[10.5px] font-bold text-emerald-300 text-center';
      stEl.classList.remove('hidden');
    }
    audio.playWin();
    showCallout(`💾 [${userProfile.nickname || '플레이어'}] 세이브 복원 완료!`, 'bg-emerald-400 border-slate-950 text-slate-950');
  } catch (_) {
    if (stEl) {
      stEl.textContent = '⚠️ 올바른 하이클리어 백업 코드(HC1:...)를 입력해 주세요.';
      stEl.className = 'text-[10.5px] font-bold text-rose-300 text-center';
      stEl.classList.remove('hidden');
    }
  }
});
document.querySelectorAll('.showroom-flip-btn').forEach((btn) => {
  btn.onclick = () => {
    audio.ensure();
    triggerHaptic(10);
    const cur = ((state.shopSpinAngle || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const isShowingBack = (cur > Math.PI * 0.5 && cur < Math.PI * 1.5);
    state.shopSpinAngle = cur;
    state.shopSpinVel = 0;
    state.shopSpinTarget = isShowingBack ? 0 : Math.PI;
    const nextLabel = isShowingBack ? '🔄 뒤태' : '🔄 앞모습';
    document.querySelectorAll('.showroom-flip-btn').forEach((b) => { b.textContent = nextLabel; });
  };
});
document.getElementById('btnShopToEquip').onclick = () => showLobbyScreen('equip');
document.querySelectorAll('.eq-slot-btn').forEach((b) => {
  b.onclick = () => { activeEquipSlot = b.dataset.eqSlot; renderEquipSheet(); };
});
document.getElementById('btnCloseSettings').onclick = () => showLobbyScreen('home');

function applyDiffSelection(diff) {
  state.aiDiff = diff;
  userProfile.aiDiff = diff;
  document.querySelectorAll('.diff-btn').forEach((x) => {
    x.className = x.dataset.diff === diff ? 'diff-btn py-1.5 rounded-lg text-[11px] font-black border bg-amber-500/20 border-amber-400 text-amber-200' : 'diff-btn py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
  });
  updateHomeSummary();
}
function applyPtsSelection(pts) {
  state.winPoints = Number(pts);
  userProfile.winPoints = state.winPoints;
  document.querySelectorAll('.pts-btn').forEach((x) => {
    x.className = Number(x.dataset.pts) === state.winPoints ? 'pts-btn py-1.5 rounded-lg text-[11px] font-black border bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'pts-btn py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
  });
  updateHomeSummary();
}
document.querySelectorAll('.diff-btn').forEach((b) => { b.onclick = () => { applyDiffSelection(b.dataset.diff); saveProfile(); }; });
document.querySelectorAll('.pts-btn').forEach((b) => { b.onclick = () => { applyPtsSelection(b.dataset.pts); saveProfile(); }; });
document.getElementById('btnOpenRecord').onclick = () => showLobbyScreen('settings');
document.getElementById('btnStartTutorial').onclick = () => { audio.ensure(); if (userProfile.firstMinuteDone) startTutorial(); else startFirstMinute(); };
document.getElementById('btnLessonList').onclick = openLessonMenu;
document.getElementById('btnLessonHome').onclick = () => executeReturnToLobbyHome();
document.querySelectorAll('.mdir-btn').forEach((b) => {
  b.onclick = () => {
    setMachineDir(b.dataset.mdir);
    showCallout(`🤖 머신 코스: ${b.textContent}`, 'bg-amber-950/95 border-amber-400 text-amber-200');
  };
});
document.querySelectorAll('[data-hcgfx]').forEach(b=>b.onclick=()=>applyGraphicsQuality(b.dataset.hcgfx));
document.getElementById('btnCopyRoomLink').onclick = () => {
  if (!state.p2pRoomCode) return;
  const inviteUrl = roomLink();
  const lbl = document.getElementById('copyRoomLinkLabel');
  const done = () => {
    if (lbl) lbl.textContent = '✅ 링크 복사 완료! 메신저에 붙여넣으세요';
    setTimeout(() => { if (lbl) lbl.textContent = '메신저 초대 링크 복사'; }, 2400);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(inviteUrl).then(done).catch(() => {
      const ta = document.createElement('textarea'); ta.value = inviteUrl; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
    });
  } else {
    const ta = document.createElement('textarea'); ta.value = inviteUrl; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
  }
};

let _p2pBtnLockAt = 0;
document.getElementById('btnCreateRoom').onclick = () => {
  if (performance.now() - _p2pBtnLockAt < 800) return;
  _p2pBtnLockAt = performance.now();
  initP2P('host');
};
document.getElementById('btnCreateSpecRoom')?.addEventListener('click', () => {
  if (performance.now() - _p2pBtnLockAt < 800) return;
  _p2pBtnLockAt = performance.now();
  initP2P('spec_host');
});
document.getElementById('btnJoinRoom').onclick = () => {
  if (performance.now() - _p2pBtnLockAt < 800) return;
  _p2pBtnLockAt = performance.now();
  initP2P('guest', document.getElementById('joinCodeInput').value.trim());
};
document.getElementById('btnSpectateRoom')?.addEventListener('click', () => {
  if (performance.now() - _p2pBtnLockAt < 800) return;
  _p2pBtnLockAt = performance.now();
  initP2P('spectator', document.getElementById('joinCodeInput').value.trim());
});
document.getElementById('btnCopySpecLink')?.addEventListener('click', () => {
  if (!state.p2pRoomCode) return;
  const specUrl = `${roomLink()}&spectate=1`;
  const lbl = document.getElementById('copySpecLinkLabel');
  const done = () => {
    if (lbl) lbl.textContent = '✅ 중계 링크 복사 완료! 모니터에서 열어주세요';
    setTimeout(() => { if (lbl) lbl.textContent = '대회 중계(관전) 링크 복사'; }, 2200);
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(specUrl).then(done).catch(() => {});
});
document.getElementById('btnSpecCamTv')?.addEventListener('click', () => setSpectatorCamMode('tv'));
document.getElementById('btnSpecCamWide')?.addEventListener('click', () => setSpectatorCamMode('wide'));
document.getElementById('btnSpecCamStand')?.addEventListener('click', () => setSpectatorCamMode('stand'));
document.getElementById('btnSpecFull')?.addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
});
document.getElementById('btnLobbyCopyLink')?.addEventListener('click', () => {
  if (!state.p2pRoomCode) return;
  const url = roomLink();
  const btn = document.getElementById('btnLobbyCopyLink');
  const done = () => {
    if (btn) btn.textContent = '✅ 복사됨!';
    setTimeout(() => { if (btn) btn.textContent = '🔗 링크 복사'; }, 1800);
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done).catch(() => {});
});
document.getElementById('btnMoveP1ToSpec')?.addEventListener('click', () => requestMoveSlot('p1_to_spec', 0));
document.getElementById('btnMoveP2ToSpec')?.addEventListener('click', () => requestMoveSlot('p2_to_spec', 0));
document.getElementById('btnSpecLeave')?.addEventListener('click', () => {
  cleanupP2P();
  state.phase = 'menu';
  document.body.classList.add('in-menu');
  document.getElementById('menuModal')?.classList.remove('hidden');
  showLobbyScreen('home');
});
    function applyHandednessToPlayer(p, hand) {
  p.handedness = hand;
  const isLeft = hand === 'left';
  if (p.customModel && p.customBones && p.activeRacket) {
    const mountHand = isLeft ? (p.customBones.lHand || p.customBones.rHand) : (p.customBones.rHand || p.customBones.lHand);
    if (mountHand) {
      const isLeftMount = (mountHand === p.customBones.lHand);
      if (p.customIsTripo) {
        const wsH = new THREE.Vector3();
        mountHand.getWorldScale(wsH);
        const invSH = Math.max(0.1, Math.min(200, 1 / Math.max(0.005, Math.abs(wsH.x) || 1)));
        p.activeRacket.scale.setScalar(invSH);
        p.activeRacket.position.set(-0.045 * invSH, 0.068 * invSH, (isLeftMount ? -0.020 : 0.020) * invSH);
        p.activeRacket.rotation.set(0.22, 0, -1.18);
        applyTripoHandGrip(p);
        syncTripoGearAttachments(p, p._lastGearSet || null);
      } else {
        p.activeRacket.rotation.set(0.18, 0, isLeftMount ? Math.PI * 0.42 : -Math.PI * 0.42);
      }
      mountHand.add(p.activeRacket);
    }
  } else if (p.rig && p.activeRacket) {
    const targetWrist = isLeft ? p.rig.lArm.wrist : p.rig.rArm.wrist;
    p.activeRacket.scale.setScalar(1);
    p.activeRacket.position.set(0, 0, 0);
    targetWrist.add(p.activeRacket);
    p.rig.rArm.wb.visible = !isLeft;
    p.rig.lArm.wb.visible = isLeft;
  }
}

function applyRacketToPlayer(p, racketId) {
  const spec = RACKETS[racketId] || RACKETS.bs12;
  p.racketSpec = spec;
  const mats = p.activeRacket?.userData?.mats;
  if (mats) {
    mats.frameMat.color.setHex(spec.frameColor);
    mats.accentMat.color.setHex(spec.accentColor);
    mats.shaftMat.color.setHex(spec.shaftColor);
    mats.gripMat.color.setHex(spec.gripColor);
  }
  const _g = p._lastGearSet || (p.id === 1 ? getLocalGearSet() : null);
  if (_g) applyRacketCustomization(p, _g.stencil || 'none', _g.grip || 'default');
}

function renderRacketSelector() {
  const grid = document.getElementById('racketGrid');
  grid.innerHTML = '';
  Object.values(RACKETS).forEach((rk) => {
    const active = rk.id === selectedRacketId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = active
      ? 'p-1.5 rounded-xl border-2 border-amber-400 bg-amber-500/15 flex flex-col items-center gap-1 transition-all scale-[1.03]'
      : 'p-1.5 rounded-xl border border-slate-700 bg-slate-950/70 hover:bg-slate-800 flex flex-col items-center gap-1 opacity-80 hover:opacity-100 transition-all';
    const ownedRks = userProfile.ownedRackets || ['bs12', 'arc11pro'];
    const isOwnedRk = rk.id === 'starter' || ownedRks.includes(rk.id);
    btn.innerHTML = `<div class="w-6 h-6 rounded-full bg-gradient-to-br ${rk.swatch} border border-white/40 shadow flex items-center justify-center text-[10px]">${isOwnedRk ? '' : '🔒'}</div><span class="text-[9px] font-black ${isOwnedRk ? 'text-white' : 'text-slate-400'} leading-none">${rk.short}</span>`;
    btn.onclick = () => {
      if (!isOwnedRk) {
        showCallout('🔒 상점에서 구매 후 스토리·AI전에서 장착할 수 있습니다! (친구대전은 무료 개방)', 'bg-amber-950/95 border-amber-400 text-amber-200');
        return;
      }
      selectedRacketId = rk.id;
      userProfile.racketId = rk.id;
      applyRacketToPlayer(p1, rk.id);
      renderRacketSelector();
      saveProfile();
    };
    grid.appendChild(btn);
  });
  const cur = RACKETS[selectedRacketId];
  document.getElementById('racketFullName').textContent = cur.name;
  document.getElementById('racketTagline').textContent = cur.tagline;
  updateHomeSummary();
}

const btnHandR = document.getElementById('btnHandRight');
const btnHandL = document.getElementById('btnHandLeft');
function selectHand(hand) {
  applyHandednessToPlayer(p1, hand);
  const isR = hand === 'right';
  btnHandR.className = isR
    ? 'py-1.5 rounded-lg text-[11px] font-black border bg-sky-500/25 border-sky-400 text-sky-200'
    : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
  btnHandL.className = !isR
    ? 'py-1.5 rounded-lg text-[11px] font-black border bg-sky-500/25 border-sky-400 text-sky-200'
    : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
  updateHomeSummary();
}
btnHandR.onclick = () => { selectHand('right'); userProfile.handedness = 'right'; saveProfile(); };
btnHandL.onclick = () => { selectHand('left'); userProfile.handedness = 'left'; saveProfile(); };

function disposeRigResources(rootGroup) {
  if (!rootGroup) return;
  const disposedMats = new Set();
  rootGroup.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (mat && !disposedMats.has(mat) && typeof mat.dispose === 'function') {
          disposedMats.add(mat);
          mat.dispose();
        }
      });
    }
  });
}

function swapPlayerCharacter(p, isFemale, charId = null) {
  const wasUserFile = Boolean(p._isUserLocalFileGlb);
  const cid = normalizeCharId(charId || (p.id === 1 && !charId ? userProfile.charId : null), isFemale);
  const cp = CHAR_PRESETS[cid];
  p.charId = cid;
  p.modelKey = getModelKeyFromCharId(cid, isFemale);
  p.isFemale = cp ? Boolean(cp.isFemale) : Boolean(isFemale);
  if (wasUserFile) return;
  // Always detach any previous gender's GLB before rebuilding the underlying rig
  if (p.customModel) detachCustomGlbFromPlayer(p);
  if (p.rig && p.rig.group) {
    p.root.remove(p.rig.group);
    disposeRigResources(p.rig.group);
  }
  const newRig = createHumanAthleteRig(p.isFemale);
  p.rig = newRig;
  p.activeRacket = newRig.rArm.racket;
  p.root.add(newRig.group);
  applyHandednessToPlayer(p, p.handedness);
  applyRacketToPlayer(p, p.id === 1 ? selectedRacketId : (p.isFemale ? 'arc11pro' : 'bs12'));
  if (p.groundRing) p.groundRing.material.color.setHex(p.isFemale ? 0xf43f5e : 0x38bdf8);
  if (p.id === 1 && typeof applyCosmeticsToPlayer === 'function') applyCosmeticsToPlayer(p);
  loadGlbAvatarForPlayer(p);
}
function updateLockedCharBadge() {
  const el = document.getElementById('homeLockedCharBadge');
  if (!el) return;
  const cid = normalizeCharId(userProfile.charId, userProfile.isFemale);
  const cp = CHAR_PRESETS[cid] || CHAR_PRESETS.taeo;
  const em = { taeo: '👦', taehee: '👧', sijun: '🧑', siyeon: '👩', minjun: '👦', seoyeon: '👧', jia: '👧' }[cp.id] || '👦';
  el.innerHTML = `<span>${em}</span><span>${cp.name}</span>`;
}

let _draftSkinColor = null;
let _draftHairColor = null;

function previewDraftSkinHair(skinId, hairId) {
  _draftSkinColor = skinId || _draftSkinColor || userProfile.skinColor || 'orig';
  _draftHairColor = hairId || _draftHairColor || userProfile.hairColor || 'orig';
  if (typeof p1 !== 'undefined' && p1) {
    const g = getLocalGearSet();
    g.skinColor = _draftSkinColor;
    g.hairColor = _draftHairColor;
    applyGearSetToPlayer(p1, g);
  }
}

function commitDraftSkinHair(btnEl) {
  userProfile.skinColor = _draftSkinColor || userProfile.skinColor || 'orig';
  userProfile.hairColor = _draftHairColor || userProfile.hairColor || 'orig';
  if (userProfile.hairColor !== 'orig') {
    userProfile.equippedHair = userProfile.isFemale ? 'ponytail' : 'twoblock';
  }
  applyCosmeticsToPlayer(p1);
  saveProfile();
  renderColorPalettePanel('nick');
  renderColorPalettePanel('equip');
  const _eqSkinPal = SKIN_PALETTES.find((x) => x.id === userProfile.skinColor) || SKIN_PALETTES[0];
  const _eqHairPal = HAIR_PALETTES.find((x) => x.id === userProfile.hairColor) || HAIR_PALETTES[0];
  const _dotSk = document.getElementById('slotDotSkin');
  const _dotHr = document.getElementById('slotDotHair');
  if (_dotSk) _dotSk.style.background = _eqSkinPal.hex;
  const _origHairDotHex = (userProfile.charId === 'sijun' || userProfile.charId === 'siyeon') ? '#262930' : (userProfile.isFemale ? '#f43f5e' : '#f97316');
  if (_dotHr) _dotHr.style.background = _eqHairPal.isOriginal ? _origHairDotHex : _eqHairPal.hex;
  if (btnEl) {
    const prevTxt = btnEl.dataset.origLabel || btnEl.textContent;
    btnEl.dataset.origLabel = prevTxt;
    btnEl.textContent = '✨ 반영 완료!';
    setTimeout(() => { btnEl.textContent = prevTxt; }, 1100);
  }
}

function renderColorPalettePanel(prefix) {
  const skinBox = document.getElementById(`${prefix}SkinPalette`);
  const hairBox = document.getElementById(`${prefix}HairPalette`);
  const skinLbl = document.getElementById(`${prefix}SkinLabel`);
  const hairLbl = document.getElementById(`${prefix}HairLabel`);
  if (!skinBox || !hairBox) return;
  const curSkin = _draftSkinColor || userProfile.skinColor || 'orig';
  const curHair = _draftHairColor || userProfile.hairColor || 'orig';
  const skObj = SKIN_PALETTES.find((x) => x.id === curSkin) || SKIN_PALETTES[0];
  const hrObj = HAIR_PALETTES.find((x) => x.id === curHair) || HAIR_PALETTES[0];
  if (skinLbl) skinLbl.textContent = skObj.name;
  if (hairLbl) hairLbl.textContent = hrObj.name;

  skinBox.innerHTML = '';
  SKIN_PALETTES.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = p.name;
    const on = p.id === curSkin;
    b.className = `w-7 h-7 rounded-full transition-transform ${on ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-slate-950 scale-110' : 'border border-white/30 hover:scale-105'}`;
    b.style.background = p.hex;
    b.onclick = () => {
      audio.ensure();
      triggerHaptic(10);
      previewDraftSkinHair(p.id, curHair);
      renderColorPalettePanel(prefix);
    };
    skinBox.appendChild(b);
  });

  hairBox.innerHTML = '';
  HAIR_PALETTES.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = p.name;
    const on = p.id === curHair;
    b.className = `w-7 h-7 rounded-full transition-transform ${on ? 'ring-2 ring-sky-300 ring-offset-2 ring-offset-slate-950 scale-110' : 'border border-white/30 hover:scale-105'}`;
    const _pOrigHr = (userProfile.charId === 'sijun' || userProfile.charId === 'siyeon') ? '#262930' : (userProfile.isFemale ? '#f43f5e' : '#f97316');
    b.style.background = p.isOriginal ? _pOrigHr : p.hex;
    b.onclick = () => {
      audio.ensure();
      triggerHaptic(10);
      previewDraftSkinHair(curSkin, p.id);
      renderColorPalettePanel(prefix);
    };
    hairBox.appendChild(b);
  });
}

document.getElementById('btnNickApplyStyle')?.addEventListener('click', (e) => {
  audio.ensure();
  triggerHaptic(16);
  commitDraftSkinHair(e.currentTarget);
});
document.getElementById('btnEquipApplyStyle')?.addEventListener('click', (e) => {
  audio.ensure();
  triggerHaptic(16);
  commitDraftSkinHair(e.currentTarget);
});

function selectCharacterPreset(charId, forceInit = false) {
  if (userProfile.charLocked && !forceInit) return;
  const normId = normalizeCharId(charId, userProfile.isFemale);
  const cp = CHAR_PRESETS[normId] || CHAR_PRESETS.taeo;
  userProfile.charId = cp.id;
  userProfile.isFemale = cp.isFemale;
  if (!Array.isArray(userProfile.ownedChars) || !userProfile.ownedChars.length) userProfile.ownedChars = [cp.id];
  if (!forceInit) userProfile.ownedChars = [cp.id];
  else if (!userProfile.ownedChars.includes(cp.id)) userProfile.ownedChars.unshift(cp.id);
  if (!forceInit || !userProfile.equippedHair) userProfile.equippedHair = cp.isFemale ? 'ponytail' : 'twoblock';
  swapPlayerCharacter(p1, cp.isFemale, cp.id);
  swapPlayerCharacter(p2, !cp.isFemale, !cp.isFemale ? 'taehee' : 'taeo');
  applyCosmeticsToPlayer(p1);
  document.querySelectorAll('.char-pick-btn').forEach((btn) => {
    const active = btn.dataset.char === cp.id;
    btn.className = active
      ? `char-pick-btn p-2.5 rounded-2xl ${cp.borderCls} border-2 text-white flex flex-col items-center gap-0.5 transition`
      : 'char-pick-btn p-2.5 rounded-2xl bg-slate-900/80 border-2 border-slate-700 text-slate-200 flex flex-col items-center gap-0.5 transition';
  });
  updateLockedCharBadge();
  updateHomeSummary();
  renderColorPalettePanel('nick');
  renderColorPalettePanel('equip');
}
document.querySelectorAll('.char-pick-btn').forEach((btn) => {
  btn.onclick = () => { selectCharacterPreset(btn.dataset.char); saveProfile(); };
});

renderRacketSelector();
applyRacketToPlayer(p1, selectedRacketId);

    document.getElementById('btnChallenge').onclick = () => {
  if (state.phase !== 'pointPause' || !state.pendingLine || state.p1Challenges <= 0) return;
  document.getElementById('btnChallenge').classList.add('hidden');
  document.getElementById('reviewOverlay').classList.remove('hidden');
  document.getElementById('reviewVerdictText').textContent = '라인 정밀 판독 중...';
  state.phase = 'review';
  state.reviewTimer = 3.2;
  state.reviewResolved = false;
  state.reviewTarget = { x: state.lastPointData.x, z: state.lastPointData.z };
  umpire.signal = 'review'; umpire.signalTimer = 3.2;
  audio.ensure();
};

document.getElementById('btnP2pReady')?.addEventListener('click', () => {
  if (state.mode !== 'p2p' || state.phase !== 'readyWait') return;
  audio.ensure();
  triggerHaptic(14);
  if (state.isRoomHost) {
    const hM = (state.lobbyMembers || []).find((m) => m.id === 'host');
    if (!hM || (hM.slot !== 'p1' && hM.slot !== 'p2')) return;
    hM.ready = !hM.ready;
    applyHostLobbyLayoutAndSync();
    startIfReady();
  } else if (state.p2pRole === 'guest' || state.p2pRole === 'client_p1') {
    const myM = (state.lobbyMembers || []).find((m) => m.id === state.myLobbyId);
    const nextV = myM ? !myM.ready : !state.p2pGuestReady;
    if (myM) myM.ready = nextV;
    if (state.p2pRole === 'guest') state.p2pGuestReady = nextV; else state.p2pHostReady = nextV;
    safeP2PSend(state.conn, { t: 'rdy', v: nextV ? 1 : 0, fx: userProfile.fxSkin || 'default' });
    updateP2PReadyUI();
  }
});
document.getElementById('btnP2pReadyLeave')?.addEventListener('click', () => {
  document.getElementById('btnMenu')?.click();
});

document.getElementById('btnRematch').onclick = () => {
  if (state.mode === 'p2p') {
    if (state.isRoomHost && getAllHostMemberConns().some((c) => c.open)) hostRematch('host');
    else if (!state.isRoomHost && state.conn && state.conn.open) {
      safeP2PSend(state.conn, { t: 'rematch' });
      startMatch('p2p');
    } else {
      showCallout('상대 연결이 종료되어 홈으로 이동합니다.', 'bg-rose-950/95 border-rose-400 text-rose-200');
      document.getElementById('btnBackLobby').click();
    }
  } else if (state.mode === 'ai' && state.storyStageIdx !== null && STORY_STAGES[state.storyStageIdx]) {
    startStoryStage(state.storyNext ?? state.storyStageIdx);
  } else {
    startMatch(state.mode);
  }
};
document.getElementById('btnBackLobby').onclick = () => {
  if (state.mode === 'p2p') cleanupP2P();
  state.tutorialActive = false; document.getElementById('tutorialOverlay')?.classList.add('hidden'); document.getElementById('p2pPingPill')?.classList.add('hidden');
  document.getElementById('resultModal').classList.add('hidden');
  document.getElementById('menuModal').classList.remove('hidden');
  state.storyStageIdx = null; state.storyRivalName = ''; state.storySpeedMul = null;
  const _blCid = normalizeCharId(userProfile.charId, userProfile.isFemale);
  const _blMk = getModelKeyFromCharId(_blCid, userProfile.isFemale);
  if (p1.modelKey !== _blMk || p1.charId !== _blCid) swapPlayerCharacter(p1, Boolean(userProfile.isFemale), _blCid);
  applyRacketToPlayer(p1, selectedRacketId);
  applyCosmeticsToPlayer(p1);
  applyGearSetToPlayer(p2, { charId: p2.isFemale ? 'seoyeon' : 'minjun', outfit: 'default', shoe: 'default', acc: 'no_band', sleeve: 'none', legsleeve: 'none', wrist: 'default' });
  updateArenaBoardBanner('', '#f59e0b');
  p1.x = 0; p1.y = 0; p1.z = 2.85; p1.vx = 0; p1.vz = 0; p1.emote = null;
  showLobbyScreen('home');
  state.phase = 'menu';
};
function updateBgmToggleUI() {
  const on = Boolean(userProfile.bgmEnabled);
  document.querySelectorAll('.bgm-toggle-btn').forEach((btn) => {
    const ico = btn.querySelector('.bgm-ico');
    const lbl = btn.querySelector('.bgm-lbl');
    if (ico) ico.textContent = on ? '🎵' : '🔇';
    if (lbl) lbl.textContent = on ? 'BGM ON' : 'BGM';
    btn.classList.toggle('bg-amber-500/25', on);
    btn.classList.toggle('hover:bg-amber-500/40', on);
    btn.classList.toggle('border-amber-400', on);
    btn.classList.toggle('text-amber-200', on);
    btn.classList.toggle('bg-slate-800/90', !on);
    btn.classList.toggle('hover:bg-slate-700/90', !on);
    btn.classList.toggle('border-slate-600/70', !on);
    btn.classList.toggle('text-slate-300', !on);
    if (lbl) {
      lbl.classList.toggle('text-amber-200', on);
      lbl.classList.toggle('text-slate-300', !on);
    }
  });
}
document.querySelectorAll('.bgm-toggle-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const isActuallyPlaying = Boolean(audio.bgmAudio && !audio.bgmAudio.paused && !audio.bgmAudio.ended);
    const shouldTurnOn = !userProfile.bgmEnabled || (state.phase === 'menu' && !isActuallyPlaying);
    userProfile.bgmEnabled = shouldTurnOn;
    if (shouldTurnOn && audio.muted) {
      audio.muted = false;
      userProfile.muted = false;
      showSound();
    }
    audio.ensure();
    audio.bgmEnabled = shouldTurnOn;
    audio.bgmPendingUnlock = false;
    audio.bgmShouldPlay = (state.phase === 'menu');
    if (shouldTurnOn && state.phase === 'menu') {
      if (audio.bgmAudio && audio.bgmAudio.src && audio.bgmAudio.paused && !audio.bgmAudio.ended) {
        audio.bgmAudio.volume = audio.bgmVolume;
        audio.bgmAudio.play().catch(() => audio.playRandomBgm());
      } else {
        audio.playRandomBgm();
      }
    } else {
      audio.setBgmEnabled(shouldTurnOn);
    }
    updateBgmToggleUI();
    saveProfile();
    showCallout(
      userProfile.bgmEnabled ? '🎵 로비·상점 BGM 재생 중! (5곡 랜덤)' : '🔇 로비·상점 BGM OFF',
      userProfile.bgmEnabled
        ? 'bg-slate-900/95 border-amber-400 text-amber-200'
        : 'bg-slate-900/95 border-slate-500 text-slate-300'
    );
  });
});
// Loudness: off, low (a classroom) or high. The speaker button in a match switches between off and the last one used.
const SOUND = { off: 0, low: 0.3, high: 1 };
function applySound(level) {
  const off = level === 'off';
  if (!off) userProfile.soundLevel = level;
  audio.muted = userProfile.muted = off;
  if (!off) { audio.setLevel(SOUND[level]); audio.ensure(); }
  else { try { window.speechSynthesis?.cancel(); } catch (_) {} }
  if (typeof audio.syncBgm === 'function') audio.syncBgm(state.phase === 'menu');
  saveProfile();
  showSound();
}
function showSound() {
  document.getElementById('icoMute').textContent = audio.muted ? '🔇' : '🔊';
  const now = audio.muted ? 'off' : userProfile.soundLevel || 'high';
  document.querySelectorAll('[data-sound]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.sound === now); });
}
document.querySelectorAll('[data-sound]').forEach((b) => { b.onclick = () => { applySound(b.dataset.sound); if (!audio.muted) audio.playScore(true); }; });
document.getElementById('btnMute').onclick = () => applySound(audio.muted ? userProfile.soundLevel || 'high' : 'off');
document.getElementById('btnPause').onclick = () => {
  if (state.mode === 'p2p') {
    showCallout('🌐 온라인 친구 대전에서는 일시정지를 사용할 수 없습니다!', 'bg-slate-900/95 border-amber-400 text-amber-200');
    return;
  }
  state.paused = !state.paused;
  document.getElementById('icoPause').textContent = state.paused ? '▶' : '⏸';
  document.getElementById('lblPause').textContent = state.paused ? '재개' : '정지';
};
function executeReturnToLobbyHome() {
  document.getElementById('exitConfirmModal')?.classList.add('hidden');
  if (state.mode === 'p2p') cleanupP2P();
  p2.root.visible = true; p2.groundRing.visible = true;
  shuttleMachine.group.visible = false; footworkPad.visible = false; shotTargetZone.visible = false; homePosPad.visible = false; state.needHomeReturn = false;
  const _sb = document.getElementById('mainScoreboard'); if (_sb) { _sb.classList.remove('hidden'); _sb.style.boxShadow = ''; } state.slowMoTimer = 0;
  document.getElementById('topRightHudBar')?.classList.remove('hidden');
  if (typeof shuttleMesh !== 'undefined' && shuttleMesh) shuttleMesh.visible = true;
  setLobbyShowcaseAtmosphere(false);
  if (typeof showroomPodium !== 'undefined') showroomPodium.visible = false;
  applyCourtTheme('green');
  state.paused = false; state.tutorialActive = false; document.getElementById('tutorialOverlay')?.classList.add('hidden'); document.getElementById('p2pPingPill')?.classList.add('hidden'); document.getElementById('icoPause').textContent = '⏸'; document.getElementById('lblPause').textContent = '정지'; document.getElementById('btnChallenge').classList.add('hidden'); document.getElementById('reviewOverlay').classList.add('hidden'); const _eb = document.getElementById('emoteBar'); if (_eb) _eb.classList.add('hidden'); document.getElementById('emoteDock')?.classList.add('hidden'); document.getElementById('menuModal').classList.remove('hidden'); p1.x = 0; p1.y = 0; p1.z = 2.85; p1.vx = 0; p1.vz = 0; p1.emote = null; showLobbyScreen('home'); state.phase = 'menu';
}
document.getElementById('btnMenu').onclick = () => {
  const modal = document.getElementById('exitConfirmModal');
  if (!modal) { executeReturnToLobbyHome(); return; }
  state._prevPausedBeforeExit = Boolean(state.paused);
  if (state.mode !== 'p2p') state.paused = true;
  document.getElementById('exitConfirmNote').textContent = window.hcIsRanked?.() && activeDuel()
    ? '랭크전 도중에 나가면 패배로 기록돼요.' : '진행 중인 경기를 마치고 홈 화면으로 돌아갑니다.';
  modal.classList.remove('hidden');
};
document.getElementById('btnCancelExit')?.addEventListener('click', () => {
  document.getElementById('exitConfirmModal')?.classList.add('hidden');
  if (state.mode !== 'p2p') state.paused = Boolean(state._prevPausedBeforeExit);
});
document.getElementById('btnConfirmExit')?.addEventListener('click', () => {
  // Give the forfeit notice time to leave before the connection closes.
  setTimeout(executeReturnToLobbyHome, leaveDuel() ? 200 : 0);
});
const closePageDuel = () => { leaveDuel(); cleanupP2P(); };
window.addEventListener('pagehide', closePageDuel);
window.addEventListener('beforeunload', closePageDuel);
document.addEventListener('visibilitychange', () => {
  audio.syncBgm(state.phase === 'menu');
  if (!audio.ctx) return;
  if (document.hidden) audio.ctx.suspend?.().catch(() => {});
  else if (!audio.muted) audio.ctx.resume?.().catch(() => {});
});
document.getElementById('btnCamToggle').onclick = () => {
  state.camMode = state.camMode === 'hero' ? 'wide' : 'hero';
  userProfile.camMode = state.camMode; saveProfile();
  showCallout(state.camMode === 'hero' ? '🎥 클로즈업 액션 시점' : '🎥 와이드 중계 시점', 'bg-slate-900/95 border-sky-400 text-sky-200');
};
document.getElementById('btnFullscreen').onclick = () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
};

let _lastResizeW = 0, _lastResizeH = 0, lastDpr = 0, lastBloom = null;
let _fpsEmaMs = 16.6, _lowFpsAccum = 0, _autoShadowDown = false, _autoDprDown = false;
function handleResize() {
  const w = window.innerWidth || document.documentElement.clientWidth || 360;
  const h = window.innerHeight || document.documentElement.clientHeight || 640;
  if (w < 16 || h < 16) return;

  const dprCap=hcDpr(state.gfxQuality,isMobileViewport);
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  const renderBloom=!isMobileViewport && !_autoDprDown && !['eco','standard'].includes(state.gfxQuality);
  if (w===_lastResizeW && h===_lastResizeH && lastDpr===dpr && lastBloom===renderBloom) return;
  if (lastDpr!==dpr) renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  if(composer){
    if (lastBloom!==renderBloom || (renderBloom && lastDpr!==dpr)) composer.setPixelRatio(renderBloom?dpr:1);
    composer.setSize(renderBloom?w:64,renderBloom?h:64);
  }
  const fxDpr = Math.min(dpr, isMobileViewport ? 1.25 : 2);
  fxCanvas.width = Math.floor(w * fxDpr); fxCanvas.height = Math.floor(h * fxDpr);
  camera.aspect = w / h;
  // Golden Broadcast FOV: tighter telephoto perspective reduces far-court foreshortening & enlarges characters!
  camera.fov = w < h ? 54 : 42;
  camera.updateProjectionMatrix();
  _lastResizeW=w; _lastResizeH=h; lastDpr=dpr; lastBloom=renderBloom;
}
window.addEventListener('resize', handleResize);
let _lastEmoteAt = 0;
const _emBarEl = document.getElementById('emoteBar');
const _emToggleBtn = document.getElementById('btnEmoteToggle');
if (_emToggleBtn && _emBarEl) {
  _emToggleBtn.onclick = (e) => {
    e.stopPropagation();
    _emBarEl.classList.toggle('hidden');
  };
  window.addEventListener('pointerdown', (e) => {
    if (!_emBarEl.classList.contains('hidden') && !e.target.closest('#emoteDock')) {
      _emBarEl.classList.add('hidden');
    }
  });
}
document.querySelectorAll('#emoteBar button[data-emote]').forEach((btn) => {
  btn.onclick = (e) => {
    e.stopPropagation();
    if (state.phase !== 'pointPause' && state.phase !== 'serve' && state.phase !== 'rally') return;
    const nowMs = performance.now();
    if (nowMs - _lastEmoteAt < 1100) return;
    _lastEmoteAt = nowMs;
    const emoji = btn.dataset.emote;
    const myId = getLocalControlledPlayer().id;
    spawnEmoteBubble(myId, emoji);
    if (state.phase === 'pointPause') state.pointPauseTimer = Math.max(state.pointPauseTimer, 1.05);
    if (state.mode === 'p2p') safeP2PSend(state.conn, { t: 'em', id: myId, e: emoji });
    _emBarEl?.classList.add('hidden');
    triggerHaptic(10);
  };
});
handleResize(); bindJoystick(); bindTouchControls();

// ============================================================
// 10. MAIN 60FPS LOOP
// ============================================================
const _shuttleVel = new THREE.Vector3(), _upVec = new THREE.Vector3(0, 1, 0), _quat = new THREE.Quaternion();
let lastTime = performance.now();
document.addEventListener('visibilitychange', () => {
  lastTime = 0;
  if (!document.hidden) handleResize();
});

window.addEventListener('error', (ev) => {
  if (window._hcGlobalErrShown) return;
  window._hcGlobalErrShown = true;
  try { showCallout('⚠️ 실행 오류: ' + (ev?.message || 'unknown').slice(0, 65), 'bg-rose-950/95 border-rose-400 text-rose-200'); } catch (_) {}
});

function animate(now) {
  requestAnimationFrame(animate);
  if (document.hidden) { lastTime = now; return; }
  if(recovery){lastTime=now;return;}
  // Limit idle lobby rendering on high refresh screens. Keep previews and play responsive.
  if (state.phase==='menu' && !state.fxPreviewActive && state.mode!=='p2p' &&
      lastTime>0 && now-lastTime<32) return;
  if (!Number.isFinite(lastTime) || lastTime <= 0) lastTime = now;
  const frameMs = Math.max(0, Math.min(100, now - lastTime));
  const rawDt = Math.min(0.05, frameMs / 1000);
  lastTime = now;
  if(state.phase==='rally'&&state.gfxQuality==='auto'){
    _fpsEmaMs = _fpsEmaMs * 0.94 + frameMs * 0.06;
    _lowFpsAccum = _fpsEmaMs > 20.5 ? _lowFpsAccum + rawDt : Math.max(0, _lowFpsAccum - rawDt * 0.5);
  } else if (_lowFpsAccum > 1.2 && state.gfxQuality === 'auto') {
    // Lower one setting at a time, and only between rallies: each change costs a visible hitch.
    _lowFpsAccum = 0; _fpsEmaMs = 16.6;
    if (renderer.shadowMap.enabled) {
      _autoShadowDown = true;
      mainLight.castShadow = false;
      renderer.shadowMap.enabled = false;
    } else if (arenaCrowd.group.visible) {
      arenaCrowd.group.visible = false;
    } else if (!_autoDprDown && renderer.getPixelRatio() > 1.21) {
      _autoDprDown = true;
      handleResize();
    }
  }

  if (state.calloutTimer > 0) {
    state.calloutTimer -= rawDt;
    if (state.calloutTimer <= 0) {
      const el = document.getElementById('calloutBanner');
      el.style.opacity = '0'; el.style.transform = 'translate(-50%, -6px) scale(0.92)';
    }
  }
  if (state.speedRadarTimer > 0) {
    state.speedRadarTimer -= rawDt;
    if (state.speedRadarTimer <= 0) {
      const radEl = document.getElementById('speedRadarPill');
      if (radEl) { radEl.style.opacity = '0'; radEl.style.transform = 'scale(0.95)'; }
    }
  }
  if (state.impactLightTimer > 0) {
    state.impactLightTimer = Math.max(0, state.impactLightTimer - rawDt);
    impactLight.intensity *= Math.pow(0.04, rawDt * 3.5);
  } else { impactLight.intensity = 0; }

  if (!state.paused) {
    let dt = rawDt;
    if (state.hitStopTimer > 0) {
      state.hitStopTimer = Math.max(0, state.hitStopTimer - rawDt);
      dt = 0;
    } else if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
      dt = rawDt * 0.35;
    }
    if (firstMinute.active) dt *= firstMinute.scale();
    else if (state.mode === 'practice' && !state.lessonMenu && state.phase !== 'menu') {
      if (state.lessonHits === 0 || ACADEMY_LESSONS[state.lessonIdx].id === 'serve') cueLesson();
      // the first time, more time to see it coming
      if (state.lessonHits === 0 && shuttle.inPlay && shuttle.lastHitter === 2 && ACADEMY_LESSONS[state.lessonIdx].goal < 9 && evaluateShuttleReach(p1).dist3D < 2.6) dt *= 0.5;
    }
    if (state.mode === 'p2p' && state.conn && state.conn.open) {
      if (state.phase === 'rally' || state.phase === 'serve') refreshMovement(now);
      state.p2pPingTimer += rawDt;
      if (state.p2pPingTimer >= 1.5) {
        state.p2pPingTimer = 0;
        safeP2PSend(state.conn, { t: 'pg', ts: performance.now() });
      }
    }

    const _isP2pGuestLoop = state.mode === 'p2p' && (state.p2pRole === 'guest' || state.p2pRole === 'spectator' || state.p2pRole === 'client_p1');
    if (state.phase === 'pointPause' && !_isP2pGuestLoop) {
      state.pointPauseTimer -= rawDt;
      if (state.pointPauseTimer <= 0) {
        if (state.pendingLine) resolveLine(false);
        else resetServePosition();
      }
    } else if (state.phase === 'review') {
      state.reviewTimer -= rawDt;
      if (!state.reviewResolved && state.reviewTimer <= 1.55) {
        state.reviewResolved = true;
        const d = state.pendingLine;
        const overturned = d.calledIn !== d.trueIn;
        const verdictWord = d.trueIn ? 'IN (인)!' : 'OUT (아웃)!';
        if (overturned) {




          triggerOfficialSignals(!d.trueIn, d.trueWinner);

          document.getElementById('reviewVerdictText').textContent = `판독 결과: ${verdictWord} · 판정 번복! (기회 유지)`;
          updateHud();
        } else {
          state.p1Challenges = Math.max(0, state.p1Challenges - 1);
          document.getElementById('reviewVerdictText').textContent = `판독 결과: ${verdictWord} · 원심 유지 (남은 ${state.p1Challenges}회)`;
        }
      }
      if (state.reviewTimer <= 0) {
        document.getElementById('reviewOverlay').classList.add('hidden');
        resolveLine(true);
      }
    }
    if ((state._bgAnimTick = ((state._bgAnimTick || 0) + 1) & 1) === 0) {
      updateOfficialsAnimation(rawDt * 2);
      updateSpectatorCrowd(rawDt * 2);
    }

    const isSpectator = state.mode === 'p2p' && state.p2pRole === 'spectator';
    const isClientP1 = state.mode === 'p2p' && state.p2pRole === 'client_p1';
    const isGuest = state.mode === 'p2p' && (state.p2pRole === 'guest' || state.p2pRole === 'spectator' || state.p2pRole === 'client_p1');
    if (dt > 0 && !isGuest && (state.phase === 'rally' || state.phase === 'serve' || state.phase === 'pointPause')) {
      // Smooth Exact-Frame Sub-Stepping (zero 60/90/120Hz freeze-or-double-step judder, zero net-tunneling!)
      const subSteps = dt > 0.018 ? Math.min(3, Math.ceil(dt / 0.012)) : 1;
      const FIXED_DT = dt / subSteps;
      const aiSpd = state.mode === 'ai' ? aiPace() : 1.0;
      for (let steps = 0; steps < subSteps; steps++) {
        if (state.mode === 'ai') updateAI(FIXED_DT);
        updatePlayerPhysics(p1, FIXED_DT, 1.0);
        if (state.mode !== 'practice') updatePlayerPhysics(p2, FIXED_DT, aiSpd);
        if (state.mode === 'p2p' && state.phase === 'rally') {
          const remoteHosts = state.p2pRole === 'spec_host' ? [p1, p2] : (state.p2pRole === 'host' ? [p2] : []);
          const nowNet = performance.now();
          for (let ri = 0; ri < remoteHosts.length; ri++) {
            const rp = remoteHosts[ri];
            if (rp._netTargetAt && (nowNet - rp._netTargetAt) < 420 && typeof rp._netTargetX === 'number') {
              const ex = rp._netTargetX - rp.x;
              const ez = rp._netTargetZ - rp.z;
              const ed = Math.hypot(ex, ez);
              if (ed > 0.04) {
                // Smooth clamped convergence: never teleports even after packet bursts or brief lag!
                const maxStep = Math.min(ed, (ed > 1.8 ? 8.5 : 4.2) * FIXED_DT);
                const kStep = Math.min(maxStep, ed * (1 - Math.exp(-8.5 * FIXED_DT)));
                rp.x += (ex / ed) * kStep;
                rp.z += (ez / ed) * kStep;
              }
            }
          }
        }
        if (firstMinute.active) firstMinute.step(FIXED_DT, now);
        else if (state.mode === 'practice' && !state.lessonMenu) {
          const curL = ACADEMY_LESSONS[state.lessonIdx] || ACADEMY_LESSONS[0];
          if (curL.id === 'footwork') {
            const ft = FOOTWORK_TARGETS[state.footworkIdx % FOOTWORK_TARGETS.length];
            const pulse = 1.0 + Math.sin(now * 0.009) * 0.14;
            footworkPad.scale.setScalar(pulse);
            if (state.lessonHits < curL.goal && Math.hypot(p1.x - ft.x, p1.z - ft.z) < 0.62) {
              state.lessonHits++;
              state.footworkIdx++;
              audio.playScore(true);
              if (state.lessonHits >= curL.goal) { footworkPad.visible = false; renderLessonHUD(); finishLesson(curL); }
              else {
                const nxt = FOOTWORK_TARGETS[state.footworkIdx % FOOTWORK_TARGETS.length];
                footworkPad.position.set(nxt.x, 0.025, nxt.z);
                renderLessonHUD();
              }
            }
          } else {
            if (shuttle.inPlay) {
              updateShuttlePhysics(FIXED_DT);
            } else if (state.phase === 'rally') {
              landingRing.visible = false; shuttleFloorShadow.visible = false;
              state.machineTimer -= FIXED_DT;
              if (state.machineTimer < 0.48 && state.machineTimer > 0) {
                shuttleMachine.ledMat.color.setHex(Math.floor(now / 90) % 2 === 0 ? 0xfacc15 : 0xf97316);
              }
              if (state.machineTimer <= 0) { if (curL.id === 'serve') { practiceServe(); cueLesson(); } else launchMachineShuttle(); }
            }
          }
          if (shotTargetZone.visible) {
            shotTargetZone.scale.setScalar(1.0 + Math.sin(now * 0.008) * 0.12);
          }
          if (state.needHomeReturn) {
            homePosPad.material.opacity = 0.65 + Math.sin(now * 0.014) * 0.30;
            homePosPad.scale.setScalar(1.08 + Math.sin(now * 0.014) * 0.14);
            if (Math.hypot(p1.x, p1.z - 3.35) < 0.65) {
              state.needHomeReturn = false;
              homePosPad.material.opacity = 0.42;
              homePosPad.scale.setScalar(1.0);
              showCallout('✅ 중앙(홈 포지션) 복귀 완료! 다음 공 준비!', 'bg-emerald-950/95 border-emerald-400 text-emerald-200');
            }
          }
          // Smoothly swivel machine head yaw & barrel pitch toward upcoming target!
          shuttleMachine.head.rotation.y = damp(shuttleMachine.head.rotation.y, shuttleMachine.targetYaw, 5.5, FIXED_DT);
          shuttleMachine.barrel.rotation.x = damp(shuttleMachine.barrel.rotation.x, shuttleMachine.targetPitch, 5.5, FIXED_DT);
          if (shuttleMachine.recoil > 0) {
            shuttleMachine.recoil = Math.max(0, shuttleMachine.recoil - FIXED_DT * 6.0);
            shuttleMachine.barrel.position.z = 0.28 - Math.sin(shuttleMachine.recoil * Math.PI) * 0.09;
          }
        } else {
          updateShuttlePhysics(FIXED_DT);
        }
      }

      if (isP2PAuthoritativeHost() && ((state.conn && state.conn.open) || (state.p1Conn && state.p1Conn.open) || (state.p2Conn && state.p2Conn.open))) {
        state.p2pSendTimer += rawDt;
        if (state.p2pSendTimer >= 0.030) {
          state.p2pSendTimer = 0;
          const r2 = (n) => Math.round((n || 0) * 100); // whole centimetres: half the bytes of decimals
          const stCh = (state.fastConn && state.fastConn.open) ? state.fastConn : state.conn;
          const _stPkt = {
            t: 'st', cm: 1, sq: ++_p2pTxSeq,
            p1: [r2(p1.x), r2(p1.y), r2(p1.z), r2(p1.vx), r2(p1.vz), Math.round(p1.stamina)],
            p2: [r2(p2.x), r2(p2.y), r2(p2.z), r2(p2.vx), r2(p2.vz), Math.round(p2.stamina)],
            sh: [r2(shuttle.x), r2(shuttle.y), r2(shuttle.z), r2(shuttle.vx), r2(shuttle.vy), r2(shuttle.vz), shuttle.lastHitter, shuttle.shotStyle],
            clk: Math.round((state.serveClock || 0) * 10) / 10,
            sc: [state.p1Score, state.p2Score, state.p1Sets, state.p2Sets],
            ph: state.phase, sv: state.server, rc: state.rallyCount, br: state.bestRally, sm: shuttle.isSmash ? 1 : 0,
          };
          sendToP2PPlayers(_stPkt, true);
        }
      }
    }

    if (dt > 0 && isGuest && (state.phase === 'rally' || state.phase === 'serve' || state.phase === 'pointPause')) {
      if (state._guestLocalHitHold > 0) state._guestLocalHitHold = Math.max(0, state._guestLocalHitHold - dt);
      if (shuttle.hitLockTimer > 0) shuttle.hitLockTimer = Math.max(0, shuttle.hitLockTimer - dt);
      // 0ms Solo-Grade Client-Side Physics for Local Guest (p2) + Local Swing Buffer + 60fps Shuttle Flight!
      if (state.phase === 'rally') {
        if (isClientP1) {
          updatePlayerPhysics(p1, dt, 1.0);
        } else if (!isSpectator) {
        const { ix, iy } = getGuestInputVec();
        const gMoveX = -ix, gMoveZ = -iy;
        p2.moveX = gMoveX; p2.moveZ = gMoveZ;
        steerPlayer(p2, legSpeed(p2), dt);
        const gSpdNow = Math.hypot(p2.vx, p2.vz);
        const gStepPulse = (p2.onGround && gSpdNow > 0.40) ? (0.93 + 0.14 * Math.abs(Math.sin(p2.stridePhase))) : 1.0;
        p2.x = Math.max(-PLAYER_MAX_X, Math.min(PLAYER_MAX_X, p2.x + p2.vx * dt * gStepPulse));
        p2.z = Math.max(-PLAYER_MAX_Z, Math.min(-PLAYER_MIN_Z, p2.z + p2.vz * dt * gStepPulse));
        if (p2.jumpBuffer > 0) p2.jumpBuffer = Math.max(0, p2.jumpBuffer - dt);
        if (p2.lastAimTimer > 0) p2.lastAimTimer = Math.max(0, p2.lastAimTimer - dt);
        if (Math.hypot(gMoveX, gMoveZ) > 0.12) { p2.lastAimX = Math.abs(gMoveX) > 0.12 ? gMoveX : 0; p2.lastAimZ = gMoveZ; p2.lastAimTimer = 0.32; }
        if (!p2.onGround) {
          p2.vy -= 19.5 * dt; p2.y += p2.vy * dt;
          if (p2.y <= 0) {
            p2.y = 0; p2.vy = 0; p2.onGround = true; p2.landSquash = 1.0;
            audio.playFootstep(); spawnDustPuff(p2.x, p2.z, 3);
            if (p2.jumpBuffer > 0) { triggerJump(p2); sendP2PAction({ j: 1 }); }
          }
        }
        }
        // Local 60fps shuttle aerodynamic flight (identical to solo play — ZERO 50Hz stepping!)
        const prevZG = shuttle.z;
        const yNet = advanceLiveShuttle(dt);
        shuttle.y = Math.max(0.04, shuttle.y);
        if (yNet !== null) {
          const _gSoftShot = shuttle.shotStyle === 'hairpin' || shuttle.shotStyle === 'drop' || shuttle.shotStyle === 'feint';
          if (yNet < NET_H + 0.02) {
            state.netRipple = 1.0; state.netFlashTimer = 0.35; state.netFlashColor = 0xf43f5e; audio.playNet();
            if (yNet > NET_H - 0.18 && Math.abs(shuttle.vz) > (_gSoftShot ? 1.45 : 2.8)) {
              shuttle.vz *= 0.34; shuttle.vx *= 0.48; shuttle.vy = Math.max(1.75, shuttle.vy * 0.38 + 2.1);
              shuttle.z = prevZG > 0 ? -0.14 : 0.14;
              state.netFlashColor = 0xfacc15; state.netFlashTimer = 0.55;
            } else {
              shuttle.z = prevZG > 0 ? 0.10 : -0.10; shuttle.vz = -shuttle.vz * 0.25; shuttle.vy = -1.2;
            }
          }
        }
        if (!isClientP1 && !isSpectator) updateSwingBuffer(p2, dt);
      }
      const snap = state._guestSnap;
      if (snap) {
        const snapAge = Math.max(0, Math.min(0.12, (performance.now() - (state._guestSnapAt || performance.now())) * 0.001));
        const leadT = Math.min(0.045, (state.p2pPingMs || 26) * 0.00035 + snapAge * 0.35);
        const smoothRemotePlayer = (pl, arr, minZ, maxZ) => {
          const svx = arr[3] || 0, svz = arr[4] || 0;
          const tx = Math.max(-PLAYER_MAX_X, Math.min(PLAYER_MAX_X, arr[0] + svx * leadT));
          const tz = Math.max(minZ, Math.min(maxZ, arr[2] + svz * leadT));
          const dx = tx - pl.x, dz = tz - pl.z;
          const dist = Math.hypot(dx, dz);
          if (state.phase !== 'rally' && dist > 2.2) {
            pl.x = tx; pl.z = tz;
          } else if (dist > 0.005) {
            const blendStep = dist * (1 - Math.exp(-13.5 * dt));
            const maxStep = (dist > 2.0 ? 11.5 : 8.2) * dt;
            const step = Math.min(dist, Math.min(blendStep, maxStep));
            pl.x += (dx / dist) * step;
            pl.z += (dz / dist) * step;
          }
          pl.y = damp(pl.y, arr[1] || 0, 18, dt);
        };
        if (state.phase !== 'rally' || !isClientP1) {
          smoothRemotePlayer(p1, snap.p1, PLAYER_MIN_Z, PLAYER_MAX_Z);
        }
        if (state.phase !== 'rally' || isSpectator || isClientP1) {
          smoothRemotePlayer(p2, snap.p2, -PLAYER_MAX_Z, -PLAYER_MIN_Z);
        }
        if (state.phase === 'rally') {
          const lastTrG = state.shuttleTrail[state.shuttleTrail.length - 1];
          if (!lastTrG || Math.hypot(shuttle.x - lastTrG.x, shuttle.y - lastTrG.y, shuttle.z - lastTrG.z) > 0.045) {
            state.shuttleTrail.push({ x: shuttle.x, y: shuttle.y, z: shuttle.z });
            if (state.shuttleTrail.length > TRAIL_MAX) state.shuttleTrail.shift();
          }
        } else {
          shuttle.x = snap.sh[0]; shuttle.y = snap.sh[1]; shuttle.z = snap.sh[2];
        }
      }
      // Advance stridePhase & swingTimer on Guest so BOTH characters run & swing identically to Host!
      [p1, p2].forEach((pl) => {
        // Our own dive runs down with our movement, which stops when the rally does: finish it here or the player stays on the floor.
        if (pl.diveT > 0 && (pl !== getLocalControlledPlayer() || state.phase !== 'rally')) pl.diveT = Math.max(0, pl.diveT - dt);
        if (pl.splitStepTimer > 0 && !(isClientP1 && pl === p1 && state.phase === 'rally')) pl.splitStepTimer = Math.max(0, pl.splitStepTimer - dt);
        if (pl.swingTimer > 0) pl.swingTimer = Math.max(0, pl.swingTimer - dt);
        const spdG = Math.hypot(pl.vx, pl.vz);
        if (pl.onGround && spdG > 0.25) pl.stridePhase += spdG * dt * 2.15;
      });
      // Render identical yellow landing ring & shuttle floor shadow on Guest!
      if (state.phase === 'rally') {
        const predG = predictShuttleLanding();
        const predInG = Math.abs(predG.x) <= COURT_HALF_X + LINE_TOL && Math.abs(predG.z) <= COURT_HALF_Z + LINE_TOL;
        updateLandingRingVisual(predG, predInG);
        const hScaleG = Math.max(0.45, Math.min(1.25, 1.15 - shuttle.y * 0.11));
        shuttleFloorShadow.visible = true;
        shuttleFloorShadow.position.set(shuttle.x, 0.014, shuttle.z);
        shuttleFloorShadow.scale.setScalar(hScaleG);
        shuttleFloorShadow.material.opacity = Math.max(0.14, 0.42 - shuttle.y * 0.05);
        serveBoxMesh.visible = (state.rallyCount === 1);
        serveTargetDot.visible = false;
      } else {
        landingRing.visible = false; shuttleFloorShadow.visible = false;
        serveBoxMesh.visible = (state.phase === 'serve');
        if (state.phase === 'serve') {
          const srvScoreAll = state.server === 1 ? state.p1Score : state.p2Score;
          const dSgnAll = (state.server === 1 ? -1 : 1) * (srvScoreAll % 2 === 0 ? 1 : -1);
          const zDirAll = state.server === 1 ? -1 : 1;
          serveBoxMesh.position.set(dSgnAll * (COURT_HALF_X * 0.5), 0.016, zDirAll * ((1.98 + COURT_HALF_Z) * 0.5));
        }
        if (state.phase === 'serve' && state.server === 2 && !isSpectator && !isClientP1) {
          const { ix, iy } = getGuestInputVec();
          const srvScore = state.p2Score;
          const diagSign = (srvScore % 2 === 0) ? 1 : -1; // Exact match with Host L4370 / L5177!
          const activeAim = Math.hypot(ix, iy) > 0.12;
          const isLongG = iy < -0.25;
          const srvNormG = Math.max(0, Math.min(1, ((-ix) * diagSign + 1) * 0.5));
          const aimWorldX = diagSign * (0.30 + srvNormG * 1.96);
          const aimWorldZ = isLongG ? 5.85 : 2.38;
          serveTargetDot.visible = true;
          serveTargetDot.position.set(aimWorldX, 0.024, aimWorldZ);
          serveTargetDot.material.color.setHex(activeAim ? (isLongG ? 0x38bdf8 : 0xfacc15) : 0x94a3b8);
          const modeEl = document.getElementById('serveModeHint');
          if (modeEl) modeEl.textContent = activeAim ? (isLongG ? '롱 서브' : '숏 서브') : '조준 후 서브!';
        } else {
          serveTargetDot.visible = false;
        }
      }
    }

    if (dt > 0) {
      updatePlayerRigAnimation(p1, dt);
      updatePlayerRigAnimation(p2, dt);
    }

    if (shuttleMesh && state.phase !== 'menu') {
      shuttleMesh.visible = true;
    }
    const lagKeep = Math.exp(-(state.phase === 'serve' ? 9 : state.mode === 'p2p' ? 10 : 16) * rawDt);
    shuttleLag.x *= lagKeep; shuttleLag.y *= lagKeep; shuttleLag.z *= lagKeep;
    const holder = state.phase === 'serve' && state.mode !== 'practice' ? (state.server === 1 ? p1 : p2) : null;
    const pinch = holder?.customIsTripo && holder.customFingerBones?.[(holder.handedness === 'left' ? 'R_' : 'L_') + 'Index2'];
    if (pinch) { // in the server's hand until it is struck; the lag then carries it from the hand into its flight
      pinch.getWorldPosition(_shuttleVel);
      shuttleLag.x = _shuttleVel.x - shuttle.x; shuttleLag.y = _shuttleVel.y - shuttle.y; shuttleLag.z = _shuttleVel.z - shuttle.z;
    }
    shuttleMesh.position.set(shuttle.x + shuttleLag.x, Math.max(0.05, shuttle.y + shuttleLag.y), shuttle.z + shuttleLag.z);
    const _shBaseScale = state.mode === 'practice' ? 1.72 : 1.38;
    if (shuttle.impactSquash > 0) {
      shuttle.impactSquash = Math.max(0, shuttle.impactSquash - rawDt * 8.5);
      const sq = Math.sin(shuttle.impactSquash * Math.PI);
      shuttleMesh.scale.set(_shBaseScale * (1 + sq * 0.22), _shBaseScale * (1 - sq * 0.26), _shBaseScale * (1 + sq * 0.22));
    } else {
      shuttleMesh.scale.setScalar(_shBaseScale);
    }
    const shSpd = Math.hypot(shuttle.vx, shuttle.vy, shuttle.vz);
    if (dt > 0 && shSpd > 0.35) {
      _shuttleVel.set(-shuttle.vx, -shuttle.vy, -shuttle.vz).normalize();
      _quat.setFromUnitVectors(_upVec, _shuttleVel);
      // Fast turnover right after strike -> stable nose-first aerodynamic flight!
      const turnRate = shuttle.hitLockTimer > 0.08 ? 28 : 16;
      shuttleMesh.quaternion.slerp(_quat, Math.min(1, dt * turnRate));
      const spinRate = shuttle.isSmash ? 38 : (shuttle.shotStyle === 'drive' ? 28 : (shuttle.shotStyle === 'hairpin' || shuttle.shotStyle === 'feint' ? 12 : 20));
      shuttleMesh.rotateY(dt * spinRate);
    }
    if (state.phase === 'serve') {
      state.serveGaugePhase = (state.serveGaugePhase || 0) + rawDt * 2.75;
    }
    shuttleShadow.position.set(shuttleMesh.position.x, 0.015, shuttleMesh.position.z);
    const shScale = Math.max(0.55, 0.95 - shuttle.y * 0.06);
    shuttleShadow.scale.set(shScale, shScale, 1);



    if (state.netRipple > 0) {
      state.netRipple = Math.max(0, state.netRipple - rawDt * 2.8);
      netMesh.position.z = Math.sin(now * 0.055) * 0.055 * state.netRipple;
    } else { netMesh.position.z = 0; }

    if (state.netFlashTimer > 0) {
      state.netFlashTimer = Math.max(0, state.netFlashTimer - rawDt);
      netTapeMat.emissive.setHex(state.netFlashColor);
      netTapeMat.emissiveIntensity = (state.netFlashTimer / 0.30) * 0.9;
    } else {
      netTapeMat.emissiveIntensity = 0;
    }

    state.playClock = ((state.playClock || 0) + rawDt) % 1000;
    const wideEye = state.phase !== 'menu' && state.camMode === 'hero' ? 4 : 0; // room overhead for high clears during play
    const fov = (window.innerWidth < window.innerHeight ? 54 : 42) + wideEye;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const camSide = (state.mode === 'p2p' && state.p2pRole === 'guest') ? -1 : 1;
    mainLight.position.set(camSide * 9.5, 15.0, camSide * 5.5);
    rimCyan.position.set(camSide * -7.0, 5.2, camSide * -8.0);
    rimWarm.position.set(camSide * 7.0, 4.8, camSide * 8.0);
    const myPlayer = camSide === 1 ? p1 : p2;
    state.camX = damp(state.camX, myPlayer.x * 0.42 + shuttle.x * 0.14, 5.5, rawDt);
    // Smoothly pull camera back when player retreats deep to near baseline so back out-line is ALWAYS visible!
    const playerDepth = Math.max(0, Math.abs(myPlayer.z) - 3.6);
    // A deep shuttle pulls the camera back before the player gets there, so its landing spot is on screen.
    const deep = state.phase === 'rally' && landingRing.visible ? Math.min(2.4, landingRing.position.z * camSide - 4.3) : 0;
    state.camZFollow = damp(state.camZFollow, Math.max(playerDepth * 0.72, deep), 4.5, rawDt);
    // Net play: come closer and look down more, so a few centimetres either side of the net show.
    const atNet = state.phase === 'rally' && deep <= 0 && Math.abs(shuttle.z) < 3 ? Math.max(0, Math.min(1, (3.4 - Math.abs(myPlayer.z)) / 1.2)) : 0;
    state.camNear = damp(state.camNear || 0, atNet, 3.2, rawDt);
    state.camZoom = damp(state.camZoom, 0, 5.5, rawDt);

    let shakeX = 0, shakeY = 0;
    if (state.shakeTimer > 0) {
      state.shakeTimer = Math.max(0, state.shakeTimer - rawDt);
      shakeX = (Math.random() - 0.5) * state.shakePower;
      shakeY = (Math.random() - 0.5) * state.shakePower;
    }

    if (state.phase === 'review') {
      const tx = state.reviewTarget.x, tz = state.reviewTarget.z;
      const zoomX = tx + (tx >= 0 ? 1.05 : -1.05);
      const zoomZ = tz + (tz >= 0 ? 1.55 : -1.55);
      camera.position.x = damp(camera.position.x, zoomX, 4.5, rawDt);
      camera.position.y = damp(camera.position.y, 1.35, 4.5, rawDt);
      camera.position.z = damp(camera.position.z, zoomZ, 4.5, rawDt);
      camera.lookAt(tx, 0.06, tz);
    } else if (state.phase === 'menu' && (state.lobbyView === 'home' || state.lobbyView === 'shop' || state.lobbyView === 'equip' || state.isCreatingChar)) {
      // Crystal-Clear Showroom Camera on SAME SIDE OF NET (z = p1.z + dist -> ZERO net obstruction!)
      // Plus Smart Category Auto-Focus (Shoes/Legs -> lower body, Headband -> face/head, Others -> full body!)
      // Stand still facing camera by default; smoothly rotate ONLY when user swipes/drags!
      // Face camera directly (+Z face -> rotation.y = 0) + user 360° swipe spin offset!
      const isPortrait = window.innerWidth < window.innerHeight;
      if (state.fxPreviewActive && _fxPrevItem) {
        updateFxPreview3D(rawDt);
        const isScorePrev = (_fxPrevMode === 'score');
        // Clean broadcast 3/4 distance: compact character on foreground court so the glowing FX slash, shuttle ribbon & skyward light pillar POP!
        const targetRotY = isScorePrev ? 0.15 : (Math.PI - 0.32);
        p1.root.rotation.y = damp(p1.root.rotation.y, targetRotY, 10, rawDt);
        const camX = p1.x + (isScorePrev ? 1.45 : 2.55);
        const camY = isScorePrev ? 5.35 : 5.65;
        const camDist = isScorePrev ? (isPortrait ? 10.2 : 8.4) : (isPortrait ? 8.6 : 7.1);
        const lookX = p1.x + (isScorePrev ? 0.0 : 0.35);
        const lookY = isScorePrev ? 1.95 : 0.95;
        const lookZ = p1.z - (isScorePrev ? 0.85 : 2.65);
        camera.position.x = damp(camera.position.x, camX, 7.5, rawDt);
        camera.position.y = damp(camera.position.y, camY, 7.5, rawDt);
        camera.position.z = damp(camera.position.z, p1.z + camDist, 7.5, rawDt);
        camera.lookAt(lookX, lookY, lookZ);
      } else {
        p1.root.rotation.y = state.shopSpinAngle;
        const isHomeStage = (state.lobbyView === 'home' && !state.isCreatingChar);
        const focusCat = isHomeStage ? 'home' : (state.isCreatingChar ? 'outfit' : (state.lobbyView === 'shop' ? activeShopTab : activeEquipSlot));
        let dist = isHomeStage ? (isPortrait ? 5.35 : 5.10) : (isPortrait ? 5.65 : 4.25);
        let camY = isHomeStage ? (isPortrait ? 1.06 : 1.18) : (isPortrait ? 1.14 : 1.24);
        let lookY = isHomeStage ? (isPortrait ? 0.50 : 0.68) : (isPortrait ? -0.08 : 0.50);
        if (focusCat === 'shoe' || focusCat === 'legsleeve') {
          dist = isPortrait ? 3.55 : 3.05;
          camY = 0.88;
          lookY = isPortrait ? -0.10 : 0.22;
        } else if (focusCat === 'acc' || focusCat === 'hair') {
          dist = isPortrait ? 3.05 : 2.65;
          camY = 1.62;
          lookY = isPortrait ? 0.96 : 1.24;
        } else if (focusCat === 'racket') {
          // Dedicated Racket Close-Up Showcase (frames the upright racket head, shaft, frame decals & grip crisply!)
          dist = isPortrait ? 3.15 : 2.70;
          camY = 1.48;
          lookY = isPortrait ? 0.88 : 1.16;
        }
        if (!state.isDraggingShowroom && typeof state.shopSpinTarget === 'number') {
          state.shopSpinAngle = damp(state.shopSpinAngle || 0, state.shopSpinTarget, 9.5, rawDt);
          if (Math.abs((state.shopSpinAngle || 0) - state.shopSpinTarget) < 0.012) {
            state.shopSpinAngle = state.shopSpinTarget;
            state.shopSpinTarget = null;
          }
        } else if (!state.isDraggingShowroom && Math.abs(state.shopSpinVel || 0) > 0.001) {
          state.shopSpinAngle = (state.shopSpinAngle || 0) + state.shopSpinVel * rawDt;
          state.shopSpinVel *= Math.exp(-7.5 * rawDt);
        }
        // On the home stage, frame the character in the free space between the side panels.
        let stageShift = 0;
        if (isHomeStage) {
          const sr = document.getElementById('homeStage').getBoundingClientRect();
          stageShift = -((sr.left + sr.width / 2) / window.innerWidth * 2 - 1) * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * dist;
        }
        const camTargetX = focusCat === 'racket' ? (p1.x - 0.18) : p1.x + stageShift;
        camera.position.x = damp(camera.position.x, camTargetX, 8.0, rawDt);
        camera.position.y = damp(camera.position.y, camY, 8.0, rawDt);
        camera.position.z = damp(camera.position.z, p1.z + dist, 8.0, rawDt);
        camera.lookAt(camTargetX, lookY, p1.z);
        // Animate Championship Podium Rings, Floating Light Motes & Sweeping Overhead Spotlights!
        if (showroomPodium.visible && showroomPodium.userData) {
          const ud = showroomPodium.userData;
          if (ud.podArcGroupA) ud.podArcGroupA.rotation.y += rawDt * 0.55;
          if (ud.podArcGroupB) ud.podArcGroupB.rotation.y -= rawDt * 0.35;
          if (ud.motePoints && ud.moteSeeds) {
            const pa = ud.motePoints.geometry.attributes.position;
            const arr = pa.array;
            for (let mi = 0; mi < ud.moteSeeds.length; mi++) {
              const ms = ud.moteSeeds[mi];
              ms.ang += ms.spin * rawDt;
              let ny = arr[mi * 3 + 1] + ms.speedY * rawDt;
              if (ny > 2.65) ny = 0.08;
              arr[mi * 3] = Math.cos(ms.ang) * ms.rad;
              arr[mi * 3 + 1] = ny;
              arr[mi * 3 + 2] = Math.sin(ms.ang) * ms.rad;
            }
            pa.needsUpdate = true;
          }
        }
        if (lobbyArenaFX.visible && lobbySweepBeams.length) {
          const tBeam = now * 0.00055;
          for (let bi = 0; bi < lobbySweepBeams.length; bi++) {
            const sb = lobbySweepBeams[bi];
            sb.piv.rotation.z = sb.baseRz + Math.sin(tBeam + sb.phase) * 0.14;
          }
        }
      }
    } else {
      const isPortrait = window.innerWidth < window.innerHeight;
      if (state.mode === 'p2p' && (state.p2pRole === 'spectator' || state.p2pRole === 'spec_host')) {
        if (state.specCamMode === 'stand') {
          // VIP Front-Row Stand POV (looking straight out from your seated spectator character!)
          camera.position.set(0 + shakeX, 3.35 + shakeY, -12.1);
          camera.lookAt((shuttle.x || 0) * 0.35, 1.25, 0.4);
        } else if (state.specCamMode === 'wide') {
          // High Panoramic Court Broadcast
          camera.position.set(state.camX * 0.5 + shakeX, isPortrait ? 9.6 : 9.0 + shakeY, isPortrait ? 16.8 : 16.0);
          camera.lookAt(state.camX * 0.25, 0.7, 0);
        } else {
          // Default: Iconic BWF Side-Elevated TV Broadcast Camera (External Monitor Tournament Mode!)
          const tvZ = (shuttle.z || 0) * 0.16;
          camera.position.set((isPortrait ? 15.2 : 12.6) + shakeX, (isPortrait ? 8.2 : 6.7) + shakeY, tvZ);
          camera.lookAt(0, 1.15, tvZ * 0.85);
        }
      } else if (state.camMode === 'hero') {
        // Dramatic Close-Up Badminton Clash 3D Hero Camera (Big vivid characters, immersive court depth!)
        const baseZ = (isPortrait ? 11.8 : 11.4) + state.camZFollow - state.camZoom - (state.camNear || 0) * 1.5;
        const baseY = (isPortrait ? 5.9 : 5.5) + state.camZFollow * 0.25 + (state.camNear || 0) * 0.8;
        const lookY = isPortrait ? 1.05 : 1.12;
        const lookZ = -camSide * (isPortrait ? 1.55 : 1.75);
        camera.position.set(state.camX + shakeX, baseY + shakeY, camSide * baseZ);
        camera.lookAt(state.camX * 0.38, lookY, lookZ);
      } else {
        // Wide Panoramic Broadcast View
        const baseZ = (isPortrait ? 16.2 : 15.6) - state.camZoom;
        const baseY = isPortrait ? 9.2 : 8.6;
        const lookY = isPortrait ? 0.55 : 0.65;
        const lookZ = camSide * (isPortrait ? 0.15 : 0.25);
        camera.position.set(state.camX + shakeX, baseY + shakeY, camSide * baseZ);
        camera.lookAt(state.camX * 0.32, lookY, lookZ);
      }
    }

    updateDepthCues();
    update3DRibbonTrail();
    for (let i = courtScorchMarks.length - 1; i >= 0; i--) {
      const sm = courtScorchMarks[i];
      sm.life -= rawDt;
      if (sm.life <= 0) {
        scene.remove(sm.mesh); sm.mesh.geometry.dispose(); sm.mesh.material.dispose();
        courtScorchMarks.splice(i, 1);
      } else {
        sm.mesh.material.opacity = (sm.life / sm.maxLife) * 0.78;
      }
    }
    for (let i = storyScorePillars.length - 1; i >= 0; i--) {
      const sp = storyScorePillars[i];
      sp.life -= rawDt;
      if (sp.life <= 0) {
        disposeStoryPillar(sp);
        storyScorePillars.splice(i, 1);
        continue;
      }
      const t = 1 - (sp.life / sp.maxLife); // 0 -> 1
      const rise = Math.min(1, t / 0.14);
      const fade = t < 0.55 ? 1.0 : Math.max(0, 1 - (t - 0.55) / 0.45);
      const pulse = 1 + Math.sin(t * 26) * 0.08;
      const beamWidth = (0.35 + rise * 0.65) * (0.45 + fade * 0.55) * pulse;
      sp.coreBeam.scale.set(beamWidth, Math.max(0.05, rise), beamWidth);
      sp.coreMat.opacity = fade * 0.92;
      sp.auraBeam.scale.set(beamWidth * 1.15, Math.max(0.05, rise), beamWidth * 1.15);
      sp.auraMat.opacity = fade * 0.50;
      sp.auraBeam.rotation.y += rawDt * 2.4;

      const r1Scale = 0.45 + t * (sp.isGold ? 4.4 : 3.7);
      sp.ring1.scale.set(r1Scale, r1Scale, 1);
      sp.ring1Mat.opacity = Math.max(0, (1 - t * 1.25)) * 0.92;
      const r2Scale = 0.30 + Math.max(0, t - 0.08) * (sp.isGold ? 3.5 : 2.9);
      sp.ring2.scale.set(r2Scale, r2Scale, 1);
      sp.ring2Mat.opacity = Math.max(0, (1 - t * 1.15)) * 0.80;

      for (const sh of sp.shards) {
        const ang = sh.baseAngle + t * sh.spinSpeed * 1.4;
        const curR = sh.rad * (0.85 + t * 0.95);
        sh.mesh.position.x = Math.cos(ang) * curR;
        sh.mesh.position.z = Math.sin(ang) * curR;
        sh.mesh.position.y += sh.speedY * rawDt;
        sh.mesh.rotation.x += rawDt * 5.0;
        sh.mesh.rotation.y += rawDt * 6.5;
        sh.mat.opacity = fade * 0.95;
      }
      if (sp.crownGrp) {
        sp.crownGrp.position.y = 0.95 + t * 3.2;
        sp.crownGrp.rotation.y += rawDt * 3.8;
        const cs = (0.65 + rise * 0.55) * (0.65 + fade * 0.35);
        sp.crownGrp.scale.set(cs, cs, cs);
        sp.crownGrp.traverse((ch) => { if (ch.material) ch.material.opacity = fade * 0.95; });
      }
      if (sp.bolts.length) {
        for (let bi = 0; bi < sp.bolts.length; bi++) {
          sp.bolts[bi].line.rotation.y += rawDt * (bi % 2 === 0 ? 7.5 : -6.5);
          sp.bolts[bi].mat.opacity = fade * (Math.sin(t * 50 + bi * 2) > -0.2 ? 0.95 : 0.25);
        }
      }
    }
    const _tgt = state.winPoints;
    const _isTension = (state.p1Score >= _tgt - 1 || state.p2Score >= _tgt - 1);
    audio.updateAmbience(state.phase, _isTension, rawDt);
    // 8-Second Anti-Stall Serve Clock (unobtrusive radial countdown appears beside server from 5s -> 1s!)
    const showServeClk = (state.phase === 'serve' && state.mode !== 'practice' && !state.paused);
    if (showServeClk) {
      const isHostOrSolo = (state.mode !== 'p2p') || (state.p2pRole === 'host' || state.p2pRole === 'spec_host');
      if (isHostOrSolo) {
        state.serveClock = Math.max(0, (state.serveClock ?? 8.0) - rawDt);
        const secInt = Math.ceil(state.serveClock);
        if (secInt <= 3 && secInt > 0 && secInt < (state.serveWarnSec || 4)) {
          state.serveWarnSec = secInt;
          audio.playScore(false);
          triggerHaptic(secInt === 1 ? [18, 22, 26] : 14);
        }
        if (state.serveClock <= 0) {
          // Undue delay fault -> point & service over to opponent!
          const winnerId = state.server === 1 ? 2 : 1;
          state.phase = 'rally';
          awardPoint(winnerId, '⏱️ 서브 8초 초과! 실점 · 서브권 전환', false);
        }
      }
    }

    // Live Sweet-Spot Hit-Ready Visual Cue (landingRing turns bright emerald-gold & action buttons glow when hittable!)
    const localCtrlP = getLocalControlledPlayer();
    const isHitReady = (state.phase === 'rally' && shuttle.inPlay && canPlayerHitShuttle(localCtrlP) && evaluateShuttleReach(localCtrlP).hittable);
    if (landingRing && landingRing.visible) {
      if (isHitReady) {
        landingRing.material.color.setHex(0x4ade80);
        landingRing.material.opacity = 0.95;
      } else {
        landingRing.material.opacity = (typeof landingRing.userData.maskedOpacity === 'number')
          ? landingRing.userData.maskedOpacity
          : 0.74;
      }
    }
    if (state._lastHitReady !== isHitReady) {
      state._lastHitReady = isHitReady;
      if (!state._cachedShotBtns) state._cachedShotBtns = Array.from(document.querySelectorAll('.shot-pad-btn'));
      const glow = isHitReady ? '0 0 18px rgba(74, 222, 128, 0.85), inset 0 0 8px rgba(255,255,255,0.45)' : '';
      for (let bi = 0; bi < state._cachedShotBtns.length; bi++) state._cachedShotBtns[bi].style.boxShadow = glow;
    }

    const st1 = Math.round(p1.stamina), st2 = Math.round(p2.stamina);
    if (state._lastSt1 !== st1) {
      state._lastSt1 = st1;
      const sb1 = state._sb1El || (state._sb1El = document.getElementById('p1StaminaBar'));
      if (sb1) { sb1.style.width = `${st1}%`; sb1.style.background = st1 < 25 ? '#f43f5e' : (st1 < 50 ? '#f59e0b' : ''); }
    }
    if (state._lastSt2 !== st2) {
      state._lastSt2 = st2;
      const sb2 = state._sb2El || (state._sb2El = document.getElementById('p2StaminaBar'));
      if (sb2) { sb2.style.width = `${st2}%`; sb2.style.background = st2 < 25 ? '#f43f5e' : (st2 < 50 ? '#f59e0b' : ''); }
    }
  }

  if (window.innerWidth > 16 && window.innerHeight > 16 && (window.innerWidth !== _lastResizeW || window.innerHeight !== _lastResizeH)) {
    handleResize();
  }
  if (!Number.isFinite(camera.position.x) || !Number.isFinite(camera.position.y) || !Number.isFinite(camera.position.z)) {
    camera.position.set(0, 8.6, 15.6);
    camera.lookAt(0, 0.65, 0.25);
  }
  try {
    if (['standard','eco'].includes(state.gfxQuality) || _autoDprDown || isMobileViewport || !composer) renderer.render(scene, camera);
    else composer.render();
  } catch (renderErr) {
    if (!window._hcRenderErrShown) {
      window._hcRenderErrShown = true;
      console.error('Render error:', renderErr);
      if (p1?.customModel || p2?.customModel) {
        try { detachCustomGlbFromPlayer(p1); detachCustomGlbFromPlayer(p2); } catch (_) {}
      }
      try {
        showCallout('⚠️ 3D 렌더 복구: ' + (renderErr?.message || String(renderErr)).slice(0, 60), 'bg-rose-950/95 border-rose-400 text-rose-200');
      } catch (_) {}
    }
    try { renderer.render(scene, camera); } catch (_) {}
  }
  renderOverlayFX(rawDt);
}

// Fault-Isolated Boot Sequence: guarantees 3D canvas, HUD, coins, trophies & BGM ALWAYS initialize!
const _bootErrors = [];
function _safeBoot(step, fn) {
  try { fn(); } catch (err) {
    console.error(`[HighClear boot:${step}]`, err);
    _bootErrors.push(`${step}:${err?.message || err}`);
  }
}
// Boot-time Profile Restore & ?room=XXXX One-Tap Invite Auto-Join
_safeBoot('profile', () => {
  loadProfile();
  const online=window.currentUserData;
  if (online?.customNickname && online.nickname && online.nickname!=='플레이어') {
    if(userProfile.nickname) userProfile.nickname=online.nickname;
    else document.getElementById('nickModalInput').value=online.nickname;
  }
});
_safeBoot('racket', () => {
  if (userProfile.racketId && RACKETS[userProfile.racketId]) {
    selectedRacketId = userProfile.racketId;
    applyRacketToPlayer(p1, selectedRacketId);
    renderRacketSelector();
  }
});
_safeBoot('hand', () => selectHand(userProfile.handedness === 'left' ? 'left' : 'right'));
_safeBoot('char', () => selectCharacterPreset(normalizeCharId(userProfile.charId, userProfile.isFemale), true));
_safeBoot('avatars', () => loadDefaultHumanAvatars());
_safeBoot('diff', () => applyDiffSelection(userProfile.aiDiff || 'normal'));
_safeBoot('pts', () => applyPtsSelection(userProfile.winPoints || 11));
_safeBoot('audio', () => {
  audio.muted = Boolean(userProfile.muted);
  audio.setLevel(SOUND[userProfile.soundLevel] || 1);
  showSound();
  if (typeof audio.setBgmEnabled === 'function') audio.setBgmEnabled(Boolean(userProfile.bgmEnabled));
});
_safeBoot('bgmUI', () => updateBgmToggleUI());
_safeBoot('bgmSync', () => {
  if (typeof audio.syncBgm === 'function') audio.syncBgm(state.phase === 'menu');
});
const _unlockBgmOnGesture = () => {
  try { if (state.phase === 'menu' && typeof audio.unlockBgm === 'function') audio.unlockBgm(); } catch (_) {}
};
window.addEventListener('pointerdown', _unlockBgmOnGesture, { passive: true });
window.addEventListener('keydown', _unlockBgmOnGesture, { passive: true });
state.camMode = userProfile.camMode === 'wide' ? 'wide' : 'hero';
_safeBoot('gfx',()=>{hcPreferences();applyGraphicsQuality(userProfile.graphicsV3 ? userProfile.gfxQuality : (userProfile.gfxQuality==='eco'?'eco':'auto'));});
_safeBoot('resize', () => handleResize());
_safeBoot('cosmetics', () => applyCosmeticsToPlayer(p1));
_safeBoot('profileUI', () => refreshProfileUI());
_safeBoot('missionDot', () => updateMissionBadgeDot());

const nickModal = document.getElementById('nicknameModal');
const nickModalInput = document.getElementById('nickModalInput');
let pendingInviteRoom = null;
let pendingInviteSpectate = false;
const joinInviteRoomNow = (roomCode) => {
  if (!roomCode) return;
  state.mode = 'p2p';
  showLobbyScreen('p2p');
  const ji = document.getElementById('joinCodeInput');
  if (ji) ji.value = roomCode;
  const roleToJoin = pendingInviteSpectate ? 'spectator' : 'guest';
  pendingInviteSpectate = false;
  const enter=()=>{if(state.lobbyView==='p2p')initP2P(roleToJoin,roomCode)};
  setTimeout(()=>{
    const news=document.getElementById('hcNews');
    if(news?.open)news.addEventListener('close',enter,{once:true});else enter()
  },400);
};
document.getElementById('btnOpenGuideFromSettings').onclick = () => { audio.ensure(); startFirstMinute(); };

const confirmNick = () => {
  state.isCreatingChar = false;
  userProfile.charLocked = true;
  const _starterCid = normalizeCharId(userProfile.charId, userProfile.isFemale);
  userProfile.charId = _starterCid;
  if (!Array.isArray(userProfile.ownedChars) || !userProfile.ownedChars.length) userProfile.ownedChars = [_starterCid];
  if (!userProfile.ownedChars.includes(_starterCid)) userProfile.ownedChars.unshift(_starterCid);
  if (_draftSkinColor) userProfile.skinColor = _draftSkinColor;
  if (_draftHairColor) userProfile.hairColor = _draftHairColor;
  applyNickname(nickModalInput?.value || '플레이어');
  updateLockedCharBadge();
  nickModal?.classList.add('hidden');
  audio.ensure();
  if (mustLearn()) startFirstMinute();
  else if (joinPendingInvite()) return;
  else if (!userProfile.onboardingDone) {
    startFirstMinute();
  } else {
    document.getElementById('menuModal')?.classList.remove('hidden');
    showLobbyScreen('home');
  }
};
document.getElementById('btnConfirmNick').onclick = confirmNick;
nickModalInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmNick(); });
document.getElementById('btnSaveNick').onclick = () => {
  const val = document.getElementById('settingsNickInput')?.value || '';
  applyNickname(val);
  const btn = document.getElementById('btnSaveNick');
  if (btn) { btn.textContent = '완료!'; setTimeout(() => { btn.textContent = '저장'; }, 1200); }
};
const boardInput = document.getElementById('settingsBoardInput');
if (boardInput) boardInput.value = userProfile.boardBannerText || '';
updateArenaBoardBanner('', '#f59e0b');
const saveBoardBanner = () => {
  const val = (document.getElementById('settingsBoardInput')?.value || '').trim();
  userProfile.boardBannerText = val;
  saveProfile();
  updateArenaBoardBanner('', '#f59e0b');
  const btn = document.getElementById('btnSaveBoard');
  if (btn) { btn.textContent = '적용됨!'; setTimeout(() => { btn.textContent = '적용'; }, 1200); }
};
document.getElementById('btnSaveBoard')?.addEventListener('click', saveBoardBanner);
boardInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveBoardBanner(); });
function syncHapticUI() {
  const on = userProfile.hapticEnabled !== false;
  const bOn = document.getElementById('btnHapticOn');
  const bOff = document.getElementById('btnHapticOff');
  if (bOn) bOn.className = on ? 'py-1.5 rounded-lg text-[11px] font-black border bg-amber-500/25 border-amber-400 text-amber-200' : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
  if (bOff) bOff.className = !on ? 'py-1.5 rounded-lg text-[11px] font-black border bg-rose-500/25 border-rose-400 text-rose-200' : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
}
syncHapticUI();
document.getElementById('btnHapticOn')?.addEventListener('click', () => { userProfile.hapticEnabled = true; saveProfile(); syncHapticUI(); triggerHaptic(18); });
document.getElementById('btnHapticOff')?.addEventListener('click', () => { userProfile.hapticEnabled = false; saveProfile(); syncHapticUI(); });
function syncAssistUI() {
  const on = userProfile.smartAssist !== false;
  const bOn = document.getElementById('btnAssistOn');
  const bOff = document.getElementById('btnAssistOff');
  if (bOn) bOn.className = on ? 'py-1.5 rounded-lg text-[11px] font-black border bg-emerald-500/25 border-emerald-400 text-emerald-200' : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
  if (bOff) bOff.className = !on ? 'py-1.5 rounded-lg text-[11px] font-black border bg-rose-500/25 border-rose-400 text-rose-200' : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
}
syncAssistUI();
document.getElementById('btnAssistOn')?.addEventListener('click', () => { userProfile.smartAssist = true; saveProfile(); syncAssistUI(); });
document.getElementById('btnAssistOff')?.addEventListener('click', () => { userProfile.smartAssist = false; saveProfile(); syncAssistUI(); });
function syncJoyUI() {
  const isFixed = userProfile.fixedJoy === true;
  const bFl = document.getElementById('btnJoyFloat');
  const bFx = document.getElementById('btnJoyFixed');
  if (bFl) bFl.className = !isFixed ? 'py-1.5 rounded-lg text-[11px] font-black border bg-sky-500/25 border-sky-400 text-sky-200' : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
  if (bFx) bFx.className = isFixed ? 'py-1.5 rounded-lg text-[11px] font-black border bg-amber-500/25 border-amber-400 text-amber-200' : 'py-1.5 rounded-lg text-[11px] font-black border bg-slate-800 border-slate-700 text-slate-300';
}
syncJoyUI();
document.getElementById('btnJoyFloat')?.addEventListener('click', () => { userProfile.fixedJoy = false; saveProfile(); syncJoyUI(); });
document.getElementById('btnJoyFixed')?.addEventListener('click', () => { userProfile.fixedJoy = true; saveProfile(); syncJoyUI(); });
document.getElementById('homeTitlePill')?.addEventListener('click', () => { audio.ensure(); showLobbyScreen('missions'); });
document.getElementById('homeTrophyPill')?.addEventListener('click', () => { audio.ensure(); showLobbyScreen('settings'); });
renderTrophyCabinet();

const _urlParams = new URLSearchParams(window.location.search);
const urlRoom = _urlParams.get('room');
if (isRoomCode(urlRoom)) {
  pendingInviteRoom = urlRoom;
  pendingInviteSpectate = _urlParams.get('spectate') === '1';
  try { window.history.replaceState({}, '', window.location.pathname + (SCHOOL ? '?school' : '')); } catch (_) {}
}
if (userProfile.nickname) userProfile.charLocked = true;
updateLockedCharBadge();
_safeBoot('initialView', () => {
  if (!userProfile.nickname) {
    state.isCreatingChar = true;
    state.shopSpinAngle = 0;
    p1.x = 0; p1.z = 2.85; p1.root.position.set(0, 0, 2.85);
    setLobbyShowcaseAtmosphere(true);
  if (typeof showroomPodium !== 'undefined') { showroomPodium.visible = true; showroomPodium.position.set(0, 0, 2.85); }
    document.getElementById('menuModal')?.classList.add('hidden');
    document.getElementById('mainScoreboard')?.classList.add('hidden');
    document.getElementById('topRightHudBar')?.classList.add('hidden');
    if (typeof p2 !== 'undefined' && p2.root) { p2.root.visible = false; if (p2.groundRing) p2.groundRing.visible = false; }
    if (typeof shuttleMesh !== 'undefined' && shuttleMesh) shuttleMesh.visible = false;
    selectCharacterPreset(normalizeCharId(userProfile.charId, userProfile.isFemale), true);
    nickModal?.classList.remove('hidden');
  } else if (mustLearn()) {
    startFirstMinute();
  } else if (!joinPendingInvite()) {
    showLobbyScreen('home');
  }
});

// Swipe/Drag horizontally on open 3D stage to spin character 360° in Shop & Equipment Locker!
{
  const mm = document.getElementById('menuModal');
  let dragLastX = 0;
  const startDrag = (x, target) => {
    if (state.phase !== 'menu' || (state.lobbyView !== 'home' && state.lobbyView !== 'shop' && state.lobbyView !== 'equip' && !state.isCreatingChar)) return;
    if (target && target.closest('button, a, input, select, .glass, #homeLockedCharBadge')) return;
    state.isDraggingShowroom = true;
    state.shopSpinTarget = null;
    dragLastX = x;
  };
  const moveDrag = (x) => {
    if (!state.isDraggingShowroom) return;
    const delta = (x - dragLastX) * 0.028;
    state.shopSpinAngle = (state.shopSpinAngle || 0) + delta;
    state.shopSpinVel = Math.max(-14, Math.min(14, delta * 36));
    dragLastX = x;
  };
  const endDrag = () => { state.isDraggingShowroom = false; };
  mm?.addEventListener('pointerdown', (e) => startDrag(e.clientX, e.target));
  document.getElementById('nicknameModal')?.addEventListener('pointerdown', (e) => startDrag(e.clientX, e.target));
  window.addEventListener('pointermove', (e) => moveDrag(e.clientX));
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
}

userProfile.useGlbAvatar = false;

_safeBoot('resizeFinal', () => handleResize());
_safeBoot('hud', () => updateHud());
_safeBoot('profileUIFinal', () => refreshProfileUI());
_safeBoot('trophyFinal', () => renderTrophyCabinet());
_safeBoot('bgmUIFinal', () => updateBgmToggleUI());
if (_bootErrors.length) {
  const mb = document.getElementById('modelBadge');
  if (mb) mb.textContent = `⚠️ ${_bootErrors[0].slice(0, 56)}`;
}
requestAnimationFrame(animate);


// Tactile arcade UI button click SFX across Lobby, Shop, Equipment, Settings & HUD (skips in-match shot pad)
document.addEventListener('click', (e) => {
  const btn = e.target && e.target.closest ? e.target.closest('button, [role="button"], .cursor-pointer') : null;
  if (!btn || btn.disabled) return;
  if (btn.closest('#touchControls')) return;
  if (btn.id === 'btnMute') return;
  const id = btn.id || '';
  const txt = (btn.textContent || '').trim();
  const isBack = id.includes('Close') || txt.startsWith('←') || txt === '닫기' || txt === '취소';
  const isConfirm = btn.classList.contains('arcade-btn') || id.includes('Start') || id.includes('Play') || id.includes('Apply') || id.includes('Save') || txt.includes('장착') || txt.includes('구매');
  audio.playUiClick(isBack ? 'back' : (isConfirm ? 'confirm' : 'tap'));
}, true);
