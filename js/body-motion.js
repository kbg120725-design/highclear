// Body motion for the rigged GLB characters: feet that plant on the floor and step, legs solved to reach them,
// hips that carry the weight between them, and spring-driven joints that overlap instead of moving in lockstep.
import * as THREE from 'three';

const SIDES = ['r', 'l'];
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), rootQ = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0);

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
  if (bones.rArm && bones.lArm) p.shoulderHalf = bones.rArm.getWorldPosition(v1).distanceTo(bones.lArm.getWorldPosition(v2)) / 2;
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

const STRIDE = 0.48; // a planted foot further from the hips than this is out of the leg's reach, so it must step
const other = (s) => (s === 'r' ? 'l' : 'r');
const lift = (foot, dur) => { foot.from.copy(foot.at); foot.t = 0; foot.dur = Math.max(0.09, dur); foot.rise = foot.y; foot.goal = null; };

// Badminton steps. plan: { r, l: resting spots in body space (+x = left, +z = forward), quick, toe: { r, l },
//   split: both feet hop and land wide, lunge: { foot, x, z } put that foot on a world spot and keep it there,
//   plant: { foot, x, z } step that foot out by a world offset to take the weight before hitting,
//   gait: { x, z, lead, cross } travel direction; the lead foot reaches and the other closes (chasse), or they pass (cross) }
function placeFeet(p, plan, dt) {
  const pos = p.root.position, { gait, lunge, plant } = plan;
  // Step by how the body really travels; coming out of a lunge that is faster than the player's own speed.
  const was = p.feetFrom || (p.feetFrom = { x: pos.x, z: pos.z, vx: p.vx, vz: p.vz });
  if (dt > 0) for (const [k, v] of [['x', 'vx'], ['z', 'vz']]) {
    const now = (pos[k] - was[k]) / dt; was[k] = pos[k];
    was[v] = Math.abs(now) > 12 ? p[v] : THREE.MathUtils.damp(was[v], now, 40, dt);
  }
  const { vx, vz } = was, speed = Math.hypot(vx, vz);
  const rest = (s, out) => out.set(plan[s].x, 0, plan[s].z).applyQuaternion(rootQ);
  if (!p.feet) p.feet = Object.fromEntries(SIDES.map((s) => [s, { at: rest(s, new THREE.Vector3()).setY(0).add(v5.set(pos.x, 0, pos.z)), from: new THREE.Vector3(), t: 1, dur: 0.2, y: 0, rise: 0, yaw: 0, pitch: 0 }]));
  const size = Math.min(1, speed / 2.6), fast = Math.min(1, speed / 6);
  const cycle = gait ? (gait.cross ? 0.56 - 0.12 * fast : 0.50 - 0.10 * fast) : 0;
  const stepTime = Math.max(0.13, 0.25 - speed * 0.022) * (plan.quick ? 0.75 : 1);
  // Where foot s should come down if it lands in `left` seconds.
  const landing = (s, left, out) => {
    if (lunge && s === lunge.foot) return out.set(lunge.x, 0, lunge.z);
    if (plant && s === plant.foot) return out.set(pos.x + vx * left + plant.x, 0, pos.z + vz * left + plant.z);
    rest(s, out);
    if (!gait) return out.add(v5.set(pos.x + vx * (left + stepTime * 0.35), 0, pos.z + vz * (left + stepTime * 0.35)));
    const ahead = gait.cross ? 0.12 + 0.32 * size : s === gait.lead ? 0.19 + 0.23 * size : -0.17 + 0.23 * size;
    const along = out.x * gait.x + out.z * gait.z; // keep only the sideways part of the resting spot
    const apart = gait.cross ? 0.45 : 0.75; // running feet land nearly in line
    out.x = (out.x - gait.x * along) * apart + gait.x * ahead; out.z = (out.z - gait.z * along) * apart + gait.z * ahead;
    return out.add(v5.set(pos.x + vx * left, 0, pos.z + vz * left));
  };
  for (const s of SIDES) {
    const foot = p.feet[s];
    if (foot.t < 1) {
      foot.t = Math.min(1, foot.t + dt / foot.dur);
      const k = foot.t * foot.t * (3 - 2 * foot.t);
      landing(s, (1 - foot.t) * foot.dur, v1);
      // The landing spot may still be corrected early in the step, but not as the foot comes down: that reads as a tremble.
      if (!foot.goal) foot.goal = v1.clone();
      else foot.goal.lerp(v1, 1 - Math.exp(-dt * (lunge && s === lunge.foot ? 40 : 26 * (1 - foot.t))));
      foot.at.lerpVectors(foot.from, foot.goal, k);
      foot.y = Math.sin(Math.PI * Math.pow(foot.t, 0.85)) * (0.03 + Math.min(0.055, speed * 0.011)) + foot.rise * (1 - foot.t) ** 2;
      if (foot.t >= 1) foot.y = 0;
    }
  }
  const away = (s) => Math.hypot(p.feet[s].at.x - pos.x, p.feet[s].at.z - pos.z);
  if (away('r') > 1.7 || away('l') > 1.7) { // repositioned, not running
    for (const s of SIDES) { landing(s, 0, p.feet[s].at); p.feet[s].t = 1; p.feet[s].y = 0; }
  }

  if (plan.split && !p.splitting) for (const s of SIDES) lift(p.feet[s], 0.17);
  p.splitting = plan.split;
  if (lunge && p.lunging !== lunge) lift(p.feet[lunge.foot], 0.17);
  p.lunging = lunge;
  if (plant && p.planting !== plant) lift(p.feet[plant.foot], 0.13);
  p.planting = plant;

  if (lunge) {
    p.gait = null;
    const back = p.feet[other(lunge.foot)];
    if (back.t >= 1) { // the back foot drags on its toes
      v1.set(back.at.x - pos.x, 0, back.at.z - pos.z).clampLength(0, 0.56);
      back.at.set(pos.x + v1.x, 0, pos.z + v1.z);
    }
  } else if (plant) {
    p.gait = null;
    for (const s of SIDES) if (p.feet[s].t >= 1 && (landing(s, 0, v1).distanceTo(p.feet[s].at) > 0.3 || away(s) > STRIDE)) lift(p.feet[s], 0.12); // follow the body if it is still moving
  } else if (gait) {
    const hold = Math.min(0.62, 0.52 / Math.max(0.4, speed) / cycle); // share of the cycle a foot can stay down at this speed
    if (!p.gait || p.gait.lead !== gait.lead || p.gait.cross !== gait.cross) p.gait = { lead: gait.lead, cross: gait.cross, phase: hold };
    p.gait.phase = (p.gait.phase + dt / cycle) % 1;
    for (const s of SIDES) {
      const foot = p.feet[s], u = (p.gait.phase - (s === gait.lead ? 0 : gait.cross ? 0.5 : 0.42) + 1) % 1;
      if (foot.t < 1) continue;
      const partner = p.feet[other(s)], behind = (pos.x - foot.at.x) * gait.x + (pos.z - foot.at.z) * gait.z;
      if ((u >= hold && u < 0.8 && (partner.t >= 1 || partner.t > 0.45)) || behind > 0.42 || away(s) > STRIDE) lift(foot, Math.min(1 - u, 0.6) * cycle);
    }
  } else {
    p.gait = null;
    // Standing: the foot that is furthest from its spot adjusts first.
    const err = (s) => landing(s, 0, v1).distanceTo(p.feet[s].at);
    for (const s of err('r') > err('l') ? SIDES : ['l', 'r']) {
      const foot = p.feet[s], e = err(s);
      if (foot.t >= 1 && ((p.feet[other(s)].t >= 1 || e > 0.5) && e > 0.085 || away(s) > STRIDE)) lift(foot, stepTime);
    }
  }
  for (const s of SIDES) {
    const foot = p.feet[s], front = lunge && s === lunge.foot, back = lunge && !front;
    foot.yaw = THREE.MathUtils.damp(foot.yaw, plan.toe[s], foot.t < 1 ? 26 : 9, dt);
    const roll = front ? (foot.t < 1 ? -0.45 * foot.t : 0) // heel first
      : back ? 0.75 : foot.t < 1 ? Math.sin(Math.PI * Math.min(1, foot.t * 1.5)) * 0.55 - (gait?.cross ? 0.30 * foot.t * foot.t : 0) : plan.bounce ? plan.bounce * 0.30 : 0;
    foot.pitch = THREE.MathUtils.damp(foot.pitch, roll, 32, dt);
  }
  p.flight = THREE.MathUtils.damp(p.flight || 0, p.feet.r.t < 1 && p.feet.l.t < 1 ? (plan.split ? 0.10 : 0.075) : 0, 20, dt);
}

