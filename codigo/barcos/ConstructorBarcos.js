import * as THREE from 'three';
import {
  createMainTurret,
  createSecondaryDualTurret,
  createArmoredBoxLauncher,
  createBowAnchorChains,
  createCIWS,
  createVLSBank,
  createTorpedoLauncher,
  createRadarMast,
  createKelvinWake,
  createCarrierAircraft,
  createNavalHelicopter,
  createSatcomDome,
  createHarpoonCanisters,
  createLifeboat,
  createDeckCrane,
} from './SistemasArmas.js';
import { buildContainerShipModel } from './ConstructorPortacontenedores.js';
import { buildFreedomLCSModel } from './ConstructorFreedomLCS.js';

function createHullShape(length, beam) {
  const halfL = length * 0.5;
  const halfW = beam * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, -halfL);
  shape.quadraticCurveTo(halfW * 0.72, -halfL * 0.55, halfW, -halfL * 0.08);
  shape.lineTo(halfW * 0.94, halfL * 0.82);
  shape.lineTo(halfW * 0.68, halfL);
  shape.lineTo(-halfW * 0.68, halfL);
  shape.lineTo(-halfW * 0.94, halfL * 0.82);
  shape.lineTo(-halfW, -halfL * 0.08);
  shape.quadraticCurveTo(-halfW * 0.72, -halfL * 0.55, 0, -halfL);
  return shape;
}

/**
 * Construye casco naval con proa afilada, obra viva roja y cubierta superior opcional de teca
 */
function createWarshipHull(length, beam, height, materials, useTeakDeck = false) {
  const hullGroup = new THREE.Group();
  const shape = createHullShape(length, beam);

  // Obra muerta (gris naval)
  const upperGeo = new THREE.ExtrudeGeometry(shape, {
    depth: height * 0.72,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  upperGeo.rotateX(Math.PI / 2);
  const upperMesh = new THREE.Mesh(upperGeo, materials.hull);
  upperMesh.position.y = height * 0.64;
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  hullGroup.add(upperMesh);

  // Obra viva roja brillante en línea de flotación (como en la lámina de referencia)
  const lowerGeo = new THREE.ExtrudeGeometry(shape, {
    depth: height * 0.48,
    bevelEnabled: false,
  });
  lowerGeo.rotateX(Math.PI / 2);
  const lowerMesh = new THREE.Mesh(lowerGeo, materials.redHull);
  lowerMesh.position.y = -height * 0.02;
  lowerMesh.scale.set(0.985, 1, 0.99);
  hullGroup.add(lowerMesh);

  // Cubierta superior de madera de teca (para USS Iowa BB-61) o cubierta acero
  const deckGeo = new THREE.ShapeGeometry(shape);
  deckGeo.rotateX(Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, useTeakDeck ? materials.teakDeck : materials.deck);
  deckMesh.position.y = height * 0.64 + 0.18;
  deckMesh.scale.set(0.96, 1, 0.97);
  deckMesh.receiveShadow = true;
  hullGroup.add(deckMesh);

  return hullGroup;
}

function addBridgeWindows(parent, width, height, y, z, materials) {
  const win = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.18),
    materials.bridgeGlass
  );
  win.position.set(0, y, z);
  parent.add(win);
}

