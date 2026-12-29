import * as THREE from 'three';

/**
 * Torreta naval de alta precisión inspirada en el USS Iowa (BB-61) y torretas modernas:
 * Barbeta blindada, coraza con frente inclinado, troneras oscuras, fuelles (blast bags),
 * cañones cónicos en 2 etapas con extractor de gases, freno de boca y telémetros ópticos.
 */
export function createMainTurret({
  barrels = 1,
  scale = 1.0,
  stealth = false,
  materials,
}) {
  const turretGroup = new THREE.Group();
  turretGroup.name = 'TurretGroup';

  // Barbeta blindada
  const barbette = new THREE.Mesh(
    new THREE.CylinderGeometry(0.96 * scale, 1.08 * scale, 0.44 * scale, 18),
    materials.hull
  );
  barbette.position.y = 0.22 * scale;
  barbette.castShadow = true;
  barbette.receiveShadow = true;
  turretGroup.add(barbette);

  // Coraza principal de la torreta
  const houseWidth = (barrels === 3 ? 2.35 : barrels === 2 ? 1.72 : 1.32) * scale;
  const houseHeight = 0.94 * scale;
  const houseLen = (barrels === 3 ? 2.75 : 2.15) * scale;

  const housingGeo = stealth
    ? new THREE.CylinderGeometry(houseWidth * 0.48, houseWidth * 0.74, houseHeight, 6)
    : new THREE.BoxGeometry(houseWidth, houseHeight, houseLen);
  const housing = new THREE.Mesh(housingGeo, materials.superstructure);
  housing.position.set(0, 0.44 * scale + houseHeight * 0.5, 0.14 * scale);
  housing.castShadow = true;
  housing.receiveShadow = true;
  turretGroup.add(housing);

  // Placa frontal blindada inclinada (faceplate)
  if (!stealth) {
    const faceplate = new THREE.Mesh(
      new THREE.BoxGeometry(houseWidth * 0.96, houseHeight * 0.96, 0.24 * scale),
      materials.superstructure
    );
    faceplate.position.set(0, 0.44 * scale + houseHeight * 0.48, -houseLen * 0.48 + 0.12 * scale);
    faceplate.rotation.x = 0.24;
    faceplate.castShadow = true;
    turretGroup.add(faceplate);
  }

  // Escotilla superior blindada y cúpulas de observación
  const hatch = new THREE.Mesh(
    new THREE.BoxGeometry(houseWidth * 0.56, 0.14 * scale, houseLen * 0.52),
    materials.gunmetal
  );
  hatch.position.set(0, 0.44 * scale + houseHeight + 0.06 * scale, 0.28 * scale);
  turretGroup.add(hatch);

  // Telémetros ópticos laterales (rangefinder ears como en el Iowa)
  const opticBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13 * scale, 0.13 * scale, houseWidth * 1.32, 12),
    materials.gunmetal
  );
  opticBar.rotation.z = Math.PI / 2;
  opticBar.position.set(0, 0.44 * scale + houseHeight * 0.76, 0.42 * scale);
  turretGroup.add(opticBar);

  // Pivote de elevación de cañones (rotación en X)
  const barrelPivot = new THREE.Group();
  barrelPivot.name = 'BarrelPivot';
  barrelPivot.position.set(0, 0.44 * scale + houseHeight * 0.52, -houseLen * 0.36);
  turretGroup.add(barrelPivot);

  const barrelMeshes = [];
  const muzzlePoints = [];
  const barrelLength = (barrels === 3 ? 4.85 : barrels === 2 ? 3.75 : 3.25) * scale;
  const spacing = (barrels === 3 ? 0.58 : 0.48) * scale;

  for (let i = 0; i < barrels; i++) {
    const xOffset = (i - (barrels - 1) / 2) * spacing;
    const barrelAssembly = new THREE.Group();
    barrelAssembly.position.set(xOffset, 0, 0);

    // Tronera oscura empotrada en la placa frontal
    const portSlot = new THREE.Mesh(
      new THREE.BoxGeometry(0.32 * scale, 0.46 * scale, 0.26 * scale),
      materials.blastBag
    );
    portSlot.position.set(0, 0.02 * scale, -0.05 * scale);
    barrelAssembly.add(portSlot);

    // Fuelle protector (blast bag)
    const bag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 0.54 * scale, 12),
      materials.blastBag
    );
    bag.rotation.x = Math.PI / 2;
    bag.position.z = -0.22 * scale;
    barrelAssembly.add(bag);

    // Camisa de retroceso gruesa (recoil jacket)
    const jacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155 * scale, 0.175 * scale, barrelLength * 0.34, 14),
      materials.gunmetal
    );
    jacket.rotation.x = Math.PI / 2;
    jacket.position.z = -barrelLength * 0.2 - 0.2 * scale;
    jacket.castShadow = true;
    barrelAssembly.add(jacket);

    // Tubo principal cónico largo de acero pulido
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085 * scale, 0.138 * scale, barrelLength, 14),
      materials.barrelSteel
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.z = -barrelLength * 0.5 - 0.16 * scale;
    tube.castShadow = true;
    barrelAssembly.add(tube);

    // Extractor de gases
    const extractor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145 * scale, 0.145 * scale, 0.52 * scale, 12),
      materials.gunmetal
    );
    extractor.rotation.x = Math.PI / 2;
    extractor.position.z = -barrelLength * 0.56;
    barrelAssembly.add(extractor);

    // Anillo / freno de boca
    const brake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115 * scale, 0.105 * scale, 0.26 * scale, 12),
      materials.gunmetal
    );
    brake.rotation.x = Math.PI / 2;
    brake.position.z = -barrelLength - 0.16 * scale;
    barrelAssembly.add(brake);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, -barrelLength - 0.32 * scale);
    barrelAssembly.add(muzzle);

    barrelPivot.add(barrelAssembly);
    barrelMeshes.push(barrelAssembly);
    muzzlePoints.push(muzzle);
  }

  return {
    group: turretGroup,
    barrelPivot,
    barrelMeshes,
    muzzlePoints,
    recoilOffset: 0,
    targetYaw: 0,
    targetPitch: 0.12,
  };
}

