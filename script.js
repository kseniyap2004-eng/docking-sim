"use strict";

const LEVELS = {
  easy: {
    name: "Лёгкий",
    startPos: new THREE.Vector3(0, 0, 16),
    startVel: new THREE.Vector3(0, 0, -0.25),
    fuelMax: 100,
  },
  medium: {
    name: "Средний",
    startPos: new THREE.Vector3(3, 1.5, 22),
    startVel: new THREE.Vector3(-0.4, 0, -0.35),
    fuelMax: 75,
  },
  hard: {
    name: "Сложный",
    startPos: new THREE.Vector3(-6, 3.5, 30),
    startVel: new THREE.Vector3(0.9, -0.2, -0.6),
    fuelMax: 50,
  },
};

const CONFIG = {
  stationPos: new THREE.Vector3(0, 0, 0),
  thrustForce: 6.0,
  rotSpeed: 1.2,
  fuelUseThrust: 1.6,
  fuelUseRotate: 0.6,
  dockDistance: 1.6,
  dockSpeed: 0.5,
  dockAngleDeg: 10,
  dangerSpeed: 0.9,
};

let currentLevelKey = "easy";

const state = {
  running: false,
  fuel: 0,
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  quat: new THREE.Quaternion(),
  finished: false,
  lastTime: 0,
};

const container = document.getElementById("scene-container");
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  2000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const sun = new THREE.DirectionalLight(0xffffff, 1.0);
sun.position.set(5, 10, 7);
scene.add(sun);

const earthGeo = new THREE.SphereGeometry(120, 32, 32);
const earthMat = new THREE.MeshPhongMaterial({
  color: 0x1e5fa8,
  emissive: 0x0a2a55,
  emissiveIntensity: 0.6,
  shininess: 5,
});
const earth = new THREE.Mesh(earthGeo, earthMat);
earth.position.set(-60, -140, -220);
scene.add(earth);

(function addStars() {
  const g = new THREE.BufferGeometry();
  const n = 600;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = (Math.random() - 0.5) * 1200;
    arr[i * 3 + 1] = (Math.random() - 0.5) * 1200;
    arr[i * 3 + 2] = (Math.random() - 0.5) * 1200;
  }
  g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: true });
  scene.add(new THREE.Points(g, m));
})();

const station = new THREE.Group();
station.position.copy(CONFIG.stationPos);

const bodyMat = new THREE.MeshPhongMaterial({ color: 0x9aa8bd, shininess: 40 });
const ringMat = new THREE.MeshPhongMaterial({ color: 0x6f7d92, shininess: 20 });
const nodeMat = new THREE.MeshPhongMaterial({ color: 0xffb84d, emissive: 0x663300, emissiveIntensity: 0.6 });

const stationBody = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.2, 20), bodyMat);
stationBody.rotation.x = Math.PI / 2;
station.add(stationBody);

const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.12, 10, 32), ringMat);
ring.rotation.x = Math.PI / 2;
station.add(ring);

const node = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 20), nodeMat);
node.rotation.x = -Math.PI / 2;
node.position.set(0, 0, 1.95);
station.add(node);

const dockPoint = new THREE.Object3D();
dockPoint.position.set(0, 0, 2.4);
station.add(dockPoint);

scene.add(station);

const ship = new THREE.Group();

const shipBodyMat = new THREE.MeshPhongMaterial({ color: 0xdfe8f5, shininess: 60 });
const shipNoseMat = new THREE.MeshPhongMaterial({ color: 0xff6a4d, emissive: 0x551a10, emissiveIntensity: 0.4 });

const shipBody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.4, 16), shipBodyMat);
shipBody.rotation.x = Math.PI / 2;
ship.add(shipBody);

const shipNose = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 16), shipNoseMat);
shipNose.rotation.x = -Math.PI / 2;
shipNose.position.z = -1.0;
ship.add(shipNose);

const nozzleMat = new THREE.MeshPhongMaterial({ color: 0x333a45 });
const noz1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.3, 12), nozzleMat);
noz1.rotation.x = Math.PI / 2;
noz1.position.z = 0.85;
ship.add(noz1);

scene.add(ship);

const linkGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(), new THREE.Vector3()
]);
const linkMat = new THREE.LineBasicMaterial({ color: 0x33aaff, transparent: true, opacity: 0.35 });
const linkLine = new THREE.Line(linkGeo, linkMat);
scene.add(linkLine);

