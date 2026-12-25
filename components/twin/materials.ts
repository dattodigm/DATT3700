import * as THREE from "three";

/** World direction towards the low sun behind the glasshouse. */
export const BACK_SUN = new THREE.Vector3(0.52, 0.5, -0.69).normalize();

/** Shared by everything that sways, set once per frame. */
export const wind = { uTime: { value: 0 } };

/**
 * Painted resin and leaves let some sun through. A full transmission pass is too slow
 * for this many petals, so light arriving at the far side is added as tinted glow.
 */
export function translucent<M extends THREE.MeshStandardMaterial>(mat: M, amount: number): M {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uBackSun = { value: BACK_SUN };
    s.uniforms.uGlow = { value: amount };
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uBackSun; uniform float uGlow;")
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        {
          vec3 sunV = normalize((viewMatrix * vec4(uBackSun, 0.0)).xyz);
          float through = pow(clamp(dot(-normal, sunV) * 0.6 + 0.4, 0.0, 1.0), 1.6);
          reflectedLight.directDiffuse += pow(diffuseColor.rgb, vec3(1.25)) * vec3(1.0, 0.9, 0.72) * through * uGlow;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "translucent";
  return mat;
}

/** Instanced leaves: translucent, and bending in the wind towards their tips. */
export function foliage(mat: THREE.MeshStandardMaterial, reach: number, glow = 0.7) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = wind.uTime;
    s.uniforms.uBackSun = { value: BACK_SUN };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          vec3 at = instanceMatrix[3].xyz;
          float p = at.x * 0.55 + at.z * 0.4;
          float own = fract(sin(dot(at, vec3(12.9, 78.2, 37.7))) * 437.5) * 6.283;
          float gust = 0.55 + 0.45 * sin(uTime * 0.23 - p * 0.6);
          float w = gust * (sin(uTime * 0.9 - p + own * 0.25) * 0.6 + sin(uTime * 2.3 + own) * 0.25);
          float k = position.y * position.y * ${reach.toFixed(3)};
          transformed.z += w * k;
          transformed.x += sin(uTime * 1.3 + own) * k * 0.35;
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uBackSun;")
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        {
          vec3 sunV = normalize((viewMatrix * vec4(uBackSun, 0.0)).xyz);
          float through = clamp(dot(-normal, sunV) * 0.6 + 0.4, 0.0, 1.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.0, 0.45) * through * ${glow.toFixed(2)};
        }`,
      );
  };
  mat.customProgramCacheKey = () => `foliage-${reach}-${glow}`;
  return mat;
}

export const BRASS = { color: "#c2903f", metalness: 0.92, roughness: 0.32 } as const;
