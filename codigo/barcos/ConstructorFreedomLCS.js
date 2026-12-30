import * as THREE from 'three';
import { createWakeMaterial, createSelectionRing } from './shaderEstela.js';

/**
 * USS Freedom — Littoral Combat Ship (LCS) clase Freedom.
 * Portado del modelo de referencia del usuario. Se construye en el "marco del modelo"
 * (proa hacia +X) dentro de un grupo interno rotado para que la proa apunte a -Z,
 * que es la convención del resto del proyecto.
 */

const ANISO = 8;
const MODEL_LENGTH = 26.2;
let assets = null;

// ---------------------------------------------------------------------------
// Texturas PBR procedurales
// ---------------------------------------------------------------------------
function createHullPBRTextures() {
  const W = 2048, H = 1024;
  const cMap = document.createElement('canvas'); cMap.width = W; cMap.height = H;
  const ctx = cMap.getContext('2d');
  const cBump = document.createElement('canvas'); cBump.width = W; cBump.height = H;
  const bCtx = cBump.getContext('2d');
  const cRough = document.createElement('canvas'); cRough.width = W; cRough.height = H;
  const rCtx = cRough.getContext('2d');

  ctx.fillStyle = '#7e8893'; ctx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#a8a8a8'; rCtx.fillRect(0, 0, W, H);

  // Camuflaje geométrico tipo Dazzle
  ctx.fillStyle = '#cbd2d9';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(440, 0); ctx.lineTo(240, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(810, 0); ctx.lineTo(1260, 0); ctx.lineTo(1030, H); ctx.lineTo(630, H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1540, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 690); ctx.lineTo(1380, H); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#535c66';
  ctx.beginPath(); ctx.moveTo(410, 0); ctx.lineTo(840, 0); ctx.lineTo(660, H); ctx.lineTo(210, H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1250, 0); ctx.lineTo(1580, 0); ctx.lineTo(1370, H); ctx.lineTo(1020, H); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#181d23';
  ctx.beginPath();
  ctx.moveTo(310, H); ctx.quadraticCurveTo(430, 440, 680, 250);
  ctx.lineTo(875, 390); ctx.quadraticCurveTo(680, 680, 600, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1080, H); ctx.quadraticCurveTo(1210, 560, 1460, 450);
  ctx.lineTo(1650, 595); ctx.quadraticCurveTo(1450, 790, 1370, H);
  ctx.closePath(); ctx.fill();

  // Salitre cerca de la línea de flotación
  const waterGrad = ctx.createLinearGradient(0, H * 0.72, 0, H);
  waterGrad.addColorStop(0, 'rgba(30, 38, 46, 0.0)');
  waterGrad.addColorStop(1, 'rgba(18, 26, 34, 0.42)');
  ctx.fillStyle = waterGrad; ctx.fillRect(0, H * 0.72, W, H * 0.28);

  const roughGrad = rCtx.createLinearGradient(0, H * 0.7, 0, H);
  roughGrad.addColorStop(0, 'rgba(60, 60, 60, 0.0)');
  roughGrad.addColorStop(1, 'rgba(55, 55, 55, 0.65)');
  rCtx.fillStyle = roughGrad; rCtx.fillRect(0, H * 0.7, W, H * 0.3);

  // Paneles soldados y remaches
  for (let x = 0; x < W; x += 128) {
    ctx.strokeStyle = 'rgba(20, 26, 32, 0.14)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    bCtx.strokeStyle = 'rgba(40, 40, 40, 0.55)'; bCtx.lineWidth = 3;
    bCtx.beginPath(); bCtx.moveTo(x, 0); bCtx.lineTo(x, H); bCtx.stroke();
    bCtx.fillStyle = 'rgba(210, 210, 210, 0.45)';
    for (let y = 24; y < H; y += 48) {
      bCtx.beginPath(); bCtx.arc(x + 7, y, 2, 0, Math.PI * 2); bCtx.fill();
    }
  }
  for (let y = 0; y < H; y += 128) {
    ctx.strokeStyle = 'rgba(20, 26, 32, 0.12)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    bCtx.strokeStyle = 'rgba(45, 45, 45, 0.45)'; bCtx.lineWidth = 2.5;
    bCtx.beginPath(); bCtx.moveTo(0, y); bCtx.lineTo(W, y); bCtx.stroke();
  }

  [[420, 310, 56, 84], [910, 260, 48, 72], [1180, 350, 62, 92], [1610, 390, 54, 78]].forEach(([hx, hy, hw, hh]) => {
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.35)'; ctx.lineWidth = 3; ctx.strokeRect(hx, hy, hw, hh);
    bCtx.strokeStyle = '#303030'; bCtx.lineWidth = 4; bCtx.strokeRect(hx, hy, hw, hh);
  });

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBump);
  const roughnessMap = new THREE.CanvasTexture(cRough);
  [map, bumpMap, roughnessMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = ANISO;
  });
  return { map, bumpMap, roughnessMap };
}

