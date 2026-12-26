"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mossClump, petalGeometry, tinyBlossom } from "./geometry";
import { Board, Lead, M, Note, Part, type Words } from "./kit";
import { boardTexture, mossTexture, placardTexture, rng } from "./textures";
import { BOXES, CRATE_H, mossy, opened, risen, type SpecId } from "./view";

/** Wording of the printed labels in the show. Velcryn's card is out of frame in every photograph, so only its name is quoted. */
const PLACARDS: Record<SpecId, { title: string; meta: string; body: string }> = {
  sentivora: {
    title: "Sentivora Bloom",
    meta: "9 servos, 3d printed parts, faux moss, resin, acrylic paint, cardstock",
    body: "A cluster-growing flower that tracks nearby movement. Some bear eye-like centers that watch intruders and they react as one curious, cautious, and eerily aware. When there is no one around they often enjoy resting.",
  },
  luminroot: {
    title: "Luminroot Veil",
    meta: "servo, 3D printed parts, 3D printed screws, glow filament, wire, moss, acrylic paint, resin",
    body: "A large, pale flower tipped in blue that glows softly in darkness. When at rest it shows a bloomed state but when threatened, it seals itself shut, vanishing into stillness.",
  },
  velcryn: { title: "Velcryn Lure", meta: "", body: "" },
};

/** How far moss hangs down each plinth, and how high it heaps on top. */
const MOSS: Record<SpecId, { spill: number; mound: number; clear: number }> = {
  sentivora: { spill: 0.62, mound: 0.17, clear: 0.56 },
  luminroot: { spill: 0.44, mound: 0.15, clear: 0.48 },
  velcryn: { spill: 0.2, mound: 0.12, clear: 0.52 },
};

let boards: THREE.MeshStandardMaterial | null = null;
const painted = () => (boards ??= new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.86 }));
const ply = new THREE.MeshStandardMaterial({ color: "#cdb48f", roughness: 0.82 });

const CRATES: Record<SpecId, { w: number; d: number }> = {
  sentivora: { w: 1.26, d: 1.04 },
  luminroot: { w: 1.02, d: 0.92 },
  velcryn: { w: 1.06, d: 0.94 },
};
const WALL = 0.03;
const LEADS = ["yellow", "white", "red"] as const;

/**
 * The top of the wooden box, drawn cut open. At the show every board and cable was out of
 * sight in here. The drawing pulls the boards out on a tray so that they can be seen.
 */
export function Crate({ id, count, tag, name, side = "r" }: { id: SpecId; count: number; tag: string; name: Words; side?: "l" | "r" }) {
  const c = CRATES[id];
  const g = useRef<THREE.Group>(null);
  const mat = painted();
  useFrame(() => {
    if (!g.current) return;
    const k = opened(id);
    g.current.position.y = CRATE_H * (k - 1);
    g.current.visible = k > 0.002 && risen() < 0.985;
  });
  const inner = CRATE_H - WALL;
  const tray = { w: c.w - 0.16, d: c.d - 0.2 };
  const out: [number, number, number] = [0, 0, c.d * 0.72];
  const slots = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * 0.27);
  return (
    <group ref={g}>
      <mesh position={[0, CRATE_H - WALL / 2, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[c.w, WALL, c.d]} />
      </mesh>
      <mesh position={[0, inner / 2, -c.d / 2 + WALL / 2]} material={mat}>
        <boxGeometry args={[c.w, inner, WALL]} />
      </mesh>
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x * (c.w / 2 - WALL / 2), inner / 2, 0]} material={mat} castShadow>
          <boxGeometry args={[WALL, inner, c.d]} />
        </mesh>
      ))}
      <Part drawer off={out} name={name} tag={tag} side={side} pin={[(side === "r" ? 1 : -1) * (tray.w / 2 - 0.02), 0.07, 0.1]}>
        <mesh position={[0, 0.016, 0]} material={ply} castShadow receiveShadow>
          <boxGeometry args={[tray.w, 0.014, tray.d]} />
        </mesh>
        <mesh position={[0, 0.036, tray.d / 2]} material={ply} castShadow>
          <boxGeometry args={[tray.w, 0.054, 0.014]} />
        </mesh>
        {slots.map((x) => (
          <Board key={x} position={[x, 0.075, 0.03]} rotation={[-Math.PI / 2 + 0.24, 0, 0]} scale={0.66} />
        ))}
      </Part>
      {slots.map((x, i) => (
        <Lead key={x} from={[x * 0.12, inner, -0.04]} to={[x, 0.1, -0.14]} travel={out} colour={LEADS[i % 3]} phase={i * 0.31} />
      ))}
      {/* Says what the white block is: without this it reads as a table. */}
      <Part name={{ zh: "木箱底座 · 这里切开来画", en: "Box base · drawn cut open" }} tag="" side={side === "r" ? "l" : "r"} pin={[(side === "r" ? -1 : 1) * (c.w / 2), CRATE_H * 0.6, c.d / 2]}>
        {null}
      </Part>
    </group>
  );
}

