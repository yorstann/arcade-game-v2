// Keyboard + mouse state, translated into field coordinates. The canvas is
// letterboxed, so mouse pixels are mapped through the same scale the renderer
// uses. Edge-triggered actions (bomb, pause) are consumed once per press.
import { FIELD } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = FIELD.width / 2;
    this.mouseY = FIELD.height / 2 - 120;
    this.mouseDown = false;
    this.bombQueued = false;
    this.pauseQueued = false;
    this.confirmQueued = false;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'Space') this.bombQueued = true;
        if (e.code === 'KeyP' || e.code === 'Escape') this.pauseQueued = true;
        if (e.code === 'Enter' || e.code === 'KeyR' || e.code === 'Space') this.confirmQueued = true;
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', (e) => this.setMouse(e.clientX, e.clientY));
    canvas.addEventListener('mousedown', (e) => {
      this.setMouse(e.clientX, e.clientY);
      if (e.button === 0) this.mouseDown = true;
      if (e.button === 2) this.bombQueued = true;
      this.confirmQueued = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      this.setMouse(t.clientX, t.clientY);
      this.mouseDown = true;
      this.confirmQueued = true;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      this.setMouse(t.clientX, t.clientY);
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', () => { this.mouseDown = false; });
  }

  // Called by the renderer each frame with the current letterbox transform.
  setView(scale, offsetX, offsetY) {
    this.scale = scale;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
  }

  setMouse(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    this.mouseX = (px - this.offsetX) / this.scale;
    this.mouseY = (py - this.offsetY) / this.scale;
  }

  // Movement axes from WASD or arrows, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  takeBomb() {
    const v = this.bombQueued;
    this.bombQueued = false;
    return v;
  }

  takePause() {
    const v = this.pauseQueued;
    this.pauseQueued = false;
    return v;
  }

  takeConfirm() {
    const v = this.confirmQueued;
    this.confirmQueued = false;
    return v;
  }
}
