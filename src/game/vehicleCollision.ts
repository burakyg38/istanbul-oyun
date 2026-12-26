/**
 * Pure, oriented 3-sphere vehicle capsule collision solver with sub-stepping
 * and instant-stop + gentle bounce-back impact response.
 *
 * Models the car as Front / Center / Rear circles aligned with the vehicle's
 * heading so bumpers stop cleanly flush against buildings, trees, poles, benches,
 * and other models without inflating the car's width in narrow city lanes.
 */

export interface BoxObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
  minY?: number;
  maxY?: number;
  id?: string;
}

export interface VehicleBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface VehicleFootprint {
  /** Radius of each capsule sphere (~half the vehicle width) */
  halfWidth: number;
  /** Distance from vehicle center to front/rear sphere centers */
  halfSpan: number;
}

export interface VehicleObstacles {
  boxes: ReadonlyArray<BoxObstacle>;
  circles: ReadonlyArray<CircleObstacle>;
  ignoreCircleId?: string;
}

export interface ResolveVehicleResult {
  x: number;
  z: number;
  hit: boolean;
  normalX: number;
  normalZ: number;
  maxPenetration: number;
}

export interface StepVehicleMotionInput {
  x: number;
  z: number;
  headingRad: number;
  speed: number;
  dt: number;
  footprint: VehicleFootprint;
  obstacles: VehicleObstacles;
  bounds: VehicleBounds;
}

