import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const cartButton = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: /Panier/ });

const miniCart = (page: Page) =>
  page.getByRole("dialog", { name: "Votre panier" });

/** Waits for what moves on screen to stop, the mini cart's colors included. */
const animationsDone = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document.getAnimations().map((animation) => animation.finished),
    ),
  );

/** Fills the cart before each page loads, as a returning customer's. */
const seedCart = (
  page: Page,
  films: [filmId: string, title: string, quantity?: number][],
) =>
  page.addInitScript(
    (items) => {
      localStorage.setItem("bttf-dvd-shop.cart", JSON.stringify(items));
    },
    films.map(([filmId, title, quantity = 1]) => ({
      filmId,
      title,
      year: null,
      poster: null,
      quantity,
    })),
  );

const accessibilityViolations = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
  ).violations;

test("features the trilogy and sells it with 20 % off", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Retour vers le futur/ }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Ajouter la trilogie au panier" })
    .click();
  await expect(cartButton(page)).toContainText("3");

  // Once the posters have flown to the cart, the mini cart shows them.
  await expect(
    miniCart(page).getByText("3 films ajoutés au panier"),
  ).toBeVisible();
  await expect(miniCart(page).getByRole("status")).toHaveText("Total 36,00 €");
  await page.keyboard.press("Escape");
  await expect(miniCart(page)).toBeHidden();

  // The cart button opens it too, without pointing anything out.
  await cartButton(page).click();
  await expect(miniCart(page)).toBeVisible();
  await expect(miniCart(page).getByText(/ajoutés? au panier/)).toHaveCount(0);
  await page.mouse.click(5, 400);
  await expect(miniCart(page)).toBeHidden();
});