/** The painted box under a specimen. It rises out of the floor, which hides whatever is still below it. */
export function Plinth({ id }: { id: SpecId }) {
  const b = BOXES[id];
  const g = useRef<THREE.Group>(null);
  const { shell, mat, card, cardSize } = useMemo(() => {
    const shell = new RoundedBoxGeometry(b.w, b.h, b.d, 3, 0.025);
    // Boards keep one size on every box.
    const p = shell.getAttribute("position");
    const uv = shell.getAttribute("uv");
    const n = shell.getAttribute("normal");
    for (let k = 0; k < p.count; k++) uv.setXY(k, (Math.abs(n.getX(k)) > 0.7 ? p.getZ(k) : p.getX(k)) / 2.4 + 0.5, (Math.abs(n.getY(k)) > 0.7 ? p.getZ(k) : p.getY(k)) / 1.9);
    const P = PLACARDS[id];
    const small = id === "velcryn";
    return { shell, mat: painted(), card: placardTexture(P.title, P.meta, P.body), cardSize: (small ? [0.4, 0.24] : [0.52, 0.31]) as [number, number] };
  }, [b, id]);
  useEffect(() => () => void (shell.dispose(), card.dispose()), [shell, card]);
  useFrame(() => {
    if (!g.current) return;
    const k = risen();
    g.current.position.y = b.h * (k - 1);
    g.current.visible = k > 0.002;
  });
  const cardY = id === "velcryn" ? 0.2 : b.h - 0.5;
  return (
    <group ref={g}>
      <mesh position={[0, b.h / 2, 0]} geometry={shell} material={mat} castShadow receiveShadow />
      <mesh position={[b.w * 0.21, cardY, b.d / 2 + 0.004]}>
        <planeGeometry args={cardSize} />
        <meshStandardMaterial map={card} roughness={0.85} />
      </mesh>
      {id === "sentivora" && (
        // The camera looked out through a hole in the front of the tallest box.
        <group position={[-0.38, b.h - 0.34, b.d / 2]}>
          <mesh position={[0, 0, 0.002]} material={M.black}>
            <circleGeometry args={[0.056, 40]} />
          </mesh>
          <mesh position={[0, 0, 0.004]} material={M.chrome}>
            <torusGeometry args={[0.056, 0.008, 10, 48]} />
          </mesh>
          <mesh position={[0, 0, 0.004]} material={M.steel}>
            <torusGeometry args={[0.03, 0.004, 8, 36]} />
          </mesh>
          <mesh position={[0, 0, 0.0]} scale={[1, 1, 0.32]}>
            <sphereGeometry args={[0.03, 24, 16]} />
            <meshPhysicalMaterial color="#0b1016" roughness={0.04} clearcoat={1} metalness={0.3} />
          </mesh>
          <Note at={[0.07, 0, 0.02]} when={["timeline"]} from={8} tag="CAM" name={{ zh: "摄像头 · 藏在木箱里", en: "Camera · inside the box" }} />
        </group>
      )}
    </group>
  );
}

let mossMat: THREE.MeshStandardMaterial | null = null;
const mossUniforms = { uGrow: { value: 1 }, uTime: { value: 0 } };

function mossMaterial() {
  if (mossMat) return mossMat;
  const mat = new THREE.MeshStandardMaterial({ map: mossTexture(), alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, mossUniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uGrow; uniform float uTime; varying float vH;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vH = clamp(position.y + 0.32, 0.0, 1.0);
        float ph = instanceMatrix[3][0] * 3.0 + instanceMatrix[3][2] * 2.0;
        transformed.x += sin(uTime * 0.9 + ph) * 0.04 * vH;
        float g = smoothstep(0.0, 1.0, uGrow * 1.8 - fract(ph * 3.7) * 0.8);
        transformed *= g;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vH;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.42, 1.25, vH);")
      // Cards are lit from their given normals on both sides, otherwise half of them go black.
      .replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"));
  };
  mat.customProgramCacheKey = () => "moss";
  return (mossMat = mat);
}

