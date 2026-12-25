import type { Buffer, Geometry, WebGLRenderer } from "pixi.js";

/**
 * Works around a defect of the browser's Direct3D 11 layer (ANGLE, the default on Windows): when a
 * vertex or index buffer that has been drawn before gets new data, it sometimes draws old and new
 * data mixed, although the buffer holds the right values. On the map this showed as stray stripes
 * between hexes, typically right after a city or fortification appeared.
 *
 * Measured with the same moves: OpenGL, Vulkan, Direct3D 9 and software rendering never showed it;
 * other usage hints, full uploads and new vertex arrays did not help on Direct3D 11. Only giving
 * changed data a new GPU buffer does. The map redraws rarely and is small, so this is cheap.
 */
export function useFreshBuffers(renderer: WebGLRenderer): void {
  /** Data version of each buffer when it was last drawn. */
  const drawn = new WeakMap<Buffer, number>();
  const system = renderer.geometry;
  const bind = system.bind.bind(system);
  system.bind = (geometry: Geometry, program) => {
    if (geometry.buffers.some((b) => drawn.has(b) && drawn.get(b) !== b._updateID)) {
      // Pixi creates both again while binding.
      for (const buffer of geometry.buffers) buffer.unload();
      geometry.unload();
    }
    bind(geometry, program);
    for (const buffer of geometry.buffers) drawn.set(buffer, buffer._updateID);
  };
}
