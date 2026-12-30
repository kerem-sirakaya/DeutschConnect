import { test, expect, fitsViewport, login, chooseLanguage } from './fixtures.js';

const projectId = 'ae321000-a123-4000-8000-000000000001';
const profile = { first_name: 'Test', grade: 9, school_id: 'ers', interests: ['arts'] };

test('Discovery ranks only shared topics and filters disclosed fields on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.route('**/rest/v1/profiles*', route => route.fulfill({ json: [profile] }));
  await page.route('**/rest/v1/rpc/list_public_profiles', route => route.fulfill({ json: [
    { id: 'public-a', first_name: 'Sam', school_id: null, interests: [] },
    { id: 'public-b', first_name: 'Mika', school_id: 'ers', interests: ['arts'] },
  ] }));
  await login(page);
  await expect(page.locator('.recommendations')).toContainText('Mika');
  if (process.env.CONNECTED_SHOTS) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: process.env.CONNECTED_SHOTS + '/Discover.png' });
    await page.setViewportSize({ width: 320, height: 700 });
  }
  await expect(page.locator('.recommendations')).not.toContainText('Sam');
  await page.locator('.discovery-links a[href="/community/people"]').click();
  await expect(page.locator('.person-card').first()).toContainText('Mika');
  await page.locator('.directory-filters input').check();
  await expect(page.locator('.person-card')).toHaveCount(1);
  await page.locator('.directory-filters select').first().selectOption('arts');
  await page.locator('.directory-filters select').last().selectOption('ers');
  await page.getByRole('searchbox').fill('Sam');
  await expect(page.locator('.person-card')).toHaveCount(0);
  await page.locator('.directory-filters button').click();
  await expect(page.locator('.person-card')).toHaveCount(2);
  await chooseLanguage(page, 'tr');
  await fitsViewport(page);
});

test('Notifications reflect decisions, deduplicate and preserve read state after reload', async ({ page }) => {
  let pending = true;
  const row = { idea_id: projectId, title: 'Testprojekt', my_status: 'requested', requested_at: '2026-03-01T10:00:00Z' };
  const entry = { id: 'q1', entry_id: 'post', entry_subject: 'Algebra', direction: 'incoming',
    status: 'pending', created_at: row.requested_at };
  await page.route('**/rest/v1/rpc/project_my_memberships', route => route.fulfill({ json: pending ? [row] : [] }));
  await page.route('**/rest/v1/rpc/project_get_overview', route => route.fulfill({ json: [{ my_status: 'declined' }] }));
  await page.route('**/rest/v1/rpc/tutoring_list_requests', route => route.fulfill({ json: [entry, entry] }));
  await login(page);
  await expect(page.locator('.inbox-link span')).toHaveText('1');
  await expect(page.locator('.recommendations')).not.toContainText('Testprojekt');
  pending = false;
  await page.locator('.inbox-link').press('Enter');
  await expect(page.locator('.inbox-link span')).toHaveText('2');
  await expect(page.locator('.pulse-row')).toHaveCount(2);
  await expect(page.locator('.pulse-row')).toContainText(['Testprojekt', 'Algebra']);
  await page.locator('.pulse-row button').first().click();
  await expect(page.locator('.inbox-link span')).toHaveText('1');
  await page.reload();
  await expect(page.locator('.inbox-link span')).toHaveText('1');
  await page.locator('.pulse-tools button').last().click();
  await expect(page.locator('.pulse-row[data-read=true]')).toHaveCount(2);
  await expect(page.locator('.inbox-link span')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 700 });
  await fitsViewport(page);
  await page.locator('.pulse-row a[href^="/tutoring"]').click();
  await expect(page).toHaveURL('/tutoring?tab=contacts');
});

test('Saved items and optional onboarding persist with real fixture counts', async ({ page }) => {
  await login(page);
  await page.locator('.recommendations a[href^="/events/"]').click();
  await page.locator('.save-opportunity').click();
  await expect(page.locator('.save-opportunity')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/ideas/' + projectId);
  await page.locator('.save-opportunity').click();
  await page.goto('/me');
  await expect(page.locator('.saved-items .opportunity')).toHaveCount(2);
  await page.locator('.guide-toggle').press('Enter');
  await page.locator('.guide-step input').first().check();
  await page.reload();
  await expect(page.locator('.guide-toggle')).toContainText('1/5');
  await page.setViewportSize({ width: 320, height: 700 });
  await page.locator('.guide-toggle').click();
  await fitsViewport(page);
  await page.locator('.saved-items a[href^="/events/"]').click();
  await page.locator('.save-opportunity').click();
  await page.goto('/me');
  await expect(page.locator('.saved-items .opportunity')).toHaveCount(1);
});

test('Errors do not produce a false empty inbox or recommend projects without membership information', async ({ page }) => {
  await page.route('**/rest/v1/rpc/project_my_memberships', route => route.fulfill({ status: 403, json: { code: '42501' } }));
  await login(page);
  await expect(page.locator('.recommendations [role=status]').filter({ hasText: 'nicht geladen' })).toBeVisible();
  await expect(page.locator('.recommendations')).not.toContainText('Testprojekt');
  await page.locator('.inbox-link').click();
  await expect(page.locator('.inbox [role=status]')).toContainText('nicht geladen');
  await expect(page.locator('.inbox-link span')).toHaveCount(0);
});

test('New members can defer setup and a second session cannot inherit their choices', async ({ page }) => {
  let id = 'fiction-a';
  await page.route('**/auth/v1/token*', route => route.fulfill({ json: {
    user: { id, email: 'account@example.invalid', role: 'authenticated', created_at: new Date().toISOString() },
    access_token: 'fixture', refresh_token: 'fixture', expires_in: 3600, token_type: 'bearer',
  } }));
  await login(page);
  await page.goto('/');
  await page.locator('.guide-step input').first().check();
  await page.locator('.guide .text-link').click();
  await expect(page.locator('.guide')).toHaveCount(0);
  await page.locator('.recommendations a[href^="/events/"]').click();
  await page.locator('.save-opportunity').click();
  await page.goto('/me');
  await expect(page.locator('.saved-items .opportunity')).toHaveCount(1);
  await expect(page.locator('.guide-toggle')).toContainText('1/5');
  await page.goto('/me/settings');
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
  await expect(page.locator('.inbox-link')).toHaveCount(0);
  id = 'fiction-b';
  await login(page, '/me');
  await expect(page.locator('.guide-toggle')).toContainText('0/5');
  await expect(page.locator('.saved-items h2')).toContainText('· 0');
  await page.goto('/');
  await expect(page.locator('.guide .text-link')).toBeVisible();
  if (process.env.CONNECTED_SHOTS) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: process.env.CONNECTED_SHOTS + '/Home.png' });
  }
});