/** Preserved moss over the top of a plinth, hanging down its front and sides. Local origin is the centre of the top. */
export function MossCap({ id, density }: { id: SpecId; density: number }) {
  const b = BOXES[id];
  const m = MOSS[id];
  const { geo, mat, data } = useMemo(() => {
    const r = rng(2026 + id.length * 17);
    const list: { p: THREE.Vector3; n: THREE.Vector3; s: number; c: THREE.Color }[] = [];
    const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number, s: number) => {
      const deep = r();
      const patch = 0.5 + 0.5 * Math.sin(x * 4.1 + z * 2.3) * Math.cos(z * 3.7 - y * 2.9);
      const c = new THREE.Color().setHSL(0.245 + deep * 0.04 + patch * 0.03, 0.7 - patch * 0.1, 0.37 - deep * 0.12 - patch * 0.07);
      list.push({ p: new THREE.Vector3(x, y, z), n: new THREE.Vector3(nx, ny, nz).normalize(), s, c });
    };
    const top = Math.round(b.w * b.d * 620 * density);
    for (let i = 0; i < top; i++) {
      const u = (r() - 0.5) * 1.06;
      const v = (r() - 0.5) * 1.06;
      const x = u * b.w;
      const z = v * b.d;
      // The foot of the flower stands on bare board.
      const d = Math.hypot(x, z);
      if (d < m.clear * 0.86) continue;
      const lump = 0.5 + 0.5 * Math.sin(u * 9 + b.w * 7) * Math.cos(v * 8 + b.h * 3);
      const rim = THREE.MathUtils.smoothstep(d, m.clear * 0.86, m.clear * 1.5);
      add(x, -0.02 + m.mound * rim * (0.35 + lump * 0.8) * Math.max(0.25, 1 - (u * u + v * v) * 1.6), z, u * 0.9, 1, v * 0.9 + 0.1, 0.13 + r() * 0.12);
    }
    // Moss hanging over the front and both sides, thinning out with depth.
    const faces: [number, number, number, number][] = [
      [0, 1, b.w, b.d / 2],
      [1, 0, b.d, b.w / 2],
      [-1, 0, b.d, b.w / 2],
    ];
    faces.forEach(([nx, nz, len, off], fi) => {
      const count = Math.round(len * m.spill * 980 * density * (fi === 0 ? 1 : 0.7));
      for (let i = 0; i < count; i++) {
        const t = r();
        const s = (t - 0.5) * len;
        // The label and the camera sit on the front, so moss there stays short.
        const card = fi === 0 && (t > 0.52 || (id === "sentivora" && t > 0.2 && t < 0.36)) ? 0.42 : 1;
        const drape = m.spill * card * (0.35 + 0.65 * Math.abs(Math.sin(t * 7.3 + b.w * 5 + fi) * Math.cos(t * 3.1 + b.h)));
        const y = -Math.pow(r(), 1.5) * drape;
        add(nx === 0 ? s : nx * off, y, nz === 0 ? s : nz * off, nx, 0.45, nz, 0.1 + r() * 0.1);
      }
      const vines = Math.round(len * 5);
      for (let k = 0; k < vines; k++) {
        const t = r();
        if (fi === 0 && (t > 0.55 || (id === "sentivora" && t > 0.18 && t < 0.38))) continue;
        const s = (t - 0.5) * len;
        const L = Math.min(m.spill * (0.7 + r() * 0.9), b.h * 0.82);
        const n = Math.round((L / 0.028) * Math.min(1, density + 0.3));
        for (let i = 0; i < n; i++) {
          const q = i / n;
          const wob = Math.sin(q * 9 + k) * 0.025;
          add(nx === 0 ? s + wob : nx * (off + 0.01), -q * L, nz === 0 ? s + wob : nz * (off + 0.01), nx + (r() - 0.5), 0.3, nz + (r() - 0.5) * 0.4, 0.07 * (1.25 - q * 0.7));
        }
      }
    });
    return { geo: mossClump(), mat: mossMaterial(), data: list };
  }, [b, m, id, density]);

  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = ref.current!;
    const o = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const spin = new THREE.Quaternion();
    data.forEach((d, i) => {
      o.position.copy(d.p);
      o.quaternion.setFromUnitVectors(up, d.n);
      o.quaternion.multiply(spin.setFromAxisAngle(up, i * 2.4));
      o.scale.setScalar(d.s);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, d.c);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [data]);
  useFrame(({ clock }) => {
    mossUniforms.uGrow.value = mossy();
    mossUniforms.uTime.value = clock.elapsedTime;
    if (ref.current) ref.current.visible = mossUniforms.uGrow.value > 0.01;
  });
  return (
    <>
      <instancedMesh key={data.length} ref={ref} args={[geo, mat, data.length]} receiveShadow />
      <Undergrowth id={id} />
    </>
  );
}

