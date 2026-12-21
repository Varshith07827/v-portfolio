/* The Christmas Workshop: one 3D world the camera travels through as you scroll. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const canvas = document.getElementById("scene");
const chapters = [...document.querySelectorAll(".chapter")], projects = window.PROJECTS || [];
const $ = (s) => document.querySelector(s);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = innerWidth < 800;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.autoUpdate = false; // shadows are redrawn a few times a second, not every frame

const scene = new THREE.Scene();
const skyColors = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(160, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyColors,
  vertexShader: `varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 top, low; varying vec3 p; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(-.02, .42, normalize(p).y)), 1.); }`,
})));
scene.fog = new THREE.Fog("#000000", 30, 90);
// the sky keeps the story's time: sunset, dusk, deep night, first light
const SKY = [["#1e2c34", "#8d6460"], ["#1b2b36", "#6b5a63"], ["#0b1220", "#26444a"], ["#13222a", "#a8825c"]].map((s) => s.map((c) => new THREE.Color(c)));
function paintSky(t) { // t: 0..1 through the story
  const x = t * (SKY.length - 1), i = Math.min(SKY.length - 2, x | 0), f = x - i;
  skyColors.top.value.copy(SKY[i][0]).lerp(SKY[i + 1][0], f);
  skyColors.low.value.copy(SKY[i][1]).lerp(SKY[i + 1][1], f);
  scene.fog.color.copy(skyColors.low.value);
}

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
scene.add(new THREE.HemisphereLight("#9db4d6", "#16221d", 0.85));
const moonlight = new THREE.DirectionalLight("#b9ccff", 1.5);
moonlight.position.set(12, 18, 10);
moonlight.castShadow = true;
moonlight.shadow.mapSize.set(2048, 2048);
Object.assign(moonlight.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, far: 70 });
moonlight.target.position.set(0, 0, 6); scene.add(moonlight.target);
moonlight.shadow.bias = -0.0005;
scene.add(moonlight);

const moon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 48, 48), new THREE.MeshBasicMaterial({ color: "#f4e8c4", fog: false }));
moon.position.set(22, 19, -34);
scene.add(moon);
const stars = new Float32Array(900);
for (let i = 0; i < 900; i += 3) stars.set([(Math.random() - 0.5) * 160, 14 + Math.random() * 55, -60], i);
scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(stars, 3)),
  new THREE.PointsMaterial({ color: "#dfe8ff", size: 1.6, sizeAttenuation: false, fog: false })));

/* grain for every snow surface, so it reads as snow and not plastic */
function grain() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"), img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = 90 + Math.random() * 165; img.data.set([v, v, v, 255], i); }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const bump = grain(); bump.repeat.set(14, 8);

/* ── ground ── */
const W = 44, D = 44, baseY = (x, z) => Math.sin(x * 0.45) * Math.cos(z * 0.6) * 0.09 + Math.sin(x * 1.7 + z * 1.3) * 0.025 - 0.02;
const groundGeo = new THREE.PlaneGeometry(W * 3, D * 3, 360, 216).rotateX(-Math.PI / 2);
const gp = groundGeo.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setY(i, baseY(gp.getX(i), gp.getZ(i)));
groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: "#dfe7f6", roughness: 0.85, bumpMap: bump, bumpScale: 1.5 }));
ground.receiveShadow = true;
scene.add(ground);

/* ── snow simulation ──
   Each flake: gravity against linear air drag (so it reaches its own terminal speed), pushed by gusting wind,
   fluttering sideways. A top-down height field of the whole village catches it; where it lands, snow builds up. */
const CELL = 0.12, NX = Math.round(W / CELL), NZ = Math.round(D / CELL);
const height = new Float32Array(NX * NZ), depth = new Float32Array(NX * NZ);
const cell = (x, z) => {
  const i = ((x + W / 2) / CELL) | 0, j = ((z + D / 2) / CELL) | 0;
  return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i;
};
function buildHeightField(roots) {
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) height[j * NX + i] = baseY((i + 0.5) * CELL - W / 2, (j + 0.5) * CELL - D / 2);
  depth.fill(0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const root of roots) root.traverse((o) => {
    if (!o.isMesh) return;
    o.updateWorldMatrix(true, false);
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(o.matrixWorld));
      const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(det) < 1e-7) continue;
      const i0 = Math.max(0, ((Math.min(a.x, b.x, c.x) + W / 2) / CELL) | 0), i1 = Math.min(NX - 1, ((Math.max(a.x, b.x, c.x) + W / 2) / CELL) | 0);
      const j0 = Math.max(0, ((Math.min(a.z, b.z, c.z) + D / 2) / CELL) | 0), j1 = Math.min(NZ - 1, ((Math.max(a.z, b.z, c.z) + D / 2) / CELL) | 0);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * CELL - W / 2, z = (j + 0.5) * CELL - D / 2;
        const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const y = u * a.y + v * b.y + (1 - u - v) * c.y, k = j * NX + i;
        if (y > height[k]) height[k] = y;
      }
    }
  });
}

