// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Suggestion } from "@/catalog/catalog";
import { SearchBox } from "./search-box";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const SUGGESTIONS: Suggestion[] = [
  {
    id: "Q91540",
    title: "Retour vers le futur",
    year: 1985,
    poster: null,
    hint: null,
  },
  {
    id: "Q109331",
    title: "Retour vers le futur 2",
    year: 1989,
    poster: null,
    hint: "Back to the Future Part II",
  },
];

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(SUGGESTIONS)),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockReset();
});

function renderSearchBox() {
  render(
    <form aria-label="Recherche">
      <label htmlFor="query">Titre</label>
      <SearchBox id="query" />
    </form>,
  );
  return {
    user: userEvent.setup(),
    field: screen.getByRole("combobox", { name: "Titre" }),
  };
}

describe("SearchBox", () => {
  it("suggests films as the customer types", async () => {
    const { user, field } = renderSearchBox();

    await user.type(field, "retour");

    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Retour vers le futur 1985",
      "Retour vers le futur 2 1989 · Back to the Future Part II",
    ]);
    expect(field).toHaveAttribute("aria-expanded", "true");
    expect(fetch).toHaveBeenLastCalledWith(
      "/api/suggestions?q=retour",
      expect.anything(),
    );
  });

  it("waits for a second character", async () => {
    const { user, field } = renderSearchBox();

    await user.type(field, "r");
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(fetch).not.toHaveBeenCalled();
    expect(field).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the film chosen with the arrow keys", async () => {
    const { user, field } = renderSearchBox();
    await user.type(field, "retour");
    await screen.findAllByRole("option");

    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(field).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: /futur 2/ }).id,
    );
    await user.keyboard("{Enter}");

    expect(push).toHaveBeenCalledWith("/films/Q109331");
  });

  it("opens a film clicked in the list", async () => {
    const { user, field } = renderSearchBox();
    await user.type(field, "retour");

    await user.click(
      await screen.findByRole("option", { name: /^Retour vers le futur 1985/ }),
    );

    expect(push).toHaveBeenCalledWith("/films/Q91540");
  });

  it("closes the list on Escape, and lets Enter search", async () => {
    const { user, field } = renderSearchBox();
    const submit = vi.fn((event: SubmitEvent) => event.preventDefault());
    screen.getByRole("form").addEventListener("submit", submit);
    await user.type(field, "retour");
    await screen.findAllByRole("option");

    await user.keyboard("{Escape}");
    expect(field).toHaveAttribute("aria-expanded", "false");
    await user.keyboard("{Enter}");

    expect(push).not.toHaveBeenCalled();
    expect(submit).toHaveBeenCalled();
  });
});
