import { describe, expect, it } from "vitest";
import { formatCount, formatEuros, formatPercent } from "./format";

// French typography puts a no-break space (U+00A0) before the currency and
// percent signs, and a narrow no-break space (U+202F) between thousands.

describe("formatEuros", () => {
  it.each([
    [0, "0,00 €"],
    [1500, "15,00 €"],
    [4050, "40,50 €"],
    [123456, "1 234,56 €"],
  ])("formats %i cents as %j", (cents, expected) => {
    expect(formatEuros(cents)).toBe(expected);
  });
});

describe("formatPercent", () => {
  it.each([
    [10, "10 %"],
    [20, "20 %"],
  ])("formats %i as %j", (value, expected) => {
    expect(formatPercent(value)).toBe(expected);
  });
});

describe("formatCount", () => {
  it.each([
    [24, "24"],
    [1000, "1 000"],
  ])("formats %i as %j", (value, expected) => {
    expect(formatCount(value)).toBe(expected);
  });
});
