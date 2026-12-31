// Body motion for the rigged GLB characters: feet that plant on the floor and step, legs solved to reach them,
// hips that carry the weight between them, and spring-driven joints that overlap instead of moving in lockstep.
import * as THREE from 'three';

const SIDES = ['r', 'l'];
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), rootQ = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0);

// Call once while the skeleton is in its rest pose.
export function measureLegs(p, bones) {
  p.legs = null; p.feet = null; p.joints = {};
  p.root.updateMatrixWorld(true);
  const legs = {};
  for (const s of SIDES) {
    const hip = bones[s + 'UpLeg'], knee = bones[s + 'Leg'], foot = bones[s + 'Foot'];
    if (!hip || !knee || !foot) return;
    const h = p.root.worldToLocal(hip.getWorldPosition(new THREE.Vector3()));
    const k = p.root.worldToLocal(knee.getWorldPosition(new THREE.Vector3()));
    const f = p.root.worldToLocal(foot.getWorldPosition(new THREE.Vector3()));
    legs[s] = { hip, knee, foot, thigh: h.distanceTo(k), shin: k.distanceTo(f), hipY: h.y, ankleY: f.y };
  }
  p.legs = legs;
}

// Second-order joint: keeps momentum, so fast parts swing past and settle. Returns the smoothed angle.
export function jointSpring(p, key, axis, target, speed, damping, dt) {
  const joint = p.joints[key] || (p.joints[key] = { x: [target, target, target], v: [0, 0, 0] });
  const w = speed * 2 * damping, h = Math.min(dt, 0.033);
  const f = 1 + 2 * h * damping * w, ww = w * w, det = 1 / (f + h * h * ww);
  const x = joint.x[axis], v = joint.v[axis];
  joint.x[axis] = (f * x + h * v + h * h * ww * target) * det;
  joint.v[axis] = (v + h * ww * (target - x)) * det;
  return joint.x[axis];
}

function placeFeet(p, stance, dt) {
  const pos = p.root.position, speed = Math.hypot(p.vx, p.vz);
  const home = (s, out, lead) => out.set(stance[s].x, 0, stance[s].z).applyQuaternion(rootQ)
    .add(v5.set(pos.x + p.vx * lead, 0, pos.z + p.vz * lead));
  if (!p.feet) p.feet = Object.fromEntries(SIDES.map((s) => [s, { at: home(s, new THREE.Vector3(), 0), from: new THREE.Vector3(), t: 1, dur: 0.2, y: 0 }]));
  const stepTime = Math.max(0.13, 0.25 - speed * 0.022) * (stance.quick ? 0.75 : 1);
  const reach = p.legs.r.thigh + p.legs.r.shin;
  for (const s of SIDES) {
    const foot = p.feet[s];
    if (foot.t >= 1) continue;
    foot.t = Math.min(1, foot.t + dt / foot.dur);
    const k = foot.t * foot.t * (3 - 2 * foot.t);
    foot.at.lerpVectors(foot.from, home(s, v1, (1 - foot.t) * foot.dur + stepTime * 0.55), k);
    foot.y = Math.sin(Math.PI * Math.pow(foot.t, 0.85)) * (0.045 + Math.min(0.10, speed * 0.02));
    if (foot.t >= 1) foot.y = 0;
  }
  // The foot that is furthest from where it should be steps first; the other waits, except mid-stride at a run.
  const err = (s) => home(s, v1, 0.04).distanceTo(p.feet[s].at);
  const order = err('r') > err('l') ? SIDES : ['l', 'r'];
  for (const s of order) {
    const foot = p.feet[s], other = p.feet[s === 'r' ? 'l' : 'r'], e = err(s);
    if (e > 1.6) { home(s, foot.at, 0); foot.t = 1; foot.y = 0; continue; } // repositioned, not running
    const ready = other.t >= 1 || (speed > 2.2 && other.t > 0.62) || e > reach;
    if (foot.t >= 1 && ready && e > (speed > 0.4 ? 0.13 : 0.085)) {
      foot.from.copy(foot.at); foot.t = 0; foot.dur = stepTime;
    }
  }
}

