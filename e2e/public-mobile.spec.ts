import { test, expect, type Page } from "@playwright/test";

// Public, patient-facing pages at a phone viewport (#20/#21). Mirrors the stable
// views in public.spec.ts but under the `public-mobile` project (iPhone-13:
// 390×844, Chromium mobile emulation), guarding the phone layout against
// regressions: full-page pixels plus an explicit no-sideways-scroll check (the
// overflow that used to make phones shrink the whole page to fit).
//
// Baselines are platform-tagged (…-public-mobile-win32.png); regenerate on the
// same OS with `npm run test:visual:update`. See README.md.

async function shot(page: Page, name: string) {
  await page.waitForLoadState("networkidle");
  // The headline goal of the pass: the phone layout must not scroll sideways.
  const overflowX = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflowX, `${name}: horizontal overflow (px)`).toBeLessThanOrEqual(1);
  expect(await page.screenshot({ fullPage: true })).toMatchSnapshot(name);
}

test("home page", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Reserva de turnos con la Dra. Mara Flamini Prida/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Consultas Especiales" }),
  ).toBeVisible();
  await shot(page, "home.png");
});

test("sign-in page", async ({ page }) => {
  await page.goto("/admin/sign-in");
  await expect(page.getByRole("heading", { name: "Ingresar" })).toBeVisible();
  await shot(page, "sign-in.png");
});

test("booking form — initial", async ({ page }) => {
  await page.goto("/agendar-visita");
  await expect(
    page.getByRole("heading", { name: "Agendar una visita" }),
  ).toBeVisible();
  await shot(page, "booking-initial.png");
});

// Same-day Booking: today offered and labelled "Hoy". The browser's clock and the two availability requests are pinned, so
// the baseline never depends on the time of day or the database.
test("booking form — today selected", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-19T10:00:00-03:00"));
  await page.route("**/api/availability?*", (route) =>
    route.fulfill({ json: { days: ["2026-06-19", "2026-06-22", "2026-06-23"] } }),
  );
  await page.route("**/api/available-times/**", (route) =>
    route.fulfill({ json: { times: ["10:40", "11:00", "11:20"] } }),
  );
  await page.goto("/agendar-visita");
  await expect(
    page.getByRole("heading", { name: "Agendar una visita" }),
  ).toBeVisible();

  // Retry the first selection until the client has hydrated.
  await expect(async () => {
    await page.getByLabel(/Tipo de visita/).selectOption({ label: "Práctica" });
    await expect(page.getByLabel(/Tipo de práctica/)).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 20000 });
  await page.getByLabel(/Tipo de práctica/).selectOption({ label: "Biopsia" });

  await page.getByLabel(/Fecha/).selectOption({ label: "Hoy · 19/06/2026" });
  await expect(page.getByRole("option", { name: "10:40" })).toBeAttached();
  await shot(page, "booking-today.png");
});
