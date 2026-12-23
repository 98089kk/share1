// 노광준의 섬: 클로드 캐릭터를 움직여 돌아다니는 3D 자기소개
// 좌표: x는 오른쪽, z는 화면 앞쪽, y는 위쪽. 카메라 방향이 고정이라 위 방향키는 -z로 움직임

// ───────────── 내용: 소개 글은 여기만 고치면 됩니다 ─────────────
// 대괄호로 된 글은 아직 채우지 않은 빈칸입니다. simple.html에도 같은 내용이 있으니 함께 고쳐 주세요.
const PROFILE = {
  name: "노광준",
  tagline: "[한 줄 소개]",
  job: ["프로덕트", "디자이너"],
  interests: { anoko: "먼작귀", figma: "피그마", clawd: "클로드" },
  now: "[요즘 배우거나 만드는 것]",
  email: "98089kk@gmail.com",
};

const COLORS = {
  sky: 0xcfe0ff, sea: 0x5c93ff, foam: 0xffffff, sand: 0xdce8ff, ground: 0xffffff,
  navy: 0x00143b, blue: 0x0057ff, softBlue: 0x7aa5ff, paleBlue: 0xb3ccff,
  yellow: 0xffd95a, clawd: 0xd97757, black: 0x141413, white: 0xffffff,
  anoko: 0x65797b, red: 0xd94a45,
};

const FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';
const SPAWN = { x: 0, z: 3 };
const HOUSE = { x: 15, z: 19 };
const MAILBOX = { x: -15, z: 18 };

const AREAS = [
  { id: "name", x: 0, z: -3, radius: 9, title: "안녕하세요", text: PROFILE.name, note: PROFILE.tagline },
  { id: "job", x: -23, z: -5, radius: 10, title: "하는 일", text: PROFILE.job.join(" ") },
  { id: "interests", x: 23, z: -6, radius: 10, title: "관심사", text: Object.values(PROFILE.interests).join(", ") },
  { id: "now", x: HOUSE.x, z: HOUSE.z + 2, radius: 9, title: "요즘 하는 것", text: PROFILE.now },
  { id: "contact", x: MAILBOX.x, z: MAILBOX.z + 1, radius: 8, title: "연락처", text: PROFILE.email, href: "mailto:" + PROFILE.email },
];

// ───────────── 도우미 ─────────────
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const random = (min, max) => min + Math.random() * (max - min);
// 프레임 속도와 상관없이 목표값에 부드럽게 다가감
const ease = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));
const easeAngle = (value, target, rate, dt) => {
  const difference = Math.atan2(Math.sin(target - value), Math.cos(target - value));
  return value + difference * (1 - Math.exp(-rate * dt));
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const isTouch = matchMedia("(pointer: coarse)").matches;

// ───────────── 화면, 카메라, 빛 ─────────────
const canvas = document.querySelector("#world");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (error) {
  // 3D를 그릴 수 없는 기기에서는 글로 된 페이지로 보냄
  location.replace("simple.html");
  throw error;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.sky);
scene.fog = new THREE.Fog(COLORS.sky, 60, 130);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 220);

