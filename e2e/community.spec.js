import { test, expect, fitsViewport, login, chooseLanguage } from './fixtures.js';

test('Community dashboard fits phones and laptop to desktop widths', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/rest/v1/rpc/chat_status', route => route.fulfill({ status: 404, json: { code: 'PGRST202' } }));
  await page.route('**/rest/v1/rpc/list_public_profiles', route => route.fulfill({ json: [
    { id: 'public-a', first_name: 'Mika', interests: ['arts'] },
    { id: 'public-b', first_name: 'Alex', interests: ['science'] },
  ] }));
  await page.route('**/rest/v1/rpc/project_my_memberships', route => route.fulfill({ json: [
    { idea_id: 'ae321000-a123-4000-8000-000000000001', title: 'Testprojekt', my_status: 'member' },
  ] }));
  await login(page, '/me');
  await page.goto('/community');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('.community-grid')).toContainText('Testprojekt');
  await expect(page.locator('.community-grid')).toContainText('Mika');
  await expect(page.locator('.chat-signal')).toHaveCount(0);
  for (const [width, height] of [[1366, 768], [1600, 900], [1920, 1080], [768, 1024], [390, 844], [320, 640]]) {
    await page.setViewportSize({ width, height });
    await fitsViewport(page);
    await expect(page.locator('.section-nav a')).toHaveCount(5);
    if (process.env.CONNECTED_SHOTS && [390, 1366, 1920].includes(width)) {
      await page.screenshot({path: process.env.CONNECTED_SHOTS + '/Community-' + width + '.png', fullPage: true});
    }
  }
});

test('Community keeps the chat deep links and exposes unread only from 020', async ({ page }) => {
  await page.route('**/rest/v1/rpc/chat_status', route => route.fulfill({ json: [{ enabled: true }] }));
  await page.route('**/rest/v1/rpc/chat_inbox_state', route => route.fulfill({
    json: [{ room_id: 'b0110000-a123-4000-8000-000000000001', has_unread: true }],
  }));
  await login(page, '/community/people');
  await expect(page.locator('.main-nav--top .chat-signal')).toBeVisible();
  for (const path of ['/community/groups', '/community/games', '/community', '/chat']) {
    await page.locator('.section-nav a[href="' + path + '"]').press('Enter');
    await expect(page).toHaveURL(path);
    await expect(page.locator('.section-nav a[aria-current]')).toHaveAttribute('href', path);
  }
  for (const path of ['/chat?tab=private', '/chat/rooms/b0110000-a123-4000-8000-000000000001',
    '/chat/conversations/b0110000-a123-4000-8000-000000000002', '/chat/moderation']) {
    await page.goto(path);
    await expect(page.locator('.main-nav--top [aria-current]')).toHaveAttribute('href', '/community');
    await expect(page.locator('main h1')).toBeVisible();
  }
});

test('Dashboard layouts remain usable from laptop widths to large desktops', async ({ page }) => {
  await login(page);
  for (const [path, lang] of [['/', 'de'], ['/discover', 'tr'], ['/me', 'en'], ['/community', 'de']]) {
    await page.goto(path);
    await chooseLanguage(page, lang);
    for (const [width, height] of [[1366, 768], [1600, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await fitsViewport(page);
      const widths = await page.locator('.topbar__inner, main, footer.site-footer').evaluateAll(nodes => nodes.map(n => n.clientWidth));
      expect(new Set(widths).size).toBe(1);
    }
  }
});

test('Community retries the initial chat check after reconnect', async ({ page }) => {
  let offline = true;
  let attempts = 0;
  await page.route('**/rest/v1/rpc/chat_status', route => {
    attempts++;
    return offline ? route.fulfill({ status: 503, json: { code: 'offline' } })
      : route.fulfill({ json: [{ enabled: true }] });
  });
  await page.route('**/rest/v1/rpc/chat_inbox_state', route => route.fulfill({
    json: [{ room_id: 'b0110000-a123-4000-8000-000000000001', has_unread: true }],
  }));
  await login(page, '/community/people');
  await expect.poll(() => attempts).toBeGreaterThan(0);
  const badge = page.locator('.main-nav--top .chat-signal');
  await expect(badge).toHaveCount(0);
  offline = false;
  await expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(badge).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 8000 });
});
