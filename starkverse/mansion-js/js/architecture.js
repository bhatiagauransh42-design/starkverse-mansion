import * as THREE from "three";

/**
 * Hand-crafted Malibu Point 10880 architectural reconstruction:
 * - Upper Level (Y = 0.0): Cantilevered Glass Living Rotunda, Curved Roof with Skylights,
 *   Sunken Lounge, Fireplace, Bar, Infinity Pool Terrace & Motor Court Courtyard.
 * - Underground Level (Y = -7.0): Workshop & Garage Bunker, Curved Cliffside Ocean Glass,
 *   Glowing Cyan Floor Strips, 4 Hall of Armor Bays (MK2, MK3, MK5, MK42), Rotary Suit Hub,
 *   J.A.R.V.I.S. Holographic Console, DUM-E Robotic Arm, and 2 Sculpted Supercars.
 * - Synchronized AABB colliders guarantee rock-solid floor/wall physics (zero falling!).
 */
export function buildStarkMansion(scene, mats) {
  const colliders = [];   // { minX, maxX, minY, maxY, minZ, maxZ }
  const floors = [];      // { minX, maxX, minZ, maxZ, y }
  const doors = [];       // { mesh, closedPos, openPos, isOpen, progress }
  const interactables = []; // { id, category, label, pos, radius, data, onActivate }
  const interiorLights = [];

  function addBox(w, h, d, x, y, z, mat, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = Boolean(opts.cast);
    m.receiveShadow = opts.receive !== false;
    (opts.parent || scene).add(m);
    if (opts.solid) {
      colliders.push({
        minX: x - w / 2, maxX: x + w / 2,
        minY: y - h / 2, maxY: y + h / 2,
        minZ: z - d / 2, maxZ: z + d / 2,
      });
    }
    return m;
  }

  function addFloorSlab(minX, maxX, minZ, maxZ, y) {
    floors.push({ minX, maxX, minZ, maxZ, y });
  }

  // =========================================================================
  // 1. UPPER LEVEL (Y = 0.0) — LIVING ROTUNDA, TERRACE & COURTYARD
  // =========================================================================
  const upperFloor = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 19.2, 0.5, 48), mats.marbleFloor);
  upperFloor.position.set(0, -0.25, 0);
  upperFloor.receiveShadow = true;
  scene.add(upperFloor);
  addFloorSlab(-20, 44, -22, 22, 0.0);

  // Cantilevered Curved Sculpted Roof with Circular Skylight Ring
  const roofShape = new THREE.Shape();
  roofShape.absarc(0, 0, 21.5, 0, Math.PI * 2, false);
  const skylight = new THREE.Path();
  skylight.absarc(-1, 0, 3.6, 0, Math.PI * 2, true);
  roofShape.holes.push(skylight);
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.7, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.2, curveSegments: 40 });
  roofGeo.rotateX(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, mats.concreteWhite);
  roof.position.set(0, 6.2, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  scene.add(roof);

  // Skylight Glass Dome
  const skyGlass = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.14, 32), mats.glass);
  skyGlass.position.set(-1, 5.95, 0);
  scene.add(skyGlass);

  // Curved Floor-to-Ceiling Panoramic Ocean Glass Panels + Mullions (West / Ocean Arc)
  const glassCount = 12;
  for (let i = 0; i < glassCount; i++) {
    const a = (Math.PI * 0.42) + (i / (glassCount - 1)) * (Math.PI * 1.16);
    const r = 17.8;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.5, 5.2), mats.glass);
    pane.position.set(gx, 2.75, gz);
    pane.rotation.y = -a;
    scene.add(pane);

    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.8, 0.24), mats.darkMetal);
    mullion.position.set(gx, 2.9, gz);
    mullion.rotation.y = -a;
    mullion.castShadow = true;
    scene.add(mullion);
  }

  // Dramatic Structural Curved Back Wall (East Interior Wall)
  addBox(0.8, 5.6, 11.0, 12.5, 2.8, -5.5, mats.concreteWhite, { cast: true, solid: true });
  addBox(0.8, 5.6, 8.5, 12.5, 2.8, 7.8, mats.concreteWhite, { cast: true, solid: true });

  // Sliding Glass Terrace Door (interactive!)
  const terraceDoor = addBox(0.18, 4.4, 3.6, 12.5, 2.2, 1.8, mats.glass);
  const tDoorObj = {
    mesh: terraceDoor,
    closedPos: terraceDoor.position.clone(),
    openPos: terraceDoor.position.clone().add(new THREE.Vector3(0, 0, -3.4)),
    isOpen: false,
    progress: 0,
  };
  doors.push(tDoorObj);
  interactables.push({
    id: "door_terrace",
    category: "door",
    label: () => (tDoorObj.isOpen ? "Close Courtyard Glass Door" : "Open Courtyard Glass Door"),
    pos: new THREE.Vector3(12.5, 1.6, 1.8),
    radius: 4.5,
    onActivate: () => { tDoorObj.isOpen = !tDoorObj.isOpen; },
  });

  // Living Rotunda Designer Furniture (Sunken Lounge Rug, Curved Sofas, Coffee Table, Fireplace, Bar)
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.04, 36), mats.fabricDark);
  rug.position.set(-4.5, 0.02, 0.5);
  rug.receiveShadow = true;
  scene.add(rug);

  // Sectional Sofa Arrangement
  addBox(5.2, 0.52, 1.5, -4.5, 0.26, -3.0, mats.leatherCream, { cast: true, solid: true });
  addBox(5.2, 0.88, 0.35, -4.5, 0.44, -3.65, mats.leatherCream, { cast: true });
  addBox(1.5, 0.52, 4.6, -7.8, 0.26, -0.5, mats.leatherCream, { cast: true, solid: true });
  addBox(0.35, 0.88, 4.6, -8.45, 0.44, -0.5, mats.leatherCream, { cast: true });
  // Glass & Chrome Coffee Table
  addBox(3.4, 0.08, 1.8, -4.5, 0.44, -0.2, mats.glass);
  addBox(3.0, 0.36, 1.4, -4.5, 0.18, -0.2, mats.chrome, { cast: true });

  // Modern Walnut & Marble Bar Counter
  addBox(6.8, 1.05, 1.3, 4.5, 0.525, -7.5, mats.walnut, { cast: true, solid: true });
  addBox(7.0, 0.08, 1.5, 4.5, 1.08, -7.5, mats.marbleFloor, { cast: true });
  for (let i = 0; i < 4; i++) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.72, 16), mats.chrome);
    stool.position.set(2.4 + i * 1.4, 0.36, -6.1);
    stool.castShadow = true;
    scene.add(stool);
  }

  // Sculptural Centerpiece Glass Fireplace Pillar
  const fireBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.55, 24), mats.darkMetal);
  fireBase.position.set(-4.5, 0.275, 4.6);
  scene.add(fireBase);
  const fireGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.6, 16), mats.warmGlow);
  fireGlow.position.set(-4.5, 0.82, 4.6);
  scene.add(fireGlow);
  const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.8, 16), mats.chrome);
  flue.position.set(-4.5, 3.6, 4.6);
  scene.add(flue);

  // Warm Interior Ceiling Downlights (Living Rotunda)
  const lrLight1 = new THREE.PointLight("#ffe8c8", 42, 34, 1.6);
  lrLight1.position.set(-3.5, 5.1, 0);
  scene.add(lrLight1);
  interiorLights.push(lrLight1);

  const lrLight2 = new THREE.PointLight("#ffdcb0", 30, 26, 1.6);
  lrLight2.position.set(5.5, 5.1, -5.5);
  scene.add(lrLight2);
  interiorLights.push(lrLight2);

  // =========================================================================
  // 2. INFINITY POOL TERRACE (North-West Cantilever Deck)
  // =========================================================================
  addBox(16.0, 0.45, 13.0, -9.5, -0.225, -18.5, mats.travertineDeck, { receive: true });
  const poolBasin = addBox(10.5, 0.32, 5.8, -11.5, -0.05, -21.0, mats.poolWater);
  // Glass Infinity Pool Safety Railings
  addBox(16.0, 1.05, 0.08, -9.5, 0.525, -24.8, mats.glass, { solid: true });
  // Pool Loungers
  for (let i = 0; i < 3; i++) {
    addBox(0.95, 0.32, 2.2, -13.5 + i * 2.4, 0.16, -15.4, mats.leatherCream, { cast: true });
    addBox(0.95, 0.36, 0.15, -13.5 + i * 2.4, 0.34, -14.3, mats.walnut, { cast: true });
  }

  // =========================================================================
  // 3. MOTOR COURT COURTYARD (East Entrance Plaza + Modern Sculpture + Palms)
  // =========================================================================
  addBox(28.0, 0.45, 34.0, 27.0, -0.225, 0, mats.travertineDeck, { receive: true });
  // Circular Plaza Ring & Modern Chrome Sculpture
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.2, 36), mats.darkMetal);
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.set(27.0, 0.02, 0);
  scene.add(plazaRing);
  const sculpture = new THREE.Mesh(new THREE.TorusKnotGeometry(1.45, 0.28, 72, 16), mats.chrome);
  sculpture.position.set(27.0, 2.2, 0);
  sculpture.castShadow = true;
  scene.add(sculpture);

  // Coastal California Palms around the courtyard perimeter
  const palmSpots = [[18, -12], [18, 12], [36, -13], [36, 13], [38, -2]];
  palmSpots.forEach(([px, pz]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 7.6, 8), mats.walnut);
    trunk.position.set(px, 3.8, pz);
    trunk.castShadow = true;
    scene.add(trunk);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 3.4, 4),
        new THREE.MeshStandardMaterial({ color: "#3f6939", roughness: 0.85 })
      );
      frond.position.set(px + Math.cos(a) * 1.4, 7.4, pz + Math.sin(a) * 1.4);
      frond.rotation.z = Math.cos(a) * 1.15;
      frond.rotation.x = -Math.sin(a) * 1.15;
      scene.add(frond);
    }
  });

  // =========================================================================
  // 4. UNDERGROUND WORKSHOP, GARAGE & HALL OF ARMOR (Y = -7.0)
  // =========================================================================
  const WY = -7.0;
  addBox(34.0, 0.4, 26.0, 0, WY - 0.2, 0, mats.workshopFloor, { receive: true });
  addFloorSlab(-17, 17, -13, 13, WY);
  // Bunker Walls & Ceiling
  addBox(34.0, 0.4, 26.0, 0, WY + 5.6, 0, mats.bunkerConcrete);
  addBox(34.0, 5.6, 0.6, 0, WY + 2.8, -13.0, mats.bunkerConcrete, { solid: true });
  addBox(34.0, 5.6, 0.6, 0, WY + 2.8, 13.0, mats.bunkerConcrete, { solid: true });
  addBox(0.6, 5.6, 26.0, 17.0, WY + 2.8, 0, mats.bunkerConcrete, { solid: true });
  // Huge Ocean-Facing Panoramic Glass Window in the Workshop (West Wall)
  addBox(0.18, 4.8, 18.0, -16.8, WY + 2.4, 0, mats.glass, { solid: true });
  // Subtle Cyan Floor LED Strips leading to the Hall of Armor
  for (let i = -3; i <= 3; i++) {
    addBox(0.12, 0.03, 16.0, i * 3.8, WY + 0.015, 0, mats.cyanGlow);
  }

  // Central Rotary Suit Hub Turntable
  const hubGroup = new THREE.Group();
  hubGroup.position.set(-2.5, WY, 0);
  const hubDisk = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.22, 40), mats.darkMetal);
  hubDisk.position.y = 0.11;
  hubDisk.receiveShadow = true;
  hubGroup.add(hubDisk);
  const hubRing = new THREE.Mesh(new THREE.TorusGeometry(3.75, 0.06, 12, 48), mats.cyanGlow);
  hubRing.rotation.x = Math.PI / 2;
  hubRing.position.y = 0.23;
  hubGroup.add(hubRing);
  scene.add(hubGroup);

  // 4 Sculpted Iron Man Suits inside Glowing Hexagonal Hall of Armor Bays (North Wall)
  const suitDefs = [
    {
      id: "mk2", x: -7.5, title: "MARK II — FLIGHT PROTOTYPE", sub: "Hall of Armor • Bay 01",
      body: mats.armorSilver, trim: mats.chrome, audio: "whichsuit.wav",
      desc: "First flight-capable chromed titanium-nickel armor engineered in the Malibu workshop.",
      specs: [["ALLOY", "Titanium-Nickel"], ["POWER", "3.0 GJ/s Arc RT"], ["CEILING", "85,000 ft"], ["STATUS", "DISPLAY"]],
    },
    {
      id: "mk3", x: -2.5, title: "MARK III — COMBAT EXOSYSTEM", sub: "Hall of Armor • Bay 02",
      body: mats.armorRed, trim: mats.armorGold, audio: "whichsuit.wav",
      desc: "Iconic gold-titanium combat armor resolving high-altitude icing with palm repulsors.",
      specs: [["ALLOY", "Gold-Titanium"], ["ORDNANCE", "Repulsors / Unibeam"], ["POWER", "Palladium RT"], ["STATUS", "ARCHIVE"]],
    },
    {
      id: "mk5", x: 2.5, title: "MARK V — PORTABLE SUITCASE", sub: "Hall of Armor • Bay 03",
      body: mats.armorRed, trim: mats.armorSilver, audio: "whichsuit.wav",
      desc: "Accordion-folding emergency armor deployed from a reinforced titanium briefcase.",
      specs: [["MASS", "31.4 kg"], ["DEPLOY", "12 Seconds"], ["TYPE", "Rapid Field"], ["STATUS", "MONACO ARCHIVE"]],
    },
    {
      id: "mk42", x: 7.5, title: "MARK XLII — PREHENSILE SUIT", sub: "Hall of Armor • Bay 04",
      body: mats.armorCreamGold, trim: mats.armorRed, audio: "whichsuit.wav",
      desc: "Autonomous micro-thruster armor tracking sub-dermal neural beacons inside the workshop.",
      specs: [["MODULES", "48 Independent"], ["CONTROL", "Sub-Dermal"], ["CORE", "Micro-RT Array"], ["STATUS", "CALIBRATING"]],
    },
  ];

  suitDefs.forEach((s) => {
    const bayZ = -11.4;
    // Glowing Hex Backplate
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.1, 0.14), mats.hexBayGlow);
    back.position.set(s.x, WY + 2.05, bayZ - 0.9);
    scene.add(back);
    // Bay Frame
    addBox(0.24, 4.3, 1.8, s.x - 1.4, WY + 2.15, bayZ, mats.darkMetal);
    addBox(0.24, 4.3, 1.8, s.x + 1.4, WY + 2.15, bayZ, mats.darkMetal);
    addBox(3.04, 0.24, 1.8, s.x, WY + 4.3, bayZ, mats.darkMetal);
    addBox(3.04, 0.22, 1.8, s.x, WY + 0.11, bayZ, mats.darkMetal);
    // Front Reflective Glass Bay Shield
    const bayGlass = new THREE.Mesh(new THREE.BoxGeometry(2.55, 4.0, 0.06), mats.glass);
    bayGlass.position.set(s.x, WY + 2.1, bayZ + 0.85);
    scene.add(bayGlass);

    // Sculpted Proportional Iron Man Armor Figure
    const suit = new THREE.Group();
    suit.position.set(s.x, WY + 0.22, bayZ);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.21, 0.72, 14), s.body);
    torso.position.y = 1.32;
    suit.add(torso);
    const chestRT = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 16), mats.cyanGlow);
    chestRT.rotation.x = Math.PI / 2;
    chestRT.position.set(0, 1.44, 0.27);
    suit.add(chestRT);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), s.trim);
    head.scale.set(0.92, 1.12, 0.98);
    head.position.y = 1.86;
    suit.add(head);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), mats.cyanGlow);
    eyes.position.set(0, 1.88, 0.13);
    suit.add(eyes);
    [-0.36, 0.36].forEach((ax) => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), s.body);
      sh.position.set(ax, 1.6, 0);
      suit.add(sh);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.68, 12), s.trim);
      arm.position.set(ax * 1.05, 1.18, 0);
      suit.add(arm);
    });
    [-0.14, 0.14].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.92, 12), s.body);
      leg.position.set(lx, 0.48, 0);
      suit.add(leg);
    });
    scene.add(suit);

    interactables.push({
      id: `suit_${s.id}`,
      category: "dossier",
      label: () => `Inspect ${s.title}`,
      pos: new THREE.Vector3(s.x, WY + 1.4, bayZ + 1.1),
      radius: 4.0,
      data: s,
    });
  });

  // J.A.R.V.I.S. Holographic Workstation Desk
  addBox(3.8, 0.92, 1.6, -2.5, WY + 0.46, 5.2, mats.darkMetal, { solid: true });
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.55), mats.jarvisScreen);
  holo.position.set(-2.5, WY + 1.85, 5.2);
  scene.add(holo);
  interactables.push({
    id: "jarvis_desk",
    category: "jarvis",
    label: () => "Access J.A.R.V.I.S. Mainframe Console",
    pos: new THREE.Vector3(-2.5, WY + 1.2, 5.2),
    radius: 4.2,
  });

  // DUM-E Robotic Arm next to the Rotary Hub
  const dume = new THREE.Group();
  dume.position.set(-7.6, WY, 2.2);
  addBox(0.9, 0.3, 0.9, 0, 0.15, 0, mats.darkMetal, { parent: dume });
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.1, 10), mats.chrome);
  arm1.position.set(0.25, 1.2, 0);
  arm1.rotation.z = -0.25;
  dume.add(arm1);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.5, 10), mats.darkMetal);
  arm2.position.set(1.0, 2.25, 0);
  arm2.rotation.z = -1.25;
  dume.add(arm2);
  scene.add(dume);

  // Sculpted Supercar Silhouettes in the Underground Garage Bay (East Side)
  function buildSupercar(x, z, bodyMat, label) {
    const car = new THREE.Group();
    car.position.set(x, WY, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 2.0), bodyMat);
    body.position.y = 0.58;
    body.castShadow = true;
    car.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 1.66), mats.glass);
    cabin.position.set(-0.2, 1.12, 0);
    car.add(cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 20);
    wheelGeo.rotateX(Math.PI / 2);
    [[-1.35, -0.95], [-1.35, 0.95], [1.35, -0.95], [1.35, 0.95]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, mats.darkMetal);
      w.position.set(wx, 0.36, wz);
      car.add(w);
    });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 1.6), mats.warmGlow);
    hl.position.set(-2.21, 0.65, 0);
    car.add(hl);
    scene.add(car);

    interactables.push({
      id: `car_${label}`,
      category: "dossier",
      label: () => `Inspect ${label}`,
      pos: new THREE.Vector3(x, WY + 0.9, z),
      radius: 4.5,
      data: {
        title: label.toUpperCase(),
        sub: "Underground Vehicle Bay • Stark Collection",
        audio: "accessing.wav",
        desc: "Custom-tuned exotic stored inside Tony Stark's subterranean Malibu garage.",
        specs: [["DRIVETRAIN", "AWD Performance"], ["BAY", "Malibu Sub-Level 01"], ["POWER", "Peak Track Spec"], ["STATUS", "READY"]],
      },
    });
  }
  buildSupercar(10.5, 1.5, mats.carSilver, "Audi R8 e-tron Prototype");
  buildSupercar(10.5, 6.2, mats.carRed, "1932 Ford Hot-Rod Tribute");

  // Crisp Workshop Lighting
  const wsLight1 = new THREE.PointLight("#dcf4ff", 48, 32, 1.5);
  wsLight1.position.set(-2.5, WY + 4.8, 0);
  scene.add(wsLight1);
  interiorLights.push(wsLight1);

  const wsLight2 = new THREE.PointLight("#00c8e8", 32, 24, 1.5);
  wsLight2.position.set(0, WY + 3.8, -9.0);
  scene.add(wsLight2);
  interiorLights.push(wsLight2);

  const wsLight3 = new THREE.PointLight("#ffe8cc", 28, 22, 1.6);
  wsLight3.position.set(10.5, WY + 4.5, 3.8);
  scene.add(wsLight3);
  interiorLights.push(wsLight3);

  // Subtle Vertical Transit Pad (Living <-> Workshop Lift!)
  function addLiftPad(x, y, z, targetKey, labelText) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.12, 28), mats.cyanGlow);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.03, z);
    scene.add(ring);
    interactables.push({
      id: `lift_${targetKey}_${y}`,
      category: "goto",
      label: () => labelText,
      pos: new THREE.Vector3(x, y + 1.0, z),
      radius: 3.2,
      target: targetKey,
    });
  }
  addLiftPad(8.5, 0.0, 7.2, "workshop", "Take Elevator Down to Workshop & Hall of Armor");
  addLiftPad(8.5, WY, -5.8, "living", "Take Elevator Up to Main Living Rotunda");

  return {
    colliders,
    floors,
    doors,
    interactables,
    interiorLights,
    hubGroup,
    sculpture,
    holo,
  };
}