function aim(bone, from, to) { // rotate a bone in world space so that direction `from` points along `to`
  q1.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(q2);
  bone.parent.getWorldQuaternion(q3).invert();
  bone.quaternion.copy(q3).multiply(q1).multiply(q2).normalize();
  bone.updateWorldMatrix(false, true);
}

// stance is the plan described at placeFeet. grounded = false hands the legs back to the pose.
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
    if (stance.bounce !== undefined) { p.sway = (p.sway || 0) + dt * 3.1; shiftX += Math.sin(p.sway) * 0.035; } // weight rolls from foot to foot
    for (const s of SIDES) {
      const leg = legs[s], foot = p.feet[s], len = (leg.thigh + leg.shin) * 0.985;
            const flat = Math.min(len * 0.9, Math.hypot(foot.at.x - p.root.position.x, foot.at.z - p.root.position.z) * (stance.lunge ? 0.95 : 0.85));
      if (foot.t >= 1 || stance.lunge && foot.t > 0.25) sink = Math.max(sink, leg.hipY - leg.ankleY - Math.sqrt(len * len - flat * flat));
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
  model.position.y = p.customBaseModelY - glide('y', Math.max(0, Math.min(0.38, sink)), stance.lunge ? 30 : 20);
  if (!p.feet || p.legGrip < 0.02) return;

  model.updateMatrixWorld(true);
  const rest = p.customRestQuat;
  for (const s of SIDES) {
    const leg = legs[s], foot = p.feet[s];
    const poseHip = q2.copy(leg.hip.quaternion).toArray(), poseKnee = leg.knee.quaternion.toArray(), poseFoot = leg.foot.quaternion.toArray();
    leg.hip.quaternion.copy(rest[s + 'UpLeg']); leg.knee.quaternion.copy(rest[s + 'Leg']); leg.foot.quaternion.copy(rest[s + 'Foot']);
    leg.hip.updateWorldMatrix(false, true);
    const hip = leg.hip.getWorldPosition(v1);
    const far = (leg.thigh + leg.shin) * 0.992;
    let heel = foot.pitch;
    const to = v2.set(foot.at.x, leg.ankleY + foot.y + Math.max(0, heel) * 0.11, foot.at.z).sub(hip);
    const short = to.length() - far;
    // A stretched leg rolls up onto the toes instead of dragging the foot; eased both ways, or the heel chatters.
    foot.roll = THREE.MathUtils.damp(foot.roll || 0, foot.t >= 1 ? Math.max(0, Math.min(0.85, (short + 0.03) * 7)) : 0, 16, dt);
    const roll = foot.roll * (1 - Math.max(0, Math.min(1, heel / 0.95)));
    if (roll > 0.001) {
      const flat = Math.hypot(to.x, to.z) || 1;
      heel += roll; to.y += roll * 0.11; to.x -= to.x / flat * roll * 0.05; to.z -= to.z / flat * roll * 0.05;
    }
    const dist = Math.min(far, Math.max(Math.abs(leg.thigh - leg.shin) + 0.02, to.length()));
    to.setLength(dist);
    // Knee bends toward the toes, slightly outward.
    const pole = v3.set(Math.sin(foot.yaw) + (s === 'l' ? 0.1 : -0.1), 0, Math.cos(foot.yaw)).applyQuaternion(rootQ);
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
    leg.foot.quaternion.copy(q3).multiply(rootQ).multiply(q1.setFromAxisAngle(Y_AXIS, foot.yaw)).multiply(q1.setFromAxisAngle(X_AXIS, heel))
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
  const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0 || 1))), e = k * k * (3 - 2 * k);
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

