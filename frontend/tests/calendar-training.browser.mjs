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
  const check = typeof expression === "function" ? expression : () => evaluate(expression);
  while (Date.now() < deadline) {
    if (await check()) return;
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
function field(scope, label, index = 0) {
  return `Array.from(document.querySelectorAll(${JSON.stringify(`${scope} label`)})).filter(el => el.querySelector('span')?.textContent === ${JSON.stringify(label)})[${index}]?.querySelector('input, select')`;
}
async function fill(scope, label, value, index = 0) {
  await evaluate(`(() => {
    const input = ${field(scope, label, index)};
    const prototype = input.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}
async function assertMobileHorizontalFit(scope, selectors, scrollContainer = null) {
  const clipped = await evaluate(`(() => {
    const root = document.querySelector(${JSON.stringify(scope)});
    const viewportWidth = document.documentElement.clientWidth;
    if (!root) return ['missing container'];
    const bounds = root.getBoundingClientRect();
    const problems = [];
    const scrollRegion = ${JSON.stringify(scrollContainer)};
    const viewport = scrollRegion
      ? document.querySelector(scrollRegion).getBoundingClientRect()
      : { left: 0, right: viewportWidth };
    if (document.documentElement.scrollWidth > viewportWidth + 1) problems.push('page overflow');
    if (bounds.left < viewport.left - 1 || bounds.right > viewport.right + 1) problems.push('container outside viewport');
    for (const selector of ${JSON.stringify(selectors)}) {
      const elements = [...root.querySelectorAll(selector)];
      if (!elements.length) problems.push('missing ' + selector);
      for (const element of elements) {
        const rect = element.getBoundingClientRect();
        if (!rect.width || rect.left < bounds.left - 1 || rect.right > bounds.right + 1) {
          problems.push(selector + ': ' + rect.left + ' to ' + rect.right + ' outside ' + bounds.left + ' to ' + bounds.right);
        }
      }
    }
    return problems;
  })()`);
  assert.deepEqual(clipped, [], `${scope} must fit inside the mobile viewport`);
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
      !document.querySelector('.training-upcoming-item .button.primary[disabled]');
  })()`);
}

async function exerciseCatalogIsShared(plans) {
  const sidebar = ".sidebar-master-options";
  const master = ".training-exercise-master";
  const editor = master + " form";
  const assignment = ".training-plan-assignment-form";
  const sessionForm = ".training-session-form";
  const plannedRow = (title) => `Array.from(document.querySelectorAll('.training-subform .training-exercise-row'))
    .find(row => row.querySelector('strong')?.textContent === ${JSON.stringify(title)})`;
  const plannedSetRows = (title) => `Array.from(document.querySelectorAll('${sessionForm} .training-set-group'))
    .find(group => group.querySelector('.training-set-title strong')?.textContent === ${JSON.stringify(title)})
    ?.querySelectorAll('.training-set-row')`;
  const name = "Band-Seitheben";
  const newName = "Seitheben mit Band";
  const definitions = () => request("/training/exercise-definitions?user_id=1");
  const currentPlans = () => request("/training/plans?user_id=1");
  const catalogRow = (name) => `Array.from(document.querySelectorAll('${master} .training-exercise-row'))
    .find(row => row.textContent.includes(${JSON.stringify(name)}))`;
  const analysisRows = (name) => `Array.from(document.querySelectorAll('.training-exercise-analysis .training-history-row'))
    .filter(row => row.querySelector('.training-history-exercise strong')?.textContent === ${JSON.stringify(name)})`;

  if (!(await evaluate(`!!document.querySelector('${sidebar}')`))) {
    await click(".sidebar-master-toggle");
  }
  await clickText(sidebar, "Übungen");
  await waitFor(`!!(${field(editor, "Name")})`);
  await fill(editor, "Name", name);
  await clickText(editor, "Übung anlegen");
  await waitFor(`!!(${catalogRow(name)})`);
  const [definition] = (await definitions()).filter((exercise) => exercise.name === name);
  assert.ok(definition, "The exercise has its own master record");
  assert.equal(definition.user_id, 1);

  await clickText(sidebar, "Trainingspläne");
  await waitFor(`!!(${field(assignment, "Trainingsplan")}) && !!(${field(assignment, "Übung")})`);

  const planEditor = ".training-plan-form";
  await fill(assignment, "Trainingsplan", String(plans[0].id));
  for (const plan of [plans[1], plans[0]]) {
    await fill(assignment, "Übung", String(definition.id));
    await fill(assignment, "Standardsätze", "7");
    const edit = `Array.from(document.querySelectorAll('.training-plan-list .training-plan-item'))
      .find(row => row.querySelector('strong')?.textContent === ${JSON.stringify(plan.name)})
      ?.querySelector('[title="Bearbeiten"]')`;
    await waitFor(`Boolean(${edit})`);
    await evaluate(`(${edit}).click()`);
    await waitFor(`(${field(planEditor, "Planname")})?.value === ${JSON.stringify(plan.name)}`);
    assert.equal(await evaluate(`(${field(assignment, "Trainingsplan")}).value`), String(plan.id));
    assert.deepEqual(
      await evaluate("Array.from(document.querySelectorAll('.training-subform .training-exercise-row strong'), name => name.textContent)"),
      plan.exercises.map((exercise) => exercise.name),
    );
    assert.equal(await evaluate(`(${field(assignment, "Übung")}).value`), "");
    assert.equal(await evaluate(`(${field(assignment, "Standardsätze")}).value`), "3");
  }
  await clickText(planEditor, "Abbrechen");

  const assignedSlots = [];
  for (const [index, plan] of plans.entries()) {
    const defaultSetCount = [4, 2][index];
    await fill(assignment, "Trainingsplan", String(plan.id));
    await waitFor(`Array.from((${field(assignment, "Übung")}).options).some(option => option.value === '${definition.id}')`);
    await fill(assignment, "Übung", String(definition.id));
    await fill(assignment, "Standardsätze", String(defaultSetCount));
    await clickText(assignment, "Übung zuordnen");
    await waitFor(async () => (await currentPlans()).find((item) => item.id === plan.id)?.exercises
      .some((exercise) => exercise.exercise_definition_id === definition.id));
    const updatedPlan = (await currentPlans()).find((item) => item.id === plan.id);
    const assigned = updatedPlan.exercises.find((exercise) => exercise.exercise_definition_id === definition.id);
    assert.equal(assigned.exercise_definition.id, definition.id);
    assert.equal(assigned.name, name);
    assert.equal(assigned.default_set_count, defaultSetCount);
    assert.ok(updatedPlan.exercises.some((exercise) => exercise.id === plan.exercises[0].id),
      "Adding a catalog exercise preserves the existing plan slot");
    assignedSlots.push(assigned);
    await waitFor(`Array.from(document.querySelectorAll('.training-subform .training-exercise-row'))
      .some(row => row.textContent.includes(${JSON.stringify(name)}))`);
  }
  assert.notEqual(assignedSlots[0].id, assignedSlots[1].id);
  assert.equal((await definitions()).filter((exercise) => exercise.name === name).length, 1);

  await clickText(".nav-list", "Training");
  await fill(sessionForm, "Trainingsplan", String(plans[1].id));
  const draftedRows = `(${plannedSetRows(name)})`;
  await waitFor(`${draftedRows}?.length === 2`);
  const draftedReps = `Array.from(${draftedRows}[0].querySelectorAll('label'))
    .find(label => label.querySelector('span')?.textContent === 'Wdh.').querySelector('input')`;
  await evaluate(`(() => {
    const input = ${draftedReps};
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "7");
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await waitFor(`${draftedReps}.value === "7"`);

  await clickText(sidebar, "Trainingspläne");
  const editCount = `(${plannedRow(name)})?.querySelector('[title="Standardsätze bearbeiten"]')`;
  await waitFor(`!!(${editCount})`);
  await evaluate(`(${editCount}).click()`);
  const countForm = ".training-standard-sets-form";
  assert.equal(await evaluate(`(${field(countForm, "Standardsätze")}).value`), "2");
  await fill(countForm, "Standardsätze", "5");
  await clickText(countForm, "Speichern");
  await waitFor(`(${plannedRow(name)})?.textContent.includes("5 Standardsätze") && !document.querySelector('${countForm}')`);

  await clickText(".nav-list", "Training");
  await waitFor(`${draftedRows}?.length === 2 && ${draftedReps}.value === "7"`);
  await fill(sessionForm, "Trainingsplan", String(plans[0].id));
  await waitFor(`${draftedRows}?.length === 4`);
  await fill(sessionForm, "Trainingsplan", String(plans[1].id));
  await waitFor(`${draftedRows}?.length === 5 && ${draftedReps}.value === ""`);

  await clickText(sidebar, "Übungen");
  const edit = `(${catalogRow(name)})?.querySelector('[title="Übung bearbeiten"]')`;
  await waitFor(`!!(${edit})`);
  await evaluate(`(${edit}).click()`);
  await waitFor(`(${field(editor, "Name")})?.value === ${JSON.stringify(name)}`);
  await fill(editor, "Name", newName);
  await clickText(editor, "Änderungen speichern");
  await waitFor(`!!(${catalogRow(newName)})`);
  const renamedPlans = await currentPlans();
  for (const [index, plan] of plans.entries()) {
    const renamed = renamedPlans.find((item) => item.id === plan.id).exercises
      .find((exercise) => exercise.id === assignedSlots[index].id);
    assert.equal(renamed.exercise_definition_id, definition.id);
    assert.equal(renamed.exercise_definition.name, newName);
    assert.equal(renamed.name, newName);
    assert.equal(renamed.default_set_count, [4, 5][index]);
    await request("/training/sessions", "POST", {
      trained_at: `${dateAfter(-30 - index)}T12:00:00`,
      plan_id: plan.id, user_id: 1,
      sets: [{ exercise_id: renamed.id, reps: 10 - index, weight_kg: index === 0 ? 12.5 : 25 }],
    });
  }
  await request("/training/sessions", "POST", {
    trained_at: `${dateAfter(-32)}T12:00:00`,
    plan_id: plans[1].id, user_id: 1,
    sets: [{
      exercise_id: plans[1].exercises[0].id,
      alternative_exercise_definition_id: definition.id,
      reps: 7,
      weight_kg: 15,
    }],
  });

  await clickText(".nav-list", "Training");
  await clickText(".topbar-actions", "Aktualisieren");
  const details = ".training-exercise-analysis";
  await waitFor(`!!document.querySelector('${details} > summary')`);
  if (!(await evaluate(`document.querySelector('${details}').open`))) {
    await click(details + " > summary");
  }
  await waitFor(`(${analysisRows(newName)}).some(row => {
    const text = row.textContent;
    return text.includes('12,5 kg x 10') && text.includes('25 kg x 9')
      && text.includes('15 kg x 7') && text.includes('statt Bankdrücken');
  })`);
  assert.equal(await evaluate(`(${analysisRows(newName)}).length`), 1,
    "Sets logged in both plans appear under the shared exercise");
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
      name: "Oberkörper B – Brust, Rücken und Schultern", user_id: 1,
      exercises: [{ name: "Bankdrücken an der geführten Multipresse", position: 0, default_set_count: 4 }],
    });
    const alternative = "Kurzhanteldrücken";
    const alternativeDefinition = await request("/training/exercise-definitions", "POST", {
      name: alternative, user_id: 1,
    });
    mutations.length = 0;
    browserErrors.length = 0;
    await send("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: width < 760 });
    await send("Page.navigate", { url: frontend });
    await waitFor("document.body?.innerText.includes('Kalendertest')", 120000);
    if (width < 760) {
      const toggle = ".mobile-app-bar .mobile-menu-button";
      await assertMobileHorizontalFit(".mobile-app-bar", [".mobile-app-title", ".mobile-menu-button"]);
      assert.equal(await evaluate(`(() => {
        const title = document.querySelector('.mobile-app-title');
        const menu = document.querySelector(${JSON.stringify(toggle)}).getBoundingClientRect();
        return title.querySelector('strong').textContent === 'NokoTracker'
          && title.getBoundingClientRect().right <= menu.left
          && menu.right >= document.documentElement.clientWidth - 24;
      })()`), true, "The NokoTracker title is left of the menu button at the right edge");
      await click(toggle);
      await waitFor("document.querySelector('.mobile-app-bar button').getAttribute('aria-expanded') === 'true' && Boolean(document.querySelector('.sidebar.open'))");
      await click(toggle);
      await waitFor("document.querySelector('.mobile-app-bar button').getAttribute('aria-expanded') === 'false' && !document.querySelector('.sidebar.open')");
    }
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
    if (width < 760) {
      await assertMobileHorizontalFit(".training-upcoming-item", [".training-occurrence-actions", "button"]);
    }
    const advanceButton = "1 Tag vorverlegen";
    assert.ok(await evaluate(`Array.from(document.querySelectorAll('.training-upcoming-item:nth-child(2) button'))
      .find(button => button.textContent.trim() === ${JSON.stringify(advanceButton)})?.disabled`),
      "A training cannot be moved onto the previous unit in the same series");
    await clickText(".training-upcoming-item:nth-child(3)", advanceButton);
    await scheduleIsReady([[0, planA], [1, planB], [2, planA], [3, planB]]);
    await waitFor("document.querySelector('.training-pause-history')?.textContent.includes('Vorverlegung')");
    const advanced = await request(`/calendar/events/${event.id}`);
    assert.deepEqual(advanced.shifts.map(({ direction, days }) => [direction, days]), [["advance", 1]]);
    assert.deepEqual(starts(advanced), [0, 1, 2, 3, 5, 6].map(dateAfter));

    await clickText(".training-upcoming-item:nth-child(4)", "Skip / 1 Tag Pause");
    await scheduleIsReady([[0, planA], [1, planB], [2, planA], [4, planB]]);
    const movedRestDay = await request(`/calendar/events/${event.id}`);
    assert.deepEqual(movedRestDay.shifts.map(({ direction }) => direction), ["advance", "delay"]);
    assert.deepEqual(starts(movedRestDay), [0, 1, 2, 4, 6, 7].map(dateAfter));
    await clickText(".topbar-actions", "Aktualisieren");
    await scheduleIsReady([[0, planA], [1, planB], [2, planA], [4, planB]]);
    await clickText(".training-pause-history", "Rückgängig");
    await scheduleIsReady([[0, planA], [1, planB], [2, planA], [3, planB]]);
    await clickText(".training-pause-history", "Rückgängig");
    await scheduleIsReady([[0, planA], [1, planB], [3, planA], [4, planB]]);
    assert.deepEqual((await request(`/calendar/events/${event.id}`)).shifts, []);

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
    assert.ok(await evaluate(`(() => {
      const { top } = document.querySelector('.training-session-panel').getBoundingClientRect();
      const headerBottom = document.querySelector('.mobile-app-bar').getBoundingClientRect().bottom;
      return top >= headerBottom && top <= headerBottom + 20;
    })()`), "Starting a training scrolls the session editor below the sticky mobile header");
    const sessionForm = "form.training-session-form";
    const exerciseGroup = sessionForm + " .training-set-group";
    const plannedExercise = planB.exercises[0];
    const alternativeField = field(exerciseGroup, "Alternative Übung");
    const alternativeValue = String(alternativeDefinition.id);
    assert.equal(await evaluate(`${field(sessionForm, "Trainingsplan")}.value`), String(planB.id));
    assert.equal(await evaluate(`${field(sessionForm, "Datum")}.value`), dateAfter(2));
    assert.equal(await evaluate("document.querySelector('.training-set-title strong').textContent"), plannedExercise.name);
    assert.equal(await evaluate(`document.querySelectorAll('${exerciseGroup} .training-set-row').length`), 4);
    if (width < 760) {
      const setControls = [
        ".training-set-title strong",
        'button[title="Übung tauschen"]',
        ".training-set-main-row input",
        ".training-note-toggle",
        'button[title="Satz entfernen"]',
      ];
      await assertMobileHorizontalFit(".training-session-panel", setControls);
      const firstNote = `${exerciseGroup} .training-note-toggle`;
      await click(firstNote);
      await waitFor("Boolean(document.querySelector('.training-set-note input'))");
      await send("Emulation.setDeviceMetricsOverride", { width: 320, height: 1000, deviceScaleFactor: 1, mobile: true });
      await waitFor("window.innerWidth === 320");
      await assertMobileHorizontalFit(".training-session-panel", [...setControls, ".training-set-note input"]);
      await send("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: true });
      await waitFor(`window.innerWidth === ${width}`);
      await click(firstNote);
    }
    await click(`${exerciseGroup} button[title="Übung tauschen"]`);
    await waitFor(`(${alternativeField})?.tagName === "SELECT"`);
    const offeredAlternatives = await evaluate(`Array.from((${alternativeField}).options).filter(option => option.value).map(option => Number(option.value))`);
    assert.deepEqual(offeredAlternatives.sort((first, second) => first - second),
      [planA.exercises[0].exercise_definition_id, alternativeDefinition.id].sort((first, second) => first - second),
      "The swap picker offers catalog exercises and omits the original exercise");
    await fill(exerciseGroup, "Alternative Übung", alternativeValue);
    await click(`${exerciseGroup} button[title="Planübung übernehmen"]`);
    await waitFor(`!(${alternativeField})`);
    assert.equal(await evaluate("document.querySelector('.training-set-title strong').textContent"), plannedExercise.name);

    await click(`${exerciseGroup} button[title="Übung tauschen"]`);
    await waitFor(`!!(${alternativeField})`);
    await fill(exerciseGroup, "Alternative Übung", alternativeValue);
    await fill(sessionForm, "kg", "42.5");
    await fill(sessionForm, "Wdh.", "8");
    await fill(sessionForm, "kg", "45", 1);
    await fill(sessionForm, "Wdh.", "6", 1);

    const draftKey = await evaluate("Object.keys(localStorage).find(key => key.startsWith('heim-erp-training-session-draft-v1:'))");
    const storedDraft = `JSON.parse(localStorage.getItem(${JSON.stringify(draftKey)}))`;
    const draftExerciseId = JSON.stringify(String(plannedExercise.id));
    await waitFor(`${storedDraft}.alternative_exercises?.[${draftExerciseId}] === ${alternativeDefinition.id}`);
    const legacyDraftScript = width < 760
      ? await send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => {
        const draft = ${storedDraft};
        draft.alternative_exercises[${draftExerciseId}] = ${JSON.stringify(alternative)};
        localStorage.setItem(${JSON.stringify(draftKey)}, JSON.stringify(draft));
      })()` })
      : null;
    await send("Page.reload");
    await waitFor("!!document.querySelector('.dashboard-clean-page') && document.body?.innerText.includes('Kalendertest')", 120000);
    if (legacyDraftScript) {
      await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: legacyDraftScript.identifier });
    }
    await clickText(".nav-list", "Training");
    await waitFor(`!!document.querySelector('.training-calendar-link') && (${alternativeField})?.value === ${JSON.stringify(alternativeValue)}`);
    assert.equal(await evaluate(`${field(sessionForm, "Datum")}.value`), dateAfter(2));
    assert.equal(await evaluate(`${field(sessionForm, "kg")}.value`), "42.5");
    assert.equal(await evaluate(`${field(sessionForm, "Wdh.", 1)}.value`), "6");
    await clickText(sessionForm, "Einheit speichern");
    await waitFor("!document.querySelector('.training-calendar-link')");
    await scheduleIsReady([[1, planA], [4, planA], [5, planB], [7, planA]]);
    const sessions = await request("/training/sessions");
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].calendar_event_id, event.id);
    assert.equal(sessions[0].calendar_occurrence_start_at, `${dateAfter(2)}T18:00:00`);
    assert.equal(sessions[0].plan_id, planB.id);
    assert.deepEqual(sessions[0].sets.map((set) => [
      set.exercise_id, set.alternative_exercise_definition_id, set.alternative_exercise_name, set.weight_kg, set.reps,
    ]), [
      [plannedExercise.id, alternativeDefinition.id, alternative, 42.5, 8],
      [plannedExercise.id, alternativeDefinition.id, alternative, 45, 6],
    ]);
    const unchangedPlan = (await request("/training/plans?user_id=1")).find((plan) => plan.id === planB.id);
    assert.deepEqual(unchangedPlan, planB, "Logging an alternative does not modify the training plan");
    const savedCard = "document.querySelector('.training-history-panel .training-history-session')";
    await waitFor(`${savedCard}?.textContent.includes(${JSON.stringify(alternative)})`);
    assert.match(await evaluate(`${savedCard}.textContent`), /Kurzhanteldrücken.*statt Bankdrücken.*42,5 kg.*8 Wdh\..*45 kg.*6 Wdh\./);

    assert.match(await evaluate("document.querySelector('.training-history-panel .panel-header').textContent"), /Trainingsauswertung/);
    assert.equal(await evaluate("document.querySelector('.training-exercise-analysis > summary').textContent"), "Übungsauswertung");
    assert.ok(await evaluate("Boolean(document.querySelector('.training-history-panel').compareDocumentPosition(document.querySelector('.training-exercise-analysis')) & Node.DOCUMENT_POSITION_FOLLOWING)"));
    await click(".training-exercise-analysis > summary");
    const exerciseResult = (name) => `Array.from(document.querySelectorAll('.training-exercise-analysis .training-history-row'))
      .find(row => row.querySelector('.training-history-exercise strong')?.textContent === ${JSON.stringify(name)})`;
    await waitFor(`!!(${exerciseResult(alternative)})`);
    assert.match(await evaluate(`(${exerciseResult(alternative)}).textContent`), /42,5 kg x 8.*statt Bankdrücken.*45 kg x 6.*statt Bankdrücken/);
    const plannedResult = await evaluate(`(${exerciseResult(plannedExercise.name)}).textContent`);
    assert.match(plannedResult, /Letzter Tausch: Kurzhanteldrücken/);
    assert.doesNotMatch(plannedResult, /42,5 kg|45 kg/);

    await clickText(".nav-list", "Kalender");
    await clickText(".calendar-view-switch", "Tag");
    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await waitFor("!!document.querySelector('.selected-day .training-occurrence-actions')");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-plan-label').textContent"), planA.name);
    assert.ok(await evaluate(`Array.from(document.querySelectorAll('.selected-day .training-occurrence-actions button'))
      .some(button => button.textContent.trim() === ${JSON.stringify(advanceButton)} && !button.disabled)`));
    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await waitFor("!!document.querySelector('.selected-day .training-occurrence-completed')");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-plan-label').textContent"), planB.name);
    assert.equal(await evaluate("document.querySelector('.selected-day .training-occurrence-completed').textContent.trim()"), "Absolviert");
    assert.equal(await evaluate("document.querySelector('.selected-day .training-occurrence-completed').getBoundingClientRect().width > 0"), true,
      "Calendar completion must be visible on mobile as well as desktop");
    assert.equal(await evaluate("document.querySelectorAll('.selected-day .training-occurrence-actions button').length"), 0,
      "A completed training offers no start or shift actions");
    assert.equal(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
    await evaluate("document.querySelector('.selected-day').scrollIntoView({block:'start'})");
    await screenshot(`frontend-screenshot-training-rotation-completed-${width}.png`, ".selected-day");
    assert.equal(mutations.filter((item) => item.url.endsWith("/advance") && item.method === "POST").length, 1);
    assert.equal(mutations.filter((item) => item.url.endsWith("/skip") && item.method === "POST").length, 3);
    assert.equal(mutations.filter((item) => item.url.includes("/shifts/") && item.method === "DELETE").length, 3);

    const trainingEntry = ".time-grid-entry.event";
    const deleteOccurrenceLabel = "Nur diesen Termin löschen";
    const deleteOccurrenceButton = `Array.from(document.querySelectorAll('.calendar-sidebar button'))
      .find(button => button.textContent.trim() === ${JSON.stringify(deleteOccurrenceLabel)})`;
    await click(trainingEntry);
    await waitFor(`(${deleteOccurrenceButton})?.disabled === true`);

    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await click(trainingEntry);
    assert.equal(await evaluate("document.querySelector('.selected-day .training-plan-label').textContent"), planA.name);
    const pendingMutations = mutations.length;
    await clickText(".calendar-sidebar", deleteOccurrenceLabel);
    await waitFor(`!document.querySelector('${trainingEntry}') && !document.querySelector('.selected-day .training-plan-label')`);
    const removedStart = `${dateAfter(4)}T18:00:00`;
    assert.deepEqual(mutations.slice(pendingMutations).map(({ method, url, body }) => [method, new URL(url).pathname, body]), [
      ["POST", `/calendar/events/${event.id}/exclusions`, { occurrence_start_at: removedStart }],
    ]);
    const afterDeletion = await request(`/calendar/events/${event.id}`);
    assert.deepEqual(afterDeletion.exclusions.map(({ occurrence_start_at }) => occurrence_start_at), [removedStart]);
    assert.deepEqual(afterDeletion.shifts, shifted.shifts);
    assert.equal(afterDeletion.occurrences_deleted_from, null);
    assert.deepEqual(await request("/training/sessions"), sessions);

    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await waitFor(`document.querySelector('.selected-day .training-plan-label')?.textContent === ${JSON.stringify(planB.name)}`);

    const standaloneTraining = await request("/calendar/events", "POST", {
      title: "Einzeltraining", user_id: 1, training_plan_id: planA.id,
      start_at: `${dateAfter(6)}T18:00:00`, end_at: `${dateAfter(6)}T19:00:00`,
    });
    await clickText(".topbar-actions", "Aktualisieren");
    await click(".calendar-nav button[title='Naechster Zeitraum']");
    await click(trainingEntry);
    await clickText(".calendar-sidebar", deleteOccurrenceLabel);
    await waitFor(`!document.querySelector('${trainingEntry}')`);
    assert.deepEqual((await request("/calendar/events")).map(({ id }) => id), [event.id]);
    assert.ok(mutations.some(({ method, url }) => method === "DELETE" && url.endsWith(`/calendar/events/${standaloneTraining.id}`)));

    await clickText(".nav-list", "Training");
    await scheduleIsReady([[1, planA], [5, planB], [7, planA], [8, planB]]);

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
    const cards = history + " .training-history-session";
    const railSelector = history + " .training-history-grid";
    const cardControls = [".training-history-session-header", 'button[title="Einheit löschen"]', ".training-session-set-list li"];
    const cardDates = "Array.from(document.querySelectorAll('" + cards + " time'), time => time.dateTime)";
    const sheet = history + " .training-spreadsheet";
    const sheetScroll = history + " .training-spreadsheet-scroll";
    const sheetDates = "Array.from(document.querySelectorAll('" + sheet + " .training-sheet-session time'), time => time.dateTime)";
    const newestDates = [2, -3, -7].map(dateAfter);
    const archiveDate = dateAfter(-300);
    const archiveMonth = archiveDate.slice(0, 7);
    const mutationsBeforeFiltering = mutations.length;
    await waitFor(cardDates + ".length === 5");
    assert.deepEqual(await evaluate(cardDates), [2, -3, -7, -14, -21].map(dateAfter));
    assert.equal(await evaluate("document.querySelector('" + history + " input[type=checkbox]') === null"), true);
    if (width < 760) {
      const rail = `document.querySelector(${JSON.stringify(railSelector)})`;
      await assertMobileHorizontalFit(".training-history-panel", [".training-history-filters", ".training-history-grid"]);
      await assertMobileHorizontalFit(cards + ":first-child", cardControls, railSelector);
      assert.ok(await evaluate(`${rail}.scrollWidth > ${rail}.clientWidth`), "More history cards scroll inside their own region");
      await evaluate(`${rail}.scrollLeft = ${rail}.children[1].getBoundingClientRect().left - ${rail}.getBoundingClientRect().left`);
      await waitFor(`${rail}.scrollLeft > 0`);
      await assertMobileHorizontalFit(cards + ":nth-child(2)", cardControls, railSelector);
      await evaluate(`${rail}.scrollLeft = 0`);
    }

    await fill(history, "Anzahl der Einheiten", "3");
    await waitFor(cardDates + ".length === 3");
    assert.deepEqual(await evaluate(cardDates), newestDates);
    await fill(history, "Trainingsplan", String(planB.id));
    await waitFor(cardDates + ".length === 1");
    assert.deepEqual(await evaluate(cardDates), [dateAfter(2)]);
    if (width < 760) await assertMobileHorizontalFit(cards + ":first-child", cardControls, railSelector);
    await clickText(history, "Tabellenansicht");
    await waitFor(sheetDates + ".length === 1");
    assert.deepEqual(await evaluate(sheetDates), [dateAfter(2)]);

    await fill(history, "Trainingsplan", String(planA.id));
    await fill(history, "Zeitraum", "month");
    await fill(history, "Monat", archiveMonth);
    await waitFor(sheetDates + "[0] === " + JSON.stringify(archiveDate));
    assert.deepEqual(await evaluate(sheetDates), [archiveDate]);
    const archiveTable = await evaluate("document.querySelector('" + sheet + "').textContent");
    assert.ok(archiveTable.includes("Notiz zur ersten Einheit"));
    assert.ok(archiveTable.includes("Erster Satz im Verlauf"));

    await fill(history, "Trainingsplan", "");
    await fill(history, "Zeitraum", "recent");
    await waitFor(sheetDates + ".length === 3");
    assert.deepEqual(await evaluate(sheetDates), [...newestDates].reverse());
    const spreadsheet = await evaluate("(() => { const table = document.querySelector('" + sheet + "');"
      + "const dataRows = (scope, selector) => Array.from(scope.querySelectorAll(selector), row => Array.from(row.querySelectorAll('td'), cell => cell.textContent.trim()));"
      + "return Array.from(table.querySelectorAll('.training-sheet-exercise'), row => ({ name: row.querySelector('th').textContent.trim(),"
      + "sets: dataRows(row.parentElement, '.training-sheet-set'), totals: dataRows(row.parentElement, '.training-sheet-total')[0] })); })()");
    assert.deepEqual(spreadsheet.find((row) => row.name === planA.exercises[0].name), {
      name: planA.exercises[0].name,
      sets: [
        ["67,5", "11", "742,5", "65", "9", "585", "—", "—", "—"],
        ["—", "—", "—", "70", "4", "280", "—", "—", "—"],
      ],
      totals: ["742,5", "865", "—"],
    });
    const alternativeRow = spreadsheet.find((row) => row.name.includes(alternative));
    assert.match(alternativeRow?.name ?? "", /statt Bankdrücken/);
    assert.deepEqual(alternativeRow?.sets, [
      ["—", "—", "—", "—", "—", "—", "42,5", "8", "340"],
      ["—", "—", "—", "—", "—", "—", "45", "6", "270"],
    ]);
    assert.deepEqual(alternativeRow?.totals, ["—", "—", "610"]);
    assert.ok(spreadsheet.filter((row) => row !== alternativeRow && row.name.includes(plannedExercise.name))
      .every((row) => row.sets.flat().every((value) => value === "—")));
    const scroll = "document.querySelector('" + sheetScroll + "')";
    assert.ok(await evaluate(scroll + ".getBoundingClientRect().right <= " + (width + 1)));
    assert.ok(await evaluate("document.documentElement.scrollWidth <= " + (width + 1)));
    if (width < 760) {
      await evaluate(scroll + ".scrollLeft = " + scroll + ".scrollWidth");
      await waitFor(scroll + ".scrollLeft > 0");
      await evaluate(scroll + ".scrollLeft = 0");
    }
    await screenshot("frontend-screenshot-training-history-table-" + width + ".png", history);

    await clickText(history, "Kartenansicht");
    await waitFor(cardDates + ".length === 3");
    assert.deepEqual(await evaluate(cardDates), newestDates);
    await fill(history, "Zeitraum", "month");
    await fill(history, "Monat", archiveMonth);
    await waitFor(cardDates + "[0] === " + JSON.stringify(archiveDate));
    assert.deepEqual(await evaluate(cardDates), [archiveDate]);
    const archiveCard = await evaluate("document.querySelector('" + cards + "').textContent");
    assert.match(archiveCard, /67,5 kg.*11 Wdh\..*Erster Satz im Verlauf/);
    assert.equal(mutations.length, mutationsBeforeFiltering);

    await evaluate("(() => { const confirm = window.confirm; window.confirm = () => true; try {"
      + "document.querySelector('" + cards + " [title=\"Einheit löschen\"]').click();"
      + "} finally { window.confirm = confirm; } })()");
    await waitFor("!(" + cardDates + ").includes(" + JSON.stringify(archiveDate) + ")");
    assert.equal((await request("/training/sessions")).length, 6);
    await exerciseCatalogIsShared([planA, planB]);
    assert.deepEqual(browserErrors, []);
    console.log("PASS " + width + "px: calendar training, individual occurrence deletion, plan-specific default set counts, draft preservation, catalog substitutions and history");
    await send("Page.navigate", { url: "about:blank" });
  }
} finally {
  await send("Page.navigate", { url: "about:blank" });
  await send("Fetch.disable");
  socket.close();
}
