import * as THREE from "three";
import { clamp, damp, lerp, smoothstep } from "./utils/math.js";

const Y = new THREE.Vector3(0, 1, 0);
// first-person view: parts of the rider drawn with this are invisible to the camera but still cast their shadow
const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/* ---------- procedural adventure motorcycle + rider ---------- */
function tube(points, r, mat, seg = 24) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, 10, false), mat); m.castShadow = true; return m;
}
function mesh(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale); m.castShadow = true; m.receiveShadow = true; return m;
}

function shock(mats, top, bot) {
  const g = new THREE.Group(), len = top.distanceTo(bot);
  const pts = []; for (let i = 0; i <= 96; i++) { const a = i / 96; pts.push(new THREE.Vector3(Math.cos(a * Math.PI * 14) * 0.032, Math.sin(a * Math.PI * 14) * 0.032, -len / 2 + 0.05 + a * (len - 0.12))); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0085, 6, false), mats.spring));
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 10), mats.chrome, [0, 0, 0], [Math.PI / 2, 0, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.028, 0.028, len * 0.45, 12), mats.dark, [0, 0, -len * 0.22], [Math.PI / 2, 0, 0]));
  g.position.copy(top).lerp(bot, 0.5); g.lookAt(bot); return g;
}
function spokeBlurTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  const grd = x.createRadialGradient(128, 128, 16, 128, 128, 128);
  grd.addColorStop(0, "rgba(220,224,230,0)"); grd.addColorStop(0.2, "rgba(220,224,230,.6)"); grd.addColorStop(0.62, "rgba(200,206,214,.32)");
  grd.addColorStop(0.95, "rgba(228,232,238,.5)"); grd.addColorStop(1, "rgba(228,232,238,0)");
  x.fillStyle = grd; x.beginPath(); x.arc(128, 128, 128, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "rgba(255,255,255,.1)"; for (let r = 28; r < 124; r += 6) { x.lineWidth = 1 + (r % 3) * 0.6; x.beginPath(); x.arc(128, 128, r, 0, Math.PI * 2); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function plateTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 160; const x = c.getContext("2d");
  x.fillStyle = "#b3201b"; x.fillRect(0, 0, 256, 160); x.strokeStyle = "#f4efe6"; x.lineWidth = 6; x.strokeRect(6, 6, 244, 148);
  x.fillStyle = "#f4efe6"; x.textAlign = "center"; x.font = "bold 50px 'Noto Sans Devanagari', 'Mangal', sans-serif";
  x.fillText("बा ९९ प", 128, 68); x.fillText("२०२६", 128, 130);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function buildWheel(radius, mats, front) {
  const g = new THREE.Group();
  const tire = mesh(new THREE.TorusGeometry(radius - 0.055, 0.058, 14, 48), mats.rubber); tire.rotation.y = Math.PI / 2; g.add(tire);
  // knobby tread: small blocks around the tyre
  const knob = new THREE.BoxGeometry(0.1, 0.03, 0.035);
  const knobs = new THREE.InstancedMesh(knob, mats.rubber, 40);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
    m4.compose(new THREE.Vector3(i % 2 ? 0.02 : -0.02, Math.cos(a) * radius, Math.sin(a) * radius), q, new THREE.Vector3(1, 1, 1));
    knobs.setMatrixAt(i, m4);
  }
  knobs.castShadow = true; g.add(knobs);
  const rim = mesh(new THREE.TorusGeometry(radius - 0.11, 0.014, 8, 48), mats.chrome); rim.rotation.y = Math.PI / 2; g.add(rim);
  const hub = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16), mats.alu, [0, 0, 0], [0, 0, Math.PI / 2]); g.add(hub);
  const spokes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.005, 0.005, radius - 0.12, 5), mats.chrome, 28);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, side = i % 2 ? 0.035 : -0.035;
    q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
    m4.compose(new THREE.Vector3(side, Math.cos(a) * (radius - 0.12) / 2, Math.sin(a) * (radius - 0.12) / 2), q, new THREE.Vector3(1, 1, 1));
    spokes.setMatrixAt(i, m4);
  }
  g.add(spokes);
  // motion-blurred spoke disc: fades in as the wheel spins up (individual spokes strobe at speed)
  const blur = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.115, 48), mats.spokeBlur); blur.rotation.y = Math.PI / 2; blur.renderOrder = 2; g.add(blur);
  g.userData = { spokes, knobs, blur };
  if (front) g.add(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.008, 28), mats.disc, [0.065, 0, 0], [0, 0, Math.PI / 2]));
  else g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.008, 28), mats.disc, [-0.065, 0, 0], [0, 0, Math.PI / 2]), mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), mats.dark, [0.07, 0, 0], [0, 0, Math.PI / 2]));
  return g;
}