scene.add(new THREE.HemisphereLight(0xffffff, 0xbcd0ff, 2.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 90 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

const materialCache = new Map();
function paint(color) {
  if (!materialCache.has(color)) materialCache.set(color, new THREE.MeshLambertMaterial({ color }));
  return materialCache.get(color);
}

function addMesh(parent, geometry, color, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, paint(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

// ───────────── 글자 ─────────────
function drawText(text, fontSize, weight = 800) {
  const textCanvas = document.createElement("canvas");
  const context = textCanvas.getContext("2d", { willReadFrequently: true });
  const font = `${weight} ${fontSize}px ${FONT}`;
  context.font = font;
  textCanvas.width = Math.ceil(context.measureText(text).width) + 4;
  textCanvas.height = Math.ceil(fontSize * 1.3);
  context.font = font;
  context.textBaseline = "middle";
  context.fillText(text, 2, textCanvas.height / 2);
  return { textCanvas, context };
}

// 바닥에 칠한 글자
function addGroundText(text, x, z, height, color = COLORS.navy, weight = 800) {
  const { textCanvas, context } = drawText(text, 128, weight);
  context.globalCompositeOperation = "source-in";
  context.fillStyle = "#" + color.toString(16).padStart(6, "0");
  context.fillRect(0, 0, textCanvas.width, textCanvas.height);
  const texture = new THREE.CanvasTexture(textCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry((height * textCanvas.width) / textCanvas.height, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.03, z);
  scene.add(mesh);
}

// 글자를 작은 칸으로 쪼갠 뒤, 가로로 이어진 칸을 상자로 쌓아 입체 글자를 만듦
function createBlockLetter(letter, height, depth, frontColor, sideColor) {
  const { textCanvas, context } = drawText(letter, 40);
  const { width, height: rows } = textCanvas;
  const { data } = context.getImageData(0, 0, width, rows);
  const isFilled = (column, row) => column < width && data[(row * width + column) * 4 + 3] > 115;
  const runs = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < width; column++) {
      if (!isFilled(column, row)) continue;
      const start = column;
      while (isFilled(column, row)) column++;
      runs.push({ start, end: column, row });
    }
  }
  const left = Math.min(...runs.map((run) => run.start));
  const right = Math.max(...runs.map((run) => run.end));
  const top = Math.min(...runs.map((run) => run.row));
  const bottom = Math.max(...runs.map((run) => run.row)) + 1;
  const cell = height / (bottom - top);

  const positions = [];
  const normals = [];
  for (const run of runs) {
    const part = box((run.end - run.start) * cell, cell, depth).toNonIndexed();
    part.translate(((run.start + run.end) / 2 - (left + right) / 2) * cell, (bottom - run.row - 0.5) * cell, 0);
    positions.push(...part.attributes.position.array);
    normals.push(...part.attributes.normal.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  // 앞면은 진하게, 옆면은 연하게 칠해 글자가 또렷하게 읽히게 함
  const front = new THREE.Color(frontColor);
  const side = new THREE.Color(sideColor);
  const colors = [];
  for (let i = 0; i < normals.length; i += 3) {
    const { r, g, b } = Math.abs(normals[i + 2]) > 0.5 ? front : side;
    colors.push(r, g, b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return { geometry, width: (right - left) * cell };
}

// ───────────── 섬과 바다 ─────────────
const SEA_LEVEL = -1.3;
function islandRadius(angle) {
  return 38 + 2 * Math.sin(3 * angle) + 1.4 * Math.sin(5 * angle + 1);
}
function isOnIsland(x, z, margin = 0) {
  return Math.hypot(x, z) < islandRadius(Math.atan2(-z, x)) - margin;
}
function addIslandLayer(extraRadius, thickness, topY, color) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    const radius = islandRadius(angle) + extraRadius;
    shape[i ? "lineTo" : "moveTo"](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2).translate(0, topY - thickness, 0);
  const mesh = addMesh(scene, geometry, color);
  mesh.castShadow = false;
  return mesh;
}
addIslandLayer(0, 1, 0, COLORS.ground);
addIslandLayer(1.8, 1, -0.75, COLORS.sand);
const foam = addIslandLayer(3, 0.1, SEA_LEVEL + 0.06, COLORS.foam);
const sea = addMesh(scene, new THREE.CircleGeometry(200, 48).rotateX(-Math.PI / 2), COLORS.sea, 0, SEA_LEVEL, 0);
sea.castShadow = false;

// ───────────── 부딪히는 것들 ─────────────
const obstacles = [];  // 움직이지 않는 원기둥 { x, z, radius }
const pushables = [];  // 밀 수 있는 물건

function addPushable(object, x, z, { halfWidth, halfDepth, height, weight = 1, yaw = 0 }) {
  object.position.set(x, 0, z);
  scene.add(object);
  pushables.push({
    object, x, z, y: 0, yaw, halfWidth, halfDepth, height, weight,
    startX: x, startZ: z, startYaw: yaw,
    vx: 0, vz: 0, vy: 0, spin: 0,
    tiltX: 0, tiltZ: 0, tiltSpeedX: 0, tiltSpeedZ: 0, sunkTime: 0,
  });
}

const letterMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
function addWord(word, centerX, z, height, depth, frontColor, sideColor) {
  const gap = height * 0.1;
  const letters = [...word].map((letter) => createBlockLetter(letter, height, depth, frontColor, sideColor));
  const total = letters.reduce((sum, letter) => sum + letter.width + gap, -gap);
  let cursor = centerX - total / 2;
  for (const { geometry, width } of letters) {
    const group = new THREE.Group();
    addMesh(group, geometry, frontColor).material = letterMaterial;
    addPushable(group, cursor + width / 2, z, { halfWidth: width / 2, halfDepth: depth / 2, height, weight: height / 3 });
    cursor += width + gap;
  }
  return total;
}

// ───────────── 이름 광장 ─────────────
addWord(PROFILE.name, 0, -5, 4.4, 1.1, COLORS.navy, COLORS.softBlue);
addGroundText(isTouch ? "누른 채 끌면 걸어가요" : "방향키나 WASD로 걸어 보세요", 0, 8.2, 1.25, COLORS.blue, 700);
addGroundText(isTouch ? "톡 두드리면 점프" : "스페이스로 점프, 시프트로 달리기", 0, 9.9, 0.95, COLORS.softBlue, 700);

// ───────────── 하는 일: 디자인 도구의 선택 상자 안에 놓인 글자 ─────────────
{
  const { x, z } = AREAS[1];
  addGroundText("하는 일", x, z + 5.6, 1.7);
  addWord(PROFILE.job[0], x, z - 3.7, 2.3, 0.7, COLORS.blue, COLORS.paleBlue);
  addWord(PROFILE.job[1], x, z + 2.2, 2.3, 0.7, COLORS.blue, COLORS.paleBlue);
  const width = 13;
  const depth = 9.4;
  const line = (lineWidth, lineDepth, lineX, lineZ) => {
    addMesh(scene, box(lineWidth, 0.06, lineDepth), COLORS.softBlue, lineX, 0.03, lineZ).castShadow = false;
  };
  for (const side of [-1, 1]) {
    line(width, 0.12, x, z - 0.7 + (side * depth) / 2);
    line(0.12, depth, x + (side * width) / 2, z - 0.7);
    for (const end of [-1, 1]) {
      const handleX = x + (side * width) / 2;
      const handleZ = z - 0.7 + (end * depth) / 2;
      addMesh(scene, box(0.75, 0.3, 0.75), COLORS.blue, handleX, 0.1, handleZ);
      addMesh(scene, box(0.45, 0.1, 0.45), COLORS.white, handleX, 0.26, handleZ);
    }
  }
  // 커다란 마우스 커서
  const cursorShape = new THREE.Shape([[0, 0], [0, -3.4], [0.8, -2.65], [1.35, -3.9], [1.95, -3.62], [1.42, -2.42], [2.5, -2.4]]
    .map(([px, py]) => new THREE.Vector2(px, py)));
  const cursorGeometry = new THREE.ExtrudeGeometry(cursorShape, { depth: 0.5, bevelEnabled: false });
  const cursorMesh = addMesh(scene, cursorGeometry, COLORS.navy, x + width / 2 + 0.3, 4.1, z + 3.2);
  cursorMesh.rotation.y = -0.25;
  obstacles.push({ x: x + width / 2 + 1.4, z: z + 3.4, radius: 0.9 });
  // 밀고 놀 수 있는 도형
  const shapes = [
    [new THREE.SphereGeometry(1, 28, 20), COLORS.yellow, -5, 8.6],
    [box(1.8, 1.8, 1.8), COLORS.softBlue, -1.6, 9.6],
    [new THREE.ConeGeometry(1.15, 2, 32), COLORS.clawd, 1.8, 8.8],
  ];
  for (const [geometry, color, offsetX, offsetZ] of shapes) {
    const group = new THREE.Group();
    addMesh(group, geometry, color, 0, color === COLORS.softBlue ? 0.9 : 1, 0);
    addPushable(group, x + offsetX, z + offsetZ, { halfWidth: 0.9, halfDepth: 0.9, height: 2, weight: 0.6 });
  }
}

// ───────────── 연락처: 우체통 ─────────────
{
  const { x, z } = MAILBOX;
  const mailbox = new THREE.Group();
  mailbox.position.set(x, 0, z);
  scene.add(mailbox);
  addMesh(mailbox, box(0.45, 2.2, 0.45), COLORS.navy, 0, 1.1, 0);
  addMesh(mailbox, box(2, 1.1, 2.6), COLORS.blue, 0, 2.6, 0);
  addMesh(mailbox, new THREE.CylinderGeometry(1, 1, 2.6, 28).rotateX(Math.PI / 2), COLORS.blue, 0, 3.15, 0);
  addMesh(mailbox, box(1.2, 0.16, 0.1), COLORS.navy, 0, 3.05, 1.3);
  addMesh(mailbox, box(0.12, 1.3, 0.16), COLORS.yellow, 1.08, 3.7, -0.3);
  addMesh(mailbox, box(0.12, 0.55, 0.7), COLORS.yellow, 1.08, 4.1, 0);
  obstacles.push({ x, z, radius: 1.35 });
  addGroundText("연락처", x, z + 3.4, 1.7);
  addGroundText(PROFILE.email, x, z + 5.1, 1.05, COLORS.blue, 700);
}

// ───────────── 요즘 하는 것: 친구들이 숨는 집 ─────────────
const house = {
  group: new THREE.Group(), windows: {}, stretch: 1, stretchSpeed: 0, fear: 0,
  doorX: HOUSE.x, doorZ: HOUSE.z + 2.6, halfWidth: 3.5, halfDepth: 2.5,
};
{
  const { group } = house;
  group.position.set(HOUSE.x, 0, HOUSE.z);
  scene.add(group);
  addMesh(group, box(7, 4, 5), COLORS.white, 0, 2, 0);
  addMesh(group, box(7.2, 0.35, 5.2), COLORS.navy, 0, 0.17, 0);
  const roofShape = new THREE.Shape([[-4.4, 0], [4.4, 0], [0, 3.6]].map(([px, py]) => new THREE.Vector2(px, py)));
  addMesh(group, new THREE.ExtrudeGeometry(roofShape, { depth: 5.8, bevelEnabled: false }), COLORS.softBlue, 0, 4, -2.9);
  addMesh(group, box(0.9, 2.4, 0.9), COLORS.white, 2.3, 6, -0.8);
  addMesh(group, box(1.15, 0.35, 1.15), COLORS.navy, 2.3, 7.3, -0.8);
  addMesh(group, box(1.9, 1.7, 0.1), COLORS.navy, 0, 0.85, 2.52);
  addMesh(group, new THREE.CylinderGeometry(0.95, 0.95, 0.1, 28).rotateX(Math.PI / 2), COLORS.navy, 0, 1.7, 2.52);

  const addWindow = (name, x, y, z) => {
    const frame = addMesh(group, new THREE.TorusGeometry(0.68, 0.12, 10, 32), COLORS.navy, x, y, z);
    frame.castShadow = false;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.68, 28), new THREE.MeshBasicMaterial({ color: COLORS.paleBlue }));
    glass.position.set(x, y, z + 0.02);
    const eyes = new THREE.Group();
    eyes.position.set(x, y, z + 0.05);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), new THREE.MeshBasicMaterial({ color: COLORS.navy }));
      eye.position.x = side * 0.24;
      eyes.add(eye);
    }
    eyes.visible = false;
    group.add(glass, eyes);
    house.windows[name] = { glass, eyes, x, y };
  };
  addWindow("anoko", -2.25, 2.4, 2.53);
  addWindow("figma", 2.25, 2.4, 2.53);

  addGroundText("요즘 하는 것", HOUSE.x, HOUSE.z + 6, 1.7);
  addGroundText(PROFILE.now, HOUSE.x, HOUSE.z + 7.7, 1, COLORS.softBlue, 700);
}

// ───────────── 주인공: 클로드 ─────────────
const player = {
  object: new THREE.Group(), body: new THREE.Group(), legs: [], eyes: null,
  x: SPAWN.x, z: SPAWN.z, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0,
  stepPhase: 0, stretch: 1, stretchSpeed: 0, isGrounded: true, sunkTime: 0, radius: 1.15,
};
{
  // simple.html의 16×10칸 그림을 그대로 입체로 옮김. 한 칸 = 0.17
  const cell = 0.17;
  const { body, legs } = player;
  addMesh(body, box(12 * cell, 8 * cell, 7 * cell), COLORS.clawd, 0, 7 * cell, 0);
  for (const side of [-1, 1]) addMesh(body, box(2 * cell, 2 * cell, 3 * cell), COLORS.clawd, side * 7 * cell, 6 * cell, 0);
  for (const column of [-4.5, -2.5, 2.5, 4.5]) {
    const leg = new THREE.Group();
    leg.position.set(column * cell, 3.2 * cell, 0.8 * cell);
    addMesh(leg, box(cell, 3.2 * cell, 5 * cell), COLORS.clawd, 0, -1.6 * cell, 0);
    body.add(leg);
    legs.push(leg);
  }
  player.eyes = new THREE.Group();
  player.eyes.position.set(0, 8 * cell, 3.5 * cell);
  for (const side of [-1, 1]) addMesh(player.eyes, box(cell, 2 * cell, 0.06), COLORS.black, side * 3.5 * cell, 0, 0).castShadow = false;
  body.add(player.eyes);
  player.object.add(body);
  scene.add(player.object);
}

// ───────────── 관심사: 도망 다니는 친구들 ─────────────
function buildAnoko() {
  // 사용자가 준 그림처럼 얼굴 없이 둥근 회색 몸에 과자를 든 모습
  const group = new THREE.Group();
  addMesh(group, new THREE.SphereGeometry(1.3, 32, 24), COLORS.anoko, 0, 1.3, 0).scale.set(1, 1, 0.88);
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.CapsuleGeometry(0.2, 0.5, 6, 14), COLORS.anoko, side * 0.38, 2.75, 0).rotation.z = side * -0.12;
    const arm = addMesh(group, new THREE.CapsuleGeometry(0.17, 0.35, 6, 12), COLORS.anoko, side * 0.62, 1, 1.02);
    arm.rotation.z = side * 1.1;
    addMesh(group, new THREE.SphereGeometry(0.3, 16, 12), COLORS.anoko, side * 0.55, 0.16, 0.35);
  }
  addMesh(group, box(0.85, 0.42, 0.3), COLORS.red, 0, 1.32, 1.22);
  addMesh(group, box(0.85, 0.42, 0.3), COLORS.white, 0, 0.9, 1.22);
  return group;
}

