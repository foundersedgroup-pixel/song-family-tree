import { describe, expect, it } from "vitest";
import { isHookElement, rateSong } from "./rating";
import { ORIGINALITY_CONFIG } from "./config/originality";

describe("rateSong", () => {
  it("rates a song with no upstream relations as Original with 100", () => {
    const r = rateSong([]);
    expect(r.rating).toBe("Original");
    expect(r.score).toBe(100);
    expect(r.deductions).toEqual([]);
  });

  it("rates samples, interpolations and replays as Partial", () => {
    expect(rateSong([{ type: "sample", element: "drum break" }])).toMatchObject({ rating: "Partial", score: 85 });
    expect(rateSong([{ type: "interpolation", element: "melody" }])).toMatchObject({ rating: "Partial", score: 80 });
    expect(rateSong([{ type: "replay", element: "bassline" }])).toMatchObject({ rating: "Partial", score: 85 });
  });

  it("rates covers and remixes as Copy", () => {
    expect(rateSong([{ type: "cover" }])).toMatchObject({ rating: "Copy", score: 40 });
    expect(rateSong([{ type: "remix" }])).toMatchObject({ rating: "Copy", score: 40 });
  });

  it("Copy wins over Partial when both are present", () => {
    const r = rateSong([{ type: "sample" }, { type: "cover" }]);
    expect(r.rating).toBe("Copy");
    expect(r.score).toBe(100 - 15 - 60);
  });

  it("doubles the deduction when the borrowed element is a hook or chorus", () => {
    const r = rateSong([{ type: "interpolation", element: "chorus melody" }]);
    expect(r.score).toBe(60);
    expect(r.deductions[0]).toMatchObject({ points: 40, doubled: true });

    const hook = rateSong([{ type: "sample", element: "horn hook" }]);
    expect(hook.score).toBe(70);
    expect(hook.deductions[0].doubled).toBe(true);
  });

  it("only doubles the relations whose element is a hook", () => {
    const r = rateSong([
      { type: "sample", element: "guitar riff" },
      { type: "interpolation", element: "chorus melody" },
    ]);
    expect(r.score).toBe(100 - 15 - 40);
    expect(r.deductions.map((d) => d.doubled)).toEqual([false, true]);
  });

  it("floors the score at 0", () => {
    const r = rateSong([{ type: "cover", element: "chorus" }, { type: "remix" }]);
    expect(r.score).toBe(0);
  });

  it("uses the weights from the config", () => {
    const custom = { ...ORIGINALITY_CONFIG, weights: { ...ORIGINALITY_CONFIG.weights, sample: 5 } };
    expect(rateSong([{ type: "sample" }], custom).score).toBe(95);
  });
});

describe("isHookElement", () => {
  it("matches hook, chorus and refrain, case-insensitively", () => {
    expect(isHookElement("Chorus melody")).toBe(true);
    expect(isHookElement("vocal hook")).toBe(true);
    expect(isHookElement("refrain")).toBe(true);
    expect(isHookElement("drum break")).toBe(false);
    expect(isHookElement(undefined)).toBe(false);
  });
});
