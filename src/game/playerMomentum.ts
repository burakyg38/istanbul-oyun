/**
 * Pure, frame-rate-independent character momentum physics and dynamic FOV model.
 *
 * Tuned for a balanced, fluid street-exploration & parkour feel:
 * - Natural acceleration & soft stopping deceleration (no sudden snapping, no forced skid).
 * - Gradual sprint momentum build-up during sustained straight/gentle running.
 * - Gentle cornering drift and proportional momentum bleed on sharp turns.
 * - Air momentum preservation while jumping, with subtle mid-air directional adjustment.
 * - Slide (X) -> Jump (Space) momentum transfer & forward carry window.
 * - Speed-proportional dynamic camera FOV curve.
 */

export const WALK_SPEED = 4.6;
export const SPRINT_SPEED = 7.9;
export const SPRINT_PEAK_SPEED = 9.6;
export const CROUCH_SPEED = 2.35;
export const SLIDE_INIT_SPEED = 9.4;
export const SLIDE_JUMP_MAX_SPEED = 10.4;

export const BASE_FOV = 62;
export const ZOOM_FOV = 28;
export const MAX_MOMENTUM_FOV = 73.5;

/** Seconds of steady sprinting required to reach peak sprint momentum. */
export const SPRINT_BUILD_TIME = 2.2;

export interface MomentumState {
  vx: number;
  vz: number;
  /** 0..1 gradual sprint momentum charge */
  sprintBuild: number;
  /** Remaining seconds where overspeed momentum (e.g. after slide-jump) bleeds slowly */
  carryBoostTimer: number;
}

export interface MomentumStepInput {
  /** Normalized desired horizontal movement direction (0, 0 if no input) */
  inputX: number;
  inputZ: number;
  hasInput: boolean;
  sprinting: boolean;
  crouching: boolean;
  grounded: boolean;
  onStairs: boolean;
  climbingUp: boolean;
  insideCafe: boolean;
  dt: number;
}

function expAlpha(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * Math.max(0, dt));
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Computes the effective base target speed for the current stance, location, and sprint build-up.
 */
export function computeTargetSpeed(
  input: Pick<MomentumStepInput, 'sprinting' | 'crouching' | 'onStairs' | 'climbingUp' | 'insideCafe'>,
  sprintBuild: number,
): number {
  if (input.onStairs) {
    if (input.crouching) return 2.1;
    if (input.climbingUp) return input.sprinting ? 5.6 : 3.95;
    return input.sprinting ? 6.1 : 4.35;
  }
  if (input.crouching) return CROUCH_SPEED;
  if (!input.sprinting) return WALK_SPEED;

  // Keep tight indoor spaces controllable by capping sprint bonus inside the café
  const bonusScale = input.insideCafe ? 0.25 : 1.0;
  return SPRINT_SPEED + (SPRINT_PEAK_SPEED - SPRINT_SPEED) * clamp(sprintBuild, 0, 1) * bonusScale;
}

/**
 * Steps horizontal velocity and sprint momentum for ground & airborne locomotion.
 */
