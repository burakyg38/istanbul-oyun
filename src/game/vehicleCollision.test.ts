import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type VehicleBounds,
  type VehicleObstacles,
  buildVehicleFootprint,
  resolveVehicleAt,
  stepVehicleMotion,
} from './vehicleCollision';

const BOUNDS: VehicleBounds = {
  minX: -125,
  maxX: 125,
  minZ: -125,
  maxZ: 94.5,
};

const CAR_FOOTPRINT = buildVehicleFootprint(1.82, 4.08);

test('buildVehicleFootprint produces snug 3-sphere capsule dimensions', () => {
  assert.ok(CAR_FOOTPRINT.halfWidth > 0.8 && CAR_FOOTPRINT.halfWidth < 0.95);
  assert.ok(CAR_FOOTPRINT.halfSpan > 1.0 && CAR_FOOTPRINT.halfSpan < 1.25);
});

test('driving head-on into a building wall stops outside the facade and rebounds cleanly', () => {
  const obstacles: VehicleObstacles = {
    boxes: [{ minX: 9.6, maxX: 22.0, minZ: 0, maxZ: 40 }],
    circles: [],
  };

  // Heading straight East (+X => headingRad = Math.PI / 2) at 12 m/s toward x = 9.6 wall
  let x = 5.0;
  let z = 18.0;
  let speed = 12.0;
  let collided = false;
  let impactIntensity = 0;

  for (let i = 0; i < 40; i++) {
    const res = stepVehicleMotion({
      x,
      z,
      headingRad: Math.PI / 2,
      speed,
      dt: 1 / 60,
      footprint: CAR_FOOTPRINT,
      obstacles,
      bounds: BOUNDS,
    });
    x = res.x;
    z = res.z;
    speed = res.nextSpeed;
    if (res.hit) {
      collided = true;
      impactIntensity = res.impactIntensity;
      break;
    }
  }

  assert.equal(collided, true, 'Expected collision with building wall');
  const frontBumperX = x + CAR_FOOTPRINT.halfSpan + CAR_FOOTPRINT.halfWidth;
  assert.ok(
    frontBumperX <= 9.62,
    `Front bumper must stay outside x=9.6 wall, got frontBumperX=${frontBumperX}`,
  );
  assert.ok(speed < 0, `Expected light bounce-back (negative speed), got ${speed}`);
  assert.ok(impactIntensity > 0.2, `Expected positive impactIntensity, got ${impactIntensity}`);
});

test('sub-stepping prevents high-speed tunneling through thin walls', () => {
  const obstacles: VehicleObstacles = {
    boxes: [{ minX: -5, maxX: 5, minZ: 9.8, maxZ: 10.1 }], // 30cm thin wall at z=10
    circles: [],
  };

  // Moving at top speed (25 m/s) in a single large 0.05s frame (1.25m step!) heading +Z
  const res = stepVehicleMotion({
    x: 0,
    z: 7.5,
    headingRad: 0,
    speed: 25.0,
    dt: 0.05,
    footprint: CAR_FOOTPRINT,
    obstacles,
    bounds: BOUNDS,
  });

  assert.equal(res.hit, true);
  assert.ok(res.z < 9.8, `Vehicle must not tunnel past thin wall z=9.8, got z=${res.z}`);
  assert.ok(res.nextSpeed < 0);
});

test('tree and pole circle colliders block the vehicle and ignore the driven car itself', () => {
  const obstacles: VehicleObstacles = {
    boxes: [],
    circles: [
      { x: 0, z: 10, radius: 0.9 }, // street tree
      { x: 0, z: 6, radius: 2.1, id: 'courier-car' }, // self collider must be ignored
    ],
    ignoreCircleId: 'courier-car',
  };

  const res = stepVehicleMotion({
    x: 0,
    z: 6.5,
    headingRad: 0,
    speed: 10.0,
    dt: 0.15,
    footprint: CAR_FOOTPRINT,
    obstacles,
    bounds: BOUNDS,
  });

  assert.equal(res.hit, true);
  const frontZ = res.z + CAR_FOOTPRINT.halfSpan;
  const distToTree = Math.hypot(res.x - 0, frontZ - 10);
  assert.ok(
    distToTree >= CAR_FOOTPRINT.halfWidth + 0.88,
    `Car front sphere must stay outside tree trunk, got dist=${distToTree}`,
  );
  assert.ok(res.nextSpeed < 0);
});

test('creeping slowly into a wall stops cleanly without bounce or impact spam', () => {
  const obstacles: VehicleObstacles = {
    boxes: [{ minX: -10, maxX: 10, minZ: 10, maxZ: 20 }],
    circles: [],
  };

  const res = stepVehicleMotion({
    x: 0,
    z: 7.95,
    headingRad: 0,
    speed: 0.9,
    dt: 0.1,
    footprint: CAR_FOOTPRINT,
    obstacles,
    bounds: BOUNDS,
  });

  assert.equal(res.hit, true);
  assert.equal(res.nextSpeed, 0);
  assert.equal(res.impactIntensity, 0);
});

test('reversing away from a wall escapes smoothly and upper-floor boxes do not block ground cars', () => {
  const obstacles: VehicleObstacles = {
    boxes: [
      { minX: -10, maxX: 10, minZ: 10, maxZ: 20 }, // ground building
      { minX: -10, maxX: 10, minZ: 0, maxZ: 8, minY: 2.2 }, // 2nd-floor obstacle (should ignore!)
    ],
    circles: [],
  };

  // Start right beside the wall facing into it, then reverse (-speed)
  const escape = stepVehicleMotion({
    x: 0,
    z: 7.95,
    headingRad: 0,
    speed: -5.0,
    dt: 0.1,
    footprint: CAR_FOOTPRINT,
    obstacles,
    bounds: BOUNDS,
  });

  assert.equal(escape.hit, false);
  assert.ok(escape.z < 7.6, `Expected clean reverse escape away from wall, got z=${escape.z}`);

  // Also ensure a car accidentally placed inside a box gets pushed completely outside
  const rescued = resolveVehicleAt(5, 12, 0, CAR_FOOTPRINT, obstacles, BOUNDS);
  assert.equal(rescued.hit, true);
  assert.ok(rescued.z < 9.5 || rescued.x > 10.5, `Expected car rescued outside box, got (${rescued.x}, ${rescued.z})`);
});
