import * as THREE from 'three';
import { createGlowHaloTexture } from './labTextures';

/**
 * Shared procedural PBR builders for realistic multi-part lab instruments.
 * Used across both the guided Three.js lab (LabWorkbench3D) and the R3F modular bench.
 * Zero external asset URLs — 100% procedural geometries and PBR materials.
 */

export function createPearBulbGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.19, 0.08),
    new THREE.Vector2(0.22, 0.16),
    new THREE.Vector2(0.32, 0.28),
    new THREE.Vector2(0.41, 0.42),
    new THREE.Vector2(0.43, 0.56),
    new THREE.Vector2(0.39, 0.72),
    new THREE.Vector2(0.29, 0.85),
    new THREE.Vector2(0.16, 0.94),
    new THREE.Vector2(0.0, 0.97),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

export function createBellJarGeometry(radius = 1.0, height = 2.15): THREE.LatheGeometry {
  const r = radius;
  const h = height;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(r * 1.04, 0.0),
    new THREE.Vector2(r * 1.01, h * 0.06),
    new THREE.Vector2(r, h * 0.15),
    new THREE.Vector2(r, h * 0.68),
    new THREE.Vector2(r * 0.94, h * 0.79),
    new THREE.Vector2(r * 0.78, h * 0.88),
    new THREE.Vector2(r * 0.54, h * 0.94),
    new THREE.Vector2(r * 0.42, h * 0.98),
    new THREE.Vector2(r * 0.46, h * 1.02),
    new THREE.Vector2(r * 0.4, h * 1.03),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

export function createTurnedHandleGeometry(length = 0.34, radius = 0.085): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -length / 2),
    new THREE.Vector2(radius * 0.55, -length * 0.46),
    new THREE.Vector2(radius * 0.92, -length * 0.32),
    new THREE.Vector2(radius, -length * 0.12),
    new THREE.Vector2(radius * 0.78, 0.0),
    new THREE.Vector2(radius * 1.04, length * 0.18),
    new THREE.Vector2(radius * 0.96, length * 0.38),
    new THREE.Vector2(radius * 0.55, length * 0.48),
    new THREE.Vector2(0.001, length / 2),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return geo;
}

export function createRoundedBoxShape(w: number, d: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  const cr = Math.min(r, hw * 0.45, hd * 0.45);
  shape.moveTo(-hw + cr, -hd);
  shape.lineTo(hw - cr, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  shape.lineTo(hw, hd - cr);
  shape.quadraticCurveTo(hw, hd, hw - cr, hd);
  shape.lineTo(-hw + cr, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  shape.lineTo(-hw, -hd + cr);
  shape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
  return shape;
}

export function createBeveledChassisGeometry(w: number, h: number, d: number, bevel = 0.045): THREE.ExtrudeGeometry {
  const shape = createRoundedBoxShape(w - bevel * 2, d - bevel * 2, 0.08);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

export function createFilamentCoilGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [
    new THREE.Vector3(-0.08, 0.08, 0),
    new THREE.Vector3(-0.08, 0.36, 0),
  ];
  const loops = 5;
  for (let i = 0; i <= loops * 6; i++) {
    const t = i / (loops * 6);
    const x = -0.08 + t * 0.16;
    const angle = t * loops * Math.PI * 2;
    const y = 0.42 + Math.sin(angle) * 0.045;
    const z = Math.cos(angle) * 0.045;
    pts.push(new THREE.Vector3(x, y, z));
  }
  pts.push(new THREE.Vector3(0.08, 0.36, 0));
  pts.push(new THREE.Vector3(0.08, 0.08, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 56, 0.011, 6, false);
}

/** Realistic pear-shaped glass bulb with brass Edison screw base, ceramic holder, and coiled tungsten filament */
export function buildRealisticBulbUnit(
  addJack: (parent: THREE.Object3D, x: number, y: number, z: number, color: number) => void
): {
  group: THREE.Group;
  filamentMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  light: THREE.PointLight;
  haloSprite: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  poolMesh: THREE.Mesh;
  poolMat: THREE.MeshBasicMaterial;
  statusRingMat: THREE.MeshBasicMaterial;
} {
  const g = new THREE.Group();

  const haloTex = createGlowHaloTexture(
    'rgba(255, 252, 200, 1)',
    'rgba(250, 204, 21, 0.72)',
    'rgba(245, 158, 11, 0)'
  );

  // Subtle warm light pool across the bench mat directly under the bulb (unmistakable from top-down!)
  const poolMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), poolMat);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.y = 0.018;
  poolMesh.renderOrder = 1;
  poolMesh.visible = false;
  g.add(poolMesh);

  // Beveled dark porcelain base plinth
  const plinth = new THREE.Mesh(
    createBeveledChassisGeometry(1.32, 0.16, 0.84, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x162032, roughness: 0.38, metalness: 0.25 })
  );
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Cream ceramic ring collar
  const ceramic = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.05 })
  );
  ceramic.position.y = 0.23;
  ceramic.castShadow = true;
  g.add(ceramic);

  // High-contrast ON/OFF status ring around ceramic collar
  const statusRingMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  const statusRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.41, 28), statusRingMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.166;
  g.add(statusRing);

  // Brass Edison screw collar with ribbed rings
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.94, roughness: 0.2 });
  const screwCore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.22, 24), brassMat);
  screwCore.position.y = 0.36;
  g.add(screwCore);
  for (let i = 0; i < 3; i++) {
    const thread = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 8, 24), brassMat);
    thread.rotation.x = Math.PI / 2;
    thread.position.y = 0.29 + i * 0.065;
    g.add(thread);
  }

  // Binding posts on sides + banana jacks on front
  [-0.48, 0.48].forEach((px, idx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.16, 14), brassMat);
    post.position.set(px, 0.22, 0);
    g.add(post);
    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.06, 6),
      new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xef4444 : 0x2563eb, roughness: 0.4 })
    );
    nut.position.set(px, 0.3, 0);
    g.add(nut);
  });
  addJack(g, -0.46, 0.14, 0.43, 0xef4444);
  addJack(g, 0.46, 0.14, 0.43, 0x2563eb);

  // Internal glass stem & tungsten filament coil
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.065, 0.26, 12),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, transparent: true, opacity: 0.7 })
  );
  stem.position.y = 0.56;
  g.add(stem);

  const filamentMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xffaa00,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.65,
  });
  const filament = new THREE.Mesh(createFilamentCoilGeometry(), filamentMat);
  filament.position.y = 0.45;
  g.add(filament);

  // Pear-shaped clear glass envelope — cool translucent slate when OFF, blazing golden-white when ON
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const bulbGlass = new THREE.Mesh(createPearBulbGeometry(), glassMat);
  bulbGlass.position.y = 0.44;
  bulbGlass.renderOrder = 3;
  g.add(bulbGlass);

  // Radial glow bloom halo sprite (visible from EVERY camera angle including overhead!)
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.y = 0.94;
  haloSprite.scale.set(2.4, 2.4, 1);
  haloSprite.renderOrder = 10;
  haloSprite.visible = false;
  g.add(haloSprite);

  const light = new THREE.PointLight(0xfde047, 0, 6.2);
  light.position.y = 1.0;
  g.add(light);

  return { group: g, filamentMat, glassMat, light, haloSprite, haloMat, poolMesh, poolMat, statusRingMat };
}