const dot = document.createElement("canvas"); dot.width = dot.height = 64;
const dg = dot.getContext("2d"), rg = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.45, "rgba(255,255,255,.85)"); rg.addColorStop(1, "rgba(255,255,255,0)");
dg.fillStyle = rg; dg.fillRect(0, 0, 64, 64);
const sprite = new THREE.CanvasTexture(dot);

const N = small ? 2200 : 5000, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
function spawn(i, y) {
  pos.set([(Math.random() - 0.5) * W, y ?? 14 + Math.random() * 3, (Math.random() - 0.5) * D], i * 3);
  size[i] = 0.025 + Math.random() ** 3 * 0.08;
  phase[i] = Math.random() * 6.283;
  vel.set([0, -(0.45 + size[i] * 9), 0], i * 3);
}
for (let i = 0; i < N; i++) spawn(i, Math.random() * 16);
const flakeGeo = new THREE.BufferGeometry()
  .setAttribute("position", new THREE.BufferAttribute(pos, 3))
  .setAttribute("size", new THREE.BufferAttribute(size, 1));
const flakeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { map: { value: sprite }, scale: { value: 1 }, boost: { value: 1 } },
  vertexShader: `attribute float size; uniform float scale, boost;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * scale * boost / -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform sampler2D map; void main(){ gl_FragColor = vec4(vec3(.93,.95,1.), texture2D(map, gl_PointCoord).a * .92); }`,
});
const flakes = new THREE.Points(flakeGeo, flakeMat); flakes.frustumCulled = false; scene.add(flakes);

const REST = small ? 12000 : 40000, rest = new Float32Array(REST * 3).fill(-99);
let restHead = 0;
const restGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(rest, 3));
const restPoints = new THREE.Points(restGeo, new THREE.PointsMaterial({ color: "#e8eefc", size: 0.085, map: sprite, transparent: true, depthWrite: false }));
restPoints.frustumCulled = false; scene.add(restPoints);

let gustX = 0; // the pointer stirs the air
addEventListener("pointermove", (e) => { gustX = THREE.MathUtils.clamp(gustX + e.movementX * 0.012, -5, 5); }, { passive: true });
const wind = (t) => 0.35 + Math.sin(t * 0.23) * 0.55 + Math.sin(t * 0.71 + 2) * 0.3 + gustX;

function step(t, dt) {
  const w = wind(t), G = 9.8;
  gustX *= Math.exp(-dt * 1.4);
  for (let i = 0; i < N; i++) {
    const k = i * 3, vt = 0.45 + size[i] * 9, drag = G / vt;
    const eddy = Math.sin(pos[k + 1] * 0.7 + t * 0.9 + pos[k + 2] * 0.3) * 0.5;
    const blend = 1 - Math.exp(-drag * dt);
    vel[k] += (w + eddy - vel[k]) * blend;
    vel[k + 1] += (-vt - vel[k + 1]) * blend;
    vel[k + 2] += (Math.cos(pos[k] * 0.5 + t * 0.6) * 0.3 - vel[k + 2]) * blend;
    pos[k] += (vel[k] + Math.sin(t * 2.2 + phase[i]) * 0.22) * dt;
    pos[k + 1] += vel[k + 1] * dt;
    pos[k + 2] += (vel[k + 2] + Math.cos(t * 1.7 + phase[i]) * 0.16) * dt;
    if (pos[k] > W / 2) pos[k] -= W; else if (pos[k] < -W / 2) pos[k] += W;
    const c = cell(pos[k], pos[k + 2]), h = c < 0 ? -0.1 : height[c];
    if (pos[k + 1] <= h) {
      if (c >= 0) {
        if (depth[c] < 0.22) { depth[c] += 0.004; height[c] += 0.004; }
        rest.set([pos[k], height[c] + 0.012, pos[k + 2]], restHead * 3);
        restHead = (restHead + 1) % REST;
      }
      spawn(i);
    }
  }
}
function pileUp() {
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), c = cell(x, z);
    if (c >= 0) gp.setY(i, baseY(x, z) + depth[c] * 0.8);
  }
  gp.needsUpdate = true; groundGeo.computeVertexNormals();
}

