// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CartFilm } from "@/cart/cart";
import { AddToCartButton } from "../add-to-cart-button";
import { onAdded } from "./added-to-cart";
import { MiniCart } from "./mini-cart";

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

function renderShop(added: readonly string[] = []) {
  render(
    <>
      <AddToCartButton films={trilogy} label="Ajouter la trilogie" />
      <AddToCartButton films={inception} />
      <section aria-label="Mini panier">
        <MiniCart
          popoverId="mini-cart"
          titleId="mini-cart-title"
          added={added}
        />
      </section>
    </>,
  );
  return userEvent.setup();
}

const miniCart = () =>
  within(screen.getByRole("region", { name: "Mini panier" }));

afterEach(() => {
  localStorage.clear();
});

describe("MiniCart", () => {
  it("says the cart is empty", () => {
    renderShop();

    expect(miniCart().getByText("Votre panier est vide.")).toBeInTheDocument();
    expect(
      miniCart().getByRole("link", { name: "Parcourir le catalogue" }),
    ).toHaveAttribute("href", "/films");
    expect(
      miniCart().getByRole("link", { name: "Ajouter par texte" }),
    ).toHaveAttribute("href", "/panier?ajout=texte");
  });

  it("lists the cart and its total, and leads to the cart page", async () => {
    const user = renderShop();
    await user.click(
      screen.getByRole("button", { name: "Ajouter la trilogie" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Ajouter au panier : Inception" }),
    );
    await user.click(
      // Says "Ajouté" for a moment after a click.
      screen.getByRole("button", { name: "Ajouté : Inception" }),
    );

    expect(miniCart().getByText("5 DVD")).toBeInTheDocument();
    const lines = miniCart().getAllByRole("listitem");
    expect(lines).toHaveLength(4);
    // A line shows how many copies only when there are several.
    expect(lines[0]).toHaveTextContent(/^Retour vers le futur\s*15,00 €/);
    expect(lines[3]).toHaveTextContent(/^Inception\s*×\s*quantité 2\s*40,00 €/);
    expect(miniCart().getByRole("status")).toHaveTextContent("Total 76,00 €");
    expect(miniCart().getByText(/réduction saga/)).toHaveTextContent(
      "dont réduction saga Retour vers le futur, 3 volets (−20 %) −9,00 €",
    );
    expect(
      miniCart().getByRole("link", { name: "Voir le panier" }),
    ).toHaveAttribute("href", "/panier");
    expect(
      miniCart().getByRole("link", { name: "Ajouter par texte" }),
    ).toHaveAttribute("href", "/panier?ajout=texte");
  });

  it("closes its popover with its close button", () => {
    renderShop();

    const close = miniCart().getByRole("button", { name: "Fermer le panier" });
    expect(close).toHaveAttribute("popovertarget", "mini-cart");
    expect(close).toHaveAttribute("popovertargetaction", "hide");
  });

  it("points out the films just added", () => {
    localStorage.setItem(
      "bttf-dvd-shop.cart",
      JSON.stringify(
        [...trilogy, inception].map((film) => ({ ...film, quantity: 1 })),
      ),
    );
    renderShop(trilogy.map((film) => film.filmId));

    expect(miniCart().getByText("3 films ajoutés au panier")).toBeVisible();
    const lines = miniCart().getAllByRole("listitem");
    expect(lines.map((line) => line.dataset.added)).toEqual([
      "true",
      "true",
      "true",
      "false",
    ]);
  });

  it("names a single film just added", async () => {
    const user = renderShop(["Q25188"]);
    await user.click(
      screen.getByRole("button", { name: "Ajouter au panier : Inception" }),
    );

    expect(miniCart().getByText("Inception ajouté au panier")).toBeVisible();
  });

  it("removes a line, and keeps the focus in the mini cart", async () => {
    const user = renderShop();
    await user.click(
      screen.getByRole("button", { name: "Ajouter la trilogie" }),
    );

    await user.click(
      miniCart().getByRole("button", {
        name: "Retirer Retour vers le futur 3",
      }),
    );

    expect(miniCart().getAllByRole("listitem")).toHaveLength(2);
    expect(miniCart().getByRole("status")).toHaveTextContent("Total 27,00 €");
    expect(
      miniCart().getByRole("button", { name: "Fermer le panier" }),
    ).toHaveFocus();
  });
});

describe("AddToCartButton", () => {
  it("announces what it added, and from where", async () => {
    const listener = vi.fn();
    const stop = onAdded(listener);
    const user = renderShop();

    const button = screen.getByRole("button", { name: "Ajouter la trilogie" });
    await user.click(button);
    stop();

    expect(listener).toHaveBeenCalledExactlyOnceWith({
      films: trilogy,
      from: button,
    });
  });
});
