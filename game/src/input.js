// Keyboard and mouse input. Movement keys, pass, shoot, sprint, pause,
// mute and restart. Mouse clicks pass toward the clicked spot on the pitch
// (or restart from the full-time screen). All keys are read per frame, so
// holding a direction keeps the player running.

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickedAt: { x: 0, y: 0 } };
    this.onFirstGesture = null;
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (this.onFirstGesture) this.onFirstGesture();
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse.x = x;
      this.mouse.y = y;
      this.mouse.clicked = true;
      this.mouse.clickedAt = { x, y };
      if (this.onFirstGesture) this.onFirstGesture();
    });
  }

  moveVector() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const dir = MOVE_KEYS[code];
      if (dir === 'up') y -= 1;
      if (dir === 'down') y += 1;
      if (dir === 'left') x -= 1;
      if (dir === 'right') x += 1;
    }
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  consumeClick() {
    const clicked = this.mouse.clicked;
    this.mouse.clicked = false;
    return clicked ? this.mouse.clickedAt : null;
  }

  endFrame() {
    this.pressed.clear();
  }
}