/* ── the world ── */
const gifts = [], rooms = [], frames = [], gears = [], twinkle = [];
let door = null;
const steam = [], elves = [], herd = [], trail = [];
let flight = null, sled = null, sign = null, signTaps = 0;
const load = (f) => new GLTFLoader().loadAsync(`assets/models/${f}`);
function prep(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !/bulb|orn_|wire|keys|spark|code/.test(o.material.name);
    o.receiveShadow = true;
    if (/snow|icicle/.test(o.material.name)) { o.material.bumpMap = bump; o.material.bumpScale = 1.2; }
  });
  return root;
}

/* ── the camera's path: one shot per chapter ── */
const TREE = new THREE.Vector3(0, 0, 13);
const SHOTS = { // at: camera, to: what it looks at, fit: narrowest screen shape before standing back, tall: phone distance
  arrive: { at: [0, 7.5, 35], to: [0, 3.8, 8] },
  letter: { at: [-6, 2.8, 10], to: [-8, 1.8, 0] },
  workshop: { at: [-15, 3.1, 21], to: [-15, 2, 8], fit: 1.55, shift: 0.18, tall: 1.55 },
  desk: { at: [15, 4.4, 21.5], to: [15, 1.3, 10], fit: 1.68, shift: 0.25, tall: 1.7 },
  memories: { at: [-8, 5, -4], to: [-8, 2.2, -20], fit: 1.8, shift: 0.25, tall: 2 },
  door: { at: [9, 2.4, -13.4], to: [9, 1.35, -18.6], fit: 1.25, shift: 0.22, tall: 1.5 },
};
let marks = [];
function measure() { marks = chapters.map((c) => Math.max(0, c.offsetTop + Math.min(c.offsetHeight, innerHeight) / 2 - innerHeight / 2)); }
const eye = new THREE.Vector3(), aim = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
let side = 0, at = 0, travel = 0; // where the page sits, which chapter we are in (fractional), how mid-flight we are
function place(shot, pos, to) {
  to.fromArray(shot.to);
  const tall = camera.aspect < 0.85, k = tall ? shot.tall || 1.45 : Math.max(1, (shot.fit || 0) / camera.aspect);
  pos.fromArray(shot.at).sub(to).multiplyScalar(k).add(to);
}
const eyeB = new THREE.Vector3(), aimB = new THREE.Vector3();
function direct() {
  const y = scrollY;
  let i = 0; while (i < marks.length - 2 && y >= marks[i + 1]) i++;
  // hold each shot while its page is being read, travel in the last part of the gap
  let f = THREE.MathUtils.clamp((y - marks[i]) / Math.max(1, marks[i + 1] - marks[i]), 0, 1);
  f = THREE.MathUtils.smootherstep(f, i ? 0.2 : 0, 0.9);
  at = i + f; travel = Math.sin(f * Math.PI);
  const a = chapters[i], b = chapters[i + 1];
  const sideOf = (c) => c.classList.contains("left") ? 1 : c.classList.contains("right") ? -1 : 0;
  side = THREE.MathUtils.lerp(a.classList.contains("cover") ? 0.8 : sideOf(a), sideOf(b), f);
  place(SHOTS[a.dataset.cam], eye, aim); place(SHOTS[b.dataset.cam], eyeB, aimB);
  eye.lerp(eyeB, f); aim.lerp(aimB, f);
  side *= THREE.MathUtils.lerp(SHOTS[a.dataset.cam].shift || 0.21, SHOTS[b.dataset.cam].shift || 0.21, f);
  eye.y += travel * 2.2; // lift over rooftops while travelling
}
const near = (id) => THREE.MathUtils.clamp(1 - Math.abs(at - chapters.findIndex((c) => c.id === id)), 0, 1);

