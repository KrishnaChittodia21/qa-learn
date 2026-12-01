// Shared 3D helpers for the foundations topics (Chai & Co): cards with text, notes pinned after the camera settles,
// show/hide filters for the scene pattern, and routes that hop between roofs and glide along floor runs.
import type { Iso, Plane, Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Color } from '../engine/types';

type XY = [number, number];

/** raise the hidden ones (or lower the shown ones) on a build timeline; filtered by alpha at build time */
export const shower = (m: Iso) => (t: gsap.core.Timeline, on: boolean, ...ps: Prism[]) =>
  on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01));

/** a card (or board / floor decal) with a paper face and a pencil edge; draw into `pl.g` in local units */
export function card(k: Kit, m: Iso, s: { x: number; y: number; z?: number; w: number; h: number; kind?: 'card' | 'board' | 'floor' | 'side'; face?: 'turn' | 'full'; centred?: boolean; spec?: string; edge?: boolean }): Plane {
  const pl = m.plane({ kind: 'card', ...s });
  if (s.edge !== false) k.mk('rect', { class: 'tpg-ink', x: 0, y: 0, width: s.w, height: s.h, rx: 8 }, pl.g);
  return pl;
}

/** text on a plane (or any group); `how` is a text-anchor or, for left-aligned text, a colour */
type Anchor = 'start' | 'middle' | 'end';
export function txt(k: Kit, g: SVGGElement, x: number, y: number, s: string, cls = 'tpg-note', how: Anchor | Color | '' = 'start', color?: Color | '') {
  const anchor = how === 'middle' || how === 'end' ? how : 'start';
  const e = k.mk('text', { class: cls, x, y, 'text-anchor': anchor }, g);
  e.textContent = s;
  const c = color ?? (how === anchor ? '' : how);
  if (c) e.style.fill = `var(--${c})`;
  return e;
}
export const paint = (e: SVGElement, color?: Color | '') => (e.style.fill = color ? `var(--${color})` : '');
/** cards scale with the camera zoom (≈ 0.8 here), so their small label classes are drawn at `px` to read ≥ 10 px on screen */
export const readable = (pl: Plane, px = 13) => pl.g.querySelectorAll<SVGTextElement>('.tpg-lbl, .tpg-lbl-s, .tpg-dim-t, .tpg-ruler-t').forEach((e) => (e.style.fontSize = `${px}px`));

/** a pencil note drafted at `when` on the build timeline, from a 3D point to a spot on the sheet: `to` is an offset
 *  from the point, or `{ x, y }` on the sheet. Positions are read then, so the camera has settled (use when ≥ 1.4 s).
 *  Pass `p` as a function (e.g. `() => m.planePt(card, x, y)`) for a point on a card, which depends on the camera */
type P3 = [number, number, number];
export function noteAt(k: Kit, m: Iso, t: gsap.core.Timeline, when: number, p: P3 | (() => P3), to: XY | { x: number; y: number }, lines: string[], color?: Color) {
  t.add(() => {
    const a = m.at(...(typeof p === 'function' ? p() : p));
    k.note(k.clock.timeline(), 0, a, Array.isArray(to) ? { x: a.x + to[0], y: a.y + to[1] } : to, lines, color);
  }, when);
}

/** fade in these planes and fade out every other visible one in `all` (filtered at build time) */
export const showCards = (m: Iso, all: Plane[]) => (t: gsap.core.Timeline, ...on: Plane[]) => {
  m.fade(t, 0, false, ...all.filter((p) => !on.includes(p) && p.alpha > 0.01));
  m.fade(t, 0.3, true, ...on.filter((p) => p.alpha < 0.99));
};

/** floor points a packet glides along */
export const along = (...ps: XY[]): Way[] => ps.map(([x, y]) => [x, y, 7, 0]);
/** a route back the way it came */
export const rev = (r: Way[]): Way[] => [...r].reverse();

/** put a card's top-left at sheet (sx, sy) as seen from `pose` (default: the camera now). Called every frame (from the
 *  scene's `tick`) it keeps the card put on the sheet while the camera moves; called once, it anchors it in the model */
export function pin(m: Iso, pl: Plane, sx: number, sy: number, pose: Pose = m.cam) {
  const z = pl.origin[2];
  const rx = (sx - m.cam.cx) / pose.zoom;
  const ry = ((sy - m.cam.cy) / pose.zoom + z * Math.cos(pose.el)) / Math.sin(pose.el);
  const ca = Math.cos(pose.az);
  const sa = Math.sin(pose.az);
  pl.origin[0] = rx * ca + ry * sa + pose.fx;
  pl.origin[1] = -rx * sa + ry * ca + pose.fy;
}
