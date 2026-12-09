// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListEntry } from "./list-entry";

// The Server Action runs here as a plain function, on the real catalogue.
vi.mock("server-only", () => ({}));

// The address of the cart page, which a link may have given a request.
const address = vi.hoisted(() => ({ query: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/panier",
  useSearchParams: () => address.query,
}));

function renderEntry() {
  render(<ListEntry />);
  return userEvent.setup();
}

async function openAndType(
  user: ReturnType<typeof userEvent.setup>,
  text: string,
) {
  await user.click(
    screen.getByRole("button", { name: "Ajouter des films par texte" }),
  );
  const textbox = screen.getByRole("textbox", { name: "Votre liste de films" });
  await user.type(textbox, text);
  return textbox;
}

/** The line about a film in what the list was understood as. */
const lineOf = async (title: string | RegExp) =>
  (await screen.findByText(title, { selector: "p" })).closest("li")!;

const storedCart = () =>
  JSON.parse(localStorage.getItem("bttf-dvd-shop.cart") ?? "[]") as {
    filmId: string;
    quantity: number;
  }[];

afterEach(() => {
  localStorage.clear();
  address.query = new URLSearchParams();
  window.history.replaceState(null, "", "/");
});

describe("ListEntry", () => {
  it("opens on demand, on the text", async () => {
    const user = renderEntry();
    const toggle = screen.getByRole("button", {
      name: "Ajouter des films par texte",
    });

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    await user.click(toggle);

    expect(
      screen.getByRole("textbox", { name: "Votre liste de films" }),
    ).toHaveFocus();
  });

  it("shows what each line was understood as, with its price", async () => {
    const user = renderEntry();
    await openAndType(
      user,
      "Back to the Future 1{Enter}2 x Titanic{Enter}La chèvre",
    );

    expect(
      within(await lineOf(/^Retour vers le futur/)).getByText(
        "1985 · volet 1 · ligne 1",
      ),
    ).toBeInTheDocument();
    const titanic = await lineOf(/^Titanic/);
    expect(titanic).toHaveTextContent("× 2");
    expect(titanic).toHaveTextContent("40,00 €");
    expect(await lineOf("« La chèvre »")).toHaveTextContent(
      "Hors catalogue · ligne 3",
    );
    expect(
      screen.getByText("2 films reconnus, 1 hors catalogue"),
    ).toBeVisible();
  });

  it("gives the total price, then the saga discount it includes", async () => {
    const user = renderEntry();
    await openAndType(
      user,
      "Back to the Future 1{Enter}Back to the Future 2{Enter}Back to the Future 3{Enter}La chèvre",
    );

    const total = await screen.findByText("Prix total");
    expect(total.nextElementSibling).toHaveTextContent("56,00 €");
    const discount = screen.getByText(
      "dont réduction saga Retour vers le futur, 3 volets (−20 %)",
    );
    expect(discount.nextElementSibling).toHaveTextContent("−9,00 €");
  });

  it("offers a close title for a typo, and rewrites the line with it", async () => {
    const user = renderEntry();
    const textbox = await openAndType(user, "2 x Incepton");

    await user.click(
      await screen.findByRole("button", {
        name: "Remplacer « Incepton » par Inception (2010)",
      }),
    );

    expect(textbox).toHaveValue("2 x Inception");
    expect(await lineOf(/^Inception/)).toHaveTextContent("40,00 €");
  });

  it("offers the other films of the same title", async () => {
    const user = renderEntry();
    const textbox = await openAndType(user, "King Kong");

    await user.click(
      await screen.findByRole("button", { name: "Choisir King Kong (1933)" }),
    );

    expect(textbox).toHaveValue("King Kong (1933)");
    expect(
      await screen.findByRole("button", { name: "Choisir King Kong (2005)" }),
    ).toBeInTheDocument();
  });

  it("tells which episode would raise the saga discount, and adds it", async () => {
    const user = renderEntry();
    const textbox = await openAndType(
      user,
      "Back to the Future 1{Enter}Back to the Future 2",
    );

    expect(
      await screen.findByText(/la réduction saga passe à −20 %/),
    ).toHaveTextContent(
      "Avec Retour vers le futur 3, la réduction saga passe à −20 % : prix total 36,00 €.",
    );
    await user.click(screen.getByRole("button", { name: "Ajouter la ligne" }));

    expect(textbox).toHaveValue(
      "Back to the Future 1\nBack to the Future 2\nRetour vers le futur 3",
    );
  });

  it("adds the list to the cart, then closes", async () => {
    const user = renderEntry();
    await openAndType(user, "Back to the Future 2{Enter}2 x La chèvre");

    await user.click(
      await screen.findByRole("button", { name: "Ajouter 3 DVD au panier" }),
    );

    expect(storedCart()).toEqual([
      expect.objectContaining({ filmId: "Q109331", quantity: 1 }),
      expect.objectContaining({ filmId: "custom:la chevre", quantity: 2 }),
    ]);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("3 DVD ajoutés au panier.")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Ajouter des films par texte" }),
    ).toHaveFocus();
  });

  it("adds the list with Ctrl + Enter", async () => {
    const user = renderEntry();
    await openAndType(user, "Titanic");
    await lineOf(/^Titanic/);

    await user.keyboard("{Control>}{Enter}{/Control}");

    expect(storedCart()).toEqual([
      expect.objectContaining({ filmId: "Q44578", quantity: 1 }),
    ]);
  });

  it("closes with Escape, giving the focus back to its button", async () => {
    const user = renderEntry();
    await openAndType(user, "Titanic");

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ajouter des films par texte" }),
    ).toHaveFocus();
  });

  it("does not rewrite a line edited since it was read", async () => {
    const user = renderEntry();
    const textbox = await openAndType(user, "Incepton");
    const suggestion = await screen.findByRole("button", {
      name: "Remplacer « Incepton » par Inception (2010)",
    });

    await user.clear(textbox);
    await user.type(textbox, "Titanic");
    await user.click(suggestion);

    expect(textbox).toHaveValue("Titanic");
  });

  it("opens when a link asks for it, then takes the request off the address", async () => {
    window.history.replaceState(null, "", "/panier?ajout=texte");
    address.query = new URLSearchParams("ajout=texte");
    renderEntry();

    expect(
      await screen.findByRole("textbox", { name: "Votre liste de films" }),
    ).toHaveFocus();
    expect(window.location.pathname + window.location.search).toBe("/panier");
  });

  it("keeps the text when closed and opened again", async () => {
    const user = renderEntry();
    await openAndType(user, "Titanic");

    await user.click(screen.getByRole("button", { name: "Fermer" }));
    await user.click(
      screen.getByRole("button", { name: "Ajouter des films par texte" }),
    );

    expect(
      screen.getByRole("textbox", { name: "Votre liste de films" }),
    ).toHaveValue("Titanic");
    expect(storedCart()).toEqual([]);
  });
});
