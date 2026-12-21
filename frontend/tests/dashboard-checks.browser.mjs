import assert from "node:assert/strict";
import { addDays, getLocalDate } from "../src/calendar.ts";

const api = process.env.DASHBOARD_TEST_API_URL ?? "http://127.0.0.1:8019";
const frontend = process.env.DASHBOARD_TEST_FRONTEND_URL ?? "http://127.0.0.1:5179";
const cdp = process.env.DASHBOARD_TEST_CDP_URL ?? "http://127.0.0.1:9239";
process.env.TZ = "Europe/Berlin";
async function request(path, method = "GET", body) {
  const response = await fetch(`${api}${path}`, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  assert.ok(response.ok, await response.clone().text());
  return response.json();
}
const page = (await (await fetch(`${cdp}/json/list`)).json()).find(item => item.type === "page");
assert.ok(page);
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
let sequence = 0;
const pending = new Map();
const writes = [];
let rejectNext = false;
let holdNext = false;
let held = null;
function send(method, params = {}) {
  return new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
}
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const call = pending.get(message.id); pending.delete(message.id);
    message.error ? call.reject(new Error(JSON.stringify(message.error))) : call.resolve(message.result);
  } else if (message.method === "Fetch.requestPaused") {
    const { requestId, request: paused } = message.params;
    const isWrite = (paused.method === "PATCH" && paused.url.includes("/calendar/events/")) || (paused.method === "POST" && paused.url.endsWith("/check"));
    if (isWrite) writes.push({ method: paused.method, url: paused.url, body: paused.postData });
    if (isWrite && rejectNext) {
      rejectNext = false;
      void send("Fetch.fulfillRequest", { requestId, responseCode: 503, responseHeaders: [
        { name: "Content-Type", value: "application/json" }, { name: "Access-Control-Allow-Origin", value: "*" },
      ], body: Buffer.from(JSON.stringify({ detail: "Dashboard test save failed" })).toString("base64") });
    } else if (isWrite && holdNext) {
      holdNext = false;
      held = { requestId, url: paused.url.replace("http://127.0.0.1:8000", api) };
    } else {
      void send("Fetch.continueRequest", { requestId, url: paused.url.replace("http://127.0.0.1:8000", api) });
    }
  }
});
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function waitFor(expression) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) { if (await evaluate(expression)) return; await new Promise(resolve => setTimeout(resolve, 50)); }
  throw new Error(`Not ready: ${expression}\n${await evaluate("document.body.innerText.slice(-2000)")}`);
}
async function click(selector) { await waitFor(`Boolean(document.querySelector(${JSON.stringify(selector)}))`); await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); }

async function openDashboardEvent(title) {
  await click('[title="Dashboard"]');
  const row = `Array.from(document.querySelectorAll('button.dashboard-list-link')).find(button =>
    button.querySelector('strong')?.textContent === ${JSON.stringify(title)})`;
  await waitFor(`Boolean(${row})`);
  await evaluate(`(${row}).click()`);
}