function aim(bone, from, to) { // rotate a bone in world space so that direction `from` points along `to`
  q1.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(q2);
  bone.parent.getWorldQuaternion(q3).invert();
  bone.quaternion.copy(q3).multiply(q1).multiply(q2).normalize();
  bone.updateWorldMatrix(false, true);
}

// stance: { r:{x,z}, l:{x,z}, quick } in body space (+x = left, +z = forward). grounded = false hands the legs back to the pose.
export function solveLegs(p, stance, drop, grounded, dt) {
  const legs = p.legs, model = p.customModel;
  p.root.getWorldQuaternion(rootQ);
  p.legGrip = THREE.MathUtils.damp(p.legGrip || 0, grounded ? 1 : 0, grounded ? 22 : 16, dt);
  if (!grounded) p.feet = null;
  else placeFeet(p, stance, dt);

  // Hips sit over the supporting foot and sink only as far as the legs need.
  let sink = drop, shiftX = 0, shiftZ = 0;
  if (p.feet) {
    const { r, l } = p.feet, wr = r.t < 1 ? 0.25 : 1, wl = l.t < 1 ? 0.25 : 1, sum = wr + wl;
    v1.set((r.at.x * wr + l.at.x * wl) / sum - p.root.position.x, 0, (r.at.z * wr + l.at.z * wl) / sum - p.root.position.z)
      .applyQuaternion(q1.copy(rootQ).invert()).clampLength(0, 0.16);
    shiftX = v1.x * 0.55; shiftZ = v1.z * 0.35;
    for (const s of SIDES) {
      const leg = legs[s], foot = p.feet[s], len = (leg.thigh + leg.shin) * 0.985;
      const flat = Math.min(len * 0.86, Math.hypot(foot.at.x - p.root.position.x, foot.at.z - p.root.position.z) * 0.85);
      if (foot.t >= 1) sink = Math.max(sink, leg.hipY - leg.ankleY - Math.sqrt(len * len - flat * flat));
    }
  }
  const body = p.hipMove || (p.hipMove = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, z: { x: 0, v: 0 } });
  const glide = (axis, target, w) => {
    const b = body[axis], h = Math.min(dt, 0.033), f = 1 + 1.7 * h * w, det = 1 / (f + h * h * w * w), x = b.x;
    b.x = (f * x + h * b.v + h * h * w * w * target) * det; b.v = (b.v + h * w * w * (target - x)) * det;
    return b.x;
  };
  model.position.x = glide('x', shiftX, 15);
  model.position.z = glide('z', shiftZ, 15);
  model.position.y = p.customBaseModelY - glide('y', Math.max(0, Math.min(0.30, sink)), 20);
  if (!p.feet || p.legGrip < 0.02) return;

  model.updateMatrixWorld(true);
  const rest = p.customRestQuat;
  for (const s of SIDES) {
    const leg = legs[s], foot = p.feet[s];
    const poseHip = q2.copy(leg.hip.quaternion).toArray(), poseKnee = leg.knee.quaternion.toArray(), poseFoot = leg.foot.quaternion.toArray();
    leg.hip.quaternion.copy(rest[s + 'UpLeg']); leg.knee.quaternion.copy(rest[s + 'Leg']); leg.foot.quaternion.copy(rest[s + 'Foot']);
    leg.hip.updateWorldMatrix(false, true);
    const hip = leg.hip.getWorldPosition(v1);
    const heel = foot.t < 1 ? Math.sin(Math.PI * Math.min(1, foot.t * 1.5)) * 0.55 : 0; // toe-off, then flat
    const to = v2.set(foot.at.x, leg.ankleY + foot.y + heel * 0.05, foot.at.z).sub(hip);
    const far = (leg.thigh + leg.shin) * 0.992, dist = Math.min(far, Math.max(Math.abs(leg.thigh - leg.shin) + 0.02, to.length()));
    to.setLength(dist);
    // Knee bends toward the toes, slightly outward.
    const pole = v3.set(s === 'l' ? 0.22 : -0.22, 0, 1).applyQuaternion(rootQ);
    const dir = v4.copy(to).normalize();
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const cos = (leg.thigh * leg.thigh + dist * dist - leg.shin * leg.shin) / (2 * leg.thigh * dist);
    const a = Math.acos(Math.max(-1, Math.min(1, cos)));
    const knee = new THREE.Vector3().copy(dir).multiplyScalar(Math.cos(a) * leg.thigh).addScaledVector(pole, Math.sin(a) * leg.thigh).add(hip);
    const ankle = new THREE.Vector3().copy(hip).add(to);
    aim(leg.hip, leg.knee.getWorldPosition(new THREE.Vector3()).sub(hip), new THREE.Vector3().subVectors(knee, hip));
    const k = leg.knee.getWorldPosition(new THREE.Vector3());
    aim(leg.knee, leg.foot.getWorldPosition(new THREE.Vector3()).sub(k), ankle.sub(k));
    // Sole stays level with the court; the heel peels up at the start of a step.
    leg.knee.getWorldQuaternion(q3).invert();
    leg.foot.quaternion.copy(q3).multiply(rootQ).multiply(q1.setFromAxisAngle(X_AXIS, heel))
      .multiply(p.customParentRestQ[s + 'Foot']).multiply(rest[s + 'Foot']).normalize();
    if (p.legGrip < 0.99) {
      for (const [bone, pose] of [[leg.hip, poseHip], [leg.knee, poseKnee], [leg.foot, poseFoot]]) {
        q2.fromArray(pose); bone.quaternion.copy(q2.slerp(bone.quaternion, p.legGrip));
      }
    }
  }
}