// ---- Strokes played below the shoulder, and the two waiting positions ----
// Where the arms and racket are, not joint angles: elbow, hand and racket head relative to the middle of the shoulders,
// for a right-hander (-x = racket side, +z = net, +y = up). face is the way the strings look at contact.
const BALANCE = [0.36, -0.03, -0.14, 0.50, 0.05, -0.24], GUARD_ARM = [0.36, -0.17, 0.02, 0.36, -0.18, 0.22];
//     t    torso x,y     elbow                hand                 racket head
const READY_END = [1.00, [0.28, -0.16, -0.31, -0.19, 0.03, -0.25, -0.10, 0.19, -0.12, 0.42, 0.64, ...GUARD_ARM]];
const GUARD_END = [1.00, [0.42, -0.04, -0.31, -0.19, 0.05, -0.20, -0.16, 0.20, -0.07, -0.34, 0.87, ...GUARD_ARM]];
const STROKES = {
  ready: { face: [1, 0, 0.2], keys: [READY_END, READY_END] },
  guard: { face: [0.5, 0.6, 0.6], keys: [GUARD_END, GUARD_END] },
  // Lift from a lunge: racket laid back behind the hand, swung through low, finishing over the free shoulder.
  fhUnder: { face: [0, 0.6, 0.8], keys: [
    [0.08, [0.40, -0.35, -0.36, -0.14, -0.06, -0.43, -0.16, 0.10, -0.73, -0.25, -0.44, ...BALANCE]],
    [0.34, [0.46, 0.05, -0.30, -0.14, 0.14, -0.34, -0.24, 0.32, -0.36, -0.55, 0.93, ...BALANCE]],
    [0.60, [0.26, 0.34, -0.26, -0.02, 0.18, -0.10, 0.10, 0.34, 0.16, 0.66, 0.62, ...BALANCE]], READY_END] },
  // Racket shoulder turns to the net, elbow leads across the body, forearm turns out.
  bhUnder: { face: [0, 0.6, 0.8], keys: [
    [0.08, [0.40, 0.45, -0.20, -0.08, 0.20, -0.02, -0.15, 0.17, 0.46, -0.30, -0.17, ...BALANCE]],
    [0.34, [0.46, 0.12, -0.22, -0.12, 0.20, -0.14, -0.22, 0.36, -0.12, -0.55, 0.98, ...BALANCE]],
    [0.60, [0.26, -0.22, -0.30, 0.00, 0.16, -0.36, 0.12, 0.28, -0.62, 0.66, 0.55, ...BALANCE]], READY_END] },
  // Net shot: arm out early, almost no swing.
  fhHairpin: { face: [0, 1, 0.35], keys: [
    [0.08, [0.34, -0.12, -0.28, -0.14, 0.14, -0.30, -0.10, 0.32, -0.38, -0.06, 0.98, ...BALANCE]],
    [0.34, [0.38, 0.02, -0.26, -0.08, 0.18, -0.26, -0.02, 0.36, -0.28, 0.00, 1.05, ...BALANCE]],
    [0.66, [0.34, 0.08, -0.26, -0.06, 0.18, -0.24, 0.04, 0.34, -0.18, 0.22, 0.98, ...BALANCE]], READY_END] },
  bhHairpin: { face: [0, 1, 0.35], keys: [
    [0.08, [0.34, 0.26, -0.20, -0.12, 0.20, -0.08, -0.08, 0.32, 0.04, -0.06, 0.98, ...BALANCE]],
    [0.34, [0.38, 0.12, -0.22, -0.07, 0.20, -0.12, 0.00, 0.36, -0.12, 0.02, 1.05, ...BALANCE]],
    [0.66, [0.34, 0.02, -0.24, -0.05, 0.18, -0.16, 0.05, 0.34, -0.24, 0.24, 0.98, ...BALANCE]], READY_END] },
  // Smash defence: feet stay wide, elbow in front of the ribs, short push from the forearm.
  fhGuard: { face: [0, 0.4, 0.9], keys: [
    [0.08, [0.42, -0.26, -0.35, -0.17, 0.00, -0.37, -0.20, 0.16, -0.81, -0.36, 0.46, ...GUARD_ARM]],
    [0.34, [0.42, 0.00, -0.32, -0.17, 0.10, -0.34, -0.20, 0.28, -0.44, -0.46, 0.90, ...GUARD_ARM]],
    [0.58, [0.30, 0.16, -0.30, -0.12, 0.14, -0.16, 0.02, 0.30, 0.08, 0.55, 0.68, ...GUARD_ARM]], GUARD_END] },
  bhGuard: { face: [0, 0.4, 0.9], keys: [
    [0.08, [0.42, 0.22, -0.26, -0.15, 0.15, -0.08, -0.17, 0.18, 0.38, -0.43, 0.42, ...GUARD_ARM]],
    [0.34, [0.42, 0.06, -0.26, -0.15, 0.16, -0.14, -0.17, 0.32, -0.08, -0.42, 0.96, ...GUARD_ARM]],
    [0.58, [0.30, -0.10, -0.30, -0.06, 0.16, -0.28, 0.08, 0.30, -0.48, 0.60, 0.62, ...GUARD_ARM]], GUARD_END] },
  // Round the head: the hand stays beside the head, the racket goes over it to the other shoulder. Contact at 0.21.
  fhRound: { face: [0, 0, 1], handShift: 0.2, keys: [
    [0.06, [0, 0, -0.36, 0.06, -0.10, -0.38, 0.30, -0.10, -0.52, 0.72, -0.62, ...BALANCE]],
    [0.21, [0, 0, -0.38, 0.16, 0.02, -0.28, 0.38, 0.06, 0.20, 0.84, 0.18, ...BALANCE]],
    [0.40, [0, 0, -0.24, 0.02, 0.24, -0.10, 0.02, 0.38, 0.34, -0.34, 0.74, ...BALANCE]],
    [0.62, [0, 0, -0.26, -0.14, 0.16, -0.14, -0.20, 0.30, 0.12, -0.30, 0.84, ...GUARD_ARM]], READY_END] },
  // Forehand overhead, seen from hips that are side-on: elbow out at shoulder height and bent square, racket up, free arm
  // on the shuttle; the racket drops behind the back as the elbow comes up, then the arm unfolds. Contact at 0.21.
  fhOver: { face: [0, 0, 1], handShift: 0.25, keys: [
    [0.07, [0, 0, -0.37, 0.03, -0.03, -0.35, 0.20, 0.02, -0.27, 0.87, -0.14, 0.34, 0.10, 0.08, 0.44, 0.24, 0.16]],
    [0.13, [0, 0, -0.35, 0.12, 0.02, -0.38, 0.24, -0.08, -0.54, -0.26, -0.44, 0.35, 0.00, 0.06, 0.42, 0.06, 0.18]],
    [0.20, [0, 0, -0.30, 0.17, 0.05, -0.28, 0.34, 0.10, -0.12, 0.98, 0.32, 0.36, -0.10, -0.02, 0.28, -0.06, 0.14]],
    [0.27, [0, 0, -0.34, 0.10, 0.14, -0.36, 0.20, 0.28, -0.20, 0.58, 0.84, 0.36, -0.12, -0.06, 0.28, -0.12, 0.10]],
    [0.40, [0, 0, -0.30, -0.06, 0.18, -0.24, -0.08, 0.33, 0.12, -0.32, 0.88, 0.36, -0.10, -0.08, 0.34, -0.10, 0.10]],
    [0.56, [0, 0, -0.27, -0.14, 0.16, -0.08, -0.20, 0.26, 0.34, -0.66, 0.50, ...GUARD_ARM]],
    [0.78, [0, 0, -0.29, -0.18, 0.10, -0.18, -0.16, 0.22, 0.12, 0.00, 0.86, ...GUARD_ARM]], READY_END] },
  fhDrive: { face: [0, 0, 1], keys: [
    [0.08, [0.22, -0.50, -0.36, -0.05, -0.06, -0.39, 0.06, 0.06, -0.71, 0.29, -0.48, ...BALANCE]],
    [0.34, [0.28, 0.04, -0.32, -0.06, 0.14, -0.36, -0.02, 0.32, -0.42, 0.06, 0.98, ...BALANCE]],
    [0.60, [0.24, 0.36, -0.24, -0.05, 0.20, -0.06, -0.02, 0.32, 0.46, 0.10, 0.72, ...GUARD_ARM]], READY_END] },
  bhDrive: { face: [0, 0, 1], keys: [
    [0.08, [0.22, 0.50, -0.22, -0.04, 0.18, -0.04, -0.03, 0.17, 0.42, 0.15, -0.25, ...BALANCE]],
    [0.34, [0.28, 0.12, -0.24, -0.05, 0.20, -0.18, -0.02, 0.36, -0.18, 0.06, 1.04, ...BALANCE]],
    [0.60, [0.24, -0.24, -0.32, -0.03, 0.16, -0.44, 0.00, 0.26, -0.95, 0.12, 0.60, ...BALANCE]], READY_END] },
};
export const strokePose = (name, at) => (STROKES[name] ? sampleKeys(STROKES[name].keys, at) : null);