/** Realistic single-pole knife switch with copper clip jaws, beveled blade, turned insulated handle, and touch hit proxy */
export function buildRealisticKnifeSwitch(
  addJack: (parent: THREE.Object3D, x: number, y: number, z: number, color: number) => void,
  opts?: { handleColor?: number; interactiveTag?: string }
): {
  group: THREE.Group;
  leverPivot: THREE.Group;
  hitMesh: THREE.Mesh;
  handleMat: THREE.MeshStandardMaterial;
  indicatorMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();

  // Dark bakelite stepped base
  const base = new THREE.Mesh(
    createBeveledChassisGeometry(1.48, 0.24, 0.86, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.42, metalness: 0.12 })
  );
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const subPlate = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.05, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x2b3445, roughness: 0.55, metalness: 0.2 })
  );
  subPlate.position.y = 0.255;
  g.add(subPlate);

  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd9822b, metalness: 0.93, roughness: 0.19 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.94, roughness: 0.17 });

  // Left hinge yoke
  [-0.06, 0.06].forEach((zo) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.03), brassMat);
    ear.position.set(-0.44, 0.37, zo);
    ear.castShadow = true;
    g.add(ear);
  });
  const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 12), copperMat);
  hingePin.rotation.x = Math.PI / 2;
  hingePin.position.set(-0.44, 0.44, 0);
  g.add(hingePin);

  // Right twin clip jaws
  [-0.052, 0.052].forEach((zo) => {
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.025), copperMat);
    jaw.position.set(0.44, 0.38, zo);
    jaw.castShadow = true;
    g.add(jaw);
  });

  // Status LED dot on front face (static — no distracting pulse!)
  const indicatorMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), indicatorMat);
  led.position.set(0, 0.17, 0.435);
  g.add(led);

  addJack(g, -0.46, 0.14, 0.44, 0xef4444);
  addJack(g, 0.46, 0.14, 0.44, 0xef4444);

  // Articulated knife blade + turned insulated handle
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.44, 0.44, 0);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.085, 0.042), copperMat);
  blade.position.set(0.48, 0, 0);
  blade.castShadow = true;
  leverPivot.add(blade);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.12, 14), brassMat);
  ferrule.rotation.z = Math.PI / 2;
  ferrule.position.set(0.99, 0.02, 0);
  leverPivot.add(ferrule);

  const handleMat = new THREE.MeshPhysicalMaterial({
    color: opts?.handleColor ?? 0x10b981,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
  });
  const handle = new THREE.Mesh(createTurnedHandleGeometry(0.42, 0.092), handleMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(1.22, 0.05, 0);
  handle.castShadow = true;
  leverPivot.add(handle);

  // Subtle grip ring so users immediately notice they can grab it by hand
  const grabRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.016, 10, 22),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72 })
  );
  grabRing.rotation.y = Math.PI / 2;
  grabRing.position.set(1.22, 0.05, 0);
  leverPivot.add(grabRing);

  // Generous invisible touch hit proxy for effortless mobile finger grabbing
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.72, 0.85),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.set(0.62, 0.08, 0);
  hitMesh.userData.interactiveType = opts?.interactiveTag ?? 'ohm_switch';
  leverPivot.add(hitMesh);

  g.add(leverPivot);
  return { group: g, leverPivot, hitMesh, handleMat, indicatorMat };
}

/** Realistic charging rod (borosilicate glass or amber ebonite) with draped silk/wool cloth and invisible touch proxy */
export function buildRealisticChargingRod(
  polarity: 'positive' | 'negative'
): {
  group: THREE.Group;
  rodMat: THREE.MeshPhysicalMaterial;
  chargeRingMat: THREE.MeshStandardMaterial;
  clothMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
} {
  const g = new THREE.Group();
  const isGlass = polarity === 'positive';

  const rodMat = new THREE.MeshPhysicalMaterial({
    color: isGlass ? 0xcbeafe : 0xd99b26,
    emissive: isGlass ? 0xef4444 : 0x0284c7,
    emissiveIntensity: 0.14,
    roughness: isGlass ? 0.08 : 0.32,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: isGlass,
    opacity: isGlass ? 0.82 : 1.0,
  });

  // Main cylindrical rod + rounded hemispherical tips
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.35, 28), rodMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.castShadow = true;
  g.add(shaft);

  const tipGeo = new THREE.SphereGeometry(0.15, 20, 16);
  const tipL = new THREE.Mesh(tipGeo, rodMat);
  tipL.position.x = -1.175;
  const tipR = new THREE.Mesh(tipGeo, rodMat);
  tipR.position.x = 1.175;
  g.add(tipL, tipR);

  // Precision brass grip collar & ribbed insulated rings near handle end
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.94, roughness: 0.2 });
  [-0.78, -0.64, -0.5].forEach((bx, idx) => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(idx === 1 ? 0.172 : 0.164, idx === 1 ? 0.172 : 0.164, idx === 1 ? 0.08 : 0.036, 24),
      brassMat
    );
    ring.rotation.z = Math.PI / 2;
    ring.position.x = bx;
    g.add(ring);
  });

  // Subtle glowing polarity collar near active tip + rounded brass tip cap
  const chargeRingMat = new THREE.MeshStandardMaterial({
    color: isGlass ? 0xef4444 : 0x2563eb,
    emissive: isGlass ? 0xef4444 : 0x2563eb,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const chargeRing = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.02, 12, 28), chargeRingMat);
  chargeRing.rotation.y = Math.PI / 2;
  chargeRing.position.x = 0.88;
  g.add(chargeRing);
  const chargeRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.014, 10, 28), chargeRingMat);
  chargeRing2.rotation.y = Math.PI / 2;
  chargeRing2.position.x = 0.72;
  g.add(chargeRing2);

  // Draped wavy silk/wool rubbing cloth wrapped around the grip end
  const clothMat = new THREE.MeshStandardMaterial({
    color: isGlass ? 0xbe123c : 0x7c2d12,
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const clothGeo = new THREE.CylinderGeometry(0.24, 0.31, 0.82, 20, 4, true);
  const posAttr = clothGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ripple = Math.sin(Math.atan2(z, x) * 5 + y * 4) * 0.032;
    posAttr.setXYZ(i, x + ripple, y, z + ripple);
  }
  clothGeo.computeVertexNormals();
  const cloth = new THREE.Mesh(clothGeo, clothMat);
  cloth.rotation.z = Math.PI / 2;
  cloth.position.x = -1.08;
  cloth.castShadow = true;
  g.add(cloth);

  // Static cyan ring around midpoint hinting hand drag
  const grabRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.23, 0.016, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72 })
  );
  grabRing.rotation.y = Math.PI / 2;
  grabRing.position.x = 0.1;
  g.add(grabRing);

  // Touch-friendly invisible hit proxy
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.15, 0.9, 0.9),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.userData.interactiveType = 'charging_rod';
  g.add(hitMesh);

  return { group: g, rodMat, chargeRingMat, clothMat, hitMesh };
}

