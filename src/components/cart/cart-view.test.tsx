// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { CartFilm } from "@/cart/cart";
import { AddToCartButton } from "../add-to-cart-button";
import { CartView } from "./cart-view";

const trilogy: CartFilm[] = [
  { filmId: "Q91540", title: "Retour vers le futur", year: 1985, poster: null },
  {
    filmId: "Q109331",
    title: "Retour vers le futur 2",
    year: 1989,
    poster: null,
  },
  {
    filmId: "Q230552",
    title: "Retour vers le futur 3",
    year: 1990,
    poster: null,
  },
];

const inception: CartFilm = {
  filmId: "Q25188",
  title: "Inception",
  year: 2010,
  poster: null,
};

function renderShop() {
  render(
    <>
      <AddToCartButton films={trilogy} label="Ajouter la trilogie" />
      <AddToCartButton films={inception} />
      <CartView />
    </>,
  );
  return userEvent.setup();
}

const total = () => screen.getByText("Total").parentElement!;

afterEach(() => {
  localStorage.clear();
});

describe("CartView", () => {
  it("says the cart is empty", () => {
    renderShop();

    expect(screen.getByText("Votre panier est vide.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Parcourir le catalogue" }),
    ).toHaveAttribute("href", "/films");
  });

  it("prices what is added, saga discount included", async () => {
    const user = renderShop();

    await user.click(
      screen.getByRole("button", { name: "Ajouter la trilogie" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Ajouter au panier : Inception" }),
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(total()).toHaveTextContent("Total 56,00 €");
    // The discount comes under the total, which it is already taken from.
    expect(screen.getByText(/réduction saga/)).toHaveTextContent(
      "dont réduction saga Retour vers le futur, 3 volets (−20 %) −9,00 €",
    );
    expect(screen.queryByText("Sous-total")).not.toBeInTheDocument();
  });

  it("changes quantities and removes lines", async () => {
    const user = renderShop();
    await user.click(
      screen.getByRole("button", { name: "Ajouter au panier : Inception" }),
    );

    await user.click(
      screen.getByRole("button", { name: "Un exemplaire de plus : Inception" }),
    );
    expect(total()).toHaveTextContent("Total 40,00 €");

    await user.click(
      screen.getByRole("button", {
        name: "Un exemplaire de moins : Inception",
      }),
    );
    expect(total()).toHaveTextContent("Total 20,00 €");

    await user.click(screen.getByRole("button", { name: "Retirer Inception" }));
    expect(screen.getByText("Votre panier est vide.")).toBeInTheDocument();
  });

  it("suggests the next saga discount", async () => {
    const user = renderShop();
    await user.click(
      screen.getByRole("button", { name: "Ajouter la trilogie" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Retirer Retour vers le futur 3" }),
    );

    const line = screen.getByText(/Ajoutez un volet de la saga/);
    expect(line).toHaveTextContent(/pour obtenir −20 %/);
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem"),
    ).toHaveLength(2);
  });
});
