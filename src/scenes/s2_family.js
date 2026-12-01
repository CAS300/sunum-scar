(() => {
  "use strict";

  window.registerScene("S2", () => {
    function apply(step) {
      const card = document.getElementById("s2-scar-card");
      if (!card) return;
      if (step >= 1) card.setAttribute("transform", "translate(0, -14)");
      else card.setAttribute("transform", "translate(0, 0)");
    }

    return {
      steps: 3,
      mount() { apply(0); },
      step(n) { apply(n); },
      reset() { apply(0); },
      pause() {},
      resume() {},
      destroy() {}
    };
  });
})();
