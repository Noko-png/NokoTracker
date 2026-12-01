export function watchSearchViewport() {
  const mobile = window.matchMedia("(max-width: 760px), (pointer: coarse)");
  const viewport = window.visualViewport;
  // Home Assistant's same-origin Ingress frame shares the parent's visible viewport.
  const frame = window.frameElement;
  const parentViewport = frame ? window.parent.visualViewport : null;
  const root = document.documentElement;
  let animation = 0;
  let revealPending = false;
  let revealUntil = 0;
  let idleHeight = 0;
  let keyboardResizeSeen = false;
  let typedField: HTMLInputElement | null = null;

  function clearViewport() {
    root.style.removeProperty("--search-viewport-top");
    root.style.removeProperty("--search-viewport-height");
    root.style.removeProperty("--search-viewport-bottom-inset");
    root.style.removeProperty("--search-editor-height");
    root.style.removeProperty("--search-results-height");
    root.removeAttribute("data-search-editing");
  }

  function update() {
    animation = 0;
    const reveal = revealPending;
    revealPending = false;
    if (!mobile.matches) {
      clearViewport();
      return;
    }

    let top = viewport?.offsetTop ?? 0;
    let bottom = top + (viewport?.height ?? root.clientHeight);
    if (frame && parentViewport) {
      const padding = parseFloat(window.parent.getComputedStyle(frame).paddingTop) || 0;
      const frameTop = frame.getBoundingClientRect().top + frame.clientTop + padding;
      const parentTop = parentViewport.offsetTop - frameTop;
      top = Math.max(top, parentTop);
      bottom = Math.min(bottom, parentTop + parentViewport.height);
    }
    if (bottom <= top) {
      clearViewport();
      return;
    }

    const activeElement = document.activeElement;
    const input = activeElement instanceof HTMLInputElement ? activeElement : null;
    const region = input?.closest("[data-search-region]");
    const results = region?.querySelector('[role="listbox"], [data-search-results]');
    const height = bottom - top;
    if (!region) {
      idleHeight = height;
      keyboardResizeSeen = false;
      typedField = null;
    }

    const keyboardResized = Math.max(idleHeight - height, root.clientHeight - bottom) >= 100;
    if (region && keyboardResized) keyboardResizeSeen = true;
    const typing = Boolean(input && input === typedField);
    // Some mobile WebViews overlay the keyboard without shrinking either viewport.
    const estimateKeyboard = typing && Boolean(results) && navigator.maxTouchPoints > 0 && !keyboardResizeSeen;
    const editorHeight = estimateKeyboard ? height * 0.46 : height;
    const editorBottom = top + editorHeight;
    const editing = Boolean(results) && (typing || keyboardResized);

    root.style.setProperty("--search-viewport-top", `${top}px`);
    root.style.setProperty("--search-viewport-height", `${height}px`);
    root.style.setProperty("--search-editor-height", `${editorHeight}px`);
    root.style.setProperty("--search-viewport-bottom-inset", `${Math.max(0, root.clientHeight - editorBottom)}px`);
    root.toggleAttribute("data-search-editing", editing);
    if (!editing) root.style.removeProperty("--search-results-height");
    if (!input || !region) return;

    const panel = input.closest<HTMLElement>("[data-search-scroll]");
    const panelRect = panel?.getBoundingClientRect();
    const header = panel ? null : document.querySelector<HTMLElement>(".mobile-app-bar");
    const visibleTop = Math.max(top, panelRect?.top ?? top, header?.getBoundingClientRect().bottom ?? top) + 10;
    const visibleBottom = Math.min(editorBottom, panelRect?.bottom ?? editorBottom) - 10;
    if (visibleBottom <= visibleTop) return;
    const field = input.getBoundingClientRect();
    if (editing && results) {
      const fieldAndGap = results.getBoundingClientRect().top - field.top;
      const resultsHeight = Math.min(280, Math.max(0, visibleBottom - visibleTop - fieldAndGap));
      root.style.setProperty("--search-results-height", `${resultsHeight}px`);
    }
    if (!reveal) return;

    const visibleResults = !editing && results?.matches('[data-search-results="nutrition"]')
      ? results.firstElementChild
      : results;
    const targetBottom = Math.max(field.bottom, visibleResults?.getBoundingClientRect().bottom ?? 0);
    const targetHeight = Math.min(targetBottom - field.top, visibleBottom - visibleTop);
    const visibleFieldTop = estimateKeyboard
      ? visibleTop
      : Math.min(Math.max(field.top, visibleTop), visibleBottom - targetHeight);
    const delta = field.top - visibleFieldTop;
    if (delta === 0) return;
    if (panel) {
      panel.scrollTop += delta;
    } else {
      window.scrollBy(0, delta);
    }
  }

  function scheduleUpdate(reveal: boolean) {
    revealPending ||= reveal;
    if (!animation) animation = window.requestAnimationFrame(update);
  }

  const revealOnResize = () => scheduleUpdate(true);
  const updateOnScroll = () => scheduleUpdate(window.performance.now() < revealUntil);
  const measureViewport = () => scheduleUpdate(false);
  function revealSearchField(event: Event) {
    if (event.target instanceof HTMLInputElement && event.target.closest("[data-search-region]")) {
      if (event.type === "input") typedField = event.target;
      revealUntil = window.performance.now() + 500;
      scheduleUpdate(true);
    }
  }

  window.addEventListener("resize", revealOnResize);
  mobile.addEventListener("change", revealOnResize);
  viewport?.addEventListener("resize", revealOnResize);
  viewport?.addEventListener("scroll", updateOnScroll);
  parentViewport?.addEventListener("resize", revealOnResize);
  parentViewport?.addEventListener("scroll", updateOnScroll);
  if (frame) window.parent.addEventListener("scroll", measureViewport);
  document.addEventListener("focusin", revealSearchField);
  document.addEventListener("focusout", measureViewport);
  document.addEventListener("input", revealSearchField);
  scheduleUpdate(true);

  return () => {
    window.cancelAnimationFrame(animation);
    window.removeEventListener("resize", revealOnResize);
    mobile.removeEventListener("change", revealOnResize);
    viewport?.removeEventListener("resize", revealOnResize);
    viewport?.removeEventListener("scroll", updateOnScroll);
    parentViewport?.removeEventListener("resize", revealOnResize);
    parentViewport?.removeEventListener("scroll", updateOnScroll);
    if (frame) window.parent.removeEventListener("scroll", measureViewport);
    document.removeEventListener("focusin", revealSearchField);
    document.removeEventListener("focusout", measureViewport);
    document.removeEventListener("input", revealSearchField);
    clearViewport();
  };
}