/* ── name tags that follow objects on screen ── */
const tagLayer = document.getElementById("tags3d"), tags = [], v = new THREE.Vector3();
function tag(text, object, lift, chapter, gift) {
  const el = document.createElement(gift === undefined ? "span" : "button");
  el.textContent = text;
  if (gift !== undefined) {
    el.type = "button"; el.className = "gift"; el.tabIndex = -1; // the shelf list is the keyboard route
    el.addEventListener("click", () => window.openProject(gift));
    el.addEventListener("pointerenter", () => hover(gift));
    el.addEventListener("pointerleave", () => hover(-1));
  }
  tagLayer.append(el); tags.push({ el, object, lift, chapter, gift });
}
function placeTags(w, h) {
  for (const t of tags) {
    let show = near(t.chapter) > 0.8 && !eggT;
    if (show) {
      t.object.getWorldPosition(v); v.y += t.lift; v.project(camera);
      show = v.z < 1;
      if (show) t.el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
    t.el.style.visibility = show ? "visible" : "hidden";
  }
}

/* ── presents: hover to see the name, click to unwrap ── */
let hovered = -1;
function hover(i) {
  hovered = i; canvas.style.cursor = i < 0 ? "" : "pointer";
  tags.forEach((t) => t.gift !== undefined && t.el.classList.toggle("on", t.gift === i));
}
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
function giftUnder(e) {
  mouse.set((e.clientX / canvas.clientWidth) * 2 - 1, -(e.clientY / canvas.clientHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(gifts.map((g) => g.root), true)[0];
  if (!hit) return -1;
  return gifts.findIndex((g) => { let o = hit.object; while (o && o !== g.root) o = o.parent; return o === g.root; });
}
canvas.addEventListener("pointermove", (e) => { const i = giftUnder(e); if (i !== hovered) hover(i); });
canvas.addEventListener("click", (e) => {
  const i = giftUnder(e); // also aims the ray
  if (i >= 0) return window.openProject(i);
  if (sign && ray.intersectObject(sign, true)[0] && ++signTaps % 3 === 0) findOlaf();
});
$("#shelf")?.addEventListener("pointerover", (e) => hover(+(e.target.closest("button")?.dataset.i ?? -1)));
$("#shelf")?.addEventListener("focusin", (e) => hover(+(e.target.closest("button")?.dataset.i ?? -1)));
$("#shelf")?.addEventListener("pointerleave", () => hover(-1));

/* ── smooth scrolling, and a lantern that follows the pointer ── */
const lenis = !still && window.Lenis ? new window.Lenis({ autoRaf: true, anchors: true }) : null;
const dialog = document.getElementById("project");
new MutationObserver(() => lenis?.[dialog.open ? "stop" : "start"]()).observe(dialog, { attributes: true, attributeFilter: ["open"] });
const glow = $(".glow");
addEventListener("pointermove", (e) => { glow.style.setProperty("--x", `${e.clientX}px`); glow.style.setProperty("--y", `${e.clientY}px`); }, { passive: true });

/* ── what hangs on the memory wall ── */
function plaque(big, small) {
  const c = document.createElement("canvas"); c.width = 640; c.height = 344;
  const g = c.getContext("2d");
  g.fillStyle = "#f3ebdd"; g.fillRect(0, 0, 640, 344);
  g.strokeStyle = "#d5ad65"; g.lineWidth = 6; g.strokeRect(22, 22, 596, 300);
  g.textAlign = "center";
  g.fillStyle = "#8f252b"; g.font = '600 150px "Cormorant Garamond", Georgia, serif'; g.fillText(big, 320, 185);
  g.fillStyle = "#22271f"; g.font = '500 40px "EB Garamond", Georgia, serif'; g.fillText(small, 320, 268, 560);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.15), new THREE.MeshBasicMaterial({ map: t, color: "#c9c9c9" }));
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return; // hidden tab: nothing to size against
  renderer.setSize(w, h, false);
  renderer.shadowMap.needsUpdate = true;
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  flakeMat.uniforms.scale.value = (h * renderer.getPixelRatio()) / (2 * tan);
  measure();
}

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.4, 0.9));
composer.addPass(new OutputPass());

