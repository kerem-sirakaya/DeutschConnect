import { chooseLanguage, test, expect, fitsViewport, login } from './fixtures.js';
import { readFileSync } from 'node:fs';

const dictionary = (lang) => JSON.parse(readFileSync(new URL(`../src/locales/${lang}.json`, import.meta.url), 'utf8'));
const de = dictionary('de');

test.use({ viewport: { width: 320, height: 568 } });

test('Anmeldung und Registrierung behalten Werte und übersetzen Fehler', async ({ page }) => {
  await page.goto('/login');
  await fitsViewport(page);
  const submit = page.locator('form button[type="submit"]');
  await submit.click();
  await expect(page.locator('#login-email')).toBeFocused();
  await expect(page.locator('#login-email')).toHaveAccessibleDescription(de.auth.errors.email);
  await page.locator('form a[href="/register"]').click();
  await fitsViewport(page);
  await expect(page.locator('#reg-school')).toContainText('Testschule');
  await page.locator('#reg-email').fill('abc');
  await submit.click();
  await expect(page.locator('#reg-first-name')).toBeFocused();
  for (const lang of ['tr', 'en', 'de']) {
    const { auth } = dictionary(lang);
    await chooseLanguage(page, lang);
    await expect(page.locator('h1')).toHaveText(auth.registerTitle);
    await expect(page.locator('#reg-email')).toHaveValue('abc');
    await expect(page.locator('#reg-email')).toHaveAccessibleDescription(auth.errors.email);
    await expect(page.locator('#reg-first-name')).toHaveAccessibleDescription(auth.firstNameHint + ' ' + auth.errors.firstName);
    await expect(page.getByRole('alert')).toContainText(auth.errorSummary_other.replace('{count}', '6'));
    await fitsViewport(page);
  }
});

test('Mitglied kehrt zum Ziel zurück und wechselt zwischen den Bereichen', async ({ page }) => {
  await login(page, '/events?tab=all');
  await expect(page.locator('.event-card')).toContainText('Testworkshop');
  await page.getByRole('searchbox').fill('work');
  await page.locator('.event-card').click();
  await expect(page.locator('h1')).toHaveText('Testworkshop');
  await fitsViewport(page);
  await page.locator('.back-button').click();
  await expect(page.getByRole('searchbox')).toHaveValue('work');
  await page.locator('.section-nav a[href="/ideas"]').click();
  await expect(page.locator('.idea-card')).toContainText('Testprojekt');
  await fitsViewport(page);
  await page.locator('.section-nav a[href="/discover"]').click();
  await expect(page.locator('.hub-grid')).toBeVisible();
  await page.locator('.bottom-nav button[aria-haspopup]').click();
  await page.getByRole('dialog').locator('a[href="/tutoring"]').click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await fitsViewport(page);
  await page.locator('.tabs a[href*="contacts"]').click();
  await expect(page.getByText(de.tutoring.noIncoming)).toBeVisible();
  await page.locator('.bottom-nav button[aria-haspopup]').click();
  await page.getByRole('dialog').locator('a[href="/me"]').click();
  await expect(page.locator('.profile-card')).toBeVisible();
  await fitsViewport(page);
  await page.locator('.profile-card a').click();
  await expect(page.locator('h1')).toHaveText(de.settings.title);
  await page.reload();
  await expect(page.locator('h1')).toHaveText(de.settings.title);
  await page.goto('/admin');
  await expect(page.locator('h1')).toHaveText(de.admin.denied.title);
  await page.locator('.profile-menu__button').click();
  await expect(page.locator('.profile-menu__panel a[href="/admin"]')).toHaveCount(0);
});

