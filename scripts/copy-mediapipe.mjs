// Self-hosts the MediaPipe WebAssembly files so face detection never needs a CDN.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules/@mediapipe/tasks-vision/wasm");
const to = join(root, "public/mediapipe");
mkdirSync(to, { recursive: true });
for (const f of readdirSync(from)) if (f.startsWith("vision_")) cpSync(join(from, f), join(to, f));