async function checkNutritionScanner() {
  const scannerButton = ".nutrition-barcode-pill";
  const sheet = ".nutrition-add-sheet";
  const previewVideo = ".nutrition-scanner-preview > video";
  const manualForm = ".nutrition-scanner-form";
  const closeSheet = `${sheet} [aria-label="Menü schließen"]`;

  assert.ok(await evaluate(`(() => {
    const button = document.querySelector("${scannerButton}").getBoundingClientRect();
    const icon = document.querySelector("${scannerButton} svg").getBoundingClientRect();
    return Math.abs(button.left + button.width / 2 - icon.left - icon.width / 2) <= 1
      && Math.abs(button.top + button.height / 2 - icon.top - icon.height / 2) <= 1;
  })()`), "The scan icon is centered in its mobile button");

  await evaluate(`(() => {
    const camera = { requests: 0, mode: "live", streams: [], resolvePending: null, code: null };
    window.nokoTestCamera = camera;

    function createStream() {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 480;
      const stream = canvas.captureStream();
      const context = canvas.getContext("2d");
      requestAnimationFrame(() => context.fillRect(0, 0, canvas.width, canvas.height));
      camera.streams.push(stream);
      return stream;
    }

    navigator.mediaDevices.getUserMedia = async () => {
      camera.requests += 1;
      if (camera.mode === "blocked") throw new DOMException("Test camera denied", "NotAllowedError");
      if (camera.mode === "pending") {
        return new Promise(resolve => { camera.resolvePending = () => resolve(createStream()); });
      }
      return createStream();
    };

    window.BarcodeDetector = class {
      static async getSupportedFormats() { return ["ean_13", "ean_8", "upc_a", "upc_e"]; }
      async detect() {
        const code = camera.code;
        camera.code = null;
        return code ? [{ rawValue: code }] : [];
      }
    };
  })()`);

  await click(scannerButton);
  await waitFor(`document.querySelector("${previewVideo}")?.readyState >= 2
    && Boolean(document.querySelector(".nutrition-scanner-reticle"))`);
  assert.ok(await evaluate(`(() => {
    const video = document.querySelector("${previewVideo}");
    const preview = video.parentElement.getBoundingClientRect();
    return video.muted && video.playsInline && !video.controls && !video.paused
      && preview.height >= window.innerHeight * 0.45
      && document.querySelector(".nutrition-scanner-reticle").getBoundingClientRect().width > 0
      && !document.querySelector("${sheet} .nutrition-sheet-search");
  })()`), "The scanner opens straight into a large inline preview with a reticle");
  assert.equal(await evaluate("window.nokoTestCamera.requests"), 1);
  await click(`${sheet} [aria-label="Zur Lebensmittelsuche"]`);
  await waitFor(`Boolean(document.querySelector("${sheet} .nutrition-sheet-search"))`);
  await waitFor("window.nokoTestCamera.streams[0].getVideoTracks()[0].readyState === 'ended'");
  await click(closeSheet);

  await evaluate('window.nokoTestCamera.mode = "pending"');
  await click(scannerButton);
  await waitFor("Boolean(window.nokoTestCamera.resolvePending)");
  await click(closeSheet);
  await evaluate("window.nokoTestCamera.resolvePending()");
  await waitFor("window.nokoTestCamera.streams[1]?.getVideoTracks()[0].readyState === 'ended'");
  assert.equal(await evaluate(`Boolean(document.querySelector("${sheet}"))`), false);

  await evaluate('window.nokoTestCamera.mode = "blocked"');
  await click(scannerButton);
  await waitFor(`Boolean(document.querySelector("${manualForm} input"))`);
  assert.equal(await evaluate("window.nokoTestCamera.requests"), 3);
  await evaluate(`(() => {
    const input = document.querySelector("${manualForm} input");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "0012345678905");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  })()`);
  await click(`${manualForm} button[type="submit"]`);
  await waitFor("document.querySelector('.nutrition-detail-panel')?.textContent.includes('EAN Testdrink')");
  await click(closeSheet);

  await evaluate(`Object.assign(window.nokoTestCamera, { mode: "live", code: "0012345678905" })`);
  await click(scannerButton);
  await waitFor("document.querySelector('.nutrition-detail-panel')?.textContent.includes('EAN Testdrink')");
  await waitFor("window.nokoTestCamera.streams[2]?.getVideoTracks()[0].readyState === 'ended'");
  await click(closeSheet);
}

