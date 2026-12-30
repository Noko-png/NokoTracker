import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Separate headless browser and in-memory API fixture; no production data.
const api = process.env.HEALTH_TEST_API_URL ?? 'http://127.0.0.1:8028';
const frontend = process.env.HEALTH_TEST_FRONTEND_URL ?? 'http://127.0.0.1:5188';
const cdp = process.env.HEALTH_TEST_CDP_URL ?? 'http://127.0.0.1:9238';
const pages = await (await fetch(`${cdp}/json/list`)).json();
const page = pages.find(item => item.type === 'page');
assert.ok(page, 'Start a separate headless Chrome for the test');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let sequence = 0;
const pending = new Map();
let fixture = null;
let nonAdmin = false;
let lastHealthUrl = '';
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const call = pending.get(message.id);
    pending.delete(message.id);
    message.error ? call.reject(new Error(JSON.stringify(message.error))) : call.resolve(message.result);
  } else if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params;
    if (request.url.includes('/health-connect/test')) lastHealthUrl = request.url;
    const answer = nonAdmin && request.url.endsWith('/session')
      ? { status: 200, body: { is_admin: false, user_id: 1, ha_user_id: 'test-user', ha_username: 'test', admin_configured: true } }
      : request.url.includes('/health-connect/test') ? fixture : null;
    if (answer) {
      void send('Fetch.fulfillRequest', {
        requestId, responseCode: answer.status,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
        body: Buffer.from(JSON.stringify(answer.body)).toString('base64'),
      });
    } else {
      void send('Fetch.continueRequest', { requestId, url: request.url.replace('http://127.0.0.1:8000', api) });
    }
  }
});
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function waitFor(expression) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Not ready: ${expression}`);
}
async function click(selector) {
  await waitFor(`!!document.querySelector(${JSON.stringify(selector)})`);
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
}
const checked_at = '2026-11-04T12:00:00+00:00';
const reading = (kind, value, unit, suffix, extra = {}) => ({
  entity_id: `sensor.testphone_health_connect_${suffix}`, name: 'Testhandy', kind,
  value, unit, state: 'available', last_updated: checked_at, selection: 'automatic', ...extra,
});
const healthy = { status: 200, body: { status: 'connected', message: 'Verbindung zu Home Assistant hergestellt.', checked_at,
  sensors: [reading('steps', 9876, 'steps', 'daily_steps'), reading('heart_rate', 72, 'bpm', 'heart_rate'), reading('sleep', 450, 'min', 'sleep_duration')] } };
async function refresh() {
  await click('.health-test-intro button');
  await waitFor("!document.querySelector('.health-test [aria-busy=true]')");
}
async function openMobileMenu() {
  if (await evaluate("Boolean(document.querySelector('.mobile-app-bar .mobile-menu-button')?.getClientRects().length)")) {
    await click('.mobile-app-bar .mobile-menu-button');
  }
}

async function seedEnergyBalance() {
  async function post(path, body) {
    const response = await fetch(`${api}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.ok(response.ok, await response.text());
  }
  const dateAtOffset = (offset) => {
    const day = new Date();
    day.setDate(day.getDate() + offset);
    return day.toLocaleDateString('sv-SE');
  };
  for (let offset = -13; offset <= 0; offset++) {
    const date = dateAtOffset(offset);
    await post('/weight-entries', { user_id: 1, measured_at: `${date}T08:00:00`, weight_kg: 80 });
    if (offset >= -7 && offset < 0 && ![-5, -3].includes(offset)) {
      await post('/meals/logs', {
        user_id: 1, eaten_at: `${date}T12:00:00`, quick_add_name: 'Tagessumme', quick_calories: 2500, quantity: 1, unit: 'quick',
      });
    }
  }
  await post('/weight-entries', { user_id: 1, measured_at: `${dateAtOffset(-1300)}T08:00:00`, weight_kg: 86 });
  return dateAtOffset(14);
}

