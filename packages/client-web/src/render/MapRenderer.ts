import { Application, Container, Graphics, Text } from "pixi.js";
import {
  cityAt,
  cityStability,
  getTile,
  getWonder,
  productionCost,
  turnsToComplete,
  type City,
  getUnitType,
  hexEquals,
  hexKey,
  hexNeighbors,
  parseEdgeKey,
  parseHexKey,
  type GameMap,
  type GameRules,
  type GameState,
  type Hex,
  territory,
  UNKNOWN_TERRAIN_ID,
  cityFood,
  playerEpoch,
  workedFields,
} from "@empire/engine";
import { selectedHex, selectedUnits, type Selection } from "../game/selection";
import { combatEffects, ease, planSlides, type MapEffects } from "./animations";
import { useFreshBuffers } from "./freshBuffers";
import { layoutHexUnits, unitAtPoint } from "./hexUnits";
import { HEX_SIZE, hexCorners, hexToPixel, pixelToHex, sharedEdge, type Point } from "./layout";
import { citySkyline } from "./citySkylines";
import { gaugeSegments, spaceUse } from "./spaceGauge";
import { footprintHeight, hpBarMetrics, type UnitBox } from "./unitLayout";
import { experiencePips, hpColor, PIP_COLOR, unitSymbolShapes } from "./unitSymbols";

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 3;
/** Below this unit symbols cannot be made out any more. */
const READABLE_ZOOM = 0.5;
const START_ZOOM = 0.8;
/** Pointer travel (px) before a press counts as a drag instead of a click. */
const DRAG_THRESHOLD = 4;
/** Fingers are less steady. */
const TOUCH_DRAG_THRESHOLD = 12;
/** Holding a finger still this long (ms) counts as a right click. */
const LONG_PRESS_MS = 450;
const SELECTION_COLOR = 0xffd54a;
const ATTACK_COLOR = 0xff5a4f;
/** Same light blue as reachable hexes: blue means movement. */
const MOVES_MARKER_COLOR = 0x9be7ff;
const CITY_FRAME_WIDTH = 3;
const CAPITAL_STAR_COLOR = 0xffd54a;
const CITY_BAR_WIDTH = 22;
/** Cities are drawn a little wider than their design grid, so they fill the hex. */
const SKYLINE_SCALE = 1.35;
const IDLE_COLOR = 0xe67e22;
const GROWTH_COLOR = 0x9ccc65;
const BESIEGED_COLOR = 0xff6b5f;
const BADGE_COLOR = 0x222831;
const ATTENTION_COLOR = 0xff9800;
const SHIELD_COLOR = 0xffffff;
const FOG_COLOR = 0x0b0e12;
const STABILITY_LABEL_COLORS: Readonly<Record<string, number>> = { unrest: 0xffd54a, protest: 0xffb74d, crisis: 0xff6b5f };
const FORT_COLOR = 0x6b5434;
const SPACE_USED_COLOR = 0xffffff;
const SPACE_FULL_COLOR = 0xffa726;
const SUPPLY_COLORS = { limited: 0xffb74d, none: 0xe74c3c } as const;
const NETWORK_COLOR = 0xfff3b0;
/** Dots on the hexes a selected city works: what a citizen gets there. */
const FOOD_COLOR = 0xffee58;
const PRODUCTION_COLOR = 0xff5722;
const RAIL_COLOR = 0x2b2b2b;
const BROKEN_RAIL_COLOR = 0xd32f2f;
/** Violet: destinations reachable by rail (blue is marching). */
const RAIL_TARGET_COLOR = 0xc59bff;

/** A running animation; `update` gets its progress from 0 to 1. */
type Animation = {
  readonly start: number;
  readonly duration: number;
  /** Unit drawn by the animation instead of the unit layer. */
  readonly unitId?: string;
  readonly view: Container;
  readonly update: (progress: number) => void;
};

export type MapClick = {
  /** Clicked hex, or null when the click was outside the map. */
  readonly hex: Hex | null;
  /** Unit drawn under the pointer, if any. */
  readonly unitId: string | null;
  /** Shift held: extend the selection instead of replacing it. */
  readonly shiftKey: boolean;
  /** Made with a finger. */
  readonly touch?: boolean;
  /** Position in the window, for menus and hints; when hovering, where the hex or unit was entered. */
  readonly pointer?: { readonly x: number; readonly y: number };
};

export type MapRendererOptions = {
  /** Hovered hex and unit; hex is null outside the map. */
  onHover?: (hover: MapClick) => void;
  onClick?: (click: MapClick) => void;
  /** Double click on a map hex (selects all own units there). */
  onDoubleClick?: (click: MapClick) => void;
  /** Right click on a map hex (used for move and attack orders). */
  onSecondaryClick?: (click: MapClick) => void;
};

export type MoveOverlay = {
  /** Hexes the selected unit or group can end its move on. */
  readonly targets: readonly Hex[];
  /** Previewed paths (one per moving unit), each including start and destination. */
  readonly paths: readonly (readonly Hex[])[];
  /** Hexes the selected unit can reach by rail. */
  readonly railTargets: readonly Hex[];
  /** Adjacent enemy hexes the selected unit can attack. */
  readonly attackHexes: readonly Hex[];
  /** Unit that the previewed attack would hit. */
  readonly targetUnitId: string | null;
};

export type MapRendererDisplay = {
  readonly terrainColors: Readonly<Record<string, string>>;
  readonly playerColors: Readonly<Record<string, string>>;
};

