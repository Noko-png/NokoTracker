import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

// Reuse the existing isolated database fixture, never the normal backend.
const api = process.env.FOOD_TEST_API_URL ?? "http://127.0.0.1:8015";
const frontend = process.env.FOOD_TEST_FRONTEND_URL ?? "http://127.0.0.1:5175";
const cdp = process.env.FOOD_TEST_CDP_URL ?? "http://127.0.0.1:9225";
async function request(path, method = "GET", body) {
  const response = await fetch(`${api}${path}`, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  assert.ok(response.ok, JSON.stringify(result));
  return result;
}
const pages = await (await fetch(`${cdp}/json/list`)).json();
const page = pages.find((item) => item.type === "page");
assert.ok(page, "Start a dedicated headless Chrome instance for this test");
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});
const pending = new Map();
let sequence = 0;
let rejectInventorySave = false;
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
    message.error ? call.reject(new Error(JSON.stringify(message.error))) : call.resolve(message.result);
  } else if (message.method === "Fetch.requestPaused") {
    const { requestId, request } = message.params;
    if (rejectInventorySave && request.method === "PUT" && request.url.includes("/inventory/")) {
      rejectInventorySave = false;
      void send("Fetch.fulfillRequest", {
        requestId, responseCode: 422,
        responseHeaders: [
          { name: "Content-Type", value: "application/json" },
          { name: "Access-Control-Allow-Origin", value: "*" },
        ],
        body: Buffer.from(JSON.stringify({ detail: "Inventory test validation error" })).toString("base64"),
      });
    } else {
      void send("Fetch.continueRequest", {
        requestId, url: request.url.replace("http://127.0.0.1:8000", api),
      });
    }
  } else if (message.method === "Page.javascriptDialogOpening") {
    void send("Page.handleJavaScriptDialog", { accept: false });
  }
});
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function waitFor(expression) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Not ready: ${expression}\n${await evaluate("document.body.innerText.slice(0, 2000)")}`);
}
async function click(selector) {
  await waitFor(`document.querySelector(${JSON.stringify(selector)}) !== null`);
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
}
function field(scope, label) {
  return `Array.from(document.querySelectorAll(${JSON.stringify(`${scope} label`)})).find(el => el.querySelector('span')?.textContent === ${JSON.stringify(label)}).querySelector('input, select')`;
}
async function setInputValue(expression, value) {
  await evaluate(`(() => {
    const input = ${expression};
    const prototype = input.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}
async function fill(scope, label, value) {
  await setInputValue(field(scope, label), value);
}
async function readField(scope, label) {
  return evaluate(`${field(scope, label)}.value`);
}
async function clickButton(scope, text) {
  const expression = `Array.from(document.querySelectorAll(${JSON.stringify(`${scope} button`)})).find(el => el.textContent.trim() === ${JSON.stringify(text)})`;
  await waitFor(`Boolean(${expression})`);
  await evaluate(`${expression}.click()`);
}
async function tap(x, y) {
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
async function withVirtualKeyboard(test) {
  // A phone keyboard reduces the visual viewport while the layout viewport can stay unchanged.
  const keyboardTop = 300;
  const layoutHeight = await evaluate("document.documentElement.clientHeight");
  assert.ok(layoutHeight > keyboardTop);
  await evaluate(`Object.defineProperty(window.visualViewport, "height", { configurable: true, value: ${keyboardTop} });
    window.visualViewport.dispatchEvent(new Event("resize"))`);
  try {
    await test(keyboardTop);
    assert.equal(await evaluate("document.documentElement.clientHeight"), layoutHeight);
  } finally {
    await evaluate(`delete window.visualViewport.height;
      window.visualViewport.dispatchEvent(new Event("resize"))`);
  }
}
async function chooseSuggestionWithKeyboard(scope, query, name, optionSelector = '[role="option"]') {
  const input = `document.querySelector(${JSON.stringify(`${scope} [data-search-region] input`)})`;
  const option = `Array.from(document.querySelectorAll(${JSON.stringify(`${scope} ${optionSelector}`)}))
    .find(element => element.querySelector('strong')?.textContent === ${JSON.stringify(name)})`;
  await waitFor(`Boolean(${input})`);
  await evaluate(`${input}.focus({ preventScroll: true })`);
  await setInputValue(input, query);
  await waitFor(`Boolean(${option})`);

  await withVirtualKeyboard(async (keyboardTop) => {
    await waitFor(`(() => {
      const suggestion = ${option};
      if (!suggestion) return false;
      const field = ${input}.getBoundingClientRect();
      const result = suggestion.getBoundingClientRect();
      return field.top >= 0 && field.bottom <= ${keyboardTop}
        && result.top >= 0 && result.bottom <= ${keyboardTop}
        && suggestion.contains(document.elementFromPoint(result.left + result.width / 2, result.top + result.height / 2));
    })()`);
    const { x, y } = await evaluate(`(() => {
      const rect = (${option}).getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    await tap(x, y);
    await waitFor(`!(${option})`);
  });
}
async function assertOverlayKeyboardSearch() {
  const input = "document.querySelector('.shopping-add-form [role=combobox]')";
  const results = "document.querySelector('.shopping-add-form [role=listbox]')";
  const keyboardTop = 450;
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  try {
    await waitFor("navigator.maxTouchPoints === 1");
    await click('[title="Einkaufsliste"]');
    await waitFor(`Boolean(${input})`);
    await evaluate(`${input}.focus({ preventScroll: true })`);
    await waitFor(`Boolean(${results})`);
    await evaluate(`${input}.scrollIntoView({ block: "center" }); window.scrollBy(0, -90)`);
    const fieldTopBeforeTyping = await evaluate(`${input}.getBoundingClientRect().top`);
    assert.ok(fieldTopBeforeTyping >= keyboardTop, "The overlay must initially cover the shopping search field");
    const viewportHeight = await evaluate("window.visualViewport.height");

    // Cover the bottom of the screen without dispatching a viewport resize.
    await evaluate(`(() => {
      const keyboard = document.createElement("div");
      keyboard.id = "test-keyboard-overlay";
      keyboard.setAttribute("aria-hidden", "true");
      keyboard.style.cssText = "position:fixed;inset:${keyboardTop}px 0 0;z-index:1000;background:#222";
      document.body.append(keyboard);
    })()`);
    await send("Input.insertText", { text: "Scrolltest" });
    await waitFor(`(() => {
      const list = ${results};
      const field = ${input}.getBoundingClientRect();
      const header = document.querySelector(".mobile-app-bar").getBoundingClientRect();
      return list?.querySelectorAll("[role=option]").length === 8
        && field.top < ${fieldTopBeforeTyping}
        && field.top >= header.bottom
        && list.getBoundingClientRect().bottom <= ${keyboardTop}
        && list.scrollHeight > list.clientHeight;
    })()`);
    assert.equal(await evaluate("window.visualViewport.height"), viewportHeight);

    await evaluate(`${results}.scrollTop = ${results}.scrollHeight`);
    const { x, y } = await evaluate(`(() => {
      const result = Array.from(${results}.querySelectorAll("[role=option]"))
        .find(option => option.querySelector("strong").textContent === "Scrolltest 8");
      const rect = result.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      if (!result.contains(document.elementFromPoint(x, y))) throw new Error("Last suggestion is covered");
      return { x, y };
    })()`);
    await tap(x, y);
    await waitFor(`!(${results}) && ${input}.value === "Scrolltest 8"`);

    await click('[title="Kalorientracker"]');
    await click(".nutrition-hour-add");
    const trackerInput = "document.querySelector('.nutrition-sheet-search input')";
    const trackerResults = "document.querySelector('.nutrition-search-region .nutrition-pick-list')";
    await waitFor(`document.activeElement === ${trackerInput}`);
    await send("Input.insertText", { text: "Scrolltest" });
    await waitFor(`(() => {
      const field = ${trackerInput}.getBoundingClientRect();
      const list = ${trackerResults};
      return list.children.length === 8 && field.top >= 0
        && list.getBoundingClientRect().bottom <= ${keyboardTop}
        && list.scrollHeight > list.clientHeight;
    })()`);
    assert.equal(await evaluate("window.visualViewport.height"), viewportHeight);
  } finally {
    await evaluate('document.querySelector("#test-keyboard-overlay")?.remove()');
    await send("Emulation.setTouchEmulationEnabled", { enabled: false });
  }
}
async function assertIngressKeyboardViewport() {
  const frame = "document.querySelector('#ingress-test-frame')";
  const inside = (selector) => `${frame}.contentDocument?.querySelector(${JSON.stringify(selector)})`;
  const tracker = inside('[title="Kalorientracker"]');
  const add = inside(".nutrition-hour-add");
  const result = inside(".nutrition-pick-item");
  await evaluate(`(() => {
    const iframe = document.createElement("iframe");
    iframe.id = "ingress-test-frame";
    iframe.src = ${JSON.stringify(frontend)};
    iframe.style.cssText = "position:fixed;inset:44px 0 0;width:100%;height:calc(100% - 44px);padding-top:8px;border:0;z-index:100";
    document.body.append(iframe);
  })()`);
  try {
    await waitFor(`Boolean(${tracker}) && !${inside(".loading-bar")}`);
    await evaluate(`${tracker}.click()`);
    await waitFor(`Boolean(${add})`);
    await evaluate(`${add}.click()`);
    await waitFor(`Boolean(${result})`);
    const frameViewportHeight = await evaluate(`${frame}.contentWindow.visualViewport.height`);
    await withVirtualKeyboard(async (keyboardTop) => {
      const availableHeight = keyboardTop - 44 - 8;
      await waitFor(`(() => {
        const root = ${frame}.contentDocument.documentElement;
        const field = ${inside(".nutrition-sheet-search input")}.getBoundingClientRect();
        const option = ${result}.getBoundingClientRect();
        return root.style.getPropertyValue("--search-viewport-height") === "${availableHeight}px"
          && field.top >= 0 && option.top >= 0 && option.bottom <= ${availableHeight};
      })()`);
      assert.equal(await evaluate(`${frame}.contentWindow.visualViewport.height`), frameViewportHeight);
    });
  } finally {
    await evaluate(`${frame}.remove()`);
  }
}
async function wheel(x, y, deltaY) {
  await send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY });
  await send("Runtime.evaluate", {
    expression: "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
    awaitPromise: true,
  });
}
async function assertNutritionHeaderPinned() {
  const gap = `(() => {
    const appBar = document.querySelector('.mobile-app-bar').getBoundingClientRect();
    const trackerHeader = document.querySelector('.nutrition-log-header').getBoundingClientRect();
    return trackerHeader.top - appBar.bottom;
  })()`;
  await evaluate("window.scrollTo(0, 0)");
  assert.ok(Math.abs(await evaluate(gap)) <= 1, "The tracker header must start directly under the app bar");

  await wheel(160, 410, 390);
  await waitFor("window.scrollY > 100");
  assert.ok(Math.abs(await evaluate(gap)) <= 1, "Both headers must stay together when the timeline scrolls");
}

async function assertNutritionSheetScroll() {
  const sheet = "document.querySelector('.nutrition-add-sheet')";
  const backgroundTop = "document.querySelector('.nutrition-log-shell').getBoundingClientRect().top";
  await waitFor("document.querySelector('.nutrition-hour-add') !== null");
  await evaluate("window.scrollTo(0, 160)");
  const scrollBeforeOpen = await evaluate("window.scrollY");
  assert.ok(scrollBeforeOpen > 0);
  const topBeforeOpen = await evaluate(backgroundTop);

  await click(".nutrition-hour-add");
  await waitFor(`${sheet}?.scrollHeight > ${sheet}?.clientHeight`);
  await waitFor("document.elementFromPoint(4, 4)?.matches('.nutrition-sheet-backdrop')");
  await wheel(4, 4, 300);
  assert.equal(await evaluate(backgroundTop), topBeforeOpen, "Wheel over the backdrop must leave the page at its original position");

  const { x, y } = await evaluate(`(() => {
    const rect = ${sheet}.getBoundingClientRect();
    return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.bottom - 32) };
  })()`);
  const start = await evaluate(`${sheet}.scrollTop`);
  await wheel(x, y, 1200);
  await waitFor(`${sheet}.scrollTop > ${start}`);
  await wheel(x, y, 1200);
  assert.equal(await evaluate(backgroundTop), topBeforeOpen, "Wheel over the sheet's end must leave the page in place");

  await click('.nutrition-sheet-top button[aria-label="Menü einklappen"]');
  await waitFor(`!${sheet}`);
  assert.equal(await evaluate("window.scrollY"), scrollBeforeOpen, "Closing must restore the page scroll position");
  await wheel(x, y, 300);
  await waitFor(`window.scrollY > ${scrollBeforeOpen}`);
}

async function assertNutritionScannerAndDayNavigation(gramUnit, width) {
  const today = await evaluate("new Date().toLocaleDateString('sv-SE')");
  const food = await request("/foods", "POST", {
    name: "Eintrag zum Verschieben", product_unit_id: gramUnit.id, calories_per_100g: 100,
  });
  const stock = await request("/inventory", "POST", {
    name: food.name, food_id: food.id, product_unit_id: gramUnit.id, quantity: 250,
  });
  const meal = await request("/meals/logs", "POST", {
    food_id: food.id, user_id: 1, quantity: 21.123, unit: "g", notes: "Eintragsnotiz",
    eaten_at: `${today}T10:15:27`, deduct_inventory: true, booking_key: "move-tracker-test",
  });
  const bookedStock = await request(`/inventory/${stock.id}`);
  const entry = `Array.from(document.querySelectorAll('.nutrition-time-entry-main')).find(button => button.querySelector('strong')?.textContent === ${JSON.stringify(food.name)})`;
  const sheet = ".nutrition-add-sheet";
  const scanButton = `${sheet} [aria-label="Barcode scannen"]`;
  const dateInput = `${sheet} input[type=date]`;
  const targetDate = "2024-01-01";
  const selection = ".nutrition-selection-actions";
  const transfer = ".nutrition-transfer-sheet";

  await click('[title="Kalorientracker"]');
  await clickButton(".topbar-actions", "Aktualisieren");
  await waitFor(`Boolean(${entry})`);
  assert.equal(await evaluate(`(${entry}).closest("article").draggable`), false);
  await evaluate(`(${entry}).click()`);
  await clickButton(selection, "Ändern");
  await waitFor(`document.querySelector('${dateInput}')?.value === ${JSON.stringify(today)}`);
  await setInputValue(`document.querySelector('${dateInput}')`, targetDate);
  await evaluate(`(() => {
    window.nokoTestCameraRequests = 0;
    window.BarcodeDetector = class {};
    navigator.mediaDevices.getUserMedia = async () => {
      window.nokoTestCameraRequests += 1;
      throw new DOMException('Test camera denied', 'NotAllowedError');
    };
  })()`);
  await click(scanButton);
  await waitFor("window.nokoTestCameraRequests === 1 && Boolean(document.querySelector('.nutrition-scanner-form'))");
  await click('.nutrition-scanner-header [aria-label="Zurück"]');
  await waitFor(`document.querySelector('${dateInput}')?.value === '${targetDate}'`);
  assert.equal(await evaluate("document.querySelector('.nutrition-detail-panel textarea').value"), "Eintragsnotiz");
  await click(`${sheet} .nutrition-detail-actions button[type=submit]`);
  const dayHeading = "document.querySelector('.nutrition-log-nav h2')?.textContent";
  await waitFor(`${dayHeading} === '01.01.2024' && Boolean(${entry}) && !document.querySelector('${sheet}')`);
  const moved = await request(`/meals/logs/${meal.id}`);
  assert.equal(moved.eaten_at, `${targetDate}T10:15:27`);
  for (const field of ["food_id", "quantity", "unit", "notes", "inventory_deducted_at"]) {
    assert.equal(moved[field], meal[field], field);
  }
  assert.equal((await request(`/inventory/${stock.id}`)).quantity, bookedStock.quantity);

  if (width < 760) {
    const recipe = await request("/recipes", "POST", { name: "Gericht zum Wischen", servings: 1 });
    const recipeLog = await request("/meals/logs", "POST", {
      user_id: 1, recipe_id: recipe.id, quantity: 1, unit: "serving", eaten_at: `${targetDate}T11:00:00`,
      meal_source: "mealprep", planned_inventory_deduction: true,
    });
    await clickButton(".topbar-actions", "Aktualisieren");
    const recipeRow = `[data-meal-log-id="${recipeLog.id}"]`;
    await waitFor(`Boolean(document.querySelector(${JSON.stringify(recipeRow)}))`);
    await click(`${recipeRow} .nutrition-time-entry-main`);
    await waitFor(`Boolean(document.querySelector('${selection}'))`);
    assert.ok(await evaluate(`Boolean(document.querySelector(${JSON.stringify(recipeRow + ' [title="Bestand buchen"]')}))`));
    await click(`${selection} [aria-label="Auswahl aufheben"]`);
    await evaluate("window.scrollTo(0, 0)");
    const y = await evaluate("Math.round(document.querySelector('.nutrition-log-nav h2').getBoundingClientRect().top + 8)");
    async function swipe(from, to) {
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
      await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] });
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    try {
      await swipe({ x: 90, y }, { x: 295, y });
      await waitFor(`${dayHeading} === '31.12.2023' && !(${entry})`);
      await swipe({ x: 295, y }, { x: 90, y });
      await waitFor(`${dayHeading} === '01.01.2024' && Boolean(${entry})`);
      await waitFor("!document.querySelector('.loading-bar')");

      const recipeEntry = `document.querySelector(${JSON.stringify(recipeRow + " .nutrition-time-entry-main")})`;
      await evaluate(`${recipeEntry}.scrollIntoView({ block: "center", behavior: "instant" })`);
      await send("Runtime.evaluate", {
        expression: "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
        awaitPromise: true,
      });
      const from = await evaluate(`(() => {
        const bounds = ${recipeEntry}.getBoundingClientRect();
        const x = bounds.left + 18;
        const y = bounds.top + bounds.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (!${recipeEntry}.contains(hit)) {
          throw new Error("Recipe entry covered at " + x + ", " + y + ": " + hit?.tagName + "." + hit?.className);
        }
        return { x, y };
      })()`);
      const to = { x: from.x + 120, y: from.y };
      const trash = `document.querySelector(${JSON.stringify(recipeRow + " .nutrition-swipe-delete")})`;
      await swipe(from, to);
      await waitFor(`Boolean(${trash})`);
      assert.equal(await evaluate(dayHeading), "01.01.2024");
      assert.equal(await evaluate(`Boolean(document.querySelector('${sheet}'))`), false);
      assert.equal((await request(`/meals/logs/${recipeLog.id}`)).recipe_id, recipe.id);

      await swipe(to, from);
      await waitFor(`!${trash}`);
      assert.equal(await evaluate(dayHeading), "01.01.2024");
      await swipe(from, to);
      await waitFor(`Boolean(${trash})`);
      await waitFor(`(() => {
        const bounds = ${trash}.getBoundingClientRect();
        return ${trash}.contains(document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2));
      })()`);
      const trashCenter = await evaluate(`(() => {
        const bounds = ${trash}.getBoundingClientRect();
        return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
      })()`);
      await tap(trashCenter.x, trashCenter.y);
      await waitFor(`!document.querySelector(${JSON.stringify(recipeRow)})`);
      assert.equal((await fetch(`${api}/meals/logs/${recipeLog.id}`)).status, 404);
      assert.equal((await request(`/recipes/${recipe.id}`)).name, recipe.name);
      assert.equal((await request(`/meals/logs/${meal.id}`)).food_id, food.id);
      await evaluate("window.scrollTo(0, 0)");
      await swipe({ x: 195, y: y + 230 }, { x: 200, y: y + 65 });
      await waitFor("window.scrollY > 0");
      assert.equal(await evaluate(dayHeading), "01.01.2024");
      console.log("PASS mobile tracker: swipe reveals delete, only tapping the trash removes the selected log");
    } finally {
      await send("Emulation.setTouchEmulationEnabled", { enabled: false });
    }
  }

  const footerScanCenter = width < 760 ? await evaluate(`(() => {
    const bounds = document.querySelector(".nutrition-search-actions .nutrition-barcode-pill").getBoundingClientRect();
    return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
  })()`) : null;
  await click(".nutrition-hour-add");
  if (footerScanCenter) {
    const { x, y } = footerScanCenter;
    await waitFor("Boolean(document.querySelector('.nutrition-sheet-search'))");
    assert.ok(
      await evaluate(`Boolean(document.elementFromPoint(${x}, ${y})?.closest('.nutrition-sheet-backdrop > .nutrition-barcode-pill'))`),
      "The bottom-right scanner must be inside the open dialog and receive the tap",
    );
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    try {
      await tap(x, y);
      await waitFor("Boolean(document.querySelector('.nutrition-add-sheet.scanner-open'))");
    } finally {
      await send("Emulation.setTouchEmulationEnabled", { enabled: false });
    }
  } else {
    await click(scanButton);
  }
  await waitFor("window.nokoTestCameraRequests === 2 && Boolean(document.querySelector('.nutrition-scanner-form'))");
  await fill(".nutrition-scanner-form", "EAN-Code", "0012345678905");
  await click(".nutrition-scanner-form button[type=submit]");
  await waitFor("document.querySelector('.nutrition-back-button')?.textContent.includes('EAN Testdrink')");
  await click(`${sheet} [aria-label="Menü schließen"]`);

  await evaluate(`(${entry}).click()`);
  await clickButton(selection, "Kopieren");
  await fill(transfer, "Zieldatum", "2024-01-02");
  await fill(transfer, "Uhrzeit", "05:45");
  await clickButton(transfer, "Kopieren");
  await waitFor(`${dayHeading} === '02.01.2024' && Boolean(${entry}) && !document.querySelector('${transfer}')`);
  const copyId = Number(await evaluate(`(${entry}).closest('[data-meal-log-id]').dataset.mealLogId`));
  assert.notEqual(copyId, meal.id);
  const copy = await request(`/meals/logs/${copyId}`);
  assert.equal(copy.eaten_at, "2024-01-02T05:45:00");
  assert.equal(copy.inventory_deducted_at, null);
  for (const field of ["food_id", "quantity", "unit", "notes"]) assert.equal(copy[field], meal[field], field);
  assert.equal((await request(`/meals/logs/${meal.id}`)).eaten_at, `${targetDate}T10:15:27`);
  assert.equal((await request(`/inventory/${stock.id}`)).quantity, bookedStock.quantity);

  await evaluate(`(${entry}).click()`);
  await clickButton(selection, "Verschieben");
  await fill(transfer, "Zieldatum", "2024-01-04");
  await fill(transfer, "Uhrzeit", "23:30");
  await clickButton(transfer, "Verschieben");
  await waitFor(`${dayHeading} === '04.01.2024' && Boolean(${entry}) && !document.querySelector('${transfer}')`);
  assert.equal((await request(`/meals/logs/${copyId}`)).eaten_at, "2024-01-04T23:30:00");
  assert.equal((await request(`/inventory/${stock.id}`)).quantity, bookedStock.quantity);
  console.log(`PASS ${width}px tracker selection: edit, copy and move across dates without changing stock`);
}

async function screenshot(name) {
  if (!process.env.FOOD_TEST_SCREENSHOTS) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(process.env.FOOD_TEST_SCREENSHOTS, name), Buffer.from(data, 'base64'));
}
const foodForm = ".food-editor-modal form";
const stockForm = ".inventory-edit-modal form";
const daysLabel = "Haltbarkeit bis Ablauf (Tage)";
const fiberLabel = "Ballaststoffe (g / 100 g)";
const sugarLabel = "Zucker (g / 100 g)";
const caffeineLabel = "Koffein (mg / 100 g, optional)";
async function assertStockFoodRestrictions(expectedUnits = ["g", "Packung"]) {
  const units = await evaluate(`Array.from((${field(stockForm, "Einheit")}).options).map(option => option.value).filter(Boolean)`);
  assert.deepEqual(units, expectedUnits);
  const editableFoodFields = await evaluate(`Array.from(document.querySelectorAll('${stockForm} label'))
    .filter(label => ['Kalorien / 100g', 'Protein / 100g', 'Fett / 100g', 'Kohlenhydrate / 100g', 'Umrechnungseinheit']
      .includes(label.querySelector('span')?.textContent))
    .filter(label => label.querySelector('input, select, textarea')).length`);
  assert.equal(editableFoodFields, 0);
}

async function assertFoodPortionConversion(kilogram) {
  const rice = await request("/foods", "POST", {
    name: "Reis mit Portionsumrechnung",
    product_unit_id: kilogram.id,
    serving_size: 1000,
    serving_unit: "g",
    calories_per_100g: 350,
    expiry_days: 7,
  });
  if (!await evaluate("Boolean(document.querySelector('.sidebar-master-options'))")) {
    await click('[title="Stammdaten verwalten"]');
  }
  await clickButton(".sidebar-master-options", "Lebensmittel");
  await clickButton(".topbar-actions", "Aktualisieren");
  await waitFor("!document.querySelector('.loading-bar')");

  const riceRow = `Array.from(document.querySelectorAll('.food-master-view tbody tr'))
    .find(row => row.querySelector('.food-name-with-emoji')?.textContent.includes(${JSON.stringify(rice.name)}))`;
  const editRice = `(${riceRow})?.querySelector('[title="Lebensmittel bearbeiten"]')`;
  await waitFor(`Boolean(${editRice})`);
  await evaluate(`(${editRice}).click()`);
  await click(`${foodForm} [title="Umrechnung hinzufügen"]`);
  const conversion = `${foodForm} .food-conversion-row`;
  await fill(conversion, "Ausgangseinheit", "Portion");
  await fill(conversion, "Menge", "70");
  await fill(conversion, "Zieleinheit", "g");
  await click(`${foodForm} [title="Umrechnung hinzufügen"]`);
  const secondConversion = `${conversion}:last-child`;
  await fill(secondConversion, "Ausgangseinheit", "Schale");
  await fill(secondConversion, "Menge", "0.07");
  await fill(secondConversion, "Zieleinheit", "kg");
  await click(`${foodForm} button[type=submit]`);
  await waitFor(`!document.querySelector('${foodForm}')`);

  const updatedRice = await request(`/foods/${rice.id}`);
  assert.equal(updatedRice.product_unit_id, kilogram.id);
  assert.equal(updatedRice.serving_size, 1000);
  assert.equal(updatedRice.serving_unit, "g");
  assert.deepEqual(updatedRice.conversions.map(({ unit, quantity, target_unit }) => ({ unit, quantity, target_unit })), [
    { unit: "Portion", quantity: 70, target_unit: "g" },
    { unit: "Schale", quantity: 0.07, target_unit: "kg" },
  ]);
  await waitFor(`(${riceRow})?.cells[4].textContent.trim() === '1 kg = 1000 g'`);
  await evaluate(`(${editRice}).click()`);
  assert.equal(await readField(conversion, "Ausgangseinheit"), "Portion");
  assert.equal(await readField(conversion, "Menge"), "70");
  assert.equal(await readField(conversion, "Zieleinheit"), "g");
  await click('.food-editor-modal [title="Schliessen"]');

  await click('[title="Bestandsübersicht"]');
  await clickButton(".inventory-overview-header", "Bestand hinzufügen");
  await fill(stockForm, "Lebensmittel", rice.name);
  await waitFor(`(${field(stockForm, "Einheit")}).value === 'kg'`);
  await assertStockFoodRestrictions(["kg", "g", "Portion", "Schale"]);
  await fill(stockForm, "Einheit", "Portion");
  await fill(stockForm, "Menge", "2");
  await click(`${stockForm} button[type=submit]`);
  await waitFor(`!document.querySelector('${stockForm}')`);
  const rows = (await request("/inventory")).filter(row => row.food_id === rice.id);
  assert.equal(rows.length, 1);
  const [stock] = rows;
  assert.equal(stock.unit, "kg");
  assert.equal(stock.quantity, 0.14);

  const shoppingPortions = await request("/shopping-list", "POST", {
    name: rice.name, food_id: rice.id, quantity: 2, unit: "Portion",
  });
  await request("/shopping-list", "POST", {
    name: rice.name, food_id: rice.id, quantity: 250, unit: "g",
  });
  await request("/shopping-list", "POST", {
    name: rice.name, food_id: rice.id, quantity: 4, unit: "Testlöffel",
  });
  const shoppingText = await request("/shopping-list", "POST", {
    name: "Freie Portionsangabe", quantity: 2, unit: "Portion",
  });
  await click('[title="Einkaufsliste"]');
  await clickButton(".topbar-actions", "Aktualisieren");
  const shoppingRow = (name, amount) => `Array.from(document.querySelectorAll('.shopping-item'))
    .find(row => row.querySelector('strong')?.textContent === ${JSON.stringify(name)}
      && row.textContent.includes(${JSON.stringify(amount)}))`;
  const convertedWeight = (amount) => `(${shoppingRow(rice.name, amount)})?.querySelector('.shopping-gram-equivalent')?.textContent`;
  await waitFor(`${convertedWeight("2 Portion")}?.includes('140 g')`);
  const increasePortions = `(${shoppingRow(rice.name, "2 Portion")})?.querySelector('[title="Menge erhoehen"]')`;
  await evaluate(`(${increasePortions}).click()`);
  await waitFor(`${convertedWeight("3 Portion")}?.includes('210 g')`);
  const increased = (await request("/shopping-list")).find(item => item.id === shoppingPortions.id);
  assert.equal(increased.quantity, 3);
  assert.equal(increased.unit, "Portion");
  for (const [name, amount] of [[rice.name, "250 g"], [rice.name, "4 Testlöffel"], [shoppingText.name, "2 Portion"]]) {
    const row = `(${shoppingRow(name, amount)})`;
    await waitFor(`Boolean(${row})`);
    assert.equal(await evaluate(`Boolean(${row}.querySelector('.shopping-gram-equivalent'))`), false);
  }

  await click('[title="Gerichte"]');
  await clickButton(".recipes-page .section-header", "Gericht erstellen");
  await click('[title="Zutat hinzufügen"]');
  const ingredientForm = ".recipe-builder-add-ingredient";
  await fill(ingredientForm, "Lebensmittel", rice.name);
  const ingredientUnits = await evaluate(`Array.from((${field(ingredientForm, "Einheit")}).options, option => option.value).filter(Boolean)`);
  assert.deepEqual(ingredientUnits, ["kg", "g", "Portion", "Schale"]);
  await fill(ingredientForm, "Einheit", "Portion");
  await fill(ingredientForm, "Menge", "1");
  await click(`${ingredientForm} button[type=submit]`);
  await setInputValue("document.querySelector('input[aria-label=Portionsanzahl]')", "1");
  await waitFor("document.querySelector('.recipe-builder-nutrition-card > span')?.textContent.trim() === '245 kcal pro Portion'");

  await click('[title="Kalorientracker"]');
  await click(".nutrition-hour-add");
  const trackerSearch = "document.querySelector('.nutrition-sheet-search input')";
  await waitFor(`Boolean(${trackerSearch})`);
  await setInputValue(trackerSearch, rice.name);
  const trackerResult = `Array.from(document.querySelectorAll('.nutrition-pick-item'))
    .find(button => button.querySelector('strong')?.textContent === ${JSON.stringify(rice.name)})`;
  await waitFor(`Boolean(${trackerResult})`);
  await evaluate(`(${trackerResult}).click()`);
  const trackerQuantity = "document.querySelector('.nutrition-quantity-box input')";
  const displayedConversion = "document.querySelector('.nutrition-quantity-conversion')";
  await clickButton(".nutrition-unit-row", "Portion");
  await waitFor(`${displayedConversion}?.textContent.trim() === 'Entspricht 70 g'`);
  await setInputValue(trackerQuantity, "2");
  await waitFor(`${displayedConversion}?.textContent.trim() === 'Entspricht 140 g'`);
  await clickButton(".nutrition-unit-row", "Schale");
  await waitFor(`${displayedConversion}?.textContent.trim() === 'Entspricht 140 g'`);
  await clickButton(".nutrition-unit-row", "g");
  await waitFor(`!${displayedConversion}`);
}

const recipeSpiceFields = "Array.from(document.querySelectorAll('.recipe-builder-spice-row input'), input => input.value)";
const recipeSpiceInput = (index) => `document.querySelector('.recipe-builder-spices input[aria-label="Gewürz ${index}"]')`;

async function addRecipeSpice(value) {
  const index = await evaluate(`${recipeSpiceFields}.length + 1`);
  await click('.recipe-builder-spices [title="Gewürz hinzufügen"]');
  const input = recipeSpiceInput(index);
  await waitFor(`Boolean(${input})`);
  await setInputValue(input, value);
}

async function assertRecipeDuplicationAndTimeFilter(foodId, width) {
  const source = await request("/recipes", "POST", {
    name: "Gemüsepfanne mit Zeitangabe",
    description: "Gemüse für zwei Portionen",
    instructions: "Das Gemüse schneiden.\n\nIn der Pfanne anbraten.",
    servings: 2,
    prep_time_minutes: 10,
    cook_time_minutes: 18,
    tags: ["Pfannengerichte", "Schnell"],
    spices: ["1 TL Paprikapulver", "Salz nach Geschmack"],
    ingredients: [{ food_id: foodId, quantity: 150, unit: "g", notes: "Fein schneiden" }],
  });
  const slower = await request("/recipes", "POST", {
    name: "Ofengericht mit Zeitangabe", servings: 3, prep_time_minutes: 30, cook_time_minutes: 30,
    tags: ["Pfannengerichte"],
    ingredients: [{ food_id: foodId, quantity: 450, unit: "g" }],
  });
  const unknown = await request("/recipes", "POST", {
    name: "Suppe ohne Zeitangabe", servings: 2, tags: ["Schnell"],
  });
  const zero = await request("/recipes", "POST", {
    name: "Kaltes Gericht mit Zeitangabe", servings: 2, prep_time_minutes: 0, cook_time_minutes: 0,
    tags: ["Pfannengerichte", "Schnell"],
  });
  const highCalorie = await request("/recipes", "POST", {
    name: "Gericht über 1.000 kcal", servings: 1,
    ingredients: [{ food_id: foodId, quantity: 1000, unit: "g" }],
  });
  const names = [source.name, slower.name, unknown.name, zero.name, highCalorie.name];
  const cards = "Array.from(document.querySelectorAll('.recipe-card .recipe-title-with-emoji > span:last-child'), title => title.textContent.trim())";
  const fixtures = `${cards}.filter(name => ${JSON.stringify(names)}.includes(name)).sort()`;

  await click('.nutrition-sheet-top button[aria-label="Menü einklappen"]');
  await click('[title="Gerichte"]');
  if (await evaluate("Boolean(document.querySelector('.recipe-builder-page'))")) {
    await clickButton(".recipe-builder-footer", "Abbrechen");
  }
  await clickButton(".topbar-actions", "Aktualisieren");
  await waitFor(`${fixtures}.length === ${names.length}`);

  const durationLabel = "Max. Gesamtdauer";
  const preparationLabel = "Max. Vorbereitungszeit";
  const caloriesMinLabel = "Minimale Kalorien pro Portion";
  const caloriesMaxLabel = "Maximale Kalorien pro Portion";
  const slider = (label) => `document.querySelector(${JSON.stringify(`input[type="range"][aria-label="${label}"]`)})`;
  const setLimit = (label, value) => setInputValue(slider(label), String(value));
  const handle = (label) => `document.querySelector(${JSON.stringify(`[role="slider"][aria-label="${label}"]`)})`;
  const calorieValue = (label) => `Number(${handle(label)}.getAttribute('aria-valuenow'))`;
  const calorieRange = `[${calorieValue(caloriesMinLabel)}, ${calorieValue(caloriesMaxLabel)}]`;
  const expectCalorieRange = (minimum, maximum, tolerance = 0) => waitFor(
    `Math.abs(${calorieValue(caloriesMinLabel)} - ${minimum}) <= ${tolerance} &&
      Math.abs(${calorieValue(caloriesMaxLabel)} - ${maximum}) <= ${tolerance}`,
  );
  const expectRecipes = (expected) => waitFor(`JSON.stringify(${fixtures}) === ${JSON.stringify(JSON.stringify(expected.toSorted()))}`);
  const resetFilters = () => clickButton(".recipes-page", "Filter zurücksetzen");
  const toggleTag = (tag) => clickButton(".recipe-tag-options", tag);

  async function dragCalories(start, end, fromHandle = null) {
    const track = "document.querySelector('.recipe-calorie-track')";
    await evaluate(`${track}.scrollIntoView({ block: 'center' })`);
    const { left, trackWidth, centerY, centerX } = await evaluate(`(() => {
      const bounds = ${track}.getBoundingClientRect();
      const handleBounds = ${fromHandle ? `${handle(fromHandle)}.getBoundingClientRect()` : "null"};
      return {
        left: bounds.left, trackWidth: bounds.width, centerY: bounds.top + bounds.height / 2,
        centerX: handleBounds ? handleBounds.left + handleBounds.width / 2 : null,
      };
    })()`);
    const from = { x: centerX ?? left + start / 1000 * trackWidth, y: centerY };
    const to = { x: left + end / 1000 * trackWidth, y: centerY };

    if (width < 760) {
      await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
      try {
        await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
        await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] });
        await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } finally {
        await send("Emulation.setTouchEmulationEnabled", { enabled: false });
      }
    } else {
      await send("Input.dispatchMouseEvent", { type: "mousePressed", ...from, button: "left", buttons: 1, clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...to, button: "left", buttons: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...to, button: "left", buttons: 0, clickCount: 1 });
    }

    return Math.ceil(1000 / trackWidth) + 1;
  }

  async function pressCalorieKey(label, key, shift = false) {
    await evaluate(`${handle(label)}.focus({ preventScroll: true })`);
    const keyCode = { Home: 36, End: 35, ArrowLeft: 37, ArrowRight: 39 }[key];
    const details = { key, code: key, windowsVirtualKeyCode: keyCode, modifiers: shift ? 8 : 0 };
    await send("Input.dispatchKeyEvent", { ...details, type: "rawKeyDown" });
    await send("Input.dispatchKeyEvent", { ...details, type: "keyUp" });
  }

  async function setCalorieWithKeyboard(label, target) {
    const current = await evaluate(calorieValue(label));
    const change = target - current;
    const key = change > 0 ? "ArrowRight" : "ArrowLeft";
    for (let remaining = Math.abs(change); remaining > 0;) {
      const changeByTen = remaining >= 10;
      await pressCalorieKey(label, key, changeByTen);
      remaining -= changeByTen ? 10 : 1;
    }
    await waitFor(`${calorieValue(label)} === ${target}`);
  }

  for (const [label, firstLimit, secondLimit, thirdLimit] of [[durationLabel, 27, 28, 60], [preparationLabel, 9, 10, 30]]) {
    const unlimited = await evaluate(`${slider(label)}.max`);
    assert.equal(await evaluate(`${slider(label)}.value`), unlimited);
    await setLimit(label, firstLimit);
    await expectRecipes([zero.name]);
    await setLimit(label, secondLimit);
    await expectRecipes([source.name, zero.name]);
    await setLimit(label, thirdLimit);
    await expectRecipes([source.name, slower.name, zero.name]);
    await setLimit(label, unlimited);
    await expectRecipes(names);
  }

  assert.deepEqual(await evaluate(calorieRange), [0, 1000]);
  assert.deepEqual(
    await evaluate(`Array.from(document.querySelectorAll('.recipe-calorie-track .recipe-calorie-tick'), tick =>
      [tick.textContent.trim(), tick.style.left, getComputedStyle(tick).pointerEvents])`),
    [
      ["0", "0%", "none"], ["200", "20%", "none"], ["400", "40%", "none"],
      ["600", "60%", "none"], ["800", "80%", "none"], ["1.000", "100%", "none"],
    ],
  );
  assert.equal(await evaluate(`${handle(caloriesMinLabel)}.getAttribute('aria-valuemin')`), "0");
  assert.equal(await evaluate(`${handle(caloriesMaxLabel)}.getAttribute('aria-valuemax')`), "1000");

  await pressCalorieKey(caloriesMaxLabel, "Home");
  await expectCalorieRange(0, 0);
  await expectRecipes([unknown.name, zero.name]);
  await pressCalorieKey(caloriesMaxLabel, "End");
  await expectCalorieRange(0, 1000);
  await expectRecipes([source.name, slower.name, unknown.name, zero.name]);

  let tolerance = await dragCalories(145, 260);
  await expectCalorieRange(145, 260, tolerance);
  await expectRecipes([slower.name]);
  tolerance = await dragCalories(420, 65);
  await expectCalorieRange(65, 420, tolerance);
  await expectRecipes([source.name, slower.name]);
  tolerance = await dragCalories(null, 120, caloriesMaxLabel);
  await expectCalorieRange(65, 120, tolerance);
  await expectRecipes([source.name]);
  await resetFilters();
  await expectCalorieRange(0, 1000);
  await expectRecipes(names);

  await toggleTag("Pfannengerichte");
  await expectRecipes([source.name, slower.name, zero.name]);
  await toggleTag("Schnell");
  await expectRecipes([source.name, zero.name]);
  assert.equal(await evaluate("document.querySelectorAll('.recipe-tag-options button[aria-pressed=true]').length"), 2);
  await setLimit(durationLabel, 28);
  await setLimit(preparationLabel, 10);
  await expectRecipes([source.name, zero.name]);
  await dragCalories(145, 65);
  await expectRecipes([source.name]);
  // The portion has 90.45 kcal and appears as 90 in the card.
  await setCalorieWithKeyboard(caloriesMaxLabel, 89);
  await expectRecipes([]);
  await pressCalorieKey(caloriesMaxLabel, "ArrowRight");
  await setCalorieWithKeyboard(caloriesMinLabel, 90);
  await expectCalorieRange(90, 90);
  await expectRecipes([source.name]);
  await pressCalorieKey(caloriesMinLabel, "ArrowRight");
  await pressCalorieKey(caloriesMaxLabel, "ArrowLeft");
  await expectCalorieRange(90, 90);
  await resetFilters();
  await expectRecipes(names);
  assert.equal(await evaluate("document.querySelectorAll('.recipe-tag-options button[aria-pressed=true]').length"), 0);

  const card = name => `Array.from(document.querySelectorAll('.recipe-card'))
    .find(card => card.querySelector('.recipe-title-with-emoji > span:last-child')?.textContent.trim() === ${JSON.stringify(name)})`;
  const sourceMeta = await evaluate(`(${card(source.name)}).querySelector('.recipe-card-meta').textContent`);
  assert.match(sourceMeta, /10\s*min Vorbereitung/);
  assert.match(sourceMeta, /28\s*min gesamt/);
  assert.doesNotMatch(await evaluate(`(${card(unknown.name)}).querySelector('.recipe-card-meta').textContent`), /\d+\s*min/);
  const duplicate = `(${card(source.name)})?.querySelector('button[title="Gericht duplizieren"]')`;
  await waitFor(`Boolean((${duplicate})?.getClientRects().length)`);
  await evaluate(`(${duplicate}).click()`);

  const recipeName = "document.querySelector('.recipe-builder-page input[aria-label=Rezeptname]')";
  const copyName = `${source.name} (Kopie)`;
  await waitFor(`${recipeName}?.value === ${JSON.stringify(copyName)}`);
  assert.deepEqual(await evaluate(recipeSpiceFields), source.spices);
  const copy = (await request("/recipes")).find(recipe => recipe.name === copyName);
  assert.ok(copy, "Duplizieren speichert ein eigenes Gericht");
  assert.notEqual(copy.id, source.id);
  for (const key of ["description", "instructions", "servings", "prep_time_minutes", "cook_time_minutes", "tags", "spices"]) {
    assert.deepEqual(copy[key], source[key], key);
  }
  const [originalIngredient] = source.ingredients;
  assert.equal(copy.ingredients.length, 1);
  const [copiedIngredient] = copy.ingredients;
  assert.notEqual(copiedIngredient.id, originalIngredient.id);
  for (const key of ["food_id", "quantity", "unit", "notes"]) {
    assert.equal(copiedIngredient[key], originalIngredient[key], key);
  }

  const renamed = "Gemüsepfanne als eigene Kopie";
  await setInputValue(recipeName, renamed);
  await setInputValue(recipeSpiceInput(1), "1 Prise Kreuzkümmel");
  await clickButton(".recipe-builder-footer", "Rezept speichern");
  await waitFor(`!(${recipeName}) && ${cards}.includes(${JSON.stringify(renamed)})`);
  const unchangedSource = await request(`/recipes/${source.id}`);
  assert.equal(unchangedSource.name, source.name);
  assert.deepEqual(unchangedSource.spices, source.spices);
  const editedCopy = await request(`/recipes/${copy.id}`);
  assert.equal(editedCopy.name, renamed);
  assert.deepEqual(editedCopy.spices, ["1 Prise Kreuzkümmel", source.spices[1]]);

  const sameNamedFood = await request("/foods", "POST", { name: source.name, brand: "Testmarke" });
  assert.ok(source.prepared_food_id);
  assert.notEqual(sameNamedFood.id, source.prepared_food_id);
  await clickButton(".topbar-actions", "Aktualisieren");
  await waitFor("!document.querySelector('.loading-bar')");
  if (!await evaluate("Boolean(document.querySelector('.sidebar-master-options'))")) {
    await click('[title="Stammdaten verwalten"]');
  }
  await clickButton(".sidebar-master-options", "Lebensmittel");
  const foodNames = "Array.from(document.querySelectorAll('.food-master-view .food-name-with-emoji > span:last-child'), el => el.textContent.trim())";
  await waitFor(`${foodNames}.includes(${JSON.stringify(source.name)})`);
  assert.equal(await evaluate(`${foodNames}.filter(name => name === ${JSON.stringify(source.name)}).length`), 1);
  assert.equal(await evaluate(`${foodNames}.includes(${JSON.stringify(renamed)})`), false);

  await clickButton(".sidebar-master-options", "Rezepte");
  await waitFor("document.querySelector('.recipes-page h2')?.textContent === 'Rezepte'");
  await waitFor(`Boolean(${card(source.name)})`);
  await evaluate(`(${card(source.name)}).querySelector('[title="Gericht bearbeiten"]').click()`);
  await waitFor(`${recipeName}?.value === ${JSON.stringify(source.name)}`);
  await clickButton(".recipe-builder-footer", "Abbrechen");
  await waitFor(`Boolean(${card(renamed)})`);
  console.log(`PASS ${width}px recipe master data: prepared entries are hidden from foods, same-name foods remain, and recipes can be edited separately`);
}

async function assertNestedRecipeShopping(gramUnit) {
  const tomatoes = await request("/foods", "POST", {
    name: "Tomaten für Saucenregression", product_unit_id: gramUnit.id,
  });
  const onions = await request("/foods", "POST", {
    name: "Zwiebeln für Saucenregression", product_unit_id: gramUnit.id,
  });
  const rice = await request("/foods", "POST", {
    name: "Reis für Einkaufsregression", product_unit_id: gramUnit.id,
  });
  const sauce = await request("/recipes", "POST", {
    name: "Tomatensauce für Einkaufsregression", servings: 4,
    ingredients: [
      { food_id: tomatoes.id, quantity: 240, unit: "g" },
      { food_id: onions.id, quantity: 160, unit: "g" },
    ],
  });
  const main = await request("/recipes", "POST", {
    name: "Gericht mit Tomatensauce für Einkaufsregression", servings: 3,
    ingredients: [
      { food_id: sauce.prepared_food_id, quantity: 3, unit: "Portion" },
      { food_id: rice.id, quantity: 90, unit: "g" },
    ],
  });
  const storedSauce = await request("/inventory", "POST", {
    name: sauce.name, food_id: sauce.prepared_food_id, quantity: 1, unit: "Portion",
  });
  const storedTomatoes = await request("/inventory", "POST", {
    name: tomatoes.name, food_id: tomatoes.id, quantity: 30, unit: "g",
  });
  const storedRice = await request("/inventory", "POST", {
    name: rice.name, food_id: rice.id, quantity: 110, unit: "g",
  });

  await clickButton(".topbar-actions", "Aktualisieren");
  const card = `Array.from(document.querySelectorAll('.recipe-card'))
    .find(card => card.querySelector('.recipe-title-with-emoji > span:last-child')?.textContent === ${JSON.stringify(main.name)})
  `;
  const prepare = `Array.from((${card})?.querySelectorAll('.recipe-actions button') ?? [])
    .find(button => button.textContent.trim() === 'Zubereiten')`;
  await waitFor(`Boolean(${prepare})`);
  await evaluate(`(${prepare}).click()`);
  await waitFor(`document.querySelector('.prepare-panel h2')?.textContent.includes(${JSON.stringify(main.name)})`);

  const choice = ".prepare-panel .prepare-shopping-choice";
  const subrecipeChoice = ".prepare-panel .prepare-subrecipe-choice";
  const choiceButtons = `Array.from(document.querySelectorAll('${choice} button'), button => button.textContent.trim())`;
  const openSubrecipeChoice = async () => {
    await clickButton(".prepare-panel", "Gericht zubereiten");
    await waitFor(`document.querySelector('${subrecipeChoice}')?.textContent.includes(${JSON.stringify(sauce.name)})`);
  };
  const openChoice = async () => {
    await openSubrecipeChoice();
    await clickButton(subrecipeChoice, "Vorhandenen Bestand verwenden");
    await waitFor(`${choiceButtons}.includes('Nur fehlende Zutaten') && ${choiceButtons}.includes('Alle Zutaten')`);
  };
  const foodIds = [tomatoes.id, onions.id, rice.id];
  const listedIngredients = (shopping) => shopping.filter(item => foodIds.includes(item.food_id))
    .map(item => [item.name, item.quantity, item.unit]).sort();

  await openSubrecipeChoice();
  await clickButton(subrecipeChoice, "Abbrechen");
  await waitFor(`!document.querySelector('${subrecipeChoice}')`);
  assert.equal((await request("/inventory")).find(item => item.id === storedSauce.id)?.quantity, 1);
  assert.equal(await evaluate(`Boolean(document.querySelector('${choice}'))`), false);

  await openChoice();
  assert.deepEqual(listedIngredients(await request("/shopping-list")), []);
  await clickButton(choice, "Abbrechen");
  await waitFor(`!document.querySelector('${choice}')`);
  assert.deepEqual(listedIngredients(await request("/shopping-list")), []);

  await openChoice();
  await clickButton(choice, "Nur fehlende Zutaten");
  await waitFor("document.querySelector('.prepare-stock-result-head strong')?.textContent === 'Fehlende Zutaten auf der Einkaufsliste'");
  const shoppingRows = "Array.from(document.querySelectorAll('.prepare-stock-missing-list .prepare-stock-missing-row > span'), row => row.textContent.trim())";
  assert.deepEqual(await evaluate(`${shoppingRows}.sort()`), [tomatoes.name, onions.name].sort());
  assert.deepEqual(listedIngredients(await request("/shopping-list")),
    [[tomatoes.name, 90, "g"], [onions.name, 80, "g"]].sort());

  await openChoice();
  await clickButton(choice, "Alle Zutaten");
  await waitFor("document.querySelector('.prepare-stock-result-head strong')?.textContent === 'Alle Zutaten auf der Einkaufsliste'");
  const shopping = await request("/shopping-list");
  assert.deepEqual(listedIngredients(shopping),
    [[tomatoes.name, 90 + 180, "g"], [onions.name, 80 + 120, "g"], [rice.name, 90, "g"]].sort());
  assert.equal(shopping.some(item => item.food_id === sauce.prepared_food_id || item.name === sauce.name), false);
  const inventory = await request("/inventory");
  assert.equal(inventory.find(item => item.id === storedSauce.id)?.quantity, 1);
  assert.equal(inventory.find(item => item.id === storedTomatoes.id)?.quantity, 30);
  assert.equal(inventory.find(item => item.id === storedRice.id)?.quantity, 110);
  assert.equal(inventory.some(item => item.food_id === main.prepared_food_id), false);

  await request("/inventory", "POST", { name: tomatoes.name, food_id: tomatoes.id, quantity: 90, unit: "g" });
  await request("/inventory", "POST", { name: onions.name, food_id: onions.id, quantity: 80, unit: "g" });
  await openSubrecipeChoice();
  await clickButton(subrecipeChoice, "Fehlende Teilgerichte direkt zubereiten");
  await waitFor("document.querySelector('.prepare-stock-result.complete strong')?.textContent.trim() === '3 Portion eingelagert'");
  const preparedInventory = await request("/inventory");
  const stockFor = (foodId) => preparedInventory.filter(item => item.food_id === foodId)
    .reduce((total, item) => total + item.quantity, 0);
  assert.equal(stockFor(main.prepared_food_id), 3);
  assert.equal(stockFor(sauce.prepared_food_id), 0);
  assert.equal(stockFor(tomatoes.id), 0);
  assert.equal(stockFor(onions.id), 0);
  assert.equal(stockFor(rice.id), 20);
  await click('.prepare-panel [title="Schliessen"]');
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Fetch.enable", { patterns: [{ urlPattern: "http://127.0.0.1:8000/*" }] });
  for (const width of [390, 1440]) {
    const reset = await request("/__calendar_test__/reset", "POST");
    assert.equal(reset.fixture, "calendar-create-memory");
    const unit = await request("/product-units", "POST", { name: "g" });
    await request("/product-units", "POST", { name: "kg" });
    await request("/product-units", "POST", { name: "oz" });
    const group = await request("/product-groups", "POST", { name: "Testgruppe", default_expiry_days: 7 });
    const food = await request("/foods", "POST", {
      name: "A Testlebensmittel", brand: "Testmarke", product_unit_id: unit.id,
      product_group_id: group.id, purchase_date: "2026-10-20", expiry_days: 7,
      conversions: [{ unit: "Packung", quantity: 500 }],
      calories_per_100g: 120.6, protein_per_100g: 5, fat_per_100g: 2, carbs_per_100g: 20,
    });
    await request("/foods", "POST", { name: "Z Belegt", brand: "Testmarke" });
    const stock = await request("/inventory", "POST", {
      name: food.name, food_id: food.id, product_unit_id: unit.id,
      product_group_id: group.id, quantity: 2, purchase_date: "2026-10-20", expiry_days: 7,
    });
    await send("Emulation.setDeviceMetricsOverride", {
      width, height: 900, deviceScaleFactor: 1, mobile: width < 760,
    });
    await send("Page.navigate", { url: frontend });
    await waitFor("document.body.innerText.includes('Kalendertest')");
    await waitFor("!document.querySelector('.loading-bar')");
    await click('[title="Stammdaten verwalten"]');
    await waitFor("Array.from(document.querySelectorAll('.sidebar-master-option')).some(el => el.textContent.trim() === 'Lebensmittel')");
    await evaluate("Array.from(document.querySelectorAll('.sidebar-master-option')).find(el => el.textContent.trim() === 'Lebensmittel').click()");
    await click('[title="Lebensmittel bearbeiten"]');
    assert.equal(await readField(foodForm, caffeineLabel), "");
    assert.equal(await readField(foodForm, 'Kalorien / 100g'), '120.6');
    await fill(foodForm, fiberLabel, "2.75");
    await fill(foodForm, sugarLabel, "8.5");
    await fill(foodForm, caffeineLabel, "32.5");
    await fill(foodForm, daysLabel, "14");
    await fill(foodForm, "Einlagerungsdatum", "2026-10-25");
    await fill(foodForm, "Name", "Z Belegt");
    await click(`${foodForm} button[type=submit]`);
    await waitFor(`document.querySelector('${foodForm} [role=alert]') !== null`);
    assert.match(await evaluate(`document.querySelector('${foodForm} [role=alert]').textContent`), /Food could not be updated/);
    assert.equal(await readField(foodForm, daysLabel), "14");
    assert.equal((await request(`/foods/${food.id}`)).expiry_days, 7);
    await fill(foodForm, "Name", food.name);
    await click(`${foodForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${foodForm}')`);
    const updatedFood = await request(`/foods/${food.id}`);
    assert.equal(updatedFood.calories_per_100g, 120.6);
    assert.equal(updatedFood.expiry_days, 14);
    assert.equal(updatedFood.purchase_date, "2026-10-25");
    assert.equal(updatedFood.conversions[0].quantity, 500);
    assert.equal(updatedFood.fiber_per_100g, 2.75);
    assert.equal(updatedFood.sugar_per_100g, 8.5);
    assert.equal(updatedFood.caffeine_mg_per_100g, 32.5);
    await click('[title="Lebensmittel bearbeiten"]');
    assert.equal(await readField(foodForm, fiberLabel), "2.75");
    assert.equal(await readField(foodForm, sugarLabel), "8.5");
    assert.equal(await readField(foodForm, caffeineLabel), "32.5");
    await evaluate(`${field(foodForm, caffeineLabel)}.scrollIntoView({ block: 'center' })`);
    await screenshot(`food-nutrients-${width}.png`);
    await fill(foodForm, caffeineLabel, "0");
    assert.equal(await readField(foodForm, daysLabel), "14");
    await fill(foodForm, daysLabel, "0");
    await click(`${foodForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${foodForm}')`);
    assert.equal((await request(`/foods/${food.id}`)).expiry_days, 0);
    assert.equal((await request(`/foods/${food.id}`)).caffeine_mg_per_100g, 0);
    await click('[title="Lebensmittel bearbeiten"]');
    assert.equal(await readField(foodForm, caffeineLabel), "0");
    await fill(foodForm, caffeineLabel, "");
    await click(`${foodForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${foodForm}')`);
    assert.equal((await request(`/foods/${food.id}`)).caffeine_mg_per_100g, null);
    console.log(`PASS ${width}px food editing: conflict retains inputs, retry saves, nutrients persist, caffeine zero and empty stay distinct`);

    await click('[title="Bestandsübersicht"]');
    await click('.stock-action.edit');
    await assertStockFoodRestrictions();
    await fill(stockForm, daysLabel, "21");
    await fill(stockForm, "Einlagerungsdatum", "2026-10-25");
    rejectInventorySave = true;
    await click(`${stockForm} button[type=submit]`);
    await waitFor(`document.querySelector('${stockForm} [role=alert]')?.textContent.includes('Inventory test validation error')`);
    assert.equal(await readField(stockForm, daysLabel), "21");
    assert.equal((await request(`/inventory/${stock.id}`)).expiry_days, 7);
    await click(`${stockForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${stockForm}')`);
    const updatedStock = await request(`/inventory/${stock.id}`);
    assert.equal(updatedStock.expiry_days, 21);
    assert.equal(updatedStock.purchase_date, "2026-10-25");
    assert.equal(updatedStock.expiry_date, "2026-11-15");
    await waitFor("!document.querySelector('.loading-bar')");
    await click('.stock-action.edit');
    assert.equal(await readField(stockForm, daysLabel), "21");
    await fill(stockForm, daysLabel, "0");
    await click(`${stockForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${stockForm}')`);
    assert.equal((await request(`/inventory/${stock.id}`)).expiry_date, "2026-10-25");
    console.log(`PASS ${width}px inventory editing: error retains inputs, retry recalculates expiry, zero days persists`);

    await clickButton('.inventory-overview-header', 'Bestand hinzufügen');
    await assertStockFoodRestrictions([]);
    assert.equal(await evaluate(`(${field(stockForm, 'Einheit')}).disabled`), true);
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('${stockForm} button')).some(button => button.textContent.trim() === 'Einheit')`), false);
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('${stockForm} .shopping-inventory-summary span'))
      .find(label => label.textContent === 'Kalorien / 100 g').nextElementSibling.textContent`), '—');
    if (width < 760) {
      await chooseSuggestionWithKeyboard(stockForm, "A Test", food.name);
      await waitFor(`(${field(stockForm, 'Einheit')}).value === 'g'`);
    }
    await fill(stockForm, 'Lebensmittel', food.name);
    await waitFor(`(${field(stockForm, 'Einheit')}).value === 'g'`);
    assert.equal(await evaluate(`(${field(stockForm, 'Einheit')}).disabled`), false);
    await assertStockFoodRestrictions();
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('${stockForm} .shopping-inventory-summary span'))
      .find(label => label.textContent === 'Kalorien / 100 g').nextElementSibling.textContent`), '121 kcal');
    await fill(stockForm, 'Lebensmittel', '');
    await waitFor(`(${field(stockForm, 'Einheit')}).disabled`);
    await assertStockFoodRestrictions([]);
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('${stockForm} .shopping-inventory-summary span'))
      .find(label => label.textContent === 'Kalorien / 100 g').nextElementSibling.textContent`), '—');
    await fill(stockForm, 'Lebensmittel', food.name);
    await waitFor(`(${field(stockForm, 'Einheit')}).value === 'g'`);
    await assertStockFoodRestrictions();
    await fill(stockForm, 'Einheit', 'Packung');
    await fill(stockForm, 'Menge', '1/2');
    await fill(stockForm, 'Einlagerungsdatum', updatedStock.purchase_date);
    await click(`${stockForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${stockForm}')`);
    const storedRows = (await request('/inventory')).filter(item => item.food_id === food.id);
    assert.equal(storedRows.length, 1);
    const stored = storedRows[0];
    assert.equal(stored.id, stock.id);
    assert.equal(stored.unit, 'g');
    assert.equal(stored.quantity, 2.1);
    assert.equal(stored.calories_per_100g, 120.6);
    assert.equal(stored.protein_per_100g, 5);
    assert.equal(stored.fat_per_100g, 2);
    assert.equal(stored.carbs_per_100g, 20);
    assert.equal((await request('/product-units')).some(unit => unit.name === 'Packung'), false);
    console.log(`PASS ${width}px food storage: read-only nutrients, food-defined units, fractional conversion merged into existing stock without a new global unit`);

    if (!await evaluate("Boolean(document.querySelector('.sidebar-master-options'))")) {
      await click('[title="Stammdaten verwalten"]');
    }
    await clickButton('.sidebar-master-options', 'Lebensmittel');
    await clickButton('.food-master-header', 'Aus EAN erstellen');
    await waitFor("document.querySelector('.food-editor-modal h2')?.textContent === 'Lebensmittel aus EAN erstellen'");
    assert.equal(await evaluate(`(() => {
      const header = document.querySelector('.food-editor-modal .panel-header');
      const rect = header.getBoundingClientRect();
      return header.contains(document.elementFromPoint(rect.x + 10, rect.y + 10));
    })()`), true, 'EAN dialog title must remain above the mobile app bar');
    assert.equal(await evaluate(`Boolean(document.querySelector('${foodForm} input[required]'))`), false);
    await fill(foodForm, 'EAN-Code', '0012345678905');
    await screenshot(`ean-create-${width}.png`);
    await clickButton(foodForm, 'Erstellen / öffnen');
    await waitFor("document.querySelector('.food-barcode-inline-status')?.textContent.includes('in den Stammdaten gespeichert')");
    assert.equal(await readField(foodForm, 'Name'), 'EAN Testdrink');
    assert.equal(await readField(foodForm, 'Markenname (optional)'), 'EAN Testmarke');
    assert.equal(await readField(foodForm, 'Kalorien / 100g'), '46');
    assert.equal(await readField(foodForm, fiberLabel), '0.75');
    assert.equal(await readField(foodForm, sugarLabel), '4.2');
    assert.equal(await readField(foodForm, caffeineLabel), '32');
    await screenshot(`ean-created-${width}.png`);
    const imported = (await request('/foods')).find(item => item.name === 'EAN Testdrink');
    assert.ok(imported);
    assert.equal(imported.serving_size, 250);
    assert.equal(imported.serving_unit, 'ml');
    assert.deepEqual(imported.barcodes, ['0012345678905']);
    assert.equal((await request('/inventory')).length, 1);
    assert.equal((await request('/meals/logs')).length, 0);
    await fill(foodForm, daysLabel, '14');
    await click(`${foodForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${foodForm}')`);
    assert.equal((await request(`/foods/${imported.id}`)).expiry_days, 14);
    await clickButton('.food-master-header', 'Aus EAN erstellen');
    await fill(foodForm, 'EAN-Code', '0012345678905');
    await clickButton(foodForm, 'Erstellen / öffnen');
    await waitFor("document.querySelector('.food-barcode-inline-status')?.textContent.includes('in den Stammdaten gespeichert')");
    assert.equal(await readField(foodForm, daysLabel), '14');
    assert.equal((await request('/foods')).filter(item => item.name === 'EAN Testdrink').length, 1);
    await click('.food-editor-modal [title="Schliessen"]');
    await clickButton('.food-master-header', 'Aus EAN erstellen');
    for (const [code, expected] of [['123', 'gueltigen'], ['5012345678900', 'nicht erreichbar'], ['4012345678901', 'kein Lebensmittel']]) {
      await fill(foodForm, 'EAN-Code', code);
      await clickButton(foodForm, 'Erstellen / öffnen');
      await waitFor(`document.querySelector('${foodForm} [role=status]')?.textContent.includes(${JSON.stringify(expected)})`);
    }
    assert.equal((await request('/foods')).length, 3);
    await clickButton(foodForm, 'Manuell anlegen');
    assert.equal(await readField(foodForm, 'EAN-Code 1'), '4012345678901');
    assert.equal(await readField(foodForm, 'Name'), '');
    await click('.food-editor-modal [title="Schliessen"]');
    console.log(`PASS ${width}px EAN creation: full master data, repeated scan opens existing product, editing, error recovery and manual fallback`);

    const kilogram = (await request('/product-units')).find(unit => unit.name === 'kg');
    const mergeCases = [];
    for (const firstUnit of ['g', 'kg']) {
      const mergeFood = await request('/foods', 'POST', {
        name: `Mengentest ${firstUnit} zuerst`, product_unit_id: kilogram.id,
        serving_size: 1000, serving_unit: 'g', purchase_date: '2026-11-01',
        expiry_days: 7, storage_location: 'Vorrat', calories_per_100g: 100,
      });
      mergeCases.push({ food: mergeFood, firstUnit });
    }
    await click('[title="Bestandsübersicht"]');
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    for (const { food: mergeFood, firstUnit } of mergeCases) {
      let firstStock;
      const additions = firstUnit === 'g' ? [['g', '1000'], ['kg', '1']] : [['kg', '1'], ['g', '1000']];
      for (const [selectedUnit, quantity] of additions) {
        await clickButton('.inventory-overview-header', 'Bestand hinzufügen');
        await fill(stockForm, 'Lebensmittel', mergeFood.name.replace(' zuerst', ''));
        const matchingOption = `Array.from(document.querySelectorAll('${stockForm} [role=option]')).find(option => option.querySelector('strong').textContent === ${JSON.stringify(mergeFood.name)})`;
        await waitFor(`Boolean(${matchingOption})`);
        await evaluate(`${matchingOption}.click()`);
        await waitFor(`(${field(stockForm, 'Einheit')}).value === 'kg'`);
        await assertStockFoodRestrictions(['kg', 'g']);
        await fill(stockForm, 'Einheit', selectedUnit);
        await fill(stockForm, 'Menge', quantity);
        await click(`${stockForm} button[type=submit]`);
        await waitFor(`!document.querySelector('${stockForm}')`);
        const rows = (await request('/inventory')).filter(item => item.food_id === mergeFood.id);
        assert.equal(rows.length, 1);
        const row = rows[0];
        if (!firstStock) {
          firstStock = row;
          assert.equal(row.unit, 'kg');
          assert.equal(row.quantity, 1);
        } else {
          const total = 2;
          assert.equal(row.id, firstStock.id);
          assert.equal(row.unit, 'kg');
          assert.equal(row.quantity, total);
          assert.equal(row.purchase_date, firstStock.purchase_date);
          assert.equal(row.expiry_days, firstStock.expiry_days);
          assert.equal(row.storage_location, firstStock.storage_location);
          assert.equal(row.price, firstStock.price);
          await waitFor(`(() => {
            const cards = Array.from(document.querySelectorAll('.inventory-mobile-card'))
              .filter(card => card.querySelector('.inventory-mobile-product')?.textContent.includes(${JSON.stringify(mergeFood.name)}));
            return cards.length === 1 && cards[0].querySelector('.inventory-mobile-quantity')?.textContent.trim() === '2 kg';
          })()`);
        }
      }
    }
    console.log(`PASS ${width}px unit merging: both input orders use the food's primary kg unit; first stock ID and lot metadata retained`);

    const can = await request('/product-units', 'POST', { name: 'Dose' });
    const cannedFood = await request('/foods', 'POST', {
      name: 'Dosentomaten fuer Standardeinheit', product_unit_id: can.id,
      serving_size: 400, serving_unit: 'g', price: 2, conversions: [{ quantity: 2, unit: 'Portion' }],
      calories_per_100g: 40, protein_per_100g: 3, fat_per_100g: 1, carbs_per_100g: 4, expiry_days: 7,
    });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    await clickButton('.inventory-overview-header', 'Bestand hinzufügen');
    await fill(stockForm, 'Lebensmittel', cannedFood.name);
    await waitFor(`(${field(stockForm, 'Einheit')}).value === 'Dose'`);
    await assertStockFoodRestrictions(['Dose', 'g', 'Portion']);
    assert.equal(await readField(stockForm, 'Preis pro Dose (optional)'), '2');
    await fill(stockForm, 'Einheit', 'g');
    await fill(stockForm, 'Menge', '800');
    assert.equal(await readField(stockForm, 'Preis pro g (optional)'), '0.005');
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('${stockForm} .shopping-inventory-summary span'))
      .find(label => label.textContent === 'Bestandseinheit').nextElementSibling.textContent`), 'Dose');
    await click(`${stockForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${stockForm}')`);
    let cannedStock = (await request('/inventory')).filter(row => row.food_id === cannedFood.id);
    assert.equal(cannedStock.length, 1);
    assert.equal(cannedStock[0].quantity, 2);
    assert.equal(cannedStock[0].unit, 'Dose');
    assert.equal(cannedStock[0].price, 2);
    assert.equal(cannedStock[0].product_unit_id, can.id);
    await evaluate(`Array.from(document.querySelectorAll('.inventory-mobile-card')).find(card => card.textContent.includes(${JSON.stringify(cannedFood.name)})).querySelector('.stock-action.edit').click()`);
    await waitFor(`Boolean(document.querySelector('${stockForm}'))`);
    await fill(stockForm, 'Einheit', 'g');
    await fill(stockForm, 'Menge', '300');
    await click(`${stockForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${stockForm}')`);
    cannedStock = (await request('/inventory')).filter(row => row.food_id === cannedFood.id);
    assert.equal(cannedStock[0].quantity, .75);
    assert.equal(cannedStock[0].unit, 'Dose');
    assert.equal(cannedStock[0].price, 2);
    await request('/meals/logs', 'POST', {
      food_id: cannedFood.id, user_id: 1, quantity: 100, unit: 'g', deduct_inventory: true,
      booking_key: `ui-standard-dose-${width}`,
    });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    await waitFor(`Array.from(document.querySelectorAll('.inventory-mobile-card')).some(card => card.textContent.includes(${JSON.stringify(cannedFood.name)}) && card.querySelector('.inventory-mobile-quantity')?.textContent.trim() === '1/2 Dose')`);
    cannedStock = (await request('/inventory')).filter(row => row.food_id === cannedFood.id);
    assert.equal(cannedStock[0].quantity, .5);
    assert.equal(cannedStock[0].unit, 'Dose');
    assert.equal(cannedStock[0].serving_size, 400);
    assert.equal(cannedStock[0].serving_unit, 'g');
    assert.equal(cannedStock[0].food.conversions.find(conversion => conversion.unit === 'Portion').quantity, 2);
    console.log(`PASS ${width}px primary stock unit: grams are stored as cans, prices convert, stocktaking stays in cans and tracker gram deductions preserve food conversions`);

    const minimumFood = await request('/foods', 'POST', {
      name: 'Mindestbestand ohne Einlagerung', product_unit_id: kilogram.id,
      serving_size: 1000, serving_unit: 'g', minimum_quantity: 2,
    });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    await waitFor("document.querySelector('.inventory-alert.low strong')?.textContent === '1'");
    assert.equal(await evaluate("document.querySelector('.inventory-alert.low').textContent.trim()"), '1 Produkt ist unter Mindestbestand');
    await click('.inventory-minimum-stock summary');
    assert.match(await evaluate("document.querySelector('.inventory-minimum-stock').textContent"), /Mindestbestand ohne Einlagerung/);
    assert.match(await evaluate("document.querySelector('.inventory-minimum-stock').textContent"), /Fehlen: 2 kg/);
    assert.equal((await request('/inventory')).some(row => row.food_id === minimumFood.id), false);
    const planned = await request('/shopping-list/generate-from-low-stock', 'POST');
    assert.equal(planned.length, 1);
    assert.equal(planned[0].food_id, minimumFood.id);
    assert.equal(planned[0].quantity, 2);
    assert.equal(planned[0].unit, 'kg');
    await request('/inventory', 'POST', {
      name: minimumFood.name, food_id: minimumFood.id, quantity: 500, unit: 'g', minimum_quantity: 999,
      purchase_date: '2026-11-18',
    });
    await request('/inventory', 'POST', {
      name: minimumFood.name, food_id: minimumFood.id, quantity: .75, unit: 'kg',
      purchase_date: '2026-11-19',
    });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    assert.match(await evaluate("document.querySelector('.inventory-minimum-stock').textContent"), /Fehlen: 3\/4 kg/);
    await request(`/foods/${minimumFood.id}`, 'PATCH', { minimum_quantity: 1 });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    await waitFor("document.querySelector('.inventory-alert.low strong')?.textContent === '0'");
    assert.equal(await evaluate("document.querySelector('.inventory-alert.low').textContent.trim()"), '0 Produkte sind unter Mindestbestand');
    assert.equal(await evaluate("Boolean(document.querySelector('.inventory-minimum-stock'))"), false);
    console.log(`PASS ${width}px minimum stock: master data works without stock, lots convert into one total, changed master minimum applies immediately`);

    const shoppingFood = await request('/foods', 'POST', {
      name: 'Einkauf bis Mindestbestand', product_unit_id: kilogram.id,
      serving_size: 1000, serving_unit: 'g', minimum_quantity: 2,
    });
    await request('/inventory', 'POST', {
      name: shoppingFood.name, food_id: shoppingFood.id, quantity: 1, unit: 'kg',
    });
    const shoppingPlan = await request('/shopping-list', 'POST', {
      name: shoppingFood.name, food_id: shoppingFood.id, quantity: 250, unit: 'g',
    });
    await click('[title="Einkaufsliste"]');
    await clickButton('.shopping-header-actions', 'Aus Lagerbestand');
    await waitFor(`Array.from(document.querySelectorAll('.shopping-item')).some(row => row.textContent.includes(${JSON.stringify(shoppingFood.name)}) && row.textContent.includes('1000 g'))`);
    let shoppingRows = (await request('/shopping-list')).filter(row => row.food_id === shoppingFood.id);
    assert.equal(shoppingRows.length, 1);
    assert.equal(shoppingRows[0].id, shoppingPlan.id);
    assert.equal(shoppingRows[0].quantity, 1000);
    assert.equal(shoppingRows[0].unit, 'g');
    await clickButton('.shopping-header-actions', 'Aus Lagerbestand');
    await new Promise(resolve => setTimeout(resolve, 200));
    await waitFor("!document.querySelector('.loading-bar')");
    shoppingRows = (await request('/shopping-list')).filter(row => row.food_id === shoppingFood.id);
    assert.equal(shoppingRows.length, 1);
    assert.equal(shoppingRows[0].quantity, 1000);
    assert.equal(shoppingRows[0].unit, 'g');
    console.log(`PASS ${width}px shopping from stock: adds only remaining shortage, converts existing purchase units and repeated clicks keep the same quantity`);

    const groupForm = '.group-master-view .master-data-form';
    const priorityLabel = 'Einkaufspriorität (höhere Werte zuerst)';
    const shoppingNames = "Array.from(document.querySelectorAll('.shopping-item strong'), el => el.textContent)";
    await clickButton('.sidebar-master-options', 'Produktgruppen');
    await clickButton('.group-master-header', 'Hinzufügen');
    assert.equal(await readField(groupForm, priorityLabel), '0');
    await fill(groupForm, 'Name', 'Frische Ware');
    await fill(groupForm, priorityLabel, '5');
    await click(`${groupForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${groupForm}')`);
    const freshGroup = (await request('/product-groups')).find(row => row.name === 'Frische Ware');
    assert.equal(freshGroup.priority, 5);
    const apple = await request('/foods', 'POST', { name: 'Apfel', product_group_id: freshGroup.id });
    await request('/shopping-list', 'POST', { name: food.name, food_id: food.id });
    await request('/shopping-list', 'POST', { name: apple.name, food_id: apple.id });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    await click('[title="Einkaufsliste"]');
    await waitFor(`${shoppingNames}.length === 4`);
    assert.deepEqual(await evaluate(shoppingNames), [apple.name, minimumFood.name, shoppingFood.name, food.name]);

    await clickButton('.sidebar-master-options', 'Produktgruppen');
    await evaluate("Array.from(document.querySelectorAll('.group-master-table tbody tr')).find(row => row.cells[1].textContent === 'Testgruppe').querySelector('[title=\"Produktgruppe bearbeiten\"]').click()");
    assert.equal(await readField(groupForm, priorityLabel), '0');
    await fill(groupForm, priorityLabel, '8');
    await click(`${groupForm} button[type=submit]`);
    await waitFor(`!document.querySelector('${groupForm}')`);
    assert.equal((await request(`/product-groups/${group.id}`)).priority, 8);
    await click('[title="Einkaufsliste"]');
    await waitFor(`${shoppingNames}.length === 4`);
    assert.deepEqual(await evaluate(shoppingNames), [food.name, apple.name, minimumFood.name, shoppingFood.name]);
    if (width < 760) {
      await chooseSuggestionWithKeyboard(".shopping-add-form", "A Test", food.name);
      assert.match(await readField(".shopping-add-form", "Lebensmittel"), /A Testlebensmittel/);
    }
    console.log(`PASS ${width}px shopping order: group priority can be set and updated, existing items follow the new order`);

    const openTextItem = await request('/shopping-list', 'POST', { name: 'Offener Freitext für später' });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor(`${shoppingNames}.includes(${JSON.stringify(openTextItem.name)})`);
    const bookButton = "document.querySelector('.shopping-header-actions .button.primary')";
    assert.equal(await evaluate(`${bookButton}.disabled`), true);
    await evaluate(`Array.from(document.querySelectorAll('.shopping-item')).find(row => row.textContent.includes(${JSON.stringify(shoppingFood.name)})).querySelector('.check-button').click()`);
    await waitFor(`${bookButton}.disabled === false`);
    await clickButton('.shopping-header-actions', 'In Bestand übernehmen');
    await waitFor(`!${shoppingNames}.includes(${JSON.stringify(shoppingFood.name)})`);
    assert.equal(await evaluate(`${bookButton}.disabled`), true);
    assert.deepEqual(await evaluate(shoppingNames), [food.name, apple.name, minimumFood.name, openTextItem.name]);
    const bookedStock = (await request('/inventory')).filter(row => row.food_id === shoppingFood.id);
    assert.equal(bookedStock.reduce((total, row) => total + row.quantity, 0), 2);
    console.log(`PASS ${width}px shopping import: the button requires a checked item and open food and text entries remain on the list`);

    const makeStock = (name, quantity) => request('/inventory', 'POST', {
      name, quantity, product_unit_id: kilogram.id, unit: 'kg', storage_location: 'Testlager', expiry_days: 7,
    });
    const smallLot = await makeStock('Teilmenge zum Entnehmen', .5);
    const exactLot = await makeStock('Genau eine Einheit', 1);
    const countedLot = await makeStock('Position für Bestandskorrektur', .5);
    const inventoryRow = (name) => `Array.from(document.querySelectorAll('.inventory-table tbody tr, .inventory-mobile-card'))
      .find(row => row.getClientRects().length && row.textContent.includes(${JSON.stringify(name)}))`;
    const stockButton = (name, action) => `${inventoryRow(name)}?.querySelector('.stock-action.${action}')`;
    const clickStockButton = async (name, action) => {
      const button = stockButton(name, action);
      await waitFor(`${button}?.disabled === false`);
      await evaluate(`${button}.click()`);
    };
    const removalDialog = '.inventory-underflow-dialog[open]';
    const dialogOpen = `document.querySelector('${removalDialog}') !== null`;
    await click('[title="Bestandsübersicht"]');
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");

    await clickStockButton(exactLot.name, 'decrement');
    await waitFor(`!(${inventoryRow(exactLot.name)})`);
    assert.equal(await evaluate(dialogOpen), false);
    assert.equal((await request(`/inventory/${exactLot.id}`)).quantity, 0);

    await clickStockButton(smallLot.name, 'decrement');
    await waitFor(dialogOpen);
    assert.match(await evaluate(`document.querySelector('${removalDialog}').textContent`), /Teilmenge zum Entnehmen.*Testlager.*unter 0/s);
    assert.equal(await evaluate('document.activeElement.textContent.trim()'), 'Abbrechen');
    await clickButton(removalDialog, 'Abbrechen');
    await waitFor(`!(${dialogOpen})`);
    assert.equal((await request(`/inventory/${smallLot.id}`)).quantity, .5);

    await clickStockButton(smallLot.name, 'decrement');
    await waitFor(dialogOpen);
    await request(`/inventory/${smallLot.id}/increase`, 'POST', { amount: .25 });
    await clickButton(removalDialog, 'Bestand löschen');
    await waitFor("document.querySelector('.notice.error')?.textContent.includes('inzwischen geändert')");
    assert.equal((await request(`/inventory/${smallLot.id}`)).quantity, .75);
    await clickStockButton(smallLot.name, 'decrement');
    await waitFor(dialogOpen);
    await clickButton(removalDialog, 'Bestand löschen');
    await waitFor(`!(${inventoryRow(smallLot.name)}) && !(${dialogOpen})`);
    assert.equal((await request('/inventory')).some(row => row.id === smallLot.id), false);

    await clickStockButton(countedLot.name, 'edit');
    await fill(stockForm, 'Menge', '-1/2');
    await click(`${stockForm} button[type=submit]`);
    await waitFor(dialogOpen);
    await clickButton(removalDialog, 'Abbrechen');
    await waitFor(`!(${dialogOpen})`);
    assert.equal(await readField(stockForm, 'Menge'), '-1/2');
    assert.equal((await request(`/inventory/${countedLot.id}`)).quantity, .5);
    await click(`${stockForm} button[type=submit]`);
    await waitFor(dialogOpen);
    await clickButton(removalDialog, 'Bestand löschen');
    await waitFor(`!(${dialogOpen}) && !document.querySelector('${stockForm}')`);
    assert.equal((await request('/inventory')).some(row => row.id === countedLot.id), false);
    assert.equal((await request(`/foods/${countedLot.food_id}`)).name, countedLot.name);
    console.log(`PASS ${width}px stock underflow: zero is saved, cancel leaves stock unchanged, changed stock is protected and only confirmation removes a lot`);

    const liter = await request('/product-units', 'POST', { name: 'l' });
    const broth = await request('/foods', 'POST', {
      name: 'Brühe mit Litereinheit', product_unit_id: liter.id, serving_unit: 'ml', serving_size: 1000,
    });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("!document.querySelector('.loading-bar')");
    await click('[title="Gerichte"]');
    await clickButton('.recipes-page .section-header', 'Gericht erstellen');
    await click('[title="Zutat hinzufügen"]');
    const ingredientForm = '.recipe-builder-add-ingredient';
    const ingredientUnit = field(ingredientForm, 'Einheit');
    const ingredientUnits = `Array.from((${ingredientUnit}).options, option => option.value).filter(Boolean)`;
    assert.equal(await evaluate(`(${ingredientUnit}).disabled`), true);
    if (width < 760) {
      await chooseSuggestionWithKeyboard(ingredientForm, cannedFood.name.slice(0, -1), cannedFood.name);
      assert.deepEqual(await evaluate(ingredientUnits), ['Dose', 'g', 'Portion']);
    }
    await fill(ingredientForm, 'Lebensmittel', cannedFood.name);
    assert.deepEqual(await evaluate(ingredientUnits), ['Dose', 'g', 'Portion']);
    await fill(ingredientForm, 'Einheit', 'Portion');
    await fill(ingredientForm, 'Lebensmittel', broth.name);
    assert.deepEqual(await evaluate(ingredientUnits), ['l', 'ml']);
    assert.equal(await evaluate(`(${ingredientUnit}).value`), 'l');
    await fill(ingredientForm, 'Lebensmittel', cannedFood.name);
    assert.deepEqual(await evaluate(ingredientUnits), ['Dose', 'g', 'Portion']);
    await click(`${ingredientForm} button[type=submit]`);

    const originalSpices = ['1 TL Paprikapulver', 'Salz nach Geschmack'];
    await addRecipeSpice(`  ${originalSpices[0]}  `);
    await addRecipeSpice(originalSpices[1]);

    const macroCards = "Array.from(document.querySelectorAll('.recipe-builder-nutrition-card > span'), el => el.textContent.trim())";
    const servingInput = "document.querySelector('input[aria-label=Portionsanzahl]')";
    await waitFor(`${macroCards}[0] === '160 kcal pro Portion'`);
    await setInputValue(servingInput, '6');
    assert.deepEqual(await evaluate(macroCards), ['27 kcal pro Portion', '2 g pro Portion', '0,7 g pro Portion', '2,7 g pro Portion']);
    await setInputValue(servingInput, '2');
    assert.deepEqual(await evaluate(macroCards), ['80 kcal pro Portion', '6 g pro Portion', '2 g pro Portion', '8 g pro Portion']);
    await setInputValue("document.querySelector('input[aria-label=Rezeptname]')", 'Tomaten als Testgericht');
    await clickButton('.recipe-builder-footer', 'Rezept anlegen');
    await waitFor("!document.querySelector('.recipe-builder-page')");
    const recipe = (await request('/recipes')).find(row => row.name === 'Tomaten als Testgericht');
    assert.equal(recipe.servings, 2);
    assert.equal(recipe.ingredients[0].unit, 'Dose');
    assert.deepEqual(recipe.spices, originalSpices);

    await clickButton('.recipe-card', 'Nährwerte');
    await waitFor("document.querySelector('.recipe-card .nutrition-mini') !== null");
    await click('[title="Gericht bearbeiten"]');
    await waitFor(`${macroCards}[0] === '80 kcal pro Portion'`);
    assert.deepEqual(await evaluate(recipeSpiceFields), originalSpices);
    const updatedSpices = ['½ TL geräuchertes Paprikapulver', 'Schwarzer Pfeffer nach Geschmack'];
    await setInputValue(recipeSpiceInput(1), updatedSpices[0]);
    await click('.recipe-builder-spice-row:has(input[aria-label="Gewürz 2"]) [title="Gewürz entfernen"]');
    await waitFor(`${recipeSpiceFields}.length === 1`);
    await addRecipeSpice(updatedSpices[1]);
    assert.ok(await evaluate("Array.from(document.querySelectorAll('.recipe-builder-footer button')).some(button => button.textContent.trim() === 'Rezept löschen')"));
    await setInputValue(servingInput, '4');
    assert.deepEqual(await evaluate(macroCards), ['40 kcal pro Portion', '3 g pro Portion', '1 g pro Portion', '4 g pro Portion']);
    await setInputValue(servingInput, '1/2');
    assert.equal(await evaluate(`${macroCards}[0]`), '320 kcal pro Portion');
    await setInputValue(servingInput, '');
    assert.equal(await evaluate(`${macroCards}[0]`), '—');
    assert.equal((await request(`/recipes/${recipe.id}`)).servings, 2);
    await click('[title="Zutat hinzufügen"]');
    await fill(ingredientForm, 'Lebensmittel', cannedFood.name);
    assert.deepEqual(await evaluate(ingredientUnits), ['Dose', 'g', 'Portion']);
    await setInputValue(servingInput, '4');
    await clickButton('.recipe-builder-footer', 'Rezept speichern');
    await waitFor("!document.querySelector('.recipe-builder-page')");
    const updatedRecipe = await request(`/recipes/${recipe.id}`);
    assert.deepEqual(updatedRecipe.spices, updatedSpices);
    assert.equal(updatedRecipe.ingredients.length, 1);
    assert.equal(await evaluate("document.querySelector('.recipe-card .nutrition-mini') === null"), true);
    await clickButton('.recipe-card', 'Nährwerte');
    await waitFor("document.querySelector('.recipe-card .nutrition-mini strong')?.textContent === '40'");
    console.log(`PASS ${width}px recipes: only ingredient units are offered and nutrition follows draft servings in new and saved recipes without writing changes`);

    const [imageWidth, imageHeight] = width < 760 ? [720, 1280] : [1280, 720];
    const imagePath = await evaluate(`(() => {
      const canvas = document.createElement('canvas');
      canvas.width = ${imageWidth};
      canvas.height = ${imageHeight};
      const context = canvas.getContext('2d');
      context.fillStyle = '#194b73';
      context.fillRect(0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/png');
    })()`);
    const steps = Array.from({ length: 12 }, (_, index) => `Testschritt ${index + 1}`);
    await request(`/recipes/${recipe.id}`, 'PATCH', {
      image_path: imagePath, description: 'Beschreibung unter dem Rezeptbild', instructions: steps.join('\n'),
    });
    await clickButton('.topbar-actions', 'Aktualisieren');
    await waitFor("document.querySelector('.recipe-card-image img')?.naturalWidth > 0");
    await clickButton('.recipe-card', 'Zubereiten');
    await waitFor("document.querySelector('.prepare-image img')?.naturalWidth > 0");
    assert.equal(await evaluate("document.querySelector('.prepare-spices h4')?.textContent.trim()"), 'Gewürze');
    assert.deepEqual(
      await evaluate("Array.from(document.querySelectorAll('.prepare-spice-list > li'), row => row.textContent.trim())"),
      updatedSpices,
    );
    assert.deepEqual(
      await evaluate("Array.from(document.querySelectorAll('.prepare-ingredient-row > span'), row => row.textContent.trim())"),
      [cannedFood.name],
    );
    const layout = await evaluate(`(() => {
      const panel = document.querySelector('.prepare-panel');
      const image = panel.querySelector('.prepare-image');
      const description = panel.querySelector('.prepare-section');
      const imageBottom = image.getBoundingClientRect().bottom;
      const descriptionTop = description.getBoundingClientRect().top;
      panel.scrollTop = panel.scrollHeight;
      return {
        imageBottom,
        descriptionTop,
        scrolled: panel.scrollTop > 0,
        lastStepVisible: panel.querySelector('.prepare-step:last-child').getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom,
      };
    })()`);
    assert.ok(layout.imageBottom <= layout.descriptionTop, `Recipe image overlaps the description: ${JSON.stringify(layout)}`);
    assert.ok(layout.scrolled && layout.lastStepVisible, 'Preparation steps must remain reachable by scrolling');
    console.log(`PASS ${width}px recipe preparation: the image and steps stay reachable, and free-text spices appear separately`);

    const days = await evaluate(`Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() + index);
      return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
        .map(value => String(value).padStart(2, '0')).join('-');
    })`);
    const occupied = await request('/meals/logs', 'POST', {
      food_id: food.id, user_id: 1, quantity: 100, unit: 'g', meal_source: 'mealprep',
      meal_type: 'Fruehstueck', eaten_at: `${days[0]}T08:00:00`,
    });
    await request('/inventory', 'POST', { food_id: cannedFood.id, name: cannedFood.name, quantity: 2, unit: 'Dose' });
    await clickButton('.prepare-panel', 'Gericht zubereiten');
    await waitFor("document.querySelector('.prepare-stock-result.complete')?.textContent.includes('4 Portion eingelagert')");
    const prepared = (await request('/inventory')).find(row => row.name === recipe.name && row.unit === 'Portion');
    assert.equal(prepared.quantity, 4);

    const planner = '.prepared-meal-dialog[open]';
    const plannerOpen = `document.querySelector('${planner}') !== null`;
    const planButton = (day, meal) => `${planner} tbody tr:nth-child(${day + 1}) [data-meal-type="${meal}"]`;
    const preparedMeals = async () => (await request('/meals/logs')).filter(row => row.food_id === prepared.food_id);
    await clickButton('.prepare-panel', 'Portionen einplanen');
    await waitFor(plannerOpen);
    assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('${planner} time'), date => date.dateTime)`), days);
    assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('${planner} thead th'), heading => heading.textContent)`),
      ['Tag', 'Frühstück', 'Mittagessen', 'Abendessen']);
    assert.equal(await evaluate(`document.querySelector('${planButton(0, 'breakfast')}').disabled`), true);
    assert.equal(await evaluate(`document.querySelector('${planner}').scrollWidth <= document.querySelector('${planner}').clientWidth`), true);
    assert.equal(await evaluate(`document.querySelector('${planner} [type=submit]').disabled`), true);
    await click(planButton(0, 'lunch'));
    await click(planButton(3, 'breakfast'));
    await click(planButton(6, 'dinner'));
    await waitFor(`document.querySelector('${planner} .prepared-meal-count').textContent === '3 von 4 Portionen ausgewählt'`);
    assert.deepEqual(await preparedMeals(), []);
    await screenshot(`prepared-meal-plan-${width}.png`);
    await clickButton(planner, 'Plan speichern');
    await waitFor(`!(${plannerOpen}) && document.querySelector('.prepare-schedule-message')?.textContent.includes('3 Portionen')`);
    const plannedPortions = await preparedMeals();
    assert.deepEqual(plannedPortions.map(row => [row.meal_type, row.eaten_at]), [
      ['Mittagessen', `${days[0]}T12:30:00`], ['Frühstück', `${days[3]}T08:00:00`], ['Abendessen', `${days[6]}T18:30:00`],
    ]);
    assert.ok(plannedPortions.every(row => row.quantity === 1 && row.unit === 'Portion' && row.meal_source === 'mealprep'
      && row.planned_inventory_deduction && !row.inventory_deducted_at));
    assert.deepEqual(await request(`/meals/logs/${occupied.id}`), occupied);
    assert.equal((await request(`/inventory/${prepared.id}`)).quantity, 4);

    await clickButton('.prepare-panel', 'Portionen einplanen');
    await waitFor(plannerOpen);
    await click(planButton(0, 'dinner'));
    await waitFor(`document.querySelector('${planner} .prepared-meal-count').textContent === '1 von 1 Portion ausgewählt'`);
    assert.equal(await evaluate(`document.querySelector('${planButton(1, 'breakfast')}').disabled`), true);
    await clickButton(planner, 'Abbrechen');
    await waitFor(`!(${plannerOpen})`);
    assert.deepEqual(await preparedMeals(), plannedPortions);
    console.log(`PASS ${width}px prepared meal plan: seven days from today, mixed meals, occupied slots preserved and remaining portions limited`);

    await click('.prepare-panel [title="Schliessen"]');
    await click('[title="Kalorientracker"]');
    const { dayIndex, rangeLabels } = await evaluate(`(() => {
      const date = new Date();
      const dayIndex = date.getDay() === 4 ? 4 : 3;
      date.setDate(date.getDate() - (date.getDay() + 6) % 7 + dayIndex);
      const format = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' });
      const rangeLabels = Array.from({ length: 8 }, (_, offset) => {
        const next = new Date(date);
        next.setDate(next.getDate() + offset);
        return format.format(next);
      });
      return { dayIndex, rangeLabels };
    })()`);
    await click(`.nutrition-week-strip button:nth-child(${dayIndex + 1})`);
    const trackerPlanner = '.nutrition-mealprep-sheet';
    const dayCard = `${trackerPlanner} .mealprep-day-card`;
    const openTrackerPlanner = async () => {
      await click('.nutrition-tools-button');
      await click('.nutrition-tools-list button:first-child');
      await waitFor(`document.querySelector('${trackerPlanner}') !== null`);
    };
    const visibleDayLabels = () => evaluate(`Array.from(document.querySelectorAll('${dayCard}'), card =>
      card.querySelector('select').getAttribute('aria-label').slice('Frühstück '.length))`);
    await openTrackerPlanner();
    assert.deepEqual(await visibleDayLabels(), rangeLabels.slice(0, 7));
    assert.equal(await evaluate(`document.querySelector('${trackerPlanner} .mealprep-header .eyebrow').textContent`),
      `${rangeLabels[0]} – ${rangeLabels[6]}`);
    await click(`${dayCard}:nth-child(2) .mealprep-day-head`);
    await waitFor(`document.querySelector('${dayCard}:nth-child(2).selected') !== null`);
    assert.deepEqual(await visibleDayLabels(), rangeLabels.slice(0, 7));
    await click(`${trackerPlanner} [title="Schliessen"]`);
    await openTrackerPlanner();
    assert.deepEqual(await visibleDayLabels(), rangeLabels.slice(1));
    console.log(`PASS ${width}px tracker Mealprep: seven days from the selected date on every opening`);

    for (let index = 1; index <= 8; index += 1) {
      await request("/foods", "POST", { name: `Scrolltest ${index}`, product_unit_id: unit.id });
    }
    await send("Emulation.setDeviceMetricsOverride", {
      width, height: 560, deviceScaleFactor: 1, mobile: width < 760,
    });
    await send("Page.navigate", { url: frontend });
    await waitFor("document.body.innerText.includes('Kalendertest')");
    await waitFor("!document.querySelector('.loading-bar')");
    await click('[title="Kalorientracker"]');
    if (width < 760) {
      await assertNutritionHeaderPinned();
      console.log("PASS mobile tracker: date and nutrition summary stay directly below the app bar while scrolling");
    }
    await assertNutritionSheetScroll();
    console.log(`PASS ${width}px tracker add sheet: background stays in place, menu scrolls internally and chevron restores page scrolling`);
    if (width < 760) {
      await click(".nutrition-hour-add");
      await chooseSuggestionWithKeyboard(".nutrition-add-sheet", "Scrolltest 8", "Scrolltest 8", ".nutrition-pick-item");
      await waitFor("document.querySelector('.nutrition-detail-panel') !== null");
      console.log("PASS mobile search: keyboard leaves stock, shopping, recipe, and nutrition suggestions visible and clickable");
      await assertIngressKeyboardViewport();
      console.log("PASS mobile Ingress frame: suggestions use the parent window's visual viewport");
      await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: true });
      await assertOverlayKeyboardSearch();
      console.log("PASS mobile keyboard overlay: shopping and tracker suggestions stay above the keyboard without a viewport resize, including tap selection");
    }
    await assertFoodPortionConversion(kilogram);
    console.log(`PASS ${width}px two-way food conversion: main conversion in master data, stock in kg, shopping weights, recipe calories per portion and live tracker grams`);
    await assertRecipeDuplicationAndTimeFilter(food.id, width);
    console.log(`PASS ${width}px recipes: preparation and total times, drag-selectable calorie range, combined filters and independent copies`);
    await assertNestedRecipeShopping(unit);
    console.log(`PASS ${width}px nested recipes: preparation choice, cancel, shopping and direct preparation of missing portions`);
    await assertNutritionScannerAndDayNavigation(unit, width);
    console.log(`PASS ${width}px tracker: scanner opens inside the sheet, moving preserves bookings, and mobile swipe changes days`);
  }
} finally {
  await send("Page.navigate", { url: "about:blank" });
  await send("Fetch.disable");
  socket.close();
}
