"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BRASS, foliage } from "./materials";
import { mossClump, petalGeometry, tinyBlossom } from "./geometry";
import { boardTexture, mossTexture, placardTexture, rng } from "./textures";
import { reached, view } from "./view";

export interface Box {
  id: "sentivora" | "luminroot" | "velcryn";
  at: [number, number];
  w: number;
  h: number;
  d: number;
  /** How far moss spills down the front. */
  spill: number;
  mound: number;
}

export const BOXES: Box[] = [
  { id: "sentivora", at: [0.38, -0.25], w: 1.6, h: 2.5, d: 1.5, spill: 0.85, mound: 0.26 },
  { id: "luminroot", at: [-1.25, 0.55], w: 1.55, h: 1.45, d: 1.35, spill: 0.5, mound: 0.24 },
  { id: "velcryn", at: [1.8, 0.6], w: 1.35, h: 0.62, d: 1.25, spill: 0.26, mound: 0.16 },
];

export const PLACARDS: Record<Box["id"], { title: string; meta: string; body: string }> = {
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
  // The photographed card is out of frame below its title, so only the name is quoted.
  velcryn: { title: "Velcryn Lure", meta: "", body: "" },
};

function Pedestals() {
  const boards = useMemo(() => boardTexture(), []);
  const mats = useMemo(
    () => BOXES.map(() => new THREE.MeshStandardMaterial({ map: boards, bumpMap: boards, bumpScale: 0.6, roughness: 0.8, transparent: true })),
    [boards],
  );
  const shells = useMemo(
    () =>
      BOXES.map((b) => {
        const g = new RoundedBoxGeometry(b.w, b.h, b.d, 3, 0.035);
        // Boards keep one size on every crate.
        const p = g.getAttribute("position");
        const uv = g.getAttribute("uv");
        const n = g.getAttribute("normal");
        for (let k = 0; k < p.count; k++) uv.setXY(k, (Math.abs(n.getX(k)) > 0.7 ? p.getZ(k) : p.getX(k)) / 2 + 0.5, (Math.abs(n.getY(k)) > 0.7 ? p.getZ(k) : p.getY(k)) / 1.6);
        return g;
      }),
    [],
  );
  const cards = useMemo(() => BOXES.map((b) => placardTexture(PLACARDS[b.id].title, PLACARDS[b.id].meta, PLACARDS[b.id].body)), []);
  const cardRefs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    mats.forEach((m) => {
      m.opacity = 1 - view.xray * 0.86;
      m.depthWrite = view.xray < 0.4;
    });
    const s = Math.max(0.001, reached(8));
    cardRefs.current.forEach((c) => c?.scale.setScalar(s));
  });
  return (
    <>
      {BOXES.map((b, i) => (
        <group key={b.id} position={[b.at[0], 0, b.at[1]]}>
          <mesh position={[0, b.h / 2, 0]} material={mats[i]} geometry={shells[i]} castShadow receiveShadow />
          {[0.05, b.h - 0.02].map((y) => (
            <RoundedBox key={y} args={[b.w + 0.035, 0.045, b.d + 0.035]} radius={0.014} position={[0, y, 0]} castShadow>
              <meshStandardMaterial {...BRASS} />
            </RoundedBox>
          ))}
          <mesh
            ref={(el) => void (cardRefs.current[i] = el)}
            position={[b.w * 0.24, b.h - (b.id === "velcryn" ? 0.4 : b.id === "luminroot" ? 0.84 : 0.72), b.d / 2 + 0.012]}
          >
            <planeGeometry args={[0.6, 0.36]} />
            <meshStandardMaterial map={cards[i]} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Moss({ density }: { density: number }) {
  const { geo, mat, data, uniforms } = useMemo(() => {
    const uniforms = { uGrow: { value: 1 }, uTime: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ map: mossTexture(), alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uGrow; uniform float uTime; varying float vH;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vH = clamp(position.y + 0.32, 0.0, 1.0);
          float ph = instanceMatrix[3][0] * 3.0 + instanceMatrix[3][2] * 2.0;
          transformed.x += sin(uTime * 0.9 + ph) * 0.05 * vH;
          float g = smoothstep(0.0, 1.0, uGrow * 1.8 - fract(ph * 3.7) * 0.8);
          transformed *= g;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vH;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.4, 1.3, vH);")
        // Cards are lit from their given normals on both sides, otherwise half of them go black.
        .replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"));
    };
    const r = rng(2026);
    const list: { p: THREE.Vector3; n: THREE.Vector3; s: number; c: THREE.Color }[] = [];
    const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number, s: number) => {
      const deep = r();
      const patch = 0.5 + 0.5 * Math.sin(x * 4.1 + z * 2.3) * Math.cos(z * 3.7 - y * 2.9);
      const c = new THREE.Color().setHSL(0.225 + deep * 0.045 + patch * 0.035, 0.62 - patch * 0.12, 0.36 - deep * 0.13 - patch * 0.09);
      list.push({ p: new THREE.Vector3(x, y, z), n: new THREE.Vector3(nx, ny, nz).normalize(), s, c });
    };
    for (const b of BOXES) {
      const top = Math.round(b.w * b.d * 560 * density);
      for (let i = 0; i < top; i++) {
        const u = (r() - 0.5) * 1.06;
        const v = (r() - 0.5) * 1.06;
        const lump = 0.5 + 0.5 * Math.sin(u * 9 + b.w * 7) * Math.cos(v * 8 + b.h * 3);
        const dome = Math.max(0, 1 - (u * u + v * v) * 3.2);
        add(b.at[0] + u * b.w, b.h - 0.02 + b.mound * dome * (0.45 + lump * 0.8), b.at[1] + v * b.d, u * 0.9, 1, v * 0.9 + 0.1, 0.14 + r() * 0.13);
      }
      // Moss hanging over the front and both sides, thinning out with depth.
      const faces: [number, number, number, number][] = [
        [0, 1, b.w, b.d / 2],
        [1, 0, b.d, b.w / 2],
        [-1, 0, b.d, b.w / 2],
      ];
      faces.forEach(([nx, nz, len, off], fi) => {
        const count = Math.round(len * b.spill * 900 * density * (fi === 0 ? 1 : 0.7));
        for (let i = 0; i < count; i++) {
          const t = r();
          const s = (t - 0.5) * len;
          // The label sits on the front right, so moss there stays short.
          const card = fi === 0 && t > 0.52 ? 0.45 : 1;
          const drape = b.spill * card * (0.35 + 0.65 * Math.abs(Math.sin(t * 7.3 + b.w * 5 + fi) * Math.cos(t * 3.1 + b.h)));
          const y = b.h - Math.pow(r(), 1.5) * drape;
          const x = nx === 0 ? s : nx * off;
          const z = nz === 0 ? s : nz * off;
          add(b.at[0] + x, y, b.at[1] + z, nx, 0.45, nz, 0.1 + r() * 0.1);
        }
        const vines = Math.round(len * 5);
        for (let k = 0; k < vines; k++) {
          const t = r();
          if (fi === 0 && t > 0.55) continue;
          const s = (t - 0.5) * len;
          const L = b.spill * (0.7 + r() * 0.9);
          const n = Math.round((L / 0.028) * Math.min(1, density + 0.3));
          for (let i = 0; i < n; i++) {
            const q = i / n;
            const wob = Math.sin(q * 9 + k) * 0.025;
            const x = nx === 0 ? s + wob : nx * (off + 0.01);
            const z = nz === 0 ? s + wob : nz * (off + 0.01);
            add(b.at[0] + x, b.h - q * Math.min(L, b.h * 0.8), b.at[1] + z, nx + (r() - 0.5), 0.3, nz + (r() - 0.5) * 0.4, 0.075 * (1.25 - q * 0.7));
          }
        }
      });
    }
    return { geo: mossClump(), mat, data: list, uniforms };
  }, [density]);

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
    uniforms.uGrow.value = reached(7);
    uniforms.uTime.value = clock.elapsedTime;
    if (ref.current) ref.current.visible = uniforms.uGrow.value > 0.01;
  });
  return <instancedMesh key={data.length} ref={ref} args={[geo, mat, data.length]} receiveShadow />;
}