/* ── Olaf, the hidden snowman ── */
let olaf = null, eggOn = false, eggT = 0, arm = [];
const turn = new THREE.Quaternion(), axis = new THREE.Vector3();
// swing a bone around Olaf's front-to-back axis, whatever way the rig's own axes point
function swing({ bone, rest }, angle) {
  bone.parent.getWorldQuaternion(turn).invert();
  axis.set(0, 0, 1).applyQuaternion(olaf.quaternion).applyQuaternion(turn);
  bone.quaternion.setFromAxisAngle(axis, angle).multiply(rest);
}
const toast = document.getElementById("found");
async function findOlaf() {
  if (!olaf) {
    const model = prep((await load("olaf.glb")).scene);
    model.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); // skinned bounds are unreliable
    // the file comes at its own scale: stand it 2.7 tall with its feet on the snow
    const box = new THREE.Box3().setFromObject(model, true), k = 2.7 / (box.max.y - box.min.y), mid = box.getCenter(new THREE.Vector3());
    model.scale.multiplyScalar(k);
    model.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
    olaf = new THREE.Group(); olaf.add(model);
    olaf.position.set(0, -3.6, 25);
    arm = ["UpperArmR", "LowerArmR"].map((n) => {
      let bone; model.traverse((o) => { if (o.isBone && o.name.startsWith(n)) bone = o; });
      console.assert(bone, `Olaf model has no ${n} bone`);
      return bone && { bone, rest: bone.quaternion.clone() };
    }).filter(Boolean);
    const warm = new THREE.PointLight("#ffd9a8", 14, 9); warm.position.set(2, 6, 3); olaf.add(warm);
    scene.add(olaf);
  }
  eggOn = true; toast.hidden = false; document.body.classList.add("found-olaf");
  if (still) { eggT = 1; frame(performance.now()); }
}
function dismiss() { eggOn = false; toast.hidden = true; document.body.classList.remove("found-olaf"); if (still) { eggT = 0; frame(performance.now()); } }
toast.querySelector("button").addEventListener("click", dismiss);
const code = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
let typed = 0;
addEventListener("keydown", (e) => {
  if (e.key === "Escape") return dismiss();
  const k = e.key.toLowerCase();
  typed = k === code[typed] ? typed + 1 : k === code[0] ? (typed === 2 ? 2 : 1) : 0;
  if (typed === code.length) { typed = 0; findOlaf(); }
});

