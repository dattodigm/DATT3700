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


/** White-painted boards, as on the plinths in the show. */
export function boardTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const r = rng(61);
  g.fillStyle = "#f3f3ef";
  g.fillRect(0, 0, S, S);
  for (let b = 0; b < 4; b++) {
    const y = b * 128;
    g.fillStyle = `rgba(120,124,116,${0.015 + r() * 0.03})`;
    g.fillRect(0, y, S, 128);
    for (let i = 0; i < 22; i++) {
      const yy = y + r() * 128;
      g.strokeStyle = `rgba(96,100,92,${0.02 + r() * 0.05})`;
      g.lineWidth = 0.8 + r() * 2;
      g.beginPath();
      g.moveTo(r() * S * 0.4, yy);
      g.bezierCurveTo(S * 0.4, yy + (r() - 0.5) * 12, S * 0.7, yy + (r() - 0.5) * 12, S * (0.6 + r() * 0.4), yy);
      g.stroke();
    }
    g.fillStyle = "rgba(40,44,40,0.22)";
    g.fillRect(0, y, S, 2);
    g.fillStyle = "rgba(255,255,255,0.7)";
    g.fillRect(0, y + 2, S, 2);
  }
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Exhibition label, set like the printed cards in the show. */
export function placardTexture(title: string, meta: string, body: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 460;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fdfdfb";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "#14171433";
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, c.width - 3, c.height - 3);
  g.fillStyle = "#141714";
  const font = "Verdana, 'DejaVu Sans', sans-serif";
  g.font = `bold 22px ${font}`;
  g.fillText("The Garden's Response \u00a9 2026", 40, 62);
  g.font = `italic bold 46px ${font}`;
  g.fillText(title, 40, 122);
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
  const y = meta ? wrap(meta, 162, 24) : 150;
  g.font = `23px ${font}`;
  if (body) wrap(body, y + 22, 34);
  return canvasTexture(c);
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