/** Race number board (white with a bold number). */
function numberTexture(num) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 200;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f4f2"; g.fillRect(0, 0, 256, 200);
  g.fillStyle = "#14161a"; g.font = "800 150px 'Inter Tight', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(num, 128, 108);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildMotorcycle() {
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0x1d3f6e, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }),
    paint2: new THREE.MeshPhysicalMaterial({ color: 0xd9dde3, metalness: 0.4, roughness: 0.3, clearcoat: 1 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.6, roughness: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe6e9ee, metalness: 1, roughness: 0.12 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xa9aeb5, metalness: 0.9, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x232427, metalness: 0.5, roughness: 0.55 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0, roughness: 0.92 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x3a2a20, metalness: 0, roughness: 0.7 }),
    disc: new THREE.MeshStandardMaterial({ color: 0xbcc0c6, metalness: 0.95, roughness: 0.25 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xaac4dd, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.35 }),
    mirror: new THREE.MeshStandardMaterial({ color: 0x5b6875, metalness: 0.5, roughness: 0.22 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 0.4 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a1a, emissiveIntensity: 0.6 }),
    amber: new THREE.MeshStandardMaterial({ color: 0x4a2a00, emissive: 0xff9a1a, emissiveIntensity: 0.2 }),
    plate: new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.6 }),
    spring: new THREE.MeshStandardMaterial({ color: 0xd8a21c, metalness: 0.7, roughness: 0.35 }),
    chain: new THREE.MeshStandardMaterial({ color: 0x5a5d63, metalness: 0.9, roughness: 0.4 }),
    caliper: new THREE.MeshStandardMaterial({ color: 0xc0392b, metalness: 0.4, roughness: 0.4 }),
    spokeBlur: new THREE.MeshStandardMaterial({ map: spokeBlurTexture(), color: 0x9aa1ab, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, metalness: 0.75, roughness: 0.4 }),
    // rider
    jacket: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.8 }),
    jacketAccent: new THREE.MeshStandardMaterial({ color: 0x3d7bff, roughness: 0.6 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.85 }),
    boots: new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.7 }),
    helmet: new THREE.MeshPhysicalMaterial({ color: 0xeef0f3, metalness: 0.2, roughness: 0.25, clearcoat: 1 }),
    visor: new THREE.MeshPhysicalMaterial({ color: 0x0b1220, metalness: 0.9, roughness: 0.05, clearcoat: 1 }),
    gloves: new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.75 }),
    pack: new THREE.MeshStandardMaterial({ color: 0x5d4b33, roughness: 0.85 }),
  };

  const root = new THREE.Group(); root.name = "motorcycle";
  const lean = new THREE.Group(); root.add(lean);           // rolls around the contact line
  const body = new THREE.Group(); lean.add(body);            // suspension bob (sprung mass)

  // wheels
  const rearWheel = buildWheel(0.34, mats, false); rearWheel.position.set(0, 0.34, 0.72); lean.add(rearWheel);
  const steer = new THREE.Group(); steer.position.set(0, 1.0, -0.52); steer.rotation.x = -0.45; body.add(steer); // steering head (rake)
  const forkLower = new THREE.Group(); steer.add(forkLower);
  const frontWheel = buildWheel(0.37, mats, true);
  const axleLocal = new THREE.Vector3(0, -0.74, -0.05); frontWheel.position.copy(axleLocal); frontWheel.rotation.x = 0.45; forkLower.add(frontWheel);
  for (const x of [-0.1, 0.1]) {
    steer.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 12), mats.chrome, [x, -0.2, 0]));
    forkLower.add(mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.42, 12), mats.dark, [x, -0.55, -0.02]));
  }
  forkLower.add(mesh(new THREE.TorusGeometry(0.39, 0.05, 6, 20, 1.2), mats.paint2, [0, -0.74, -0.04], [0.3, Math.PI / 2, 0], [1, 1, 1.4])); // high fender
  // headlight, screen, bars, mirrors
  steer.add(mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.12, 24), mats.dark, [0, 0.05, -0.12], [Math.PI / 2 - 0.45, 0, 0]));
  const lens = mesh(new THREE.CircleGeometry(0.085, 24), mats.head, [0, 0.03, -0.185], [-0.45 + Math.PI, 0, 0]); lens.rotation.set(0.45, Math.PI, 0); steer.add(lens);
  const screen = mesh(new THREE.PlaneGeometry(0.32, 0.3), mats.glass, [0, 0.27, -0.12], [-0.2, 0, 0]); screen.userData.tourer = true; steer.add(screen);
  steer.add(mesh(new THREE.BoxGeometry(0.16, 0.08, 0.06), mats.dark, [0, 0.17, -0.02], [0.3, 0, 0])); // instruments
  const bar = tube([[-0.4, 0.19, 0.16], [-0.2, 0.17, 0.08], [0, 0.16, 0.06], [0.2, 0.17, 0.08], [0.4, 0.19, 0.16]], 0.013, mats.chrome); steer.add(bar);
  for (const x of [-0.38, 0.38]) {
    steer.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10), mats.rubber, [x, 0.19, 0.155], [0, 0, Math.PI / 2]));
    steer.add(tube([[x * 0.75, 0.2, 0.1], [x * 0.85, 0.36, 0.08], [x * 0.95, 0.42, 0.06]], 0.006, mats.dark, 8));
    steer.add(mesh(new THREE.CircleGeometry(0.045, 16), mats.chrome, [x * 0.95, 0.44, 0.06], [0, Math.PI, 0]));
    steer.add(mesh(new THREE.CircleGeometry(0.038, 16), mats.mirror, [x * 0.95, 0.44, 0.064])); // mirror glass, facing the rider
    steer.add(mesh(new THREE.BoxGeometry(0.03, 0.02, 0.05), mats.amber, [x * 0.45, -0.02, -0.1]));
  }
  // frame
  body.add(tube([[0, 1.02, -0.5], [0, 0.98, -0.2], [0, 0.92, 0.2], [0, 0.85, 0.55], [0, 0.82, 0.85]], 0.03, mats.frame));
  body.add(tube([[0, 0.98, -0.48], [0, 0.65, -0.42], [0, 0.32, -0.25], [0, 0.26, 0.05], [0, 0.4, 0.2]], 0.028, mats.frame));
  for (const x of [-0.12, 0.12]) {
    body.add(tube([[x, 0.42, 0.18], [x, 0.38, 0.45], [x * 0.9, 0.34, 0.72]], 0.026, mats.frame));       // swingarm
    body.add(shock(mats, new THREE.Vector3(x * 0.85, 0.86, 0.3), new THREE.Vector3(x * 0.95, 0.42, 0.62)));   // coil-over shock
    const bars = tube([[x * 1.6, 0.95, -0.42], [x * 2.6, 0.72, -0.3], [x * 2.3, 0.45, -0.1], [x, 0.3, 0.0]], 0.014, mats.dark); bars.userData.tourer = true; body.add(bars); // crash bars
  }
  // fuel tank + side panels
  const tank = mesh(new THREE.SphereGeometry(0.2, 28, 18), mats.paint, [0, 1.02, -0.2], [0.12, 0, 0], [1.12, 0.78, 1.7]); tank.userData.tourer = true; body.add(tank);
  const stripe = mesh(new THREE.SphereGeometry(0.205, 28, 18, 0, Math.PI * 2, 0.35, 0.25), mats.paint2, [0, 1.02, -0.2], [0.12, 0, 0], [1.13, 0.79, 1.71]); stripe.userData.tourer = true; body.add(stripe);
  for (const x of [-0.16, 0.16]) body.add(mesh(new THREE.BoxGeometry(0.03, 0.16, 0.26), mats.paint, [x, 0.72, 0.2], [0, 0, 0]));
  // seat
  body.add(mesh(new THREE.CapsuleGeometry(0.12, 0.5, 6, 12), mats.leather, [0, 0.92, 0.32], [Math.PI / 2 - 0.08, 0, 0], [1.05, 1, 0.55]));
  // engine
  body.add(mesh(new THREE.BoxGeometry(0.26, 0.24, 0.32), mats.alu, [0, 0.42, -0.08]));
  body.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.28, 24), mats.alu, [0, 0.38, 0.02], [0, 0, Math.PI / 2]));
  for (let k = 0; k < 7; k++) body.add(mesh(new THREE.BoxGeometry(0.2 - k * 0.006, 0.016, 0.17), mats.dark, [0, 0.56 + k * 0.03, -0.18 - k * 0.012], [0.35, 0, 0]));
  body.add(mesh(new THREE.BoxGeometry(0.17, 0.08, 0.15), mats.alu, [0, 0.78, -0.26], [0.35, 0, 0]));
  // exhaust + muffler
  body.add(tube([[0.05, 0.62, -0.32], [0.12, 0.42, -0.4], [0.16, 0.26, -0.15], [0.17, 0.32, 0.25], [0.2, 0.52, 0.5]], 0.026, mats.chrome, 40));
  body.add(mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.42, 18), mats.dark, [0.21, 0.58, 0.62], [Math.PI / 2 - 0.35, 0, 0]));
  body.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 14), mats.chrome, [0.21, 0.66, 0.84], [Math.PI / 2 - 0.35, 0, 0]));
  // rear: fender, tail light, plate, rack, panniers
  body.add(mesh(new THREE.BoxGeometry(0.16, 0.02, 0.5), mats.dark, [0, 0.82, 0.92], [-0.18, 0, 0]));
  const tailLight = mesh(new THREE.BoxGeometry(0.12, 0.05, 0.03), mats.tail, [0, 0.82, 1.17]); body.add(tailLight);
  body.add(mesh(new THREE.BoxGeometry(0.18, 0.12, 0.01), mats.plate, [0, 0.7, 1.19], [0.15, 0, 0]));
  const touring = new THREE.Group(); touring.userData.tourer = true; body.add(touring);
  touring.add(mesh(new THREE.BoxGeometry(0.3, 0.02, 0.32), mats.dark, [0, 0.95, 0.72]));
  for (const x of [-0.27, 0.27]) {
    touring.add(mesh(new THREE.BoxGeometry(0.16, 0.34, 0.44), mats.alu, [x, 0.7, 0.72]));
    touring.add(mesh(new THREE.BoxGeometry(0.17, 0.04, 0.45), mats.dark, [x, 0.88, 0.72]));
  }
  touring.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 14), mats.pack, [0, 1.05, 0.74], [0, 0, Math.PI / 2])); // duffel on rack
  for (const x of [-0.18, 0.18]) body.add(mesh(new THREE.BoxGeometry(0.1, 0.02, 0.05), mats.dark, [x, 0.4, 0.05]));   // pegs

  // ---- mechanical detail: chain drive, calipers, gaiters, sump guard, grab rail ----
  const front = new THREE.Vector3(0.09, 0.38, 0.0), rear = new THREE.Vector3(0.09, 0.34, 0.72);
  body.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), mats.dark, [0.09, 0.38, 0.0], [0, 0, Math.PI / 2])); // front sprocket
  for (const dy of [0.075, -0.075]) { const a = front.clone().setY(front.y + dy * 0.6), b = rear.clone().setY(rear.y + dy); const len = a.distanceTo(b);
    const c = mesh(new THREE.BoxGeometry(0.012, 0.012, len), mats.chain); c.position.copy(a).lerp(b, 0.5); c.lookAt(b); body.add(c); }
  body.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.6), mats.dark, [0.11, 0.38, 0.36], [0.06, 0, 0]));          // chain guard
  forkLower.add(mesh(new THREE.BoxGeometry(0.04, 0.09, 0.07), mats.caliper, [0.1, -0.64, 0.05], [0.45, 0, 0])); // front caliper
  rearWheel.add(mesh(new THREE.BoxGeometry(0.035, 0.07, 0.06), mats.caliper, [-0.085, 0.08, 0.06]));          // rear caliper
  for (const x of [-0.1, 0.1]) for (let k = 0; k < 5; k++) steer.add(mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 14), mats.rubber, [x, -0.36 - k * 0.022, 0], [Math.PI / 2, 0, 0])); // fork gaiters
  body.add(mesh(new THREE.BoxGeometry(0.3, 0.02, 0.42), mats.alu, [0, 0.27, -0.1], [-0.08, 0, 0]));            // sump guard
  body.add(mesh(new THREE.BoxGeometry(0.3, 0.12, 0.02), mats.alu, [0, 0.33, -0.32], [0.6, 0, 0]));
  body.add(tube([[-0.17, 0.92, 0.55], [-0.18, 0.96, 0.9], [0, 0.98, 1.0], [0.18, 0.96, 0.9], [0.17, 0.92, 0.55]], 0.012, mats.frame)); // grab rail
  body.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 12), mats.dark, [-0.13, 0.55, -0.05], [0, 0, Math.PI / 2])); // clutch cover
  body.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 14), mats.paint2, [-0.1, 0.68, 0.25], [0, 0, Math.PI / 2])); // air box cap

  // ---- dirt-bike kit (shown in the hills, the desert and the mountains) ----
  mats.plastic = new THREE.MeshPhysicalMaterial({ color: 0xe8641c, metalness: 0.05, roughness: 0.38, clearcoat: 0.6 });
  mats.numberPlate = new THREE.MeshStandardMaterial({ map: numberTexture("06"), roughness: 0.5 });
  const dirt = new THREE.Group(); dirt.userData.dirt = true; dirt.visible = false; body.add(dirt);
  dirt.add(mesh(new THREE.SphereGeometry(0.17, 24, 16), mats.plastic, [0, 1.0, -0.22], [0.2, 0, 0], [1.0, 0.7, 1.55]));                 // slim tank
  for (const x of [-1, 1]) {
    dirt.add(mesh(new THREE.BoxGeometry(0.03, 0.26, 0.34), mats.plastic, [x * 0.17, 0.86, -0.24], [0.25, x * 0.18, 0]));               // radiator shrouds
    dirt.add(mesh(new THREE.BoxGeometry(0.02, 0.2, 0.3), mats.numberPlate, [x * 0.15, 0.78, 0.62], [0.05, 0, 0]));                     // side number boards
  }
  dirt.add(mesh(new THREE.BoxGeometry(0.15, 0.025, 0.62), mats.plastic, [0, 0.98, 1.0], [-0.32, 0, 0]));                             // high rear fender
  dirt.add(mesh(new THREE.CapsuleGeometry(0.075, 0.62, 4, 10), mats.leather, [0, 1.02, 0.36], [Math.PI / 2 - 0.12, 0, 0], [1.1, 1, 0.6])); // tall narrow seat
  const plateF = mesh(new THREE.PlaneGeometry(0.24, 0.2), mats.numberPlate, [0, 0.04, -0.2], [0.45 + Math.PI, 0, 0]); plateF.rotation.set(0.25, Math.PI, 0);
  const plateGroup = new THREE.Group(); plateGroup.userData.dirt = true; plateGroup.visible = false; plateGroup.add(plateF); steer.add(plateGroup);
  // the round touring headlight and fairing hide behind the race plate on the dirt bike
  const peak = mesh(new THREE.BoxGeometry(0.2, 0.02, 0.16), mats.plastic, [0, 0.1, -0.2], [-0.2, 0, 0]); peak.userData.dirt = true; peak.visible = false;

  // ---- rider ----
  const rider = new THREE.Group(); rider.position.set(0, 0, 0); body.add(rider);
  const torsoPivot = new THREE.Group(); torsoPivot.position.set(0, 1.02, 0.3); rider.add(torsoPivot);
  const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.36, 6, 14), mats.jacket, [0, 0.3, -0.05], [-0.42, 0, 0], [1.05, 1, 0.8]); torsoPivot.add(torso);
  torsoPivot.add(mesh(new THREE.BoxGeometry(0.05, 0.4, 0.02), mats.jacketAccent, [0.17, 0.3, -0.03], [-0.42, 0, 0]));
  torsoPivot.add(mesh(new THREE.BoxGeometry(0.28, 0.32, 0.14), mats.pack, [0, 0.36, 0.14], [-0.42, 0, 0])); // backpack
  const head = new THREE.Group(); head.position.set(0, 0.68, -0.26); torsoPivot.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.155, 28, 20), mats.helmet, [0, 0, 0], [0, 0, 0], [1, 1.05, 1.12]));
  head.add(mesh(new THREE.SphereGeometry(0.157, 24, 16, Math.PI * 1.15, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.3), mats.visor, [0, 0.0, 0], [0, 0, 0], [1.01, 1.06, 1.13]));
  head.add(mesh(new THREE.BoxGeometry(0.05, 0.03, 0.22), mats.jacketAccent, [0, 0.16, 0.02]));
  head.add(peak); // motocross helmet peak (dirt bike only)
  // arms: shoulder → grip (approximate IK with two capsules)
  const arms = [];
  for (const x of [-1, 1]) {
    const upper = mesh(new THREE.CapsuleGeometry(0.055, 0.24, 4, 10), mats.jacket); const fore = mesh(new THREE.CapsuleGeometry(0.048, 0.24, 4, 10), mats.jacket);
    const hand = mesh(new THREE.SphereGeometry(0.05, 12, 10), mats.gloves);
    rider.add(upper, fore, hand); arms.push({ x, upper, fore, hand });
  }
  // legs: hip → knee → peg
  for (const x of [-1, 1]) {
    rider.add(tube([[x * 0.14, 0.98, 0.32], [x * 0.2, 0.86, 0.06], [x * 0.23, 0.66, -0.06]], 0.075, mats.pants, 12));
    rider.add(tube([[x * 0.23, 0.66, -0.06], [x * 0.21, 0.5, 0.0], [x * 0.19, 0.44, 0.06]], 0.06, mats.pants, 10));
    rider.add(mesh(new THREE.BoxGeometry(0.1, 0.14, 0.24), mats.boots, [x * 0.19, 0.43, 0.02]));
  }

  // lights
  const headLight = new THREE.SpotLight(0xfff1dc, 0, 90, 0.42, 0.55, 1.4);
  headLight.position.set(0, 1.05, -0.72); headLight.target.position.set(0, 0.2, -18);
  lean.add(headLight, headLight.target);
  const tailGlow = new THREE.PointLight(0xff2a1a, 0, 6, 2); tailGlow.position.set(0, 0.85, 1.25); body.add(tailGlow);

  // cast a shadow on the road, but don't self-shadow: a coarse shadow map flickers across small moving parts
  root.traverse(o => { if (o.isMesh) { o.castShadow = !o.material?.transparent; o.receiveShadow = false; } });
  return { root, lean, body, steer, forkLower, frontWheel, rearWheel, torsoPivot, head, arms, headLight, tailGlow, mats, axleLocal, tailLight, lens, dirtParts: [dirt, plateGroup, peak] };
}