function buildFigma() {
  const group = new THREE.Group();
  const scale = 2.7 / 57;
  const addPiece = (color, draw) => {
    const shape = new THREE.Shape();
    draw(shape);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false, curveSegments: 20 });
    geometry.translate(-19, 0, -7).scale(scale, scale, scale);
    addMesh(group, geometry, color);
  };
  const leftPill = (centerY) => (shape) => {
    shape.moveTo(19, centerY + 9.5);
    shape.lineTo(9.5, centerY + 9.5);
    shape.absarc(9.5, centerY, 9.5, Math.PI / 2, Math.PI * 1.5, false);
    shape.lineTo(19, centerY - 9.5);
  };
  addPiece(0xf24e1e, leftPill(47.5));
  addPiece(0xa259ff, leftPill(28.5));
  addPiece(0xff7262, (shape) => {
    shape.moveTo(19, 38);
    shape.lineTo(28.5, 38);
    shape.absarc(28.5, 47.5, 9.5, -Math.PI / 2, Math.PI / 2, false);
    shape.lineTo(19, 57);
  });
  addPiece(0x1abcfe, (shape) => shape.absarc(28.5, 28.5, 9.5, 0, Math.PI * 2, false));
  addPiece(0x0acf83, (shape) => {
    shape.moveTo(19, 19);
    shape.lineTo(9.5, 19);
    shape.absarc(9.5, 9.5, 9.5, Math.PI / 2, Math.PI * 2, false);
  });
  return group;
}

