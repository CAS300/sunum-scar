(() => {
  "use strict";

  const get = id => document.getElementById(id);
  const viewport = get("viewport");
  const stage = get("stage");
  const drawer = get("notes-drawer");
  const overview = get("overview");
  const slides = Array.from(stage.querySelectorAll(".slide[data-id]"));
  const indices = new Map(slides.map((slide, i) => [slide.dataset.id, i]));
  const scenes = new Map();
  const staticQuery = new URLSearchParams(location.search).get("static") === "1";
  let active = null;
  let scene = null;
  let running = false;

  function setStatic() {
    // Motion is the lesson content here, so the OS "reduce motion" setting is
    // deliberately ignored; ?static=1 is the explicit still version.
    if (staticQuery) document.documentElement.dataset.static = "1";
    else delete document.documentElement.dataset.static;
  }

  function resize() {
    const scale = Math.min(viewport.clientWidth / 1920, viewport.clientHeight / 1080);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }

  function emit(type, state, dir) {
    const { id, step } = state;
    document.dispatchEvent(new CustomEvent(type, { detail: { id, step, dir } }));
  }

  function canPlay() {
    return !document.hidden && overview.hidden && document.documentElement.dataset.static !== "1";
  }

  function syncPlayback() {
    const play = Boolean(scene && canPlay());
    if (play === running) return;
    running = play;
    if (play) scene.api.resume?.();
    else scene?.api.pause?.();
  }

  function attachScene(key, slide) {
    const factory = window.deckSceneFactory(key);
    if (!factory) return null;
    const slot = slide.querySelector("[data-scene-slot]") || slide;
    let entry = scenes.get(key);
    if (entry) {
      if (entry.host.parentElement !== slot) slot.append(entry.host);
      return entry;
    }

    const host = document.createElement("div");
    host.className = "scene-host";
    slot.append(host);
    const api = factory(host);
    api.mount?.(host);
    entry = { host, api, key };
    scenes.set(key, entry);
    return entry;
  }

  const stepNumber = value => Math.max(0, Math.trunc(Number(value)) || 0);
  function bounds(slide) {
    const fragments = Array.from(slide.querySelectorAll("[data-step]"));
    const fragmentEnd = Math.max(0, ...fragments.map(el => stepNumber(el.dataset.step)));
    const sceneEnd = stepNumber(scene?.api.steps);
    const firstStep = stepNumber(slide.dataset.sceneStep);
    if (!slide.hasAttribute("data-scene-step")) {
      const steps = Math.max(fragmentEnd, sceneEnd);
      return { firstStep, lastStep: steps, steps };
    }

    // One frame per mapped slide on the normal route. A hash may select
    // another shared frame directly, even before a scene is registered.
    const mappedSteps = slides.filter(el => el.dataset.scene === slide.dataset.scene)
      .map(el => stepNumber(el.dataset.sceneStep));
    const lastStep = firstStep + fragmentEnd;
    return { firstStep, lastStep, steps: Math.max(lastStep, sceneEnd, ...mappedSteps) };
  }

  function renderNotes(slide) {
    drawer.replaceChildren();
    const notes = slide.querySelector("aside.notes");
    if (notes) drawer.append(...Array.from(notes.childNodes, node => node.cloneNode(true)));
  }

  function move(index, requested, dir, atEnd = false) {
    const slide = slides[index];
    if (!slide) return;
    const id = slide.dataset.id;
    const changed = index !== active?.index;
    const key = slide.dataset.scene || id;
    if (changed && active) {
      emit("slide:leave", active, dir);
      if (scene && scene.key !== key) {
        if (running) scene.api.pause?.();
        running = false;
      }
      const previous = slides[active.index];
      previous.hidden = true;
      previous.classList.remove("is-active");
    }

    slide.hidden = false;
    slide.classList.add("is-active");
    const previousScene = scene;
    scene = attachScene(key, slide);
    const { firstStep, lastStep, steps } = bounds(slide);
    const step = requested == null ? (atEnd ? lastStep : firstStep)
      : Math.min(stepNumber(requested), steps);
    if (scene !== previousScene) scene?.api.reset?.();
    active = { id, index, step, steps, firstStep, lastStep };

    for (const el of slide.querySelectorAll("[data-step]")) {
      const visible = stepNumber(el.dataset.step) <= step - firstStep;
      el.classList.toggle("is-on", visible);
      el.setAttribute("aria-hidden", String(!visible));
    }
    if (scene && scene !== previousScene && !canPlay()) {
      scene.api.pause?.();
    }
    scene?.api.step?.(step, dir);
    syncPlayback();
    if (changed) renderNotes(slide);
    get("deck-ui").hidden = index === 0;
    get("counter").textContent = `${index + 1} / ${slides.length}`;
    const dots = get("step-dots");
    if (dots) {
      const total = Math.max(1, lastStep - firstStep + 1);
      const filled = Math.max(1, Math.min(total, step - firstStep + 1));
      dots.replaceChildren(...Array.from({ length: total }, (_, i) => {
        const dot = document.createElement("span");
        dot.className = i < filled ? "dot is-on" : "dot";
        return dot;
      }));
    }
    get("progress").style.transform = `scaleX(${(index + 1) / slides.length})`;
    for (const button of overview.querySelectorAll("button")) {
      if (button.dataset.target === id) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    }
    const hash = `#${id}${step === firstStep ? "" : "/" + step}`;
    if (location.hash !== hash) history.replaceState(null, "", hash);
    if (changed) emit("slide:enter", active, dir);
    emit("step", active, dir);
  }

  function go(id, step) {
    const index = indices.get(id);
    if (index === undefined) return;
    const delta = index - (active?.index ?? index);
    const dir = Math.sign(delta || ((step ?? stepNumber(slides[index].dataset.sceneStep)) - (active?.step ?? 0)));
    move(index, step, dir);
  }

  function next() {
    const { index, step, lastStep } = active;
    if (step < lastStep) move(index, step + 1, 1);
    else if (index + 1 < slides.length) move(index + 1, undefined, 1);
  }

  function prev() {
    const { index, step, firstStep, lastStep } = active;
    if (step > firstStep && step <= lastStep) move(index, step - 1, -1);
    else if (index > 0) move(index - 1, undefined, -1, true);
  }

  function fromHash() {
    const match = /^#(S\d+)(?:\/(\d+))?$/.exec(location.hash);
    if (match && indices.has(match[1])) go(match[1], match[2]);
    else go(slides[0].dataset.id);
  }

  function toggleOverview() {
    overview.hidden = !overview.hidden;
    if (!overview.hidden) overview.querySelector('[aria-current="step"]')?.focus();
    syncPlayback();
  }

  setStatic();
  for (const slide of slides) {
    slide.hidden = true;
    const notes = slide.querySelector("aside.notes");
    if (notes) notes.hidden = true;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.target = slide.dataset.id;
    button.textContent = slide.dataset.title;
    button.addEventListener("click", () => {
      overview.hidden = true;
      go(slide.dataset.id);
    });
    overview.append(button);
  }
  overview.hidden = true;
  drawer.hidden = true;
  window.__deck = { go, next, prev, state: () => ({ ...active }) };
  window.addEventListener("hashchange", fromHash);
  document.addEventListener("visibilitychange", syncPlayback);
  window.addEventListener("pagehide", event => {
    if (running) scene.api.pause?.();
    running = false;
    if (!event.persisted) {
      for (const entry of scenes.values()) entry.api.destroy?.();
    }
  });
  window.addEventListener("pageshow", syncPlayback);
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.isContentEditable || event.target.closest?.("input, textarea, select")) return;
    const key = event.key.toLowerCase();
    if (key === "o" || (key === "escape" && !overview.hidden)) toggleOverview();
    else if (!overview.hidden) return;
    else if (key === "n") drawer.hidden = !drawer.hidden;
    else if (key === "escape" && !drawer.hidden) drawer.hidden = true;
    else if (key === "f") {
      const request = document.fullscreenElement ? document.exitFullscreen() :
        document.documentElement.requestFullscreen?.();
      request?.catch(() => {});
    } else if (["arrowright", "pagedown", " "].includes(key)) next();
    else if (["arrowleft", "pageup"].includes(key)) prev();
    else if (key === "home") go(slides[0].dataset.id);
    else if (key === "end") move(slides.length - 1, undefined, 1, true);
    else return;
    event.preventDefault();
  });
  // Right half of the screen advances, left half goes back.
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || !overview.hidden ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.("a, button, input, textarea, select, #notes-drawer, #overview")) return;
    if (event.clientX >= window.innerWidth / 2) next();
    else prev();
  });
  new ResizeObserver(resize).observe(viewport);
  resize();
  fromHash();
})();