/**
 * Owns the Pixi application that draws the world map.
 *
 * Kept free of React so the rendering layer can be replaced (or reused in a
 * desktop shell) without touching UI panels or engine code.
 */
export class MapRenderer {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly terrainLayer = new Graphics();
  private readonly riverLayer = new Graphics();
  private readonly borderLayer = new Graphics();
  private readonly cityLayer = new Graphics();
  private readonly fogLayer = new Graphics();
  private readonly networkLayer = new Graphics();
  private readonly projectLayer = new Graphics();
  private readonly targetLayer = new Graphics();
  /** Ring showing how much room is left on occupied hexes. */
  private readonly spaceLayer = new Graphics();
  private readonly unitLayer = new Graphics();
  private readonly selectionLayer = new Graphics();
  private readonly attentionLayer = new Graphics();
  private readonly pathLayer = new Graphics();
  private readonly hoverLayer = new Graphics();
  private readonly animationLayer = new Container();
  private animations: Animation[] = [];
  private animate = true;
  private viewerId: string | null = null;
  /** City names and capital stars, drawn above units so they stay readable. */
  private readonly cityLabels = new Container();
  private initialized = false;
  private destroyed = false;
  private hovered: Hex | null = null;
  private selection: Selection = null;
  private moveOverlay: MoveOverlay = { targets: [], railTargets: [], paths: [], attackHexes: [], targetUnitId: null };
  private hoveredUnitId: string | null = null;
  private drag: { lastX: number; lastY: number; distance: number } | null = null;

  constructor(
    private state: GameState,
    private readonly rules: GameRules,
    private readonly display: MapRendererDisplay,
    private readonly options: MapRendererOptions = {},
  ) {
    this.world.addChild(
      this.terrainLayer,
      this.borderLayer,
      this.riverLayer,
      this.cityLayer,
      this.fogLayer,
      this.networkLayer,
      this.projectLayer,
      this.targetLayer,
      this.spaceLayer,
      this.unitLayer,
      this.attentionLayer,
      this.selectionLayer,
      this.pathLayer,
      this.hoverLayer,
      this.cityLabels,
      this.animationLayer,
    );
  }