/**
 * Torreta secundaria doble de 127mm (5"/38) para los costados del Acorazado Iowa
 */
export function createSecondaryDualTurret(materials, scale = 0.65) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.15 * scale, 0.85 * scale, 1.35 * scale),
    materials.superstructure
  );
  box.position.y = 0.42 * scale;
  box.castShadow = true;
  g.add(box);

  for (const ox of [-0.22 * scale, 0.22 * scale]) {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * scale, 0.08 * scale, 1.8 * scale, 8),
      materials.barrelSteel
    );
    tube.rotation.x = Math.PI / 2 - 0.15;
    tube.position.set(ox, 0.55 * scale, -1.1 * scale);
    g.add(tube);
  }
  return g;
}

/**
 * Lanzador Blindado de Misiles Tomahawk (ABL) como en el USS Iowa modernizado
 */
export function createArmoredBoxLauncher(materials, scale = 1.0) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1 * scale, 0.25 * scale, 1.4 * scale), materials.gunmetal);
  base.position.y = 0.12 * scale;
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.0 * scale, 0.72 * scale, 1.45 * scale), materials.superstructure);
  box.position.set(0, 0.62 * scale, 0);
  box.rotation.x = 0.42;
  box.castShadow = true;
  g.add(base, box);
  return g;
}

/**
 * Cadenas de ancla y cabrestantes en proa (detalle icónico de la foto del USS Iowa)
 */
export function createBowAnchorChains(materials, length = 5.5) {
  const g = new THREE.Group();
  for (const x of [-0.55, 0.55]) {
    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, length, 6),
      materials.gunmetal
    );
    chain.rotation.x = Math.PI / 2;
    chain.position.set(x, 0.08, 0);
    g.add(chain);

    const capstan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.36, 10),
      materials.gunmetal
    );
    capstan.position.set(x, 0.2, length * 0.42);
    g.add(capstan);
  }
  // Mástil de proa (jackstaff)
  const jackstaff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.05, 2.2, 6),
    materials.superstructure
  );
  jackstaff.position.set(0, 1.1, -length * 0.52);
  g.add(jackstaff);
  return g;
}

