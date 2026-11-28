import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { addDays, dateAtEndOfDay, dateFromLocalValue, getLocalDate, getRecurrenceStarts } from "../src/calendar.ts";

// Run against calendar_ui_fixture:app, which keeps every test in an isolated in-memory DB.
const api = process.env.TRAINING_TEST_API_URL ?? "http://127.0.0.1:8017";
const frontend = process.env.TRAINING_TEST_FRONTEND_URL ?? "http://127.0.0.1:5177";
const cdp = process.env.TRAINING_TEST_CDP_URL ?? "http://127.0.0.1:9237";
process.env.TZ = "Europe/Berlin";
const today = dateFromLocalValue(getLocalDate());
const dateAfter = (days) => getLocalDate(addDays(today, days));
const starts = (event, limit = 6) => [...getRecurrenceStarts(event, dateAtEndOfDay(dateAfter(90)), limit)].map(getLocalDate);

async function request(path, method = "GET", body) {
  const response = await fetch(`${api}${path}`, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  assert.ok(response.ok, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}

const pages = await (await fetch(`${cdp}/json/list`)).json();
const page = pages.find((item) => item.type === "page");
assert.ok(page, "Start a dedicated headless Chrome with remote debugging before running this test");
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});
let sequence = 0;
const pending = new Map();
const mutations = [];
const browserErrors = [];
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const call = pending.get(message.id);
    pending.delete(message.id);
    if (!call) return;
    message.error ? call.reject(new Error(JSON.stringify(message.error))) : call.resolve(message.result);
  } else if (message.method === "Runtime.exceptionThrown") {
    browserErrors.push(message.params.exceptionDetails);
  } else if (message.method === "Fetch.requestPaused") {
    const { requestId, request: intercepted } = message.params;
    if (["POST", "PATCH", "DELETE"].includes(intercepted.method)) {
      mutations.push({ method: intercepted.method, url: intercepted.url, body: JSON.parse(intercepted.postData || "{}") });
    }
    // Every request to the app's normal API is redirected before it reaches the network.
    void send("Fetch.continueRequest", { requestId, url: intercepted.url.replace("http://127.0.0.1:8000", api) });
  }
});
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function waitFor(expression, timeout = 30000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Not ready: ${expression}\n${await evaluate("document.body.innerText.slice(0, 2500)")}\nBrowser errors: ${JSON.stringify(browserErrors)}`);
}
async function click(selector) {
  await waitFor(`!!document.querySelector(${JSON.stringify(selector)})`);
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
}
async function clickText(scope, label) {
  const expression = `Array.from(document.querySelectorAll(${JSON.stringify(`${scope} button`)})).find(el => el.textContent.trim() === ${JSON.stringify(label)})`;
  await waitFor(`!!(${expression})`);
  await evaluate(`${expression}.click()`);
}
function field(scope, label) {
  return `Array.from(document.querySelectorAll(${JSON.stringify(`${scope} label`)})).find(el => el.querySelector('span')?.textContent === ${JSON.stringify(label)}).querySelector('input, select')`;
}
async function fill(scope, label, value) {
  await evaluate(`(() => {
    const input = ${field(scope, label)};
    const prototype = input.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}
async function screenshot(name, selector) {
  if (!process.env.TRAINING_TEST_SCREENSHOTS) return;
  await send("Runtime.evaluate", {
    expression: "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
    awaitPromise: true,
  });
  const clip = selector ? await evaluate(`(() => {
    const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return {x: rect.x + scrollX, y: rect.y + scrollY, width: rect.width, height: rect.height, scale: 1};
  })()`) : undefined;
  const { data } = await send("Page.captureScreenshot", { format: "png", ...(clip ? {clip, captureBeyondViewport: true} : {}) });
  await writeFile(join(process.env.TRAINING_TEST_SCREENSHOTS, name), Buffer.from(data, "base64"));
}
async function scheduleIsReady(expectedSlots) {
  const expected = expectedSlots.map(([day, plan]) => [
    dateFromLocalValue(dateAfter(day)).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" }),
    plan.name,
  ]);
  await waitFor(`(() => {
    const cards = Array.from(document.querySelectorAll('.training-upcoming-item > div span'));
    const expected = ${JSON.stringify(expected)};
    return cards.length === expected.length && expected.every(([date, plan], index) =>
      cards[index].textContent.includes(date) && cards[index].textContent.includes(plan)) &&
      !document.querySelector('.training-upcoming-item button[disabled]');
  })()`);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setTimezoneOverride", { timezoneId: "Europe/Berlin" });
  await send("Fetch.enable", { patterns: [{ urlPattern: "http://127.0.0.1:8000/*" }] });
  for (const width of [1440, 390]) {
    assert.equal((await request("/__calendar_test__/reset", "POST")).fixture, "calendar-create-memory",
      "Refuse to test against a database other than the in-memory fixture");
    const planA = await request("/training/plans", "POST", {
      name: "Unterkörper", user_id: 1,
      exercises: [{ name: "Kniebeuge", position: 0 }],
    });
    const planB = await request("/training/plans", "POST", {
      name: "Oberkörper", user_id: 1,
      exercises: [{ name: "Bankdrücken", position: 0 }],
    });
    mutations.length = 0;
    browserErrors.length = 0;
    await send("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: width < 760 });
    await send("Page.navigate", { url: frontend });
    await waitFor("document.body?.innerText.includes('Kalendertest')", 120000);
    await clickText(".nav-list", "Kalender");
    await clickText(".calendar-create-menu", "Erstellen");
    await clickText(".calendar-create-options", "Trainingsserie");
    await waitFor("!!document.querySelector('form.calendar-form')");
    await fill("form.calendar-form", "Titel", "Trainingsserie Test");
    await fill("form.calendar-form", "Datum", dateAfter(0));
    await fill("form.calendar-form", "Anfang", "18:00");
    await fill("form.calendar-form", "Ende", "19:00");
    const planFields = ".calendar-training-plans";
    await waitFor(`Array.from((${field(planFields, "Trainingsplan 1")}).options).some(option => option.value === ${JSON.stringify(String(planB.id))})`);
    await fill(planFields, "Trainingsplan 1", String(planB.id));
    await clickText(planFields, "Plan hinzufügen");
    await fill(planFields, "Trainingsplan 2", String(planA.id));
    await fill("form.calendar-form", "Trainingstage hintereinander", "2");
    await fill("form.calendar-form", "Pausentage danach", "1");
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.calendar-recurrence-preview time')).map(el => el.dateTime)"),
      [0, 1, 3, 4, 6, 7].map(dateAfter));
    const previewPlanNames = "Array.from(document.querySelectorAll('.calendar-preview-plan')).map(el => el.textContent)";
    assert.deepEqual(await evaluate(previewPlanNames), [planB, planA, planB, planA, planB, planA].map((plan) => plan.name));
    await click(`${planFields} button[aria-label='Plan 2 nach oben verschieben']`);
    assert.equal(await evaluate(`${field(planFields, "Trainingsplan 1")}.value`), String(planA.id));
    assert.equal(await evaluate(`${field(planFields, "Trainingsplan 2")}.value`), String(planB.id));
    assert.deepEqual(await evaluate(previewPlanNames), [planA, planB, planA, planB, planA, planB].map((plan) => plan.name));
    assert.equal(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('form.calendar-form input, form.calendar-form select')).filter(el => !el.checkValidity()).map(el => ({value: el.value, message: el.validationMessage, label: el.closest('label')?.innerText}))"), [], "Calendar form must be valid before saving");
    await screenshot(`frontend-screenshot-training-rotation-form-${width}.png`, planFields);
    await click("form.calendar-form button[type=submit]");
    await waitFor("!document.querySelector('form.calendar-form')");
    const events = await request("/calendar/events");
    assert.equal(events.length, 1);
    const event = events[0];
    assert.equal(event.training_plan_id, planA.id);
    assert.deepEqual(event.training_plan_ids, [planA.id, planB.id]);
    assert.deepEqual(event.training_plans.map((plan) => plan.name), [planA.name, planB.name]);
    assert.equal(event.recurrence_frequency, "cycle");
    assert.equal(event.cycle_training_days, 2);
    assert.equal(event.cycle_rest_days, 1);
    assert.deepEqual(starts(event), [0, 1, 3, 4, 6, 7].map(dateAfter));
    assert.equal(mutations.find((item) => item.url.endsWith("/calendar/events"))?.method, "POST");
    await waitFor("!!document.querySelector('.selected-day .training-occurrence-actions')");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-occurrence-actions').getBoundingClientRect().width > 0"), true,
      "Calendar quick actions must be visible on mobile as well as desktop");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-plan-label').textContent"), planA.name);

    await clickText(".nav-list", "Training");
    await scheduleIsReady([[0, planA], [1, planB], [3, planA], [4, planB]]);
    await clickText(".training-upcoming-item:first-child", "Skip / 1 Tag Pause");
    await scheduleIsReady([[1, planA], [2, planB], [4, planA], [5, planB]]);
    let shifted = await request(`/calendar/events/${event.id}`);
    assert.equal(shifted.shifts.length, 1);
    assert.deepEqual(starts(shifted), [1, 2, 4, 5, 7, 8].map(dateAfter));
    await clickText(".training-upcoming-item:first-child", "Skip / 1 Tag Pause");
    await scheduleIsReady([[2, planA], [3, planB], [5, planA], [6, planB]]);
    shifted = await request(`/calendar/events/${event.id}`);
    assert.equal(shifted.shifts.length, 2);
    assert.deepEqual(starts(shifted), [2, 3, 5, 6, 8, 9].map(dateAfter));
    assert.equal(await evaluate("document.querySelectorAll('.training-pause-history button').length"), 1,
      "Only the latest inserted pause can be undone");
    await clickText(".training-pause-history", "Rückgängig");
    await scheduleIsReady([[1, planA], [2, planB], [4, planA], [5, planB]]);
    shifted = await request(`/calendar/events/${event.id}`);
    assert.equal(shifted.shifts.length, 1);
    assert.deepEqual(starts(shifted), [1, 2, 4, 5, 7, 8].map(dateAfter));
    assert.equal(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
    await evaluate("document.querySelector('.training-schedule-panel').scrollIntoView({block:'start'})");
    await screenshot(`frontend-screenshot-training-rotation-schedule-${width}.png`);

    await clickText(".training-upcoming-item:nth-child(2)", "Training starten");
    await waitFor("!!document.querySelector('.training-calendar-link')");
    assert.equal(await evaluate(`${field("form.training-session-form", "Trainingsplan")}.value`), String(planB.id));
    assert.equal(await evaluate(`${field("form.training-session-form", "Datum")}.value`), dateAfter(2));
    assert.equal(await evaluate("document.querySelector('.training-set-title strong').textContent"), planB.exercises[0].name);
    await fill("form.training-session-form", "Wdh.", "8");
    await clickText("form.training-session-form", "Einheit speichern");
    await waitFor("!document.querySelector('.training-calendar-link')");
    await scheduleIsReady([[1, planA], [4, planA], [5, planB], [7, planA]]);
    const sessions = await request("/training/sessions");
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].calendar_event_id, event.id);
    assert.equal(sessions[0].calendar_occurrence_start_at, `${dateAfter(2)}T18:00:00`);
    assert.equal(sessions[0].plan_id, planB.id);
    assert.equal(sessions[0].sets[0].reps, 8);
    assert.equal(sessions[0].sets[0].exercise_id, planB.exercises[0].id);

    await clickText(".nav-list", "Kalender");
    await clickText(".calendar-view-switch", "Tag");
    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await waitFor("!!document.querySelector('.selected-day .training-occurrence-actions')");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-plan-label').textContent"), planA.name);
    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await waitFor("!!document.querySelector('.selected-day .training-occurrence-completed')");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-plan-label').textContent"), planB.name);
    assert.equal(await evaluate("document.querySelector('.selected-day .training-occurrence-completed').textContent.trim()"), "Absolviert");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-occurrence-completed').getBoundingClientRect().width > 0"), true,
      "Calendar completion must be visible on mobile as well as desktop");
    assert.equal(await evaluate("document.querySelectorAll('.selected-day .training-occurrence-actions button').length"), 0,
      "A completed training offers neither another start nor a skip");
    assert.equal(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
    await evaluate("document.querySelector('.selected-day').scrollIntoView({block:'start'})");
    await screenshot(`frontend-screenshot-training-rotation-completed-${width}.png`, ".selected-day");
    assert.equal(mutations.filter((item) => item.url.endsWith("/skip") && item.method === "POST").length, 2);
    assert.equal(mutations.filter((item) => item.url.includes("/shifts/") && item.method === "DELETE").length, 1);

    for (const offset of [-21, -7, -300, -14, -3, -35]) {
      const exerciseId = planA.exercises[0].id;
      await request("/training/sessions", "POST", {
        trained_at: `${dateAfter(offset)}T12:00:00`, plan_id: planA.id, user_id: 1,
        notes: offset === -300 ? "Notiz zur ersten Einheit" : null,
        sets: offset === -3
          ? [
              { exercise_id: exerciseId, set_index: 1, reps: 9, weight_kg: 65 },
              { exercise_id: exerciseId, set_index: 2, reps: 4, weight_kg: 70 },
            ]
          : [{ exercise_id: exerciseId, reps: 11, weight_kg: 67.5, notes: offset === -300 ? "Erster Satz im Verlauf" : null }],
      });
    }
    await clickText(".nav-list", "Training");
    await clickText(".topbar-actions", "Aktualisieren");
    const history = ".training-history-panel";
    const historyDates = `Array.from(document.querySelectorAll('${history} .training-session-row time'), date => date.textContent)`;
    const historyDetails = `${history} .training-session-details`;
    const expectedDates = [2, -3, -7, -14, -21, -35, -300].map(offset =>
      dateFromLocalValue(dateAfter(offset)).toLocaleDateString("de-DE", { dateStyle: "medium" }),
    );
    await waitFor(`${historyDates}.length === 5`);
    assert.deepEqual(await evaluate(historyDates), expectedDates.slice(0, 5));
    assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('${history} table thead th'), cell => cell.textContent)`),
      ["Datum", "Plan", "Sätze"]);
    await clickText(".training-page", "Alle Einheiten anzeigen");
    await waitFor(`${historyDates}.length === 7`);
    assert.deepEqual(await evaluate(historyDates), expectedDates);
    assert.equal(await evaluate(`!!document.querySelector('${historyDetails}')`), false);
    assert.ok(await evaluate(`Array.from(document.querySelectorAll('${history} .training-session-row'), row => row.getBoundingClientRect().height)
      .every(height => height > 0 && height <= 44)`), `${width}px collapsed history rows must stay on a single line`);
    assert.ok(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"));
    await screenshot(`frontend-screenshot-training-history-${width}.png`, history);

    const oldestRow = `${history} tr:has(time[datetime="${dateAfter(-300)}"])`;
    const oldestToggle = `${oldestRow} .training-session-toggle`;
    assert.ok((await evaluate(`document.querySelector('${oldestToggle}').textContent`)).includes(planA.name));
    assert.equal(await evaluate(`document.querySelector('${oldestRow} .training-session-count').textContent`), "1");
    await click(oldestToggle);
    await waitFor(`!!document.querySelector('${historyDetails}')`);
    assert.equal(await evaluate(`document.querySelector('${oldestToggle}').getAttribute('aria-expanded')`), "true");
    const details = await evaluate(`document.getElementById(document.querySelector('${oldestToggle}').getAttribute('aria-controls')).textContent`);
    assert.ok(details.includes(planA.exercises[0].name));
    assert.ok(details.includes("Notiz zur ersten Einheit"));
    assert.match(details, /67,5 kg.*11 Wdh\..*Erster Satz im Verlauf/);
    assert.ok(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"));
    await screenshot(`frontend-screenshot-training-history-expanded-${width}.png`, history);

    await click(oldestToggle);
    await waitFor(`!document.querySelector('${historyDetails}')`);

    const comparisonGrid = `${history} .training-comparison-grid`;
    const comparisonCards = `${comparisonGrid} .training-comparison-session`;
    const oldestCheckbox = `${oldestRow} input[type="checkbox"]`;
    const newestCheckbox = `${history} tr:has(time[datetime="${dateAfter(2)}"]) input[type="checkbox"]`;
    const mutationsBeforeComparison = mutations.length;
    await clickText(history, "Einheiten vergleichen");
    await click(newestCheckbox);
    await click(oldestCheckbox);
    await waitFor(`document.querySelectorAll('${comparisonCards}').length === 2`);
    const cards = await evaluate(`Array.from(document.querySelectorAll('${comparisonCards}'), card => {
      const { left, right, top, width } = card.getBoundingClientRect();
      return { left, right, top, width, text: card.textContent };
    }).sort((first, second) => first.left - second.left)`);
    assert.ok(cards.every(card => card.width > 0) && cards[0].right <= cards[1].left + 1 &&
      Math.abs(cards[0].top - cards[1].top) <= 1, `${width}px compared sessions must sit side by side`);
    const recentCard = cards.find(card => card.text.includes(expectedDates[0]));
    const olderCard = cards.find(card => card.text.includes(expectedDates.at(-1)));
    assert.ok(recentCard?.text.includes(planB.exercises[0].name));
    assert.match(recentCard.text, /8 Wdh\./);
    assert.ok(olderCard?.text.includes(planA.exercises[0].name));
    assert.match(olderCard.text, /67,5 kg.*11 Wdh\..*Erster Satz im Verlauf/);
    const comparison = `document.querySelector('${comparisonGrid}')`;
    const widths = await evaluate(`({ page: document.documentElement.scrollWidth,
      viewport: window.innerWidth, panel: document.querySelector('${history}').clientWidth,
      visible: ${comparison}.clientWidth, content: ${comparison}.scrollWidth,
      rightEdge: ${comparison}.getBoundingClientRect().right })`);
    assert.ok(widths.page <= width + 1 && widths.page <= widths.viewport && widths.rightEdge <= width + 1,
      `${width}px layout must stay within the viewport (${JSON.stringify(widths)})`);
    if (width >= 760) {
      assert.equal(widths.content, widths.visible, "Both compared sessions must fit on the desktop");
    }
    if (widths.content > widths.visible) {
      await evaluate(`${comparison}.scrollLeft = ${comparison}.scrollWidth`);
      await waitFor(`${comparison}.scrollLeft > 0`);
      await evaluate(`${comparison}.scrollLeft = 0`);
    }
    await screenshot(`frontend-screenshot-training-comparison-${width}.png`, comparisonGrid);
    const thirdCheckbox = `${history} tr:has(time[datetime="${dateAfter(-3)}"]) input[type="checkbox"]`;
    await click(thirdCheckbox);
    await waitFor(`document.querySelectorAll('${comparisonCards}').length === 3`);
    if (width >= 760) {
      assert.equal(await evaluate(`new Set(Array.from(document.querySelectorAll('${comparisonCards}'), card =>
        card.getBoundingClientRect().left)).size`), 3);
    }

    const sheet = `${history} .training-spreadsheet`;
    const sheetScroll = `${history} .training-spreadsheet-scroll`;
    await clickText(history, "Tabellenansicht");
    await waitFor(`!!document.querySelector('${sheet}') && !document.querySelector('${comparisonGrid}')`);
    const spreadsheet = await evaluate(`(() => {
      const table = document.querySelector('${sheet}');
      const dataRows = (scope, selector) => Array.from(scope.querySelectorAll(selector), row =>
        Array.from(row.querySelectorAll('td'), cell => cell.textContent.trim()));
      return {
        dates: Array.from(table.querySelectorAll('.training-sheet-session time'), time => time.dateTime),
        plans: Array.from(table.querySelectorAll('.training-sheet-session'), cell => cell.textContent.trim()),
        columns: Array.from(table.querySelectorAll('thead th'), cell => cell.textContent.trim()),
        exercises: Array.from(table.querySelectorAll('.training-sheet-exercise'), row => ({
          name: row.querySelector('th').textContent.trim(),
          sets: dataRows(row.parentElement, '.training-sheet-set'),
          totals: dataRows(row.parentElement, '.training-sheet-total')[0],
          notes: dataRows(row.parentElement, '.training-sheet-note'),
        })),
      };
    })()`);
    assert.deepEqual(spreadsheet.dates, [-300, -3, 2].map(dateAfter));
    assert.ok([planA, planA, planB].every((plan, index) => spreadsheet.plans[index].includes(plan.name)));
    assert.deepEqual(spreadsheet.columns.filter(column => ["kg", "Wdh.", "Volumen"].includes(column)),
      ["kg", "Wdh.", "Volumen", "kg", "Wdh.", "Volumen", "kg", "Wdh.", "Volumen"]);
    assert.deepEqual(spreadsheet.exercises, [
      {
        name: planA.exercises[0].name,
        sets: [
          ["67,5", "11", "742,5", "65", "9", "585", "—", "—", "—"],
          ["—", "—", "—", "70", "4", "280", "—", "—", "—"],
        ],
        totals: ["742,5", "865", "—"],
        notes: [["Erster Satz im Verlauf", "—", "—"]],
      },
      {
        name: planB.exercises[0].name,
        sets: [["—", "—", "—", "—", "—", "—", "0", "8", "0"]],
        totals: ["—", "—", "0"],
        notes: [],
      },
    ]);
    assert.ok(await evaluate(`document.documentElement.scrollWidth <= ${width} + 1 &&
      document.querySelector('${sheetScroll}').getBoundingClientRect().right <= ${width} + 1`));
    if (width < 760) {
      await evaluate(`document.querySelector('${sheetScroll}').scrollLeft = document.querySelector('${sheetScroll}').scrollWidth`);
      await waitFor(`document.querySelector('${sheetScroll}').scrollLeft > 0`);
      await evaluate(`document.querySelector('${sheetScroll}').scrollLeft = 0`);
    }
    await screenshot(`frontend-screenshot-training-spreadsheet-${width}.png`, sheetScroll);
    await clickText(history, "Kartenansicht");
    await waitFor(`!document.querySelector('${sheet}') && document.querySelectorAll('${comparisonCards}').length === 3`);
    await click(thirdCheckbox);

    await click(oldestCheckbox);
    await waitFor(`!Array.from(document.querySelectorAll('${comparisonCards}')).some(card => card.textContent.includes(${JSON.stringify(expectedDates.at(-1))}))`);
    assert.equal(await evaluate(`document.querySelector('${newestCheckbox}').checked`), true);
    await clickText(history, "Vergleich beenden");
    await waitFor(`!document.querySelector('${comparisonGrid}') && !document.querySelector('${newestCheckbox}')`);
    assert.deepEqual(await evaluate(historyDates), expectedDates);
    assert.equal(mutations.length, mutationsBeforeComparison);

    await click(oldestToggle);
    await waitFor(`!!document.querySelector('${historyDetails} [title="Einheit löschen"]')`);
    await evaluate(`(() => {
      const confirm = window.confirm;
      window.confirm = () => true;
      try { document.querySelector('${historyDetails} [title="Einheit löschen"]').click(); }
      finally { window.confirm = confirm; }
    })()`);
    await waitFor(`${historyDates}.length === 6 && !document.querySelector('${historyDetails}')`);
    assert.deepEqual(await evaluate(historyDates), expectedDates.slice(0, -1));
    await clickText(".training-page", "Weniger anzeigen");
    await waitFor(`${historyDates}.length === 5`);
    assert.deepEqual(await evaluate(historyDates), expectedDates.slice(0, 5));
    assert.deepEqual(browserErrors, []);
    console.log(`PASS ${width}px: training calendar, session history, card comparison and spreadsheet view (${widths.visible}/${widths.content}px card comparison visible/total)`);
    await send("Page.navigate", { url: "about:blank" });
  }
} finally {
  await send("Page.navigate", { url: "about:blank" });
  await send("Fetch.disable");
  socket.close();
}