const chest = new THREE.Vector3(), elbow = new THREE.Vector3(), hand = new THREE.Vector3(), tip = new THREE.Vector3(), shoulder = new THREE.Vector3();
const w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), w3 = new THREE.Vector3(), w4 = new THREE.Vector3(), axis = new THREE.Vector3(), qTurn = new THREE.Quaternion();

// Eyes on the shuttle: the gaze moves through the world at a human pace and the neck takes out whatever the chest does.
// Returns head pitch and yaw relative to the chest. Call after the spine has been posed.
export function gazeHead(p, target, dt) {
  const chestBone = p.customBones.spine2, rest = p.customRestQuat.spine2;
  p.root.updateWorldMatrix(true, true);
  const head = p.customBones.head.getWorldPosition(w1), net = p.attackDir;
  const dx = target.x - head.x, dz = target.z - head.z, dist = Math.hypot(dx, dz);
  // Straight overhead there is no left or right, so the closer it gets the more the face simply stays to the net.
  const k = Math.max(0, Math.min(1, (dist - 0.35) / 0.9));
  const wantYaw = THREE.MathUtils.clamp(Math.atan2(dx * net, Math.max(0.25, dz * net)), -1.1, 1.1) * k; // 0 = facing the net, + = toward +x * net
  const wantPitch = THREE.MathUtils.clamp(Math.atan2(target.y - head.y, Math.max(0.5, dist)), -0.6, 0.72);
  const g = p.gaze || (p.gaze = { yaw: wantYaw, pitch: wantPitch });
  const ease = 1 - Math.exp(-10 * dt), limit = 4.5 * dt;
  g.yaw += THREE.MathUtils.clamp((wantYaw - g.yaw) * ease, -limit, limit);
  g.pitch += THREE.MathUtils.clamp((wantPitch - g.pitch) * ease, -limit, limit);
  w2.set(Math.sin(g.yaw) * Math.cos(g.pitch) * net, Math.sin(g.pitch), Math.cos(g.yaw) * Math.cos(g.pitch) * net);
  chestBone.getWorldQuaternion(q1).multiply(q2.copy(rest).invert()).multiply(q3.copy(p.customParentRestQ.spine2).invert());
  w2.applyQuaternion(q1.invert());
  return [THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(w2.y, -1, 1)), -0.85, 0.6), THREE.MathUtils.clamp(Math.atan2(w2.x, w2.z), -1.3, 1.3)];
}