/**
 * Sistema de Defensa Cercana CIWS (Phalanx) con domo blanco y cañón Gatling
 */
export function createCIWS(materials, scale = 1.0) {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45 * scale, 0.52 * scale, 0.35 * scale, 12),
    materials.hull
  );
  base.position.y = 0.18 * scale;
  group.add(base);

  const dome = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32 * scale, 0.52 * scale, 8, 12),
    materials.whiteRadome
  );
  dome.position.y = 0.78 * scale;
  dome.castShadow = true;
  group.add(dome);

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.24 * scale, 0.42 * scale, 10),
    materials.gunmetal
  );
  drum.rotation.x = Math.PI / 2;
  drum.position.set(0, 0.42 * scale, -0.3 * scale);
  group.add(drum);

  const gatling = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065 * scale, 0.08 * scale, 0.95 * scale, 8),
    materials.barrelSteel
  );
  gatling.rotation.x = Math.PI / 2;
  gatling.position.set(0, 0.52 * scale, -0.78 * scale);
  group.add(gatling);

  return group;
}

/**
 * Banco de Celdas de Lanzamiento Vertical VLS Mk 41
 */
export function createVLSBank(rows, cols, materials, cellSize = 0.42) {
  const group = new THREE.Group();
  const width = cols * cellSize + 0.3;
  const length = rows * cellSize + 0.3;

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.24, length),
    materials.gunmetal
  );
  frame.position.y = 0.12;
  group.add(frame);

  const launchPoints = [];
  const hatchGeo = new THREE.BoxGeometry(cellSize * 0.78, 0.08, cellSize * 0.78);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hatch = new THREE.Mesh(hatchGeo, materials.vlsHatch);
      const x = (c - (cols - 1) / 2) * cellSize;
      const z = (r - (rows - 1) / 2) * cellSize;
      hatch.position.set(x, 0.26, z);
      group.add(hatch);

      if ((r + c) % 2 === 0) {
        const pt = new THREE.Object3D();
        pt.position.set(x, 0.35, z);
        group.add(pt);
        launchPoints.push(pt);
      }
    }
  }

  return { group, launchPoints };
}

/**
 * Lanzador Triple de Torpedos Mk 32
 */
export function createTorpedoLauncher(materials, scale = 1.0) {
  const group = new THREE.Group();
  const tubeGeo = new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 1.35 * scale, 10);
  const offsets = [
    [-0.12 * scale, 0.12 * scale],
    [0.12 * scale, 0.12 * scale],
    [0, 0.32 * scale],
  ];

  for (const [ox, oy] of offsets) {
    const tube = new THREE.Mesh(tubeGeo, materials.gunmetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(ox, oy, 0);
    group.add(tube);
  }
  return group;
}

/**
 * Mástil de celosía (lattice mast) con crucetas, radar rotativo y luces de navegación
 */
export function createRadarMast(height, materials) {
  const group = new THREE.Group();

  // Trípode estructural de celosía
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.28, height, 8),
    materials.gunmetal
  );
  pole.position.y = height * 0.5;
  pole.castShadow = true;
  group.add(pole);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.09, height * 0.72, 6),
      materials.gunmetal
    );
    strut.position.set(side * 0.42, height * 0.34, 0.25);
    strut.rotation.z = side * 0.18;
    strut.rotation.x = -0.1;
    group.add(strut);
  }

  // Doble cruceta de antenas
  const yard1 = new THREE.Mesh(new THREE.BoxGeometry(height * 0.65, 0.1, 0.12), materials.gunmetal);
  yard1.position.y = height * 0.58;
  const yard2 = new THREE.Mesh(new THREE.BoxGeometry(height * 0.42, 0.08, 0.1), materials.gunmetal);
  yard2.position.y = height * 0.78;
  group.add(yard1, yard2);

  // Luces de navegación
  const lightGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const portLight = new THREE.Mesh(lightGeo, materials.navRed);
  portLight.position.set(-height * 0.32, height * 0.58, 0);
  const stbdLight = new THREE.Mesh(lightGeo, materials.navGreen);
  stbdLight.position.set(height * 0.32, height * 0.58, 0);
  const topLight = new THREE.Mesh(lightGeo, materials.navWhite);
  topLight.position.set(0, height + 0.15, 0);
  group.add(portLight, stbdLight, topLight);

  // Radar rotativo principal (SPS-49 estilo antena de rejilla)
  const radarPivot = new THREE.Group();
  radarPivot.position.y = height * 0.88;
  const dish = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 0.42, 0.16),
    materials.radarPanel
  );
  radarPivot.add(dish);
  group.add(radarPivot);

  return { group, radarPivot };
}

