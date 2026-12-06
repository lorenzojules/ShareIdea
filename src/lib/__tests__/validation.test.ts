import { describe, expect, it } from "vitest";
import { ideaSchema, safeNext, wordCount } from "../validation";

describe("wordCount", () => {
  it("counts words separated by any whitespace", () => {
    expect(wordCount("")).toBe(0);
    expect(wordCount("   ")).toBe(0);
    expect(wordCount("one")).toBe(1);
    expect(wordCount(" one\ttwo\nthree  ")).toBe(3);
  });
});

describe("ideaSchema", () => {
  const base = { title: "Peer tutoring", category: "education", language: "en", visibility: "public", roles: [], skills: [] };
  it("accepts exactly 100 words", () => {
    expect(ideaSchema.safeParse({ ...base, description: Array(100).fill("w").join(" ") }).success).toBe(true);
  });
  it("rejects 101 words (PRD 5.6)", () => {
    expect(ideaSchema.safeParse({ ...base, description: Array(101).fill("w").join(" ") }).success).toBe(false);
  });
});

describe("safeNext", () => {
  it("allows same-site paths only", () => {
    expect(safeNext("/ideas/1")).toBe("/ideas/1");
    expect(safeNext("https://evil.example")).toBe("/feed");
    expect(safeNext("//evil.example")).toBe("/feed");
    expect(safeNext("/\\evil.example")).toBe("/feed");
    expect(safeNext(null)).toBe("/feed");
  });
});
