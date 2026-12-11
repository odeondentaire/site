// Dent 3D flottante de l'accueil : la dent du logo mise en volume (silhouette exacte,
// bords arrondis), aquarelle sur les faces, léger vernis. Elle passe d'un point d'ancrage à l'autre
// ([data-dent-spot]) au fil du défilement, en tournant sur elle-même.
import * as THREE from "./vendor/three.module.min.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

async function loadMesh(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const h = new DataView(buf);
  const n = h.getUint32(4, true), ni = h.getUint32(8, true), scale = h.getFloat32(12, true);
  let o = 16;
  const pos = new Int16Array(buf, o, n * 3); o += n * 6;
  const nrm = new Int8Array(buf, o, n * 3); o += n * 3 + ((n * 9) % 2);
  const uv = new Uint16Array(buf, o, n * 2); o += n * 4;
  const idx = new Uint16Array(buf, o, ni);
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = (pos[i] / 32767) * scale;
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3, true));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export async function mount({ mesh, texture }) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const spots = [...document.querySelectorAll("[data-dent-spot]")];
  if (!spots.length) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.className = "dent-flottante";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(300, 500, 600);
  scene.add(key);

  // Caméra orthographique en pixels : la dent se place directement en coordonnées d'écran
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  camera.position.z = 1000;

  const [geometry, map] = await Promise.all([
    loadMesh(mesh),
    new THREE.TextureLoader().loadAsync(texture),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshPhysicalMaterial({
    map, roughness: 0.4, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.7,
  });
  const tooth = new THREE.Mesh(geometry, material);
  const pivot = new THREE.Group();
  pivot.add(tooth);
  scene.add(pivot);
  document.body.appendChild(canvas);

  let vw = 0, vh = 0, size = 0, marks = [];
  function layout() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    renderer.setSize(vw, vh, false);
    camera.left = 0; camera.right = vw; camera.top = 0; camera.bottom = -vh;
    camera.updateProjectionMatrix();
    size = vw < 1100 ? 80 : 96; // demi-hauteur de la dent, en px (environ 190 px de haut)
    const sy = window.scrollY;
    marks = spots.map((el) => {
      const r = el.getBoundingClientRect();
      const fx = parseFloat(el.dataset.dentX ?? "0.85");
      const x = vw < 700 ? (fx < 0.5 ? 0.14 : 0.86) * vw : fx * vw;
      return { y: r.top + sy + r.height / 2, x, turn: parseFloat(el.dataset.dentTurn ?? "1") };
    });
  }

  const ease = (t) => t * t * (3 - 2 * t);
  let t0 = performance.now(), shown = 0;
  function frame(now) {
    const sy = window.scrollY, mid = sy + vh * 0.45;
    // segment courant entre deux points d'ancrage
    let i = 0;
    while (i < marks.length - 2 && mid > marks[i + 1].y) i++;
    const a = marks[i], b = marks[Math.min(i + 1, marks.length - 1)];
    const t = b === a ? 0 : ease(Math.min(1, Math.max(0, (mid - a.y) / (b.y - a.y))));
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t - sy;
    // balancement de face (le dessin du logo reste visible), une oscillation par segment
    const idle = calm ? 0 : Math.sin((now - t0) * 0.0007) * 0.12;
    const swing = calm ? 0 : Math.sin((i + t) * Math.PI) * 0.95 * (i % 2 ? -1 : 1);
    pivot.position.set(x, -y, 0);
    pivot.scale.setScalar(size / 0.84); // la dent du logo mesure ~1,68 unité de haut
    pivot.rotation.set(0.12 + idle * 0.5, -0.35 + swing + idle, calm ? 0 : -0.06 * swing);
    // n'apparaît qu'une fois chargée, et s'efface en dessous du dernier ancrage
    const past = Math.max(0, (mid - marks[marks.length - 1].y) / vh);
    shown = Math.min(1, shown + 0.06);
    canvas.style.opacity = String(shown * Math.max(0, 1 - past * 2));
    renderer.render(scene, camera);
    if (!calm || shown < 1) requestAnimationFrame(frame);
  }

  layout();
  window.addEventListener("resize", layout);
  new ResizeObserver(layout).observe(document.body);
  if (calm) window.addEventListener("scroll", () => requestAnimationFrame(frame), { passive: true });
  requestAnimationFrame(frame);
}