const ALERT_DISTANCE = 9; // 이만큼 가까워지면 경계
const FLEE_DISTANCE = 6;  // 이만큼 가까워지면 도망
const plaza = AREAS[2];
// 친구마다 다른 성격: 속도, 한 걸음 길이, 뛰는 높이, 뒤뚱거림
const friends = [
  { name: "anoko", object: buildAnoko(), homeX: plaza.x - 4.6, speed: 12.5, walkSpeed: 3.4, stride: 1.9, hop: 0.6, waddle: 0.16 },
  { name: "figma", object: buildFigma(), homeX: plaza.x + 4.6, speed: 14, walkSpeed: 4.4, stride: 2.3, hop: 1.2, waddle: 0.07 },
].map((traits) => ({
  ...traits, homeZ: plaza.z - 1, x: traits.homeX, z: plaza.z - 1, y: 0, vx: 0, vz: 0, vy: 0,
  yaw: 0, mode: "idle", timer: 0, fear: 0, presence: 1, stepPhase: 0, breath: random(0, 6),
  stretch: 1, stretchSpeed: 0, nextHop: random(2, 6), radius: 1.1,
}));
addGroundText("관심사", plaza.x, plaza.z + 5.6, 1.7);
for (const friend of friends) {
  scene.add(friend.object);
  const spot = addMesh(scene, new THREE.CylinderGeometry(2.1, 2.1, 0.08, 40), COLORS.paleBlue, friend.homeX, 0, friend.homeZ);
  spot.castShadow = false;
  addGroundText(PROFILE.interests[friend.name], friend.homeX, friend.homeZ + 3.2, 1.25, COLORS.blue, 700);
}
{
  // 가운데는 주인공 클로드의 자리
  const spot = addMesh(scene, new THREE.CylinderGeometry(2.1, 2.1, 0.08, 40), COLORS.yellow, plaza.x, 0, plaza.z - 1);
  spot.castShadow = false;
  addGroundText(PROFILE.interests.clawd, plaza.x, plaza.z + 2.2, 1.25, COLORS.blue, 700);
}

// ───────────── 길, 나무, 돌 ─────────────
{
  const stones = [];
  for (const area of AREAS.slice(1)) {
    const length = Math.hypot(area.x - SPAWN.x, area.z - SPAWN.z);
    const angle = Math.atan2(area.x - SPAWN.x, area.z - SPAWN.z);
    for (let distance = 6; distance < length - area.radius + 1; distance += 1.9) {
      const x = SPAWN.x + Math.sin(angle) * distance;
      const z = SPAWN.z + Math.cos(angle) * distance;
      const isOnHint = Math.abs(x) < 10.5 && z > 6.5 && z < 11.5; // 바닥의 조작 안내를 덮지 않게 비움
      if (!isOnHint) stones.push([x, z, angle]);
    }
  }
  const path = new THREE.InstancedMesh(box(0.5, 0.06, 1.1), paint(COLORS.paleBlue), stones.length);
  const placer = new THREE.Object3D();
  stones.forEach(([x, z, angle], index) => {
    placer.position.set(x, 0.01, z);
    placer.rotation.y = angle;
    placer.updateMatrix();
    path.setMatrixAt(index, placer.matrix);
  });
  path.receiveShadow = true;
  scene.add(path);

  // 새로고침해도 같은 자리에 심기도록 정해진 순서의 난수를 씀
  let seed = 7;
  const fixedRandom = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const isFree = (x, z) => isOnIsland(x, z, 2.5)
    && AREAS.every((area) => Math.hypot(x - area.x, z - area.z - 3) > area.radius + 3)
    && Math.hypot(x - SPAWN.x, z - 8) > 8
    && stones.every(([stoneX, stoneZ]) => Math.hypot(x - stoneX, z - stoneZ) > 2.4)
    && obstacles.every((obstacle) => Math.hypot(x - obstacle.x, z - obstacle.z) > 2.6);
  const trunk = new THREE.CylinderGeometry(0.2, 0.28, 1.4, 8);
  const leaves = [new THREE.ConeGeometry(1.5, 2.6, 7), new THREE.IcosahedronGeometry(1.45, 0)];
  for (let attempt = 0, planted = 0; attempt < 900 && planted < 44; attempt++) {
    const angle = fixedRandom() * Math.PI * 2;
    const distance = Math.sqrt(fixedRandom()) * 39;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (!isFree(x, z)) continue;
    planted++;
    const plant = new THREE.Group();
    const size = 0.6 + fixedRandom() * 0.45;
    if (planted % 5 === 0) {
      addMesh(plant, new THREE.DodecahedronGeometry(0.9, 0), COLORS.paleBlue, 0, 0.45, 0);
    } else {
      addMesh(plant, trunk, COLORS.navy, 0, 0.7, 0);
      const isCone = fixedRandom() < 0.55;
      addMesh(plant, leaves[isCone ? 0 : 1], isCone ? COLORS.blue : COLORS.softBlue, 0, isCone ? 2.6 : 2.4, 0);
    }
    plant.position.set(x, 0, z);
    plant.rotation.y = fixedRandom() * 6;
    plant.scale.setScalar(size);
    scene.add(plant);
    obstacles.push({ x, z, radius: 0.75 * size });
  }
}

