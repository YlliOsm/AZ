import { MOUSE_DEAD_ZONE, WORLD_HEIGHT, WORLD_WIDTH } from './types';

const BLOCKED_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'KeyE',
  'KeyS',
  'KeyD',
  'KeyF',
  'KeyQ',
  'KeyM',
  'Enter',
  'Escape',
]);

export class InputManager {
  private pressed = new Set<string>();
  private mouseX = WORLD_WIDTH * 0.5;
  private mouseY = WORLD_HEIGHT * 0.5;
  private mouseDown = false;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp, { passive: false });
    window.addEventListener('mousemove', this.onMouseMove, { passive: true });
    window.addEventListener('mousedown', this.onMouseDown, { passive: false });
    window.addEventListener('mouseup', this.onMouseUp, { passive: true });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
  }

  isDown(code: string): boolean {
    return this.pressed.has(code);
  }

  isMouseDown(): boolean {
    return this.mouseDown;
  }

  getMouseWorldPosition(): { x: number; y: number } {
    return { x: this.mouseX, y: this.mouseY };
  }

  getMouseDeadZone(): number {
    return MOUSE_DEAD_ZONE;
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    this.pressed.add(event.code);
    if (BLOCKED_KEYS.has(event.code)) {
      event.preventDefault();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
    if (BLOCKED_KEYS.has(event.code)) {
      event.preventDefault();
    }
  };

  private onMouseMove = (event: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const x = ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    this.mouseX = Math.max(0, Math.min(WORLD_WIDTH, x));
    this.mouseY = Math.max(0, Math.min(WORLD_HEIGHT, y));
  };

  private onMouseDown = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.mouseDown = true;
      event.preventDefault();
    }
  };

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.mouseDown = false;
    }
  };
}

