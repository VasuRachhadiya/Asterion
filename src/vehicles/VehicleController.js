export class VehicleController {
  constructor(inputManager) {
    this.input = inputManager;
  }

  getControlState() {
    return {
      throttle: this.input.isDown('KeyW') || this.input.isDown('ArrowUp') || this.input.touch.throttle,
      brake: this.input.isDown('KeyS') || this.input.isDown('ArrowDown') || this.input.touch.brake,
      left: this.input.isDown('KeyA') || this.input.isDown('ArrowLeft') || this.input.touch.left,
      right: this.input.isDown('KeyD') || this.input.isDown('ArrowRight') || this.input.touch.right,
      handbrake: this.input.isDown('Space') || this.input.touch.handbrake,
      boost: this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight') || this.input.isDown('KeyN') || this.input.touch.boost
    };
  }
}