test("suggests films while typing, and adds one from its page", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/films");
  const search = page.getByRole("combobox", {
    name: "Titre, réalisateur ou acteur",
  });
  await search.fill("incep");
  await expect(page.getByRole("option", { name: /^Inception/ })).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");

  await expect(
    page.getByRole("heading", { level: 1, name: "Inception" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Ajouter au panier : Inception" })
    .click();

  await expect(
    miniCart(page).getByText("Inception ajouté au panier"),
  ).toBeVisible();
  await expect(miniCart(page).getByRole("status")).toHaveText("Total 20,00 €");

  // Unless the pointer rests on it, it closes by itself.
  await page.mouse.move(5, 400);
  await page.clock.fastForward(6000);
  await expect(miniCart(page)).toBeHidden();
});

test("searches the catalogue, and corrects a typo", async ({ page }) => {
  await page.goto("/films");
  const search = page.getByRole("combobox", {
    name: "Titre, réalisateur ou acteur",
  });
  await search.fill("Inceptoin");
  await search.press("Enter");

  await expect(page).toHaveURL(/q=Inceptoin/);
  await expect(page.getByText("Aucun film ne correspond")).toBeVisible();
  await page.getByRole("link", { name: "Inception" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Inception" }),
  ).toBeVisible();
});

test("prices a basket typed as text, and keeps it", async ({ page }) => {
  await page.goto("/panier");
  await page
    .getByRole("button", { name: "Ajouter des films par texte" })
    .click();
  await page
    .getByRole("textbox", { name: "Votre liste de films" })
    .fill(
      [
        "Back to the Future 1",
        "Back to the Future 2",
        "Back to the Future 3",
        "La chèvre",
      ].join("\n"),
    );

  // The price shows before anything is added.
  const entry = page.getByRole("region", {
    name: "Ajouter des films par texte",
  });
  await expect(entry.getByText("« La chèvre »")).toBeVisible();
  await expect(entry.getByText("Prix total")).toBeVisible();
  await expect(
    entry.getByText("dont réduction saga Retour vers le futur, 3 volets"),
  ).toBeVisible();
  await entry.getByRole("button", { name: "Ajouter 4 DVD au panier" }).click();

  const cart = page.getByRole("region", { name: "Contenu et prix" });
  await expect(cart.getByText("Hors catalogue")).toBeVisible();
  await expect(cart.getByRole("status")).toHaveText("Total 56,00 €");

  await page.reload();
  await expect(cart.getByRole("status")).toHaveText("Total 56,00 €");
});

test("opens the list from the mini cart, on any page", async ({ page }) => {
  const textbox = page.getByRole("textbox", { name: "Votre liste de films" });
  const openFromMiniCart = async () => {
    await cartButton(page).click();
    await miniCart(page)
      .getByRole("link", { name: "Ajouter par texte" })
      .click();
  };

  await page.goto("/films");
  await openFromMiniCart();
  await expect(textbox).toBeFocused();
  await expect(page).toHaveURL(/\/panier$/);

  // Closed on the cart page, it opens again from there.
  await page.keyboard.press("Escape");
  await expect(textbox).toBeHidden();
  await openFromMiniCart();
  await expect(textbox).toBeFocused();
});

test("renders every page without any console error", async ({ page }) => {
  // Catches hydration mismatches, which React reports in the console.
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => errors.push(error.message));

  for (const path of ["/", "/films", "/films/Q91540", "/panier"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  expect(errors).toEqual([]);
});

test("meets WCAG 2.1 AA on every page, cart open or filled", async ({
  page,
}) => {
  for (const path of ["/", "/films", "/films/Q91540"]) {
    await page.goto(path);
    expect(await accessibilityViolations(page), path).toEqual([]);
  }

  await page
    .getByRole("button", { name: "Ajouter au panier : Retour vers le futur" })
    .click();
  // The pointer keeps it open; measured while it fades in or flashes, its
  // colors would be wrong.
  await miniCart(page).getByText("ajouté au panier").hover();
  await animationsDone(page);
  expect(await accessibilityViolations(page), "mini cart").toEqual([]);

  await page.goto("/panier");
  await expect(
    page.getByRole("region", { name: "Contenu et prix" }).getByRole("status"),
  ).toHaveText("Total 15,00 €");
  expect(await accessibilityViolations(page), "/panier").toEqual([]);

  await page
    .getByRole("button", { name: "Ajouter des films par texte" })
    .click();
  await page
    .getByRole("textbox", { name: "Votre liste de films" })
    .fill(["Back to the Future 2", "Incepton", "King Kong"].join("\n"));
  await expect(page.getByText("Autre film du même titre")).toBeVisible();
  expect(
    await accessibilityViolations(page),
    "/panier, adding films by text",
  ).toEqual([]);
});

test("keeps the mini cart short, and scrolls to the film just added", async ({
  page,
}) => {
  await seedCart(page, [
    ["Q44578", "Titanic"],
    ["Q134773", "Forrest Gump"],
    ["Q47703", "Le Parrain"],
    ["Q24871", "Avatar"],
    ["Q25188", "Inception"],
    ["Q27044293", "Le Roi lion"],
  ]);
  await page.goto("/");

  await page.getByRole("button", { name: "Ajouter : Matrix" }).click();

  // Its list shows about three films and a half, then scrolls: here, to the
  // last one, just added.
  const lines = miniCart(page).getByRole("listitem");
  await expect(lines).toHaveCount(7);
  await expect(lines.filter({ hasText: "Matrix" })).toBeInViewport();
  await expect(lines.first()).not.toBeInViewport();
});

test("fits a 320 px wide phone, without scrolling sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  // The longest title of the catalogue, and quantities of two digits.
  await seedCart(page, [
    [
      "Q485803",
      "Le Monde de Narnia : Le Lion, la Sorcière blanche et l'Armoire magique",
      12,
    ],
    ["Q109331", "Retour vers le futur 2", 2],
    ["custom:la chèvre", "La chèvre", 99],
  ]);

  for (const path of [
    "/",
    "/films",
    "/films?genre=Action&page=2",
    "/films/Q485803",
    "/films/Q91540",
    "/panier",
    "/films/inconnu",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, path).toBe(0);
  }

  await cartButton(page).click();
  const box = (await miniCart(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);

  // The block that adds films by text, open, with long lines to read.
  await page.goto("/panier");
  await page
    .getByRole("button", { name: "Ajouter des films par texte" })
    .click();
  await page
    .getByRole("textbox", { name: "Votre liste de films" })
    .fill(
      [
        "Le Monde de Narnia : Le Lion, la Sorcière blanche et l'Armoire magique",
        "2 x Incepton",
        "Back to the Future 2",
      ].join("\n"),
    );
  await expect(page.getByText("Vouliez-vous dire")).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow, "/panier, adding films by text").toBe(0);
});