export function stepCharacterMomentum(
  state: MomentumState,
  input: MomentumStepInput,
): MomentumState {
  const dt = Math.max(0, input.dt);
  if (dt === 0) return { ...state };

  let { vx, vz, sprintBuild, carryBoostTimer } = state;
  carryBoostTimer = Math.max(0, carryBoostTimer - dt);

  const curSpeed = Math.hypot(vx, vz);
  const canBuildSprint =
    input.sprinting &&
    input.hasInput &&
    !input.crouching &&
    !input.onStairs &&
    !input.insideCafe;

  // Alignment between existing movement direction and desired input (-1 = reverse, +1 = straight)
  const align =
    input.hasInput && curSpeed > 0.25
      ? (vx * input.inputX + vz * input.inputZ) / curSpeed
      : 1;

  if (input.grounded) {
    // 1. Update gradual sprint momentum build-up
    if (canBuildSprint && curSpeed >= WALK_SPEED * 0.95 && align >= 0.65) {
      sprintBuild = clamp(sprintBuild + dt / SPRINT_BUILD_TIME, 0, 1);
    } else if (input.hasInput && curSpeed > 2.2 && align < 0.72) {
      // Sharp turn bleeds accumulated sprint momentum proportionally to turn severity
      const turnSeverity = clamp((0.72 - align) / 1.72, 0, 1);
      sprintBuild = clamp(sprintBuild - turnSeverity * 4.8 * dt, 0, 1);
    } else if (!input.sprinting || !input.hasInput || input.crouching || input.onStairs) {
      const decayRate = input.hasInput ? 1.15 : 1.95;
      sprintBuild = clamp(sprintBuild - decayRate * dt, 0, 1);
    }

    const targetSpeed = computeTargetSpeed(input, sprintBuild);

    if (input.hasInput) {
      const sharpTurn = curSpeed > 2.4 && align < 0.72;

      if (sharpTurn) {
        // Gentle cornering drift: carry current inertia briefly along a smooth arc and trim excess speed
        const turnSeverity = clamp((0.72 - align) / 1.72, 0, 1);
        const speedFactor = clamp((curSpeed - 2.4) / (SPRINT_PEAK_SPEED - 2.4), 0, 1);
        const cornerTargetSpeed = targetSpeed * (1 - turnSeverity * 0.24 * speedFactor);
        const turnLambda = 7.4 - speedFactor * 2.3; // ~5.1 at high speed -> smooth drift arc
        const alpha = expAlpha(turnLambda, dt);
        vx += (input.inputX * cornerTargetSpeed - vx) * alpha;
        vz += (input.inputZ * cornerTargetSpeed - vz) * alpha;
      } else if (curSpeed > targetSpeed + 0.15 && carryBoostTimer > 0) {
        // Preserve overspeed carry (e.g. landing after slide-jump) with gentle bleed while steering forward
        const dirSpeed = curSpeed;
        const carrySpeed =
          targetSpeed + (dirSpeed - targetSpeed) * Math.exp(-2.3 * dt);
        const curDirX = vx / dirSpeed;
        const curDirZ = vz / dirSpeed;
        const steerAlpha = expAlpha(8.5, dt);
        let nextDirX = curDirX + (input.inputX - curDirX) * steerAlpha;
        let nextDirZ = curDirZ + (input.inputZ - curDirZ) * steerAlpha;
        const nextLen = Math.hypot(nextDirX, nextDirZ) || 1;
        nextDirX /= nextLen;
        nextDirZ /= nextLen;
        vx = nextDirX * carrySpeed;
        vz = nextDirZ * carrySpeed;
      } else {
        // Balanced, fluid acceleration to target speed
        const accelLambda = curSpeed < targetSpeed ? (input.sprinting ? 6.6 : 7.8) : 6.0;
        const alpha = expAlpha(accelLambda, dt);
        vx += (input.inputX * targetSpeed - vx) * alpha;
        vz += (input.inputZ * targetSpeed - vz) * alpha;
      }
    } else {
      // Smooth natural deceleration without abrupt stop or skid animation
      const speedNorm = clamp(curSpeed / SPRINT_PEAK_SPEED, 0, 1);
      const decelLambda = 6.8 - speedNorm * 1.4; // ~5.4 from peak sprint, ~6.8 from walk
      const factor = Math.exp(-decelLambda * dt);
      vx *= factor;
      vz *= factor;
      if (Math.hypot(vx, vz) < 0.05) {
        vx = 0;
        vz = 0;
      }
    }
  } else {
    // Airborne: preserve horizontal jump momentum while allowing subtle mid-air control
    const targetSpeed = computeTargetSpeed(input, sprintBuild);

    if (!input.hasInput) {
      // Minimal air drag so jump carries existing speed cleanly across the arc
      const airDrag = Math.exp(-0.28 * dt);
      vx *= airDrag;
      vz *= airDrag;
      sprintBuild = clamp(sprintBuild - 0.12 * dt, 0, 1);
    } else {
      if (curSpeed > targetSpeed * 0.92 && align >= -0.15) {
        // Preserve existing air speed while gently curving direction toward input
        const preservedSpeed = Math.max(targetSpeed, curSpeed * Math.exp(-0.22 * dt));
        const curDirX = curSpeed > 0.01 ? vx / curSpeed : input.inputX;
        const curDirZ = curSpeed > 0.01 ? vz / curSpeed : input.inputZ;
        const airTurnAlpha = expAlpha(2.6, dt);
        let nextDirX = curDirX + (input.inputX - curDirX) * airTurnAlpha;
        let nextDirZ = curDirZ + (input.inputZ - curDirZ) * airTurnAlpha;
        const len = Math.hypot(nextDirX, nextDirZ) || 1;
        nextDirX /= len;
        nextDirZ /= len;
        vx = nextDirX * preservedSpeed;
        vz = nextDirZ * preservedSpeed;
      } else if (align < -0.15 && curSpeed > 0.5) {
        // Gently brake in mid-air if player actively pulls opposite direction
        const brakeAlpha = expAlpha(3.4, dt);
        vx += (input.inputX * targetSpeed * 0.65 - vx) * brakeAlpha;
        vz += (input.inputZ * targetSpeed * 0.65 - vz) * brakeAlpha;
        sprintBuild = clamp(sprintBuild - 0.9 * dt, 0, 1);
      } else {
        // Accelerating from low speed in mid-air
        const airAccelAlpha = expAlpha(3.6, dt);
        vx += (input.inputX * targetSpeed - vx) * airAccelAlpha;
        vz += (input.inputZ * targetSpeed - vz) * airAccelAlpha;
      }
    }
  }

  return { vx, vz, sprintBuild, carryBoostTimer };
}

