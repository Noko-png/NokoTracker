export function watchSearchViewport() {
  const mobile = window.matchMedia("(max-width: 760px), (pointer: coarse)");
  const viewport = window.visualViewport;
  // Home Assistant's same-origin Ingress frame shares the parent's visible viewport.
  const frame = window.frameElement;
  const parentViewport = frame ? window.parent.visualViewport : null;
  const root = document.documentElement;
  let animation = 0;
  let revealPending = false;

  function clearViewport() {
    root.style.removeProperty("--search-viewport-top");
    root.style.removeProperty("--search-viewport-height");
    root.style.removeProperty("--search-viewport-bottom-inset");
  }

  function update() {
    animation = 0;
    const reveal = revealPending;
    revealPending = false;
    if (!mobile.matches || (viewport && viewport.scale !== 1) ||
        (parentViewport && parentViewport.scale !== 1)) {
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

    root.style.setProperty("--search-viewport-top", `${top}px`);
    root.style.setProperty("--search-viewport-height", `${bottom - top}px`);
    root.style.setProperty("--search-viewport-bottom-inset", `${Math.max(0, root.clientHeight - bottom)}px`);
    const input = document.activeElement;
    if (!reveal || !(input instanceof HTMLInputElement)) return;
    const region = input.closest("[data-search-region]");
    if (!region) return;

    const panel = input.closest<HTMLElement>("[data-search-scroll]");
    const panelRect = panel?.getBoundingClientRect();
    const visibleTop = Math.max(top, panelRect?.top ?? top) + 10;
    const visibleBottom = Math.min(bottom, panelRect?.bottom ?? bottom) - 10;
    if (visibleBottom <= visibleTop) return;
    const field = input.getBoundingClientRect();
    const results = region.querySelector('[role="listbox"], [data-search-results] > :first-child');
    const targetBottom = Math.max(field.bottom, results?.getBoundingClientRect().bottom ?? 0);
    const targetHeight = Math.min(targetBottom - field.top, visibleBottom - visibleTop);
    const visibleFieldTop = Math.min(Math.max(field.top, visibleTop), visibleBottom - targetHeight);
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
  const updateOnScroll = () => scheduleUpdate(false);
  function revealSearchField(event: Event) {
    if (event.target instanceof HTMLInputElement && event.target.closest("[data-search-region]")) {
      scheduleUpdate(true);
    }
  }

  window.addEventListener("resize", revealOnResize);
  mobile.addEventListener("change", revealOnResize);
  viewport?.addEventListener("resize", revealOnResize);
  viewport?.addEventListener("scroll", updateOnScroll);
  parentViewport?.addEventListener("resize", revealOnResize);
  parentViewport?.addEventListener("scroll", updateOnScroll);
  if (frame) window.parent.addEventListener("scroll", updateOnScroll);
  document.addEventListener("focusin", revealSearchField);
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
    if (frame) window.parent.removeEventListener("scroll", updateOnScroll);
    document.removeEventListener("focusin", revealSearchField);
    document.removeEventListener("input", revealSearchField);
    clearViewport();
  };
}
