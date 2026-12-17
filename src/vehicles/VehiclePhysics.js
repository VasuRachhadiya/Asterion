export class VehiclePhysics {
  constructor(spec) {
    this.spec = spec;
    this.reset(0, 0, 0);
  }

  reset(x = 0, z = 0, heading = 0) {
    this.x = x;
    this.y = 0;
    this.z = z;
    this.heading = heading; // radians, 0 = +Z
    this.vx = 0;
    this.vz = 0;
    this.angularVelocity = 0;
    this.steerAngle = 0;
    this.wheelSpin = 0;

    // Telemetry
    this.speed = 0; // signed forward speed (m/s)
    this.speedKmh = 0;
    this.lateralSpeed = 0;
    this.rpm = 900;
    this.gear = 1;
    this.isBraking = false;
    this.isReversing = false;
    this.isDrifting = false;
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

    // Local basis vectors (heading = 0 -> forward = (0, 1))
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    // Forward unit vector: (sinH, cosH)
    // Right unit vector: (-cosH, sinH)
    const forwardSpeed = this.vx * sinH + this.vz * cosH;
    const lateralSpeed = this.vx * (-cosH) + this.vz * sinH;

    this.speed = forwardSpeed;
    this.lateralSpeed = lateralSpeed;
    const absSpeed = Math.abs(forwardSpeed);
    this.speedKmh = Math.round(Math.hypot(this.vx, this.vz) * 3.6);

    // Steering angle smoothing (max ~0.58 rad, reduced at high speed)
    const speedFactor = Math.min(1, absSpeed / 12);
    const highSpeedDamp = 1 - Math.min(0.45, (absSpeed / spec.maxSpeed) * 0.45);
    const targetSteer = steerInput * 0.56 * highSpeedDamp;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 11);

    // Longitudinal acceleration / braking / reverse
    let accel = 0;
    this.isBraking = false;
    this.isReversing = false;

    if (throttle > 0) {
      const speedRatio = Math.max(0, forwardSpeed) / spec.maxSpeed;
      // Progressive torque curve: strong off the line, tapering near top speed
      const torqueCurve = Math.max(0.18, 1.0 - speedRatio * 0.78);
      accel += spec.acceleration * torqueCurve;
    }

    if (brakeInput > 0) {
      if (forwardSpeed > 1.2) {
        // Braking forward motion
        accel -= spec.brakeForce;
        this.isBraking = true;
      } else {
        // Reverse
        this.isReversing = true;
        if (forwardSpeed > -spec.reverseSpeed) {
          accel -= spec.acceleration * 0.65;
        }
      }
    }

    if (handbrake && absSpeed > 1.0) {
      this.isBraking = true;
      accel -= Math.sign(forwardSpeed) * spec.brakeForce * 0.45;
    }

    // Rolling resistance & aerodynamic drag
    const drag = 0.012 * forwardSpeed * absSpeed + 0.35 * forwardSpeed;
    let newForward = forwardSpeed + (accel - drag) * dt;

    // Clamp top speed
    if (newForward > spec.maxSpeed) {
      newForward = spec.maxSpeed;
    } else if (newForward < -spec.reverseSpeed) {
      newForward = -spec.reverseSpeed;
    }

    // Stop creeping when idle at very low speed
    if (throttle === 0 && brakeInput === 0 && Math.abs(newForward) < 0.15) {
      newForward = 0;
    }

    // Turning rate
    const turnDir = forwardSpeed >= -0.2 ? 1 : -1;
    const effectiveHandling = spec.handling * (handbrake ? 1.32 : 1.0);
    const yawRate = this.steerAngle * effectiveHandling * speedFactor * turnDir;
    this.heading += yawRate * dt;

    // Drift detection & lateral grip
    const aggressiveTurn = Math.abs(steerInput) > 0.5 && absSpeed > spec.maxSpeed * 0.48;
    const driftSlip = Math.abs(lateralSpeed) > 3.8 && absSpeed > 8.0;
    this.isDrifting = (handbrake && absSpeed > 7.0 && Math.abs(steerInput) > 0.1) || driftSlip || (aggressiveTurn && Math.abs(lateralSpeed) > 2.6);

    const lateralGrip = this.isDrifting ? spec.driftGrip : spec.grip;
    const newLateral = lateralSpeed * Math.max(0, 1 - lateralGrip * dt);

    // Reconstruct world velocity using updated heading
    const nSin = Math.sin(this.heading);
    const nCos = Math.cos(this.heading);
    this.vx = newForward * nSin + newLateral * (-nCos);
    this.vz = newForward * nCos + newLateral * nSin;

    // Integrate position
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Ground / Bridge height
    const targetY = getGroundHeight ? getGroundHeight(this.x, this.z) : 0;
    this.y += (targetY - this.y) * Math.min(1, dt * 16);

    // Wheel spin & slip ratio
    this.wheelSpin += (newForward / 0.34) * dt;
    this.slipRatio = Math.min(1, Math.abs(newLateral) / 14);
    this.driftAngle = absSpeed > 2 ? Math.atan2(newLateral, Math.max(1, absSpeed)) : 0;

    // Drift scoring
    if (this.isDrifting && absSpeed > 10) {
      this.driftTimer += dt;
      const pts = Math.round(Math.abs(newLateral) * absSpeed * dt * 0.85);
      this.activeDriftPoints += pts;
    } else if (this.activeDriftPoints > 0) {
      if (this.driftTimer > 0.35) {
        this.driftScore += this.activeDriftPoints;
      }
      this.activeDriftPoints = 0;
      this.driftTimer = 0;
    }

    // Gear & RPM calculation (6-speed automatic)
    const totalSpeed = Math.hypot(this.vx, this.vz);
    if (this.isReversing && forwardSpeed < -0.5) {
      this.gear = 'R';
      this.rpm = 1200 + (absSpeed / spec.reverseSpeed) * 5200;
    } else if (totalSpeed < 0.8 && throttle === 0) {
      this.gear = 'N';
      this.rpm = 900;
    } else {
      const ratio = Math.min(0.99, totalSpeed / spec.maxSpeed);
      const gearNum = Math.min(6, Math.max(1, Math.floor(ratio * 6) + 1));
      this.gear = gearNum;
      const gearMin = (gearNum - 1) / 6;
      const gearSpan = 1 / 6;
      const inGearRatio = Math.max(0, Math.min(1, (ratio - gearMin) / gearSpan));
      this.rpm = Math.round(1800 + inGearRatio * 5800 + (throttle ? 450 : 0));
    }

    // Suspension pitch & roll
    const targetPitch = -accel * 0.0022;
    const targetRoll = -yawRate * Math.min(1, absSpeed / 22) * 0.032;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 10);
    this.heave = Math.sin(this.wheelSpin * 0.5) * 0.004 * Math.min(1, absSpeed / 30);
  }
}
