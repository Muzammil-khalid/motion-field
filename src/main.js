import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  NoToneMapping,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Sphere,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';

const PARTICLE_COUNT = 24000;
const FORM_NAMES = ['Sphere', 'Heart', 'Saturn', 'Flower', 'Burst'];
const MODEL_URL = '/models/hand_landmarker.task';
const WASM_URL = '/mediapipe/wasm';
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const canvas = document.querySelector('#particle-canvas');
const welcomePanel = document.querySelector('#welcome-panel');
const welcomeStatus = document.querySelector('#welcome-status');
const startButton = document.querySelector('#start-button');
const exploreButton = document.querySelector('#explore-button');
const cameraButton = document.querySelector('#camera-button');
const pauseButton = document.querySelector('#pause-button');
const fullscreenButton = document.querySelector('#fullscreen-button');
const sessionState = document.querySelector('#session-state');
const cameraPreview = document.querySelector('#camera-preview');
const video = document.querySelector('#camera-video');
const handState = document.querySelector('#hand-state');
const interactionReadout = document.querySelector('#interaction-readout');
const motionState = document.querySelector('#motion-state');
const shapeButtons = [...document.querySelectorAll('[data-shape-index]')];
const tokenNumber = (name, fallback) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const number = Number.parseFloat(value);
  return Number.isFinite(number) ? number : fallback;
};
const particleHueBase = tokenNumber('--particle-hue-base', 0.05);
const particleHueRange = tokenNumber('--particle-hue-range', 0.37);

const renderer = new WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = NoToneMapping;

const scene = new Scene();
const camera = new PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 9.2);

const field = new Group();
field.position.x = 1.45;
scene.add(field);

const hslToShader = `
  vec3 hsvToRgb(vec3 c) {
    vec3 p = abs(fract(c.xxx + vec3(0.0, 0.6666667, 0.3333333)) * 6.0 - 3.0);
    return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
  }
`;

