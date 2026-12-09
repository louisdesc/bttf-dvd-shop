import { describe, expect, it } from "vitest";
import { SAGA_DISCOUNT_TIERS } from "./catalog";

describe("SAGA_DISCOUNT_TIERS", () => {
  // Pricing applies the last tier reached, which must be the highest one.
  it("is sorted by threshold", () => {
    const thresholds = SAGA_DISCOUNT_TIERS.map((tier) => tier.distinctEpisodes);
    expect(thresholds).toEqual(thresholds.toSorted((a, b) => a - b));
  });
});
