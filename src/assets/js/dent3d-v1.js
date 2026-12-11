// Dent 3D de l'accueil : la silhouette du logo extrudée, l'aquarelle sur les deux faces,
// une tranche ivoire. Elle tourne avec le défilement de la section « Notre approche ».
import * as THREE from "./vendor/three.module.min.js";

// Contour de la molaire, en pixels du logo d'origine (2000 × 1930), courbes de Bézier cubiques
const OUTLINE = [[960, 250],
  [[850, 255], [720, 210], [620, 215]], [[430, 225], [305, 330], [305, 560]],
  [[305, 800], [360, 1000], [400, 1150]], [[450, 1400], [560, 1780], [650, 1830]],
  [[700, 1855], [735, 1820], [745, 1780]], [[790, 1500], [850, 1250], [990, 1240]],
  [[1130, 1250], [1180, 1500], [1225, 1780]], [[1240, 1830], [1290, 1850], [1320, 1820]],
  [[1420, 1700], [1530, 1350], [1570, 1150]], [[1620, 950], [1680, 700], [1660, 480]],
  [[1640, 300], [1500, 215], [1330, 215]], [[1200, 215], [1060, 255], [960, 250]]];
const W = 2000, H = 1930, S = 1 / 1000;

export function mount(host) {
  const section = host.closest("[data-dent-section]") || host;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) {
    return; // pas de WebGL : le logo à plat reste affiché
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 6.2);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x1b2a44, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd2b784, 1.4);
  rim.position.set(-3, -1, -3);
  scene.add(rim);

  // Forme : coordonnées du logo, y vers le haut
  const shape = new THREE.Shape();
  const p = (x, y) => [x * S, -y * S];
  shape.moveTo(...p(...OUTLINE[0]));
  for (const [c1, c2, e] of OUTLINE.slice(1)) shape.bezierCurveTo(...p(...c1), ...p(...c2), ...p(...e));

  // Les faces avant et arrière reçoivent l'aquarelle à l'endroit exact du logo
  const uvGen = {
    generateTopUV(geometry, v, a, b, c) {
      return [a, b, c].map((i) => new THREE.Vector2(v[i * 3] / S / W, 1 + v[i * 3 + 1] / S / H));
    },
    generateSideWallUV(geometry, v, a, b, c, d) {
      return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)];
    },
  };
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.07, bevelSegments: 10,
    curveSegments: 28, UVGenerator: uvGen,
  });
  geometry.center();

  const texture = new THREE.TextureLoader().load(host.dataset.texture, () => render());
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const faces = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.38, metalness: 0.02 });
  const edge = new THREE.MeshStandardMaterial({ color: 0xf3eee4, roughness: 0.5, metalness: 0 });
  const tooth = new THREE.Mesh(geometry, [faces, edge]);
  const pivot = new THREE.Group();
  pivot.add(tooth);
  pivot.scale.setScalar(1.5);
  scene.add(pivot);

  host.appendChild(renderer.domElement);
  host.classList.add("is-3d");

  let progress = 0, visible = true, queued = false;
  const steps = section.querySelectorAll("[data-dent-step]");

  function measure() {
    const r = section.getBoundingClientRect(), vh = window.innerHeight;
    const sticky = getComputedStyle(host.closest(".dent-sticky") || host).position === "sticky";
    progress = sticky
      ? Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)))
      : Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
    const active = Math.min(steps.length - 1, Math.floor(progress * steps.length));
    steps.forEach((s, i) => s.classList.toggle("is-active", i === active));
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function render() {
    queued = false;
    const turn = calm ? 0 : progress * Math.PI * 2;
    pivot.rotation.y = -0.45 + turn;
    pivot.rotation.x = calm ? 0.08 : 0.1 * Math.sin(progress * Math.PI * 2);
    pivot.position.y = calm ? 0 : 0.06 * Math.sin(progress * Math.PI * 4);
    renderer.render(scene, camera);
  }
  function request() {
    if (queued || !visible) return;
    queued = true;
    requestAnimationFrame(() => { measure(); render(); });
  }

  new ResizeObserver(() => { resize(); request(); }).observe(host);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; request(); }).observe(section);
  window.addEventListener("scroll", request, { passive: true });
  resize();
  measure();
  render();
}