const el = {
  menu: document.getElementById("menu"),
  result: document.getElementById("result"),
  resultTitle: document.getElementById("result-title"),
  resultText: document.getElementById("result-text"),
  telemetry: document.getElementById("telemetry"),
  warning: document.getElementById("warning"),
  touch: document.getElementById("touch-controls"),
  telDistance: document.getElementById("tel-distance"),
  telSpeed: document.getElementById("tel-speed"),
  telAngle: document.getElementById("tel-angle"),
  telFuel: document.getElementById("tel-fuel"),
  btnRestart: document.getElementById("btn-restart"),
  btnMenu: document.getElementById("btn-menu"),
};

const input = {
  forward: false, back: false, left: false, right: false,
  yawLeft: false, yawRight: false, pitchUp: false, pitchDown: false,
};

const keyMap = {
  KeyW: "forward", KeyS: "back", KeyA: "left", KeyD: "right",
  KeyQ: "yawLeft", KeyE: "yawRight",
  KeyR: "pitchUp", KeyF: "pitchDown",
};

window.addEventListener("keydown", (e) => {
  const a = keyMap[e.code];
  if (a) { input[a] = true; e.preventDefault(); }
});
window.addEventListener("keyup", (e) => {
  const a = keyMap[e.code];
  if (a) { input[a] = false; e.preventDefault(); }
});

document.querySelectorAll(".tbtn").forEach((btn) => {
  const action = btn.dataset.action;
  const map = {
    forward: "forward", back: "back", left: "left", right: "right",
    "yaw-left": "yawLeft", "yaw-right": "yawRight",
    "pitch-up": "pitchUp", "pitch-down": "pitchDown",
  };
  const key = map[action];
  if (!key) return;

  const press = (e) => { e.preventDefault(); input[key] = true; };
  const release = (e) => { e.preventDefault(); input[key] = false; };

  btn.addEventListener("pointerdown", press);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("pointerleave", release);
});

function startGame(levelKey) {
  if (levelKey && LEVELS[levelKey]) {
    currentLevelKey = levelKey;
  }
  const lvl = LEVELS[currentLevelKey];

  el.menu.classList.add("hidden");
  el.result.classList.add("hidden");
  el.telemetry.classList.remove("hidden");
  el.touch.classList.remove("hidden");
  el.warning.classList.add("hidden");

  resetState(lvl);
}

function resetState(lvl) {
  state.fuel = lvl.fuelMax;
  state.pos.copy(lvl.startPos);
  state.vel.copy(lvl.startVel);
  state.quat.identity();
  state.finished = false;
  state.running = true;
  state.lastTime = performance.now();

  for (const k in input) input[k] = false;
}

function showResult(win, reason, score) {
  state.running = false;
  state.finished = true;
  el.resultTitle.textContent = win ? "СТЫКОВКА УСПЕШНА" : "МИССИЯ ПРОВАЛЕНА";
  el.resultTitle.style.color = win ? "#7dffb0" : "#ff6a6a";
  el.resultText.textContent = reason + (score != null ? `\nБаллы: ${score}` : "");
  el.result.classList.remove("hidden");
  el.touch.classList.add("hidden");
  el.warning.classList.add("hidden");
}

function getDockWorldPosition() {
  return dockPoint.getWorldPosition(new THREE.Vector3());
}

function computeAngleDeg() {
  const dockPos = getDockWorldPosition();
  const toDock = dockPos.clone().sub(state.pos).normalize();
  const shipForward = new THREE.Vector3(0, 0, -1).applyQuaternion(state.quat);
  const dot = Math.max(-1, Math.min(1, shipForward.dot(toDock)));
  return THREE.MathUtils.radToDeg(Math.acos(dot));
}

