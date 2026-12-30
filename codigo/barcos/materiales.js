import * as THREE from 'three';

function createTeakDeckTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Base warm golden-brown teak wood (USS Iowa style)
  ctx.fillStyle = '#8b5e3c';
  ctx.fillRect(0, 0, 512, 1024);

  // Individual wood planks with subtle color variation
  const plankW = 12;
  for (let x = 0; x < 512; x += plankW) {
    const shade = (Math.random() - 0.5) * 26;
    const r = Math.min(255, Math.max(0, 140 + shade));
    const g = Math.min(255, Math.max(0, 95 + shade * 0.8));
    const b = Math.min(255, Math.max(0, 58 + shade * 0.6));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, 0, plankW - 1, 1024);

    // Dark pitch caulking seam
    ctx.fillStyle = 'rgba(38, 24, 14, 0.55)';
    ctx.fillRect(x + plankW - 1, 0, 1.5, 1024);

    // Butt joints along the plank
    for (let y = (x * 17) % 90; y < 1024; y += 90 + (x % 35)) {
      ctx.fillRect(x, y, plankW, 1.5);
    }
  }

  // Subtle weathered salt/footpath variation
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,210,0.05)' : 'rgba(30,18,10,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 6, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createSteelPlateTexture(baseHex, isEnemy) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle steel hull plates & horizontal weld seams
  ctx.strokeStyle = isEnemy ? 'rgba(20,26,34,0.32)' : 'rgba(40,52,65,0.22)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    for (let x = (y % 128 === 0 ? 0 : 48); x < 512; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  // Subtle vertical salt/rust weathering streaks
  for (let i = 0; i < 65; i++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 440;
    const h = 30 + Math.random() * 90;
    ctx.fillStyle = Math.random() > 0.35 ? 'rgba(255,255,255,0.04)' : 'rgba(95,62,42,0.06)';
    ctx.fillRect(sx, sy, 3 + Math.random() * 4, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createFlightDeckTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#333b45';
  ctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 3, 3);
  }

  // Tire skid marks near landing zone
  ctx.fillStyle = 'rgba(15, 18, 22, 0.25)';
  ctx.fillRect(150, 620, 120, 260);

  // Perimeter safety lines
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 988);

  // Angled landing runway
  ctx.save();
  ctx.translate(220, 520);
  ctx.rotate(-0.14);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(-95, -450, 190, 880);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  ctx.moveTo(0, -430);
  ctx.lineTo(0, 410);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-88, -430);
  ctx.lineTo(-88, 410);
  ctx.moveTo(88, -430);
  ctx.lineTo(88, 410);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  for (let y = 210; y <= 330; y += 30) {
    ctx.beginPath();
    ctx.moveTo(-82, y);
    ctx.lineTo(82, y);
    ctx.stroke();
  }
  ctx.restore();

  // Bow catapult tracks
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(295, 60);
  ctx.lineTo(295, 390);
  ctx.moveTo(355, 70);
  ctx.lineTo(355, 400);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 76px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('78', 325, 165);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createHelipadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#333d4a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 115px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, 'rgba(235, 248, 255, 0.0)');
  grad.addColorStop(0.12, 'rgba(235, 248, 255, 0.72)');
  grad.addColorStop(0.45, 'rgba(215, 240, 255, 0.42)');
  grad.addColorStop(1.0, 'rgba(200, 235, 255, 0.0)');

  // V-shaped Kelvin wake foam
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(128, 10);
  ctx.lineTo(240, 490);
  ctx.lineTo(185, 500);
  ctx.lineTo(128, 110);
  ctx.lineTo(71, 500);
  ctx.lineTo(16, 490);
  ctx.closePath();
  ctx.fill();

  // Center propeller wash foam
  ctx.fillStyle = 'rgba(240, 250, 255, 0.5)';
  ctx.fillRect(114, 90, 28, 340);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShipMaterials(isEnemy = false) {
  const hullHex = isEnemy ? '#5a6674' : '#8596a6';
  const superHex = isEnemy ? '#697685' : '#9aaab8';
  const steelTex = createSteelPlateTexture(hullHex, isEnemy);
  const superTex = createSteelPlateTexture(superHex, isEnemy);

  return {
    hull: new THREE.MeshStandardMaterial({
      map: steelTex,
      roughness: 0.56,
      metalness: 0.34,
      envMapIntensity: 1.15,
    }),
    superstructure: new THREE.MeshStandardMaterial({
      map: superTex,
      roughness: 0.50,
      metalness: 0.30,
      envMapIntensity: 1.2,
    }),
    deck: new THREE.MeshStandardMaterial({
      color: isEnemy ? 0x3b4552 : 0x4b5866,
      roughness: 0.78,
      metalness: 0.2,
    }),
    teakDeck: new THREE.MeshStandardMaterial({
      map: createTeakDeckTexture(),
      roughness: 0.76,
      metalness: 0.06,
      envMapIntensity: 0.7,
    }),
    redHull: new THREE.MeshStandardMaterial({
      color: isEnemy ? 0x992626 : 0xb82d2d,
      roughness: 0.65,
      metalness: 0.14,
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0x343d48,
      roughness: 0.30,
      metalness: 0.80,
      envMapIntensity: 1.4,
    }),
    barrelSteel: new THREE.MeshStandardMaterial({
      color: 0x4b5664,
      roughness: 0.24,
      metalness: 0.88,
      envMapIntensity: 1.5,
    }),
    blastBag: new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.94,
      metalness: 0.04,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd4a24c,
      roughness: 0.25,
      metalness: 0.92,
      envMapIntensity: 1.5,
    }),
    radarPanel: new THREE.MeshStandardMaterial({
      color: 0xb0becb,
      roughness: 0.38,
      metalness: 0.45,
      envMapIntensity: 1.2,
    }),
    whiteRadome: new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      roughness: 0.30,
      metalness: 0.08,
      envMapIntensity: 1.1,
    }),
    bridgeGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0b1f33,
      roughness: 0.06,
      metalness: 0.2,
      reflectivity: 1.0,
      clearcoat: 1.0,
      envMapIntensity: 1.8,
    }),
    subBlack: new THREE.MeshStandardMaterial({
      color: isEnemy ? 0x202731 : 0x2a3442,
      roughness: 0.52,
      metalness: 0.32,
      envMapIntensity: 1.25,
    }),
    vlsHatch: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      metalness: 0.62,
    }),
    flightDeck: new THREE.MeshStandardMaterial({
      map: createFlightDeckTexture(),
      roughness: 0.80,
      metalness: 0.15,
    }),
    helipad: new THREE.MeshStandardMaterial({
      map: createHelipadTexture(),
      roughness: 0.80,
      metalness: 0.15,
    }),
    aircraft: new THREE.MeshStandardMaterial({
      color: 0xb4c2cf,
      roughness: 0.36,
      metalness: 0.58,
      envMapIntensity: 1.3,
    }),
    wake: new THREE.MeshBasicMaterial({
      map: createWakeTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
    navRed: new THREE.MeshBasicMaterial({ color: 0xff2a44 }),
    navGreen: new THREE.MeshBasicMaterial({ color: 0x22ff88 }),
    navWhite: new THREE.MeshBasicMaterial({ color: 0xfff8dc }),
  };
}