/** Flared glass laboratory beaker via LatheGeometry */
export function createBeakerGeometry(topR = 0.58, botR = 0.52, height = 1.38): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(botR * 0.94, 0.0),
    new THREE.Vector2(botR, height * 0.04),
    new THREE.Vector2(topR, height * 0.93),
    new THREE.Vector2(topR * 1.07, height * 0.98),
    new THREE.Vector2(topR * 1.04, height),
    new THREE.Vector2(topR * 0.95, height * 0.96),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/** True curved U-shaped horseshoe magnet arch via ExtrudeGeometry */
export function createUShapeMagnetGeometry(): THREE.ExtrudeGeometry {
  const outerR = 0.66;
  const innerR = 0.34;
  const legLen = 0.52;
  const shape = new THREE.Shape();
  shape.moveTo(-outerR, legLen);
  shape.lineTo(-outerR, 0);
  shape.absarc(0, 0, outerR, Math.PI, 0, true);
  shape.lineTo(outerR, legLen);
  shape.lineTo(innerR, legLen);
  shape.lineTo(innerR, 0);
  shape.absarc(0, 0, innerR, 0, Math.PI, false);
  shape.lineTo(-innerR, legLen);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 24,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Softly rippled draped silk/wool cloth geometry */
export function createDrapedClothGeometry(w = 1.05, d = 0.78): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, d, 20, 14);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const wave =
      Math.sin(x * 7.2 + z * 2.5) * 0.055 +
      Math.cos(z * 6.5 - x * 1.8) * 0.04 +
      Math.max(0, 0.14 - (x * x + z * z) * 0.4);
    pos.setY(i, Math.max(0.02, wave + 0.08));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Shallow circular glass petri dish with raised rim for iron filings */
export function createPetriDishGeometry(radius = 0.72, height = 0.14): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(radius * 0.96, 0.0),
    new THREE.Vector2(radius, height * 0.2),
    new THREE.Vector2(radius, height),
    new THREE.Vector2(radius * 0.95, height),
    new THREE.Vector2(radius * 0.94, height * 0.25),
    new THREE.Vector2(0.001, height * 0.25),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

/** Classic peanut-shaped ceramic axial resistor body via LatheGeometry */
export function createResistorBodyGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.44),
    new THREE.Vector2(0.14, -0.42),
    new THREE.Vector2(0.21, -0.32),
    new THREE.Vector2(0.21, -0.2),
    new THREE.Vector2(0.175, -0.09),
    new THREE.Vector2(0.175, 0.09),
    new THREE.Vector2(0.21, 0.2),
    new THREE.Vector2(0.21, 0.32),
    new THREE.Vector2(0.14, 0.42),
    new THREE.Vector2(0.001, 0.44),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted rotary dial knob for oscilloscopes, multimeters, and resistor boxes */
export function createKnobGeometry(radius = 0.16, height = 0.12): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radius * 1.12, 0),
    new THREE.Vector2(radius * 1.04, height * 0.28),
    new THREE.Vector2(radius * 0.92, height * 0.85),
    new THREE.Vector2(radius * 0.78, height),
    new THREE.Vector2(0.001, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return geo;
}

/** Procedural photovoltaic silicon wafer grid texture */
export function createSolarCellTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 384);
    grad.addColorStop(0, '#072247');
    grad.addColorStop(0.5, '#0c3b75');
    grad.addColorStop(1, '#08264e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 384);

    // Subtle silicon cell grid
    const cols = 6;
    const rows = 4;
    const cw = 512 / cols;
    const ch = 384 / rows;
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.lineWidth = 4;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, 384);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * ch);
      ctx.lineTo(512, r * ch);
      ctx.stroke();
    }

    // Fine silver collector fingers
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < rows; r++) {
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, r * ch + (i * ch) / 4);
        ctx.lineTo(512, r * ch + (i * ch) / 4);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural ivory compass rose dial with crisp cardinal markings */
