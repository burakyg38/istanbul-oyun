import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_FOV,
  MAX_MOMENTUM_FOV,
  SLIDE_INIT_SPEED,
  SLIDE_JUMP_MAX_SPEED,
  SPRINT_PEAK_SPEED,
  SPRINT_SPEED,
  WALK_SPEED,
  ZOOM_FOV,
  type MomentumState,
  bleedMomentumOnCollision,
  computeDynamicFov,
  computeSlideJumpBoost,
  stepCharacterMomentum,
} from './playerMomentum';

function simSteps(
  initial: MomentumState,
  steps: number,
  dt: number,
  input: Omit<Parameters<typeof stepCharacterMomentum>[1], 'dt'>,
): MomentumState {
  let s = initial;
  for (let i = 0; i < steps; i++) {
    s = stepCharacterMomentum(s, { ...input, dt });
  }
  return s;
}

test('balanced acceleration ramps up smoothly and soft deceleration settles cleanly to zero', () => {
  const start: MomentumState = { vx: 0, vz: 0, sprintBuild: 0, carryBoostTimer: 0 };

  // After a single frame, speed is partially ramped (not an instant snap to WALK_SPEED)
  const oneFrame = stepCharacterMomentum(start, {
    inputX: 0,
    inputZ: -1,
    hasInput: true,
    sprinting: false,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
    dt: 1 / 60,
  });
  const spd1 = Math.hypot(oneFrame.vx, oneFrame.vz);
  assert.ok(spd1 > 0.2 && spd1 < WALK_SPEED * 0.5, `Expected gradual first-frame ramp, got ${spd1}`);

  // After ~0.8s of walking, reaches near WALK_SPEED
  const walking = simSteps(start, 50, 1 / 60, {
    inputX: 0,
    inputZ: -1,
    hasInput: true,
    sprinting: false,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });
  assert.ok(Math.abs(Math.hypot(walking.vx, walking.vz) - WALK_SPEED) < 0.15);

  // Releasing keys glides gently (still moving after 0.1s) and settles cleanly to 0 after ~1s
  const coast = simSteps(walking, 6, 1 / 60, {
    inputX: 0,
    inputZ: 0,
    hasInput: false,
    sprinting: false,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });
  assert.ok(Math.hypot(coast.vx, coast.vz) > 1.5, 'Expected smooth glide rather than abrupt stop');

  const stopped = simSteps(coast, 70, 1 / 60, {
    inputX: 0,
    inputZ: 0,
    hasInput: false,
    sprinting: false,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });
  assert.equal(stopped.vx, 0);
  assert.equal(stopped.vz, 0);
});

test('sustained straight sprinting builds momentum gradually up to SPRINT_PEAK_SPEED', () => {
  const start: MomentumState = { vx: 0, vz: -WALK_SPEED, sprintBuild: 0, carryBoostTimer: 0 };

  const after1s = simSteps(start, 60, 1 / 60, {
    inputX: 0,
    inputZ: -1,
    hasInput: true,
    sprinting: true,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });
  assert.ok(after1s.sprintBuild > 0.35 && after1s.sprintBuild < 0.65);

  const after3s = simSteps(after1s, 140, 1 / 60, {
    inputX: 0,
    inputZ: -1,
    hasInput: true,
    sprinting: true,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });
  const peakSpeed = Math.hypot(after3s.vx, after3s.vz);
  assert.ok(after3s.sprintBuild > 0.98, `Expected full sprintBuild, got ${after3s.sprintBuild}`);
  assert.ok(
    peakSpeed > SPRINT_SPEED + 1.4 && peakSpeed <= SPRINT_PEAK_SPEED + 0.05,
    `Expected speed near ${SPRINT_PEAK_SPEED}, got ${peakSpeed}`,
  );
});

