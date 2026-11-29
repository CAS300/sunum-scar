(() => {
  "use strict";

  const factories = new Map();
  window.registerScene = (id, factory) => {
    if (typeof factory !== "function" || factories.has(id)) {
      throw new Error(`Geçersiz veya yinelenen sahne: ${id}`);
    }
    factories.set(id, factory);
  };
  window.deckSceneFactory = id => factories.get(id);
})();
