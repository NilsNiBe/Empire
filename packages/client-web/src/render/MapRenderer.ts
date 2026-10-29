import { Application } from "pixi.js";

/**
 * Owns the Pixi application that draws the world map.
 *
 * Kept free of React so the rendering layer can be replaced (or reused in a
 * desktop shell) without touching UI panels or engine code.
 */
export class MapRenderer {
  private readonly app = new Application();
  private initialized = false;
  private destroyed = false;

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, background: "#1b1f24", antialias: true });
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    this.initialized = true;
    host.appendChild(this.app.canvas);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.initialized) {
      this.app.destroy(true, { children: true });
    }
  }
}