async function checkEnergyBalance(goalDate) {
  const card = '.nutrition-test-card';
  await waitFor(`document.querySelector('${card} .nutrition-test-stats')?.textContent.includes('2.500 kcal')`);
  assert.ok(await evaluate(`document.querySelector('${card}').textContent.includes('5/7 Kalorientage erfasst')`));
  for (const [type, value] of [['number', '79.5'], ['date', goalDate]]) {
    await evaluate(`(() => {
      const input = document.querySelector('${card} input[type="${type}"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
  }
  const stats = `document.querySelector('${card} .nutrition-test-stats')?.textContent`;
  await waitFor(`${stats}.includes('275 kcal Defizit') && ${stats}.includes('2.225 kcal')`);
  await waitFor("document.querySelector('.nutrition-weight-list tbody')?.rows.length === 14");
  assert.ok(await evaluate("document.querySelector('.nutrition-weight-chart canvas').width > 0"));
  const action = `${card} button.primary`;
  await waitFor(`document.querySelector('${action}')?.disabled === false`);
  await click(action);
  await waitFor(`document.querySelector('${card} [role=status]')?.textContent.includes('übernommen')`);
  const saved = await (await fetch(`${api}/users/1`)).json();
  assert.equal(saved.target_weight_kg, 79.5);
  assert.equal(saved.target_weight_date, goalDate);
  assert.equal(saved.daily_calories, 2225);
  assert.deepEqual([saved.protein_percent, saved.carbs_percent, saved.fat_percent], [25, 45, 30]);
}

async function checkWeightTimeline(width) {
  const rows = "document.querySelector('.nutrition-weight-list tbody')?.rows.length";
  const range = "document.querySelector('.nutrition-weight-range')?.textContent";
  const canvas = "document.querySelector('.nutrition-weight-chart canvas')";
  await evaluate("document.querySelector('.nutrition-weight-presets button').click()");
  await waitFor(`${rows} === 7`);
  await evaluate(`${canvas}.scrollIntoView({ block: 'center' })`);
  const rectangle = await evaluate(`(() => {
    const box = ${canvas}.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  })()`);
  const beforeWheel = await evaluate(range);
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...rectangle, deltaX: 0, deltaY: 210 });
  await waitFor(`${range} !== ${JSON.stringify(beforeWheel)} && ${rows} > 7`);
  await evaluate("document.querySelector('.nutrition-weight-presets button:last-child').click()");
  await waitFor(`${rows} === 15`);

  if (width < 760) {
    await evaluate("document.querySelector('.nutrition-weight-presets button:nth-child(2)').click()");
    const beforePinch = await evaluate(range);
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    try {
      const { x, y } = rectangle;
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 24, y, id: 1 }, { x: x + 24, y, id: 2 }] });
      await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 65, y, id: 1 }, { x: x + 65, y, id: 2 }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await waitFor(`${range} !== ${JSON.stringify(beforePinch)}`);
    } finally {
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  }
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: 'http://127.0.0.1:8000/*' }] });
  const reset = await (await fetch(`${api}/__calendar_test__/reset`, { method: 'POST' })).json();
  assert.equal(reset.fixture, 'calendar-create-memory');
  const goalDate = await seedEnergyBalance();
  for (const width of [390, 1440]) {
    fixture = null;
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 760 });
    await send('Page.navigate', { url: frontend });
    await waitFor("document.body.innerText.includes('Kalendertest') && !document.querySelector('.loading-bar')");
    assert.equal(await evaluate("document.querySelector('[title=\"Test Health dashboard\"]')"), null);
    await openMobileMenu();
    assert.equal(await evaluate("document.querySelector('.sidebar-master-options')"), null);
    assert.ok(await evaluate("document.querySelector('.sidebar-master-data + button[title=Beta]')?.getClientRects().length > 0"));
    await click('[title="Stammdaten verwalten"]');
    await waitFor("Boolean(document.querySelector('.sidebar-master-options'))");
    assert.equal(await evaluate("document.querySelector('.sidebar-master-options [title=Beta]')"), null);
    if (width >= 760) {
      await click('[title="Sidebar einklappen"]');
      await waitFor("document.querySelector('.app-shell')?.dataset.sidebar === 'collapsed'");
      assert.ok(await evaluate("document.querySelector('button[title=Beta] svg')?.getClientRects().length > 0"));
    } else {
      await click('[title="Stammdaten verwalten"]');
    }
    await click('.sidebar-beta-nav[title="Beta"]');
    await waitFor("document.querySelector('.health-test-status')?.textContent.includes('Lokal besteht keine Verbindung')");
    assert.ok(await evaluate("Boolean(document.querySelector('.sidebar-beta-nav.active[aria-current=page]'))"));
    assert.equal(await evaluate("document.querySelector('.topbar h1').textContent"), 'Beta');
    assert.ok(await evaluate("Array.from(document.querySelectorAll('main h2')).some(heading => heading.textContent === 'Test Health dashboard')"));
    await checkEnergyBalance(goalDate);
    await checkWeightTimeline(width);
    fixture = healthy;
    await refresh();
    assert.equal(await evaluate("document.querySelectorAll('.health-test-card').length"), 3);
    assert.match(await evaluate("document.querySelector('.health-test-grid').textContent"), /9\.876/);
    assert.ok(await evaluate("document.querySelector('.health-test-grid').textContent.includes('72')"));
    assert.ok(await evaluate("document.querySelector('.health-test-grid').textContent.includes('450')"));
    assert.ok(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), `${width}px layout overflows`);
    if (process.env.HEALTH_TEST_SCREENSHOTS) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(process.env.HEALTH_TEST_SCREENSHOTS, `health-test-${width}.png`), Buffer.from(data, 'base64'));
    }
    fixture = { ...healthy, body: { ...healthy.body, sensors: [reading('steps', 0, 'steps', 'daily_steps'), reading('heart_rate', null, 'bpm', 'heart_rate', { state: 'unavailable' })] } };
    await refresh();
    assert.match(await evaluate("document.querySelector('[data-entity$=daily_steps] .health-reading-value').textContent"), /^0/);
    assert.match(await evaluate("document.querySelector('[data-entity$=heart_rate]').textContent"), /Sensor nicht verfügbar/);
    await click('.health-test details summary');
    await evaluate(`(() => {
      const input = document.querySelectorAll('.health-test-inputs input')[1];
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'sensor.mein_puls');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    fixture = { ...healthy, body: { ...healthy.body, sensors: [reading('heart_rate', 65, 'bpm', 'heart_rate', { entity_id: 'sensor.mein_puls', selection: 'manual' })] } };
    await click('.health-test form button');
    await waitFor("!!document.querySelector('[data-entity=\"sensor.mein_puls\"]')");
    assert.equal(new URL(lastHealthUrl).searchParams.get('pulse_entity'), 'sensor.mein_puls');
    fixture = { status: 502, body: { detail: 'Home Assistant ist momentan nicht erreichbar.' } };
    await refresh();
    assert.match(await evaluate("document.querySelector('.health-test [role=alert]').textContent"), /nicht erreichbar/);
    assert.equal(await evaluate("document.querySelectorAll('.health-reading').length"), 0, 'Failed refresh must not display old values');
    fixture = { status: 200, body: { status: 'empty', message: 'Keine passenden Health-Connect-Sensoren gefunden.', checked_at, sensors: [] } };
    await refresh();
    assert.equal(await evaluate("document.querySelectorAll('.health-reading').length"), 0);
    assert.ok(await evaluate("document.querySelector('.health-test').textContent.includes('Sensoren verwalten')"));
    console.log(`PASS ${width}px: local status, readings, zero/unavailable, manual selection, safe errors and recovery, layout`);
  }
  nonAdmin = true;
  await send('Page.navigate', { url: frontend });
  await waitFor("document.body.innerText.includes('Kalendertest') && !document.querySelector('.loading-bar')");
  await openMobileMenu();
  assert.equal(await evaluate("document.querySelector('.sidebar button[title=Beta]')"), null);
  assert.equal(await evaluate("document.querySelector('.health-test')"), null);
  console.log('PASS non-admin: the Beta menu item and health test are unavailable');
} finally {
  await send('Fetch.disable');
  socket.close();
}