/**
 * Estela de espuma blanca (Kelvin Wake) en la línea de flotación
 */
export function createKelvinWake(length, beam, materials) {
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(beam * 2.4, length * 1.45),
    materials.wake
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.12, length * 0.38);
  return wake;
}

/**
 * Caza embarcado (F-35C / F/A-18)
 */
export function createCarrierAircraft(materials) {
  const jet = new THREE.Group();
  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.35, 6), materials.aircraft);
  fuselage.rotation.x = -Math.PI / 2;
  fuselage.position.y = 0.25;
  jet.add(fuselage);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.74), materials.aircraft);
  wings.position.set(0, 0.22, 0.25);
  jet.add(wings);

  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.36), materials.aircraft);
  tailL.position.set(-0.22, 0.38, 0.86);
  tailL.rotation.z = 0.25;
  const tailR = tailL.clone();
  tailR.position.x = 0.22;
  tailR.rotation.z = -0.25;
  jet.add(tailL, tailR);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), materials.bridgeGlass);
  canopy.scale.set(0.8, 0.65, 1.8);
  canopy.position.set(0, 0.36, -0.35);
  jet.add(canopy);

  return jet;
}

/**
 * Helicóptero naval (MH-60R Seahawk)
 */
export function createNavalHelicopter(materials) {
  const heli = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 1.48), materials.aircraft);
  body.position.y = 0.32;
  heli.add(body);

  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 1.15), materials.aircraft);
  boom.position.set(0, 0.36, 1.15);
  heli.add(boom);

  const rotor = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.03, 0.12), materials.gunmetal);
  rotor.position.set(0, 0.62, -0.05);
  const rotor2 = rotor.clone();
  rotor2.rotation.y = Math.PI / 2;
  heli.add(rotor, rotor2);

  return heli;
}

/**
 * Domo satelital SATCOM (esfera blanca geodésica en superestructuras modernas)
 */
export function createSatcomDome(materials, scale = 1.0) {
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 0.35 * scale, 10), materials.hull);
  ped.position.y = 0.18 * scale;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36 * scale, 12, 10), materials.whiteRadome);
  dome.position.y = 0.54 * scale;
  dome.castShadow = true;
  g.add(ped, dome);
  return g;
}

/**
 * Lanzador oblicuo cuádruple de misiles antibuque (Harpoon / NSM)
 */
export function createHarpoonCanisters(materials, scale = 1.0) {
  const g = new THREE.Group();
  const tubeGeo = new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 1.55 * scale, 8);
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(tubeGeo, materials.superstructure);
    t.position.set((i - 1.5) * 0.24 * scale, 0.52 * scale, 0);
    t.rotation.x = Math.PI * 0.32;
    t.castShadow = true;
    g.add(t);
  }
  return g;
}

/**
 * Bote salvavidas / lancha RHIB en pescantes laterales
 */
export function createLifeboat(materials, scale = 1.0) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.24 * scale, 0.95 * scale, 6, 10), materials.whiteRadome);
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0.25 * scale;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.22 * scale, 0.55 * scale), materials.gunmetal);
  canopy.position.set(0, 0.42 * scale, -0.1 * scale);
  g.add(hull, canopy);
  return g;
}

/**
 * Grúa de cubierta naval
 */
export function createDeckCrane(materials, scale = 1.0) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.28 * scale, 0.9 * scale, 8), materials.superstructure);
  base.position.y = 0.45 * scale;
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.16 * scale, 0.18 * scale, 2.8 * scale), materials.superstructure);
  boom.position.set(0, 1.35 * scale, -1.1 * scale);
  boom.rotation.x = 0.38;
  g.add(base, boom);
  return g;
}