function createSelectionRing(radius, isEnemy) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.92, radius * 1.03, 48),
    new THREE.MeshBasicMaterial({
      color: isEnemy ? 0xfacc15 : 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.28;
  ring.visible = false;
  return ring;
}

export function buildWarshipModel(spec, isEnemy, materials) {
  if (spec.type === 'ULCS') {
    return buildContainerShipModel(spec, isEnemy, materials);
  }
  if (spec.type === 'LCS') {
    return buildFreedomLCSModel(spec, isEnemy, materials);
  }

  const group = new THREE.Group();
  const turrets = [];
  const radars = [];
  const vlsPoints = [];
  const torpPoints = [];
  const heliSlots = [];

  const { type, length, beam, draft } = spec;

  if (type === 'SSN' || type === 'SSBN') {
    // SUBMARINO NUCLEAR (SSN ataque / SSBN estratégico con joroba dorsal de misiles)
    const bodyLen = length * 0.72;
    const radius = beam * 0.5;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.84, bodyLen, 22),
      materials.subBlack
    );
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.3;
    body.castShadow = true;
    group.add(body);

    const lowerStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.98, radius * 0.82, bodyLen * 0.96, 18, 1, false, Math.PI * 0.6, Math.PI * 0.8),
      materials.redHull
    );
    lowerStripe.rotation.x = Math.PI / 2;
    lowerStripe.position.y = 0.28;
    group.add(lowerStripe);

    const bow = new THREE.Mesh(new THREE.SphereGeometry(radius, 22, 16), materials.subBlack);
    bow.scale.set(1, 0.95, 1.95);
    bow.position.set(0, 0.3, -bodyLen * 0.5);
    group.add(bow);

    const stern = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.84, length * 0.28, 18), materials.subBlack);
    stern.rotation.x = Math.PI / 2;
    stern.position.set(0, 0.3, bodyLen * 0.5 + length * 0.14);
    group.add(stern);

    // Hélice de bronce en popa
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.12, 0.32, 7), materials.brass);
    prop.rotation.x = Math.PI / 2;
    prop.position.set(0, 0.3, length * 0.52);
    group.add(prop);

    // Vela aerodinámica (conning tower) + 3 periscopios/mástiles
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.4, 4.0), materials.subBlack);
    sail.position.set(0, 1.95, -2.4);
    sail.castShadow = true;
    group.add(sail);

    const divePlanes = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 0.88), materials.subBlack);
    divePlanes.position.set(0, 2.3, -2.5);
    group.add(divePlanes);

    for (const [px, ph, pz] of [[0.14, 2.0, -3.1], [-0.14, 1.55, -2.4], [0, 1.35, -1.7]]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, ph, 8), materials.gunmetal);
      m.position.set(px, 3.1 + ph * 0.5, pz);
      group.add(m);
    }

    const finV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 1.25), materials.subBlack);
    finV.position.set(0, 0.38, length * 0.44);
    const finH = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 1.1), materials.subBlack);
    finH.position.set(0, 0.3, length * 0.44);
    group.add(finV, finH);

    const vlsPt = new THREE.Object3D();
    vlsPt.position.set(0, 1.6, 2.0);
    const torpPt = new THREE.Object3D();
    torpPt.position.set(0, 0.15, -length * 0.55);
    group.add(vlsPt, torpPt);
    vlsPoints.push(vlsPt);
    torpPoints.push(torpPt);

    if (type === 'SSBN') {
      // Joroba dorsal de misiles balísticos (turtleback) + 16 escotillas
      const hump = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 0.68, 0.75, length * 0.38),
        materials.subBlack
      );
      hump.position.set(0, radius * 0.92, 2.2);
      hump.castShadow = true;
      group.add(hump);

      const hatchGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10);
      for (let r = 0; r < 6; r++) {
        for (const side of [-0.45, 0.45]) {
          const h = new THREE.Mesh(hatchGeo, materials.gunmetal);
          h.position.set(side, radius * 0.92 + 0.38, -0.6 + r * 1.12);
          group.add(h);
        }
      }
    }
  } else {
    // BUQUES DE SUPERFICIE
    const useTeak = type === 'BB';
    const hull = createWarshipHull(length, beam, draft, materials, useTeak);
    group.add(hull);
    const deckY = draft * 0.64 + 0.14;

    // Estela espumosa blanca (Kelvin wake)
    const wake = createKelvinWake(length, beam, materials);
    group.add(wake);

    if (type === 'CVN') {
      // PORTAAVIONES NUCLEAR (referencia lámina 115 + Gerald R. Ford)
      const deckMesh = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 1.2, 0.45, length * 0.98),
        materials.flightDeck
      );
      deckMesh.position.set(0, deckY + 1.35, 0);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      group.add(deckMesh);

      const hangarBox = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 0.9, 1.45, length * 0.88),
        materials.hull
      );
      hangarBox.position.set(0, deckY + 0.55, 0.4);
      group.add(hangarBox);

      // Elevadores laterales de aeronaves (como en la lámina de referencia)
      for (const ez of [-7, 7]) {
        const elev = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 4.4), materials.deck);
        elev.position.set(beam * 0.64, deckY + 1.35, ez);
        group.add(elev);
      }

      // Isla multinivel a estribor
      const island = new THREE.Group();
      island.position.set(beam * 0.44, deckY + 1.55, 5.5);
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.2, 7.6), materials.superstructure);
      tier1.position.y = 1.1;
      tier1.castShadow = true;
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 5.2), materials.superstructure);
      tier2.position.set(0, 3.1, -0.5);
      tier2.castShadow = true;
      island.add(tier1, tier2);
      addBridgeWindows(island, 1.85, 0.5, 3.45, -3.12, materials);
      const mast = createRadarMast(4.8, materials);
      mast.group.position.set(0, 4.0, 0.4);
      island.add(mast.group);
      radars.push(mast.radarPivot);
      group.add(island);

      // 8 Cazas F-35C estacionados
      const jetCoords = [
        [-3.8, -14, 0.3], [-3.9, -8.5, 0.35], [-3.9, -3, 0.35], [-3.7, 3, 0.3],
        [-3.5, 11, 0.2], [3.3, -15, -0.2], [3.4, -9, -0.25], [3.2, 14, -0.35],
      ];
      for (const [jx, jz, jrot] of jetCoords) {
        const jet = createCarrierAircraft(materials);
        jet.position.set(jx, deckY + 1.6, jz);
        jet.rotation.y = jrot;
        group.add(jet);
      }

      const ciws1 = createCIWS(materials, 0.95);
      ciws1.position.set(-beam * 0.58, deckY + 1.25, -length * 0.36);
      const ciws2 = createCIWS(materials, 0.95);
      ciws2.position.set(beam * 0.58, deckY + 1.25, length * 0.38);
      const crane = createDeckCrane(materials, 1.15);
      crane.position.set(beam * 0.45, deckY + 1.6, 12.5);
      const sat1 = createSatcomDome(materials, 1.1);
      sat1.position.set(beam * 0.44, deckY + 4.9, 2.2);
      const sat2 = createSatcomDome(materials, 0.9);
      sat2.position.set(beam * 0.44, deckY + 3.8, 8.6);
      group.add(ciws1, ciws2, crane, sat1, sat2);

      const t1 = createMainTurret({ barrels: 1, scale: 0.72, stealth: true, materials });
      t1.group.position.set(-beam * 0.54, deckY + 1.25, -length * 0.22);
      const t2 = createMainTurret({ barrels: 1, scale: 0.72, stealth: true, materials });
      t2.group.position.set(beam * 0.54, deckY + 1.25, length * 0.24);
      group.add(t1.group, t2.group);
      turrets.push(t1, t2);

      const vlsPt = new THREE.Object3D();
      vlsPt.position.set(beam * 0.52, deckY + 1.8, -6);
      group.add(vlsPt);
      vlsPoints.push(vlsPt);
    } else if (type === 'LHD') {
      // BUQUE DE ASALTO ANFIBIO (referencia lámina 124)
      const deckMesh = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 1.04, 0.4, length * 0.96),
        materials.flightDeck
      );
      deckMesh.position.set(0, deckY + 1.15, 0);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      group.add(deckMesh);

      const hangar = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.88, 1.25, length * 0.88), materials.hull);
      hangar.position.set(0, deckY + 0.5, 0);
      group.add(hangar);

      const island = new THREE.Group();
      island.position.set(beam * 0.36, deckY + 1.35, 1.2);
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.0, 9.2), materials.superstructure);
      tier1.position.y = 1.0;
      tier1.castShadow = true;
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.5, 5.8), materials.superstructure);
      tier2.position.set(0, 2.75, -0.8);
      tier2.castShadow = true;
      island.add(tier1, tier2);
      addBridgeWindows(island, 1.65, 0.46, 3.05, -3.72, materials);
      const mast = createRadarMast(4.2, materials);
      mast.group.position.set(0, 3.5, -1.2);
      island.add(mast.group);
      radars.push(mast.radarPivot);
      group.add(island);

      for (const hz of [-11.5, -5.5, 0.5, 6.5, 12]) {
        const slot = new THREE.Group();
        slot.position.set(-1.5, deckY + 1.36, hz);
        slot.rotation.y = 0.15;
        const heli = createNavalHelicopter(materials);
        slot.add(heli);
        group.add(slot);
        heliSlots.push({ slot, scale: 1.0 });
      }

      const t1 = createMainTurret({ barrels: 1, scale: 0.78, stealth: true, materials });
      t1.group.position.set(-beam * 0.35, deckY + 1.35, -length * 0.42);
      group.add(t1.group);
      turrets.push(t1);

      const vls = createVLSBank(2, 4, materials, 0.38);
      vls.group.position.set(beam * 0.3, deckY + 1.35, -length * 0.36);
      group.add(vls.group);
      vlsPoints.push(...vls.launchPoints);
    } else if (type === 'BB') {
      // ACORAZADO USS IOWA (BB-61) — Inspirado directamente en la Foto 1
      // Cadenas de ancla y mástil jackstaff en proa sobre cubierta de teca
      const bowGear = createBowAnchorChains(materials, 5.2);
      bowGear.position.set(0, deckY + 0.02, -length * 0.41);
      group.add(bowGear);

      // Ciudadela central escalonada
      const citadel1 = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.66, 1.6, length * 0.40), materials.superstructure);
      citadel1.position.set(0, deckY + 0.8, 0.6);
      citadel1.castShadow = true;
      citadel1.receiveShadow = true;
      group.add(citadel1);

      const citadel2 = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.50, 1.5, length * 0.26), materials.superstructure);
      citadel2.position.set(0, deckY + 2.35, -0.4);
      citadel2.castShadow = true;
      group.add(citadel2);

      // Torre de mando tipo pagoda con puente acristalado envolvente
      const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.42, 2.2, 4.2), materials.superstructure);
      bridgeBase.position.set(0, deckY + 4.1, -2.6);
      bridgeBase.castShadow = true;
      group.add(bridgeBase);
      addBridgeWindows(group, beam * 0.40, 0.42, deckY + 4.6, -4.72, materials);

      const fireDirector = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.26, 1.5, 2.4), materials.superstructure);
      fireDirector.position.set(0, deckY + 5.9, -2.6);
      fireDirector.castShadow = true;
      group.add(fireDirector);

      // Doble chimenea inclinada hacia popa
      for (const fz of [0.8, 5.2]) {
        const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.98, 3.2, 14), materials.superstructure);
        funnel.position.set(0, deckY + 3.4, fz);
        funnel.rotation.x = 0.14;
        funnel.castShadow = true;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.76, 0.55, 14), materials.gunmetal);
        cap.position.set(0, deckY + 4.95, fz + 0.22);
        cap.rotation.x = 0.14;
        group.add(funnel, cap);
      }

      // Mástil de celosía alto (lattice mast como en la foto)
      const mast = createRadarMast(5.2, materials);
      mast.group.position.set(0, deckY + 6.6, -2.5);
      group.add(mast.group);
      radars.push(mast.radarPivot);

      // 3 TORRETAS TRIPLES PESADAS DE 406mm (A y B escalonadas a proa, C a popa)
      const turretA = createMainTurret({ barrels: 3, scale: 1.24, stealth: false, materials });
      turretA.group.position.set(0, deckY + 0.04, -length * 0.30);

      const barbetteB = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.68, 1.25, 18), materials.hull);
      barbetteB.position.set(0, deckY + 0.62, -length * 0.19);
      barbetteB.castShadow = true;
      group.add(barbetteB);
      const turretB = createMainTurret({ barrels: 3, scale: 1.24, stealth: false, materials });
      turretB.group.position.set(0, deckY + 1.22, -length * 0.19);

      const turretC = createMainTurret({ barrels: 3, scale: 1.24, stealth: false, materials });
      turretC.group.position.set(0, deckY + 0.04, length * 0.30);
      turretC.group.rotation.y = Math.PI;

      group.add(turretA.group, turretB.group, turretC.group);
      turrets.push(turretA, turretB, turretC);

      // 6 Baterías Secundarias dobles de 127mm (3 a babor, 3 a estribor como en la foto)
      for (const side of [-1, 1]) {
        for (const sz of [-2.4, 0.8, 4.0]) {
          const sec = createSecondaryDualTurret(materials, 0.72);
          sec.position.set(side * beam * 0.36, deckY + 1.62, sz);
          sec.rotation.y = side * Math.PI * 0.5;
          group.add(sec);
        }
      }

      // Lanzadores blindados Tomahawk (ABL), domos CIWS blancos, botes salvavidas y satcom
      for (const side of [-1, 1]) {
        const abl = createArmoredBoxLauncher(materials, 0.9);
        abl.position.set(side * beam * 0.30, deckY + 2.4, 3.0);
        group.add(abl);

        const ciws = createCIWS(materials, 0.88);
        ciws.position.set(side * beam * 0.32, deckY + 3.1, -0.8);
        group.add(ciws);

        const boat = createLifeboat(materials, 0.95);
        boat.position.set(side * beam * 0.40, deckY + 0.12, 6.8);
        group.add(boat);
      }
      const bbCrane = createDeckCrane(materials, 0.95);
      bbCrane.position.set(0, deckY + 0.05, length * 0.44);
      const bbSat = createSatcomDome(materials, 1.0);
      bbSat.position.set(0, deckY + 5.2, -0.3);
      group.add(bbCrane, bbSat);

      const vlsPt = new THREE.Object3D();
      vlsPt.position.set(0, deckY + 3.4, 3.0);
      group.add(vlsPt);
      vlsPoints.push(vlsPt);
    } else if (type === 'AOR') {
      // BUQUE DE APROVISIONAMIENTO Y PETROLERO DE FLOTA (Clase Supply / UNREP)
      // Superestructura trasera alta con puente y chimenea
      const aftBlock = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 0.78, 3.6, length * 0.26),
        materials.superstructure
      );
      aftBlock.position.set(0, deckY + 1.8, length * 0.24);
      aftBlock.castShadow = true;
      group.add(aftBlock);
      addBridgeWindows(group, beam * 0.74, 0.45, deckY + 3.1, length * 0.11 - 0.08, materials);

      const mast = createRadarMast(4.0, materials);
      mast.group.position.set(0, deckY + 3.6, length * 0.22);
      group.add(mast.group);
      radars.push(mast.radarPivot);

      // 4 Grandes tanques cilíndricos de combustible en cubierta
      const tankGeo = new THREE.CylinderGeometry(1.15, 1.15, 4.2, 16);
      for (let i = 0; i < 4; i++) {
        const tank = new THREE.Mesh(tankGeo, materials.hull);
        tank.rotation.z = Math.PI / 2;
        tank.position.set(0, deckY + 1.05, -length * 0.26 + i * 3.8);
        tank.castShadow = true;
        group.add(tank);
      }

      // 2 Pórticos UNREP altos para reabastecimiento en alta mar
      for (const gz of [-length * 0.16, length * 0.02]) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.4, 0.32), materials.gunmetal);
          post.position.set(side * beam * 0.36, deckY + 2.2, gz);
          post.castShadow = true;
          group.add(post);
        }
        const beamTop = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.82, 0.32, 0.34), materials.gunmetal);
        beamTop.position.set(0, deckY + 4.35, gz);
        group.add(beamTop);
      }

      // Helipuerto de popa + helicóptero
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(beam * 0.72, beam * 0.72), materials.helipad);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(0, deckY + 0.16, length * 0.42);
      group.add(pad);

      const ciws = createCIWS(materials, 0.85);
      ciws.position.set(0, deckY + 0.2, -length * 0.40);
      group.add(ciws);
    } else if (type === 'AH') {
      // BUQUE HOSPITAL NAVAL (Clase Mercy — casco blanco y cruces rojas)
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.1 });
      const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

      const superBody = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.84, 3.0, length * 0.64), whiteMat);
      superBody.position.set(0, deckY + 1.5, 0.5);
      superBody.castShadow = true;
      group.add(superBody);

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.74, 1.8, 4.4), whiteMat);
      bridge.position.set(0, deckY + 3.9, -length * 0.14);
      bridge.castShadow = true;
      group.add(bridge);
      addBridgeWindows(group, beam * 0.70, 0.42, deckY + 4.2, -length * 0.14 - 2.22, materials);

      const mast = createRadarMast(3.6, materials);
      mast.group.position.set(0, deckY + 4.8, -length * 0.14);
      group.add(mast.group);
      radars.push(mast.radarPivot);

      // Cruces rojas laterales y en techo
      for (const side of [-1, 1]) {
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 1.8), redCrossMat);
        crossH.position.set(side * (beam * 0.425), deckY + 1.6, 0.5);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.55), redCrossMat);
        crossV.position.set(side * (beam * 0.425), deckY + 1.6, 0.5);
        group.add(crossH, crossV);
      }
      const topCrossH = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.7), redCrossMat);
      topCrossH.position.set(0, deckY + 3.06, 2.0);
      const topCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 2.4), redCrossMat);
      topCrossV.position.set(0, deckY + 3.06, 2.0);
      group.add(topCrossH, topCrossV);

      const pad = new THREE.Mesh(new THREE.PlaneGeometry(beam * 0.72, beam * 0.72), materials.helipad);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(0, deckY + 0.16, length * 0.39);
      group.add(pad);
    } else {
      // CRUCERO (CG), DESTRUCTOR (DDG), FRAGATA (FFG), CORBETA (FSG)
      const isStealth = type === 'FFG' || type === 'FSG';
      const sScale = type === 'CG' ? 1.05 : type === 'DDG' ? 0.95 : type === 'FFG' ? 0.82 : 0.68;

      const superLen = length * 0.40;
      const superH = 2.15 * sScale;
      const superBox = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 0.72, superH, superLen),
        materials.superstructure
      );
      superBox.position.set(0, deckY + superH * 0.5, -length * 0.02);
      superBox.castShadow = true;
      superBox.receiveShadow = true;
      group.add(superBox);

      const bridgeH = 1.45 * sScale;
      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 0.56, bridgeH, superLen * 0.48),
        materials.superstructure
      );
      bridge.position.set(0, deckY + superH + bridgeH * 0.5, -length * 0.08);
      bridge.castShadow = true;
      group.add(bridge);
      addBridgeWindows(group, beam * 0.52, 0.38 * sScale, deckY + superH + bridgeH * 0.68, -length * 0.08 - superLen * 0.245, materials);

      if (type === 'CG' || type === 'DDG') {
        const panelGeo = new THREE.CylinderGeometry(0.56 * sScale, 0.56 * sScale, 0.1, 8);
        const panelL = new THREE.Mesh(panelGeo, materials.radarPanel);
        panelL.rotation.z = Math.PI / 2;
        panelL.position.set(-beam * 0.365, deckY + superH * 0.65, -length * 0.1);
        const panelR = panelL.clone();
        panelR.position.x = beam * 0.365;
        group.add(panelL, panelR);
      }

      const funnel = new THREE.Mesh(
        new THREE.BoxGeometry(beam * 0.34, 1.55 * sScale, 1.9 * sScale),
        materials.gunmetal
      );
      funnel.position.set(0, deckY + superH + 0.65 * sScale, length * 0.07);
      group.add(funnel);

      const mast = createRadarMast(3.6 * sScale, materials);
      mast.group.position.set(0, deckY + superH + bridgeH, -length * 0.07);
      group.add(mast.group);
      radars.push(mast.radarPivot);

      const mainBarrels = type === 'CG' ? 2 : 1;
      const fwdTurret = createMainTurret({
        barrels: mainBarrels,
        scale: 0.92 * sScale,
        stealth: isStealth,
        materials,
      });
      fwdTurret.group.position.set(0, deckY + 0.02, -length * 0.33);
      group.add(fwdTurret.group);
      turrets.push(fwdTurret);

      if (type === 'CG') {
        const aftTurret = createMainTurret({ barrels: 2, scale: 0.88, stealth: false, materials });
        aftTurret.group.position.set(0, deckY + 0.02, length * 0.27);
        aftTurret.group.rotation.y = Math.PI;
        group.add(aftTurret.group);
        turrets.push(aftTurret);
      }

      const vlsRows = type === 'CG' ? 4 : type === 'DDG' ? 3 : 2;
      const vls = createVLSBank(vlsRows, 4, materials, 0.36 * sScale);
      vls.group.position.set(0, deckY + 0.02, -length * 0.21);
      group.add(vls.group);
      vlsPoints.push(...vls.launchPoints);

      const ciws = createCIWS(materials, 0.8 * sScale);
      ciws.position.set(0, deckY + superH + 0.05, length * 0.14);
      group.add(ciws);

      const torpL = createTorpedoLauncher(materials, 0.85 * sScale);
      torpL.position.set(-beam * 0.42, deckY + 0.35, 0.5);
      const torpR = createTorpedoLauncher(materials, 0.85 * sScale);
      torpR.position.set(beam * 0.42, deckY + 0.35, 0.5);
      const harpoon = createHarpoonCanisters(materials, 0.85 * sScale);
      harpoon.position.set(0, deckY + superH + 0.04, length * 0.02);
      harpoon.rotation.y = Math.PI * 0.5;
      const satcom = createSatcomDome(materials, 0.78 * sScale);
      satcom.position.set(0, deckY + superH + bridgeH, -length * 0.14);
      const rhib = createLifeboat(materials, 0.72 * sScale);
      rhib.position.set(beam * 0.40, deckY + 0.18, length * 0.14);
      group.add(torpL, torpR, harpoon, satcom, rhib);

      const torpPt = new THREE.Object3D();
      torpPt.position.set(0, 0.1, -length * 0.15);
      group.add(torpPt);
      torpPoints.push(torpPt);

      if (type === 'DDG' || type === 'FFG') {
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(beam * 0.68, beam * 0.68),
          materials.helipad
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(0, deckY + 0.16, length * 0.34);
        group.add(pad);

        const slot = new THREE.Group();
        slot.position.set(0, deckY + 0.18, length * 0.34);
        const heli = createNavalHelicopter(materials);
        heli.scale.setScalar(0.75);
        slot.add(heli);
        group.add(slot);
        heliSlots.push({ slot, scale: 0.72 });
      }
    }
  }

  const selectionRing = createSelectionRing(length * 0.58, isEnemy);
  group.add(selectionRing);

  return {
    group,
    turrets,
    radars,
    vlsPoints,
    torpPoints,
    heliSlots,
    selectionRing,
  };
}
