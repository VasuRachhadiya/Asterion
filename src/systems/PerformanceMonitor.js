export class PerformanceMonitor {
  constructor(renderer) {
    this.renderer = renderer;
    this.fps = 60;
    this.frameTimeMs = 16.6;
    this.drawCalls = 0;
    this.triangles = 0;

    this._frames = 0;
    this._accumTime = 0;
    this.dynamicResolution = true;
    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.currentScale = 1.0;

    // Measured FPS history for Before/After Comparison
    this.basicFps = null;
    this.enhancedFps = null;
  }

  setBasePixelRatio(ratio) {
    this.basePixelRatio = ratio;
    this.renderer.setPixelRatio(this.basePixelRatio * this.currentScale);
  }

  update(dt, isBasicComparison) {
    this._frames++;
    this._accumTime += dt;

    if (this._accumTime >= 0.4) {
      this.fps = Math.round(this._frames / this._accumTime);
      this.frameTimeMs = Number(((this._accumTime / this._frames) * 1000).toFixed(1));
      this._frames = 0;
      this._accumTime = 0;

      if (isBasicComparison) {
        this.basicFps = this.fps;
      } else {
        this.enhancedFps = this.fps;
      }

      // Aggressive adaptive dynamic resolution scaling so full-speed Nitro & bridges stay smooth
      if (this.dynamicResolution) {
        if (this.fps < 50 && this.currentScale > 0.58) {
          this.currentScale = Math.max(0.58, this.currentScale - 0.10);
          this.renderer.setPixelRatio(this.basePixelRatio * this.currentScale);
        } else if (this.fps > 57 && this.currentScale < 1.0) {
          this.currentScale = Math.min(1.0, this.currentScale + 0.04);
          this.renderer.setPixelRatio(this.basePixelRatio * this.currentScale);
        }
      }
    }

    const info = this.renderer.info;
    this.drawCalls = info.render.calls;
    this.triangles = info.render.triangles;
  }
}