/* ---------- controller ---------- */
export class MotorcycleController {
  constructor(road, scene) {
    this.road = road;
    this.parts = buildMotorcycle();
    this.object = this.parts.root;
    scene.add(this.object);
    this.s = 40; this.d = 0; this.v = 0; this.latV = 0; this.lean = 0; this.yawOff = 0; this.wheelAngle = 0; this.susp = 0; this.suspV = 0; this.steerVis = 0;
    this.mode = "guided"; this.input = { throttle: 0, brake: 0, steer: 0 };
    this.stopAt = null; this.cruise = 21;
    this.frame = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3() };
    this.fwd = new THREE.Vector3(); this.right = new THREE.Vector3(); this.up = new THREE.Vector3(); this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion();
    this.boost = 0; this.braking = 0;
    this.update(0, 0);
  }

  /** Replace the procedural body with a GLTF (keeps controller + rider pose logic disabled). */
  useModel(gltfScene) {
    const box = new THREE.Box3().setFromObject(gltfScene), size = box.getSize(new THREE.Vector3());
    const scale = 2.2 / Math.max(size.x, size.z); gltfScene.scale.setScalar(scale);
    box.setFromObject(gltfScene); gltfScene.position.y -= box.min.y;
    gltfScene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.parts.body.visible = false; this.parts.frontWheel.visible = false; this.parts.rearWheel.visible = false;
    this.parts.lean.add(gltfScene); this.customModel = gltfScene;
  }

  setMode(m) { this.mode = m; if (m === "manual") this.stopAt = null; }
  teleport(s) { this.s = s; this.v = 0; this.latV = 0; this.d = -this.road.width[Math.floor(s)] * 0.22; this.lean = 0; this.yawOff = 0; }

  update(dt, time) {
    const road = this.road, f = road.frameAt(this.s, this.frame);
    const hw = f.width / 2;
    let accel = 0;
    if (this.mode === "guided") {
      let target = Math.min(this.cruise, f.limit * 0.95) + this.boost;
      if (this.stopAt != null) {
        const dist = this.stopAt - this.s;
        if (dist > 0) target = Math.min(target, Math.sqrt(2 * 2.6 * dist));
        else target = 0;
      }
      if (this.paused) target = 0;
      target = clamp(target, -14, 38);
      accel = clamp((target - this.v) * 1.6, -7.5, 4.2);
      this.braking = accel < -1.5 ? 1 : 0;
      // keep left (Nepal drives on the left) and take a gentle line through corners
      const laneTarget = -hw * 0.42 + clamp(-f.curv * 90, -hw * 0.25, hw * 0.25);
      this.latV = damp(this.latV, (laneTarget - this.d) * 0.9, 3, dt);
    } else {
      const { throttle, brake, steer, hold } = this.input;
      if (hold) { this.v = damp(this.v, 0, 3, dt); this.latV = damp(this.latV, 0, 4, dt); }
      accel = hold ? 0 : throttle * (5.2 - Math.max(0, this.v - 20) * 0.18) - brake * (this.v > 0.5 ? 9 : this.v > -6 ? 3 : 0) - this.v * 0.035 - (throttle === 0 && brake === 0 ? Math.sign(this.v) * 0.6 : 0);
      if (!hold && brake && this.v <= 0.5 && this.v > -6) accel = -2.4; // slow reverse (manual only, while holding brake)
      this.braking = brake > 0 ? 1 : 0;
      const steerRate = clamp(Math.abs(this.v) * 0.32, 0, 5.5);
      this.latV = damp(this.latV, steer * steerRate, 6, dt);
      // grip: gently pulled back toward the lane centre if the rider lets go
      if (!steer) this.latV += (-hw * 0.35 - this.d) * 0.15 * dt * Math.min(Math.abs(this.v), 10);
    }
    this.v += accel * dt;
    if (this.mode === "manual") this.v = clamp(this.v, -6, 34);
    this.s += this.v * dt;
    const minS = 12, maxS = road.n - 6;
    if (this.s < minS) { this.s = minS; this.v = Math.max(0, this.v); }
    if (this.s > maxS) { this.s = maxS; this.v = Math.min(0, this.v); }
    this.d += this.latV * dt;
    const lim = hw - 0.7;
    if (this.d > lim) { this.d = lim; this.latV = Math.min(0, this.latV); }
    if (this.d < -lim) { this.d = -lim; this.latV = Math.max(0, this.latV); }

    // heading follows the direction of travel → never slides sideways
    const vAbs = Math.max(Math.abs(this.v), 0.5);
    this.yawOff = damp(this.yawOff, Math.atan2(-this.latV, vAbs) * Math.sign(this.v || 1), 10, dt);
    // lean from lateral acceleration (curvature + steering)
    const latAcc = this.v * this.v * f.curv + -this.latV * Math.abs(this.v) * 0.25;
    const leanTarget = clamp(Math.atan2(latAcc, 9.81), -0.75, 0.75);
    this.lean = damp(this.lean, leanTarget, 5, dt);

    // pose
    const cb = Math.cos(f.bank), sb = Math.sin(f.bank);
    this.position.copy(f.pos).addScaledVector(f.right, this.d * cb);
    this.position.y += sb * this.d + 0.12;
    this.fwd.copy(f.tan).applyAxisAngle(Y, this.yawOff).normalize();
    this.right.crossVectors(this.fwd, Y).normalize();
    this.up.crossVectors(this.right, this.fwd).normalize();
    this._m.makeBasis(this.right, this.up, this.fwd.clone().negate());
    this.object.quaternion.setFromRotationMatrix(this._m);
    this.object.position.copy(this.position);
    this.velocity.copy(this.fwd).multiplyScalar(this.v);

    // animate parts
    const P = this.parts;
    P.lean.rotation.z = this.lean;
    this.wheelAngle -= (this.v * dt) / 0.35;
    P.rearWheel.rotation.x = this.wheelAngle; P.frontWheel.rotation.x = 0.45 + this.wheelAngle * 0.94;
    // spokes and tread knobs strobe ("vibrate") once the wheel spins fast — swap them for a motion-blur disc
    const blur = smoothstep(9, 24, Math.abs(this.v) / 0.35);
    P.mats.spokeBlur.opacity = blur * 0.55;
    for (const w of [P.frontWheel, P.rearWheel]) { const u = w.userData; if (u.spokes) { u.spokes.visible = blur < 0.55; u.knobs.visible = blur < 0.8; u.blur.visible = blur > 0.01; } }
    // suspension: spring-damper excited by braking/throttle and road texture
    const bump = (Math.sin(this.s * 1.7) * 0.5 + Math.sin(this.s * 0.63 + 1) * 0.5) * 0.004 * Math.min(Math.abs(this.v) / 10, 1);
    const force = -accel * 0.0028 + bump;
    this.suspV += (force - this.susp * 60 - this.suspV * 9) * dt; this.susp += this.suspV * dt * 4;
    this.susp = clamp(this.susp, -0.05, 0.05);
    P.body.position.y = this.susp; P.body.rotation.x = -this.susp * 0.6;
    P.forkLower.position.y = clamp(-this.susp * 1.6, -0.06, 0.06);
    this.steerVis = damp(this.steerVis, clamp(-this.latV * 0.06 + f.curv * 2.5, -0.35, 0.35) * (this.v < 6 ? 2 : 1), 8, dt);
    P.steer.rotation.y = this.steerVis;
    // rider: counter-lean slightly, look into the corner, breathe
    P.torsoPivot.rotation.z = -this.lean * 0.18;
    P.torsoPivot.rotation.x = -0.05 - clamp(this.v / 30, 0, 1) * 0.12 + Math.sin(time * 1.6) * 0.008;
    P.head.rotation.y = clamp(f.curv * 14, -0.4, 0.4);
    this.updateArms();
    // lights
    P.mats.tail.emissiveIntensity = this.braking ? 3.2 : 0.8;
    P.tailGlow.intensity = this.braking ? 2.4 : 0.5 * (this.nightLight || 0);
    return this;
  }

  updateArms() {
    const P = this.parts, a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), tmp = new THREE.Vector3();
    P.torsoPivot.updateMatrixWorld(true); P.steer.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(P.body.matrixWorld).invert();
    for (const arm of P.arms) {
      a.set(arm.x * 0.2, 0.52, -0.2).applyMatrix4(P.torsoPivot.matrixWorld).applyMatrix4(inv); // shoulder
      b.set(arm.x * 0.37, 0.19, 0.155).applyMatrix4(P.steer.matrixWorld).applyMatrix4(inv);   // grip
      mid.addVectors(a, b).multiplyScalar(0.5); mid.x += arm.x * 0.08; mid.y -= 0.06; mid.z += 0.06; // elbow
      const place = (m, p, q) => { m.position.addVectors(p, q).multiplyScalar(0.5); tmp.subVectors(q, p); m.scale.y = tmp.length() / 0.34; m.quaternion.setFromUnitVectors(Y, tmp.normalize()); };
      place(arm.upper, a, mid); place(arm.fore, mid, b); arm.hand.position.copy(b);
    }
  }

  /** First-person camera: hide the rider's helmet, torso and upper arms from the lens (hands stay on the bars). */
  setFirstPerson(on) {
    on = !!on; if (this._fpp === on || !this.parts?.torsoPivot) return; this._fpp = on;
    const P = this.parts;
    if (!P.fppHidden) { P.fppHidden = []; P.torsoPivot.traverse(o => o.isMesh && P.fppHidden.push(o)); for (const a of P.arms) P.fppHidden.push(a.upper); }
    for (const m of P.fppHidden) {
      if (on) { m.userData.fppMat = m.material; m.material = GHOST; }
      else if (m.userData.fppMat) { m.material = m.userData.fppMat; m.userData.fppMat = null; }
    }
  }

  /** "tourer" (adventure bike on tarmac) or "dirt" (enduro for trails, desert and mountains). */
  setStyle(style) {
    if (this.style === style) return false;
    this.style = style;
    const dirt = style === "dirt", P = this.parts;
    P.root.traverse(o => { if (o.userData.tourer) o.visible = !dirt; });
    for (const d of P.dirtParts || []) d.visible = dirt;
    if (P.lens) P.lens.visible = !dirt;
    return true;
  }

  /** Paint / trim / rider colours from the admin (Appearance). */
  setColors(w = {}) {
    const P = this.parts?.mats || this.mats; if (!P) return;
    const ok = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
    if (ok(w.bikePaint) && P.paint) P.paint.color.set(w.bikePaint);
    if (ok(w.bikeTrim) && P.paint2) P.paint2.color.set(w.bikeTrim);
    if (ok(w.riderAccent) && P.jacketAccent) P.jacketAccent.color.set(w.riderAccent);
    if (ok(w.dirtPaint) && P.plastic) P.plastic.color.set(w.dirtPaint);
    this.colors = { ...w };
  }

  setNight(n) {
    this.nightLight = n;
    this.parts.headLight.intensity = 40 + n * 2600;
    this.parts.mats.head.emissiveIntensity = 0.6 + n * 5;
  }
}
