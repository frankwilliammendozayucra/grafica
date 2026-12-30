import * as THREE from 'three';
import { createWakeMaterial, createSelectionRing } from './shaderEstela.js';

/**
 * Mega Portacontenedores (ULCV) — portado del modelo de referencia del usuario.
 * Se construye con la proa en +X dentro de un grupo interno rotado (proa -> -Z).
 */

const ANISO = 8;
const MODEL_LENGTH = 66.8;
let assets = null;

function createHullPBR() {
  const W = 2048, H = 512;
  const cMap = document.createElement('canvas'); cMap.width = W; cMap.height = H;
  const ctx = cMap.getContext('2d');
  const cRough = document.createElement('canvas'); cRough.width = W; cRough.height = H;
  const rCtx = cRough.getContext('2d');

  // Obra muerta negra carbón / obra viva rojo-naranja
  ctx.fillStyle = '#1b2229'; ctx.fillRect(0, 0, W, H * 0.68);
  ctx.fillStyle = '#d9381e'; ctx.fillRect(0, H * 0.68, W, H * 0.32);
  ctx.fillStyle = 'rgba(240, 244, 248, 0.85)'; ctx.fillRect(0, H * 0.672, W, 5);

  rCtx.fillStyle = '#999999'; rCtx.fillRect(0, 0, W, H);

  // Marcas de roce, salitre y raspones en proa
  for (let i = 0; i < 110; i++) {
    const x = Math.random() * W;
    const w = 2 + Math.random() * 6;
    const len = 60 + Math.random() * 190;
    const alpha = 0.04 + Math.random() * 0.09;
    ctx.fillStyle = Math.random() > 0.45 ? `rgba(170, 185, 198, ${alpha})` : `rgba(10, 12, 16, ${alpha * 1.4})`;
    ctx.fillRect(x, Math.random() * 80, w, len);
    if (x > W * 0.68 && x < W * 0.92 && Math.random() > 0.35) {
      ctx.fillStyle = `rgba(130, 145, 160, ${alpha * 1.8})`;
      ctx.save();
      ctx.translate(x, H * 0.25 + Math.random() * 140);
      ctx.rotate(-0.42);
      ctx.fillRect(0, 0, 5 + Math.random() * 8, 90 + Math.random() * 110);
      ctx.restore();
    }
  }

  const rustGrad = ctx.createLinearGradient(0, H * 0.58, 0, H * 0.68);
  rustGrad.addColorStop(0, 'rgba(138, 62, 32, 0.0)');
  rustGrad.addColorStop(1, 'rgba(138, 62, 32, 0.28)');
  ctx.fillStyle = rustGrad; ctx.fillRect(0, H * 0.58, W, H * 0.10);

  // Símbolos de hélices de proa y marcas de calado
  ctx.strokeStyle = 'rgba(245, 248, 252, 0.9)'; ctx.lineWidth = 4;
  [0.84, 0.865, 0.89].forEach((p) => {
    const cx = W * p, cy = H * 0.60;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 8); ctx.stroke();
  });
  ctx.fillStyle = 'rgba(245, 248, 252, 0.9)';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('14M', W * 0.92, H * 0.64);
  ctx.fillText('12M', W * 0.92, H * 0.72);
  ctx.fillText('10M', W * 0.92, H * 0.80);

  const rGrad = rCtx.createLinearGradient(0, H * 0.60, 0, H * 0.92);
  rGrad.addColorStop(0, 'rgba(40,40,40,0.0)');
  rGrad.addColorStop(1, 'rgba(40,40,40,0.65)');
  rCtx.fillStyle = rGrad; rCtx.fillRect(0, H * 0.60, W, H * 0.35);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(cRough);
  [map, roughnessMap].forEach((t) => { t.anisotropy = ANISO; });
  return { map, roughnessMap };
}