test('Teilweiser Ausfall der Events lässt Ideen nutzbar und unterstützt erneutes Laden', async ({ page }) => {
  await page.route(/\/rest\/v1\/events\?/, (route) =>
    route.fulfill({ status: 403, json: { code: '42501', message: 'Fixture' } }), { times: 1 });
  await login(page);
  await expect(page.getByRole('alert')).toContainText(de.auth.errors.eventsLoad);
  await expect(page.locator('.hub-card[href*="/ideas"] .hub-card__meta')).toBeVisible();
  await expect(page.locator('.hub-card[href*="/events"] .hub-card__meta')).toHaveCount(0);
  await page.getByRole('button', { name: de.auth.retry }).click();
  await expect(page.locator('.hub-card[href*="/events"] .hub-card__meta')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Direkter Spiele-Link, Lazy Loading, Ladeanzeige und Neuladen', async ({ page }) => {
  let resume;
  const waiting = new Promise((resolve) => { resume = resolve; });
  await page.route('**/assets/ChessPage-*.js', async (route) => {
    await waiting;
    await route.continue();
  }, { times: 1 });
  await page.goto('/games/chess', { waitUntil: 'domcontentloaded' });
  try {
    await expect(page.getByRole('main').getByRole('status')).toHaveText(de.common.pageLoading);
  } finally {
    resume();
  }
  await expect(page).toHaveURL('/community/games/chess');
  await expect(page.locator('.chess-board')).toBeVisible();
  await page.reload();
  await expect(page.locator('.chess-board')).toBeVisible();
  await fitsViewport(page);
  await page.locator('.back-button').click();
  await expect(page).toHaveURL('/community/games');
});

test('Fehlender Chunk zeigt einen verständlichen Fehler und erlaubt einen Neustart', async ({ page }) => {
  await page.route('**/assets/CommunityPage-*.js', (route) => route.abort(), { times: 1 });
  await page.goto('/community');
  await expect(page.getByRole('alert')).toContainText(de.common.pageError);
  await expect(page.locator('.bottom-nav')).toBeVisible();
  await page.getByRole('button', { name: de.common.reload }).click();
  await expect(page.locator('h1')).toHaveText(de.community.title);
});

test('Kopfmenüs bleiben erreichbar und die Anmeldung ist in allen Akzentfarben lesbar', async ({ page }) => {
  await page.goto('/');
  const palette = page.locator('.accent-menu__button');
  await palette.click();
  const panel = page.locator('.accent-menu__panel');
  await expect(panel).toBeInViewport({ ratio: 1 });
  const options = panel.locator('.accent-menu__option');
  await expect(options).toHaveCount(6);
  for (const option of await options.all()) {
    await option.click();
    await expect(option).toHaveAttribute('aria-selected', 'true');
    await expect(palette).toBeFocused();
    await expect(panel).toBeHidden();
    await palette.click();
    await page.locator('.guest-welcome__actions').evaluate((actions) =>
      Promise.all(actions.getAnimations({ subtree: true }).map((animation) => animation.finished)));
    const contrasts = await page.locator('.guest-welcome__actions .btn').evaluateAll((buttons) => {
      function luminance(rgb) {
        const [r, g, b] = rgb.match(/\d+/g).map((part) => {
          const v = Number(part) / 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return r * 0.2126 + g * 0.7152 + b * 0.0722;
      }
      return buttons.map((button) => {
        const style = getComputedStyle(button);
        const fg = luminance(style.color);
        const bg = luminance(style.backgroundColor);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      });
    });
    expect(contrasts).toHaveLength(2);
    expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(4.5);
  }
  await page.keyboard.press('Escape');
  await expect(palette).toBeFocused();
  await page.locator('.profile-menu__button').click();
  await expect(page.locator('.profile-menu__panel')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Tab');
  await expect(page.locator('.profile-menu a[href="/login"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.profile-menu__button')).toBeFocused();
});

test('Nur eine bestätigte Admin-Rolle öffnet den getrennten Admin-Bereich', async ({ page }) => {
  await page.route('**/rest/v1/rpc/is_admin', (route) => route.fulfill({ json: true }));
  await login(page);
  await page.locator('.bottom-nav button[aria-haspopup]').click();
  await expect(page.getByRole('dialog').locator('a[href^="/admin"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('.profile-menu__button').click();
  await page.locator('.profile-menu a[href="/admin"]').click();
  await expect(page.locator('h1')).toHaveText(de.admin.overview.title);
  await expect(page.getByRole('navigation', { name: de.admin.navLabel })).toBeVisible();
  await fitsViewport(page);
});

test('Fehler beim Sprachwechsel bewahrt das ausgefüllte Formular', async ({ page }) => {
  await page.route('**/assets/tr-*.js', (route) => route.abort());
  await page.goto('/login');
  await page.locator('#login-email').fill('test@example.invalid');
  await chooseLanguage(page, 'tr');
  await expect(page.getByRole('alert')).toContainText(de.common.languageError);
  await expect(page.locator('.lang-switch__button')).toHaveText('DE');
  await chooseLanguage(page, 'en');
  await expect(page.locator('h1')).toHaveText(dictionary('en').auth.loginTitle);
  await expect(page.locator('#login-email')).toHaveValue('test@example.invalid');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Startseite zeigt beim Laden der Nachhilfe keine falsche Leermeldung', async ({ page }) => {
  let resume;
  const waiting = new Promise((resolve) => { resume = resolve; });
  await page.route('**/rest/v1/rpc/tutoring_list_entries', async (route) => {
    await waiting;
    await route.fulfill({ json: [] });
  });
  try {
    await login(page);
    await page.locator('.bottom-nav a[href="/"]').click();
    await expect(page.locator('.quick-actions a')).toHaveCount(4);
    await expect(page.getByText(de.tutoring.loading)).toBeVisible();
    await expect(page.getByText(de.home.noTutoring)).toHaveCount(0);
    await fitsViewport(page);
  } finally {
    resume();
  }
  await expect(page.getByText(de.home.noTutoring)).toBeVisible();
  await expect(page.getByText(de.tutoring.loading)).toHaveCount(0);
});
