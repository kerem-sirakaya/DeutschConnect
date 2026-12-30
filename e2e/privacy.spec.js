import { test, expect, fitsViewport, login } from './fixtures.js';
import de from '../src/locales/de.json' with { type: 'json' };

test.use({ viewport: { width: 320, height: 568 } });

test('Ideen ohne Schulfreigabe bleiben lesbar und erlauben eine Projektanfrage', async ({ page }) => {
  let requested = false;
  await page.route('**/rpc/project_get_overview', route => route.fulfill({
    json: [{ member_count: 0, is_owner: false, my_status: requested ? 'requested' : null }],
  }));
  await page.route('**/rpc/project_request_join', route => {
    requested = route.request().postDataJSON().p_idea_id === 'ae321000-a123-4000-8000-000000000001';
    return route.fulfill({ json: 'requested' });
  });
  await login(page, '/ideas/ae321000-a123-4000-8000-000000000001');
  await expect(page.getByText(de.ideaDetail.from, { exact: true })).toHaveCount(0);
  const project = page.locator('.project-participation');
  await project.getByRole('button', { name: de.projects.actions.request }).click();
  await expect(project.getByText(de.projects.myStatus.requested, { exact: true })).toBeVisible();
  expect(requested).toBe(true);
  await fitsViewport(page);
});

test('Nachhilfe zeigt bei privater Schule keine leere Schulzeile', async ({ page }) => {
  await page.route('**/rpc/tutoring_list_entries', route => route.fulfill({ json: [{
    id: 'demo', school_id: null, kind: 'offer', subject: 'Mathematik', topics: 'Geometrie',
    description: 'Geometrie für Anfänger', availability: 'Montag', languages: ['de'],
    format: 'online', status: 'active', created_at: '2026-01-01T10:00:00Z',
  }] }));
  await login(page, '/tutoring/demo');
  await expect(page.locator('main h1')).toContainText('Mathematik');
  await expect(page.getByText(de.tutoring.school, { exact: true })).toHaveCount(0);
  await fitsViewport(page);
});

test('Profilverzeichnis ohne Schulangabe und ohne Interessen', async ({ page }) => {
  await page.route('**/rpc/list_public_profiles', route => route.fulfill({
    json: [{ id: 'demo', first_name: 'Beispiel', school_id: null, interests: [] }],
  }));
  await login(page, '/community/people');
  await expect(page.locator('.person-card__body')).toHaveText('Beispiel');
  await fitsViewport(page);
});

test('Bestenlisten starten privat und übernehmen Änderung und Widerruf', async ({ page }) => {
  let visible = false;
  await page.route('**/rpc/game_my_status', route => route.fulfill({ json: [{ visible, best_score: 40 }] }));
  await page.route('**/rpc/game_leaderboard', route => route.fulfill({
    json: visible ? [{ is_self: true, display_name: 'Beispiel', best_score: 40, rank: 1 }] : [],
  }));
  await page.route('**/rpc/game_set_leaderboard_visibility', route => {
    visible = route.request().postDataJSON().p_visible;
    return route.fulfill({ json: visible });
  });
  await login(page);
  await page.goto('/community/games');
  const optIn = page.locator('.leaderboards input[type=checkbox]');
  await expect(optIn).not.toBeChecked();
  await optIn.click();
  await expect(optIn).toBeChecked();
  await expect(page.locator('.leaderboard__name')).toHaveCount(2);
  await optIn.click();
  await expect(optIn).not.toBeChecked();
  await expect(page.locator('.leaderboard__empty')).toHaveCount(2);
  expect(visible).toBe(false);
  await fitsViewport(page);
});
