/**
 * What the lotus shows on its round GC9A01, after drawEyeFrame() in sue_main.ino:
 * flat discs in the sketch's colours, on a 240 px screen of which only the 136 x 144
 * patch around the eye is ever redrawn. Kept free of three.js so the page can draw
 * the same eye without loading the scene.
 */
export const LOTUS_PATCH = { x: 52, y: 48, w: 136, h: 144 };
export function drawLotusEye(g: CanvasRenderingContext2D, eye: { x: number; y: number; lid: number; spin: number }, t: number) {
  const P = LOTUS_PATCH;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 240, 240);
  g.save();
  g.beginPath();
  g.rect(P.x, P.y, P.w, P.h);
  g.clip();
  const cx = 120;
  const cy = 120;
  const breathe = 1 + 0.04 * Math.sin((t / 2.4) * Math.PI * 2);
  const ix = cx + eye.x * 23;
  const iy = cy + eye.y * 18 + 1.6 * Math.sin((t / 2.4) * Math.PI);
  const disc = (x: number, y: number, r: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  disc(cx, cy, 66, "#efefef");
  disc(ix, iy, 30 * breathe, "#0000ad");
  disc(ix, iy, 23 * breathe, "#004dff");
  disc(ix, iy, 14 * breathe, "#3abeff");
  const orbit = 1.2 + (1 - eye.lid) * 4.8;
  const px = ix + orbit * Math.cos(eye.spin);
  const py = iy + orbit * Math.sin(eye.spin * 0.85 + 0.45);
  disc(px, py, 11 * breathe, "#000");
  disc(px + (orbit + 1.2) * Math.cos(eye.spin + 1.85), py + (orbit + 0.8) * Math.sin(eye.spin + 2.2), 4, "#fff");
  // Lids are two black bars that close from above and below.
  const cover = (1 - eye.lid) * 66;
  g.fillStyle = "#000";
  g.fillRect(P.x, P.y, P.w, cy - 66 + cover - P.y);
  g.fillRect(P.x, cy + 66 - cover, P.w, P.y + P.h - (cy + 66 - cover));
  g.fillStyle = "#211821";
  g.fillRect(P.x, cy - 66 + cover, P.w, 1);
  g.fillRect(P.x, cy + 66 - cover, P.w, 1);
  g.restore();
}