function createContainerPBR() {
  const W = 512, H = 256;
  const cMap = document.createElement('canvas'); cMap.width = W; cMap.height = H;
  const ctx = cMap.getContext('2d');
  const cBump = document.createElement('canvas'); cBump.width = W; cBump.height = H;
  const bCtx = cBump.getContext('2d');

  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, W, H);
  for (let x = 16; x < W - 16; x += 16) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'; ctx.fillRect(x, 14, 6, H - 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)'; ctx.fillRect(x + 6, 14, 3, H - 28);
    bCtx.fillStyle = '#383838'; bCtx.fillRect(x, 14, 6, H - 28);
    bCtx.fillStyle = '#d4d4d4'; bCtx.fillRect(x + 6, 14, 6, H - 28);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)'; ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillRect(34, 32, 86, 12);
  ctx.fillRect(34, 52, 54, 8);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBump);
  [map, bumpMap].forEach((t) => { t.anisotropy = ANISO; });
  return { map, bumpMap };
}

function getAssets() {
  if (assets) return assets;
  const hullPBR = createHullPBR();
  const contPBR = createContainerPBR();
  assets = {
    hullMat: new THREE.MeshStandardMaterial({
      map: hullPBR.map, roughnessMap: hullPBR.roughnessMap, roughness: 0.72, metalness: 0.28,
      side: THREE.DoubleSide,
    }),
    whiteMat: new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.38, metalness: 0.12 }),
    darkMetalMat: new THREE.MeshStandardMaterial({ color: 0x1e252d, roughness: 0.45, metalness: 0.65 }),
    rustSteelMat: new THREE.MeshStandardMaterial({ color: 0x5c3629, roughness: 0.85, metalness: 0.3 }),
    glassMat: new THREE.MeshPhysicalMaterial({ color: 0x0b1724, roughness: 0.08, metalness: 0.9, clearcoat: 1.0 }),
    bulbMat: new THREE.MeshStandardMaterial({ color: 0xdf3a1f, roughness: 0.48, metalness: 0.22 }),
    funnelMat: new THREE.MeshStandardMaterial({ color: 0x1d4e78, roughness: 0.5 }),
    contMat: new THREE.MeshStandardMaterial({
      map: contPBR.map, bumpMap: contPBR.bumpMap, bumpScale: 0.045, roughness: 0.62, metalness: 0.24,
    }),
    cableMat: new THREE.LineBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.65 }),
    navWhiteMat: new THREE.MeshBasicMaterial({ color: 0xfff8dc }),
  };
  return assets;
}