function createForedeckPBR() {
  const size = 1024;
  const cMap = document.createElement('canvas'); cMap.width = size; cMap.height = size;
  const ctx = cMap.getContext('2d');
  const cBump = document.createElement('canvas'); cBump.width = size; cBump.height = size;
  const bCtx = cBump.getContext('2d');

  ctx.fillStyle = '#5a5854'; ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},0.038)`; ctx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = `rgba(${v},${v},${v},0.16)`; bCtx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(28, 26, 24, 0.35)'; ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBump);
  [map, bumpMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; });
  return { map, bumpMap };
}

function createHelipadTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#403e3b'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 16000; i++) {
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},0.045)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  ctx.fillStyle = 'rgba(210, 215, 220, 0.42)';
  for (let x = 192; x <= 832; x += 128) {
    for (let y = 192; y <= 832; y += 128) {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = '#eab308'; ctx.lineWidth = 20; ctx.strokeRect(48, 48, size - 96, size - 96);
  ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(48, 512); ctx.lineTo(205, 512);
  ctx.moveTo(819, 512); ctx.lineTo(976, 512);
  ctx.moveTo(512, 48); ctx.lineTo(512, 205);
  ctx.moveTo(512, 819); ctx.lineTo(512, 976);
  ctx.stroke();
  ctx.strokeStyle = '#eab308'; ctx.lineWidth = 24;
  ctx.beginPath(); ctx.arc(512, 512, 265, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(380, 348, 52, 328);
  ctx.fillRect(592, 348, 52, 328);
  ctx.fillRect(380, 484, 264, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = ANISO;
  return tex;
}

function getAssets() {
  if (assets) return assets;
  const hullPBR = createHullPBRTextures();
  const deckPBR = createForedeckPBR();

  assets = {
    hullMat: new THREE.MeshStandardMaterial({
      map: hullPBR.map,
      bumpMap: hullPBR.bumpMap,
      bumpScale: 0.035,
      roughnessMap: hullPBR.roughnessMap,
      roughness: 0.82,
      metalness: 0.25,
      side: THREE.DoubleSide,
    }),
    lightSuperMat: new THREE.MeshStandardMaterial({
      color: 0xbec6ce, bumpMap: hullPBR.bumpMap, bumpScale: 0.015, roughness: 0.56, metalness: 0.22,
    }),
    darkGrayMat: new THREE.MeshStandardMaterial({ color: 0x38414a, roughness: 0.62, metalness: 0.35 }),
    foredeckMat: new THREE.MeshStandardMaterial({
      map: deckPBR.map, bumpMap: deckPBR.bumpMap, bumpScale: 0.025, roughness: 0.9, metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    darkMetalMat: new THREE.MeshStandardMaterial({ color: 0x1c232b, roughness: 0.42, metalness: 0.72 }),
    whiteMat: new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.28, metalness: 0.12 }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0x09131c, roughness: 0.06, metalness: 0.9, reflectivity: 1.0, clearcoat: 1.0, clearcoatRoughness: 0.05,
    }),
    orangeRingMat: new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 }),
    railMat: new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.45, metalness: 0.6 }),
    netMat: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.35 }),
    helipadMat: new THREE.MeshStandardMaterial({ map: createHelipadTexture(), roughness: 0.92, metalness: 0.06 }),
    navRedMat: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    navGreenMat: new THREE.MeshBasicMaterial({ color: 0x34c759 }),
  };
  return assets;
}

// ---------------------------------------------------------------------------
// Geometría
// ---------------------------------------------------------------------------
function createTaperedBlock(wTop, dTop, wBot, dBot, height, material) {
  const geo = new THREE.CylinderGeometry(1, 1, height, 4, 1);
  geo.rotateY(Math.PI / 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const isTop = pos.getY(i) > 0;
    const sx = isTop ? wTop / Math.SQRT2 : wBot / Math.SQRT2;
    const sz = isTop ? dTop / Math.SQRT2 : dBot / Math.SQRT2;
    pos.setX(i, pos.getX(i) * sx);
    pos.setZ(i, pos.getZ(i) * sz);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createStealthHullGeometry() {
  const stations = [
    { x: -12.0, hwBot: 2.12, hwDeck: 1.98, yBot: -0.95, yDeck: 2.15 },
    { x: -7.8, hwBot: 2.38, hwDeck: 2.20, yBot: -1.00, yDeck: 2.22 },
    { x: -1.5, hwBot: 2.58, hwDeck: 2.35, yBot: -1.05, yDeck: 2.32 },
    { x: 4.5, hwBot: 2.28, hwDeck: 2.08, yBot: -1.00, yDeck: 2.42 },
    { x: 9.2, hwBot: 1.18, hwDeck: 1.28, yBot: -0.88, yDeck: 2.75 },
    { x: 12.6, hwBot: 0.24, hwDeck: 0.44, yBot: -0.55, yDeck: 3.08 },
    { x: 14.2, hwBot: 0.02, hwDeck: 0.04, yBot: 0.20, yDeck: 3.28 },
  ];
  const positions = [];
  const uvs = [];
  const indices = [];
  const ringSize = 4;

  for (const s of stations) {
    const u = (s.x + 12.0) / 26.2;
    positions.push(s.x, s.yBot, -s.hwBot); uvs.push(u, 0);
    positions.push(s.x, s.yDeck, -s.hwDeck); uvs.push(u, 1);
    positions.push(s.x, s.yDeck, s.hwDeck); uvs.push(u, 1);
    positions.push(s.x, s.yBot, s.hwBot); uvs.push(u, 0);
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * ringSize;
    const b = (i + 1) * ringSize;
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    indices.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
  }
  indices.push(0, 3, 2, 0, 2, 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Orienta una barra (eje largo = X) entre dos puntos sin usar lookAt (que trabaja en espacio mundo). */
function placeBarBetween(mesh, p1, p2, yOffset = 0) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y, dz = p2.z - p1.z;
  const h = Math.hypot(dx, dz);
  mesh.position.set((p1.x + p2.x) / 2, (p1.y + p2.y) / 2 + yOffset, (p1.z + p2.z) / 2);
  mesh.rotation.order = 'YZX';
  mesh.rotation.y = -Math.atan2(dz, dx);
  mesh.rotation.z = Math.atan2(dy, h);
}

// ---------------------------------------------------------------------------
// Constructor principal
// ---------------------------------------------------------------------------
export function buildFreedomLCSModel(spec) {
  const A = getAssets();
  const group = new THREE.Group();

  const ship = new THREE.Group(); // marco del modelo: proa en +X
  ship.rotation.y = Math.PI / 2;  // +X -> -Z (convención del proyecto)
  ship.scale.setScalar(spec.length / MODEL_LENGTH);
  group.add(ship);

  // Casco furtivo con tumblehome
  const hull = new THREE.Mesh(createStealthHullGeometry(), A.hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  ship.add(hull);

  // Cubierta de proa elevada
  const foredeckShape = new THREE.Shape();
  foredeckShape.moveTo(4.1, -2.02);
  foredeckShape.lineTo(9.0, -1.22);
  foredeckShape.lineTo(13.8, 0);
  foredeckShape.lineTo(9.0, 1.22);
  foredeckShape.lineTo(4.1, 2.02);
  foredeckShape.closePath();
  const foredeckGeo = new THREE.ShapeGeometry(foredeckShape);
  foredeckGeo.rotateX(Math.PI / 2);
  const foredeck = new THREE.Mesh(foredeckGeo, A.foredeckMat);
  foredeck.position.y = 2.52;
  foredeck.rotation.z = 0.068;
  foredeck.receiveShadow = true;
  ship.add(foredeck);

  // Bolardos de proa
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.28, 10);
  [[11.2, 3.04, -0.35], [11.2, 3.04, 0.35], [9.4, 2.86, -0.95], [9.4, 2.86, 0.95]].forEach(([x, y, z]) => {
    const b = new THREE.Mesh(bollardGeo, A.darkMetalMat);
    b.position.set(x, y, z);
    b.castShadow = true;
    ship.add(b);
  });

  // Barandas de proa con postes
  const bowRailPts = [
    new THREE.Vector3(4.3, 2.52, -1.96),
    new THREE.Vector3(9.0, 2.79, -1.18),
    new THREE.Vector3(13.8, 3.24, 0),
    new THREE.Vector3(9.0, 2.79, 1.18),
    new THREE.Vector3(4.3, 2.52, 1.96),
  ];
  const postGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.38, 6);
  for (let i = 0; i < bowRailPts.length - 1; i++) {
    const p1 = bowRailPts[i], p2 = bowRailPts[i + 1];
    const rail = new THREE.Mesh(new THREE.BoxGeometry(p1.distanceTo(p2), 0.035, 0.035), A.railMat);
    placeBarBetween(rail, p1, p2, 0.36);
    ship.add(rail);
    for (let k = 0; k <= 5; k++) {
      const pt = new THREE.Vector3().lerpVectors(p1, p2, k / 5);
      const post = new THREE.Mesh(postGeo, A.railMat);
      post.position.copy(pt).add(new THREE.Vector3(0, 0.19, 0));
      ship.add(post);
    }
  }

  // Superestructura piramidal
  const superBase = createTaperedBlock(8.9, 3.25, 11.2, 4.3, 2.45, A.hullMat);
  superBase.position.set(-1.7, 3.5, 0);
  ship.add(superBase);

  const bridgeBlock = createTaperedBlock(4.0, 2.4, 5.4, 3.25, 1.9, A.lightSuperMat);
  bridgeBlock.position.set(1.35, 5.5, 0);
  ship.add(bridgeBlock);

  [-1.48, 1.48].forEach((z) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 0.72), A.lightSuperMat);
    wing.position.set(2.15, 5.55, z);
    wing.castShadow = true;
    ship.add(wing);
  });

  // Hangar de popa
  const hangarBlock = createTaperedBlock(3.2, 3.05, 4.1, 3.8, 2.15, A.lightSuperMat);
  hangarBlock.position.set(-5.5, 3.35, 0);
  ship.add(hangarBlock);
  const hangarDoor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 2.25), A.darkMetalMat);
  hangarDoor.position.set(-7.42, 3.0, 0);
  ship.add(hangarDoor);

  // Chimeneas laterales con rejillas
  [-1.38, 1.38].forEach((z) => {
    const exhaust = createTaperedBlock(1.4, 0.55, 1.75, 0.72, 0.65, A.darkGrayMat);
    exhaust.position.set(-2.3, 4.95, z);
    ship.add(exhaust);
    const grate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.42), A.darkMetalMat);
    grate.position.set(-2.3, 5.26, z);
    ship.add(grate);
  });

  // Ventanas del puente con parteluces
  function addBridgeWindows(width, height, x, y, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, height, width), A.glassMat));
    const mullions = Math.max(2, Math.floor(width / 0.28));
    for (let i = 0; i <= mullions; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, height + 0.04, 0.045), A.lightSuperMat);
      bar.position.z = -width / 2 + (width / mullions) * i;
      g.add(bar);
    }
    ship.add(g);
  }
  addBridgeWindows(2.35, 0.44, 3.58, 5.72, 0, 0);
  addBridgeWindows(1.75, 0.40, 2.22, 5.72, -1.36, Math.PI / 2);
  addBridgeWindows(1.75, 0.40, 2.22, 5.72, 1.36, Math.PI / 2);
  addBridgeWindows(2.55, 0.30, 3.38, 4.52, 0, 0);

  // Nichos laterales con RHIB y salvavidas
  [-1.98, 1.98].forEach((zSide) => {
    const alcove = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 0.28), A.darkMetalMat);
    alcove.position.set(-2.35, 3.2, zSide);
    ship.add(alcove);
    const boat = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.15, 6, 10), A.darkGrayMat);
    boat.rotation.z = Math.PI / 2;
    boat.position.set(-2.35, 3.12, zSide * 0.96);
    ship.add(boat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), A.orangeRingMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(1.85, 3.4, zSide * 1.01);
    ship.add(ring);
  });

  // Mástil principal, radar, antenas y luces
  const mastGroup = new THREE.Group();
  mastGroup.position.set(0.38, 6.42, 0);
  ship.add(mastGroup);
  const mastBase = createTaperedBlock(1.2, 1.2, 2.0, 1.95, 1.15, A.lightSuperMat);
  mastBase.position.y = 0.56;
  mastGroup.add(mastBase);
  const mastSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 5.8, 6), A.darkGrayMat);
  mastSpire.position.y = 3.5;
  mastSpire.castShadow = true;
  mastGroup.add(mastSpire);
  const yardArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 2.95), A.darkMetalMat);
  yardArm1.position.y = 3.85;
  const yardArm2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.95), A.darkMetalMat);
  yardArm2.position.y = 4.9;
  mastGroup.add(yardArm1, yardArm2);

  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.85), A.whiteMat);
  radarBar.position.y = 5.65;
  mastGroup.add(radarBar);

  const whipGeo = new THREE.CylinderGeometry(0.012, 0.022, 2.6, 6);
  [[-0.25, 1.35, -0.14], [0.25, 1.35, 0.14], [-0.4, -1.35, -0.1]].forEach(([x, z, tilt]) => {
    const whip = new THREE.Mesh(whipGeo, A.darkMetalMat);
    whip.position.set(x, 2.4, z);
    whip.rotation.x = tilt;
    mastGroup.add(whip);
  });

  const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), A.navRedMat);
  navRed.position.set(0.28, 4.0, -1.45);
  const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), A.navGreenMat);
  navGreen.position.set(0.28, 4.0, 1.45);
  mastGroup.add(navRed, navGreen);

  // Domos SATCOM
  const domeGeo = new THREE.SphereGeometry(0.38, 18, 18);
  const pedGeo = new THREE.CylinderGeometry(0.18, 0.25, 0.45, 12);
  [[2.2, 6.5, -0.84], [2.2, 6.5, 0.84], [-0.95, 6.5, -0.98], [-0.95, 6.5, 0.98]].forEach(([x, y, z]) => {
    const ped = new THREE.Mesh(pedGeo, A.whiteMat);
    ped.position.set(x, y, z);
    const dome = new THREE.Mesh(domeGeo, A.whiteMat);
    dome.position.set(x, y + 0.38, z);
    dome.castShadow = true;
    ship.add(ped, dome);
  });

  // SeaRAM sobre el hangar (punto de lanzamiento de misiles)
  const searamGroup = new THREE.Group();
  searamGroup.position.set(-5.35, 4.58, 0);
  ship.add(searamGroup);
  const searamPed = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.42, 10), A.lightSuperMat);
  const searamPod = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.56), A.whiteMat);
  searamPod.position.set(0.05, 0.44, 0);
  searamPod.rotation.z = 0.26;
  searamPod.castShadow = true;
  const searamFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.52), A.darkMetalMat);
  searamFront.position.set(-0.32, 0.35, 0);
  searamFront.rotation.z = 0.26;
  searamGroup.add(searamPed, searamPod, searamFront);
  const vlsPoint = new THREE.Object3D();
  vlsPoint.position.set(0, 0.9, 0);
  searamGroup.add(vlsPoint);

  // Cañón Mk 110 de 57mm (torreta articulada compatible con ShipEntity)
  const turretGroup = new THREE.Group();
  turretGroup.position.set(6.35, 2.58, 0);
  ship.add(turretGroup);
  const turretBody = createTaperedBlock(0.78, 0.75, 1.42, 1.2, 0.92, A.whiteMat);
  turretBody.position.y = 0.46;
  turretGroup.add(turretBody);

  const aligner = new THREE.Group();   // local -Z -> +X del modelo (proa)
  aligner.rotation.y = -Math.PI / 2;
  aligner.position.y = 0.66;
  turretGroup.add(aligner);
  const barrelPivot = new THREE.Group();
  barrelPivot.position.z = -0.25;
  aligner.add(barrelPivot);
  const barrelAssembly = new THREE.Group();
  barrelPivot.add(barrelAssembly);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 2.05, 10), A.darkMetalMat);
  barrel.rotation.x = -Math.PI / 2;
  barrel.position.z = -1.02;
  barrel.castShadow = true;
  barrelAssembly.add(barrel);
  const muzzle = new THREE.Object3D();
  muzzle.position.z = -2.1;
  barrelAssembly.add(muzzle);

  const turret = {
    group: turretGroup,
    barrelPivot,
    barrelMeshes: [barrelAssembly],
    muzzlePoints: [muzzle],
    recoilOffset: 0,
  };

  // Helipuerto de popa y barandas
  const helipad = new THREE.Mesh(new THREE.PlaneGeometry(4.65, 3.85), A.helipadMat);
  helipad.rotation.x = -Math.PI / 2;
  helipad.position.set(-9.65, 2.24, 0);
  helipad.receiveShadow = true;
  ship.add(helipad);
  const sternRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 3.95), A.netMat);
  sternRail.position.set(-11.98, 2.38, 0);
  ship.add(sternRail);
  [-1.96, 1.96].forEach((z) => {
    const sRail = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.34, 0.05), A.netMat);
    sRail.position.set(-9.65, 2.38, z);
    ship.add(sRail);
  });

  // Estela en V animada
  const wakeMat = createWakeMaterial({ freqX: 16, freqY: 8, speed: 3.8, maxAlpha: 0.85 });
  const sternWake = new THREE.Mesh(new THREE.PlaneGeometry(34, 6.2), wakeMat);
  sternWake.rotation.x = -Math.PI / 2;
  sternWake.position.set(-28.0, 0.18, 0);
  ship.add(sternWake);
  const sideWakeGeo = new THREE.PlaneGeometry(28, 1.85);
  const wakeL = new THREE.Mesh(sideWakeGeo, wakeMat);
  wakeL.rotation.x = -Math.PI / 2;
  wakeL.rotation.z = 0.092;
  wakeL.position.set(-0.2, 0.16, -2.65);
  const wakeR = new THREE.Mesh(sideWakeGeo, wakeMat);
  wakeR.rotation.x = -Math.PI / 2;
  wakeR.rotation.z = -0.092;
  wakeR.position.set(-0.2, 0.16, 2.65);
  ship.add(wakeL, wakeR);

  // Rocío marino en proa y popa
  const particleCount = 260;
  const pPositions = new Float32Array(particleCount * 3);
  const pData = [];
  for (let i = 0; i < particleCount; i++) {
    pData.push({
      isBow: i < 120,
      side: Math.random() > 0.5 ? 1 : -1,
      life: Math.random(),
      speed: 0.35 + Math.random() * 0.45,
    });
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const sprayMat = new THREE.PointsMaterial({
    color: 0xeef6ff, size: 0.32, transparent: true, opacity: 0.55, depthWrite: false,
  });
  const spray = new THREE.Points(sprayGeo, sprayMat);
  spray.frustumCulled = false;
  ship.add(spray);

  const selectionRing = createSelectionRing(spec.length * 0.58);
  group.add(selectionRing);

  function tick(dt, entity) {
    wakeMat.uniforms.uTime.value += dt;
    const intensity = entity ? 0.6 + Math.min(entity.speed / Math.max(1, entity.spec.maxSpeed), 1) * 0.8 : 1.0;
    const pos = sprayGeo.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      const d = pData[i];
      d.life += dt * d.speed * (0.7 + intensity * 0.4);
      if (d.life > 1.0) d.life = 0.0;
      if (d.isBow) {
        pos[i * 3 + 0] = 13.6 - d.life * 6.5;
        pos[i * 3 + 1] = 0.15 + Math.sin(d.life * Math.PI) * 0.95 * intensity;
        pos[i * 3 + 2] = d.side * (0.25 + d.life * 2.35);
      } else {
        pos[i * 3 + 0] = -12.0 - d.life * 18.0;
        pos[i * 3 + 1] = 0.1 + Math.sin(d.life * Math.PI) * 0.45;
        pos[i * 3 + 2] = d.side * (0.5 + d.life * 2.8);
      }
    }
    sprayGeo.attributes.position.needsUpdate = true;
  }

  return {
    group,
    turrets: [turret],
    radars: [radarBar],
    vlsPoints: [vlsPoint],
    torpPoints: [],
    heliSlots: [],
    selectionRing,
    tick,
  };
}
