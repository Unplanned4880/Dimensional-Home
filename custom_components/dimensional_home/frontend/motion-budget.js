// Optional motion yields to interaction on consistently slow renderers.
export class MotionBudget {
  constructor(onChange = () => {}) {
    this.onChange = onChange;
    this.enabled = true;
    this.level = 'full';
    this.samples = 0;
    this.slow = 0;
    this.fast = 0;
  }
  configure(enabled = true) {
    this.enabled = enabled;
    if (!enabled) this.change('full');
  }
  change(level) {
    if (level === this.level) return false;
    this.level = level;
    this.slow = 0;
    this.fast = 0;
    this.onChange(level);
    return true;
  }
  record(renderMs, frameGap = 0, target = 33) {
    if (!this.enabled || !Number.isFinite(renderMs) || renderMs < 0) return false;
    if (++this.samples <= 8) return false;
    const cost = Math.max(renderMs, Math.min(300, Math.max(0, frameGap - target)));
    const slow = cost > Math.max(36, target * 1.3);
    if (slow) {
      this.slow++;
      this.fast = 0;
    } else {
      this.slow = Math.max(0, this.slow - 1);
      if (cost < target * 0.72) this.fast++;
      else this.fast = 0;
    }
    if (this.level === 'full' && this.slow >= 18) return this.change('economy');
    if (this.level === 'economy' && this.slow >= 24) return this.change('still');
    if (this.level !== 'full' && this.fast >= 35)
      return this.change(this.level === 'still' ? 'economy' : 'full');
    return false;
  }
}
