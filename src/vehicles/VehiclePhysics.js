export class VehiclePhysics {
  constructor(spec) {
    this.spec = spec;
    this.reset(0, -100, Math.PI / 2);
  }

  reset(x = 0, z = -100, heading = Math.PI / 2) {
    this.x = x;
    this.y = 0;
    this.vy = 0;
    this.z = z;
    this.isAirborne = false;
    this.inRiverTimer = 0;
    this.heading = heading; // radians, 0 = +Z
    this.vx = 0;
    this.vz = 0;
    this.angularVelocity = 0;
    this.steerAngle = 0;
    this.wheelSpin = 0;

    // Telemetry
    this.speed = 0;
    this.speedKmh = 0;
    this.lateralSpeed = 0;
    this.rpm = 900;
    this.gear = 1;
    this.isBraking = false;
    this.isReversing = false;
    this.isDrifting = false;
    this.isBoosting = false;
    this.nitro = 100; // 0..100
    this.driftAngle = 0;
    this.slipRatio = 0;

    // Drift scoring
    this.driftScore = 0;
    this.activeDriftPoints = 0;
    this.driftTimer = 0;

    // Suspension visual offsets
    this.pitch = 0;
    this.roll = 0;
    this.heave = 0;
  }

  update(dt, input, getGroundHeight) {
    const spec = this.spec;
    const throttle = input.throttle ? 1 : 0;
    const brakeInput = input.brake ? 1 : 0;
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = !!input.handbrake;
    const wantBoost = !!input.boost;

    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    const forwardSpeed = this.vx * sinH + this.vz * cosH;
    const lateralSpeed = this.vx * (-cosH) + this.vz * sinH;

    this.speed = forwardSpeed;
    this.lateralSpeed = lateralSpeed;
    const absSpeed = Math.abs(forwardSpeed);
    this.speedKmh = Math.round(Math.hypot(this.vx, this.vz) * 3.6);

    // Nitro boost logic
    this.isBoosting = wantBoost && this.nitro > 1 && throttle > 0 && forwardSpeed > 4;
    if (this.isBoosting) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      const rechargeRate = this.isDrifting ? 22 : 9;
      this.nitro = Math.min(100, this.nitro + rechargeRate * dt);
    }

    const effectiveMaxSpeed = this.isBoosting ? spec.maxSpeed * 1.22 : spec.maxSpeed;
    const effectiveAccel = this.isBoosting ? spec.acceleration * 1.65 : spec.acceleration;

    // Steering angle smoothing
    const speedFactor = Math.min(1, absSpeed / 10);
    const highSpeedDamp = 1 - Math.min(0.42, (absSpeed / effectiveMaxSpeed) * 0.42);
    const targetSteer = steerInput * 0.58 * highSpeedDamp;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 12);

    let accel = 0;
    this.isBraking = false;
    this.isReversing = false;

    if (throttle > 0) {
      const speedRatio = Math.max(0, forwardSpeed) / effectiveMaxSpeed;
      const torqueCurve = Math.max(0.20, 1.0 - speedRatio * 0.76);
      accel += effectiveAccel * torqueCurve;
    }

    if (brakeInput > 0) {
      if (forwardSpeed > 1.2) {
        accel -= spec.brakeForce;
        this.isBraking = true;
      } else {
        this.isReversing = true;
        if (forwardSpeed > -spec.reverseSpeed) {
          accel -= spec.acceleration * 0.68;
        }
      }
    }

    if (handbrake && absSpeed > 1.0) {
      this.isBraking = true;
      accel -= Math.sign(forwardSpeed) * spec.brakeForce * 0.42;
    }

    // Rolling resistance & aero drag
    const drag = 0.011 * forwardSpeed * absSpeed + 0.32 * forwardSpeed;
    let newForward = forwardSpeed + (accel - drag) * dt;

    if (newForward > effectiveMaxSpeed) {
      newForward = effectiveMaxSpeed;
    } else if (newForward < -spec.reverseSpeed) {
      newForward = -spec.reverseSpeed;
    }

    if (throttle === 0 && brakeInput === 0 && Math.abs(newForward) < 0.15) {
      newForward = 0;
    }

    // Turning + subtle drift stability assist
    const turnDir = forwardSpeed >= -0.2 ? 1 : -1;
    const effectiveHandling = spec.handling * (handbrake ? 1.28 : 1.0);
    const yawRate = this.steerAngle * effectiveHandling * speedFactor * turnDir;
    this.heading += yawRate * dt;

    const aggressiveTurn = Math.abs(steerInput) > 0.5 && absSpeed > spec.maxSpeed * 0.46;
    const driftSlip = Math.abs(lateralSpeed) > 3.6 && absSpeed > 8.0;
    this.isDrifting = (handbrake && absSpeed > 7.0 && Math.abs(steerInput) > 0.1) || driftSlip || (aggressiveTurn && Math.abs(lateralSpeed) > 2.4);

    const lateralGrip = this.isDrifting ? spec.driftGrip : spec.grip;
    const newLateral = lateralSpeed * Math.max(0, 1 - lateralGrip * dt);

    const nSin = Math.sin(this.heading);
    const nCos = Math.cos(this.heading);
    this.vx = newForward * nSin + newLateral * (-nCos);
    this.vz = newForward * nCos + newLateral * nSin;

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Real vertical jump & gravity physics (allows launching off bridges into the river!)
    const prevGroundY = this.y;
    const targetY = getGroundHeight ? getGroundHeight(this.x, this.z) : 0;
    const nextGroundY = targetY;

    if (!this.isAirborne && prevGroundY > nextGroundY + 0.15 && Math.hypot(this.vx, this.vz) > 16) {
      // Launch into air off bridge crest/edge
      this.isAirborne = true;
      this.vy = Math.max(2.5, (nextGroundY - prevGroundY) / dt * 0.25);
    }

    if (this.isAirborne || this.y > targetY + 0.08) {
      this.isAirborne = true;
      this.vy -= 22.0 * dt; // Gravity
      this.y += this.vy * dt;
      if (this.y <= targetY) {
        this.y = targetY;
        this.vy = 0;
        this.isAirborne = false;
      }
    } else {
      // Follow road/bridge slope smoothly and compute upward velocity for crest launch
      const slopeVy = (targetY - this.y) / Math.max(0.008, dt);
      this.y = targetY;
      this.vy = slopeVy;
    }

    // If car landed in the river (y < -1.0), slow it down in water and auto-recover after 1.6s
    if (this.y < -1.0) {
      this.vx *= Math.max(0, 1 - 3.5 * dt);
      this.vz *= Math.max(0, 1 - 3.5 * dt);
      this.inRiverTimer += dt;
      if (this.inRiverTimer > 1.6) {
        this.reset(0, -100, -Math.PI / 2);
      }
    } else {
      this.inRiverTimer = 0;
    }

    this.wheelSpin += (newForward / 0.34) * dt;
    this.slipRatio = Math.min(1, Math.abs(newLateral) / 14);
    this.driftAngle = absSpeed > 2 ? Math.atan2(newLateral, Math.max(1, absSpeed)) : 0;

    // Drift scoring
    if (this.isDrifting && absSpeed > 10) {
      this.driftTimer += dt;
      const pts = Math.round(Math.abs(newLateral) * absSpeed * dt * 0.9);
      this.activeDriftPoints += pts;
    } else if (this.activeDriftPoints > 0) {
      if (this.driftTimer > 0.35) {
        this.driftScore += this.activeDriftPoints;
      }
      this.activeDriftPoints = 0;
      this.driftTimer = 0;
    }

    // 6-speed automatic gear & RPM
    const totalSpeed = Math.hypot(this.vx, this.vz);
    if (this.isReversing && forwardSpeed < -0.5) {
      this.gear = 'R';
      this.rpm = 1200 + (absSpeed / spec.reverseSpeed) * 5200;
    } else if (totalSpeed < 0.8 && throttle === 0) {
      this.gear = 'N';
      this.rpm = 900;
    } else {
      const ratio = Math.min(0.99, totalSpeed / effectiveMaxSpeed);
      const gearNum = Math.min(6, Math.max(1, Math.floor(ratio * 6) + 1));
      this.gear = gearNum;
      const gearMin = (gearNum - 1) / 6;
      const inGearRatio = Math.max(0, Math.min(1, (ratio - gearMin) * 6));
      this.rpm = Math.round(1800 + inGearRatio * 5800 + (throttle ? 450 : 0) + (this.isBoosting ? 500 : 0));
    }

    const targetPitch = -accel * 0.0020;
    const targetRoll = -yawRate * Math.min(1, absSpeed / 22) * 0.032;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 10);
    this.heave = Math.sin(this.wheelSpin * 0.5) * 0.004 * Math.min(1, absSpeed / 30);
  }
}
