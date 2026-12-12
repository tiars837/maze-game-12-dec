// Input for Emberwick: keyboard first (WASD and arrows), mouse for chalk and
// menus, and a drag-anywhere touch stick so the maze is playable on a tablet.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = [];
    this.mouse = { x: 0, y: 0, clicked: false };
    this.touch = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
    this.onFirstGesture = null;
    this.attach();
  }

  attach() {
    window.addEventListener("keydown", (event) => {
      const code = event.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) event.preventDefault();
      if (!event.repeat) this.pressed.push(code);
      this.down.add(code);
      this.gesture();
    });
    window.addEventListener("keyup", (event) => this.down.delete(event.code));
    window.addEventListener("blur", () => this.down.clear());

    const toCanvas = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
        y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
      };
    };
    this.canvas.addEventListener("mousemove", (event) => {
      const p = toCanvas(event);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    this.canvas.addEventListener("mousedown", (event) => {
      const p = toCanvas(event);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.clicked = true;
      this.gesture();
    });
    this.canvas.addEventListener("touchstart", (event) => {
      event.preventDefault();
      const t = event.changedTouches[0];
      const p = toCanvas(t);
      this.touch = { active: true, id: t.identifier, ox: p.x, oy: p.y, dx: 0, dy: 0 };
      this.gesture();
    }, { passive: false });
    this.canvas.addEventListener("touchmove", (event) => {
      event.preventDefault();
      for (const t of event.changedTouches) {
        if (t.identifier !== this.touch.id) continue;
        const p = toCanvas(t);
        this.touch.dx = p.x - this.touch.ox;
        this.touch.dy = p.y - this.touch.oy;
      }
    }, { passive: false });
    const endTouch = (event) => {
      for (const t of event.changedTouches) {
        if (t.identifier === this.touch.id) {
          if (Math.hypot(this.touch.dx, this.touch.dy) < 14) this.mouse.clicked = true;
          this.touch.active = false;
          this.touch.dx = 0;
          this.touch.dy = 0;
        }
      }
    };
    this.canvas.addEventListener("touchend", endTouch);
    this.canvas.addEventListener("touchcancel", endTouch);
  }

  gesture() {
    if (this.onFirstGesture) {
      const fn = this.onFirstGesture;
      this.onFirstGesture = null;
      fn();
    }
  }

  isDown(...codes) {
    return codes.some((code) => this.down.has(code));
  }

  // Edge-triggered key press, consumed once.
  wasPressed(...codes) {
    const idx = this.pressed.findIndex((code) => codes.includes(code));
    if (idx < 0) return false;
    this.pressed.splice(idx, 1);
    return true;
  }

  takeClick() {
    const clicked = this.mouse.clicked;
    this.mouse.clicked = false;
    return clicked;
  }

  // Movement intent in [-1, 1] on each axis, normalised for diagonals.
  axis() {
    let x = 0;
    let y = 0;
    if (this.isDown("KeyA", "ArrowLeft")) x -= 1;
    if (this.isDown("KeyD", "ArrowRight")) x += 1;
    if (this.isDown("KeyW", "ArrowUp")) y -= 1;
    if (this.isDown("KeyS", "ArrowDown")) y += 1;
    if (x === 0 && y === 0 && this.touch.active) {
      const mag = Math.hypot(this.touch.dx, this.touch.dy);
      if (mag > 16) {
        const scale = Math.min(1, mag / 90) / mag;
        x = this.touch.dx * scale;
        y = this.touch.dy * scale;
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  sprinting() {
    return this.isDown("ShiftLeft", "ShiftRight");
  }
}
