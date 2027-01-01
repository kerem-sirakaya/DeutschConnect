import { test, expect, login, fitsViewport } from './fixtures.js';
import de from '../src/locales/de.json' with { type: 'json' };

const id = 'b0110000-a123-4000-8000-000000000002';
const conversation = { id, other_name: 'Mert', can_write: true };
const t = '2026-12-20T13:40:00Z';
const message = i => ({ id: String(i), sender_name: 'Mert', body: 'Test ' + i, created_at: t });

test('Chat off: deep links and project membership do not load chat data', async ({ page }) => {
  const unexpected = [];
  await page.route('**/rest/v1/rpc/chat_*', route => {
    const rpc = new URL(route.request().url()).pathname.split('/').pop();
    if (rpc === 'chat_status') return route.fulfill({ json: [{ enabled: false, role: 'user' }] });
    unexpected.push(rpc);
    return route.fulfill({ status: 400, json: { code: 'DC040' } });
  });
  await page.route('**/rpc/project_get_overview', route => route.fulfill({
    json: [{ my_status: 'member', member_count: 1, is_owner: false }],
  }));
  await login(page, '/ideas/ae321000-a123-4000-8000-000000000001');
  await expect(page.getByRole('heading', { name: de.projects.teamTitle, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: de.projects.actions.leave })).toBeVisible();
  for (const path of ['/chat', '/community/groups', '/chat/rooms/' + id, '/chat/conversations/' + id]) {
    await page.goto(path);
    await expect(page.getByText(de.chat.errors.disabled, { exact: true })).toBeVisible();
    await expect(page.locator('#chat-input, .chat-signal, .chat-directory')).toHaveCount(0);
  }
  expect(unexpected).toEqual([]);
});

for (const width of [1280, 360]) {
  test('Chat layout, history cursor and retry at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    const attempts = [];
    let cursor;
    await page.route('**/rest/v1/rpc/chat_*', route => {
      const rpc = new URL(route.request().url()).pathname.split('/').pop();
      const body = route.request().postDataJSON() ?? {};
      if (rpc === 'chat_send_conversation_message') {
        attempts.push(body.p_nonce);
        if (attempts.length === 1) return route.fulfill({ status: 400, json: { code: 'DC044' } });
        return route.fulfill({ json: [{ id: 'sent' }] });
      }
      if (rpc === 'chat_load_messages') {
        if (body.p_before) cursor = body;
        return route.fulfill({ json: body.p_before ? { messages: [message(0)] } :
          { messages: Array.from({ length: 100 }, (_, i) => message(i + 1)), read_token: id } });
      }
      const payload = {
        chat_status: [{ enabled: true }], chat_conversation_detail: [conversation],
        chat_list_conversations: [conversation], chat_inbox_state: [], chat_list_rooms: [],
      };
      return route.fulfill({ json: payload[rpc] ?? [] });
    });
    await login(page, '/chat/conversations/' + id);
    await expect(page.locator('#chat-input')).toBeVisible();
    await fitsViewport(page);
    await expect(page.locator('.chat-directory')).toHaveCount(width > 1000 ? 1 : 0);
    if (width > 1000) {
      await page.locator('.chat-directory input').fill('xyz');
      await expect(page.locator('.chat-directory__row')).toHaveCount(0);
    }
    await page.locator('.chat-messages > li:first-child button').click();
    await expect(page.locator('.chat-message__body').first()).toHaveText('Test 0');
    expect(cursor.p_before_id).toBe('1');
    expect(cursor.p_before).toBe(t);
    const input = page.locator('#chat-input');
    await input.fill('Test retry');
    await input.press('Enter');
    await expect(page.locator('.chat-composer .notice--error')).toBeVisible();
    await expect(input).toHaveValue('Test retry');
    await input.press('Enter');
    await expect(input).toHaveValue('');
    expect(attempts[0]).toBeTruthy();
    expect(attempts).toEqual([attempts[0], attempts[0]]);
  });
}