export function createCompassRoseTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(128, 128, 128, 0, Math.PI * 2);
    ctx.fill();

    // Inner bezel ring
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Degree tick marks
    for (let a = 0; a < 360; a += 15) {
      const rad = (a * Math.PI) / 180;
      const major = a % 90 === 0;
      const inner = major ? 82 : a % 45 === 0 ? 94 : 102;
      ctx.strokeStyle = major ? '#0f172a' : '#64748b';
      ctx.lineWidth = major ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(rad) * inner, 128 + Math.sin(rad) * inner);
      ctx.lineTo(128 + Math.cos(rad) * 112, 128 + Math.sin(rad) * 112);
      ctx.stroke();
    }

    // Subtle center rose lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 46);
    ctx.lineTo(128, 210);
    ctx.moveTo(46, 128);
    ctx.lineTo(210, 128);
    ctx.stroke();

    // Cardinal letters
    ctx.font = 'bold 28px IBM Plex Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#dc2626';
    ctx.fillText('N', 128, 38);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('S', 128, 218);
    ctx.fillText('E', 218, 128);
    ctx.fillText('W', 38, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type ExtraInstrumentKind =
  | 'bulb'
  | 'knife_switch'
  | 'led'
  | 'battery_9v'
  | 'resistor'
  | 'rheostat'
  | 'capacitor'
  | 'coil'
  | 'transformer'
  | 'ac_generator'
  | 'dc_motor'
  | 'fan_load'
  | 'buzzer'
  | 'heater_coil'
  | 'fuse_holder'
  | 'circuit_breaker'
  | 'ammeter'
  | 'voltmeter'
  | 'galvanometer'
  | 'ohmmeter'
  | 'oscilloscope'
  | 'bar_magnet'
  | 'horseshoe_magnet'
  | 'compass'
  | 'iron_filings'
  | 'electroscope'
  | 'glass_rod'
  | 'plastic_rod'
  | 'silk_cloth'
  | 'van_de_graaff'
  | 'pith_balls'
  | 'beaker'
  | 'prism'
  | 'convex_lens'
  | 'laser_pointer'
  | 'polarizer'
  | 'solar_panel'
  | 'wind_turbine'
  | 'hydro_turbine'
  | 'dielectric_slab'
  | 'eddy_pendulum'
  | 'young_slit_screen'
  | 'photoelectric_cell'
  | 'npn_transistor'
  | 'spectrum_tube'
  | 'geiger_counter'
  | 'radiation_shield';

export interface ExtraLabItem {
  id: string;
  kind: ExtraInstrumentKind;
  x: number;
  z: number;
  rotationY: number;
  on: boolean;
}

export interface ExtraInstrumentMeta {
  kind: ExtraInstrumentKind;
  label: string;
  accent: string;
  toggleable: boolean;
  grade: 'grade3' | 'grade6' | 'both';
}

export const EXTRA_INSTRUMENT_LIST: ExtraInstrumentMeta[] = [
  // مشتركة (الثالث والسادس)
  { kind: 'bulb', label: 'مصباح', accent: '#f59e0b', toggleable: true, grade: 'both' },
  { kind: 'knife_switch', label: 'مفتاح سكينة', accent: '#ef4444', toggleable: true, grade: 'both' },
  { kind: 'led', label: 'ثنائي LED', accent: '#22c55e', toggleable: true, grade: 'both' },
  { kind: 'battery_9v', label: 'بطارية 9V', accent: '#eab308', toggleable: false, grade: 'both' },
  { kind: 'resistor', label: 'مقاومة', accent: '#f97316', toggleable: false, grade: 'both' },
  { kind: 'ammeter', label: 'أميتر (A)', accent: '#38bdf8', toggleable: false, grade: 'both' },
  { kind: 'voltmeter', label: 'فولتميتر (V)', accent: '#fbbf24', toggleable: false, grade: 'both' },
  { kind: 'coil', label: 'ملف نحاسي', accent: '#fb923c', toggleable: false, grade: 'both' },
  { kind: 'bar_magnet', label: 'مغناطيس مستقيم', accent: '#f43f5e', toggleable: false, grade: 'both' },
  { kind: 'horseshoe_magnet', label: 'مغناطيس حدوة', accent: '#e11d48', toggleable: false, grade: 'both' },
  { kind: 'compass', label: 'بوصلة', accent: '#94a3b8', toggleable: false, grade: 'both' },
  // الثالث المتوسط
  { kind: 'electroscope', label: 'كشاف كهربائي', accent: '#a855f7', toggleable: false, grade: 'grade3' },
  { kind: 'glass_rod', label: 'ساق زجاجية (+)', accent: '#67e8f9', toggleable: false, grade: 'grade3' },
  { kind: 'plastic_rod', label: 'ساق بلاستك (−)', accent: '#64748b', toggleable: false, grade: 'grade3' },
  { kind: 'silk_cloth', label: 'حرير / صوف للدلك', accent: '#c084fc', toggleable: false, grade: 'grade3' },
  { kind: 'van_de_graaff', label: 'مولد فان دي غراف', accent: '#38bdf8', toggleable: true, grade: 'grade3' },
  { kind: 'pith_balls', label: 'كرات البيلسان', accent: '#fde047', toggleable: false, grade: 'grade3' },
  { kind: 'iron_filings', label: 'صحن برادة حديد', accent: '#94a3b8', toggleable: false, grade: 'grade3' },
  { kind: 'rheostat', label: 'ريوستات متغيرة', accent: '#fb923c', toggleable: false, grade: 'grade3' },
  { kind: 'ohmmeter', label: 'أوميتر (Ω)', accent: '#f97316', toggleable: false, grade: 'grade3' },
  { kind: 'dc_motor', label: 'محرك كهربائي DC', accent: '#22c55e', toggleable: true, grade: 'grade3' },
  { kind: 'fan_load', label: 'مروحة حمل', accent: '#38bdf8', toggleable: true, grade: 'grade3' },
  { kind: 'buzzer', label: 'جرس كهربائي', accent: '#f43f5e', toggleable: true, grade: 'grade3' },
  { kind: 'heater_coil', label: 'سخّان حراري', accent: '#fb923c', toggleable: true, grade: 'grade3' },
  { kind: 'fuse_holder', label: 'فاصم أمان (Fuse)', accent: '#eab308', toggleable: false, grade: 'grade3' },
  { kind: 'circuit_breaker', label: 'قاطع دورة', accent: '#ef4444', toggleable: true, grade: 'grade3' },
  { kind: 'transformer', label: 'محولة كهربائية', accent: '#f59e0b', toggleable: true, grade: 'grade3' },
  { kind: 'ac_generator', label: 'مولد متناوب AC', accent: '#34d399', toggleable: true, grade: 'grade3' },
  { kind: 'beaker', label: 'دورق خلية كيميائية', accent: '#06b6d4', toggleable: false, grade: 'grade3' },
  { kind: 'solar_panel', label: 'لوح شمسي', accent: '#3b82f6', toggleable: false, grade: 'grade3' },
  { kind: 'wind_turbine', label: 'توربين رياح', accent: '#cbd5e1', toggleable: true, grade: 'grade3' },
  { kind: 'hydro_turbine', label: 'توربين مائي', accent: '#0ea5e9', toggleable: true, grade: 'grade3' },
  // السادس العلمي
  { kind: 'capacitor', label: 'متسعة كهربائية', accent: '#38bdf8', toggleable: false, grade: 'grade6' },
  { kind: 'dielectric_slab', label: 'عازل المتسعة (k)', accent: '#7dd3fc', toggleable: false, grade: 'grade6' },
  { kind: 'galvanometer', label: 'كلفانومتر (G)', accent: '#34d399', toggleable: false, grade: 'grade6' },
  { kind: 'oscilloscope', label: 'راسم إشارة CRO', accent: '#22d3ee', toggleable: true, grade: 'grade6' },
  { kind: 'eddy_pendulum', label: 'بندول التيارات الدوامة', accent: '#f59e0b', toggleable: true, grade: 'grade6' },
  { kind: 'prism', label: 'منشور زجاجي', accent: '#c084fc', toggleable: false, grade: 'grade6' },
  { kind: 'convex_lens', label: 'عدسة محدبة', accent: '#7dd3fc', toggleable: false, grade: 'grade6' },
  { kind: 'laser_pointer', label: 'مصدر ليزر', accent: '#ef4444', toggleable: true, grade: 'grade6' },
  { kind: 'polarizer', label: 'مستقطب تورمالين', accent: '#34d399', toggleable: false, grade: 'grade6' },
  { kind: 'young_slit_screen', label: 'شقّا يونك + شاشة', accent: '#22d3ee', toggleable: false, grade: 'grade6' },
  { kind: 'photoelectric_cell', label: 'خلية كهروضوئية', accent: '#38bdf8', toggleable: true, grade: 'grade6' },
  { kind: 'npn_transistor', label: 'ترانزستور NPN', accent: '#60a5fa', toggleable: true, grade: 'grade6' },
  { kind: 'spectrum_tube', label: 'أنبوبة طيف الهيدروجين', accent: '#a855f7', toggleable: true, grade: 'grade6' },
  { kind: 'geiger_counter', label: 'عداد كايكر-مولر', accent: '#facc15', toggleable: true, grade: 'grade6' },
  { kind: 'radiation_shield', label: 'درع إشعاع (ورق/رصاص)', accent: '#94a3b8', toggleable: false, grade: 'grade6' },
];

/** Builds a realistic multi-part procedural 3D instrument that can be dropped, dragged & animated freely inside any guided experiment */
export function buildExtraInstrumentMesh(kind: ExtraInstrumentKind, on: boolean): THREE.Group {
  const grp = new THREE.Group();
  const metalBrass = new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.9, roughness: 0.22 });
  const metalChrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc2702c, metalness: 0.9, roughness: 0.22 });
  const darkBase = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.35 });

  const addBase = (w: number, d: number, h = 0.08) => {
    const geo = createBeveledChassisGeometry(w, h, d, 0.025);
    const mesh = new THREE.Mesh(geo, darkBase);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
  };

  const addJack = (parent: THREE.Object3D, x: number, y: number, z: number, color: number) => {
    const jack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.068, 0.08, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2 })
    );
    jack.position.set(x, y + 0.02, z);
    parent.add(jack);
  };

  const addDigitalChassis = (title: string, readout: string, accentHex: number, textHex: string) => {
    const body = new THREE.Mesh(
      createBeveledChassisGeometry(0.94, 0.74, 0.62, 0.03),
      new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.32, metalness: 0.45, clearcoat: 0.55 })
    );
    body.castShadow = true;
    const accentBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.12, 0.03),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.3, metalness: 0.35 })
    );
    accentBand.position.set(0, 0.62, 0.31);
    const dialCanvas = document.createElement('canvas');
    dialCanvas.width = 256;
    dialCanvas.height = 140;
    const ctx = dialCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#06101f';
      ctx.fillRect(0, 0, 256, 140);
      ctx.strokeStyle = textHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 132);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(title, 128, 30);
      ctx.fillStyle = textHex;
      ctx.font = 'bold 46px monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(readout, 128, 86);
    }
    const dialTex = new THREE.CanvasTexture(dialCanvas);
    dialTex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.4),
      new THREE.MeshBasicMaterial({ map: dialTex })
    );
    screen.position.set(0, 0.34, 0.32);
    const jPos = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
    );
    jPos.rotation.x = Math.PI / 2;
    jPos.position.set(-0.28, 0.1, 0.32);
    const jNeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 })
    );
    jNeg.rotation.x = Math.PI / 2;
    jNeg.position.set(0.28, 0.1, 0.32);
    grp.add(body, accentBand, screen, jPos, jNeg);
  };

  if (kind === 'bulb') {
    const { group, filamentMat, glassMat, light, haloSprite, haloMat, poolMesh, poolMat, statusRingMat } = buildRealisticBulbUnit(addJack);
    group.scale.setScalar(0.85);
    filamentMat.color.setHex(on ? 0xffffff : 0x334155);
    filamentMat.emissiveIntensity = on ? 3.4 : 0;
    glassMat.color.setHex(on ? 0xfef08a : 0xcbd5e1);
    glassMat.emissiveIntensity = on ? 2.1 : 0;
    glassMat.opacity = on ? 0.9 : 0.34;
    haloSprite.visible = on;
    haloMat.opacity = on ? 0.85 : 0;
    poolMesh.visible = on;
    poolMat.opacity = on ? 0.72 : 0;
    statusRingMat.color.setHex(on ? 0xfacc15 : 0x475569);
    light.intensity = on ? 4.2 : 0;
    grp.add(group);
  } else if (kind === 'knife_switch') {
    const { group, leverPivot, indicatorMat } = buildRealisticKnifeSwitch(addJack, {
      handleColor: on ? 0x10b981 : 0xef4444,
    });
    group.scale.setScalar(0.82);
    leverPivot.rotation.z = on ? 0.04 : -0.88;
    indicatorMat.emissiveIntensity = on ? 1.2 : 0.1;
    grp.add(group);
  } else if (kind === 'led') {
    addBase(0.68, 0.54, 0.08);
    const legGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8);
    const legL = new THREE.Mesh(legGeo, metalChrome);
    legL.position.set(-0.08, 0.25, 0);
    const legR = new THREE.Mesh(legGeo, metalChrome);
    legR.position.set(0.08, 0.22, 0);
    grp.add(legL, legR);

    const domeMat = new THREE.MeshPhysicalMaterial({
      color: on ? 0x22c55e : 0x166534,
      emissive: on ? 0x22c55e : 0x052e16,
      emissiveIntensity: on ? 2.1 : 0.08,
      transmission: 0.55,
      roughness: 0.14,
      thickness: 0.3,
      clearcoat: 1,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.28, 22), domeMat);
    body.position.set(0, 0.5, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 22, 16), domeMat);
    cap.position.set(0, 0.64, 0);
    body.castShadow = true;
    grp.add(body, cap);
    if (on) {
      const pt = new THREE.PointLight(0x4ade80, 1.8, 3.2, 1.8);
      pt.position.set(0, 0.66, 0);
      grp.add(pt);
    }
  } else if (kind === 'battery_9v') {
    addBase(0.76, 0.54, 0.06);
    const body = new THREE.Mesh(
      createBeveledChassisGeometry(0.56, 0.72, 0.36, 0.03),
      new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.35, clearcoat: 0.45 })
    );
    body.position.y = 0.06;
    body.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.57, 0.26, 0.37),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.45 })
    );
    stripe.position.y = 0.56;
    const pos = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 12), metalChrome);
    pos.position.set(-0.14, 0.82, 0);
    const neg = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.09, 6), metalChrome);
    neg.position.set(0.14, 0.82, 0);
    grp.add(body, stripe, pos, neg);
  } else if (kind === 'resistor') {
    addBase(0.95, 0.5, 0.08);
    const body = new THREE.Mesh(
      createResistorBodyGeometry(),
      new THREE.MeshPhysicalMaterial({ color: 0xe6cfa3, roughness: 0.32, clearcoat: 0.45 })
    );
    body.rotation.z = Math.PI / 2;
    body.position.set(0, 0.34, 0);
    body.scale.set(0.85, 0.85, 0.85);
    body.castShadow = true;
    grp.add(body);
    const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.88, 10), metalChrome);
    lead.rotation.z = Math.PI / 2;
    lead.position.set(0, 0.34, 0);
    grp.add(lead);
    [-0.36, 0.36].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.28, 12), metalBrass);
      post.position.set(px, 0.22, 0);
      grp.add(post);
    });
    const bandColors = [0x92400e, 0x0f172a, 0xef4444, 0xd4a24c];
    [-0.14, -0.04, 0.06, 0.16].forEach((bx, idx) => {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.118, 0.118, 0.042, 18),
        new THREE.MeshStandardMaterial({ color: bandColors[idx], roughness: 0.35, metalness: idx === 3 ? 0.7 : 0.1 })
      );
      band.rotation.z = Math.PI / 2;
      band.position.set(bx, 0.34, 0);
      grp.add(band);
    });
  } else if (kind === 'rheostat') {
    addBase(1.16, 0.56, 0.09);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.88, 22),
      new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.65, roughness: 0.35 })
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0, 0.34, 0);
    barrel.castShadow = true;
    const guideBar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.04), metalChrome);
    guideBar.position.set(0, 0.58, 0);
    const slider = new THREE.Mesh(
      createBeveledChassisGeometry(0.22, 0.14, 0.22, 0.02),
      new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.25, clearcoat: 0.6 })
    );
    slider.position.set(0.08, 0.55, 0);
    grp.add(barrel, guideBar, slider);
    addJack(grp, -0.46, 0.08, 0.24, 0xef4444);
    addJack(grp, 0.46, 0.08, 0.24, 0x2563eb);
  } else if (kind === 'capacitor') {
    addBase(0.68, 0.56, 0.07);
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.64, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.45, clearcoat: 0.65 })
    );
    can.position.set(0, 0.4, 0);
    can.castShadow = true;
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.04, 24), metalChrome);
    capTop.position.set(0, 0.73, 0);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.214, 0.214, 0.58, 12, 1, false, -0.35, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    stripe.position.set(0, 0.4, 0);
    grp.add(can, capTop, stripe);
  } else if (kind === 'dielectric_slab') {
    addBase(0.84, 0.5, 0.07);
    const slab = new THREE.Mesh(
      createBeveledChassisGeometry(0.64, 0.78, 0.18, 0.02),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.62,
        roughness: 0.06,
        clearcoat: 1,
        ior: 1.54,
      })
    );
    slab.position.set(0, 0.08, 0);
    slab.castShadow = true;
    grp.add(slab);
  } else if (kind === 'coil') {
    addBase(0.95, 0.58, 0.08);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.72, 18),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.32 })
    );
    core.rotation.z = Math.PI / 2;
    core.position.set(0, 0.32, 0);
    grp.add(core);
    for (let i = 0; i < 10; i++) {
      const turn = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 10, 22), copperMat);
      turn.rotation.y = Math.PI / 2;
      turn.position.set(-0.27 + i * 0.06, 0.32, 0);
      turn.castShadow = true;
      grp.add(turn);
    }
  } else if (kind === 'transformer') {
    addBase(1.18, 0.72, 0.08);
    const ironCore = new THREE.Mesh(
      createBeveledChassisGeometry(0.96, 0.72, 0.44, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.3 })
    );
    ironCore.position.y = 0.08;
    ironCore.castShadow = true;
    const windowCut = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.46), darkBase);
    windowCut.position.set(0, 0.44, 0);
    grp.add(ironCore, windowCut);
    [-0.3, 0.3].forEach((cx, side) => {
      for (let i = 0; i < (side === 0 ? 5 : 8); i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 8, 18), copperMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(cx, 0.24 + i * (side === 0 ? 0.085 : 0.052), 0);
        grp.add(ring);
      }
    });
    if (on) {
      const flux = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.022, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
      );
      flux.position.set(0, 0.44, 0);
      grp.userData.pulseTarget = flux;
      grp.add(flux);
    }
    addJack(grp, -0.45, 0.08, 0.32, 0xef4444);
    addJack(grp, 0.45, 0.08, 0.32, 0x2563eb);
  } else if (kind === 'ac_generator') {
    addBase(1.18, 0.78, 0.08);
    const magL = new THREE.Mesh(
      createBeveledChassisGeometry(0.22, 0.56, 0.46, 0.02),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.28, clearcoat: 0.6 })
    );
    magL.position.set(-0.4, 0.08, 0);
    const magR = new THREE.Mesh(
      createBeveledChassisGeometry(0.22, 0.56, 0.46, 0.02),
      new THREE.MeshPhysicalMaterial({ color: 0x2563eb, roughness: 0.28, clearcoat: 0.6 })
    );
    magR.position.set(0.4, 0.08, 0);
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.42, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.78, 12), metalChrome);
    shaft.rotation.x = Math.PI / 2;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 10, 24), copperMat);
    rotor.add(shaft, loop);
    if (on) grp.userData.spinTarget = rotor;
    grp.add(magL, magR, rotor);
  } else if (kind === 'dc_motor' || kind === 'fan_load') {
    addBase(0.95, 0.68, 0.08);
    const stator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.54, 22),
      new THREE.MeshPhysicalMaterial({ color: kind === 'fan_load' ? 0x0284c7 : 0x16a34a, roughness: 0.3, metalness: 0.45, clearcoat: 0.6 })
    );
    stator.rotation.x = Math.PI / 2;
    stator.position.set(0, 0.36, -0.05);
    stator.castShadow = true;
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.36, 0.28);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 16), metalBrass);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    const bladeCount = kind === 'fan_load' ? 4 : 3;
    for (let i = 0; i < bladeCount; i++) {
      const b = new THREE.Group();
      b.rotation.z = (i * Math.PI * 2) / bladeCount;
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, kind === 'fan_load' ? 0.34 : 0.22, 0.02),
        kind === 'fan_load'
          ? new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.2, clearcoat: 0.6 })
          : metalChrome
      );
      fin.position.y = kind === 'fan_load' ? 0.18 : 0.12;
      fin.rotation.y = 0.28;
      b.add(fin);
      rotor.add(b);
    }
    if (on) grp.userData.spinTarget = rotor;
    grp.add(stator, rotor);
    addJack(grp, -0.34, 0.08, 0.28, 0xef4444);
    addJack(grp, 0.34, 0.08, 0.28, 0x2563eb);
  } else if (kind === 'buzzer') {
    addBase(0.84, 0.64, 0.08);
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.28, 0.32, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.28, clearcoat: 0.5 })
    );
    shell.position.set(0, 0.25, 0);
    shell.castShadow = true;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), metalBrass);
    bell.position.set(0, 0.41, 0);
    grp.add(shell, bell);
    if (on) {
      const wave = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.018, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.78 })
      );
      wave.rotation.x = Math.PI / 2;
      wave.position.set(0, 0.52, 0);
      grp.userData.pulseTarget = wave;
      grp.add(wave);
    }
  } else if (kind === 'heater_coil') {
    addBase(1.06, 0.62, 0.08);
    const ceramic = new THREE.Mesh(
      createBeveledChassisGeometry(0.86, 0.12, 0.38, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
    );
    ceramic.position.y = 0.08;
    const coilMat = new THREE.MeshStandardMaterial({
      color: on ? 0xf97316 : 0x64748b,
      emissive: on ? 0xea580c : 0x000000,
      emissiveIntensity: on ? 2.1 : 0,
      metalness: 0.6,
      roughness: 0.28,
    });
    grp.add(ceramic);
    for (let i = 0; i < 9; i++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 18), coilMat);
      loop.rotation.y = Math.PI / 2;
      loop.position.set(-0.32 + i * 0.08, 0.28, 0);
      grp.add(loop);
    }
    if (on) {
      const pt = new THREE.PointLight(0xf97316, 1.5, 2.8);
      pt.position.set(0, 0.45, 0);
      grp.add(pt);
    }
  } else if (kind === 'fuse_holder' || kind === 'circuit_breaker') {
    addBase(0.92, 0.56, 0.08);
    if (kind === 'fuse_holder') {
      const glassTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.52, 16),
        new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, clearcoat: 1 })
      );
      glassTube.rotation.z = Math.PI / 2;
      glassTube.position.set(0, 0.26, 0);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8), copperMat);
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, 0.26, 0);
      grp.add(glassTube, wire);
    } else {
      const box = new THREE.Mesh(
        createBeveledChassisGeometry(0.62, 0.48, 0.38, 0.025),
        new THREE.MeshPhysicalMaterial({ color: 0x334155, roughness: 0.35, clearcoat: 0.5 })
      );
      box.position.y = 0.08;
      const toggle = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.22, 0.14),
        new THREE.MeshStandardMaterial({ color: on ? 0x10b981 : 0xef4444, roughness: 0.3 })
      );
      toggle.position.set(0, 0.62, 0);
      toggle.rotation.z = on ? -0.32 : 0.32;
      grp.add(box, toggle);
    }
    addJack(grp, -0.36, 0.08, 0.22, 0xef4444);
    addJack(grp, 0.36, 0.08, 0.22, 0x2563eb);
  } else if (kind === 'bar_magnet') {
    const nMesh = new THREE.Mesh(
      createBeveledChassisGeometry(0.56, 0.22, 0.28, 0.022),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.35, clearcoat: 0.65 })
    );
    nMesh.position.set(-0.28, 0.01, 0);
    nMesh.castShadow = true;
    const sMesh = new THREE.Mesh(
      createBeveledChassisGeometry(0.56, 0.22, 0.28, 0.022),
      new THREE.MeshPhysicalMaterial({ color: 0x2563eb, roughness: 0.28, metalness: 0.35, clearcoat: 0.65 })
    );
    sMesh.position.set(0.28, 0.01, 0);
    sMesh.castShadow = true;
    grp.add(nMesh, sMesh);
  } else if (kind === 'horseshoe_magnet') {
    const uMesh = new THREE.Mesh(
      createUShapeMagnetGeometry(),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.4, clearcoat: 0.65 })
    );
    uMesh.scale.set(0.75, 0.75, 0.75);
    uMesh.position.set(0, 0.24, 0);
    uMesh.castShadow = true;
    const tipN = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.2), metalChrome);
    tipN.position.set(-0.26, 0.08, 0);
    const tipS = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.2, 0.2),
      new THREE.MeshPhysicalMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.4, clearcoat: 0.65 })
    );
    tipS.position.set(0.26, 0.08, 0);
    grp.add(uMesh, tipN, tipS);
  } else if (kind === 'compass') {
    const caseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.38, 0.14, 28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.26 })
    );
    caseMesh.position.y = 0.07;
    caseMesh.castShadow = true;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.032, 10, 28), metalBrass);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.y = 0.14;
    const tex = createCompassRoseTexture();
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 28),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
    );
    dial.rotation.x = -Math.PI / 2;
    dial.position.y = 0.145;
    const needlePivot = new THREE.Group();
    needlePivot.position.y = 0.175;
    const needleN = new THREE.Mesh(
      new THREE.ConeGeometry(0.038, 0.24, 4),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })
    );
    needleN.rotation.z = -Math.PI / 2;
    needleN.position.x = 0.12;
    const needleS = new THREE.Mesh(
      new THREE.ConeGeometry(0.038, 0.24, 4),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 })
    );
    needleS.rotation.z = Math.PI / 2;
    needleS.position.x = -0.12;
    needlePivot.add(needleN, needleS);
    grp.userData.needleTarget = needlePivot;
    grp.add(caseMesh, bezel, dial, needlePivot);
  } else if (kind === 'iron_filings') {
    const dish = new THREE.Mesh(
      createPetriDishGeometry(0.56, 0.12),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, clearcoat: 1, depthWrite: false })
    );
    dish.position.y = 0.01;
    grp.add(dish);
    for (let i = 0; i < 24; i++) {
      const speck = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.015, 0.018),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.35 })
      );
      const ang = (i / 24) * Math.PI * 2;
      const r = 0.12 + (i % 4) * 0.1;
      speck.position.set(Math.cos(ang) * r, 0.045, Math.sin(ang) * r);
      speck.rotation.y = ang + Math.PI / 2;
      grp.add(speck);
    }
  } else if (kind === 'electroscope') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 24), darkBase);
    base.position.y = 0.05;
    const jar = new THREE.Mesh(
      createBellJarGeometry(0.36, 0.78),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.32,
        roughness: 0.08,
        clearcoat: 1,
        depthWrite: false,
      })
    );
    jar.position.y = 0.1;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 12), metalBrass);
    rod.position.y = 0.66;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), metalBrass);
    knob.position.y = 1.05;
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.2, side: THREE.DoubleSide });
    const leafL = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.28), leafMat);
    leafL.position.set(-0.04, 0.44, 0);
    leafL.rotation.z = 0.18;
    const leafR = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.28), leafMat);
    leafR.position.set(0.04, 0.44, 0);
    leafR.rotation.z = -0.18;
    grp.add(base, jar, rod, knob, leafL, leafR);
  } else if (kind === 'glass_rod') {
    const { group } = buildRealisticChargingRod('positive');
    group.scale.setScalar(0.78);
    group.position.set(0, 0.24, 0);
    group.rotation.z = 0.22;
    grp.add(group);
  } else if (kind === 'plastic_rod') {
    const { group } = buildRealisticChargingRod('negative');
    group.scale.setScalar(0.78);
    group.position.set(0, 0.24, 0);
    group.rotation.z = 0.22;
    grp.add(group);
  } else if (kind === 'silk_cloth') {
    const cloth = new THREE.Mesh(
      createDrapedClothGeometry(0.86, 0.64),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.88, side: THREE.DoubleSide })
    );
    cloth.position.y = 0.02;
    cloth.castShadow = true;
    grp.add(cloth);
  } else if (kind === 'van_de_graaff') {
    addBase(0.82, 0.72, 0.08);
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.74, 20),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45, clearcoat: 1 })
    );
    col.position.y = 0.46;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 24, 20),
      metalChrome
    );
    dome.position.y = 0.94;
    dome.castShadow = true;
    grp.add(col, dome);
    if (on) {
      const spark = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.018, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      spark.rotation.x = Math.PI / 2;
      spark.position.y = 0.94;
      grp.userData.pulseTarget = spark;
      grp.add(spark);
    }
  } else if (kind === 'pith_balls') {
    addBase(0.76, 0.52, 0.08);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.0, 12), metalChrome);
    stand.position.set(-0.24, 0.58, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 12), metalBrass);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(0.02, 1.06, 0);
    grp.add(stand, arm);
    [-1, 1].forEach((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.12, 1.05, 0);
      pivot.rotation.z = side * 0.28;
      const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.56, 6), metalChrome);
      thread.position.y = -0.28;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 })
      );
      ball.position.y = -0.58;
      pivot.add(thread, ball);
      grp.add(pivot);
    });
  } else if (kind === 'ammeter') {
    addDigitalChassis('AMMETER', on ? '1.80 A' : '0.00 A', 0x0ea5e9, '#38bdf8');
  } else if (kind === 'voltmeter') {
    addDigitalChassis('VOLTMETER', on ? '12.0 V' : '0.0 V', 0xf59e0b, '#fbbf24');
  } else if (kind === 'galvanometer') {
    addDigitalChassis('GALVANOMETER', on ? '+140 mA' : '0 mA', 0x10b981, '#34d399');
  } else if (kind === 'ohmmeter') {
    addDigitalChassis('OHMMETER', '12.5 Ω', 0xf97316, '#fb923c');
  } else if (kind === 'oscilloscope') {
    addDigitalChassis('CRO SCOPE', on ? '50 Hz ~' : 'STANDBY', 0x06b6d4, '#22d3ee');
  } else if (kind === 'geiger_counter') {
    addDigitalChassis('GEIGER CPM', on ? '1280 CPM' : '0 CPM', 0xeab308, '#facc15');
    const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.48, 16), metalChrome);
    probe.rotation.z = Math.PI / 2;
    probe.position.set(0.66, 0.24, 0);
    grp.add(probe);
  } else if (kind === 'beaker') {
    const beaker = new THREE.Mesh(
      createBeakerGeometry(0.36, 0.32, 0.84),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.36,
        roughness: 0.06,
        clearcoat: 1,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beaker.position.y = 0.02;
    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.295, 0.5, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.62,
        roughness: 0.1,
        clearcoat: 0.8,
      })
    );
    liquid.position.y = 0.28;
    grp.add(beaker, liquid);
  } else if (kind === 'prism') {
    const prism = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.72, 3),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.55,
        roughness: 0.04,
        ior: 1.52,
        clearcoat: 1,
        reflectivity: 1,
      })
    );
    prism.position.y = 0.38;
    prism.castShadow = true;
    addBase(0.76, 0.76, 0.06);
    grp.add(prism);
  } else if (kind === 'convex_lens' || kind === 'polarizer') {
    addBase(0.72, 0.48, 0.08);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.045, 10, 28),
      kind === 'polarizer' ? metalBrass : metalChrome
    );
    ring.position.y = 0.54;
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, kind === 'polarizer' ? 0.04 : 0.11, 24),
      new THREE.MeshPhysicalMaterial({
        color: kind === 'polarizer' ? 0x34d399 : 0xbae6fd,
        transparent: true,
        opacity: 0.48,
        roughness: 0.06,
        clearcoat: 1,
      })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.54;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.22, 12), metalChrome);
    post.position.y = 0.16;
    grp.add(ring, disc, post);
  } else if (kind === 'laser_pointer') {
    addBase(0.95, 0.44, 0.08);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.76, 20),
      new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2, clearcoat: 0.6 })
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0, 0.28, 0);
    barrel.castShadow = true;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.12, 16), metalBrass);
    tip.rotation.z = Math.PI / 2;
    tip.position.set(0.42, 0.28, 0);
    grp.add(barrel, tip);
    if (on) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 1.85, 10),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.86 })
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.set(1.38, 0.28, 0);
      grp.userData.pulseTarget = beam;
      grp.add(beam);
    }
  } else if (kind === 'young_slit_screen') {
    addBase(1.18, 0.64, 0.08);
    const slitWall = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.84, 0.48), darkBase);
    slitWall.position.set(-0.28, 0.5, 0);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.88, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    screen.position.set(0.38, 0.52, 0);
    grp.add(slitWall, screen);
    [-0.14, 0, 0.14].forEach((fz, i) => {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.64, 0.035),
        new THREE.MeshBasicMaterial({ color: i === 1 ? 0xef4444 : 0xf87171 })
      );
      band.position.set(0.33, 0.52, fz);
      grp.add(band);
    });
  } else if (kind === 'photoelectric_cell') {
    addBase(1.06, 0.62, 0.08);
    const bulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.72, 24),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.34, clearcoat: 1, depthWrite: false })
    );
    bulb.rotation.z = Math.PI / 2;
    bulb.position.y = 0.44;
    const cathode = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.28), metalChrome);
    cathode.position.set(-0.18, 0.44, 0);
    const anode = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 12), metalBrass);
    anode.rotation.z = Math.PI / 2;
    anode.position.set(0.2, 0.44, 0);
    grp.add(bulb, cathode, anode);
    addJack(grp, -0.36, 0.08, 0.25, 0x2563eb);
    addJack(grp, 0.36, 0.08, 0.25, 0xef4444);
  } else if (kind === 'npn_transistor') {
    addBase(0.95, 0.6, 0.08);
    [-0.18, 0, 0.18].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 10), metalChrome);
      leg.position.set(lx, 0.24, 0);
      grp.add(leg);
    });
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.32, 20, 1, false, 0, Math.PI * 1.4),
      new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.25, clearcoat: 0.7 })
    );
    cap.position.y = 0.5;
    grp.add(cap);
    addJack(grp, -0.35, 0.08, 0.24, 0xef4444);
    addJack(grp, 0.35, 0.08, 0.24, 0x2563eb);
  } else if (kind === 'spectrum_tube') {
    addBase(1.18, 0.58, 0.08);
    [-0.44, 0.44].forEach((px) => {
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.44, 16), metalChrome);
      holder.position.set(px, 0.3, 0);
      grp.add(holder);
    });
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.84, 18),
      new THREE.MeshPhysicalMaterial({
        color: 0xc4b5fd,
        emissive: 0x8b5cf6,
        emissiveIntensity: on ? 1.85 : 0.15,
        transparent: true,
        opacity: 0.86,
      })
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.y = 0.42;
    grp.add(tube);
  } else if (kind === 'radiation_shield') {
    addBase(0.76, 0.52, 0.08);
    const shield = new THREE.Mesh(
      createBeveledChassisGeometry(0.16, 0.76, 0.46, 0.015),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.82, roughness: 0.28 })
    );
    shield.position.y = 0.08;
    shield.castShadow = true;
    grp.add(shield);
  } else if (kind === 'eddy_pendulum') {
    addBase(1.06, 0.68, 0.08);
    [-0.36, 0.36].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.08, 12), metalChrome);
      post.position.set(px, 0.62, -0.14);
      grp.add(post);
    });
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.84, 12), metalBrass);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, 1.14, -0.14);
    const swingPivot = new THREE.Group();
    swingPivot.position.set(0, 1.14, -0.14);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 10), metalChrome);
    arm.position.y = -0.34;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.04), copperMat);
    plate.position.y = -0.7;
    swingPivot.add(arm, plate);
    if (on) grp.userData.swingTarget = swingPivot;
    grp.add(crossbar, swingPivot);
  } else if (kind === 'solar_panel') {
    addBase(0.95, 0.64, 0.08);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.42, 12), metalChrome);
    stand.position.y = 0.28;
    grp.add(stand);
    const panelGrp = new THREE.Group();
    panelGrp.position.set(0, 0.52, 0);
    panelGrp.rotation.x = -0.52;
    const frame = new THREE.Mesh(
      createBeveledChassisGeometry(0.96, 0.05, 0.68, 0.015),
      metalChrome
    );
    frame.castShadow = true;
    const tex = createSolarCellTexture();
    const cells = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.6),
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.15, metalness: 0.3, clearcoat: 0.9 })
    );
    cells.rotation.x = -Math.PI / 2;
    cells.position.y = 0.053;
    panelGrp.add(frame, cells);
    grp.add(panelGrp);
  } else if (kind === 'wind_turbine') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.1, 20), darkBase);
    base.position.y = 0.05;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.095, 1.38, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.22, clearcoat: 0.6 })
    );
    pole.position.set(0, 0.74, -0.05);
    pole.castShadow = true;
    const nacelle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.09, 0.28, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.2, clearcoat: 0.65 })
    );
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(0, 1.42, -0.05);
    const hub = new THREE.Group();
    hub.position.set(0, 1.42, 0.1);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.15, 14), metalChrome);
    nose.rotation.x = Math.PI / 2;
    hub.add(nose);
    for (let b = 0; b < 3; b++) {
      const bGrp = new THREE.Group();
      bGrp.rotation.z = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.62, 0.02),
        new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.2, clearcoat: 0.65 })
      );
      blade.position.y = 0.32;
      blade.rotation.y = 0.18;
      blade.castShadow = true;
      bGrp.add(blade);
      hub.add(bGrp);
    }
    grp.userData.spinTarget = hub;
    grp.add(base, pole, nacelle, hub);
  } else if (kind === 'hydro_turbine') {
    addBase(0.98, 0.72, 0.08);
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.38, 0.12, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x0284c7, transparent: true, opacity: 0.62, clearcoat: 0.9 })
    );
    basin.position.y = 0.14;
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.6, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 16), metalBrass);
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    for (let i = 0; i < 6; i++) {
      const paddle = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.09, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5, roughness: 0.26 })
      );
      const a = (i * Math.PI) / 3;
      paddle.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0);
      paddle.rotation.z = a;
      wheel.add(paddle);
    }
    grp.userData.spinTarget = wheel;
    grp.add(basin, wheel);
  }

  return grp;
}