let blossomGeo: THREE.BufferGeometry | null = null;
let bladeGeo: THREE.BufferGeometry | null = null;

/** Little white blossoms and grass tufts tucked into the moss, as in the show. */
function Undergrowth({ id }: { id: SpecId }) {
  const b = BOXES[id];
  const m = MOSS[id];
  const root = useRef<THREE.Group>(null);
  const items = useMemo(() => {
    const r = rng(9 + id.length * 5);
    const white: [number, number, number][] = [];
    const grass: { p: [number, number, number]; ry: number; lean: number; s: number }[] = [];
    for (let c = 0; c < 5; c++) {
      const a = r() * Math.PI * 2;
      const d = m.clear * (1.15 + r() * 0.25);
      const x = THREE.MathUtils.clamp(Math.cos(a) * d, -b.w * 0.46, b.w * 0.46);
      const z = THREE.MathUtils.clamp(Math.abs(Math.sin(a)) * d * 0.9 + 0.1, -b.d * 0.46, b.d * 0.46);
      for (let k = 0; k < 6; k++) white.push([x + (r() - 0.5) * 0.14, 0.1 + r() * 0.1, z + (r() - 0.5) * 0.1]);
    }
    for (let c = 0; c < 4; c++) {
      // Tufts keep to the corners so they never stand in front of a flower.
      const sx = c % 2 ? 1 : -1;
      const sz = c < 2 ? 1 : -1;
      const x = sx * (0.36 + r() * 0.08) * b.w;
      const z = sz * (0.34 + r() * 0.1) * b.d;
      for (let k = 0; k < 11; k++) grass.push({ p: [x, m.mound * 0.3, z], ry: (k / 11) * 6.28 + r(), lean: 0.35 + r() * 0.6, s: 0.5 + r() * 0.16 });
    }
    return { white, grass };
  }, [b, m, id]);
  const blossom = (blossomGeo ??= tinyBlossom());
  const blade = (bladeGeo ??= petalGeometry({ length: 0.4, width: 0.036, belly: 0.3, curl: 1.3, cup: -0.6, fold: -0.1, claw: 0.7, thickness: 0, detail: 0.4 }));
  const whiteRef = (im: THREE.InstancedMesh | null) => {
    if (!im || im.userData.ready) return;
    im.userData.ready = true;
    const o = new THREE.Object3D();
    items.white.forEach((p, i) => {
      o.position.set(...p);
      o.rotation.set(((i * 7) % 5) * 0.3 + 0.2, i, ((i * 3) % 5) * 0.3 - 0.6);
      o.scale.setScalar(0.02 + (i % 5) * 0.005);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
  };
  const grassRef = (im: THREE.InstancedMesh | null) => {
    if (!im || im.userData.ready) return;
    im.userData.ready = true;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    items.grass.forEach((g, i) => {
      o.position.set(...g.p);
      o.rotation.set(g.lean * 0.7, g.ry, 0, "YXZ");
      o.scale.setScalar(g.s * (0.75 + (i % 5) * 0.11));
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, c.set(i % 2 ? "#9fce4e" : "#77b53a"));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
  useFrame(() => {
    if (!root.current) return;
    const k = mossy();
    root.current.visible = k > 0.01;
    root.current.scale.setScalar(Math.max(0.001, k));
  });
  return (
    <group ref={root}>
      <instancedMesh ref={whiteRef} args={[blossom, undefined, items.white.length]} castShadow>
        <meshStandardMaterial color="#fbfbf8" roughness={0.7} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={grassRef} args={[blade, undefined, items.grass.length]} castShadow>
        <meshStandardMaterial roughness={0.55} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