const RACKET_REACH = 0.70; // grip to the middle of the strings

function twist(bone, axisWorld, angle) { // turn a bone about a world axis through its own joint
  bone.getWorldQuaternion(q2); bone.parent.getWorldQuaternion(q3).invert();
  bone.quaternion.copy(q3).multiply(q1.setFromAxisAngle(axisWorld, angle)).multiply(q2).normalize();
  bone.updateWorldMatrix(false, true);
}
function angleAbout(n, a, b) { // signed angle from a to b, seen along n
  a.addScaledVector(n, -a.dot(n)); b.addScaledVector(n, -b.dot(n));
  if (a.lengthSq() < 1e-4 || b.lengthSq() < 1e-4) return 0;
  a.normalize(); b.normalize();
  return Math.atan2(w4.crossVectors(a, b).dot(n), a.dot(b));
}
function reachArm(bones, rest, s, elbowAt, handAt) {
  const up = bones[s + 'Arm'], fore = bones[s + 'Fore'], wrist = bones[s + 'Hand'];
  for (const k of ['Arm', 'Fore', 'Hand']) bones[s + k].quaternion.copy(rest[s + k]);
  up.updateWorldMatrix(true, true);
  up.getWorldPosition(shoulder);
  const a = fore.getWorldPosition(w1).distanceTo(shoulder), b = wrist.getWorldPosition(w2).distanceTo(w1);
  const dir = w3.subVectors(handAt, shoulder), d = Math.max(0.12, Math.min((a + b) * 0.985, dir.length()));
  dir.normalize();
  const pole = axis.subVectors(elbowAt, shoulder); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const cos = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const bend = w4.copy(dir).multiplyScalar(cos).addScaledVector(pole, Math.sqrt(1 - cos * cos)); // toward the elbow
  aim(up, w1.sub(shoulder), bend);
  fore.getWorldPosition(w1);
  w4.copy(shoulder).addScaledVector(dir, d).sub(w1);
  aim(fore, wrist.getWorldPosition(w2).sub(w1), w4);
}
// Puts both arms where the pose says and, near contact, the strings on the shuttle. weight blends from the joint-angle pose.
// Loose arms: they trail behind when the body sets off, swing on when it stops, and pump a little with the steps.
const SWAY = [[2, 0.4], [5, 0.9], [8, 1.5], [11, 0.7], [14, 1.5]]; // first index of each point in a pose, and how freely it moves
function looseArms(p, x, h, dt) {
  const pos = p.root.position, was = p.armSwing || (p.armSwing = { x: pos.x, y: pos.y, z: pos.z, vx: 0, vy: 0, vz: 0, lx: 0, ly: 0, lz: 0 });
  const out = x.slice();
  if (!(dt > 0)) return out;
  for (const k of ['x', 'y', 'z']) {
    const v = (pos[k] - was[k]) / dt; was[k] = pos[k];
    was['v' + k] = THREE.MathUtils.damp(was['v' + k], Math.abs(v) > 12 ? 0 : v, 30, dt);
    was['l' + k] = THREE.MathUtils.damp(was['l' + k], was['v' + k], 6.5, dt);
  }
  w1.set(was.lx - was.vx, (was.ly - was.vy) * 1.6, was.lz - was.vz).multiplyScalar(0.045).clampLength(0, 0.16).applyQuaternion(qTurn.copy(rootQ).invert());
  const beat = p.gait ? Math.sin(p.gait.phase * Math.PI * 2) * (p.gait.cross ? 0.13 : 0.06) : 0;
  const lift = p.gait ? Math.cos(p.gait.phase * Math.PI * 4) * 0.03 : Math.sin((p.sway || 0) * 2) * 0.014;
  for (const [i, k] of SWAY) {
    out[i] += w1.x * h * k; out[i + 1] += (w1.y + lift) * k; out[i + 2] += (w1.z + (i > 10 ? beat : -beat * 0.5)) * k;
  }
  return out;
}
export function poseArms(p, name, pose, h, weight, target, targetWeight, dt, loose) {
  const bones = p.customBones, rest = p.customRestQuat, rk = h === 1 ? 'r' : 'l', fr = h === 1 ? 'l' : 'r';
  p.armGrip = THREE.MathUtils.damp(p.armGrip || 0, weight, 20, dt);
  if (p.armGrip < 0.02) { p.armPose = null; return; }
  const fresh = !p.armPose, now = p.armPose || (p.armPose = { x: [], v: [] });
  if (pose) for (let i = 2; i < 17; i++) { // critically damped, so the points glide instead of jumping between poses
    const goal = pose[i], x = fresh ? goal : now.x[i], v = fresh ? 0 : now.v[i], w = loose ? 17 : i < 11 ? 46 : 20, step = Math.min(dt, 0.033);
    const det = 1 / (1 + 2 * step * w + step * step * w * w);
    now.v[i] = (v + step * w * w * (goal - x)) * det; now.x[i] = x + now.v[i] * step;
  }
  if (name) p.armName = name;
  p.root.updateWorldMatrix(true, true);
  p.root.getWorldQuaternion(rootQ);
  chest.copy(bones.rArm.getWorldPosition(w1)).add(bones.lArm.getWorldPosition(w2)).multiplyScalar(0.5);
  const points = looseArms(p, now.x, h, dt), ease = p.armLoose = THREE.MathUtils.damp(p.armLoose || 0, loose ? 1 : 0, 14, dt);
  const mix = (i) => now.x[i] + (points[i] - now.x[i]) * ease;
  const narrow = p.shoulderHalf ? 0.188 - p.shoulderHalf : 0; // poses were drawn for 0.188 m from spine to shoulder
  const at = (i, out) => out.set((mix(i) + (i < 11 ? narrow : -narrow)) * h, mix(i + 1), mix(i + 2)).applyQuaternion(rootQ).add(chest);
  const names = [rk + 'Arm', rk + 'Fore', rk + 'Hand', fr + 'Arm', fr + 'Fore'], before = names.map((n) => bones[n].quaternion.toArray());

  at(2, elbow); at(5, hand); at(8, tip);
  if (target && targetWeight > 0) {
    w1.subVectors(target, tip).clampLength(0, 0.75).multiplyScalar(targetWeight);
    const along = STROKES[p.armName].handShift ?? 1;
    tip.add(w1); hand.addScaledVector(w1, along); elbow.addScaledVector(w1, along * 0.5);
  }
  const wrist = bones[rk + 'Hand'], fore = bones[rk + 'Fore'], racket = p.activeRacket;
  reachArm(bones, rest, rk, elbow, hand);
  racket.rotation.set(0.22, 0, -1.18);
  const shaft = (out) => { racket.updateWorldMatrix(true, false); return out.set(0, 1, 0).transformDirection(racket.matrixWorld); };
  // Forearm turns the palm first (pronation and supination), the wrist does the rest.
  const wanted = new THREE.Vector3().subVectors(tip, wrist.getWorldPosition(w1)).normalize();
  axis.subVectors(w1, fore.getWorldPosition(w2)).normalize();
  twist(fore, axis, Math.max(-1.5, Math.min(1.5, angleAbout(axis, shaft(w2), w3.copy(wanted)) * 0.85)));
  aim(wrist, shaft(w2), w3.subVectors(tip, racket.getWorldPosition(w1)));
  const [fx, fy, fz] = STROKES[p.armName].face;
  shaft(axis);
  const turn = angleAbout(axis, w2.set(0, 0, 1).transformDirection(racket.matrixWorld), w3.set(fx * h, fy, fz).applyQuaternion(rootQ));
  racket.rotateY(Math.abs(turn) > Math.PI / 2 ? turn - Math.sign(turn) * Math.PI : turn); // both sides of the strings are alike

  at(11, elbow); at(14, hand);
  reachArm(bones, { ...rest, [fr + 'Hand']: bones[fr + 'Hand'].quaternion.clone() }, fr, elbow, hand);
  if (p.armGrip < 0.98) names.forEach((n, i) => { const b = bones[n].quaternion; b.copy(qTurn.fromArray(before[i]).slerp(b, p.armGrip)); });
}