test('sharp 90-degree turn at high speed creates gentle drift arc and bleeds sprint momentum', () => {
  const fullSprint: MomentumState = {
    vx: 0,
    vz: -SPRINT_PEAK_SPEED,
    sprintBuild: 1.0,
    carryBoostTimer: 0,
  };

  // Turn sharply right (+X) for 0.15s
  const turning = simSteps(fullSprint, 9, 1 / 60, {
    inputX: 1,
    inputZ: 0,
    hasInput: true,
    sprinting: true,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });

  // Still carries residual forward (-Z) drift while curving toward +X
  assert.ok(turning.vz < -2.0, `Expected gentle forward drift during sharp turn, got vz=${turning.vz}`);
  assert.ok(turning.vx > 2.0, `Expected steering into +X, got vx=${turning.vx}`);
  // Built-up sprint momentum bleeds down
  assert.ok(turning.sprintBuild < 0.9, `Expected sprintBuild bleed, got ${turning.sprintBuild}`);
  assert.ok(
    Math.hypot(turning.vx, turning.vz) < SPRINT_PEAK_SPEED - 0.5,
    'Expected cornering speed dip during sharp turn',
  );
});

test('airborne jump preserves horizontal momentum even when keys are released mid-air', () => {
  const launched: MomentumState = {
    vx: 0,
    vz: -9.4,
    sprintBuild: 0.9,
    carryBoostTimer: 0,
  };

  // 0.5s in mid-air with no input
  const midAir = simSteps(launched, 30, 1 / 60, {
    inputX: 0,
    inputZ: 0,
    hasInput: false,
    sprinting: false,
    crouching: false,
    grounded: false,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });

  const airSpeed = Math.hypot(midAir.vx, midAir.vz);
  assert.ok(airSpeed > 8.0, `Expected air momentum preserved (>8.0 m/s), got ${airSpeed}`);
});

test('slide-to-jump transfers and boosts horizontal momentum with gradual landing carry', () => {
  const boosted = computeSlideJumpBoost({
    vx: 0,
    vz: -SLIDE_INIT_SPEED,
    slideDirX: 0,
    slideDirZ: -1,
    inputX: 0,
    inputZ: -1,
    hasInput: true,
    sprintBuild: 0.5,
  });

  const boostSpeed = Math.hypot(boosted.vx, boosted.vz);
  assert.ok(
    boostSpeed > SLIDE_INIT_SPEED && boostSpeed <= SLIDE_JUMP_MAX_SPEED + 0.01,
    `Expected boosted slide-jump speed, got ${boostSpeed}`,
  );
  assert.ok(boosted.carryBoostTimer > 0.5);

  // Landing on ground and continuing sprint preserves overspeed smoothly rather than snapping down
  const afterLanding = simSteps(boosted, 10, 1 / 60, {
    inputX: 0,
    inputZ: -1,
    hasInput: true,
    sprinting: true,
    crouching: false,
    grounded: true,
    onStairs: false,
    climbingUp: false,
    insideCafe: false,
  });
  const landingSpeed = Math.hypot(afterLanding.vx, afterLanding.vz);
  assert.ok(
    landingSpeed > SPRINT_PEAK_SPEED,
    `Expected carried overspeed above sprint peak right after landing, got ${landingSpeed}`,
  );
});

test('collision bleeds sprint momentum and dynamic FOV scales smoothly with speed', () => {
  assert.equal(bleedMomentumOnCollision(1.0, 9.0, 9.0), 1.0);
  assert.ok(bleedMomentumOnCollision(1.0, 9.0, 1.0) < 0.2);

  const walkFov = computeDynamicFov({ horizSpeed: WALK_SPEED, zoomed: false, sliding: false });
  const sprintFov = computeDynamicFov({ horizSpeed: SPRINT_SPEED, zoomed: false, sliding: false });
  const peakFov = computeDynamicFov({ horizSpeed: SLIDE_JUMP_MAX_SPEED, zoomed: false, sliding: false });
  const zoomFov = computeDynamicFov({ horizSpeed: SPRINT_PEAK_SPEED, zoomed: true, sliding: false });

  assert.equal(walkFov, BASE_FOV);
  assert.ok(sprintFov > walkFov && sprintFov < peakFov);
  assert.equal(peakFov, MAX_MOMENTUM_FOV);
  assert.equal(zoomFov, ZOOM_FOV);
});
