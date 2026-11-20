import { describe, expect, it } from "vitest";
import { buildScooter, explodeAmount, groupPosition, partAt, partIndex, STATE_VALUE, writePositions } from "@/lib/scooter/model";
import { PART_IDS, demoCondition, okCondition } from "@/lib/scooter/parts";

const model = buildScooter();

describe("Supplied scooter integration", () => {
  it("builds 6000 finite points from all 17 actual part groups", () => {
    expect(model.count).toBe(6000);
    expect(Array.from(model.positions).every(Number.isFinite)).toBe(true);
    expect(model.groups.filter((g) => g.id).map((g) => g.id).sort()).toEqual([...PART_IDS].sort());
    expect(model.groups.filter((g) => g.id)).toHaveLength(17);
  });

  for (const id of PART_IDS) {
    it(`maps every ${id} point to its existing inspection ID`, () => {
      const group = model.groups.find((g) => g.id === id);
      if (!group) throw new Error(`Missing ${id}`);
      expect(group.count).toBeGreaterThanOrEqual(60);
      for (let i = group.start; i < group.start + group.count; i++) {
        expect(partAt(model, i)).toBe(id);
        expect(model.parts[i]).toBe(partIndex(id));
      }
    });
  }

  it("does not select the neutral seat and body", () => {
    const group = model.groups.find((g) => g.id === null);
    if (!group) throw new Error("Missing body");
    expect(partAt(model, group.start)).toBeNull();
    expect(partAt(model, -1)).toBeNull();
    expect(partAt(model, model.count)).toBeNull();
  });

  it("uses existing demo statuses for the three health shader states", () => {
    const condition = demoCondition();
    expect(STATE_VALUE[condition.taillight]).toBe(2);
    expect(STATE_VALUE[condition.tyreRear]).toBe(1);
    expect(STATE_VALUE[condition.sparkPlug]).toBe(1);
    expect(STATE_VALUE[condition.airFilter]).toBe(1);
    expect(STATE_VALUE[condition.headlight]).toBe(0);
    expect(PART_IDS.map((id) => STATE_VALUE[okCondition()[id]])).toEqual(new Array(17).fill(0));
  });

  it("uses source staged offsets for both drawn points and camera focus", () => {
    const group = model.groups.find((g) => g.id === "sparkPlug");
    if (!group) throw new Error("Missing spark plug");
    expect(group.stage).toBe(0.55);
    expect(explodeAmount(0.55, group.stage)).toBe(0);
    expect(explodeAmount(1, group.stage)).toBe(1);
    const out = new Float32Array(model.positions.length);
    writePositions(model, 1, out);
    for (const axis of [0, 1, 2] as const) {
      expect(out[group.start * 3 + axis]).toBeCloseTo(model.positions[group.start * 3 + axis] + group.offset[axis], 5);
      expect(groupPosition(group, 1)[axis]).toBeCloseTo(group.anchor[axis] + group.offset[axis], 5);
    }
    writePositions(model, 0, out);
    expect(out).toEqual(model.positions);
  });
});