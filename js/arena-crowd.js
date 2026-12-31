// Stadium audience: two instanced draw calls, animated entirely in the vertex shader.
import * as THREE from 'three';

export function createArenaCrowd(isMobile) {
  const group = new THREE.Group();
  const seats = [];
  const step = isMobile ? 0.95 : 0.72;
  for (let tier = 0; tier < 4; tier++) {
    const y = 0.85 + tier * 0.65, off = tier * 1.25;
    for (let x = -12; x <= 12; x += step) seats.push([x, y, -13.6 - off, 0]);
    for (let z = -11.5; z <= 9; z += step) {
      seats.push([-(8.9 + off), y, z, Math.PI / 2]);
      seats.push([8.9 + off, y, z, -Math.PI / 2]);
    }
  }
  const taken = seats.filter(() => Math.random() < 0.8);
  const uniforms = { uTime: { value: 0 }, uCheer: { value: 0 } };
  const animated = (mat) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime, uCheer;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
          transformed.y += sin(uTime * 1.7 + ph) * 0.012 + abs(sin(uTime * 8.5 + ph)) * 0.24 * uCheer;`);
    };
    return mat;
  };
  // Muted colours keep the white shuttle readable.
  const body = new THREE.LatheGeometry([[0.17, 0], [0.18, 0.22], [0.235, 0.44], [0.20, 0.54], [0.07, 0.60]].map((v) => new THREE.Vector2(...v)), 8);
  body.scale(1.1, 1, 0.68);
  const head = new THREE.SphereGeometry(0.125, 9, 7);
  head.scale(0.92, 1.12, 1); head.translate(0, 0.72, 0);
  // Hair: darken the crown and back of each head.
  const hp = head.attributes.position, shade = new Float32Array(hp.count * 3);
  for (let i = 0; i < hp.count; i++) shade.fill(hp.getY(i) > 0.775 || hp.getZ(i) < -0.03 ? 0.16 : 1, i * 3, i * 3 + 3);
  head.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const bodies = new THREE.InstancedMesh(body, animated(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), taken.length);
  const heads = new THREE.InstancedMesh(head, animated(new THREE.MeshLambertMaterial({ vertexColors: true })), taken.length);
  const shirts = [0x2c4468, 0x5a2c3a, 0x5c4a2a, 0x28493f, 0x37335c, 0x505a6c, 0x1f2a40, 0x6b7383].map((c) => new THREE.Color(c));
  const skins = [0x9a7058, 0x86604b, 0x6b4a3a, 0x3a2f2c].map((c) => new THREE.Color(c));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  taken.forEach(([x, y, z, rot], i) => {
    const jit = () => (Math.random() - 0.5) * 0.2;
    m.compose(pos.set(x + (rot ? 0 : jit()), y, z + (rot ? jit() : 0)), q.setFromAxisAngle(yAxis, rot), sc.setScalar(0.9 + Math.random() * 0.22));
    bodies.setMatrixAt(i, m); heads.setMatrixAt(i, m);
    bodies.setColorAt(i, shirts[Math.floor(Math.random() * shirts.length)]);
    heads.setColorAt(i, skins[Math.floor(Math.random() * skins.length)]);
  });
  group.add(bodies, heads);
  return {
    group,
    update(dt, cheering) {
      uniforms.uTime.value += dt;
      uniforms.uCheer.value += ((cheering ? 1 : 0) - uniforms.uCheer.value) * (1 - Math.exp(-(cheering ? 9 : 2.5) * dt));
    },
  };
}
