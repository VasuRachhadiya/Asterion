export class VehiclePhysics {
  constructor(spec) {
    this.spec = spec;
    this.reset(0, -100, -Math.PI / 2);
  }

  reset(x = 0, z = -100, heading = -Math.PI / 2) {
    this.x = x;
    this.prevX = x;
    this.y = 0;
    this.vy = 0;
    this.z = z;
    this.prevZ = z;
    this.onBridge = false;
    this.isAirborne = false;
    this.airTime = 0;
    this.justLanded = 0; // landing impact strength (0..1)
    this.inRiverTimer = 0;
    this.justSplashed = false;
    this.heading = heading; // radians, 0 = +Z
    this.vx = 0;
    this.vz = 0;
    this.steerAngle = 0;
    this.wheelSpin = 0;
    this.yawRate = 0;

    // Telemetry
    this.speed = 0;
    this.speedKmh = 0;
    this.lateralSpeed = 0;
    this.rpm = 900;
    this.gear = 1;
    this.prevGear = 1;
    this.shiftCutTimer = 0;
    this.shiftCooldown = 0;
    this.justShifted = false;
    this.isBraking = false;
    this.isReversing = false;
    this.isDrifting = false;
    this.isBoosting = false;
    this.isOverdrive = false;
    this.nitro = 100;
    this.driftAngle = 0;
    this.slipRatio = 0;
    this.weightTransfer = 0; // -1 brake dive .. +1 accel squat
    this.throttle = 0;

    // Forza-style Skill Chain & Callouts
    this.driftScore = 0;
    this.activeDriftPoints = 0;
    this.driftTimer = 0;
    this.skillScore = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.calloutText = '';
    this.calloutColor = '#00e5ff';
    this.calloutTimer = 0;
    this.nearMissCooldowns = new WeakMap();
    this.justNearMissed = false;
    this.justCollided = 0;

    // GTA-style 5-Star Police Wanted System
    this.wantedStars = 0; // 0..5 float
    this.escapeTimer = 0;
    this.escapeDuration = 12.0;
    this.policeChasingCount = 0;

    // Suspension & bridge-slope visual offsets
    this.pitch = 0;
    this.slopePitch = 0;
    this.roll = 0;
    this.heave = 0;
    this.heaveVel = 0;
  }

  triggerCallout(text, color = '#00e5ff', bonusPts = 0, bumpCombo = false) {
    this.calloutText = text;
    this.calloutColor = color;
    this.calloutTimer = 1.6;
    if (bonusPts > 0) {
      this.activeDriftPoints += bonusPts;
      this.comboTimer = 4.2;
      if (bumpCombo) {
        this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
      }
    }
  }

  addWantedHeat(amount = 1.0) {
    this.wantedStars = Math.min(5.0, this.wantedStars + amount);
    // Clean-escape time limit: scales gently by star level (12s at 1★ up to 20s at 5★).
    // Counts down continuously whenever you don't hit people/cars/police!
    this.escapeDuration = Math.min(20.0, 10.0 + Math.ceil(this.wantedStars) * 2.0);
    this.escapeTimer = this.escapeDuration;
  }

  notifyCollision(impactSpeed) {
    if (impactSpeed < 5) return;
    this.justCollided = Math.min(1, impactSpeed / 28);
    if (impactSpeed > 14 && this.activeDriftPoints > 0) {
      this.activeDriftPoints = 0;
      this.comboMultiplier = 1;
      this.comboTimer = 0;
      this.triggerCallout('CHAIN LOST!', '#ff2a55', 0, false);
    }
  }

  update(dt, input, getGroundHeight, surfaceGripMul = 1.0) {
    const spec = this.spec;
    const throttle = input.throttle ? 1 : 0;
    const brakeInput = input.brake ? 1 : 0;
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = !!input.handbrake;
    const wantBoost = !!input.boost;

    this.throttle = throttle;
    this.justShifted = false;
    this.justLanded = 0;
    this.justSplashed = false;
    this.justNearMissed = false;
    this.justCollided = Math.max(0, this.justCollided - dt * 5);

    if (this.calloutTimer > 0) this.calloutTimer = Math.max(0, this.calloutTimer - dt);
    if (this.shiftCutTimer > 0) this.shiftCutTimer = Math.max(0, this.shiftCutTimer - dt);
    if (this.shiftCooldown > 0) this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);

    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    const forwardSpeed = this.vx * sinH + this.vz * cosH;
    const lateralSpeed = this.vx * (-cosH) + this.vz * sinH;

    this.speed = forwardSpeed;
    this.lateralSpeed = lateralSpeed;
    const absSpeed = Math.abs(forwardSpeed);
    this.speedKmh = Math.round(Math.hypot(this.vx, this.vz) * 3.6);

    // Two-stage Nitro / Overdrive Boost
    const wasBoosting = this.isBoosting;
    this.isBoosting = wantBoost && this.nitro > 1 && throttle > 0 && forwardSpeed > 3;
    if (this.isBoosting && !wasBoosting) {
      this.isOverdrive = this.nitro >= 68;
    } else if (!this.isBoosting) {
      this.isOverdrive = false;
    }

    if (this.isBoosting) {
      this.nitro = Math.max(0, this.nitro - (this.isOverdrive ? 29 : 23) * dt);
    } else {
      const recharge = this.isDrifting ? 24 : 9.5;
      this.nitro = Math.min(100, this.nitro + recharge * dt);
    }

    const boostSpeedMul = this.isBoosting ? (this.isOverdrive ? 1.26 : 1.18) : 1.0;
    const boostAccelMul = this.isBoosting ? (this.isOverdrive ? 1.72 : 1.52) : 1.0;
    const effectiveMaxSpeed = spec.maxSpeed * boostSpeedMul;
    const effectiveAccel = spec.acceleration * 0.58 * boostAccelMul;

    // Speed-sensitive steering (snappy low-speed bite, stable 250 km/h highway feel)
    const speedFactor = Math.min(1, absSpeed / 9.5);
    const highSpeedDamp = 1 - Math.min(0.46, (absSpeed / Math.max(1, effectiveMaxSpeed)) * 0.46);
    const targetSteer = steerInput * 0.60 * highSpeedDamp;
    const steerLerp = Math.abs(targetSteer) > Math.abs(this.steerAngle) ? 10.5 : 14.5;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * steerLerp);

    let accel = 0;
    this.isBraking = false;
    this.isReversing = false;

    if (throttle > 0 && this.shiftCutTimer <= 0) {
      const speedRatio = Math.max(0, forwardSpeed) / effectiveMaxSpeed;
      // Rich low-to-top-end torque curve matching balanced aero drag at maxSpeed
      const torqueCurve = Math.max(0.42, 1.02 - speedRatio * 0.54);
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
      // Light forward trim so handbrake whips the rear sideways WITHOUT killing momentum!
      accel -= Math.sign(forwardSpeed) * spec.brakeForce * 0.14;
    }

    // Smooth weight transfer (-1 dive under braking .. +1 squat under accel)
    const targetWT = Math.max(-1, Math.min(1, accel / Math.max(1, spec.acceleration)));
    this.weightTransfer += (targetWT - this.weightTransfer) * Math.min(1, dt * 8);

    // Realistic calibrated aerodynamic drag + rolling resistance (reaches real top speed!)
    const drag = 0.00105 * forwardSpeed * absSpeed + 0.038 * forwardSpeed;
    let newForward = forwardSpeed + (accel - drag) * dt;
    if (newForward > effectiveMaxSpeed) newForward = effectiveMaxSpeed;
    else if (newForward < -spec.reverseSpeed) newForward = -spec.reverseSpeed;

    if (throttle === 0 && brakeInput === 0 && Math.abs(newForward) < 0.16) {
      newForward = 0;
    }

    // Initiate drift via Handbrake (Space), Tap-Brake + Turn, or High-Speed Aggressive Steer
    const turnDir = forwardSpeed >= -0.2 ? 1 : -1;
    const brakeDriftInit = this.isBraking && Math.abs(steerInput) > 0.25 && absSpeed > 14;
    const handbrakeDrift = handbrake && absSpeed > 5.5 && Math.abs(steerInput) > 0.05;
    const highSpeedFlick = Math.abs(steerInput) > 0.5 && absSpeed > spec.maxSpeed * 0.48;
    const driftSlip = Math.abs(lateralSpeed) > 2.4 && absSpeed > 7.0;

    this.isDrifting = !this.isAirborne && (handbrakeDrift || brakeDriftInit || driftSlip || highSpeedFlick);

    // Stronger, snappy yaw rotation while drifting with smooth Forza-style drift-angle stabilization
    const yawBoost = handbrakeDrift ? 1.38 : brakeDriftInit ? 1.24 : this.isDrifting ? 1.15 : 1.0;
    const curDriftDeg = Math.abs(Math.atan2(lateralSpeed, Math.max(1, absSpeed)));
    // Soften yaw rotation past ~30° so the car holds a controllable hero drift instead of spinning backwards!
    const angleStabilizer = curDriftDeg > 0.52 ? Math.max(0.28, 1.0 - (curDriftDeg - 0.52) * 2.1) : 1.0;
    const yawRate = this.steerAngle * spec.handling * yawBoost * angleStabilizer * speedFactor * turnDir;
    this.yawRate = yawRate;

    // Pacejka-inspired lateral tire grip (holds juicy 25°-42° sideways slide without spin-out!)
    let newLateral = lateralSpeed;
    if (!this.isAirborne) {
      const baseGrip = (handbrakeDrift ? spec.driftGrip * 0.85 : this.isDrifting ? spec.driftGrip * 1.05 : spec.grip) * surfaceGripMul;
      const slipNorm = lateralSpeed / 12.0;
      const latDamp = Math.min(0.92, baseGrip * dt);
      const restore = Math.tanh(slipNorm) * 12.0 * latDamp;
      newLateral = lateralSpeed - restore;

      // Controlled rear-kick to initiate drift smoothly, capped at ~36° slip angle
      const maxDriftLat = Math.max(8, absSpeed * 0.68);
      if (handbrakeDrift && Math.abs(newLateral) < maxDriftLat * 0.72) {
        newLateral -= Math.sign(steerInput) * 6.8 * dt * speedFactor;
      } else if (brakeDriftInit && Math.abs(newLateral) < maxDriftLat * 0.60) {
        newLateral -= Math.sign(steerInput) * 4.5 * dt * speedFactor;
      }
      // Smooth slip-angle ceiling prevents 80° backwards spin-outs
      if (Math.abs(newLateral) > maxDriftLat) {
        newLateral += (Math.sign(newLateral) * maxDriftLat - newLateral) * Math.min(1, dt * 10);
      }
    }

    // CRITICAL FIX: Update world velocity using CURRENT heading FIRST,
    // THEN rotate heading! This preserves real momentum & produces true 18°-42° drift slip angles!
    this.vx = newForward * sinH + newLateral * (-cosH);
    this.vz = newForward * cosH + newLateral * sinH;

    if (!this.isAirborne) {
      this.heading += yawRate * dt;
    } else {
      this.heading += yawRate * 0.18 * dt;
    }

    this.prevX = this.x;
    this.prevZ = this.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Vertical jump, gravity, air-time stunt bonus & landing suspension thump
    const prevGroundY = this.y;
    const targetY = getGroundHeight ? getGroundHeight(this.x, this.z, prevGroundY, this.prevZ, this.onBridge) : 0;

    if (!this.isAirborne && prevGroundY > targetY + 0.26 && Math.hypot(this.vx, this.vz) > 18) {
      this.isAirborne = true;
      this.airTime = 0;
      this.vy = Math.max(2.8, ((targetY - prevGroundY) / Math.max(0.01, dt)) * 0.22);
    }

    if (this.isAirborne || this.y > targetY + 0.08) {
      this.isAirborne = true;
      this.airTime += dt;
      this.vy -= 22.0 * dt;
      this.y += this.vy * dt;
      if (this.y <= targetY) {
        this.y = targetY;
        const impact = Math.min(1, Math.abs(this.vy) / 14);
        this.justLanded = impact;
        this.heaveVel = -impact * 0.55;
        if (targetY < -1.0) {
          this.justSplashed = true;
        }
        if (this.airTime > 0.65 && targetY >= -1.0) {
          const pts = Math.round(this.airTime * 350);
          this.triggerCallout(`AIR TIME +${pts}`, '#a855f7', pts, true);
        }
        this.vy = 0;
        this.isAirborne = false;
        this.airTime = 0;
      }
    } else {
      const slopeVy = (targetY - this.y) / Math.max(0.008, dt);
      this.y = targetY;
      this.vy = slopeVy;
    }

    // River landing drag & auto-recovery
    if (this.y < -1.0) {
      this.vx *= Math.max(0, 1 - 3.6 * dt);
      this.vz *= Math.max(0, 1 - 3.6 * dt);
      this.inRiverTimer += dt;
      if (this.inRiverTimer > 1.6) {
        this.reset(0, -100, -Math.PI / 2);
      }
    } else {
      this.inRiverTimer = 0;
    }

    this.wheelSpin += (newForward / 0.34) * dt;
    this.slipRatio = Math.min(1, Math.abs(newLateral) / 13.5);
    this.driftAngle = absSpeed > 2 ? Math.atan2(newLateral, Math.max(1, absSpeed)) : 0;

    // Visual drift-exit boost reward (like NFS/Asphalt!)
    if (this.isDrifting && absSpeed > 8.0) {
      this.driftTimer += dt;
      this.comboTimer = 4.2;
      const pts = Math.round((Math.abs(newLateral) * 1.4 + Math.abs(this.driftAngle) * 18) * absSpeed * dt * 0.75);
      this.activeDriftPoints += Math.max(1, pts);
      if (this.driftTimer > 1.8 && this.comboMultiplier < 5) {
        this.comboMultiplier = Math.min(5, Math.floor(this.driftTimer / 1.5) + 1);
      }
    } else if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0 && this.activeDriftPoints > 0) {
        const banked = this.activeDriftPoints * this.comboMultiplier;
        this.driftScore += banked;
        this.skillScore += banked;
        this.activeDriftPoints = 0;
        this.driftTimer = 0;
        this.comboMultiplier = 1;
      }
    }

    // 6-speed automatic gearshift with hysteresis, cooldown & torque cut
    const totalSpeed = Math.hypot(this.vx, this.vz);
    this.prevGear = this.gear;
    if (this.isReversing && forwardSpeed < -0.5) {
      this.gear = 'R';
      this.rpm = 1200 + (absSpeed / spec.reverseSpeed) * 5200;
    } else if (totalSpeed < 0.8 && throttle === 0) {
      this.gear = 'N';
      this.rpm = 900;
    } else {
      // Fixed physical gear ratios anchored to spec.maxSpeed (no jump when Nitro activates!)
      const ratio = Math.min(1.18, totalSpeed / spec.maxSpeed);
      let gearNum = typeof this.gear === 'number' ? this.gear : 1;
      const upThreshold = gearNum / 6;
      const downThreshold = (gearNum - 1) / 6 - 0.04;
      if (gearNum < 6 && ratio >= upThreshold) {
        gearNum++;
      } else if (gearNum > 1 && ratio < downThreshold) {
        gearNum--;
      }
      this.gear = gearNum;
      if (typeof this.prevGear === 'number' && gearNum > this.prevGear && throttle > 0 && this.shiftCooldown <= 0) {
        this.justShifted = true;
        this.shiftCutTimer = 0.065;
        this.shiftCooldown = 0.45;
      }
      const gearMin = (gearNum - 1) / 6;
      const inGearRatio = Math.max(0, Math.min(1.08, (ratio - gearMin) * 6));
      this.rpm = Math.round(1850 + Math.min(1, inGearRatio) * 5850 + (throttle ? 420 : 0) + (this.isBoosting ? 480 : 0));
    }

    // Match chassis pitch to bridge/ramp slope so bumpers & wheels NEVER sink into the deck!
    let targetSlopePitch = 0;
    if (!this.isAirborne && getGroundHeight) {
      const fSin = Math.sin(this.heading);
      const fCos = Math.cos(this.heading);
      const yF = getGroundHeight(this.x + fSin * 1.4, this.z + fCos * 1.4, this.y + 0.6, this.prevZ, this.onBridge);
      const yR = getGroundHeight(this.x - fSin * 1.4, this.z - fCos * 1.4, this.y + 0.6, this.prevZ, this.onBridge);
      if (Math.abs(yF - yR) < 1.5) {
        targetSlopePitch = -Math.atan2(yF - yR, 2.8);
      }
    }
    this.slopePitch += (targetSlopePitch - this.slopePitch) * Math.min(1, dt * 16);

    // Spring-damped suspension pitch, roll & landing heave
    const targetPitch = -this.weightTransfer * 0.032 - (this.isAirborne ? Math.max(-0.18, Math.min(0.18, this.vy * 0.02)) : 0);
    const targetRoll = -yawRate * Math.min(1, absSpeed / 20) * 0.038;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 11);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 11);
    this.heaveVel += (-this.heave * 110 - this.heaveVel * 12) * dt;
    this.heave += this.heaveVel * dt;
  }

  /**
   * Detects thrilling high-speed close passes past AI traffic (Forza/NFS/Asphalt Near Miss).
   */
  checkNearMisses(trafficVehicles, nowSec) {
    if (!trafficVehicles || this.speedKmh < 75 || this.isAirborne) return false;
    let triggered = false;
    for (let i = 0; i < trafficVehicles.length; i++) {
      const t = trafficVehicles[i];
      if (!t.visible) continue;
      const dx = this.x - t.x;
      const dz = this.z - t.z;
      const distSq = dx * dx + dz * dz;
      // Within close zone (~4.2m center-to-center) but not colliding (~3.65m)
      if (distSq > 13.4 && distSq < 22.5) {
        const last = this.nearMissCooldowns.get(t) || -99;
        if (nowSec - last > 3.5) {
          this.nearMissCooldowns.set(t, nowSec);
          this.nitro = Math.min(100, this.nitro + 14);
          this.triggerCallout('NEAR MISS +250', '#38bdf8', 250, true);
          this.justNearMissed = true;
          triggered = true;
          break;
        }
      }
    }
    return triggered;
  }
}