/**
 * Transfers and slightly boosts horizontal momentum when jumping out of a slide (X -> Space).
 */
export function computeSlideJumpBoost(params: {
  vx: number;
  vz: number;
  slideDirX: number;
  slideDirZ: number;
  inputX: number;
  inputZ: number;
  hasInput: boolean;
  sprintBuild: number;
}): MomentumState {
  const curSpeed = Math.hypot(params.vx, params.vz);
  const boostedSpeed = clamp(Math.max(curSpeed * 1.1, SLIDE_INIT_SPEED * 0.98), SPRINT_SPEED + 0.8, SLIDE_JUMP_MAX_SPEED);

  let dirX = params.slideDirX;
  let dirZ = params.slideDirZ;
  if (Math.hypot(dirX, dirZ) < 0.01 && curSpeed > 0.1) {
    dirX = params.vx / curSpeed;
    dirZ = params.vz / curSpeed;
  }
  if (params.hasInput) {
    dirX += params.inputX * 0.28;
    dirZ += params.inputZ * 0.28;
  }
  const len = Math.hypot(dirX, dirZ) || 1;
  dirX /= len;
  dirZ /= len;

  return {
    vx: dirX * boostedSpeed,
    vz: dirZ * boostedSpeed,
    sprintBuild: clamp(Math.max(params.sprintBuild, 0.85), 0, 1),
    carryBoostTimer: 0.65,
  };
}

/**
 * Bleeds built-up sprint momentum if a wall/obstacle collision significantly blocks movement.
 */
export function bleedMomentumOnCollision(
  sprintBuild: number,
  expectedSpeed: number,
  actualSpeed: number,
): number {
  if (expectedSpeed < 2.0) return sprintBuild;
  const ratio = clamp(actualSpeed / expectedSpeed, 0, 1);
  if (ratio >= 0.72) return sprintBuild;
  return clamp(sprintBuild * ratio, 0, 1);
}

/**
 * Smooth continuous dynamic camera FOV driven by horizontal movement speed.
 */
export function computeDynamicFov(params: {
  horizSpeed: number;
  zoomed: boolean;
  sliding: boolean;
}): number {
  if (params.zoomed) return ZOOM_FOV;

  // Map speed smoothly from WALK_SPEED (62 deg) -> SLIDE_JUMP_MAX_SPEED (73.5 deg)
  const t = clamp((params.horizSpeed - WALK_SPEED) / (SLIDE_JUMP_MAX_SPEED - WALK_SPEED), 0, 1);
  const eased = t * t * (3 - 2 * t); // smoothstep for natural ramp feel
  const slideExtra = params.sliding ? 1.0 : 0;
  return clamp(BASE_FOV + eased * (MAX_MOMENTUM_FOV - BASE_FOV) + slideExtra, BASE_FOV, 74.5);
}