const todoButton = '.dashboard-check-row [title="ToDo erledigen"]';
const shoppingButton = '.dashboard-check-row [title="Einkaufsartikel abhaken"]';

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setTimezoneOverride", { timezoneId: "Europe/Berlin" });
  await send("Fetch.enable", { patterns: [{ urlPattern: "http://127.0.0.1:8000/*" }] });
  for (const width of [390, 1440]) {
    assert.equal((await request("/__calendar_test__/reset", "POST")).fixture, "calendar-create-memory");
    const todo = await request("/calendar/events", "POST", { title: "Dashboard ToDo", description: "Aufgabe direkt abhaken", entry_type: "task", start_at: "2026-11-19T00:00:00", user_id: 1 });
    const shopping = await request("/shopping-list", "POST", { name: "Dashboard Milch", quantity: 2, unit: "l" });
    const now = new Date();
    const today = getLocalDate(now);
    const yesterday = getLocalDate(addDays(now, -1));
    const dateLabel = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" }).format(now);
    const singleEvent = await request("/calendar/events", "POST", {
      title: "Dashboard Einzeltermin", description: "Unterlagen mitbringen", location: "Besprechungsraum",
      start_at: `${today}T09:00:00`, end_at: `${today}T09:30:00`, user_id: 1,
    });
    const recurringEvent = await request("/calendar/events", "POST", {
      title: "Dashboard Terminserie", description: "Aktuellen Entwurf mitbringen", location: "Werkstatt",
      start_at: `${yesterday}T12:00:00`, end_at: `${yesterday}T12:30:00`, recurrence_frequency: "daily", user_id: 1,
    });
    const plan = await request("/training/plans", "POST", {
      name: "Kraftplan", user_id: 1, exercises: [{ name: "Kniebeuge", position: 0 }],
    });
    const plannedTraining = await request("/calendar/events", "POST", {
      title: "Geplantes Dashboard Training", start_at: `${today}T18:00:00`, end_at: `${today}T19:00:00`,
      training_plan_id: plan.id, user_id: 1,
    });
    const completedTraining = await request("/calendar/events", "POST", {
      title: "Erledigtes Dashboard Training", start_at: `${today}T08:00:00`, end_at: `${today}T09:00:00`,
      training_plan_id: plan.id, user_id: 1,
    });
    await request("/training/sessions", "POST", {
      trained_at: `${today}T08:00:00`, plan_id: plan.id, user_id: 1,
      calendar_event_id: completedTraining.id, calendar_occurrence_start_at: `${today}T08:00:00`,
      sets: [{ exercise_id: plan.exercises[0].id, weight_kg: 50, reps: 8 }],
    });
    writes.length = 0;
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 760 });
    await send("Page.navigate", { url: frontend });
    await waitFor("document.body.innerText.includes('Kalendertest')");
    await click('[title="Dashboard"]');
    await waitFor(`Boolean(document.querySelector(${JSON.stringify(todoButton)})) && Boolean(document.querySelector(${JSON.stringify(shoppingButton)})) && !document.querySelector('.loading-bar')`);
    assert.equal(await evaluate("document.querySelectorAll('.dashboard-check-row button button').length"), 0);

    await click('[title="Kalender"]');
    await click(".calendar-nav button[title='Vorheriger Zeitraum']");
    await waitFor(`document.querySelector('.selected-day .eyebrow')?.textContent !== ${JSON.stringify(dateLabel)}`);
    for (const [event, time] of [[singleEvent, "09:00 - 09:30"], [recurringEvent, "12:00 - 12:30"]]) {
      await openDashboardEvent(event.title);
      await waitFor(`document.querySelector('.calendar-sidebar .panel h2')?.textContent === ${JSON.stringify(event.title)}`);
      assert.equal(await evaluate("document.querySelector('.topbar h1').textContent"), "Kalender");
      assert.equal(await evaluate("document.querySelector('.selected-day .eyebrow').textContent"), dateLabel);
      const details = await evaluate("document.querySelector('.calendar-sidebar .panel').textContent");
      for (const value of [dateLabel, time, event.description, event.location]) {
        assert.ok(details.includes(value), `Termindetails für ${event.title} enthalten ${value}`);
      }
    }

    await openDashboardEvent(completedTraining.title);
    await waitFor("document.querySelector('.topbar h1')?.textContent === 'Training' && Boolean(document.querySelector('.training-session-form'))");
    assert.equal(await evaluate("Boolean(document.querySelector('.training-calendar-link'))"), false);
    await openDashboardEvent(plannedTraining.title);
    await waitFor("document.querySelector('.topbar h1')?.textContent === 'Training' && Boolean(document.querySelector('.training-calendar-link'))");
    assert.equal(await evaluate("document.querySelector('.training-session-form select').value"), String(plan.id));
    assert.equal(await evaluate("document.querySelector('.training-session-form input[type=date]').value"), today);
    assert.equal(await evaluate("document.querySelector('.training-set-title strong').textContent"), plan.exercises[0].name);
    assert.equal((await request("/training/sessions")).length, 1, "Opening dashboard events does not create a training log");
    assert.equal(writes.length, 0, "Opening dashboard events does not update calendar or checklist items");
    await click(".training-calendar-link button");
    await waitFor("!document.querySelector('.training-calendar-link')");
    await click('[title="Dashboard"]');

    for (const [selector, kind] of [[todoButton, "todo"], [shoppingButton, "shopping"]]) {
      rejectNext = true;
      await click(selector);
      await waitFor("document.querySelector('.notice.error')?.textContent.includes('Dashboard test save failed')");
      await waitFor(`document.querySelector(${JSON.stringify(selector)})?.disabled === false`);
      assert.equal(await evaluate("document.querySelector('.topbar h1').textContent"), "Dashboard");
      const unchanged = kind === "todo" ? await request(`/calendar/events/${todo.id}`) : (await request("/shopping-list")).find(item => item.id === shopping.id);
      assert.equal(kind === "todo" ? unchanged.is_completed : unchanged.is_checked, false);
      holdNext = true;
      const before = writes.length;
      await click(selector);
      await waitFor(`document.querySelector(${JSON.stringify(selector)})?.disabled === true`);
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
      assert.ok(held);
      assert.equal(writes.length, before + 1);
      await send("Fetch.continueRequest", held);
      held = null;
      await waitFor(`!document.querySelector(${JSON.stringify(selector)})`);
      assert.equal(await evaluate("document.querySelector('.topbar h1').textContent"), "Dashboard");
    }
    assert.equal((await request(`/calendar/events/${todo.id}`)).is_completed, true);
    assert.equal((await request("/shopping-list")).find(item => item.id === shopping.id).is_checked, true);
    await click('[title="ToDo Tracker"]');
    await waitFor("Boolean(document.querySelector('.todo-item.completed'))");
    if (width < 760) {
      const actionsBesideNote = await evaluate(`(() => {
        const todo = document.querySelector(".todo-item.completed");
        const check = todo.querySelector(".check-button").getBoundingClientRect();
        const note = todo.querySelector(".todo-item-main").getBoundingClientRect();
        const actions = todo.querySelector(".row-actions").getBoundingClientRect();
        return actions.left >= note.right && Math.abs(actions.top - check.top) <= 1;
      })()`);
      assert.ok(actionsBesideNote, "Completed ToDo actions stay beside the note on mobile");
    }
    await click('.todo-item.completed [title="Wieder oeffnen"]');
    await waitFor("Boolean(document.querySelector('.todo-item:not(.completed)'))");
    await click('[title="Einkaufsliste"]');
    await waitFor("Boolean(document.querySelector('.shopping-item.checked'))");
    await click('.shopping-item.checked [title="Zuruecksetzen"]');
    await waitFor("Boolean(document.querySelector('.shopping-item:not(.checked)'))");
    await click('[title="Dashboard"]');
    await waitFor(`Boolean(document.querySelector(${JSON.stringify(todoButton)})) && Boolean(document.querySelector(${JSON.stringify(shoppingButton)}))`);
    const beforeNavigation = writes.length;
    await evaluate("Array.from(document.querySelectorAll('.dashboard-item-link')).find(button => button.textContent.includes('Aufgabe direkt abhaken')).click()");
    await waitFor("document.querySelector('.topbar h1')?.textContent === 'ToDo Tracker'");
    assert.equal(writes.length, beforeNavigation);
    await click('[title="Dashboard"]');
    await click(todoButton);
    await waitFor(`!document.querySelector(${JSON.stringify(todoButton)})`);
    await click(shoppingButton);
    await waitFor(`!document.querySelector(${JSON.stringify(shoppingButton)})`);
    await send("Page.reload");
    await waitFor("document.querySelector('.dashboard-clean-page')?.textContent.includes('Keine offenen ToDos') && document.querySelector('.dashboard-clean-page')?.textContent.includes('Keine offenen Artikel')");
    console.log(`PASS ${width}px dashboard: event details, scheduled training, persistent todo/shopping completion, retry and list navigation`);
    if (width < 760) {
      await click('[title="Kalorientracker"]');
      await waitFor("Boolean(document.querySelector('.nutrition-log-shell'))");
      await evaluate("window.scrollTo(0, 350)");
      await waitFor("window.scrollY >= 100");
      const menuButton = ".mobile-app-bar .mobile-menu-button";
      const menuRemainsReachable = `(() => {
        const header = document.querySelector(".mobile-app-bar").getBoundingClientRect();
        const button = document.querySelector("${menuButton}");
        const bounds = button.getBoundingClientRect();
        const target = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
        return Math.abs(header.top) < 1 && button.contains(target);
      })()`;
      assert.ok(await evaluate(menuRemainsReachable), "The pinned menu button stays reachable when the page scrolls");
      await click(menuButton);
      await waitFor("Boolean(document.querySelector('.sidebar.open'))");
      assert.ok(await evaluate(`(() => {
        const header = document.querySelector(".mobile-app-bar").getBoundingClientRect();
        const drawer = document.querySelector(".sidebar.open").getBoundingClientRect();
        return Math.abs(drawer.top - header.bottom) < 1;
      })()`), "The drawer opens directly below the pinned bar");
      assert.ok(await evaluate(menuRemainsReachable), "The menu button stays reachable when the drawer is open");
      await click(menuButton);
      await waitFor("!document.querySelector('.sidebar.open')");
      console.log(`PASS ${width}px mobile navigation: menu stays reachable while scrolling and opens below the pinned app bar`);
      await checkNutritionScanner();
      console.log(`PASS ${width}px barcode scanner: centered icon, inline preview, camera cleanup and manual EAN entry`);
    }
  }
} finally {
  if (held) await send("Fetch.continueRequest", held);
  await send("Page.navigate", { url: "about:blank" });
  await send("Fetch.disable");
  socket.close();
}
