// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PricingRules } from "./pricing-rules";

describe("PricingRules", () => {
  it("shows the prices and saga discounts of the catalogue", () => {
    render(<PricingRules />);

    const rules = screen.getByRole("region", { name: "Tarifs et remises" });
    expect(rules).toHaveTextContent(
      /DVD de la saga Retour vers le futur\s*15,00 €/,
    );
    expect(rules).toHaveTextContent(/Tout autre film\s*20,00 €/);
    expect(rules).toHaveTextContent(/2 volets différents\s*−10 %/);
    expect(rules).toHaveTextContent(/3 volets différents\s*−20 %/);
  });
});
