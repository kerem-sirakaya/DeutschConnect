import { test, expect, login, fitsViewport } from './fixtures.js';

async function aligned(track) {
  await expect.poll(() => track.evaluate((root) => {
    const item = root.querySelector('[aria-current], input:checked')?.closest('label, a, button');
    if (!item || !root.hasAttribute('data-tracked')) return false;
    const rect = item.getBoundingClientRect();
    const parent = root.getBoundingClientRect();
    const style = getComputedStyle(root, '::before');
    const matrix = new DOMMatrix(style.transform);
    return Math.abs(rect.left - parent.left - root.clientLeft - matrix.m41) < 1 &&
      Math.abs(rect.top - parent.top - root.clientTop - matrix.m42) < 1 &&
      Math.abs(rect.width - parseFloat(style.width)) < 1;
  })).toBe(true);
}

test('Settings: keyboard, language, accent persistence and privacy controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, '/me/settings');
  await fitsViewport(page);
  const languages = page.locator('.language-options');
  await aligned(languages);
  if (process.env.DC_SHOT) await page.screenshot({ path: process.env.DC_SHOT, animations: 'disabled' });
  await languages.locator(':checked').focus();
  for (const lang of ['tr', 'en', 'de']) {
    await page.keyboard.press('ArrowRight');
    await expect(languages.locator(':checked')).toHaveValue(lang);
    await aligned(languages);
    await fitsViewport(page);
  }
  await page.locator('.swatches :checked').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.swatches :checked')).toHaveValue('forest');
  await page.reload();
  await expect(page.locator('.swatches :checked')).toHaveValue('forest');
  await page.locator('.palette-heading button').click();
  await expect(page.locator('.swatches :checked')).toHaveValue('ocean');
  await page.locator('.sharing-link').click();
  const toggle = page.locator('.sharing-form input').first();
  await toggle.focus();
  const initial = await toggle.isChecked();
  await page.keyboard.press('Space');
  await expect(toggle).toBeChecked({ checked: !initial });
});

test('Navigation tracks follow history, tabs and resize with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page, '/events?tab=all');
  const mobile = page.locator('.bottom-nav .main-nav__list');
  await aligned(mobile);
  await aligned(page.locator('.tabs').first());
  await page.locator('.tabs a:not([aria-current])').first().click();
  await aligned(page.locator('.tabs').first());
  await mobile.locator('a[href="/community"]').click();
  await aligned(mobile);
  await page.goBack();
  await aligned(mobile);
  await page.goForward();
  await aligned(mobile);
  await page.setViewportSize({ width: 1280, height: 820 });
  const desktop = page.locator('.main-nav--top .main-nav__list');
  await page.locator('.lang-switch select').selectOption('tr');
  await aligned(desktop);
  expect(await desktop.evaluate(el => getComputedStyle(el, '::before').transitionDuration)).toBe('0s');
  await fitsViewport(page);
});

test('Small screens: game controls and menus stay reachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/community/games/paper-flight');
  await expect(page.locator('.arcade-canvas')).toBeVisible();
  await fitsViewport(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await page.locator('.accent-menu__button').click();
  await page.locator('.accent-menu__option').last().click();
  await expect(page.locator('.accent-menu__panel')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(page.locator('.accent-menu__panel')).toBeHidden();
});
