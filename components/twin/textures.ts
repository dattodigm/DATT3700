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
  blue: [[0, "#e9eff6"], [0.13, "#a9c8ea"], [0.42, "#3f7fd0"], [0.75, "#1c4fae"], [1, "#12317f"]],
  gold: [[0, "#f6ecd2"], [0.16, "#dcb55a"], [0.55, "#b47a22"], [0.85, "#7d4a16"], [1, "#4f2a10"]],
  red: [[0, "#f3ddd2"], [0.1, "#dd6a50"], [0.45, "#bb2024"], [0.8, "#8a1019"], [1, "#4b0a10"]],
  pink: [[0, "#ffffff"], [0.5, "#fdf3f1"], [0.78, "#f3c3cb"], [1, "#cc5f7c"]],
  lotus: [[0, "#4b3bb0"], [0.14, "#6d60cc"], [0.36, "#b9b2e6"], [0.6, "#f1eef8"], [0.86, "#f4f2fa"], [1, "#9aa6ea"]],
};

function canvasTexture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function petalTexture(paint: PetalPaint, seed = 1): THREE.CanvasTexture {
  const W = 384;
  const H = 768;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = rng(seed * 97 + paint.length * 13);
  const grad = g.createLinearGradient(0, H, 0, 0);
  RAMPS[paint].forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.lineCap = "round";

  // Pigment settles unevenly under the resin: soft blots first, then fibres fanning out from the claw.
  const blot = paint === "pink" || paint === "lotus" ? ["255,255,255", "196,150,205"] : ["255,214,190", "10,0,14"];
  for (let i = 0; i < 46; i++) {
    const x = r() * W;
    const y = r() * H;
    const R = 24 + r() * 90;
    const b = g.createRadialGradient(x, y, 0, x, y, R);
    const col = blot[r() > 0.5 ? 0 : 1];
    b.addColorStop(0, `rgba(${col},${paint === "lotus" ? 0.09 : 0.15})`);
    b.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = b;
    g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  for (let i = 0; i < 210; i++) {
    const s = (r() - 0.5) * 2;
    const from = r() * 0.5;
    const to = from + 0.2 + r() * 0.45;
    const light = r() > 0.5;
    g.strokeStyle = light ? "rgba(255,255,255,0.07)" : paint === "pink" ? "rgba(205,96,124,0.07)" : paint === "lotus" ? "rgba(92,78,190,0.08)" : "rgba(20,0,10,0.1)";
    g.lineWidth = 0.8 + r() * 2.6;
    g.beginPath();
    const X = (k: number) => W / 2 + s * W * 0.5 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5);
    g.moveTo(X(from), H * (1 - from));
    g.quadraticCurveTo(X((from + to) / 2) + (r() - 0.5) * 12, H * (1 - (from + to) / 2), X(to), H * (1 - to));
    g.stroke();
  }

  if (paint === "pink") {
    const vein = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      const x2 = x + Math.sin(a) * len;
      const y2 = y - Math.cos(a) * len;
      g.strokeStyle = depth > 1 ? "#2b43b8" : "#4a5cc8";
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * 16, (y + y2) / 2, x2, y2);
      g.stroke();
      if (depth > 0) {
        vein(x2, y2, a + 0.1 + r() * 0.12, len * 0.74, w * 0.72, depth - 1);
        const side = r() > 0.5 ? 1 : -1;
        vein(x + (x2 - x) * 0.6, y + (y2 - y) * 0.6, a + side * (0.55 + r() * 0.3), len * 0.62, w * 0.55, depth - 1);
        vein(x2, y2, a - side * (0.5 + r() * 0.3), len * 0.5, w * 0.5, depth - 2);
      }
    };
    vein(W / 2, H, 0, 185, 11, 3);
    for (let i = 0; i < 9; i++) {
      const x = W / 2 + (r() - 0.5) * 220;
      const y = 170 + r() * 440;
      g.strokeStyle = g.fillStyle = "rgba(207,38,71,0.86)";
      g.lineWidth = 5 + r() * 5;
      g.beginPath();
      if (r() > 0.5) {
        g.moveTo(x, y);
        g.lineTo(x + (x - W / 2) * 0.3, y - 36 - r() * 50);
        g.stroke();
      } else {
        g.arc(x, y, 6 + r() * 5, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else if (paint !== "lotus") {
    g.strokeStyle = paint === "red" ? "rgba(255,206,190,0.5)" : "rgba(255,248,226,0.3)";
    for (const dx of [-0.34, -0.14, 0, 0.14, 0.34]) {
      g.lineWidth = dx === 0 ? 5 : 2.4;
      g.beginPath();
      g.moveTo(W / 2 + dx * 30, H);
      g.quadraticCurveTo(W / 2 + dx * W * 1.1, H * 0.5, W / 2 + dx * W * 0.62, H * 0.14);
      g.stroke();
    }
  }

  // Brush water pushes pigment to the rim.
  const rim = g.createLinearGradient(0, 0, W, 0);
  const rimCol = paint === "pink" ? "214,96,128" : paint === "lotus" ? "104,96,206" : "18,0,8";
  const strength = paint === "lotus" ? 0.28 : 0.34;
  rim.addColorStop(0, `rgba(${rimCol},${strength})`);
  rim.addColorStop(0.09, `rgba(${rimCol},0)`);
  rim.addColorStop(0.91, `rgba(${rimCol},0)`);
  rim.addColorStop(1, `rgba(${rimCol},${strength})`);
  g.fillStyle = rim;
  g.fillRect(0, 0, W, H);
  return canvasTexture(c);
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

/** Leaf: midrib, paired side veins, darker rim. Greyscale-green so instances can tint it. */
export function leafTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, H, 0, 0);
  grad.addColorStop(0, "#c9d79a");
  grad.addColorStop(0.35, "#b2c58a");
  grad.addColorStop(1, "#dfe6b4");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.lineCap = "round";
  for (let i = 0; i < 11; i++)
    for (const s of [-1, 1]) {
      const y = H * (0.95 - i * 0.083);
      g.fillStyle = "rgba(38,66,20,0.1)";
      g.beginPath();
      g.moveTo(W / 2, y);
      g.quadraticCurveTo(W / 2 + s * W * 0.3, y - 30, W / 2 + s * W * 0.5, y - 78);
      g.lineTo(W / 2 + s * W * 0.5, y - 58);
      g.quadraticCurveTo(W / 2 + s * W * 0.3, y - 8, W / 2, y + 12);
      g.fill();
      g.strokeStyle = "rgba(250,252,214,0.22)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(W / 2, y);
      g.quadraticCurveTo(W / 2 + s * W * 0.3, y - 30, W / 2 + s * W * 0.5, y - 78);
      g.stroke();
    }
  g.strokeStyle = "rgba(248,250,206,0.75)";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(W / 2, H);
  g.lineTo(W / 2, 14);
  g.stroke();
  return canvasTexture(c);
}

/** Encaustic floor tile: a rayed sun with leaf corners. Four tiles meet to complete it. */
export function tileTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#b9875a";
  g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * Math.PI * 2);
    g.fillStyle = i % 2 ? "#d9a869" : "#8c6a48";
    g.beginPath();
    g.moveTo(0, -88);
    g.quadraticCurveTo(22, -130, 0, -186 + (i % 2) * 22);
    g.quadraticCurveTo(-22, -130, 0, -88);
    g.fill();
    g.restore();
  }
  g.fillStyle = "#d9a869";
  g.beginPath();
  g.arc(0, 0, 62, 0, 7);
  g.fill();
  g.fillStyle = "#b9875a";
  g.beginPath();
  g.arc(0, 0, 44, 0, 7);
  g.fill();
  g.strokeStyle = "#a26f47";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 208, 0, 7);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i * Math.PI) / 2);
    g.translate(-S / 2, -S / 2);
    g.fillStyle = "#7d6a4c";
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(104, 8, 118, 118);
    g.quadraticCurveTo(8, 104, 0, 0);
    g.fill();
    g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.strokeStyle = "rgba(62,38,18,0.55)";
  g.lineWidth = 6;
  g.strokeRect(0, 0, S, S);
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Limewashed boards, as on the painted crates. */
export function boardTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const r = rng(61);
  g.fillStyle = "#e6dcc6";
  g.fillRect(0, 0, S, S);
  for (let b = 0; b < 4; b++) {
    const y = b * 128;
    g.fillStyle = `rgba(150,116,70,${0.03 + r() * 0.07})`;
    g.fillRect(0, y, S, 128);
    for (let i = 0; i < 26; i++) {
      const yy = y + r() * 128;
      g.strokeStyle = `rgba(122,92,54,${0.04 + r() * 0.09})`;
      g.lineWidth = 0.8 + r() * 2;
      g.beginPath();
      g.moveTo(r() * S * 0.4, yy);
      g.bezierCurveTo(S * 0.4, yy + (r() - 0.5) * 12, S * 0.7, yy + (r() - 0.5) * 12, S * (0.6 + r() * 0.4), yy);
      g.stroke();
    }
    g.fillStyle = "rgba(70,48,24,0.4)";
    g.fillRect(0, y, S, 3);
    g.fillStyle = "rgba(255,255,255,0.65)";
    g.fillRect(0, y + 3, S, 3);
  }
  return canvasTexture(c);
}