/* ── loop ── */
const camPos = new THREE.Vector3(), camAim = new THREE.Vector3();
let last = performance.now(), pile = 0, ticks = 0, first = true;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05), t = now / 1000;
  last = now;
  if (!still) {
    step(t, dt);
    flakeGeo.attributes.position.needsUpdate = restGeo.attributes.position.needsUpdate = true;
    if ((pile += dt) > 0.7) { pile = 0; pileUp(); }
    eggT = THREE.MathUtils.clamp(eggT + (eggOn ? dt : -dt) / 1.8, 0, 1);
  }
  direct();
  const e = eggT * eggT * (3 - 2 * eggT), tall = camera.aspect < 0.85;
  eye.lerp(p.set(0, 3.2, 25 + (tall ? 19 : 12)), e);
  aim.lerp(p.set(0, 1.9, 25), e);
  const ease = first || still ? 1 : 1 - Math.exp(-dt * 4.5);
  camPos.lerp(eye, ease); camAim.lerp(aim, ease); first = false;
  camera.position.copy(camPos); camera.lookAt(camAim);
  // keep the subject clear of the page: beside it on wide screens, above it on phones
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (tall) camera.setViewOffset(w, h, 0, h * 0.2 * Math.min(1, at) * (1 - e) - h * 0.17 * (1 - Math.min(1, at)), w, h);
  else camera.setViewOffset(w, h, -w * side * (1 - e), 0, w, h);
  const total = document.documentElement.scrollHeight - innerHeight, through = total > 0 ? scrollY / total : 0;
  paintSky(through);
  $(".progress").style.transform = `scaleX(${through})`;
  flakeMat.uniforms.boost.value = 1 + (still ? 0 : travel * 1.6); // flakes swell past the lens between scenes

  // the letter unfolds, and the cabin door swings open, as you arrive
  const env = $(".envelope"), top = env.closest(".chapter").offsetTop;
  env.style.setProperty("--open", still ? 1 : THREE.MathUtils.clamp((scrollY - (top - innerHeight * 0.8)) / (innerHeight * 0.7), 0, 1));
  const doorOpen = still ? 1 : THREE.MathUtils.smoothstep(at, chapters.length - 1.45, chapters.length - 1.02);
  $("#contact").style.setProperty("--open", THREE.MathUtils.clamp(doorOpen * 2, 0, 1));
  if (door) door.rotation.y = -1.9 * doorOpen;

  for (const r of rooms) r.light.intensity = r.base * (0.3 + 0.7 * near(r.chapter));
  const wall = near("memories");
  frames.forEach((f, i) => { // one achievement after another
    const s = still ? 1 : THREE.MathUtils.clamp(wall * 2.4 - 0.6 - i * 0.14, 0, 1);
    f.visible = s > 0; f.scale.setScalar(0.6 + 0.4 * s);
  });
  gifts.forEach((g, i) => {
    const want = i === hovered ? 1 : 0;
    g.open = still ? want : g.open + (want - g.open) * (1 - Math.exp(-dt * 8));
    g.root.rotation.y = still ? 0 : Math.sin(t * 2.4) * 0.3 * g.open;
    g.lid.position.y = g.lidY + g.open * 0.16;
  });
  if (!still) {
    gears.forEach((g, i) => (g.rotation.z = t * (i ? -1.5 : 0.9)));
    twinkle.forEach((m, i) => (m.emissiveIntensity = 2.6 + Math.sin(t * (2 + i * 0.7) + i * 2) * 1.3));
  }
  steam.forEach((s, i) => { // hot chocolate: each puff rises, spreads, sways and thins out
    const age = ((still ? 0 : t * 0.28) + i / steam.length) % 1;
    s.position.set(Math.sin(age * 5 + i * 1.7) * 0.09 * age + (i % 3 - 1) * 0.035, age * 0.85, Math.cos(i * 2.3) * 0.04);
    s.scale.setScalar(0.09 + age * 0.24);
    s.material.opacity = Math.sin(age * Math.PI) * 0.34;
  });
  if (flight) { // a lap of the sky every 23 seconds; parked mid-sky when motion is reduced
    const x = still ? 3 : -34 + ((t * 3 + 22) % 68);
    flight.position.set(x, 9.3 + (still ? 0 : Math.sin(t * 0.8) * 0.5), -6);
    flight.rotation.z = still ? 0 : Math.cos(t * 0.8) * 0.04;
    herd.forEach((d) => {
      const gait = still ? 0.5 : Math.sin(t * 6 + d.phase);
      d.root.position.y = 0.1 + gait * 0.09;
      d.legs.forEach((leg, i) => (leg.rotation.z = (i < 2 ? 0.55 : -0.55) * (0.6 + gait * 0.6)));
    });
    const wave = sled.getObjectByName("santa_arm_right");
    if (wave && !still) wave.rotation.z = Math.sin(t * 5) * 0.3;
    trail.forEach((s, i) => {
      const age = ((still ? 0 : t * 0.6) + i / trail.length) % 1;
      s.position.set(-1.1 - age * 4, 0.15 + Math.sin(i * 7.3) * 0.3 - age * 0.5, Math.cos(i * 4.1) * 0.35);
      s.scale.setScalar(0.2 * (1 - age) + 0.04);
      s.material.opacity = (1 - age) * 0.9;
    });
  }
  if (!still) elves.forEach((e, i) => {
    e.root.position.y = e.y + Math.abs(Math.sin(t * 2.4 + i * 2)) * 0.07;
    e.arm.rotation.z = Math.sin(t * 6 + i) * 0.35;
  });
  placeTags(w, h);

  if (olaf) {
    olaf.visible = eggT > 0;
    olaf.position.y = -3.6 * (1 - e) + (still ? 0 : Math.abs(Math.sin(t * 3)) * 0.08 * e); // a happy bounce
    olaf.rotation.y = still ? 0 : Math.sin(t * 0.8) * 0.3;
    olaf.rotation.z = still ? 0 : Math.sin(t * 3) * 0.04 * e;
    if (arm.length === 2) { // raise the arm, then wave from the elbow
      olaf.updateWorldMatrix(true, true);
      swing(arm[0], -0.6 * e);
      arm[0].bone.updateWorldMatrix(false, true);
      swing(arm[1], -(0.7 + (still ? 0 : Math.sin(t * 7) * 0.45)) * e);
    }
  }
  if (still || ++ticks % 8 === 0) renderer.shadowMap.needsUpdate = true;
  composer.render();
}

