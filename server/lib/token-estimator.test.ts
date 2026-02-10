import { describe, it, expect } from "vitest";
import { estimateTokens, estimateTokensTight } from "./token-estimator";

describe("estimateTokens", () => {
  it("returns 0 for empty string", () => {
    expect(estimateTokens("")).toBe(0);
  });

  it("divides by 4 and rounds up", () => {
    expect(estimateTokens("a")).toBe(1);
    expect(estimateTokens("ab")).toBe(1);
    expect(estimateTokens("abc")).toBe(1);
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("abcde")).toBe(2);
  });

  it("handles longer text correctly", () => {
    const text = "a".repeat(100);
    expect(estimateTokens(text)).toBe(25);
  });

  it("handles text that does not divide evenly", () => {
    const text = "a".repeat(101);
    expect(estimateTokens(text)).toBe(26);
  });
});

describe("estimateTokensTight", () => {
  it("returns 0 for empty string", () => {
    expect(estimateTokensTight("")).toBe(0);
  });

  it("divides by 3.5 and rounds up", () => {
    expect(estimateTokensTight("a")).toBe(1);
    expect(estimateTokensTight("abc")).toBe(1);
    expect(estimateTokensTight("abcd")).toBe(2);
    expect(estimateTokensTight("abcdefg")).toBe(2);
    expect(estimateTokensTight("abcdefgh")).toBe(3);
  });

  it("gives higher estimate than estimateTokens for same text", () => {
    const text = "a".repeat(100);
    expect(estimateTokensTight(text)).toBeGreaterThanOrEqual(estimateTokens(text));
  });

  it("handles longer text correctly", () => {
    const text = "a".repeat(70);
    expect(estimateTokensTight(text)).toBe(20);
  });
});