/** The view through the glass: hazy terraces, planted towers and hills in late light. */
export function vistaTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = rng(303);
  const sky = g.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, "#7fbcc4");
  sky.addColorStop(0.45, "#b9dcd2");
  sky.addColorStop(0.8, "#ffe0a0");
  sky.addColorStop(1, "#ffc877");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const sx = W * 0.66;
  const sy = H * 0.5;
  const sun = g.createRadialGradient(sx, sy, 20, sx, sy, 560);
  sun.addColorStop(0, "rgba(255,252,232,1)");
  sun.addColorStop(0.1, "rgba(255,243,196,0.95)");
  sun.addColorStop(0.35, "rgba(255,226,150,0.45)");
  sun.addColorStop(1, "rgba(255,220,150,0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, W, H);
  // Clouds: long flat strokes.
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = H * (0.06 + r() * 0.36);
    const w = 120 + r() * 340;
    const cl = g.createRadialGradient(0, 0, 0, 0, 0, w);
    cl.addColorStop(0, "rgba(255,252,240,0.42)");
    cl.addColorStop(1, "rgba(255,252,240,0)");
    g.save();
    g.translate(x, y);
    g.scale(1, 0.1);
    g.fillStyle = cl;
    g.fillRect(-w, -w, w * 2, w * 2);
    g.restore();
  }
  const hills = (base: number, amp: number, col: string, f: number) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * f + base)) - amp * 0.4 * Math.sin(x * f * 2.7));
    g.lineTo(W, H);
    g.fill();
  };
  hills(H * 0.71, 56, "#cfd2a4", 0.0031);
  // Terraced towers with rounded crowns, planted balconies and photovoltaic faces.
  const tower = (x: number, w: number, h: number, base: number, tone: number) => {
    const top = base - h;
    const wall = ["#e6cd9c", "#c9b27d", "#c9d3b2"][tone];
    const green = ["#a8ab6c", "#7c9750", "#7da35f"][tone];
    const glass = ["#9fbdb4", "#5f929c", "#6f9fac"][tone];
    g.fillStyle = wall;
    g.beginPath();
    g.moveTo(x, base);
    g.lineTo(x, top + w * 0.6);
    g.quadraticCurveTo(x, top, x + w / 2, top - w * 0.12);
    g.quadraticCurveTo(x + w, top, x + w, top + w * 0.6);
    g.lineTo(x + w, base);
    g.fill();
    g.fillStyle = glass;
    g.beginPath();
    g.moveTo(x + w * 0.3, base);
    g.lineTo(x + w * 0.3, top + w * 0.6);
    g.quadraticCurveTo(x + w * 0.5, top + w * 0.1, x + w * 0.7, top + w * 0.6);
    g.lineTo(x + w * 0.7, base);
    g.fill();
    // Shaded side, then hanging planting on every few floors.
    g.fillStyle = "rgba(96,84,60,0.2)";
    g.fillRect(x, top + w * 0.6, w * 0.26, base - top - w * 0.6);
    for (let y = top + w * 0.7; y < base; y += 34) {
      g.fillStyle = green;
      for (let k = 0; k < 7; k++) {
        g.beginPath();
        g.ellipse(x + w * r(), y + r() * 9, 5 + r() * 5, 4 + r() * 8, 0, 0, 7);
        g.fill();
      }
      g.fillStyle = "rgba(120,92,50,0.25)";
      g.fillRect(x, y + 12, w, 2);
    }
  };
  for (let i = 0; i < 12; i++) tower(60 + i * 168 + r() * 60, 34 + r() * 26, 150 + r() * 220, H * 0.71, 0);
  hills(H * 0.735, 34, "#a9bd80", 0.0052);
  for (const [x, w, h] of [[120, 92, 330], [250, 70, 220], [700, 78, 250], [1040, 88, 290], [1150, 60, 190], [1700, 98, 350], [1830, 70, 240]]) tower(x, w, h, H * 0.755, 1);
  hills(H * 0.77, 24, "#7d9e58", 0.0083);
  for (let i = 0; i < 260; i++) {
    const x = r() * W;
    const y = H * (0.75 + r() * 0.25);
    const R = 14 + (y / H) * 40 * r();
    g.fillStyle = `hsl(${84 + r() * 24},${32 + r() * 16}%,${26 + r() * 20}%)`;
    g.beginPath();
    g.ellipse(x, y, R, R * 0.72, 0, 0, 7);
    g.fill();
  }
  const haze = g.createLinearGradient(0, H * 0.4, 0, H);
  haze.addColorStop(0, "rgba(255,240,205,0)");
  haze.addColorStop(0.42, "rgba(255,241,208,0.16)");
  haze.addColorStop(1, "rgba(246,238,205,0.05)");
  g.fillStyle = haze;
  g.fillRect(0, 0, W, H);
  // Out of focus, so the eye stays on the flowers.
  const soft = document.createElement("canvas");
  soft.width = W;
  soft.height = H;
  const f = soft.getContext("2d")!;
  f.filter = "blur(3px)";
  f.drawImage(c, -8, -8, W + 16, H + 16);
  return canvasTexture(soft);
}

/** Exhibition label, set like the printed cards in the show. */
export function placardTexture(title: string, meta: string, body: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 460;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fbf5e6";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "#a9792b";
  g.lineWidth = 4;
  g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.fillStyle = "#17352b";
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
