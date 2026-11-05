// Builds the scooter point cloud. Pure TypeScript with a seeded random so every load looks the same.
import { PART_IDS, type PartId } from "./parts";

/** Index 0 is the frame/body (no status); parts follow in PART_IDS order. */
export const BODY_INDEX = 0;
export const partIndex = (id: PartId) => PART_IDS.indexOf(id) + 1;
export const SLOT_COUNT = PART_IDS.length + 1;

/** How far each engine piece moves out in the engine close-up. */
export const EXPLODE: Partial<Record<PartId, [number, number, number]>> = {
  engine: [0, 0, 0],
  sparkPlug: [0.25, 0.55, 0.35],
  airFilter: [-0.45, 0.5, -0.35],
  carburettor: [-0.05, 0.6, 0.05],
  oil: [0.05, -0.35, 0.35],
  belt: [0, -0.1, -0.55],
};

type V3 = [number, number, number];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Cloud {
  positions: Float32Array;
  parts: Float32Array;
  rand: Float32Array;
  count: number;
}

export function buildScooter(target = 6000): Cloud {
  const r = rng(7);
  const pos: number[] = [];
  const part: number[] = [];
  const add = (slot: number, p: V3) => {
    pos.push(p[0], p[1], p[2]);
    part.push(slot);
  };
  const S = (id: PartId) => partIndex(id);

  const torus = (slot: number, n: number, c: V3, R: number, tube: number, width: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const b = r() * Math.PI * 2;
      const rr = R + tube * Math.cos(b);
      add(slot, [c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a), c[2] + width * Math.sin(b)]);
    }
  };
  const disc = (slot: number, n: number, c: V3, R: number, axis: "x" | "z", inner = 0) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = inner + (R - inner) * Math.sqrt(r());
      const u = d * Math.cos(a);
      const v = d * Math.sin(a);
      add(slot, axis === "z" ? [c[0] + u, c[1] + v, c[2]] : [c[0], c[1] + v, c[2] + u]);
    }
  };
  const box = (slot: number, n: number, c: V3, s: V3, shell = true) => {
    for (let i = 0; i < n; i++) {
      const p: V3 = [(r() - 0.5) * s[0], (r() - 0.5) * s[1], (r() - 0.5) * s[2]];
      if (shell) {
        const k = Math.floor(r() * 3);
        p[k] = (r() < 0.5 ? -0.5 : 0.5) * s[k];
      }
      add(slot, [c[0] + p[0], c[1] + p[1], c[2] + p[2]]);
    }
  };
  const cylinder = (slot: number, n: number, a: V3, b: V3, rad: number) => {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(d[0], d[1], d[2]) || 1;
    const u: V3 = [d[0] / len, d[1] / len, d[2] / len];
    const ref: V3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const p1: V3 = [u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]];
    const l1 = Math.hypot(...p1);
    p1[0] /= l1; p1[1] /= l1; p1[2] /= l1;
    const p2: V3 = [u[1] * p1[2] - u[2] * p1[1], u[2] * p1[0] - u[0] * p1[2], u[0] * p1[1] - u[1] * p1[0]];
    for (let i = 0; i < n; i++) {
      const t = r();
      const a2 = r() * Math.PI * 2;
      const c = Math.cos(a2) * rad;
      const s = Math.sin(a2) * rad;
      add(slot, [a[0] + d[0] * t + p1[0] * c + p2[0] * s, a[1] + d[1] * t + p1[1] * c + p2[1] * s, a[2] + d[2] * t + p1[2] * c + p2[2] * s]);
    }
  };
  // Curved body panel: a profile line in x/y swept across z.
  const panel = (slot: number, n: number, pts: [number, number][], halfWidth: number[]) => {
    const segs = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const sIdx = Math.floor(r() * segs);
      const t = r();
      const [x0, y0] = pts[sIdx];
      const [x1, y1] = pts[sIdx + 1];
      const w = halfWidth[sIdx] + (halfWidth[sIdx + 1] - halfWidth[sIdx]) * t;
      const edge = r() < 0.35;
      const z = edge ? (r() < 0.5 ? -w : w) : (r() * 2 - 1) * w;
      add(slot, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z]);
    }
  };

  // --- Parts with status ---
  torus(S("tyreFront"), 650, [1.35, 0.55, 0], 0.42, 0.13, 0.12);
  torus(S("tyreRear"), 650, [-1.25, 0.55, 0], 0.42, 0.13, 0.12);
  disc(S("brakeFront"), 180, [1.35, 0.55, 0.16], 0.24, "z", 0.08);
  disc(S("brakeRear"), 180, [-1.25, 0.55, 0.16], 0.22, "z", 0.05);
  disc(S("headlight"), 160, [1.23, 1.55, 0], 0.13, "x");
  box(S("taillight"), 140, [-1.68, 1.22, 0], [0.06, 0.08, 0.32], false);
  box(S("indicatorL"), 70, [1.12, 1.42, -0.34], [0.08, 0.05, 0.08], false);
  box(S("indicatorR"), 70, [1.12, 1.42, 0.34], [0.08, 0.05, 0.08], false);
  for (const z of [-0.42, 0.42]) {
    cylinder(S("mirrors"), 40, [0.95, 1.86, z * 0.75], [0.88, 2.08, z], 0.012);
    disc(S("mirrors"), 60, [0.88, 2.12, z], 0.08, "x");
  }
  cylinder(S("horn"), 90, [1.18, 1.02, 0], [1.3, 1.02, 0], 0.06);
  box(S("battery"), 260, [0.25, 0.62, 0], [0.38, 0.2, 0.28]);
  box(S("engine"), 520, [-0.75, 0.75, 0.05], [0.55, 0.38, 0.32]);
  for (let i = 0; i < 240; i++) {
    // Belt loop on the left side
    const a = r() * Math.PI * 2;
    const x = -0.75 + Math.cos(a) * 0.52;
    const y = 0.58 + Math.sin(a) * 0.12;
    add(S("belt"), [x, y, -0.27 + (r() - 0.5) * 0.04]);
  }
  cylinder(S("sparkPlug"), 90, [-0.6, 0.94, 0.14], [-0.55, 1.18, 0.14], 0.035);
  box(S("airFilter"), 170, [-1.0, 1.02, -0.18], [0.3, 0.16, 0.16]);
  cylinder(S("carburettor"), 110, [-0.94, 0.96, 0.02], [-0.7, 0.96, 0.02], 0.055);
  box(S("oil"), 130, [-0.72, 0.42, 0.08], [0.32, 0.08, 0.2]);

  // --- Frame / body (neutral colour) ---
  const body = BODY_INDEX;
  const remaining = Math.max(0, target - part.length);
  // Front apron + leg shield
  panel(body, Math.round(remaining * 0.18), [[0.55, 0.62], [0.85, 1.0], [1.05, 1.45], [1.15, 1.75]], [0.22, 0.28, 0.3, 0.2]);
  // Floorboard
  box(body, Math.round(remaining * 0.1), [0.15, 0.5, 0], [0.9, 0.04, 0.42], false);
  // Rear body cowl
  panel(body, Math.round(remaining * 0.26), [[-0.35, 0.55], [-0.45, 1.05], [-0.9, 1.22], [-1.45, 1.25], [-1.7, 1.12], [-1.6, 0.9]], [0.22, 0.3, 0.32, 0.3, 0.2, 0.15]);
  // Seat
  panel(body, Math.round(remaining * 0.14), [[-0.35, 1.3], [-0.8, 1.38], [-1.3, 1.36], [-1.55, 1.3]], [0.2, 0.22, 0.22, 0.18]);
  // Front fork + steering column + handlebar
  cylinder(body, Math.round(remaining * 0.06), [1.35, 0.55, 0.1], [1.12, 1.6, 0.1], 0.025);
  cylinder(body, Math.round(remaining * 0.04), [1.35, 0.55, -0.1], [1.12, 1.6, -0.1], 0.025);
  cylinder(body, Math.round(remaining * 0.08), [1.0, 1.82, -0.42], [1.0, 1.82, 0.42], 0.03);
  box(body, Math.round(remaining * 0.06), [1.07, 1.75, 0], [0.25, 0.14, 0.26]);
  // Front mudguard
  for (let i = 0, n = Math.round(remaining * 0.05); i < n; i++) {
    const a = 0.35 + r() * 2.2;
    add(body, [1.35 + Math.cos(a) * 0.62, 0.55 + Math.sin(a) * 0.62, (r() - 0.5) * 0.24]);
  }
  // Top up to the exact target with dust around the frame
  while (part.length < target) add(body, [(r() - 0.5) * 3.2, 0.45 + r() * 0.1, (r() - 0.5) * 0.4]);

  const count = part.length;
  const rand = new Float32Array(count);
  for (let i = 0; i < count; i++) rand[i] = r();
  // Centre the scooter on the origin
  const positions = new Float32Array(pos);
  for (let i = 0; i < count; i++) positions[i * 3 + 1] -= 1.1;
  return { positions, parts: new Float32Array(part), rand, count };
}

/** Scene-space anchor (after centring). */
export const Y_OFFSET = -1.1;
