import { test, expect, fitsViewport } from './fixtures.js';
import { readFileSync } from 'node:fs';

test.use({ hasTouch: true });

for (const lang of ['de', 'tr', 'en']) {
  const { nav } = JSON.parse(readFileSync(new URL(`../src/locales/${lang}.json`, import.meta.url), 'utf8'));
  test(`Mobile Navigation mit Tastatur und Touch · ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/');
    await page.locator('.lang-switch select').selectOption(lang);
    const navigation = page.getByRole('navigation', { name: nav.mainLabel });
    const more = navigation.getByRole('button', { name: nav.more });
    await expect(more).toBeVisible();
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 640 });
      await fitsViewport(page);
      const sizes = await navigation.locator('.main-nav__list .main-nav__link').evaluateAll((links) =>
        links.map((link) => {
          const label = link.querySelector('.main-nav__label');
          const style = getComputedStyle(label);
          return link.clientWidth >= 44 && link.clientHeight >= 44 && parseFloat(style.fontSize) >= 13 &&
            label.scrollWidth <= link.clientWidth && label.clientHeight <= Math.ceil(parseFloat(style.lineHeight));
        }));
      expect(sizes, `${width}px`).toEqual([true, true, true, true]);
    }
    await page.setViewportSize({ width: 320, height: 568 });
    await navigation.getByRole('link', { name: nav.community }).click();
    await expect(page.locator('main h1')).toBeFocused();
    await expect(navigation.getByRole('link', { name: nav.community })).toHaveAttribute('aria-current', 'page');
    await more.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: nav.more });
    await expect(dialog.getByRole('button')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('link', { name: nav.tutoring })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();
    await more.tap();
    await dialog.getByRole('link', { name: nav.chat }).tap();
    await expect(dialog).toBeHidden();
    await expect(more).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('.guest-gate')).toBeVisible();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await more.click();
    await expect(dialog.getByRole('link', { name: nav.chat })).toHaveAttribute('aria-current', 'page');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(dialog).toBeHidden();
    await expect(navigation.getByRole('link')).toHaveCount(6);
    await navigation.getByRole('link', { name: nav.home, exact: true }).click();
    await expect(page).toHaveURL('/');
  });
}

test('Desktop, Skip-Link, Gastzugriff und geschützte Bundles', async ({ page }) => {
  const scripts = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto('/');
  await expect(page.locator('main h1')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  for (const path of ['discover', 'me', 'tutoring', 'chat']) {
    await page.locator(`.main-nav--top a[href="/${path}"]`).click();
    await expect(page.locator('.guest-gate')).toBeVisible();
    await expect(page).toHaveURL('/' + path);
  }
  await page.goto('/admin/events');
  await expect(page).toHaveURL('/login');
  await expect(page.locator('#login-email')).toBeVisible();
  expect(scripts.join(' ')).not.toMatch(/Admin|DiscoverPage|MePage|TutoringPage|ChatPage|ChessPage|GamesPage/);
});