export interface StepVehicleMotionResult {
  x: number;
  z: number;
  hit: boolean;
  /** Resulting longitudinal speed after impact (0 at creep, light rebound at higher speed) */
  nextSpeed: number;
  /** 0..1 normalized impact intensity for audio & camera shake (0 on gentle creep) */
  impactIntensity: number;
  normalX: number;
  normalZ: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Computes a snug 3-sphere capsule footprint from scaled vehicle dimensions.
 */
export function buildVehicleFootprint(width: number, length: number): VehicleFootprint {
  const halfWidth = clamp(width * 0.48, 0.72, 1.55);
  const halfLength = clamp(length * 0.49, halfWidth, 3.6);
  const halfSpan = Math.max(0, halfLength - halfWidth);
  return { halfWidth, halfSpan };
}

/**
 * Resolves a single ground-level circle of `radius` against an AABB box,
 * including exact minimum-axis escape if the circle center is strictly inside.
 */
function pushCircleFromBox(
  cx: number,
  cz: number,
  radius: number,
  b: BoxObstacle,
): { dx: number; dz: number; pen: number } | null {
  if (b.minY !== undefined && b.minY >= 1.8) return null;
  if (b.maxY !== undefined && b.maxY <= 0.05) return null;

  const closestX = clamp(cx, b.minX, b.maxX);
  const closestZ = clamp(cz, b.minZ, b.maxZ);
  const rx = cx - closestX;
  const rz = cz - closestZ;
  const dSq = rx * rx + rz * rz;

  if (dSq >= radius * radius) return null;

  if (dSq > 1e-8) {
    const d = Math.sqrt(dSq);
    const pen = radius - d;
    return { dx: (rx / d) * pen, dz: (rz / d) * pen, pen };
  }

  // Circle center is inside the box: push out along the shallowest face
  const left = cx - b.minX;
  const right = b.maxX - cx;
  const top = cz - b.minZ;
  const bottom = b.maxZ - cz;
  const minSide = Math.min(left, right, top, bottom);

  if (minSide === left) {
    const pen = left + radius;
    return { dx: -pen, dz: 0, pen };
  }
  if (minSide === right) {
    const pen = right + radius;
    return { dx: pen, dz: 0, pen };
  }
  if (minSide === top) {
    const pen = top + radius;
    return { dx: 0, dz: -pen, pen };
  }
  const pen = bottom + radius;
  return { dx: 0, dz: pen, pen };
}

function pushCircleFromCircle(
  cx: number,
  cz: number,
  radius: number,
  c: CircleObstacle,
): { dx: number; dz: number; pen: number } | null {
  if (c.minY !== undefined && c.minY >= 1.8) return null;
  if (c.maxY !== undefined && c.maxY <= 0.05) return null;

  const rx = cx - c.x;
  const rz = cz - c.z;
  const minDist = radius + c.radius;
  const dSq = rx * rx + rz * rz;
  if (dSq >= minDist * minDist) return null;

  if (dSq > 1e-8) {
    const d = Math.sqrt(dSq);
    const pen = minDist - d;
    return { dx: (rx / d) * pen, dz: (rz / d) * pen, pen };
  }
  return { dx: minDist, dz: 0, pen: minDist };
}

/**
 * Resolves the oriented 3-sphere vehicle capsule at `(x, z)` against all obstacles and map bounds.
 */
export function resolveVehicleAt(
  x: number,
  z: number,
  headingRad: number,
  footprint: VehicleFootprint,
  obstacles: VehicleObstacles,
  bounds: VehicleBounds,
): ResolveVehicleResult {
  const fwdX = Math.sin(headingRad);
  const fwdZ = Math.cos(headingRad);
  const r = footprint.halfWidth;
  const offsets = footprint.halfSpan > 0.05 ? [-footprint.halfSpan, 0, footprint.halfSpan] : [0];

  let px = x;
  let pz = z;
  let hit = false;
  let accNx = 0;
  let accNz = 0;
  let maxPen = 0;

  for (let iter = 0; iter < 4; iter++) {
    let iterMoved = false;

    for (let s = 0; s < offsets.length; s++) {
      const off = offsets[s];
      const sx = px + fwdX * off;
      const sz = pz + fwdZ * off;

      // World map bounds check per sphere so bumpers cannot clip outside quay/city edge
      if (sx - r < bounds.minX) {
        const pen = bounds.minX - (sx - r);
        px += pen;
        accNx += 1;
        maxPen = Math.max(maxPen, pen);
        hit = true;
        iterMoved = true;
      } else if (sx + r > bounds.maxX) {
        const pen = sx + r - bounds.maxX;
        px -= pen;
        accNx -= 1;
        maxPen = Math.max(maxPen, pen);
        hit = true;
        iterMoved = true;
      }

      const szAfterX = pz + fwdZ * off;
      if (szAfterX - r < bounds.minZ) {
        const pen = bounds.minZ - (szAfterX - r);
        pz += pen;
        accNz += 1;
        maxPen = Math.max(maxPen, pen);
        hit = true;
        iterMoved = true;
      } else if (szAfterX + r > bounds.maxZ) {
        const pen = szAfterX + r - bounds.maxZ;
        pz -= pen;
        accNz -= 1;
        maxPen = Math.max(maxPen, pen);
        hit = true;
        iterMoved = true;
      }

      // All box obstacles (buildings, Starbucks walls/door, district landmarks)
      for (let i = 0; i < obstacles.boxes.length; i++) {
        const push = pushCircleFromBox(px + fwdX * off, pz + fwdZ * off, r, obstacles.boxes[i]);
        if (push) {
          px += push.dx;
          pz += push.dz;
          const len = Math.hypot(push.dx, push.dz) || 1;
          accNx += push.dx / len;
          accNz += push.dz / len;
          maxPen = Math.max(maxPen, push.pen);
          hit = true;
          iterMoved = true;
        }
      }

      // All circle obstacles (trees, streetlamps, benches, hydrants, fountain, gazebo, lighthouse, other models)
      for (let i = 0; i < obstacles.circles.length; i++) {
        const col = obstacles.circles[i];
        if (obstacles.ignoreCircleId && col.id === obstacles.ignoreCircleId) continue;
        const push = pushCircleFromCircle(px + fwdX * off, pz + fwdZ * off, r, col);
        if (push) {
          px += push.dx;
          pz += push.dz;
          const len = Math.hypot(push.dx, push.dz) || 1;
          accNx += push.dx / len;
          accNz += push.dz / len;
          maxPen = Math.max(maxPen, push.pen);
          hit = true;
          iterMoved = true;
        }
      }
    }

    if (!iterMoved) break;
  }

  let normalX = 0;
  let normalZ = 0;
  const nLen = Math.hypot(accNx, accNz);
  if (nLen > 1e-5) {
    normalX = accNx / nLen;
    normalZ = accNz / nLen;
  }

  return { x: px, z: pz, hit, normalX, normalZ, maxPenetration: maxPen };
}

/**
 * Advances the vehicle with sub-stepping so high speed never tunnels through thin walls or poles.
 * On impact: immediately halts forward velocity and applies a crisp, light speed-scaled bounce-back.
 */
export function stepVehicleMotion(input: StepVehicleMotionInput): StepVehicleMotionResult {
  const dt = Math.max(0, input.dt);
  const fwdX = Math.sin(input.headingRad);
  const fwdZ = Math.cos(input.headingRad);

  const totalDist = input.speed * dt;
  const steps = Math.max(1, Math.min(12, Math.ceil(Math.abs(totalDist) / 0.35)));
  const stepDist = totalDist / steps;

  let curX = input.x;
  let curZ = input.z;

  for (let i = 0; i < steps; i++) {
    const nextX = curX + fwdX * stepDist;
    const nextZ = curZ + fwdZ * stepDist;

    const resolved = resolveVehicleAt(
      nextX,
      nextZ,
      input.headingRad,
      input.footprint,
      input.obstacles,
      input.bounds,
    );

    curX = resolved.x;
    curZ = resolved.z;

    if (resolved.hit) {
      const velX = fwdX * input.speed;
      const velZ = fwdZ * input.speed;
      // Negative dot means moving into the obstacle surface
      const approachDot = velX * resolved.normalX + velZ * resolved.normalZ;
      const speedAbs = Math.abs(input.speed);

      // If the driver is already moving cleanly away from the surface, let them escape smoothly
      if (approachDot > 0.25) {
        continue;
      }

      const impactSpeed = Math.max(-approachDot, speedAbs * 0.45);

      // Small separation nudge along collision normal so the vehicle never re-triggers next frame
      const sepNudge = impactSpeed >= 1.6 ? 0.05 : 0.015;
      const nudged = resolveVehicleAt(
        curX + resolved.normalX * sepNudge,
        curZ + resolved.normalZ * sepNudge,
        input.headingRad,
        input.footprint,
        input.obstacles,
        input.bounds,
      );
      curX = nudged.x;
      curZ = nudged.z;

      if (impactSpeed < 1.6) {
        // Gentle low-speed contact: clean instant stop without bounce or loud thud
        return {
          x: curX,
          z: curZ,
          hit: true,
          nextSpeed: 0,
          impactIntensity: 0,
          normalX: resolved.normalX,
          normalZ: resolved.normalZ,
        };
      }

      // Crisp instant stop + light bounce-back opposite to travel direction
      const reboundMag = clamp(impactSpeed * 0.22, 0.9, 3.4);
      const nextSpeed = input.speed >= 0 ? -reboundMag : reboundMag;
      const impactIntensity = clamp((impactSpeed - 1.4) / 14.0, 0.15, 1.0);

      return {
        x: curX,
        z: curZ,
        hit: true,
        nextSpeed,
        impactIntensity,
        normalX: resolved.normalX,
        normalZ: resolved.normalZ,
      };
    }
  }

  return {
    x: curX,
    z: curZ,
    hit: false,
    nextSpeed: input.speed,
    impactIntensity: 0,
    normalX: 0,
    normalZ: 0,
  };
}
