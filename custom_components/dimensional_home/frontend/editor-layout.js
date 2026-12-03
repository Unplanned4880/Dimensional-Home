export class SplitResize {
  constructor(views, handle) {
    this.views = views;
    this.handle = handle;
    this.narrow = window.matchMedia('(max-width: 900px)');
    this.percent = 50;
    this.setOrientation = () =>
      handle.setAttribute('aria-orientation', this.narrow.matches ? 'horizontal' : 'vertical');
    handle.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      handle.setPointerCapture(event.pointerId);
      handle.focus({ preventScroll: true });
      event.preventDefault();
    });
    handle.addEventListener('pointermove', (event) => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      const rect = views.getBoundingClientRect();
      const fraction = this.narrow.matches
        ? (event.clientY - rect.top) / rect.height
        : (event.clientX - rect.left) / rect.width;
      this.resize(fraction * 100);
    });
    handle.addEventListener('dblclick', () => this.resize(50));
    handle.addEventListener('keydown', (event) => {
      const [less, more] = this.narrow.matches
        ? ['ArrowUp', 'ArrowDown']
        : ['ArrowLeft', 'ArrowRight'];
      const values = { [less]: this.percent - 4, [more]: this.percent + 4, Home: 24, End: 76 };
      if (!Object.hasOwn(values, event.key)) return;
      this.resize(values[event.key]);
      event.preventDefault();
    });
  }

  connect() {
    this.narrow.addEventListener('change', this.setOrientation);
    this.setOrientation();
  }

  disconnect() {
    this.narrow.removeEventListener('change', this.setOrientation);
  }

  resize(value) {
    this.percent = Math.round(Math.max(24, Math.min(76, value)));
    this.views.style.setProperty('--plan-share', this.percent + 'fr');
    this.views.style.setProperty('--scene-share', 100 - this.percent + 'fr');
    this.handle.setAttribute('aria-valuenow', this.percent);
  }
}
