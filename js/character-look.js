// Character look: per-material shading (skin / hair / cloth / eyes) and eyelid blinking,
// layered on the GLB's own MeshStandardMaterial so outfits, dyes and skin tones keep working.
// look/<model>.png marks each texel: red = skin, green = hair, blue = cloth, yellow = eyes & brows.
import * as THREE from 'three';

// Eye centre |x|, y, half-width, half-height and a cheek texel for the lid colour, in the GLB's own units.
const EYES = {
  male:    { eye: [0.0370, 0.8065, 0.0245, 0.0185], cheek: [0.7432, 0.5234] },
  female:  { eye: [0.0440, 0.7745, 0.0290, 0.0245], cheek: [0.8242, 0.6963] },
  male2:   { eye: [0.0390, 0.8170, 0.0245, 0.0160], cheek: [0.5762, 0.9063] },
  female2: { eye: [0.0390, 0.8185, 0.0245, 0.0165], cheek: [0.3477, 0.1152] },
};
const loader = new THREE.TextureLoader();
const masks = {};
function maskFor(key) {
  if (!masks[key]) {
    const t = masks[key] = loader.load(`./look/${key}.png`);
    t.flipY = false; // same UV layout as the GLB's textures
  }
  return masks[key];
}

export function applyCharacterLook(material, modelKey) {
  const cfg = EYES[modelKey];
  if (!cfg) return null;
  const blink = { value: 0 }, aura = { value: new THREE.Color(0) };
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uLook = { value: maskFor(modelKey) };
    sh.uniforms.uBlink = blink;
    sh.uniforms.uAura = aura;
    sh.uniforms.uEye = { value: new THREE.Vector4(...cfg.eye) };
    sh.uniforms.uCheek = { value: new THREE.Vector2(...cfg.cheek) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRest;
        uniform vec3 uAura; uniform sampler2D uLook; uniform float uBlink; uniform vec4 uEye; uniform vec2 uCheek;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 lk = texture2D(uLook, vMapUv).rgb;
        float lidK = 0.0;
        float eyeK = lk.r * lk.g, skinK = lk.r - eyeK, hairK = lk.g - eyeK, clothK = lk.b;
        if (uBlink > 0.01 && vRest.z > 0.02) {
          vec2 e = vec2(abs(vRest.x) - uEye.x, vRest.y - uEye.y) / uEye.zw;
          float lid = mix(1.0, -0.62, uBlink) + 0.22 * e.x * e.x;
          float inEye = 1.0 - smoothstep(0.90, 1.0, length(e));
          vec3 lidCol = texture2D(map, uCheek).rgb * 0.90;
          float lash = 1.0 - smoothstep(0.06, 0.16, abs(e.y - lid));
          float shut = smoothstep(lid - 0.04, lid + 0.04, e.y) * inEye;
          diffuseColor.rgb = mix(diffuseColor.rgb, lidCol, shut);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.02, 0.018), lash * inEye);
          lidK = max(shut, lash * inEye);
          eyeK *= 1.0 - lidK; skinK = max(skinK, lidK);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.58, skinK);
        roughnessFactor = mix(roughnessFactor, 0.46, hairK);
        roughnessFactor = mix(roughnessFactor, 0.20, eyeK);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, lidK));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec3 V = normalize(vViewPosition);
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float nv = saturate(dot(normal, V));
          float lit = dot(reflectedLight.directDiffuse, vec3(0.333)) / max(0.02, dot(diffuseColor.rgb, vec3(0.333)));
          float shade = 1.0 - smoothstep(0.0, 0.85, lit);
          // Light scattering under skin keeps the shaded side warm instead of muddy.
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.40, 0.23, 0.18) * shade * skinK;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.10, 0.12, 0.17) * shade * (clothK + hairK);
          // Cool rim separates the player from the court; fabric catches a softer, wider edge.
          float rim = pow(1.0 - nv, 3.2) * (0.35 + 0.65 * saturate(dot(normal, up) * 0.6 + 0.5));
          reflectedLight.directSpecular += vec3(0.62, 0.80, 1.0) * rim * (0.16 + 0.55 * diffuseColor.rgb) * (0.42 + 0.35 * hairK);
          totalEmissiveRadiance += uAura * pow(1.0 - nv, 2.6) * 1.1;
          // Hair: a stretched highlight band across the strands.
          vec3 T = normalize(up - normal * dot(up, normal) + vec3(1e-4));
          float th = dot(T, normalize(V + up * 0.75));
          float band = pow(sqrt(max(0.0, 1.0 - th * th)), 42.0) * smoothstep(0.05, 0.6, nv);
          reflectedLight.directSpecular += (diffuseColor.rgb * 0.75 + 0.045) * band * hairK;
          reflectedLight.directSpecular += vec3(0.9) * pow(saturate(dot(normal, normalize(V + up * 0.55))), 220.0) * eyeK;
        }`);
  };
  material.customProgramCacheKey = () => 'hc-look';
  return { blink, aura };
}

// Eyelid closure 0..1: random blinks, squeezed eyes when hitting hard, happy / tired lids after a point.
export function updateBlink(p, nowMs, swingProgress) {
  if (!p.look) return;
  if (!p._nextBlink || nowMs > p._nextBlink + 170) p._nextBlink = nowMs + 1400 + Math.random() * 3200;
  const t = (nowMs - p._nextBlink) / 170;
  let v = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
  if (swingProgress > 0.25 && swingProgress < 0.6 && p.swingMotion?.endsWith('Smash')) v = Math.max(v, 0.45);
  if (p.emote === 'win') v = Math.max(v, 0.5);
  if (p.emote === 'lose') v = Math.max(v, 0.62);
  p.look.blink.value = v;
}