// ---- Diving save ----
// Launch, stretch, land on the chest, slide, push up, stand. Angles use the same right-handed body-space channels as the
// other poses; tilt pitches the whole body forward about the hips and hip is hip height as a share of standing.
export const DIVE_SEC = 1.15, DIVE_LAND = 0.27, DIVE_UP = 0.96;
const DIVE_KEYS = [
  //  t     tilt  hip   torso head   racket arm            forearm              wrist  free arm             forearm              thigh/knee R   thigh/knee L
  [0.00, [0.30, 0.88, 0.35, -0.30, -0.80, 0.30, -0.30, -0.70, 0.30, -0.30,  0.40, -0.60, -0.30, 0.10, -0.80, -0.30, 0.20, -0.95, 1.25, -0.35, 0.95]],
  [0.13, [1.12, 0.84, -0.12, -0.45, -0.50, 0.30, -2.05, -0.20, 0.20, -0.20,  0.55, -0.50, -0.20, 1.55, -0.45, -0.10, 0.10, 0.10, 0.30, -0.35, 0.95]],
  [0.27, [1.50, 0.33, -0.22, -0.62, -0.45, 0.30, -2.30, -0.08, 0.30, -0.10,  1.05, -0.45, -0.20, 1.80, -0.55, -0.10, 0.10, 0.18, 0.55, 0.10, 0.80]],
  [0.40, [1.53, 0.23, -0.18, -0.58, -0.45, 0.30, -2.25, -0.10, 0.30, -0.10,  0.90, -0.45, -0.20, 1.75, -0.60, -0.10, 0.10, 0.10, 0.95, 0.05, 1.10]],
  [0.56, [1.50, 0.23, -0.10, -0.45, -0.60, 0.30, -1.60, -0.80, 0.30, -0.20,  0.55, -0.70, -0.20, 1.10, -1.20, -0.10, 0.10, 0.00, 0.30, 0.00, 0.35]],
  [0.74, [1.12, 0.38, 0.05, -0.55, -1.15, 0.15, -0.15, -0.35, 0.20, -0.10,  0.00, -1.15, -0.15, 0.15, -0.35, -0.10, 0.10, -1.55, 2.05, -0.55, 1.35]],
  [0.94, [0.50, 0.60, 0.35, -0.35, -0.75, 0.30, 0.15, -0.85, 0.30, -0.20,  0.00, -0.75, -0.30, -0.10, -0.70, -0.20, 0.20, -1.35, 1.75, -0.10, 1.35]],
  [1.15, [0.00, 1.00, 0.30, -0.20, -0.52, 0.36, 0.34, -0.92, 0.32, -0.24, 0.00, -0.38, -0.28, -0.30, -0.78, -0.28, 0.22, -0.44, 0.86, -0.38, 0.76]],
];
function sampleKeys(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), e = k * k * (3 - 2 * k);
  return a.map((v, n) => v + (b[n] - v) * e);
}
export const divePose = (t) => sampleKeys(DIVE_KEYS, t);
const pivotHip = new THREE.Vector3(), pivotAxis = new THREE.Vector3();
// Pitches the body about its hips, toward the dive direction, and lowers them to the floor.
export function tiltDive(p, t) {
  const [tilt, hip] = divePose(t), hipY = p.legs ? p.legs.r.hipY : 0.7;
  p.pivot.quaternion.setFromAxisAngle(pivotAxis.set(p.diveZ, 0, -p.diveX), tilt);
  pivotHip.copy(p.root.position); pivotHip.y += hipY;
  p.pivot.position.copy(pivotHip).applyQuaternion(p.pivot.quaternion).multiplyScalar(-1).add(pivotHip);
  p.pivot.position.y -= hipY * (1 - hip);
}

