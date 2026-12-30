import { test, expect, fitsViewport, login, chooseLanguage } from './fixtures.js';

test('Discover filters visible activities and keeps shortcuts reachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page);
  await expect(page.locator('.discovery-results .event-card')).toContainText('Testworkshop');
  await expect(page.locator('.discovery-results .idea-card')).toContainText('Testprojekt');
  const search = page.getByRole('searchbox');
  await search.fill('work');
  await expect(page.locator('.idea-card')).toHaveCount(0);
  await search.fill('projekt');
  await expect(page.locator('.event-card')).toHaveCount(0);
  await expect(page.locator('.idea-card')).toBeVisible();
  await search.fill('nothing-here');
  await expect(page.locator('.discovery > [role=status]')).toBeVisible();
  await page.locator('.search-field__clear').click();
  await expect(search).toBeFocused();
  await expect(page.locator('.discovery-links a')).toHaveCount(3);
  await fitsViewport(page);
});

test('Dashboards show real fixture participation and adapt to the viewport', async ({ page }) => {
  await page.route('**/rest/v1/event_registrations*', route =>
    route.fulfill({ json: [{ event_id: 'test-event', status: 'registered' }] }));
  await page.route('**/rest/v1/rpc/project_my_memberships', route =>
    route.fulfill({ json: [{ idea_id: 'test-idea', title: 'Testteam', my_status: 'member', member_count: 2 }] }));
  await login(page);
  for (const [path, selector] of [['/discover', '.discovery-links'], ['/', '.member-home'], ['/me', '#projects']]) {
    await page.goto(path);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator('.event-card .badge--role')).toHaveCount(1);
    if (path === '/me') await expect(page.locator('#projects')).toContainText('Testteam');
    for (const [width, lang] of [[320, 'tr'], [390, 'de'], [1280, 'en']]) {
      await page.setViewportSize({ width, height: 844 });
      await chooseLanguage(page, lang);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await fitsViewport(page);
    }
  }
});
