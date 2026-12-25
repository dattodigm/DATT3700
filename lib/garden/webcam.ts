import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { HUMAN_EMOTIONS, type HumanEmotion } from "./reactor";
import { getSim } from "./sim";

type Shapes = Record<string, number>;

/**
 * Rough expression scores from MediaPipe blendshapes. The installation used a ViT
 * classifier in Python; this stand-in only has to feed the same seven labels.
 */
export function scoresFromBlendshapes(b: Shapes): Record<HumanEmotion, number> {
  const avg = (k: string) => ((b[`${k}Left`] ?? 0) + (b[`${k}Right`] ?? 0)) / 2;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const smile = avg("mouthSmile");
  const browDown = avg("browDown");
  const wide = avg("eyeWide");
  const inner = b.browInnerUp ?? 0;
  const jaw = b.jawOpen ?? 0;
  const sneer = avg("noseSneer");
  const raw: Record<HumanEmotion, number> = {
    happy: clamp(smile * 1.5),
    surprise: clamp((jaw * 1.1 + inner * 0.5 + wide * 0.7) * (1 - smile)),
    angry: clamp((browDown * 1.5 - 0.15) * (1 - smile)),
    fear: clamp(wide * inner * 1.4 * (1 - smile)),
    disgust: clamp(sneer * 1.6 * (1 - smile)),
    sad: clamp((avg("mouthFrown") * 1.8 + (b.mouthShrugLower ?? 0) * 0.5) * (1 - smile)),
    neutral: 0,
  };
  const top = Math.max(...Object.values(raw));
  raw.neutral = Math.max(0.05, 0.75 - top);
  const sum = Object.values(raw).reduce((a, v) => a + v, 0);
  for (const e of HUMAN_EMOTIONS) raw[e] /= sum;
  return raw;
}

let session: { stream: MediaStream; video: HTMLVideoElement; stop: () => void } | null = null;
let detector: Promise<FaceLandmarker> | null = null;

async function loadDetector() {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("/mediapipe");
  return FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/models/face_landmarker.task" },
    runningMode: "VIDEO",
    outputFaceBlendshapes: true,
    numFaces: 3,
  });
}

/** Starts the camera. Frames are analysed in this tab and never leave it. */
export async function startWebcam(): Promise<HTMLVideoElement> {
  if (session) return session.video;
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: false });
  try {
    detector ??= loadDetector();
    const face = await detector;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();

    const sim = getSim();
    let last = -1;
    const timer = window.setInterval(() => {
      if (video.readyState < 2 || video.currentTime === last) return;
      last = video.currentTime;
      const res = face.detectForVideo(video, performance.now());
      if (!res.faceLandmarks.length) {
        sim.setWebcam(null, null);
        return;
      }
      // Area-weighted centre of all faces, as in python_host/vision/face_tracker.py.
      let x = 0;
      let y = 0;
      let total = 0;
      let best = 0;
      let bestArea = 0;
      res.faceLandmarks.forEach((pts, i) => {
        let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
        for (const p of pts) {
          x0 = Math.min(x0, p.x);
          x1 = Math.max(x1, p.x);
          y0 = Math.min(y0, p.y);
          y1 = Math.max(y1, p.y);
        }
        const area = Math.max(1e-6, (x1 - x0) * (y1 - y0));
        x += ((x0 + x1) / 2) * area;
        y += ((y0 + y1) / 2) * area;
        total += area;
        if (area > bestArea) {
          bestArea = area;
          best = i;
        }
      });
      const shapes: Shapes = {};
      res.faceBlendshapes[best]?.categories.forEach((c) => (shapes[c.categoryName] = c.score));
      sim.setWebcam({ x: 1 - x / total, y: y / total }, scoresFromBlendshapes(shapes));
    }, 80);
    session = {
      stream,
      video,
      stop: () => {
        window.clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        video.srcObject = null;
      },
    };
    return video;
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    detector = null;
    throw e;
  }
}

export function stopWebcam() {
  session?.stop();
  session = null;
  getSim().stopWebcam();
}

export const webcamStream = () => session?.stream ?? null;