const material = new ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uHue: { value: particleHueBase },
    uPointSize: { value: 3.2 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uMotion: { value: reducedMotionQuery.matches ? 0 : 1 },
  },
  vertexShader: `
    uniform float uTime;
    uniform float uPointSize;
    uniform float uPixelRatio;
    uniform float uMotion;
    attribute float aSeed;
    varying float vSeed;
    varying float vPulse;
    void main() {
      vec3 point = position;
      float pulse = sin(uTime * 0.8 + aSeed * 28.0) * 0.018 * uMotion;
      point += normalize(point + vec3(0.0001)) * pulse;
      vec4 viewPosition = modelViewMatrix * vec4(point, 1.0);
      float depth = max(2.0, -viewPosition.z);
      float breathe = 0.84 + 0.16 * sin(uTime * 0.68 + aSeed * 37.0) * uMotion;
      gl_PointSize = clamp(uPointSize * uPixelRatio * 12.0 / depth * breathe, 1.2, 8.0);
      gl_Position = projectionMatrix * viewPosition;
      vSeed = aSeed;
      vPulse = breathe;
    }
  `,
  fragmentShader: `
    uniform float uHue;
    varying float vSeed;
    varying float vPulse;
    ${hslToShader}
    void main() {
      float radius = length(gl_PointCoord - vec2(0.5)) * 2.0;
      float core = 1.0 - smoothstep(0.14, 0.86, radius);
      float halo = exp(-radius * 4.8) * 0.42;
      float hue = fract(uHue + vSeed * 0.105);
      vec3 color = hsvToRgb(vec3(hue, 0.66, 0.98));
      float alpha = clamp((core * 0.8 + halo) * (0.76 + 0.24 * vPulse), 0.0, 1.0);
      gl_FragColor = vec4(color, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  toneMapped: false,
});

let randomState = 932041;
function random() {
  randomState = (randomState * 1664525 + 1013904223) >>> 0;
  return randomState / 4294967296;
}

function setPoint(array, index, x, y, z) {
  const offset = index * 3;
  array[offset] = x;
  array[offset + 1] = y;
  array[offset + 2] = z;
}

function createSphere() {
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    const y = 1 - ((index + 0.5) / PARTICLE_COUNT) * 2;
    const ringRadius = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = goldenAngle * index;
    const depth = 2.55 * (0.88 + random() * 0.12);
    setPoint(positions, index, Math.cos(angle) * ringRadius * depth, y * depth, Math.sin(angle) * ringRadius * depth);
  }
  return positions;
}

function createHeart() {
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    const angle = random() * Math.PI * 2;
    const fill = Math.sqrt(random());
    const x = 16 * Math.pow(Math.sin(angle), 3) * fill;
    const y = (13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) * fill;
    const z = (random() - 0.5) * 1.22 * Math.sqrt(fill);
    setPoint(positions, index, x * 0.145, y * 0.145, z);
  }
  return positions;
}

function createSaturn() {
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const ringStart = Math.floor(PARTICLE_COUNT * 0.42);
  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    if (index >= ringStart) {
      const angle = random() * Math.PI * 2;
      const ringRadius = 1.45 + random() * 1.02;
      const flatY = (random() - 0.5) * 0.1;
      const flatZ = Math.sin(angle) * ringRadius;
      const tilt = 0.36;
      const y = flatY * Math.cos(tilt) - flatZ * Math.sin(tilt);
      const z = flatY * Math.sin(tilt) + flatZ * Math.cos(tilt);
      setPoint(positions, index, Math.cos(angle) * ringRadius, y, z);
    } else {
      const y = 1 - ((index + 0.5) / ringStart) * 2;
      const radius = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = index * Math.PI * (3 - Math.sqrt(5));
      const depth = 1.18 * (0.92 + random() * 0.08);
      setPoint(positions, index, Math.cos(angle) * radius * depth, y * depth, Math.sin(angle) * radius * depth);
    }
  }
  return positions;
}

function createFlower() {
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    const angle = random() * Math.PI * 2;
    const fill = Math.sqrt(random());
    const petal = 0.63 + 0.37 * Math.cos(angle * 5);
    const radius = fill * (0.58 + petal * 1.58);
    const z = Math.sin(angle * 5) * 0.13 + (random() - 0.5) * 0.28;
    setPoint(positions, index, Math.cos(angle) * radius, Math.sin(angle) * radius, z);
  }
  return positions;
}

function createBurst() {
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const burstCount = 9;
  const raysPerBurst = 36;
  const centers = [];
  const rays = [];
  for (let burst = 0; burst < burstCount; burst += 1) {
    const angle = random() * Math.PI * 2;
    const y = random() * 1.3 - 0.65;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    centers.push([Math.cos(angle) * radius * 0.55, y * 0.55, Math.sin(angle) * radius * 0.55]);
    const burstRays = [];
    for (let ray = 0; ray < raysPerBurst; ray += 1) {
      const rayAngle = random() * Math.PI * 2;
      const rayY = random() * 2 - 1;
      const rayRadius = Math.sqrt(Math.max(0, 1 - rayY * rayY));
      burstRays.push([Math.cos(rayAngle) * rayRadius, rayY, Math.sin(rayAngle) * rayRadius]);
    }
    rays.push(burstRays);
  }

  const particlesPerBurst = PARTICLE_COUNT / burstCount;
  const particlesPerRay = particlesPerBurst / raysPerBurst;
  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    const burst = Math.min(burstCount - 1, Math.floor(index / particlesPerBurst));
    const withinBurst = index - burst * particlesPerBurst;
    const rayIndex = Math.min(raysPerBurst - 1, Math.floor(withinBurst / particlesPerRay));
    const ray = rays[burst][rayIndex];
    const length = 0.16 + Math.pow(random(), 0.72) * 2.1;
    const spread = (random() - 0.5) * 0.12;
    const center = centers[burst];
    setPoint(
      positions,
      index,
      center[0] + ray[0] * length + spread,
      center[1] + ray[1] * length + spread,
      center[2] + ray[2] * length + spread,
    );
  }
  return positions;
}

const shapePositions = [createSphere(), createHeart(), createSaturn(), createFlower(), createBurst()];
let currentPositions = new Float32Array(shapePositions[0]);
const seedAttribute = new Float32Array(PARTICLE_COUNT);
for (let index = 0; index < PARTICLE_COUNT; index += 1) seedAttribute[index] = random();

const geometry = new BufferGeometry();
const positionAttribute = new BufferAttribute(currentPositions, 3);
positionAttribute.setUsage(DynamicDrawUsage);
geometry.setAttribute('position', positionAttribute);
geometry.setAttribute('aSeed', new BufferAttribute(seedAttribute, 1));
geometry.boundingSphere = new Sphere(new Vector3(), 8.5);
const particles = new Points(geometry, material);
field.add(particles);

let activeShape = 0;
let morphFrom = null;
let morphTo = null;
let morphElapsed = 0;
let morphDuration = 850;
let morphing = false;
let elapsed = 0;
let previousFrame = performance.now();
let manualFrozen = false;
let gestureFrozen = false;
let cameraActive = false;
let trackingHand = false;
let pointerActive = false;
let handLandmarker = null;
let cameraStream = null;
let trackingFrame = 0;
let lastVideoTime = -1;
let lastPinchAt = 0;
let pinchHeld = false;
let lastInteractionText = '';
let lastHandStateText = '';
let pointerHue = particleHueBase + 0.12;
let targetHue = pointerHue;
let targetScale = 1;
let currentScale = 1;
let layoutScale = window.innerWidth <= 680 ? 0.76 : 1;
let targetRotationX = 0;
let targetRotationY = 0;
let activeGesture = 'Ready';
let activeHandCenter = { x: 0.5, y: 0.5 };

function isFrozen() {
  return manualFrozen || gestureFrozen;
}

function updateFreezeUI() {
  const frozen = isFrozen();
  pauseButton.setAttribute('aria-pressed', String(manualFrozen));
  pauseButton.querySelector('span').textContent = manualFrozen ? 'Resume motion' : 'Freeze motion';
  motionState.textContent = frozen ? 'Motion is frozen' : 'Motion is flowing';
  material.uniforms.uMotion.value = frozen || reducedMotionQuery.matches ? 0 : 1;
}

function setInteraction(text) {
  if (text !== lastInteractionText) {
    interactionReadout.textContent = text;
    lastInteractionText = text;
  }
}

function setHandState(text) {
  if (text !== lastHandStateText) {
    handState.textContent = text;
    lastHandStateText = text;
  }
}

function updateShapeSelection(index) {
  activeShape = index;
  shapeButtons.forEach((button, buttonIndex) => {
    const selected = buttonIndex === index;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function selectShape(index, fromGesture = false) {
  if (!Number.isInteger(index) || index < 0 || index >= shapePositions.length) return;
  if (index === activeShape) return;
  updateShapeSelection(index);
  if (isFrozen() || reducedMotionQuery.matches) {
    positionAttribute.array.set(shapePositions[index]);
    positionAttribute.needsUpdate = true;
    morphing = false;
    return;
  }
  morphFrom = new Float32Array(positionAttribute.array);
  morphTo = shapePositions[index];
  morphElapsed = 0;
  morphDuration = fromGesture ? 920 : 760;
  morphing = true;
}

function distanceBetween(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function detectGesture(landmarks) {
  const fingerPairs = [[8, 6], [12, 10], [16, 14], [20, 18]];
  const extended = fingerPairs.map(([tip, joint]) => (
    distanceBetween(landmarks[tip], landmarks[0]) > distanceBetween(landmarks[joint], landmarks[0]) * 1.12
  ));
  const pinchDistance = distanceBetween(landmarks[4], landmarks[8]);
  const isPinching = pinchDistance < 0.065;
  const isPointing = extended[0] && !extended[1] && !extended[2] && !extended[3] && !isPinching;
  const isFist = !extended.some(Boolean) && pinchDistance > 0.075;
  const palm = landmarks[9];

  activeHandCenter = { x: 1 - palm.x, y: palm.y };
  targetRotationY = (activeHandCenter.x - 0.5) * 1.3;
  targetRotationX = (activeHandCenter.y - 0.5) * 0.64;
  targetHue = particleHueBase + activeHandCenter.x * particleHueRange;
  targetScale = isFist ? 1.58 : 1;

  if (isPinching) {
    if (!pinchHeld && performance.now() - lastPinchAt > 720) {
      selectShape((activeShape + 1) % FORM_NAMES.length, true);
      lastPinchAt = performance.now();
    }
    pinchHeld = true;
    activeGesture = 'Pinch';
    gestureFrozen = false;
  } else if (isFist) {
    pinchHeld = false;
    activeGesture = 'Fist';
    gestureFrozen = false;
  } else if (isPointing) {
    pinchHeld = false;
    activeGesture = 'One finger';
    gestureFrozen = true;
  } else {
    pinchHeld = false;
    activeGesture = 'Hand detected';
    gestureFrozen = false;
  }

  trackingHand = true;
  setHandState(activeGesture);
  const gestureCopy = {
    Pinch: `Pinch: ${FORM_NAMES[activeShape]}`,
    Fist: 'Fist: cloud expanded',
    'One finger': 'One finger: motion frozen',
    'Hand detected': 'Move hand to rotate and shift color',
  };
  setInteraction(gestureCopy[activeGesture]);
  updateFreezeUI();
}

function releaseHand() {
  trackingHand = false;
  gestureFrozen = false;
  targetScale = 1;
  targetRotationX = 0;
  targetRotationY = 0;
  targetHue = pointerHue;
  activeGesture = 'Ready';
  setHandState('Looking for a hand');
  setInteraction(cameraActive ? 'Hold one hand in view' : 'Mouse control is ready');
  updateFreezeUI();
}

function processVideoFrame() {
  if (!cameraActive || !handLandmarker || video.readyState < 2) {
    trackingFrame = requestAnimationFrame(processVideoFrame);
    return;
  }
  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try {
      const result = handLandmarker.detectForVideo(video, performance.now());
      if (result.landmarks?.length) detectGesture(result.landmarks[0]);
      else if (trackingHand) releaseHand();
    } catch (error) {
      console.error('Hand tracking frame failed.', error);
      setInteraction('Tracking paused. Try restarting the camera.');
    }
  }
  trackingFrame = requestAnimationFrame(processVideoFrame);
}

async function loadLandmarker() {
  if (handLandmarker) return handLandmarker;
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  const options = {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.52,
  };
  try {
    handLandmarker = await HandLandmarker.createFromOptions(vision, options);
  } catch (gpuError) {
    console.info('GPU hand tracking unavailable; using the CPU delegate.', gpuError);
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
    });
  }
  return handLandmarker;
}

function setCameraUI(active) {
  cameraActive = active;
  cameraPreview.hidden = !active;
  sessionState.textContent = active ? 'Camera on' : 'Camera off';
  cameraButton.querySelector('span').textContent = active ? 'Stop camera' : 'Start camera';
  if (!active) releaseHand();
}

async function enableCamera() {
  if (cameraActive) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    welcomeStatus.textContent = 'Camera access needs a secure page. Open this app at localhost or HTTPS.';
    sessionState.textContent = 'Camera unavailable';
    return;
  }

  startButton.disabled = true;
  cameraButton.disabled = true;
  startButton.querySelector('span').textContent = 'Starting hand tracking…';
  welcomeStatus.textContent = 'Opening the camera and loading the local hand model…';
  sessionState.textContent = 'Preparing camera';

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30, max: 30 },
      },
    });
    video.srcObject = cameraStream;
    await video.play();
    welcomeStatus.textContent = 'Camera is ready. Loading the hand model…';
    await loadLandmarker();
    welcomePanel.hidden = true;
    field.position.x = 0.4;
    welcomeStatus.textContent = '';
    setCameraUI(true);
    setInteraction('Hold one hand in view');
    lastVideoTime = -1;
    trackingFrame = requestAnimationFrame(processVideoFrame);
  } catch (error) {
    console.error('Could not start hand tracking.', error);
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
      video.srcObject = null;
    }
    const message = error?.name === 'NotAllowedError'
      ? 'Camera access was blocked. Allow it in your browser settings, then try again.'
      : error?.name === 'NotFoundError'
        ? 'No camera was found. You can still explore with pointer controls.'
        : 'Hand tracking could not start. Try again or continue with pointer controls.';
    welcomeStatus.textContent = message;
    sessionState.textContent = 'Camera needs attention';
    setInteraction('Pointer control is ready');
  } finally {
    startButton.disabled = false;
    cameraButton.disabled = false;
    startButton.querySelector('span').textContent = 'Start hand tracking';
  }
}

function stopCamera() {
  if (trackingFrame) cancelAnimationFrame(trackingFrame);
  trackingFrame = 0;
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  video.srcObject = null;
  setCameraUI(false);
  field.position.x = welcomePanel.hidden ? 0.4 : 1.45;
  setInteraction('Mouse control is ready');
}

function activatePointerMode() {
  welcomePanel.hidden = true;
  field.position.x = 0.4;
  pointerActive = true;
  sessionState.textContent = 'Pointer mode';
  setInteraction('Move pointer to rotate and shift color');
}

function onPointerMove(event) {
  if (cameraActive) return;
  const x = event.clientX / Math.max(1, window.innerWidth);
  const y = event.clientY / Math.max(1, window.innerHeight);
  pointerHue = particleHueBase + x * particleHueRange;
  targetHue = pointerHue;
  targetRotationY = (x - 0.5) * 1.1;
  targetRotationX = (y - 0.5) * 0.5;
  if (pointerActive) setInteraction('Pointer is shaping the field');
}

function animate(now) {
  const delta = Math.min((now - previousFrame) / 1000, 0.045);
  previousFrame = now;
  const frozen = isFrozen();
  if (!frozen && !reducedMotionQuery.matches) elapsed += delta;
  material.uniforms.uTime.value = elapsed;

  if (morphing && !frozen) {
    morphElapsed += delta * 1000;
    const progress = Math.min(1, morphElapsed / morphDuration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const target = positionAttribute.array;
    for (let index = 0; index < target.length; index += 1) {
      target[index] = morphFrom[index] + (morphTo[index] - morphFrom[index]) * eased;
    }
    positionAttribute.needsUpdate = true;
    if (progress >= 1) {
      morphing = false;
      morphFrom = null;
      morphTo = null;
    }
  }

  if (!frozen) currentScale += (targetScale - currentScale) * Math.min(1, delta * 5.2);
  field.scale.setScalar(currentScale * layoutScale);
  if (!frozen) {
    const rotateEase = 1 - Math.exp(-delta * 4.8);
    if (!trackingHand && !pointerActive && !reducedMotionQuery.matches) targetRotationY += delta * 0.045;
    field.rotation.x += (targetRotationX - field.rotation.x) * rotateEase;
    field.rotation.y += (targetRotationY - field.rotation.y) * rotateEase;
  }
  if (!frozen) {
    const hueEase = 1 - Math.exp(-delta * 3.2);
    material.uniforms.uHue.value += (targetHue - material.uniforms.uHue.value) * hueEase;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

shapeButtons.forEach((button) => {
  button.addEventListener('click', () => selectShape(Number(button.dataset.shapeIndex)));
});

startButton.addEventListener('click', enableCamera);
cameraButton.addEventListener('click', () => (cameraActive ? stopCamera() : enableCamera()));
exploreButton.addEventListener('click', activatePointerMode);
pauseButton.addEventListener('click', () => {
  manualFrozen = !manualFrozen;
  updateFreezeUI();
  setInteraction(manualFrozen ? 'Motion is frozen' : 'Motion is flowing');
});

fullscreenButton.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (error) {
    console.info('Full screen is unavailable in this browser.', error);
  }
});

window.addEventListener('pointermove', onPointerMove, { passive: true });
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  layoutScale = window.innerWidth <= 680 ? 0.76 : 1;
  field.position.x = welcomePanel.hidden ? 0.4 : 1.45;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
});

window.addEventListener('pagehide', () => {
  cameraStream?.getTracks().forEach((track) => track.stop());
  handLandmarker?.close();
});

reducedMotionQuery.addEventListener('change', () => {
  material.uniforms.uMotion.value = reducedMotionQuery.matches || isFrozen() ? 0 : 1;
  if (reducedMotionQuery.matches) {
    targetRotationX = field.rotation.x;
    targetRotationY = field.rotation.y;
  }
});

document.querySelector('#particle-count').textContent = `${PARTICLE_COUNT.toLocaleString()} particles`;
setInteraction('Mouse control is ready');
updateFreezeUI();
requestAnimationFrame(animate);