// ───────────── 먼지, 물방울, 색종이 ─────────────
const PARTICLE_COUNT = 160;
const particleMesh = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshLambertMaterial(), PARTICLE_COUNT);
particleMesh.frustumCulled = false;
scene.add(particleMesh);
const particles = Array.from({ length: PARTICLE_COUNT }, (_, index) => {
  particleMesh.setColorAt(index, new THREE.Color(COLORS.white));
  return { x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, duration: 1, size: 0 };
});
let nextParticle = 0;
function burst(x, y, z, { count, colors, speed, lift, size, duration }) {
  if (reducedMotion.matches) return;
  for (let i = 0; i < count; i++) {
    const angle = random(0, Math.PI * 2);
    const power = random(0.3, 1) * speed;
    Object.assign(particles[nextParticle], {
      x, y, z, vx: Math.cos(angle) * power, vz: Math.sin(angle) * power, vy: random(0.5, 1) * lift,
      life: duration, duration, size: random(0.6, 1.2) * size,
    });
    particleMesh.setColorAt(nextParticle, new THREE.Color(colors[i % colors.length]));
    nextParticle = (nextParticle + 1) % PARTICLE_COUNT;
  }
  particleMesh.instanceColor.needsUpdate = true;
}
const particlePlacer = new THREE.Object3D();
function updateParticles(dt) {
  particles.forEach((particle, index) => {
    particle.life = Math.max(particle.life - dt, 0);
    particle.vy -= 14 * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.z += particle.vz * dt;
    particlePlacer.position.set(particle.x, particle.y, particle.z);
    particlePlacer.rotation.set(particle.life * 5, particle.life * 7, 0);
    particlePlacer.scale.setScalar(particle.size * (particle.life / particle.duration) + 0.0001);
    particlePlacer.updateMatrix();
    particleMesh.setMatrixAt(index, particlePlacer.matrix);
  });
  particleMesh.instanceMatrix.needsUpdate = true;
}
const splash = (x, z) => burst(x, SEA_LEVEL + 0.2, z, { count: 22, colors: [COLORS.white, COLORS.paleBlue], speed: 5, lift: 9, size: 0.4, duration: 0.9 });
const dust = (x, z, count) => burst(x, 0.15, z, { count, colors: [COLORS.paleBlue], speed: 2.4, lift: 2.4, size: 0.24, duration: 0.45 });

// ───────────── 조작 ─────────────
const pressedKeys = new Set();
const pointer = { isDown: false, x: 0, y: 0, startX: 0, startY: 0, startTime: 0 };
const KEY_DIRECTIONS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
const panelLink = document.querySelector("#panel-link");

function jump() {
  if (!player.isGrounded || player.sunkTime > 0) return;
  player.vy = 11;
  player.isGrounded = false;
  player.stretchSpeed = 4;
}
function respawn() {
  Object.assign(player, { x: SPAWN.x, z: SPAWN.z, y: 7, vx: 0, vz: 0, vy: 0, yaw: 0, sunkTime: 0, isGrounded: false });
}
function resetPushables() {
  for (const item of pushables) {
    Object.assign(item, { x: item.startX, z: item.startZ, yaw: item.startYaw, y: 3, vx: 0, vz: 0, vy: 0, spin: 0, sunkTime: 0 });
  }
}

addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  // 버튼이나 링크를 고른 상태의 스페이스·엔터는 원래 동작을 그대로 둠
  const isOnControl = event.target.closest?.("a, button");
  if (KEY_DIRECTIONS[event.code] || event.key === "Shift") {
    pressedKeys.add(event.key === "Shift" ? "Shift" : event.code);
    if (event.code.startsWith("Arrow")) event.preventDefault();
  } else if (event.code === "Space" && !isOnControl) {
    event.preventDefault();
    if (!event.repeat) jump();
  } else if (event.code === "Enter" && !isOnControl && !panelLink.hidden) {
    panelLink.click();
  } else if (event.code === "KeyR") {
    respawn();
  }
});
addEventListener("keyup", (event) => pressedKeys.delete(event.key === "Shift" ? "Shift" : event.code));
addEventListener("blur", () => { pressedKeys.clear(); pointer.isDown = false; });

canvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary) return;
  canvas.setPointerCapture(event.pointerId);
  Object.assign(pointer, {
    isDown: true, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, startTime: performance.now(),
  });
});
canvas.addEventListener("pointermove", (event) => {
  if (event.isPrimary) Object.assign(pointer, { x: event.clientX, y: event.clientY });
});
canvas.addEventListener("pointerup", (event) => {
  if (!event.isPrimary || !pointer.isDown) return;
  pointer.isDown = false;
  const isTap = performance.now() - pointer.startTime < 220
    && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 12;
  if (isTap) jump();
});
canvas.addEventListener("pointercancel", () => { pointer.isDown = false; });
document.querySelector("#reset").addEventListener("click", (event) => {
  respawn();
  resetPushables();
  event.currentTarget.blur();
});

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const pointedSpot = new THREE.Vector3();
function readMoveInput() {
  let x = 0;
  let z = 0;
  let strength = 1;
  for (const key of pressedKeys) {
    const direction = KEY_DIRECTIONS[key];
    if (direction) { x += direction[0]; z += direction[1]; }
  }
  // 누르고 있으면 가리키는 곳으로 걸어감. 짧은 탭은 점프라서 잠깐 기다림
  const isHolding = pointer.isDown && (performance.now() - pointer.startTime > 140
    || Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > 12);
  if (!x && !z && isHolding) {
    raycaster.setFromCamera(new THREE.Vector2((pointer.x / innerWidth) * 2 - 1, 1 - (pointer.y / innerHeight) * 2), camera);
    if (raycaster.ray.intersectPlane(groundPlane, pointedSpot)) {
      x = pointedSpot.x - player.x;
      z = pointedSpot.z - player.z;
      strength = clamp((Math.hypot(x, z) - 0.6) / 4, 0, 1.45);
    }
  } else if (pressedKeys.has("Shift")) {
    strength = 1.65;
  }
  const length = Math.hypot(x, z) || 1;
  return { x: (x / length) * strength, z: (z / length) * strength };
}

// ───────────── 충돌 ─────────────
// 원이 상자 안으로 들어왔을 때 밀어낼 방향과 깊이를 구함
function pushOutOfBox(circleX, circleZ, radius, boxX, boxZ, yaw, halfWidth, halfDepth) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const dx = circleX - boxX;
  const dz = circleZ - boxZ;
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  const nearestX = clamp(localX, -halfWidth, halfWidth);
  const nearestZ = clamp(localZ, -halfDepth, halfDepth);
  let normalX = localX - nearestX;
  let normalZ = localZ - nearestZ;
  let distance = Math.hypot(normalX, normalZ);
  if (distance >= radius) return null;
  let depth = radius - distance;
  if (distance < 0.0001) {
    // 중심까지 들어온 경우 가장 가까운 면으로 내보냄
    const outX = halfWidth - Math.abs(localX);
    const outZ = halfDepth - Math.abs(localZ);
    if (outX < outZ) { normalX = Math.sign(localX) || 1; normalZ = 0; depth = radius + outX; }
    else { normalX = 0; normalZ = Math.sign(localZ) || 1; depth = radius + outZ; }
    distance = 1;
  }
  normalX /= distance;
  normalZ /= distance;
  return { x: normalX * cos + normalZ * sin, z: -normalX * sin + normalZ * cos, depth };
}