function createCargoHullGeometry() {
  const stations = [
    { x: -32.0, hwBot: 4.9, hwMid: 5.5, hwDeck: 5.5, yBot: -2.2, yDeck: 3.8 },
    { x: -24.0, hwBot: 5.6, hwMid: 6.1, hwDeck: 6.1, yBot: -2.2, yDeck: 3.8 },
    { x: -10.0, hwBot: 5.8, hwMid: 6.2, hwDeck: 6.2, yBot: -2.2, yDeck: 3.8 },
    { x: 6.0, hwBot: 5.8, hwMid: 6.2, hwDeck: 6.2, yBot: -2.2, yDeck: 3.8 },
    { x: 18.0, hwBot: 5.1, hwMid: 5.8, hwDeck: 6.1, yBot: -2.2, yDeck: 4.0 },
    { x: 26.0, hwBot: 2.8, hwMid: 4.0, hwDeck: 5.3, yBot: -2.0, yDeck: 4.5 },
    { x: 31.0, hwBot: 0.9, hwMid: 2.1, hwDeck: 3.9, yBot: -1.7, yDeck: 5.1 },
    { x: 33.8, hwBot: 0.12, hwMid: 0.45, hwDeck: 1.4, yBot: -0.9, yDeck: 5.5 },
    { x: 34.8, hwBot: 0.04, hwMid: 0.08, hwDeck: 0.15, yBot: 0.6, yDeck: 5.65 },
  ];
  const positions = [];
  const uvs = [];
  const indices = [];
  const ringSize = 6;

  for (const s of stations) {
    const u = (s.x + 32.0) / 66.8;
    positions.push(s.x, s.yBot, -s.hwBot); uvs.push(u, 0.0);
    positions.push(s.x, 0.0, -s.hwMid); uvs.push(u, 0.34);
    positions.push(s.x, s.yDeck, -s.hwDeck); uvs.push(u, 1.0);
    positions.push(s.x, s.yDeck, s.hwDeck); uvs.push(u, 1.0);
    positions.push(s.x, 0.0, s.hwMid); uvs.push(u, 0.34);
    positions.push(s.x, s.yBot, s.hwBot); uvs.push(u, 0.0);
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * ringSize;
    const b = (i + 1) * ringSize;
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    indices.push(a + 3, a + 4, b + 4, a + 3, b + 4, b + 3);
    indices.push(a + 4, a + 5, b + 5, a + 4, b + 5, b + 4);
    indices.push(a + 5, a + 0, b + 0, a + 5, b + 0, b + 5);
  }
  indices.push(0, 5, 4, 0, 4, 1, 1, 4, 3, 1, 3, 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildContainerShipModel(spec) {
  const A = getAssets();
  const group = new THREE.Group();

  const ship = new THREE.Group();
  ship.rotation.y = Math.PI / 2;
  ship.scale.setScalar(spec.length / MODEL_LENGTH);
  group.add(ship);

  // Casco con proa acampanada
  const hull = new THREE.Mesh(createCargoHullGeometry(), A.hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  ship.add(hull);

  // Bulbo de proa rojo semisumergido
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(1.18, 5.2, 12, 20), A.bulbMat);
  bulb.rotation.z = Math.PI / 2;
  bulb.scale.set(0.85, 1.0, 1.15);
  bulb.position.set(32.9, -0.45, 0);
  bulb.castShadow = true;
  ship.add(bulb);

  // Rompeolas blanco
  const breakwater = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.5, 9.8), A.whiteMat);
  breakwater.position.set(24.4, 5.15, 0);
  breakwater.rotation.z = 0.24;
  breakwater.castShadow = true;
  breakwater.receiveShadow = true;
  ship.add(breakwater);

  // Contenedores con InstancedMesh
  const containerColors = [0xd14b27, 0xa63124, 0x1d5f94, 0x118f5b, 0xf1f5f9, 0x1e6c73, 0xc28a38, 0x6b3a2c];
  const contW = 3.25, contH = 1.08, contD = 1.14;
  const contGeo = new THREE.BoxGeometry(contW, contH, contD);

  const placements = [];
  const bays = [-28, -24.4, -20.8, -17.2, -13.6, -10.0, -6.4, -2.8, 4.6, 8.2, 11.8, 15.4, 19.0, 22.0];
  bays.forEach((bx, bayIdx) => {
    const isBowBay = bx > 18;
    const maxRows = isBowBay ? 7 : 9;
    const maxTiers = isBowBay ? 6 : 8;
    const halfRows = (maxRows - 1) / 2;
    for (let r = 0; r < maxRows; r++) {
      const z = (r - halfRows) * (contD + 0.08);
      const edgeDrop = Math.abs(r - halfRows) > 3.2 ? 1 : 0;
      const tiers = Math.max(4, maxTiers - edgeDrop - ((bayIdx + r) % 3 === 0 ? 1 : 0));
      const groupColIdx = (bayIdx * 3 + r * 2) % containerColors.length;
      for (let t = 0; t < tiers; t++) {
        const y = 3.85 + contH * 0.5 + t * (contH + 0.03);
        const colorHex = Math.random() > 0.32
          ? containerColors[groupColIdx]
          : containerColors[Math.floor(Math.random() * containerColors.length)];
        placements.push({ x: bx, y, z, color: colorHex });
      }
    }
  });

  const containers = new THREE.InstancedMesh(contGeo, A.contMat, placements.length);
  containers.castShadow = true;
  containers.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.updateMatrix();
    containers.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(p.color);
    tmpColor.offsetHSL(0, 0, (Math.random() - 0.5) * 0.06);
    containers.setColorAt(idx, tmpColor);
  });
  containers.instanceMatrix.needsUpdate = true;
  containers.instanceColor.needsUpdate = true;
  ship.add(containers);

  // Puentes de trincaje
  const rackGeo = new THREE.BoxGeometry(0.18, 4.4, 10.6);
  [-19.0, -11.8, -4.6, 6.4, 13.6].forEach((x) => {
    const rack = new THREE.Mesh(rackGeo, A.rustSteelMat);
    rack.position.set(x, 6.0, 0);
    ship.add(rack);
  });

  // Superestructura blanca con alerones
  const superGroup = new THREE.Group();
  superGroup.position.set(0.85, 3.8, 0);
  ship.add(superGroup);
  const lowerTower = new THREE.Mesh(new THREE.BoxGeometry(3.5, 9.6, 10.4), A.whiteMat);
  lowerTower.position.y = 4.8;
  lowerTower.castShadow = true;
  lowerTower.receiveShadow = true;
  superGroup.add(lowerTower);
  for (let floor = 1; floor <= 5; floor++) {
    const wStrip = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.35, 9.2), A.glassMat);
    wStrip.position.y = 1.6 + floor * 1.35;
    superGroup.add(wStrip);
  }
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.85, 13.8), A.whiteMat);
  bridgeDeck.position.y = 10.5;
  bridgeDeck.castShadow = true;
  superGroup.add(bridgeDeck);
  const bridgeWindows = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.65, 13.3), A.glassMat);
  bridgeWindows.position.y = 10.72;
  superGroup.add(bridgeWindows);

  const mainMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 4.2, 8), A.whiteMat);
  mainMast.position.set(0, 13.5, 0);
  superGroup.add(mainMast);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 2.2), A.whiteMat);
  radarBar.position.set(0, 15.2, 0);
  superGroup.add(radarBar);

  const domeGeo = new THREE.SphereGeometry(0.45, 14, 14);
  [-3.2, 3.2].forEach((z) => {
    const dome = new THREE.Mesh(domeGeo, A.whiteMat);
    dome.position.set(0, 11.85, z);
    superGroup.add(dome);
  });

  // Chimenea
  const funnel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 4.2), A.funnelMat);
  funnel.position.set(-14.5, 11.8, 0);
  funnel.castShadow = true;
  const funnelCap = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.9, 4.25), A.darkMetalMat);
  funnelCap.position.set(-14.5, 14.5, 0);
  ship.add(funnel, funnelCap);

  // Mástil de proa con crucetas, luz y tensores
  const bowMast = new THREE.Group();
  bowMast.position.set(27.2, 4.9, 0);
  ship.add(bowMast);
  const bmPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 9.6, 8), A.whiteMat);
  bmPole.position.y = 4.8;
  bmPole.castShadow = true;
  bowMast.add(bmPole);
  [4.2, 6.2, 8.0].forEach((h) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 3.2 - h * 0.18), A.whiteMat);
    cross.position.y = h;
    bowMast.add(cross);
  });
  const bowNav = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), A.navWhiteMat);
  bowNav.position.y = 9.75;
  bowMast.add(bowNav);

  [
    [new THREE.Vector3(27.2, 13.0, 0), new THREE.Vector3(34.2, 5.7, 0)],
    [new THREE.Vector3(27.2, 11.2, 0), new THREE.Vector3(31.5, 5.2, -3.5)],
    [new THREE.Vector3(27.2, 11.2, 0), new THREE.Vector3(31.5, 5.2, 3.5)],
  ].forEach(([p1, p2]) => {
    ship.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), A.cableMat));
  });

  // Cabrestantes de proa
  const winchGeo = new THREE.BoxGeometry(1.1, 0.65, 1.4);
  [[29.6, 5.15, -1.6], [29.6, 5.15, 1.6], [31.5, 5.4, 0]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(winchGeo, A.darkMetalMat);
    w.position.set(x, y, z);
    ship.add(w);
  });

  // Estela de popa y espuma de proa
  const wakeMat = createWakeMaterial({ freqX: 20, freqY: 6, speed: 2.8, maxAlpha: 0.7 });
  const sternWake = new THREE.Mesh(new THREE.PlaneGeometry(42, 12.5), wakeMat);
  sternWake.rotation.x = -Math.PI / 2;
  sternWake.position.set(-51.0, 0.14, 0);
  const bowFoam = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.2), wakeMat);
  bowFoam.rotation.x = -Math.PI / 2;
  bowFoam.position.set(30.5, 0.18, 0);
  ship.add(sternWake, bowFoam);

  const selectionRing = createSelectionRing(spec.length * 0.58);
  group.add(selectionRing);

  return {
    group,
    turrets: [],
    radars: [radarBar],
    vlsPoints: [],
    torpPoints: [],
    heliSlots: [],
    selectionRing,
    tick: (dt) => { wakeMat.uniforms.uTime.value += dt; },
  };
}