try {
  const [village, plaza, places] = await Promise.all([load("village.glb"), load("plaza.glb"), load("places.glb")]);
  const friends = await load("friends.glb");
  await Promise.all(['600 150px "Cormorant Garamond"', '500 40px "EB Garamond"'].map((f) => document.fonts.load(f))).catch(() => {});
  const model = village.scene, solid = [];
  const shown = (el) => el.dataset.value || el.textContent.trim(); // the number, even once it is rolling
  const add = (o, x, z, parent = scene) => { o.position.set(x, 0, z); parent.add(o); solid.push(o); return o; };
  const lamplight = (x, y, z, base, reach, chapter) => {
    const light = new THREE.PointLight("#ffbe74", base, reach); light.position.set(x, y, z); scene.add(light);
    if (chapter) rooms.push({ light, base, chapter });
    return light;
  };

  for (let i = 0; i < 6; i++) {
    const house = add(prep(model.getObjectByName(`house_${i}`)), -11.5 + i * 4.6, i % 2 ? -2.4 : 0.2);
    house.rotation.y = -house.position.x * 0.018;
    lamplight(house.position.x, 1.1, house.position.z + 1.8, 2.2, 4.5);
    house.traverse((o) => { if (o.isMesh && o.material.name === "glow") o.material.emissiveIntensity = 0.75; });
  }
  const pine = prep(model.getObjectByName("tree")), lamp = prep(model.getObjectByName("lamp"));
  [[-17, -2], [-15.5, -8], [-18, -16], [-13.5, -21], [-2, -9], [1, -13], [-1, -19], [3, -21], [16, -9], [18, -17], [15, -2], [-6, 19], [-7.5, 5], [7, 6], [6.5, 19.5], [-21, 3], [21, 4], [-21, 19], [21, 20]].forEach(([x, z], i) => {
    const t = add(pine.clone(), x, z); t.scale.setScalar(0.85 + ((i * 37) % 10) / 16); t.rotation.y = i * 2.1;
  });
  [[-7, 3.6], [7, 3.6], [-6, 16], [6, 15], [5, -12], [-3, -14]].forEach(([x, z], i) => { add(lamp.clone(), x, z); if (i < 4) lamplight(x, 2.2, z + 0.3, 4, 6); });

  const big = add(prep(plaza.scene.getObjectByName("big_tree")), TREE.x, TREE.z); big.scale.setScalar(1.25);
  const bulbs = [];
  big.traverse((o) => {
    if (!o.isMesh || o.material.name !== "bulb_warm") return;
    if (!twinkle.length) for (let k = 0; k < 3; k++) twinkle.push(o.material.clone());
    bulbs.push(o);
  });
  bulbs.forEach((o, i) => (o.material = twinkle[i % 3]));
  lamplight(0, 3.4, TREE.z + 3.2, 11, 10);
  sign = add(prep(places.scene.getObjectByName("sign")), small ? 1.3 : 2.5, 18.2);
  sign.rotation.y = -0.12;

  // the workshop, with a present per project on its shelves
  const workshop = add(prep(places.scene.getObjectByName("workshop")), -15, 9);
  lamplight(-16.8, 3.6, 9.6, 22, 10, "workshop");
  lamplight(-13.2, 3.6, 9.6, 22, 10, "workshop");
  const spots = [[-2.5, 2.61], [0, 2.61], [2.5, 2.61], [-2.5, 1.11], [0, 1.11], [2.5, 1.11]], scales = [1.3, 1.16, 1.16, 0.9, 1.1, 1.2];
  projects.slice(0, 6).forEach((project, i) => {
    const root = prep(plaza.scene.getObjectByName(`gift_${i}`)), lid = root.getObjectByName(`lid_${i}`);
    root.position.set(spots[i][0], spots[i][1], -1.15); root.scale.setScalar(scales[i]); workshop.add(root);
    gifts.push({ root, lid, lidY: lid.position.y, open: 0 });
    tag(project.name, root, 0.95, "workshop", i);
  });

  // the maker's desk: each skill is an object on it
  const desk = add(prep(places.scene.getObjectByName("desk_room")), 15, 10);
  lamplight(13.6, 3, 11.2, 18, 9, "desk");
  [["notebook", "Python", 0.45], ["typewriter", "Java", 1.05], ["laptop", "Web development", 0.95], ["orb", "AI and ML", 0.85], ["gears", "Automation", 0.95]]
    .forEach(([name, label, lift]) => tag(label, desk.getObjectByName(`obj_${name}`), lift, "desk"));
  desk.traverse((o) => { if (/^gear_\d/.test(o.name)) gears.push(o); });

  // the memory wall
  const gallery = add(prep(places.scene.getObjectByName("gallery")), -8, -20);
  lamplight(-8, 3.8, -18, 9, 9, "memories");
  const moments = [...document.querySelectorAll(".wins li")].map((li) => [shown(li.querySelector("b")), li.lastChild.textContent]);
  const [leet, chef] = document.querySelectorAll(".plat .big");
  moments.push([shown(leet), "LeetCode problems solved"], [shown(chef), "CodeChef rating"]);
  moments.slice(0, 6).forEach(([a, b], i) => { const frame_ = gallery.getObjectByName(`frame_${i}`), art = plaque(a, b); frame_.add(art); frames.push(frame_); });

  // elves: one greeting at the tree, two helping in the workshop
  const elf = prep(friends.scene.getObjectByName("elf"));
  [[-2.7, 0, 17.2, 0.35, scene], [-1.25, 0.14, 0.35, 0.2, workshop], [1.25, 0.14, 0.55, -0.25, workshop]].forEach(([x, y, z, turn, parent]) => {
    const e = elf.clone(); e.position.set(x, y, z); e.rotation.y = turn; e.scale.setScalar(parent === scene ? 1.25 : 0.95);
    parent.add(e); elves.push({ root: e, y, arm: e.getObjectByName("elf_arm") });
  });

  // Santa's sleigh, drawn by four reindeer, crossing the sky
  flight = new THREE.Group(); flight.scale.setScalar(1.25); scene.add(flight);
  sled = prep(friends.scene.getObjectByName("sleigh"));
  const deer = prep(friends.scene.getObjectByName("reindeer"));
  flight.add(sled);
  const reins = [];
  [[2.5, -0.42], [2.7, 0.42], [4.3, -0.42], [4.5, 0.42]].forEach(([x, z], i) => {
    const d = deer.clone(); d.position.set(x, 0.1, z); flight.add(d);
    herd.push({ root: d, legs: ["leg_fl", "leg_fr", "leg_bl", "leg_br"].map((n) => d.getObjectByName(n)), phase: i * 1.3 });
    reins.push(new THREE.Vector3(1.0, 0.85, Math.sign(z) * 0.4), new THREE.Vector3(x + 0.5, 1.0, z));
  });
  flight.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(reins), new THREE.LineBasicMaterial({ color: "#e0b355" })));
  const santaLight = new THREE.PointLight("#ffd9a0", 9, 7); santaLight.position.set(1.4, 2, 2); flight.add(santaLight);
  for (let i = 0; i < 26; i++) { // the sparkle left behind
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite, color: "#ffd98a", transparent: true, depthWrite: false }));
    flight.add(s); trail.push(s);
  }

  // the cabin at the end of the road
  const cabin = add(prep(places.scene.getObjectByName("cabin")), 9, -19);
  door = cabin.getObjectByName("door");
  lamplight(9, 2.2, -16, 7, 7, "contact");
  lamplight(8.2, 2.5, -18.1, 9, 6, "contact"); // inside, by the table
  const cup = cabin.getObjectByName("steam");
  for (let i = 0; i < 18; i++) {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite, transparent: true, depthWrite: false }));
    cup.add(puff); steam.push(puff);
  }

  scene.updateMatrixWorld(true);
  buildHeightField(solid);
  new ResizeObserver(() => { resize(); if (still) frame(performance.now()); }).observe(document.getElementById("main"));
  addEventListener("resize", resize);
  resize();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  if (still) {
    for (let i = 0; i < 500; i++) step(i / 30, 1 / 30);
    pileUp(); flakeGeo.attributes.position.needsUpdate = true;
    addEventListener("scroll", () => frame(performance.now()), { passive: true }); frame(performance.now());
  } else renderer.setAnimationLoop(frame);
} catch (err) {
  console.error("3D scene failed, the story still reads without it", err);
}