function collideWithWorld(mover, radius) {
  for (const obstacle of obstacles) {
    const dx = mover.x - obstacle.x;
    const dz = mover.z - obstacle.z;
    const distance = Math.hypot(dx, dz) || 0.001;
    const overlap = radius + obstacle.radius - distance;
    if (overlap <= 0) continue;
    const normalX = dx / distance;
    const normalZ = dz / distance;
    mover.x += normalX * overlap;
    mover.z += normalZ * overlap;
    const into = mover.vx * normalX + mover.vz * normalZ;
    if (into < 0) { mover.vx -= normalX * into * 1.2; mover.vz -= normalZ * into * 1.2; }
  }
  const hit = pushOutOfBox(mover.x, mover.z, radius, HOUSE.x, HOUSE.z, 0, house.halfWidth, house.halfDepth);
  if (hit) {
    mover.x += hit.x * hit.depth;
    mover.z += hit.z * hit.depth;
    const into = mover.vx * hit.x + mover.vz * hit.z;
    if (into < 0) { mover.vx -= hit.x * into; mover.vz -= hit.z * into; }
  }
}

// ───────────── 매 프레임 ─────────────
function updateSpring(target, wanted, dt) {
  target.stretchSpeed += ((wanted - target.stretch) * 380 - target.stretchSpeed * 18) * dt;
  target.stretch = clamp(target.stretch + target.stretchSpeed * dt, 0.6, 1.4);
}

function updatePlayer(dt, time) {
  if (player.sunkTime > 0) {
    player.sunkTime -= dt;
    player.object.visible = false;
    if (player.sunkTime <= 0) respawn();
    return;
  }
  player.object.visible = true;

  const input = readMoveInput();
  const grip = player.isGrounded ? 9 : 3;
  player.vx = ease(player.vx, input.x * 9.5, grip, dt);
  player.vz = ease(player.vz, input.z * 9.5, grip, dt);
  player.x += player.vx * dt;
  player.z += player.vz * dt;
  collideWithWorld(player, player.radius);

  const hasGround = isOnIsland(player.x, player.z) && player.y > -0.3;
  if (!hasGround) player.isGrounded = false;
  if (!player.isGrounded) {
    player.vy -= 30 * dt;
    player.y += player.vy * dt;
    if (hasGround && player.y <= 0 && player.vy < 0) {
      player.stretchSpeed -= Math.min(-player.vy * 0.45, 7);
      dust(player.x, player.z, 8);
      player.y = player.vy = 0;
      player.isGrounded = true;
    } else if (player.y < SEA_LEVEL - 0.6) {
      splash(player.x, player.z);
      player.sunkTime = 0.9;
    }
  }

  const speed = Math.hypot(player.vx, player.vz);
  if (speed > 0.6) player.yaw = easeAngle(player.yaw, Math.atan2(player.vx, player.vz), 12, dt);
  const effort = Math.min(speed / 7, 1);
  const previousStep = Math.floor(player.stepPhase / Math.PI);
  if (player.isGrounded) player.stepPhase += speed * dt * 1.9;
  if (Math.floor(player.stepPhase / Math.PI) !== previousStep && speed > 11) dust(player.x, player.z, 2);

  const step = Math.abs(Math.sin(player.stepPhase));
  const breath = Math.sin(time * 2.6) * 0.02 * (1 - effort);
  updateSpring(player, 1 + (step - 0.5) * 0.12 * effort + clamp(player.vy * 0.012, -0.12, 0.14), dt);
  const height = player.stretch + breath;
  player.object.position.set(player.x, player.y + step * 0.22 * effort, player.z);
  player.object.rotation.y = player.yaw;
  player.body.rotation.set(effort * 0.1, 0, Math.sin(player.stepPhase) * 0.07 * effort);
  player.body.scale.set(1 / Math.sqrt(height), height, 1 / Math.sqrt(height));
  player.legs.forEach((leg, index) => {
    leg.rotation.x = Math.sin(player.stepPhase + (index % 2) * Math.PI) * 0.6 * effort + (player.isGrounded ? 0 : 0.5);
  });
  player.eyes.scale.y = time % 3.7 < 0.13 ? 0.12 : 1;
}