function updatePhysics(dt) {
  if (!state.running) return;

  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(state.quat);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(state.quat);

  let thrusting = false;
  const accel = new THREE.Vector3();

  if (input.forward) { accel.add(forward.clone().multiplyScalar(CONFIG.thrustForce)); thrusting = true; }
  if (input.back)    { accel.add(forward.clone().multiplyScalar(-CONFIG.thrustForce)); thrusting = true; }
  if (input.right)   { accel.add(right.clone().multiplyScalar(CONFIG.thrustForce)); thrusting = true; }
  if (input.left)    { accel.add(right.clone().multiplyScalar(-CONFIG.thrustForce)); thrusting = true; }

  let rotating = false;
  const dq = new THREE.Quaternion();
  const axisY = new THREE.Vector3(0, 1, 0);
  const axisX = new THREE.Vector3(1, 0, 0);

  if (input.yawLeft)  { dq.setFromAxisAngle(axisY, CONFIG.rotSpeed * dt); state.quat.premultiply(dq); rotating = true; }
  if (input.yawRight) { dq.setFromAxisAngle(axisY, -CONFIG.rotSpeed * dt); state.quat.premultiply(dq); rotating = true; }
  if (input.pitchUp)  { dq.setFromAxisAngle(axisX, CONFIG.rotSpeed * dt); state.quat.premultiply(dq); rotating = true; }
  if (input.pitchDown){ dq.setFromAxisAngle(axisX, -CONFIG.rotSpeed * dt); state.quat.premultiply(dq); rotating = true; }

  if (thrusting) state.fuel -= CONFIG.fuelUseThrust * dt;
  if (rotating)  state.fuel -= CONFIG.fuelUseRotate * dt;

  if (state.fuel <= 0) {
    state.fuel = 0;
    accel.set(0, 0, 0);
  }

  if (state.fuel > 0) {
    state.vel.addScaledVector(accel, dt);
  }
  state.pos.addScaledVector(state.vel, dt);
}

function checkOutcome() {
  if (state.finished) return;

  const dockPos = getDockWorldPosition();
  const distance = state.pos.distanceTo(dockPos);
  const relSpeed = state.vel.length();
  const angle = computeAngleDeg();

  if (relSpeed > CONFIG.dangerSpeed && distance < 6) {
    el.warning.classList.remove("hidden");
  } else {
    el.warning.classList.add("hidden");
  }

  if (distance < CONFIG.dockDistance && relSpeed < CONFIG.dockSpeed && angle < CONFIG.dockAngleDeg) {
    const fuelBonus = Math.round(state.fuel);
    const score = Math.round(1000 + fuelBonus * 5);
    showResult(true, `Точная стыковка. Остаток топлива: ${Math.round(state.fuel)}%.`, score);
    return;
  }

  if (distance < 0.9) {
    if (relSpeed > CONFIG.dockSpeed || angle >= CONFIG.dockAngleDeg) {
      showResult(false, `Столкновение. Скорость: ${relSpeed.toFixed(2)}, угол: ${angle.toFixed(1)}°.`, null);
      return;
    }
  }

  if (state.fuel <= 0 && distance > CONFIG.dockDistance) {
    showResult(false, `Топливо закончилось. Расстояние до узла: ${distance.toFixed(2)}.`, null);
    return;
  }

  if (distance > 80) {
    showResult(false, "Аппарат ушёл от станции.", null);
    return;
  }
}

function updateTelemetry() {
  const dockPos = getDockWorldPosition();
  const distance = state.pos.distanceTo(dockPos);
  const relSpeed = state.vel.length();
  const angle = computeAngleDeg();

  el.telDistance.textContent = distance.toFixed(2);
  el.telSpeed.textContent = relSpeed.toFixed(2);
  el.telAngle.textContent = angle.toFixed(1) + "°";
  el.telFuel.textContent = Math.round(state.fuel) + "%";
}

function syncMeshes() {
  ship.position.copy(state.pos);
  ship.quaternion.copy(state.quat);

  const dockPos = getDockWorldPosition();
  const positions = linkLine.geometry.attributes.position.array;
  positions[0] = state.pos.x; positions[1] = state.pos.y; positions[2] = state.pos.z;
  positions[3] = dockPos.x;   positions[4] = dockPos.y;   positions[5] = dockPos.z;
  linkLine.geometry.attributes.position.needsUpdate = true;
}

function updateCamera() {
  const offset = new THREE.Vector3(0, 3.5, 8.5);
  const target = state.pos.clone();
  const desired = target.clone().add(offset);
  camera.position.lerp(desired, 0.08);
  camera.lookAt(target);
}

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min((now - state.lastTime) / 1000, 0.05);
  state.lastTime = now;

  if (state.running) {
    updatePhysics(dt);
    checkOutcome();
    updateTelemetry();
  }

  syncMeshes();
  updateCamera();

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

document.querySelectorAll(".level-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    startGame(btn.dataset.level);
  });
});

el.btnRestart.addEventListener("click", () => {
  startGame(currentLevelKey);
});

el.btnMenu.addEventListener("click", () => {
  state.running = false;
  el.result.classList.add("hidden");
  el.telemetry.classList.add("hidden");
  el.touch.classList.add("hidden");
  el.warning.classList.add("hidden");
  el.menu.classList.remove("hidden");
});

state.lastTime = performance.now();
requestAnimationFrame(animate);