  private get map(): GameMap {
    return this.state.map;
  }

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({
      resizeTo: host,
      background: "#1b1f24",
      antialias: true,
      // Sharp on phones, too; more than 2 costs a lot and shows little.
      resolution: Math.min(2, window.devicePixelRatio || 1),
      autoDensity: true,
    });
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    this.initialized = true;
    if ("gl" in this.app.renderer) useFreshBuffers(this.app.renderer);
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.drawMap();
    this.drawBorders();
    this.drawCities();
    this.drawUnits();
    this.fitToView();
    // On small screens the whole map does not fit: start at home.
    const home =
      Object.values(this.state.cities).find((c) => c.capital && c.ownerId === this.viewerId) ??
      Object.values(this.state.units).find((u) => u.ownerId === this.viewerId);
    if (home) this.showHex(home.hex);
    this.attachInput(this.app.canvas);
    this.app.ticker.add(() => {
      this.updateAnimations();
      this.attentionLayer.alpha = this.animate ? 0.8 + 0.2 * Math.sin(performance.now() / 200) : 1;
    });
  }

  /** Player whose city production is shown; null shows none (editor). */
  setViewer(playerId: string | null): void {
    if (this.viewerId === playerId) return;
    this.viewerId = playerId;
    if (this.initialized) this.drawCities();
  }

  /** Points out hexes with a pulsing orange ring. */
  setAttention(hexes: readonly Hex[]): void {
    const g = this.attentionLayer;
    g.clear();
    for (const h of hexes) {
      const center = hexToPixel(h);
      g.poly(hexCorners(center, HEX_SIZE + 9)).stroke({ width: 3, color: 0x111111, alpha: 0.6 });
      g.poly(hexCorners(center, HEX_SIZE + 5)).stroke({ width: 6, color: ATTENTION_COLOR });
    }
  }

  setAnimate(on: boolean): void {
    this.animate = on;
  }

  /** Moves the camera so that `h` is comfortably in view; does nothing when it already is. */
  showHex(h: Hex): void {
    if (!this.initialized) return;
    const scale = this.world.scale.x;
    const p = hexToPixel(h);
    const x = this.world.x + p.x * scale;
    const y = this.world.y + p.y * scale;
    const { width, height } = this.app.screen;
    const margin = HEX_SIZE * 2 * scale;
    if (x > margin && y > margin && x < width - margin && y < height - margin) return;
    this.world.position.set(width / 2 - p.x * scale, height / 2 - p.y * scale);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.initialized) {
      this.app.destroy(true, { children: true });
    }
  }

  /** Redraws for a new state; terrain only when the map changed (founded cities). The camera is kept. */
  setState(state: GameState): void {
    const mapChanged = state.map !== this.state.map || state.brokenRails !== this.state.brokenRails;
    const bordersChanged = mapChanged || territory(state, this.rules) !== territory(this.state, this.rules);
    const slides = this.animate && this.initialized ? planSlides(this.state, state) : [];
    this.state = state;
    const sliding = new Set(slides.map((s) => s.unitId));
    this.stopAnimations((a) => a.unitId !== undefined && (sliding.has(a.unitId) || !state.units[a.unitId]));
    for (const { unitId, from, to, duration } of slides) {
      const unit = state.units[unitId]!;
      const box = layoutHexUnits(state, this.rules, unit.hex).find((b) => b.id === unitId);
      if (!box) continue;
      const view = new Graphics();
      this.drawUnitBox(view, box, { x: 0, y: 0 });
      view.position.set(from.x, from.y);
      const update = (t: number) => view.position.set(from.x + (to.x - from.x) * ease(t), from.y + (to.y - from.y) * ease(t));
      this.startAnimation({ duration, unitId, view, update });
    }
    if (mapChanged) this.drawMap();
    if (bordersChanged) this.drawBorders();
    this.drawCities();
    this.drawUnits();
    this.drawSelection();
  }

  /** Shows the fights of the last action: shells in flight, hits, damage numbers and destroyed units. */
  playEffects(effects: MapEffects): void {
    if (!this.animate || !this.initialized) return;
    combatEffects(effects.events, effects.before).forEach((fight, index) => {
      // The fights of a joint attack follow one another.
      const delay = index * 220;
      const from = hexToPixel(fight.attackerHex);
      const to = hexToPixel(fight.targetHex);
      let hit = delay;
      if (fight.ranged) {
        const shell = new Graphics();
        shell.circle(0, 0, 3.5).fill(0x111111).stroke({ width: 1, color: SELECTION_COLOR });
        this.startAnimation({
          delay,
          duration: 240,
          view: shell,
          update: (t) => shell.position.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 22),
        });
        hit += 240;
      }
      // Numbers of a joint attack stand side by side.
      const shift = (p: Point): Point => ({ x: p.x + [0, 18, -18][index % 3]!, y: p.y });
      this.showHit(shift(to), fight.damageDealt, fight.targetDestroyed, hit);
      if (fight.damageTaken !== null) this.showHit(shift(from), fight.damageTaken, fight.attackerDestroyed, hit + 160);
    });
  }

  private showHit(at: Point, damage: number, destroyed: boolean, delay: number): void {
    const flash = new Graphics();
    this.startAnimation({
      delay,
      duration: destroyed ? 520 : 260,
      view: flash,
      update: (t) => {
        flash.clear();
        const radius = HEX_SIZE * (destroyed ? 0.3 + 0.8 * t : 0.3 + 0.35 * t);
        flash.circle(at.x, at.y, radius).fill({ color: ATTACK_COLOR, alpha: 0.45 * (1 - t) });
        flash.circle(at.x, at.y, radius).stroke({ width: destroyed ? 4 : 2, color: SELECTION_COLOR, alpha: 1 - t });
      },
    });
    const label = new Text({
      text: damage === 0 ? "0" : `−${damage}`,
      style: {
        fontFamily: "system-ui, sans-serif",
        fontSize: 15,
        fontWeight: "800",
        fill: damage === 0 ? 0xdddddd : 0xff8a80,
        stroke: { color: 0x111111, width: 4 },
      },
      resolution: 4,
    });
    label.anchor.set(0.5, 0.5);
    this.startAnimation({
      delay,
      duration: 900,
      view: label,
      update: (t) => {
        label.position.set(at.x, at.y - HEX_SIZE * (0.35 + 0.6 * t));
        label.alpha = t < 0.6 ? 1 : (1 - t) / 0.4;
      },
    });
  }

  private startAnimation(animation: Omit<Animation, "start"> & { readonly delay?: number }): void {
    const { delay = 0, ...rest } = animation;
    this.animations.push({ ...rest, start: performance.now() + delay });
    animation.view.visible = delay === 0;
    animation.update(0);
    this.animationLayer.addChild(animation.view);
  }

  private stopAnimations(which: (a: Animation) => boolean): void {
    const stopped = this.animations.filter(which);
    if (stopped.length === 0) return;
    this.animations = this.animations.filter((a) => !stopped.includes(a));
    for (const a of stopped) a.view.destroy();
  }

  private updateAnimations(): void {
    if (this.animations.length === 0) return;
    const now = performance.now();
    for (const a of this.animations) {
      if (now < a.start) continue;
      a.view.visible = true;
      a.update(Math.min(1, (now - a.start) / a.duration));
    }
    const over = (a: Animation) => now >= a.start + a.duration;
    const unitsArrived = this.animations.some((a) => over(a) && a.unitId !== undefined);
    this.stopAnimations(over);
    if (unitsArrived) this.drawUnits();
  }

  /** Shades hexes outside `visible` (fog of war); null removes the fog. */
  setFog(visible: ReadonlySet<string> | null): void {
    const g = this.fogLayer;
    g.clear();
    if (!visible) return;
    for (const tile of this.map.tiles) {
      if (!visible.has(hexKey(tile.hex))) g.poly(hexCorners(hexToPixel(tile.hex))).fill({ color: FOG_COLOR, alpha: 0.38 });
    }
  }

  /** Marks hexes reached by the viewer's supply network; null hides the overlay. */
  setSupplyOverlay(network: ReadonlySet<string> | null): void {
    const g = this.networkLayer;
    g.clear();
    for (const key of network ?? []) {
      const { x, y } = hexToPixel(parseHexKey(key));
      g.circle(x, y + HEX_SIZE * 0.55, 2.2).fill({ color: NETWORK_COLOR, alpha: 0.9 });
    }
  }

  /** Planned railway routes, drawn as dotted lines. */
  setProjectRoutes(routes: readonly (readonly Hex[])[]): void {
    const g = this.projectLayer;
    g.clear();
    for (const route of routes) {
      for (let i = 1; i < route.length; i++) {
        const a = hexToPixel(route[i - 1]!);
        const b = hexToPixel(route[i]!);
        for (let t = 0.1; t < 1; t += 0.2) {
          g.circle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 1.6).fill({ color: RAIL_COLOR, alpha: 0.8 });
        }
      }
    }
  }

  setSelection(selection: Selection): void {
    this.selection = selection;
    this.drawSelection();
  }

  setMoveOverlay(overlay: MoveOverlay): void {
    this.moveOverlay = overlay;
    this.drawMoveOverlay();
  }

  private drawMap(): void {
    const g = this.terrainLayer;
    g.clear();
    for (const tile of this.map.tiles) {
      const corners = hexCorners(hexToPixel(tile.hex));
      g.poly(corners)
        .fill(this.display.terrainColors[tile.terrainId] ?? "#ff00ff")
        .stroke({ width: 1, color: 0x1b1f24, alpha: 0.5 });
    }

    const rivers = this.riverLayer;
    rivers.clear();
    for (const key of Object.keys(this.map.riverEdges)) {
      const [a, b] = parseEdgeKey(key);
      const [p1, p2] = sharedEdge(a, b);
      rivers.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
    }
    rivers.stroke({ width: 5, color: 0x3a7bd5, cap: "round" });

    // Railways: a line between hex centers with cross ties.
    for (const key of Object.keys(this.map.railEdges)) {
      const [a, b] = parseEdgeKey(key).map((h) => hexToPixel(h));
      const dx = b!.x - a!.x;
      const dy = b!.y - a!.y;
      if (this.state.brokenRails[key]) {
        // Torn up: two bent stubs and a red cross in the gap.
        const at = (t: number) => ({ x: a!.x + dx * t, y: a!.y + dy * t });
        const [end1, end2, gap] = [at(0.32), at(0.68), at(0.5)];
        rivers.moveTo(a!.x, a!.y).lineTo(end1.x, end1.y - 3).stroke({ width: 2, color: BROKEN_RAIL_COLOR });
        rivers.moveTo(b!.x, b!.y).lineTo(end2.x, end2.y - 3).stroke({ width: 2, color: BROKEN_RAIL_COLOR });
        for (const side of [-1, 1]) {
          rivers.moveTo(gap.x - 5, gap.y - 5 * side).lineTo(gap.x + 5, gap.y + 5 * side).stroke({ width: 3, color: BROKEN_RAIL_COLOR });
        }
        continue;
      }
      rivers.moveTo(a!.x, a!.y).lineTo(b!.x, b!.y).stroke({ width: 2, color: RAIL_COLOR });
      const length = Math.hypot(dx, dy);
      const nx = (-dy / length) * 4;
      const ny = (dx / length) * 4;
      for (let t = 0.2; t < 1; t += 0.2) {
        const x = a!.x + dx * t;
        const y = a!.y + dy * t;
        rivers.moveTo(x - nx, y - ny).lineTo(x + nx, y + ny).stroke({ width: 1.5, color: RAIL_COLOR });
      }
    }
  }

  /** The land of every player: a light tint and a line inside its edge. */
  private drawBorders(): void {
    const g = this.borderLayer;
    g.clear();
    const land = territory(this.state, this.rules);
    const explored = (h: Hex) => getTile(this.map, h) !== undefined && getTile(this.map, h)!.terrainId !== UNKNOWN_TERRAIN_ID;
    for (const [key, city] of land) {
      const h = parseHexKey(key);
      if (!explored(h)) continue;
      const color = this.display.playerColors[city.ownerId] ?? "#888888";
      const center = hexToPixel(h);
      g.poly(hexCorners(center)).fill({ color, alpha: 0.1 });
      for (const n of hexNeighbors(h)) {
        if (land.get(hexKey(n))?.ownerId === city.ownerId) continue;
        // Slightly inside the hex, so the lines of two neighbors lie side by side.
        const [a, b] = sharedEdge(h, n).map((p) => ({ x: center.x + (p.x - center.x) * 0.93, y: center.y + (p.y - center.y) * 0.93 }));
        g.moveTo(a!.x, a!.y).lineTo(b!.x, b!.y).stroke({ width: 2.5, color, alpha: 0.9, cap: "round" });
      }
    }
  }

  /** Owner frame, building icon and label per city; owners change, so this is redrawn with the state. */
  private drawCities(): void {
    const g = this.cityLayer;
    g.clear();
    // Clear all labels first: resource letters and city names share this container.
    for (const child of this.cityLabels.removeChildren()) child.destroy();
    // Supply depots: a crate in the owner's color near the upper left edge.
    for (const [key, ownerId] of Object.entries(this.state.depots)) {
      const center = hexToPixel(parseHexKey(key));
      const x = center.x - HEX_SIZE * 0.55;
      const y = center.y - HEX_SIZE * 0.5;
      g.rect(x, y, 9, 9)
        .fill(this.display.playerColors[ownerId] ?? "#888888")
        .stroke({ width: 1, color: 0x111111 });
      g.moveTo(x, y).lineTo(x + 9, y + 9).moveTo(x + 9, y).lineTo(x, y + 9).stroke({ width: 1, color: 0x111111 });
    }
    // Resources: a diamond in the resource color with its initial, at the upper right.
    for (const [key, resourceId] of Object.entries(this.map.resources)) {
      const center = hexToPixel(parseHexKey(key));
      const resource = this.rules.resources.resources.find((r) => r.id === resourceId);
      const x = center.x + HEX_SIZE * 0.45;
      const y = center.y - HEX_SIZE * 0.45;
      g.poly([x, y - 6, x + 6, y, x, y + 6, x - 6, y])
        .fill(resource?.color ?? "#888888")
        .stroke({ width: 1, color: 0xffffff });
      const letter = new Text({
        text: (resource?.name ?? resourceId).charAt(0),
        style: { fontFamily: "system-ui, sans-serif", fontSize: 7, fontWeight: "700", fill: 0xffffff },
        resolution: 4,
      });
      letter.anchor.set(0.5, 0.5);
      letter.position.set(x, y + 0.5);
      this.cityLabels.addChild(letter);
    }
    // Fortifications: one sandbag block per level along the lower left edge.
    for (const [key, level] of Object.entries(this.state.fortifications)) {
      const center = hexToPixel(parseHexKey(key));
      for (let i = 0; i < level; i++) {
        g.rect(center.x - HEX_SIZE * 0.62 + i * 8, center.y + HEX_SIZE * 0.3 - i * 4.5, 7, 5)
          .fill(FORT_COLOR)
          .stroke({ width: 0.8, color: 0x111111 });
      }
    }
    const marks = new Graphics();
    this.cityLabels.addChild(marks);

    for (const city of Object.values(this.state.cities)) {
      const center = hexToPixel(city.hex);
      const color = this.display.playerColors[city.ownerId] ?? "#888888";
      g.poly(hexCorners(center, HEX_SIZE - CITY_FRAME_WIDTH / 2 - 1)).stroke({ width: CITY_FRAME_WIDTH, color });
      // The city of its age, visible while no units stand in it.
      const ground = center.y + 11;
      for (const s of citySkyline(playerEpoch(this.state, this.rules, city.ownerId), city.population)) {
        if (s.kind === "dot") g.circle(center.x + s.cx * SKYLINE_SCALE, ground + s.cy * SKYLINE_SCALE, s.r * SKYLINE_SCALE).fill(s.color);
        else g.poly(s.points.flatMap((p) => [center.x + p.x * SKYLINE_SCALE, ground + p.y * SKYLINE_SCALE])).fill(s.color);
      }

      if (city.capital) {
        marks.star(center.x, center.y - HEX_SIZE + 9, 5, 5, 2.2).fill(CAPITAL_STAR_COLOR).stroke({ width: 1, color: 0x111111 });
      }
      const label = new Text({
        text: `${city.population} ${city.name}`,
        style: {
          fontFamily: "system-ui, sans-serif",
          fontSize: 9,
          fontWeight: "600",
          // The name shows the city's stability level (white when content).
          fill: STABILITY_LABEL_COLORS[cityStability(this.state, this.rules, city).level.id] ?? 0xffffff,
          stroke: { color: 0x111111, width: 3 },
        },
        resolution: 4,
      });
      label.anchor.set(0.5, 0.5);
      label.position.set(center.x, center.y + HEX_SIZE - 9);
      this.cityLabels.addChild(label);

      // Production, only for the viewer: the other side's plans stay hidden, also while the AI plays.
      if (city.ownerId === this.viewerId) {
        this.drawProduction(marks, city, center);
        this.drawGrowth(marks, city, center);
      }
    }
  }

  /** A short text in the rows below a city. */
  private drawNote(text: string, x: number, y: number, color: number): void {
    const label = new Text({
      text,
      style: { fontFamily: "system-ui, sans-serif", fontSize: 10, fontWeight: "800", fill: color, stroke: { color: 0x111111, width: 3 } },
      resolution: 4,
    });
    label.anchor.set(0.5, 0.5);
    label.position.set(x, y);
    this.cityLabels.addChild(label);
  }

  /** Below the production: the next size, food collected for it and the turns left; – when the city does not grow. */
  private drawGrowth(g: Graphics, city: City, center: Point): void {
    const { stop, needed, turns } = cityFood(this.state, this.rules, city);
    if (stop === "full-size") return;
    const y = center.y + HEX_SIZE + 9;
    const iconX = center.x - 24;
    const color = stop === "besieged" ? BESIEGED_COLOR : GROWTH_COLOR;
    // A little person: head and shoulders.
    g.rect(iconX, y, 13.5, 9).fill(BADGE_COLOR).stroke({ width: 1, color });
    g.circle(iconX + 6.75, y + 3, 1.7).fill(color);
    g.moveTo(iconX + 3.4, y + 8.4).arc(iconX + 6.75, y + 8.4, 3.35, Math.PI, 0).fill(color);
    const barX = iconX + 15.5;
    g.rect(barX, y + 2.5, CITY_BAR_WIDTH, 4).fill(0x111111);
    g.rect(barX, y + 2.5, CITY_BAR_WIDTH * Math.min(1, city.food / needed), 4).fill(color);
    this.drawNote(turns === null ? "–" : `${turns}`, barX + CITY_BAR_WIDTH + 6, y + 4.5, turns === null ? color : 0xffffff);
  }

  /** Below the city name: symbol of what is being built, progress and turns left; an orange ! when idle. */
  private drawProduction(g: Graphics, city: City, center: Point): void {
    const y = center.y + HEX_SIZE - 2;
    const note = (text: string, x: number, color: number) => this.drawNote(text, x, y + 4.5, color);
    if (!city.producing) {
      g.circle(center.x, y + 5, 6).fill(IDLE_COLOR).stroke({ width: 1, color: 0x111111 });
      note("!", center.x, 0xffffff);
      return;
    }
    const iconX = center.x - 24;
    g.rect(iconX, y, 13.5, 9).fill(BADGE_COLOR).stroke({ width: 1, color: MOVES_MARKER_COLOR });
    if (getWonder(this.rules, city.producing)) g.star(iconX + 6.75, y + 4.5, 5, 3.6, 1.6).fill(CAPITAL_STAR_COLOR);
    else drawSymbol(g, city.producing, iconX, y, 13.5, 9, BADGE_COLOR);
    const ratio = Math.min(1, city.progress / productionCost(this.rules, city.producing));
    const barX = iconX + 15.5;
    g.rect(barX, y + 2.5, CITY_BAR_WIDTH, 4).fill(0x111111);
    g.rect(barX, y + 2.5, CITY_BAR_WIDTH * ratio, 4).fill(MOVES_MARKER_COLOR);
    const turns = turnsToComplete(this.state, this.rules, city);
    note(turns === null ? "–" : `${turns}`, barX + CITY_BAR_WIDTH + 6, 0xffffff);
  }

  private drawUnits(): void {
    const g = this.unitLayer;
    g.clear();
    const occupied = new Map<string, Hex>();
    for (const unit of Object.values(this.state.units)) occupied.set(hexKey(unit.hex), unit.hex);
    this.drawSpace([...occupied.values()]);
    const moving = new Set(this.animations.map((a) => a.unitId));
    for (const h of occupied.values()) {
      const center = hexToPixel(h);
      for (const box of layoutHexUnits(this.state, this.rules, h)) if (!moving.has(box.id)) this.drawUnitBox(g, box, center);
    }
  }

  /** Space gauge of every occupied hex. */
  private drawSpace(hexes: readonly Hex[]): void {
    const g = this.spaceLayer;
    g.clear();
    const segments = gaugeSegments(this.rules.units.hexCapacity);
    for (const h of hexes) {
      const center = hexToPixel(h);
      const { used, full } = spaceUse(this.state, this.rules, h);
      const color = full ? SPACE_FULL_COLOR : SPACE_USED_COLOR;
      segments.forEach((points, point) => {
        const line = points.flatMap((p) => [center.x + p.x, center.y + p.y]);
        // Used points stand on a dark base, so they also show on light city tiles.
        g.poly(line, false).stroke({ width: 4, color: 0x111111, alpha: point < used ? 0.85 : 0.4 });
        if (point < used) g.poly(line, false).stroke({ width: 2.4, color });
      });
    }
  }

  private drawUnitBox(g: Graphics, box: UnitBox, center: Point): void {
    const bar = hpBarMetrics();
    const unit = this.state.units[box.id]!;
    const x = center.x + box.x;
    const y = center.y + box.y;
    const color = this.display.playerColors[unit.ownerId] ?? "#888888";
    g.rect(x, y, box.width, box.height)
      .fill(color)
      .stroke({ width: 1, color: 0x111111 });

    drawSymbol(g, unit.typeId, x, y, box.width, box.height, color);

    const pips = experiencePips(unit.experience, x, y, box.height);
    for (const p of pips.centers) g.circle(p.x, p.y, pips.r).fill(PIP_COLOR).stroke({ width: 0.5, color: 0x111111 });

    // Supply shortage: amber (limited) or red (none) corner at the lower left.
    if (unit.supply !== "full") {
      g.poly([x, y + box.height, x, y + box.height - 5, x + 5, y + box.height]).fill(SUPPLY_COLORS[unit.supply]);
    }

    const hpRatio = unit.currentHp / getUnitType(this.rules.units, unit.typeId).maxHp;
    const barY = y + box.height + bar.gap;
    g.rect(x, barY, box.width, bar.height).fill(0x222222);
    g.rect(x, barY, box.width * hpRatio, bar.height).fill(hpColor(hpRatio));

    // Shield: holds its position; hollow while the bonus only starts next turn.
    if (unit.holding || unit.guard) {
      const [cx, top] = [x + box.width, y - 3.4];
      g.poly([cx - 3, top, cx + 3, top, cx + 3, top + 3.6, cx, top + 7, cx - 3, top + 3.6])
        .fill(unit.holding ? SHIELD_COLOR : 0x111111)
        .stroke({ width: 1, color: unit.holding ? 0x111111 : SHIELD_COLOR });
      return;
    }

    // Movement marker for the current player's units, encoded by shape (not color, which HP bars and
    // selection already use): filled dot = full MP, ring = partly used, none = no MP left.
    if (unit.ownerId === this.state.currentPlayerId && unit.movesLeft > 0) {
      const fullMoves = unit.movesLeft >= getUnitType(this.rules.units, unit.typeId).movementPoints;
      if (fullMoves) {
        g.circle(x + box.width, y, 2.6).fill(MOVES_MARKER_COLOR).stroke({ width: 0.8, color: 0x111111 });
      } else {
        g.circle(x + box.width, y, 2.6).fill(0x111111).stroke({ width: 1.4, color: MOVES_MARKER_COLOR });
      }
    }
  }

  private drawSelection(): void {
    const g = this.selectionLayer;
    g.clear();
    const focusHex = selectedHex(this.state, this.selection);
    if (focusHex) g.poly(hexCorners(hexToPixel(focusHex))).stroke({ width: 2, color: SELECTION_COLOR });

    // Every member of the selection or command group gets its own frame.
    const units = selectedUnits(this.state, this.selection);
    const city = focusHex && units.length === 0 ? cityAt(this.state, focusHex) : undefined;
    if (city && city.ownerId === this.viewerId) this.drawFields(g, city);
    const hexes = new Map(units.map((u) => [hexKey(u.hex), u.hex]));
    const ids = new Set(units.map((u) => u.id));
    for (const h of hexes.values()) {
      const center = hexToPixel(h);
      if (!focusHex || !hexEquals(h, focusHex)) {
        g.poly(hexCorners(center)).stroke({ width: 1.5, color: SELECTION_COLOR, alpha: 0.6 });
      }
      for (const box of layoutHexUnits(this.state, this.rules, h)) {
        if (!ids.has(box.id)) continue;
        const pad = 1.5;
        g.rect(center.x + box.x - pad, center.y + box.y - pad, box.width + 2 * pad, footprintHeight(box) + 2 * pad).stroke({
          width: 2,
          color: SELECTION_COLOR,
        });
      }
    }
  }

  /** The hexes a city's citizens work, one dot per point of food (yellow) and production (orange). */
  private drawFields(g: Graphics, city: City): void {
    for (const field of workedFields(this.state, this.rules, city)) {
      const center = hexToPixel(field.hex);
      g.poly(hexCorners(center, HEX_SIZE - 4)).stroke({ width: 1.5, color: 0xffffff, alpha: 0.7 });
      const dots = [...Array<number>(field.food).fill(FOOD_COLOR), ...Array<number>(field.production).fill(PRODUCTION_COLOR)];
      dots.forEach((color, i) => {
        g.circle(center.x + (i - (dots.length - 1) / 2) * 9, center.y + HEX_SIZE - 13, 4).fill(color).stroke({ width: 1, color: 0x111111 });
      });
    }
  }

  private drawMoveOverlay(): void {
    const targets = this.targetLayer;
    targets.clear();
    for (const h of this.moveOverlay.targets) {
      targets.poly(hexCorners(hexToPixel(h), HEX_SIZE - 2)).fill({ color: 0x9be7ff, alpha: 0.35 });
    }
    for (const h of this.moveOverlay.railTargets) {
      targets.poly(hexCorners(hexToPixel(h), HEX_SIZE - 2)).fill({ color: RAIL_TARGET_COLOR, alpha: 0.35 });
    }
    for (const h of this.moveOverlay.attackHexes) {
      targets
        .poly(hexCorners(hexToPixel(h), HEX_SIZE - 2))
        .fill({ color: ATTACK_COLOR, alpha: 0.25 })
        .stroke({ width: 2, color: ATTACK_COLOR });
    }

    const path = this.pathLayer;
    path.clear();
    for (const hexPath of this.moveOverlay.paths) {
      const points = hexPath.map((h) => hexToPixel(h));
      if (points.length < 2) continue;
      path.poly(points.flatMap((p) => [p.x, p.y]), false).stroke({ width: 3, color: SELECTION_COLOR, alpha: 0.9 });
      const end = points[points.length - 1]!;
      path.circle(end.x, end.y, 5).fill(SELECTION_COLOR);
    }

    const targetId = this.moveOverlay.targetUnitId;
    const target = targetId ? this.state.units[targetId] : undefined;
    const box = target && layoutHexUnits(this.state, this.rules, target.hex).find((b) => b.id === targetId);
    if (target && box) {
      const center = hexToPixel(target.hex);
      const pad = 2;
      path
        .rect(center.x + box.x - pad, center.y + box.y - pad, box.width + 2 * pad, footprintHeight(box) + 2 * pad)
        .stroke({ width: 2.5, color: ATTACK_COLOR });
    }
  }

  private drawHover(): void {
    const g = this.hoverLayer;
    g.clear();
    if (this.hovered) {
      g.poly(hexCorners(hexToPixel(this.hovered)))
        .fill({ color: 0xffffff, alpha: 0.12 })
        .stroke({ width: 3, color: 0xffffff, alpha: 0.8 });
    }
  }

  private fitToView(): void {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const tile of this.map.tiles) {
      const { x, y } = hexToPixel(tile.hex);
      minX = Math.min(minX, x - HEX_SIZE);
      minY = Math.min(minY, y - HEX_SIZE);
      maxX = Math.max(maxX, x + HEX_SIZE);
      maxY = Math.max(maxY, y + HEX_SIZE);
    }
    const { width, height } = this.app.screen;
    const whole = Math.min(width / (maxX - minX), height / (maxY - minY)) * 0.95;
    // Where the whole map would be tiny (phones), show a readable part of it instead.
    const scale = whole < READABLE_ZOOM ? START_ZOOM : Math.min(whole, MAX_ZOOM);
    this.world.scale.set(scale);
    this.world.position.set(
      (width - (maxX - minX) * scale) / 2 - minX * scale,
      (height - (maxY - minY) * scale) / 2 - minY * scale,
    );
  }

  private screenToWorld(x: number, y: number): Point {
    const scale = this.world.scale.x;
    return { x: (x - this.world.x) / scale, y: (y - this.world.y) / scale };
  }

  private attachInput(canvas: HTMLCanvasElement): void {
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const before = this.screenToWorld(e.offsetX, e.offsetY);
        const scale = clamp(this.world.scale.x * Math.exp(-e.deltaY * 0.0015), MIN_ZOOM, MAX_ZOOM);
        this.world.scale.set(scale);
        this.world.position.set(e.offsetX - before.x * scale, e.offsetY - before.y * scale);
      },
      { passive: false },
    );

    /** Fingers on the map; two of them zoom. */
    const fingers = new Map<number, Point>();
    let longPress = 0;
    const zoomAt = (x: number, y: number, factor: number) => {
      const before = this.screenToWorld(x, y);
      const scale = clamp(this.world.scale.x * factor, MIN_ZOOM, MAX_ZOOM);
      this.world.scale.set(scale);
      this.world.position.set(x - before.x * scale, y - before.y * scale);
    };
    const release = () => {
      window.clearTimeout(longPress);
      this.drag = null;
      canvas.style.cursor = "";
    };

    canvas.addEventListener("pointerdown", (e) => {
      this.drag = { lastX: e.clientX, lastY: e.clientY, distance: 0 };
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType !== "touch") return;
      fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      window.clearTimeout(longPress);
      if (fingers.size > 1) return;
      this.setHovered(this.hexAt(e.offsetX, e.offsetY), this.unitAt(e.offsetX, e.offsetY), false, { x: e.clientX, y: e.clientY });
      const click = this.clickAt(e);
      longPress = window.setTimeout(() => {
        // The finger is still down; its release must not count as a tap as well.
        this.drag = null;
        if (click.hex) this.options.onSecondaryClick?.(click);
      }, LONG_PRESS_MS);
    });

    canvas.addEventListener("pointermove", (e) => {
      const finger = fingers.get(e.pointerId);
      if (finger && fingers.size === 2) {
        const other = [...fingers.entries()].find(([id]) => id !== e.pointerId)![1];
        const before = Math.hypot(finger.x - other.x, finger.y - other.y);
        const after = Math.hypot(e.offsetX - other.x, e.offsetY - other.y);
        fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
        if (before > 0) zoomAt((e.offsetX + other.x) / 2, (e.offsetY + other.y) / 2, after / before);
        this.world.position.set(this.world.x + (e.offsetX - finger.x) / 2, this.world.y + (e.offsetY - finger.y) / 2);
        this.drag = null;
        return;
      }
      if (this.drag) {
        const dx = e.clientX - this.drag.lastX;
        const dy = e.clientY - this.drag.lastY;
        this.drag = { lastX: e.clientX, lastY: e.clientY, distance: this.drag.distance + Math.hypot(dx, dy) };
        if (this.drag.distance > (finger ? TOUCH_DRAG_THRESHOLD : DRAG_THRESHOLD)) {
          window.clearTimeout(longPress);
          this.world.position.set(this.world.x + dx, this.world.y + dy);
          canvas.style.cursor = "grabbing";
        }
      }
      if (finger) return;
      this.setHovered(this.hexAt(e.offsetX, e.offsetY), this.unitAt(e.offsetX, e.offsetY), e.shiftKey, { x: e.clientX, y: e.clientY });
    });

    canvas.addEventListener("pointerup", (e) => {
      const touch = fingers.delete(e.pointerId);
      const wasClick = this.drag !== null && this.drag.distance <= (touch ? TOUCH_DRAG_THRESHOLD : DRAG_THRESHOLD);
      release();
      if (!wasClick) return;
      const click = this.clickAt(e);
      if (e.button === 0) this.options.onClick?.(click);
      else if (e.button === 2 && click.hex) this.options.onSecondaryClick?.(click);
    });
    canvas.addEventListener("dblclick", (e) => {
      const click = this.clickAt(e);
      if (click.hex) this.options.onDoubleClick?.(click);
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointercancel", (e) => {
      fingers.delete(e.pointerId);
      release();
    });
    // A lifted finger leaves the preview of the tapped hex on the map.
    canvas.addEventListener("pointerleave", (e) => e.pointerType !== "touch" && this.setHovered(null, null, false));
  }

  private clickAt(e: MouseEvent): MapClick {
    return { hex: this.hexAt(e.offsetX, e.offsetY), unitId: this.unitAt(e.offsetX, e.offsetY), shiftKey: e.shiftKey, touch: e instanceof PointerEvent && e.pointerType === "touch", pointer: { x: e.clientX, y: e.clientY } };
  }

  private hexAt(x: number, y: number): Hex | null {
    const h = pixelToHex(this.screenToWorld(x, y));
    return getTile(this.map, h) ? h : null;
  }

  private unitAt(x: number, y: number): string | null {
    return unitAtPoint(this.state, this.rules, this.screenToWorld(x, y));
  }

  private setHovered(h: Hex | null, unitId: string | null, shiftKey: boolean, pointer?: { x: number; y: number }): void {
    const sameHex = h === null || this.hovered === null ? h === this.hovered : hexEquals(h, this.hovered);
    if (sameHex && unitId === this.hoveredUnitId) return;
    this.hovered = h;
    this.hoveredUnitId = unitId;
    if (!sameHex) this.drawHover();
    this.options.onHover?.({ hex: h, unitId, shiftKey, ...(pointer ? { pointer } : {}) });
  }
}

/** White symbol of a unit type inside the rectangle (x, y, width, height) that was filled with `background`. */
function drawSymbol(g: Graphics, typeId: string, x: number, y: number, width: number, height: number, background: string | number): void {
  for (const s of unitSymbolShapes(typeId, x, y, width, height)) {
    const color = s.cut ? background : 0xffffff;
    if (s.kind === "dot") {
      g.circle(s.cx, s.cy, s.r).fill(color);
      continue;
    }
    const points = s.points.flatMap((p) => [p.x, p.y]);
    if (s.kind === "line") g.poly(points, false).stroke({ width: s.width, color });
    else g.poly(points).fill(color);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