// Overheads keep their joint-angle swing; around contact wrist, elbow and shoulder give way just enough for the strings to meet the shuttle.
const tipOf = (racket, out) => out.set(0, RACKET_REACH, 0).applyMatrix4(racket.matrixWorld);
export function meetShuttle(p, h, target, weight) {
  if (weight <= 0) return;
  const s = h === 1 ? 'r' : 'l', racket = p.activeRacket, chain = ['Hand', 'Fore', 'Arm'].map((k) => p.customBones[s + k]);
  const before = chain.map((b) => b.quaternion.toArray());
  chain[2].updateWorldMatrix(true, true);
  for (let round = 0; round < 4; round++) for (const bone of chain) {
    bone.getWorldPosition(shoulder);
    const from = tipOf(racket, w1).sub(shoulder).normalize(), to = w2.subVectors(target, shoulder).normalize();
    const angle = Math.min(bone === chain[0] ? 0.25 : 0.5, from.angleTo(to));
    if (angle > 0.005) twist(bone, axis.crossVectors(from, to).normalize(), angle);
  }
  if (weight < 1) chain.forEach((b, i) => b.quaternion.copy(qTurn.fromArray(before[i]).slerp(b.quaternion, weight)));
}

// ---- Grip ----
// Bends each finger until its joints rest on the handle, once per hand. Returns bone name -> quaternion for both grips:
// forehand (thumb wrapped beside the middle finger, index a little higher) and backhand (thumb flat along the handle).
const HANDLE_SKIN = 0.0155 + 0.0115; // handle radius plus half a finger
export function solveGrip(p) {
  const pre = p.handedness === 'left' ? 'L_' : 'R_', side = pre === 'R_' ? 1 : -1, racket = p.activeRacket;
  const bones = p.customFingerBones, rest = p.customFingerRestQ, turnE = new THREE.Euler(), turnQ = new THREE.Quaternion();
  const keep = racket.quaternion.clone();
  racket.rotation.set(0.22, 0, -1.18);
  racket.updateWorldMatrix(true, false);
  const chain = (name) => [1, 2, 3].map((n) => bones[pre + name + n]);
  const place = (name, a) => chain(name).forEach((b, i) => {
    turnE.set(a[i * 3] * side, a[i * 3 + 1], a[i * 3 + 2] * side);
    b.quaternion.copy(rest[pre + name + (i + 1)]).multiply(turnQ.setFromEuler(turnE));
  });
  const points = (name) => { // second joint, third joint and fingertip, in racket space (y runs up the handle)
    const [a, b, c] = chain(name);
    a.updateWorldMatrix(false, true);
    const tipAt = c.localToWorld(c.position.clone().multiplyScalar(0.85));
    return [b.getWorldPosition(new THREE.Vector3()), c.getWorldPosition(new THREE.Vector3()), tipAt].map((v) => racket.worldToLocal(v));
  };
  const search = (name, start, free, cost) => { // coordinate descent: a handful of joints, a smooth cost
    const a = start.slice(); place(name, a);
    let best = cost(points(name), a);
    for (let step = 0.4; step > 0.02; step *= 0.6) for (let round = 0; round < 3; round++) for (const i of free) for (const d of [step, -step]) {
      const was = a[i]; a[i] = was + d; place(name, a);
      const now = cost(points(name), a);
      if (now < best) best = now; else a[i] = was;
    }
    place(name, a);
    return chain(name).map((b) => b.quaternion.clone());
  };
  const gap = (v) => (Math.hypot(v.x, v.z) - HANDLE_SKIN) ** 2;
  const grip = { hand: p.handedness, forehand: {}, backhand: {} };
  const store = (into, name, quats) => quats.forEach((q, i) => { into[pre + name + (i + 1)] = q; });
  for (const [n, name] of ['Index', 'Mid', 'Ring', 'Pinky'].entries()) {
    const base = racket.worldToLocal(bones[pre + name + '1'].getWorldPosition(new THREE.Vector3())), high = base.y + (n ? 0 : 0.014);
    const quats = search(name, [0.9, 0, 0, 1.1, 0, 0, 0.8, 0, 0], [0, 3, 6, 2], (at, a) => {
      let c = gap(at[0]) + gap(at[1]) + gap(at[2]) * 1.5 + (at[2].y - high) ** 2 * 0.5;
      // Stay near a natural curl, so neighbouring fingers lie side by side.
      return c + ((a[0] - 0.95) ** 2 + (a[3] - 1.15) ** 2 + (a[6] - 0.8) ** 2) * 0.00022 + a[2] ** 2 * 0.0006;
    });
    store(grip.forehand, name, quats); store(grip.backhand, name, quats);
  }
  const root = racket.worldToLocal(bones[pre + 'Thumb1'].getWorldPosition(new THREE.Vector3()));
  const palm = Math.sign(root.z) || 1;
  for (const [into, goal] of [['forehand', new THREE.Vector3(-0.010, root.y + 0.020, palm * 0.026)], ['backhand', new THREE.Vector3(0.012, root.y + 0.070, palm * 0.025)]]) {
    store(grip[into], 'Thumb', search('Thumb', [0.4, 0, 0.3, 0.3, 0, 0, 0.2, 0, 0], [0, 1, 2, 3, 5, 6, 8], (at, a) => {
      let c = at[2].distanceToSquared(goal) * 1.5 + gap(at[1]);
      const near = Math.hypot(at[0].x, at[0].z) - HANDLE_SKIN; if (near < 0) c += near * near * 3; // never through the handle
      return c + a.reduce((sum, v, i) => sum + v * v * (i === 1 ? 0.0006 : 0.00012) + Math.max(0, Math.abs(v) - 0.8) ** 2 * 0.004, 0); // a thumb only bends so far
    }));
  }
  racket.quaternion.copy(keep);
  return grip;
}
// Overhead swings whip the racket inside the hand; hand most of that turn to the wrist so the fingers stay on the handle.
const gripRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0, -1.18));
export function wristTakesTurn(p, h) {
  const racket = p.activeRacket, wrist = p.customBones[(h === 1 ? 'r' : 'l') + 'Hand'];
  q1.copy(racket.quaternion).multiply(q2.copy(gripRest).invert()); // turn beyond the resting grip, in hand space
  const angle = 2 * Math.acos(Math.min(1, Math.abs(q1.w)));
  if (angle < 0.01) return;
  q3.identity().slerp(q1, Math.min(1, 0.55 / angle));
  wrist.quaternion.multiply(q3);
  racket.quaternion.premultiply(q3.invert());
}
