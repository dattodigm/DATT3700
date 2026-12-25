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

export type PetalPaint = "blue" | "gold" | "red" | "pink" | "lotus";

const RAMPS: Record<PetalPaint, [number, string][]> = {
  // Stops run from the petal base (0) to the tip (1).
  blue: [[0, "#dfe6f2"], [0.18, "#8fb2e0"], [0.5, "#2458b8"], [1, "#0d2a78"]],
  gold: [[0, "#efe6cf"], [0.2, "#c79a3e"], [0.62, "#96691d"], [1, "#4a250c"]],
  red: [[0, "#f0d9cf"], [0.14, "#d6402a"], [0.6, "#b0141a"], [1, "#4b060d"]],
  pink: [[0, "#ffffff"], [0.55, "#fbeef0"], [0.82, "#eeb1bf"], [1, "#c65a78"]],
  lotus: [[0, "#4a34a8"], [0.2, "#7a68cc"], [0.5, "#cfcbe8"], [0.82, "#e9e7f3"], [1, "#a3a5e6"]],
};

export function petalTexture(paint: PetalPaint, seed = 1): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = rng(seed * 97 + paint.length * 13);
  const grad = g.createLinearGradient(0, H, 0, 0);
  RAMPS[paint].forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  if (paint !== "lotus") {
    // Brushy, uneven paint under resin.
    for (let i = 0; i < 150; i++) {
      const x = r() * W;
      const y = r() * H;
      const dark = paint === "pink" ? "rgba(214,120,140,0.05)" : "rgba(0,0,0,0.07)";
      g.strokeStyle = r() > 0.5 ? "rgba(255,255,255,0.05)" : dark;
      g.lineWidth = 3 + r() * 14;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (W / 2 - x) * 0.25, y + 50, x + (W / 2 - x) * 0.4, y + 70 + r() * 90);
      g.stroke();
    }
  }

  if (paint === "pink") {
    g.lineCap = "round";
    const vein = (x: number, y: number, a: number, len: number, w: number, col: string, depth: number) => {
      const x2 = x + Math.sin(a) * len;
      const y2 = y - Math.cos(a) * len;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * 12, (y + y2) / 2, x2, y2);
      g.stroke();
      if (depth > 0) {
        vein(x2, y2, a + 0.1 + r() * 0.12, len * 0.74, w * 0.72, col, depth - 1);
        const side = r() > 0.5 ? 1 : -1;
        vein(x + (x2 - x) * 0.6, y + (y2 - y) * 0.6, a + side * (0.55 + r() * 0.3), len * 0.62, w * 0.55, col, depth - 1);
        vein(x2, y2, a - side * (0.5 + r() * 0.3), len * 0.5, w * 0.5, col, depth - 2);
      }
    };
    vein(W / 2, H, 0, 125, 9, "#2a41b4", 3);
    for (let i = 0; i < 9; i++) {
      const x = W / 2 + (r() - 0.5) * 150;
      const y = 120 + r() * 300;
      g.strokeStyle = g.fillStyle = "#cf2647";
      g.lineWidth = 4 + r() * 4;
      g.beginPath();
      if (r() > 0.5) {
        g.moveTo(x, y);
        g.lineTo(x + (x - W / 2) * 0.3, y - 26 - r() * 34);
        g.stroke();
      } else {
        g.arc(x, y, 5 + r() * 4, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else if (paint !== "lotus") {
    g.strokeStyle = paint === "red" ? "rgba(255,196,180,0.35)" : "rgba(255,255,255,0.22)";
    g.lineWidth = 3;
    for (const dx of [-26, 0, 24]) {
      g.beginPath();
      g.moveTo(W / 2 + dx * 0.3, H);
      g.quadraticCurveTo(W / 2 + dx * 1.7, H * 0.55, W / 2 + dx, H * 0.16);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Exhibition label, set like the printed cards in the show. */
export function placardTexture(title: string, meta: string, body: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 460;
  const g = c.getContext("2d")!;
  g.fillStyle = "#eceae2";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#15151a";
  const font = "Verdana, 'DejaVu Sans', sans-serif";
  g.font = `bold 24px ${font}`;
  g.fillText("The Garden's Response", 40, 66);
  g.font = `italic bold 48px ${font}`;
  g.fillText(title, 40, 126);
  const wrap = (text: string, y: number, lh: number) => {
    let line = "";
    for (const w of text.split(" ")) {
      if (g.measureText(line + w).width > c.width - 80) {
        g.fillText(line, 40, y);
        y += lh;
        line = "";
      }
      line += w + " ";
    }
    g.fillText(line, 40, y);
    return y + lh;
  };
  g.font = `17px ${font}`;
  const y = wrap(meta, 166, 24);
  g.font = `24px ${font}`;
  wrap(body, y + 24, 35);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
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

/** Curly preserved moss, painted dark to light so clumps have depth. Alpha is the cut-out. */
export function mossTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const r = rng(12);
  g.lineCap = "round";
  const N = 170;
  for (let i = 0; i < N; i++) {
    const q = i / N;
    let a = r() * Math.PI * 2;
    const rad = Math.sqrt(r()) * S * 0.36;
    let x = S / 2 + Math.cos(a) * rad;
    let y = S * 0.56 + Math.sin(a) * rad * 0.82;
    a = r() * Math.PI * 2;
    const turn = (r() > 0.5 ? 1 : -1) * (0.35 + r() * 0.6);
    const l = Math.round(70 + q * 170);
    g.strokeStyle = `rgb(${l},${l},${Math.round(l * 0.82)})`;
    g.lineWidth = 2.6 + r() * 2.6;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      a += turn * (0.5 + r());
      x += Math.cos(a) * 7;
      y += Math.sin(a) * 7;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
