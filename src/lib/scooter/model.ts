// Typed adapter for the supplied RideGuard model. Health remains in parts.ts.
import { PART_IDS, PART_BY_ID, type PartId } from "./parts";
import { scooter } from "./source/models/scooter.js";
import { allocate, build, flatten, normalize } from "./source/lib/sampling.js";
import { makeRng } from "./source/lib/rng.js";

export type Vector3Tuple = [number, number, number];
export const BODY_INDEX = 0;
export const partIndex = (id: PartId) => PART_IDS.indexOf(id) + 1;
export const SLOT_COUNT = PART_IDS.length + 1;
export const STATE_VALUE = { ok: 0, warn: 1, fault: 2 } as const;

export interface ModelGroup {
  id: PartId | null;
  label: string;
  start: number;
  count: number;
  anchor: Vector3Tuple;
  offset: Vector3Tuple;
  stage: number;
}

export interface ScooterModel {
  positions: Float32Array;
  parts: Float32Array;
  rand: Float32Array;
  count: number;
  groups: ModelGroup[];
}

/** Build the actual supplied surfaces, wheels, spokes, panels and engine pieces. */
export function buildScooter(target = 6000): ScooterModel {
  if (!Number.isInteger(target) || target < SLOT_COUNT * 60) throw new Error("Not enough particles for all scooter parts.");
  const source = scooter();
  const byLabel = new Map(PART_IDS.map((id) => [PART_BY_ID[id].name.en, id]));
  const ids = source.map((g) => g.showLabel === false ? null : byLabel.get(g.label));
  if (ids.some((id) => id === undefined) || new Set(ids.filter(Boolean)).size !== 17) {
    throw new Error("The supplied scooter must map to all 17 monitored parts.");
  }
  // Guarantee that even a tiny spark plug has visible, selectable particles.
  const minimums = ids.map((id) => id ? 60 : 0);
  const counts = allocate(source.map((g) => flatten(g.parts).reduce((n, p) => n + p.weight, 0)), target - 17 * 60)
    .map((n, i) => n + minimums[i]);
  const positions = new Float32Array(target * 3);
  const parts = new Float32Array(target);
  const rand = new Float32Array(target);
  const rng = makeRng(1);
  let start = 0;
  const groups = source.map((g, i): ModelGroup => {
    const count = counts[i];
    const id = ids[i] ?? null;
    positions.set(build(g.parts, count, rng), start * 3);
    parts.fill(id ? partIndex(id) : BODY_INDEX, start, start + count);
    const group: ModelGroup = { id, label: g.label, count, start, anchor: [0, 0, 0], offset: [...g.offset], stage: g.stage };
    start += count;
    return group;
  });
  const { scale } = normalize(positions, 1.85);
  for (const g of groups) {
    for (let i = g.start; i < g.start + g.count; i++) {
      for (const axis of [0, 1, 2] as const) g.anchor[axis] += positions[i * 3 + axis] / g.count;
    }
    g.offset = g.offset.map((v) => v * scale) as Vector3Tuple;
  }
  for (let i = 0; i < target; i++) rand[i] = rng.random();
  return { positions, parts, rand, count: target, groups };
}

/** Same staged smoothstep as the source, shared by drawing, picking and camera focus. */
export function explodeAmount(amount: number, stage: number): number {
  const t = Math.max(0, Math.min(1, (amount - stage) / Math.max(1 - stage, 0.001)));
  return t * t * (3 - 2 * t);
}

export function groupPosition(group: ModelGroup, amount: number): Vector3Tuple {
  const t = explodeAmount(amount, group.stage);
  return group.anchor.map((v, axis) => v + group.offset[axis] * t) as Vector3Tuple;
}

export function writePositions(model: ScooterModel, amount: number, out: Float32Array): void {
  for (const group of model.groups) {
    const t = explodeAmount(amount, group.stage);
    for (let i = group.start; i < group.start + group.count; i++) {
      for (const axis of [0, 1, 2] as const) out[i * 3 + axis] = model.positions[i * 3 + axis] + group.offset[axis] * t;
    }
  }
}

export function partAt(model: ScooterModel, index: number): PartId | null {
  if (!Number.isInteger(index) || index < 0 || index >= model.count) return null;
  return PART_IDS[model.parts[index] - 1] ?? null;
}