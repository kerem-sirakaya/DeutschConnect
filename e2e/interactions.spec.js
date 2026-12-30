import { chooseLanguage, test, expect, login, fitsViewport } from './fixtures.js';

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
  await chooseLanguage(page, 'tr');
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
  await expect(page.locator('.accent-menu__panel')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('End');
  await expect(page.locator('.accent-menu__option').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.accent-menu__panel')).toBeHidden();
});

test('Picker: compact labels, focus, upward placement and persistence', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/help');
  const palette = page.locator('.accent-menu__button');
  await palette.focus();
  await page.keyboard.press('Enter');
  const options = page.locator('.accent-menu__option');
  await expect(options.first()).toHaveAccessibleName(/.+/);
  await expect(options.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(palette).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'forest');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'forest');
  await page.addStyleTag({ content: '.topbar { position: fixed; top: auto; bottom: 110px; width:100%; }' });
  await palette.click();
  await expect(page.locator('.accent-menu')).toHaveAttribute('data-direction', 'up');
  await expect(options.last()).toBeInViewport();
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.lang-switch__button').click();
  await expect(page.locator('.lang-switch__option[lang=en]')).toHaveAccessibleName('English');
  await expect(page.locator('.lang-switch .morph-picker__shell')).toHaveCSS('transition-duration', '0s');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.lang-switch__button')).toBeFocused();
});

test('Category cards and FAQ fit mobile and desktop', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, '/discover');
  await page.locator('.accent-menu__button').click();
  await expect(page.locator('.accent-menu__option').last()).toBeInViewport();
  await page.keyboard.press('Escape');
  for (const [route, selector] of [
    ['/me', '.profile-card'],
    ['/events?tab=all', '.event-card'],
    ['/ideas?tab=all', '.idea-card'],
    ['/help', '.faq-item'],
  ]) {
    await page.goto(route);
    await expect(page.locator(selector).first()).toBeVisible();
    if (route === '/help') await page.locator('summary').first().click();
    for (const width of [320, 1280, 390]) {
      await page.setViewportSize({ width, height: 820 });
      await fitsViewport(page);
    }
  }
});

test('One selection circle slides before each picker closes, profile grows on hover', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/help');
  for (const name of ['lang-switch', 'accent-menu']) {
    const picker = page.locator('.' + name);
    const trigger = picker.locator('.morph-picker__trigger');
    await trigger.click();
    const list = picker.getByRole('listbox');
    await list.evaluate(el => {
      el.addEventListener('transitionend', event => {
        if (event.pseudoElement === '::before' && event.propertyName === 'transform') {
          el.dataset.arrived = el.getAttribute('aria-hidden') === 'false' ? 'open' : 'closed';
        }
      });
    });
    await list.getByRole('option').nth(1).click();
    await expect(picker.locator('.morph-picker__options')).toHaveAttribute('data-arrived', 'open');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  }
  const profile = page.locator('.profile-menu__button');
  await profile.hover();
  await expect(profile).toHaveCSS('scale', '1.12');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(profile).toHaveCSS('scale', 'none');
});