function updatePushables(dt) {
  for (const item of pushables) {
    if (item.sunkTime > 0) {
      item.sunkTime -= dt;
      if (item.sunkTime <= 0) Object.assign(item, { x: item.startX, z: item.startZ, yaw: item.startYaw, y: 8, vy: 0 });
      continue;
    }
    // 주인공이 밀기
    if (player.sunkTime <= 0 && player.y < item.height * 0.8 && player.y > -0.4) {
      const hit = pushOutOfBox(player.x, player.z, player.radius, item.x, item.z, item.yaw, item.halfWidth, item.halfDepth);
      if (hit) {
        const push = Math.max(-(player.vx - item.vx) * hit.x - (player.vz - item.vz) * hit.z, 0) / item.weight;
        player.x += hit.x * hit.depth * 0.6;
        player.z += hit.z * hit.depth * 0.6;
        item.x -= hit.x * hit.depth * 0.4;
        item.z -= hit.z * hit.depth * 0.4;
        item.vx -= hit.x * push;
        item.vz -= hit.z * push;
        // 중심에서 벗어난 곳을 밀면 돌아감
        const contactX = player.x - hit.x * player.radius - item.x;
        const contactZ = player.z - hit.z * player.radius - item.z;
        item.spin += clamp((contactX * hit.z - contactZ * hit.x) * push * 0.35, -3, 3);
        item.tiltSpeedX -= hit.z * push * 0.45;
        item.tiltSpeedZ += hit.x * push * 0.45;
        if (push > 3 && item.y <= 0) item.vy = Math.min(push * 0.45, 4.5);
        player.vx *= 1 - 0.25 * Math.min(item.weight, 1);
        player.vz *= 1 - 0.25 * Math.min(item.weight, 1);
      }
    }
    // 물건끼리 부딪히기
    for (const other of pushables) {
      if (other === item || other.sunkTime > 0) continue;
      const dx = item.x - other.x;
      const dz = item.z - other.z;
      const distance = Math.hypot(dx, dz) || 0.001;
      const overlap = (item.halfWidth + other.halfWidth) * 0.92 - distance;
      if (overlap <= 0) continue;
      const moveX = (dx / distance) * overlap * 0.5;
      const moveZ = (dz / distance) * overlap * 0.5;
      item.x += moveX;
      item.z += moveZ;
      other.x -= moveX;
      other.z -= moveZ;
      other.vx = ease(other.vx, item.vx, 6, dt);
      other.vz = ease(other.vz, item.vz, 6, dt);
    }
    if (Math.abs(item.vx) + Math.abs(item.vz) > 0.05) collideWithWorld(item, Math.min(item.halfWidth, 1.2));

    item.x += item.vx * dt;
    item.z += item.vz * dt;
    const friction = item.y > 0 ? 0.5 : 3.2;
    item.vx = ease(item.vx, 0, friction, dt);
    item.vz = ease(item.vz, 0, friction, dt);
    item.spin = ease(item.spin, 0, friction, dt);
    item.yaw += item.spin * dt;

    const hasGround = isOnIsland(item.x, item.z) && item.y > -0.3;
    item.vy -= 30 * dt;
    item.y += item.vy * dt;
    if (hasGround && item.y <= 0) {
      item.y = 0;
      item.vy = item.vy < -4 ? -item.vy * 0.25 : 0;
    } else if (item.y < -item.height - 1.5) {
      splash(item.x, item.z);
      item.sunkTime = 2.5;
      item.vx = item.vz = item.vy = item.spin = 0;
    }
    // 오뚝이처럼 흔들리다 다시 섬
    for (const axis of ["X", "Z"]) {
      item["tiltSpeed" + axis] += (-item["tilt" + axis] * 70 - item["tiltSpeed" + axis] * 5) * dt;
      item["tilt" + axis] = clamp(item["tilt" + axis] + item["tiltSpeed" + axis] * dt, -0.6, 0.6);
    }
    item.object.position.set(item.x, item.y, item.z);
    item.object.rotation.set(item.tiltX, item.yaw, item.tiltZ, "XZY");
  }
}

function updateFriend(friend, dt, time) {
  const toPlayerX = player.x - friend.x;
  const toPlayerZ = player.z - friend.z;
  const gap = Math.hypot(toPlayerX, toPlayerZ);
  const isInside = friend.mode === "inside";
  friend.timer -= dt;
  if (!isInside && friend.mode !== "flee" && gap < FLEE_DISTANCE) {
    friend.mode = "flee";
    friend.vy = 6; // 깜짝 놀라 펄쩍 뜀
  }
  friend.fear = ease(friend.fear, friend.mode === "idle" && gap < ALERT_DISTANCE ? 1 : 0, 9, dt);

  let wantedX = 0;
  let wantedZ = 0;
  let wantedYaw = friend.mode === "idle" ? 0 : friend.yaw;
  if (friend.mode === "flee") {
    // 문 앞으로 달리되, 주인공이 가까우면 비켜 감
    const doorX = house.doorX - friend.x;
    const doorZ = house.doorZ + 1.6 - friend.z;
    const doorDistance = Math.hypot(doorX, doorZ);
    let x = doorX / (doorDistance || 1);
    let z = doorZ / (doorDistance || 1);
    const isBehindHouse = friend.z < HOUSE.z + 3 && Math.abs(friend.x - HOUSE.x) < 5.5;
    if (isBehindHouse) { x = (Math.sign(friend.x - HOUSE.x) || 1) * 1.2; z = 0.6; }
    const avoid = clamp((8 - gap) / 5, 0, 1.3);
    x -= (toPlayerX / (gap || 1)) * avoid;
    z -= (toPlayerZ / (gap || 1)) * avoid;
    const length = Math.hypot(x, z) || 1;
    wantedX = (x / length) * friend.speed;
    wantedZ = (z / length) * friend.speed;
    if (doorDistance < 1.3) {
      friend.mode = "inside";
      friend.timer = random(3, 5);
      house.stretchSpeed -= 2.5;
    }
  } else if (isInside) {
    friend.x = ease(friend.x, house.doorX, 12, dt);
    friend.z = ease(friend.z, house.doorZ, 12, dt);
    const isQuiet = Math.hypot(player.x - HOUSE.x, player.z - HOUSE.z) > 13
      && Math.hypot(player.x - friend.homeX, player.z - friend.homeZ) > ALERT_DISTANCE + 3;
    if (!isQuiet) friend.timer = Math.max(friend.timer, random(0.6, 2));
    else if (friend.timer <= 0) {
      friend.mode = "return";
      friend.z = house.doorZ + 1.2;
      friend.vy = 5;
      house.stretchSpeed += 1.5;
    }
  } else if (friend.mode === "return") {
    const homeX = friend.homeX - friend.x;
    const homeZ = friend.homeZ - friend.z;
    const homeDistance = Math.hypot(homeX, homeZ);
    // 걷다가 멈춰 살피기를 반복
    const isPausing = homeDistance > 2 && Math.sin(time * 2.4 + friend.homeX) > 0.75;
    const speed = isPausing ? 0 : clamp(homeDistance * 2, 0.8, friend.walkSpeed);
    // 집 앞에서 출발하므로 먼저 옆으로 비켜난 뒤, 집 뒤쪽을 지나서 원래 자리로 감
    const side = Math.sign(friend.homeX - HOUSE.x) || 1;
    const isClearOfHouse = side * (friend.x - HOUSE.x) > house.halfWidth + 0.9;
    const isBesideHouse = friend.z > HOUSE.z - house.halfDepth - 1;
    let x = homeX / (homeDistance || 1);
    let z = homeZ / (homeDistance || 1);
    if (isBesideHouse) { x = isClearOfHouse ? 0 : side; z = isClearOfHouse ? -1 : 0; }
    wantedX = x * speed;
    wantedZ = z * speed;
    if (homeDistance < 0.25) { friend.mode = "idle"; friend.vy = 4; }
  } else {
    if (friend.fear > 0.4) wantedYaw = Math.atan2(toPlayerX, toPlayerZ);
    friend.nextHop -= dt;
    if (friend.nextHop < 0) { friend.vy = random(3, 5); friend.nextHop = random(2.5, 7); }
  }

  const agility = friend.mode === "flee" ? 8 : 5;
  friend.vx = ease(friend.vx, wantedX, agility, dt);
  friend.vz = ease(friend.vz, wantedZ, agility, dt);
  if (!isInside) {
    friend.x += friend.vx * dt;
    friend.z += friend.vz * dt;
    collideWithWorld(friend, friend.mode === "return" ? 0.5 : friend.radius);
    if (!isOnIsland(friend.x, friend.z, 2)) { friend.x *= 0.985; friend.z *= 0.985; }
  }
  const speed = Math.hypot(friend.vx, friend.vz);
  if (speed > 0.8) wantedYaw = Math.atan2(friend.vx, friend.vz);
  friend.yaw = easeAngle(friend.yaw, wantedYaw, 11, dt);

  friend.vy -= 26 * dt;
  friend.y += friend.vy * dt;
  if (friend.y <= 0) {
    if (friend.vy < -3) friend.stretchSpeed += friend.vy * 0.4;
    friend.y = friend.vy = 0;
  }
  const effort = Math.min(speed / 4, 1);
  friend.stepPhase += (speed / friend.stride) * dt * Math.PI;
  const step = Math.abs(Math.sin(friend.stepPhase));
  updateSpring(friend, 1 + (step - 0.5) * 0.2 * effort - friend.fear * 0.1, dt);
  friend.presence = ease(friend.presence, isInside ? 0 : 1, isInside ? 14 : 8, dt);

  const height = friend.stretch + Math.sin(time * 2.4 + friend.breath) * 0.02;
  const size = Math.max(friend.presence, 0.001);
  const shiver = Math.sin(time * 60) * friend.fear * 0.04;
  friend.object.visible = friend.presence > 0.04;
  friend.object.position.set(friend.x + shiver, friend.y + step * friend.hop * effort, friend.z);
  friend.object.rotation.set(effort * 0.14, friend.yaw, Math.sin(friend.stepPhase) * friend.waddle * effort, "YXZ");
  friend.object.scale.set(size / Math.sqrt(height), size * height, size / Math.sqrt(height));
}