/** Little white blossoms, pebbles, grass and pink fern tucked into the moss. */
function Undergrowth() {
  const root = useRef<THREE.Group>(null);
  const items = useMemo(() => {
    const r = rng(9);
    const white: [number, number, number][] = [];
    const grass: { p: [number, number, number]; ry: number; lean: number; s: number; pink: boolean }[] = [];
    const stones: { p: [number, number, number]; s: number }[] = [];
    for (const b of BOXES) {
      for (let c = 0; c < 6; c++) {
        const u = (r() - 0.5) * 0.9;
        const v = 0.12 + r() * 0.38;
        for (let k = 0; k < 7; k++)
          white.push([b.at[0] + u * b.w + (r() - 0.5) * 0.16, b.h + 0.12 + r() * 0.12, b.at[1] + v * b.d + (r() - 0.5) * 0.12]);
      }
      for (let c = 0; c < 6; c++) {
        // Tufts keep to the edges so they never stand in front of a flower.
        const side = c % 2 ? 1 : -1;
        const x = b.at[0] + side * (0.3 + r() * 0.16) * b.w;
        const z = b.at[1] + (r() * 0.7 - 0.35) * b.d;
        const pink = c === 3;
        for (let k = 0; k < 13; k++)
          grass.push({ p: [x, b.h + b.mound * 0.4, z], ry: (k / 13) * 6.28 + r(), lean: 0.35 + r() * 0.6, s: pink ? 0.5 : 0.62, pink });
      }
      for (let c = 0; c < 4; c++)
        stones.push({ p: [b.at[0] + (r() - 0.5) * 0.8 * b.w, b.h + 0.06, b.at[1] + 0.32 * b.d + r() * 0.12], s: 0.04 + r() * 0.03 });
    }
    return { white, grass, stones };
  }, []);
  const whiteRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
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
  const blossom = useMemo(() => tinyBlossom(), []);
  const { blade, bladeMat } = useMemo(
    () => ({
      blade: petalGeometry({ length: 0.4, width: 0.036, belly: 0.3, curl: 1.3, cup: -0.6, fold: -0.1, claw: 0.7, thickness: 0, detail: 0.4 }),
      bladeMat: foliage(new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }), 0.7, 0.4),
    }),
    [],
  );
  const grassRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    items.grass.forEach((g, i) => {
      o.position.set(...g.p);
      o.rotation.set(g.lean * 0.7, g.ry, 0, "YXZ");
      o.scale.setScalar(g.s * (0.75 + (i % 5) * 0.11));
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, c.set(g.pink ? "#e2719b" : i % 2 ? "#8fb236" : "#6c9630"));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
  useFrame(() => root.current?.scale.setScalar(Math.max(0.001, reached(7))));
  return (
    <group ref={root}>
      <instancedMesh ref={whiteRef} args={[blossom, undefined, items.white.length]} castShadow>
        <meshStandardMaterial color="#f3f1ea" roughness={0.7} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={grassRef} args={[blade, bladeMat, items.grass.length]} castShadow />
      {items.stones.map((s, i) => (
        <mesh key={i} position={s.p} scale={[s.s * 1.5, s.s, s.s]} castShadow>
          <icosahedronGeometry args={[1, 2]} />
          <meshStandardMaterial color="#b89b72" roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

export function Garden({ density }: { density: number }) {
  return (
    <>
      <Pedestals />
      <Moss density={density} />
      <Undergrowth />
    </>
  );
}
