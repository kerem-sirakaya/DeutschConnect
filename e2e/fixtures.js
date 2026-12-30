import { expect, test as base } from '@playwright/test';
import { APPROVED_PUBLIC_HOST } from '../scripts/publicEnv.mjs';

const user = { id: 'test-member', email: 'member@example.invalid', role: 'authenticated' };
const school = { id: 'ers', name: 'Testschule', short_name: 'TS' };
const activity = { school_ids: ['ers'], topics: [], format: 'workshop' };
const responses = {
  '/auth/v1/token': {
    user, access_token: 'fixture', refresh_token: 'fixture', expires_in: 3600, token_type: 'bearer',
  },
  '/rest/v1/schools': [school],
  '/rest/v1/profiles': [{ first_name: 'Test', grade: 9, school_id: school.id, school, interests: [] }],
  '/rest/v1/rpc/is_admin': false,
  '/rest/v1/events': [{
    ...activity, id: 'test-event', title: 'Testworkshop', host_school_id: school.id,
    status: 'confirmed', start_at: '2099-05-04T10:00:00Z', duration_minutes: 60,
  }],
  '/rest/v1/rpc/list_visible_ideas': [{
    ...activity, id: 'ae321000-a123-4000-8000-000000000001', title: 'Testprojekt', school_id: null,
    author_id: null, status: 'collecting', created_at: '2026-01-01T10:00:00Z',
  }],
};

export const test = base.extend({
  context: async ({ context, baseURL }, use) => {
    await context.routeWebSocket(/.*/, (socket) => socket.close());
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === baseURL) return route.continue();
      if (url.origin !== 'https://' + APPROVED_PUBLIC_HOST) return route.abort();
      // Legacy schema fallback is intentional for the original Phase 3 fixtures.
      if (url.pathname === '/rest/v1/rpc/dc_personalization') {
        return route.fulfill({ status: 404, json: { code: 'PGRST202' } });
      }
      return route.fulfill({ json: responses[url.pathname] ?? [] });
    });
    await use(context);
  },
});

export async function login(page, path = '/discover') {
  await page.goto(path);
  await page.locator('.guest-gate a[href="/login"]').click();
  await page.locator('#login-email').fill(user.email);
  await page.locator('#login-password').fill('fictional');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(path);
  await expect(page.locator('.profile-menu__button')).toContainText('Test');
}

export async function fitsViewport(page) {
  await expect(page.locator('main h1')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

export { expect };

export async function chooseLanguage(page, lang) {
  await page.locator('.lang-switch__button').click();
  await page.locator('.lang-switch__option[lang="' + lang + '"]').click();
  await expect(page.locator('.lang-switch__button')).toHaveAttribute('aria-expanded', 'false');
}