function updateHouse(dt, time) {
  const guests = friends.filter((friend) => friend.mode === "inside");
  const playerDistance = Math.hypot(player.x - HOUSE.x, player.z - HOUSE.z);
  house.fear = ease(house.fear, guests.length && playerDistance < 9 ? 1 : 0, 8, dt);
  updateSpring(house, 1, dt);
  const isCalm = reducedMotion.matches;
  house.group.scale.set(2 - house.stretch, house.stretch, 2 - house.stretch);
  house.group.rotation.z = isCalm ? 0 : Math.sin(time * 52) * house.fear * 0.012;
  for (const friend of friends) {
    const { glass, eyes, x, y } = house.windows[friend.name];
    const isOccupied = friend.mode === "inside" && friend.presence < 0.2;
    glass.material.color.set(isOccupied ? COLORS.yellow : COLORS.paleBlue);
    eyes.visible = isOccupied;
    // 창문 속 눈이 주인공을 따라감
    eyes.position.x = x + clamp((player.x - HOUSE.x) * 0.03, -0.2, 0.2);
    eyes.position.y = y + clamp((HOUSE.z - player.z) * 0.02, -0.16, 0.16);
    eyes.scale.y = (time + x) % 3.3 < 0.13 ? 0.1 : 1;
  }
}

// ───────────── 안내판과 둘러본 곳 ─────────────
const panel = document.querySelector("#panel");
const panelTitle = document.querySelector("#panel-title");
const panelText = document.querySelector("#panel-text");
const panelNote = document.querySelector("#panel-note");
const progress = document.querySelector("#progress");
const visited = new Set();
let currentArea = null;

function fillText(element, text = "") {
  element.textContent = text;
  element.classList.toggle("todo", text.startsWith("["));
}
function updateArea() {
  const area = AREAS.find((candidate) => Math.hypot(player.x - candidate.x, player.z - candidate.z) < candidate.radius) || null;
  if (area === currentArea) return;
  currentArea = area;
  panel.classList.toggle("open", Boolean(area));
  panel.inert = !area;
  panelLink.hidden = !area?.href;
  if (!area) return;
  fillText(panelTitle, area.title);
  fillText(panelText, area.href ? "" : area.text);
  fillText(panelNote, area.note);
  if (area.href) {
    panelLink.href = area.href;
    panelLink.textContent = area.text;
  }
  if (visited.has(area.id)) return;
  visited.add(area.id);
  const isComplete = visited.size === AREAS.length;
  progress.textContent = isComplete ? "섬을 모두 둘러봤어요!" : `둘러본 곳 ${visited.size}/${AREAS.length}`;
  if (isComplete) {
    burst(player.x, 3, player.z, { count: 90, colors: [COLORS.yellow, COLORS.blue, COLORS.clawd, COLORS.softBlue], speed: 7, lift: 13, size: 0.4, duration: 1.8 });
  }
}

// ───────────── 카메라 ─────────────
const cameraFocus = { x: SPAWN.x, z: SPAWN.z - 2, zoom: reducedMotion.matches ? 1 : 2.4 };
function updateCamera(dt) {
  // 화면이 세로로 길수록 멀리서 봐서 글자가 잘리지 않게 함
  const fit = Math.max(1, 1.25 / camera.aspect);
  cameraFocus.x = ease(cameraFocus.x, player.x + player.vx * 0.18, 4.5, dt);
  cameraFocus.z = ease(cameraFocus.z, player.z - 1.5 + player.vz * 0.18, 4.5, dt);
  cameraFocus.zoom = ease(cameraFocus.zoom, 1, 1.7, dt);
  const distance = cameraFocus.zoom * Math.min(fit, 2.1);
  camera.position.set(cameraFocus.x, 19 * distance, cameraFocus.z + 26 * distance);
  camera.lookAt(cameraFocus.x, 0.5, cameraFocus.z);
  scene.fog.near = 45 + 32 * distance;
  scene.fog.far = 110 + 45 * distance;
  sun.target.position.set(cameraFocus.x, 0, cameraFocus.z);
  sun.position.set(cameraFocus.x - 14, 30, cameraFocus.z + 20);
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

function update(dt, time) {
  updatePlayer(dt, time);
  updatePushables(dt);
  for (const friend of friends) updateFriend(friend, dt, time);
  updateHouse(dt, time);
  updateParticles(dt);
  updateArea();
  updateCamera(dt);
  const wave = reducedMotion.matches ? 1 : 1 + Math.sin(time * 1.1) * 0.008;
  foam.scale.set(wave, 1, wave);
}

let previousTime = performance.now();
function animate(now) {
  const dt = clamp((now - previousTime) / 1000, 0, 1 / 30);
  previousTime = now;
  update(dt, now / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
