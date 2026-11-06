import { describe, expect, it } from "vitest";

import { matchQuestion } from "@/lib/scooter/intent";
import { PART_IDS, demoCondition, okCondition, problems } from "@/lib/scooter/parts";

describe("Kavi question matching", () => {
  const c = demoCondition();

  it("sends a plain tyre question to the tyre that needs attention", () => {
    expect(matchQuestion("is the tyre OK?", c)).toEqual({ kind: "part", part: "tyreRear" });
  });

  it("keeps front and rear apart", () => {
    expect(matchQuestion("front tyre pressure?", c)).toEqual({ kind: "part", part: "tyreFront" });
    expect(matchQuestion("rear brake?", c)).toEqual({ kind: "part", part: "brakeRear" });
  });

  it("matches spoken Tamil spellings", () => {
    expect(matchQuestion("டயர் சரிதா?", c)).toEqual({ kind: "part", part: "tyreRear" });
    expect(matchQuestion("இன்ஜின் எப்படி?", c)).toEqual({ kind: "engine" });
  });

  it("picks a small engine part over the engine itself", () => {
    expect(matchQuestion("spark plug ok?", c)).toEqual({ kind: "part", part: "sparkPlug" });
  });

  it("treats 'check everything' as a full scan and nonsense as unknown", () => {
    expect(matchQuestion("check everything", c)).toEqual({ kind: "scan" });
    expect(matchQuestion("qwertyuiop", c)).toEqual({ kind: "unknown" });
  });
});

describe("RideGuard demo starting state", () => {
  it("starts with exactly the four sample problems", () => {
    const c = demoCondition();
    expect(c.tyreRear).toBe("warn");
    expect(c.taillight).toBe("fault");
    expect(c.sparkPlug).toBe("warn");
    expect(c.airFilter).toBe("warn");
    expect(PART_IDS.filter((id) => c[id] !== "ok")).toHaveLength(4);
  });

  it("reports the worst problem first", () => {
    const list = problems(demoCondition(), "en");
    expect(list[0].id).toBe("taillight");
    expect(list.map((p) => p.status)).toEqual(["fault", "warn", "warn", "warn"]);
  });

  it("has nothing to report when demo problems are switched off", () => {
    expect(problems(okCondition(), "en")).toHaveLength(0);
  });
});
