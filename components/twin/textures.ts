import * as THREE from "three";

/** Deterministic noise so the garden looks the same on every visit. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let petalBumpCache: THREE.CanvasTexture | null = null;
/** Height map with a midrib and fine fibres, shared by every petal. */
export function petalBump(): THREE.CanvasTexture {
  if (petalBumpCache) return petalBumpCache;
  const W = 256;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = rng(44);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 150; i++) {
    const s = (r() - 0.5) * 2;
    g.strokeStyle = r() > 0.5 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.18)";
    g.lineWidth = 1 + r() * 3;
    g.beginPath();
    g.moveTo(W / 2 + s * 20, H);
    g.quadraticCurveTo(W / 2 + s * W * 0.62, H * (0.4 + r() * 0.2), W / 2 + s * W * 0.42, r() * H * 0.5);
    g.stroke();
  }
  return (petalBumpCache = canvasTexture(c, false));
}

/** Draws what the round GC9D01 display shows. */
export function drawEye(
  g: CanvasRenderingContext2D,
  size: number,
  eye: { mode: number; x: number; y: number; lid: number; atlasIndex: number },
  atlas: HTMLImageElement | null,
) {
  g.fillStyle = "#04040a";
  g.fillRect(0, 0, size, size);
  if (eye.mode === 2 && atlas?.complete && atlas.naturalWidth) {
    const i = eye.atlasIndex;
    g.drawImage(atlas, (i % 5) * 160, Math.floor(i / 5) * 160, 160, 160, 0, 0, size, size);
    return;
  }
  const s = size / 2;
  g.save();
  g.translate(s, s);
  const halo = g.createRadialGradient(0, 0, s * 0.5, 0, 0, s);
  halo.addColorStop(0, "#0a0a1c");
  halo.addColorStop(0.8, "#1d1550");
  halo.addColorStop(1, "#4b34b8");
  g.fillStyle = halo;
  g.fillRect(-s, -s, size, size);

  const open = Math.max(0.02, eye.lid);
  g.beginPath();
  g.moveTo(-s * 0.86, s * 0.08);
  g.quadraticCurveTo(-s * 0.1, -s * 1.02 * open, s * 0.86, -s * 0.06);
  g.quadraticCurveTo(s * 0.1, s * 1.0 * open, -s * 0.86, s * 0.08);
  g.closePath();
  g.save();
  g.clip();
  const white = g.createRadialGradient(0, 0, s * 0.1, 0, 0, s);
  white.addColorStop(0, "#ffffff");
  white.addColorStop(0.7, "#cfeefa");
  white.addColorStop(1, "#5aa6d8");
  g.fillStyle = white;
  g.fillRect(-s, -s, size, size);

  const ix = eye.x * s * 0.36;
  const iy = eye.y * s * 0.24;
  const R = s * 0.4;
  const iris = g.createRadialGradient(ix, iy, R * 0.2, ix, iy, R);
  iris.addColorStop(0, "#a7ecff");
  iris.addColorStop(0.55, "#3c8fe0");
  iris.addColorStop(0.92, "#152a78");
  iris.addColorStop(1, "#070b26");
  g.fillStyle = iris;
  g.beginPath();
  g.arc(ix, iy, R, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(210,245,255,0.35)";
  g.lineWidth = size * 0.007;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    g.beginPath();
    g.moveTo(ix + Math.cos(a) * R * 0.4, iy + Math.sin(a) * R * 0.4);
    g.lineTo(ix + Math.cos(a + 0.06) * R * 0.85, iy + Math.sin(a + 0.06) * R * 0.85);
    g.stroke();
  }
  g.fillStyle = "#020208";
  g.beginPath();
  g.ellipse(ix, iy, R * 0.3, R * 0.52, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.beginPath();
  g.arc(ix - R * 0.52, iy - R * 0.5, R * 0.13, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.strokeStyle = "#02020a";
  g.lineWidth = size * 0.045;
  g.stroke();
  g.restore();
}