// ---- Reactions after a point ----
// Two each for winning and losing. The last key is held, with breathing on top, until the player walks back.
const REACTIONS = {
  win: [
    [ // gather, then drive the free fist down twice
      //  t     drop  torso x,y     head x,y      racket arm            forearm              wrist  free arm             forearm              fist
      [0.00, [0.04, 0.20, 0.00, -0.10, 0.00, -0.40, 0.25, 0.30, -0.80, 0.25, -0.20, 0.00, -0.40, -0.25, -0.30, -0.80, -0.25, 0.20, 0.4]],
      [0.20, [0.02, -0.22, 0.36, -0.26, 0.00, -0.20, 0.10, 0.10, -0.90, 0.20, -0.20, 0.00, -0.90, -0.60, 1.55, -0.70, -0.10, 0.10, 1]],
      [0.36, [0.17, 0.46, -0.34, -0.42, 0.00, 0.35, 0.10, 0.05, -1.00, 0.20, -0.20, 0.00, -0.50, -0.75, -0.35, -2.00, -0.10, 0.10, 1]],
      [0.58, [0.04, -0.08, 0.26, -0.30, 0.00, -0.10, 0.10, 0.10, -0.90, 0.20, -0.20, 0.00, -0.90, -0.60, 1.15, -1.00, -0.10, 0.10, 1]],
      [0.74, [0.15, 0.36, -0.30, -0.46, 0.00, 0.35, 0.10, 0.05, -1.00, 0.20, -0.20, 0.00, -0.45, -0.75, -0.35, -2.00, -0.10, 0.10, 1]],
      [1.10, [0.06, 0.12, -0.14, -0.28, 0.00, 0.10, 0.10, 0.15, -0.90, 0.20, -0.20, 0.00, -0.55, -0.75, -0.30, -1.85, -0.10, 0.10, 1]],
    ],
    [ // leap with the racket high, land, arms open to the crowd
      [0.00, [0.06, 0.24, 0.00, -0.10, 0.00, -0.40, 0.25, 0.30, -0.80, 0.25, -0.20, 0.00, -0.40, -0.25, -0.30, -0.80, -0.25, 0.20, 0.4]],
      [0.18, [0.19, 0.42, 0.00, -0.20, 0.00, 0.45, 0.10, 0.10, -0.60, 0.20, -0.20, 0.00, 0.45, -0.10, -0.10, -0.60, -0.20, 0.20, 1]],
      [0.40, [0.00, -0.22, 0.14, -0.32, 0.00, -0.25, 0.10, -2.05, -0.25, 0.10, -0.10, 0.00, -0.80, -0.10, 0.55, -1.70, -0.10, 0.10, 1]],
      [0.68, [0.16, 0.20, 0.08, -0.36, 0.00, -0.25, 0.10, -1.85, -0.45, 0.10, -0.10, 0.00, -0.60, -0.10, 0.20, -1.85, -0.10, 0.10, 1]],
      [0.95, [0.03, -0.16, 0.00, -0.26, 0.20, -0.20, 0.10, -1.00, -0.55, 0.10, -0.10, 0.00, -0.20, -0.10, 1.00, -0.55, -0.10, 0.10, 0]],
      [1.40, [0.03, -0.14, 0.00, -0.22, -0.20, -0.20, 0.10, -0.90, -0.60, 0.10, -0.10, 0.00, -0.20, -0.10, 0.90, -0.60, -0.10, 0.10, 0]],
    ],
  ],
  lose: [
    [ // folds over with hands on the knees, shakes the head
      [0.00, [0.05, 0.25, 0.00, -0.10, 0.00, -0.40, 0.25, 0.30, -0.80, 0.25, -0.20, 0.00, -0.40, -0.25, -0.30, -0.80, -0.25, 0.20, 0]],
      [0.22, [0.03, -0.10, 0.00, -0.34, 0.00, -0.15, 0.10, 0.25, -0.50, 0.20, -0.10, 0.00, -0.15, -0.10, -0.25, -0.50, -0.20, 0.10, 0]],
      [0.55, [0.15, 0.98, 0.00, 0.20, 0.00, -0.98, 0.20, 0.36, 0.00, -0.08, 0.25, 0.00, -0.98, -0.20, -0.36, 0.00, 0.08, -0.25, 0.2]],
      [0.78, [0.16, 1.02, 0.05, 0.28, 0.34, -0.98, 0.20, 0.36, 0.00, -0.08, 0.25, 0.00, -0.98, -0.20, -0.36, 0.00, 0.08, -0.25, 0.2]],
      [1.02, [0.15, 1.00, -0.05, 0.28, -0.34, -0.98, 0.20, 0.36, 0.00, -0.08, 0.25, 0.00, -0.98, -0.20, -0.36, 0.00, 0.08, -0.25, 0.2]],
      [1.30, [0.15, 0.98, 0.00, 0.24, 0.00, -0.98, 0.20, 0.36, 0.00, -0.08, 0.25, 0.00, -0.98, -0.20, -0.36, 0.00, 0.08, -0.25, 0.2]],
    ],
    [ // throws the head back, free hand to the forehead, then lets everything drop
      [0.00, [0.05, 0.25, 0.00, -0.10, 0.00, -0.40, 0.25, 0.30, -0.80, 0.25, -0.20, 0.00, -0.40, -0.25, -0.30, -0.80, -0.25, 0.20, 0]],
      [0.30, [0.02, -0.26, 0.10, -0.50, 0.00, 0.05, 0.05, 0.34, -0.20, 0.10, -0.10, 0.00, -1.86, -0.70, -0.44, -0.77, 0.01, -0.56, 0]],
      [0.70, [0.03, -0.22, 0.06, -0.46, 0.15, 0.05, 0.05, 0.34, -0.20, 0.10, -0.10, 0.00, -1.86, -0.70, -0.44, -0.77, 0.01, -0.56, 0]],
      [1.05, [0.07, 0.34, 0.00, 0.44, 0.00, -0.15, 0.05, 0.36, -0.15, 0.10, 0.00, 0.00, -0.15, -0.05, -0.36, -0.15, -0.10, 0.00, 0]],
      [1.60, [0.07, 0.36, 0.00, 0.46, 0.12, -0.15, 0.05, 0.36, -0.15, 0.10, 0.00, 0.00, -0.15, -0.05, -0.36, -0.15, -0.10, 0.00, 0]],
    ],
  ],
};
export function reactionPose(kind, variant, t) {
  const pose = sampleKeys(REACTIONS[kind][variant], t);
  pose[1] += Math.sin(t * (kind === 'lose' ? 5.5 : 4)) * 0.035;
  return pose;
}
// Height of the winner's leap; only the second winning reaction leaves the floor.
export function reactionLeap(kind, variant, t) {
  const k = (t - 0.22) / 0.42;
  return kind === 'win' && variant === 1 && k > 0 && k < 1 ? 4 * k * (1 - k) * 0.34 : 0;
}
