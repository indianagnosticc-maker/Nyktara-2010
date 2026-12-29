(() => {
  if (!matchMedia("(hover: none), (pointer: coarse)").matches) return;

  const splitSelectors = (selectorText) => selectorText.split(/,(?![^(]*\))/);

  const cleanSheet = (sheet) => {
    for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
      const rule = sheet.cssRules[i];
      if (rule.selectorText && rule.selectorText.includes(":hover")) {
        const kept = splitSelectors(rule.selectorText).filter(
          (part) => !part.replace(/:not\([^)]*\)/g, "").includes(":hover")
        );
        if (!kept.length) {
          sheet.deleteRule(i);
        } else {
          rule.selectorText = kept.join(",");
        }
      } else if (rule.cssRules && rule.cssRules.length) {
        cleanSheet(rule);
      }
    }
  };

  const run = () => {
    for (const sheet of document.styleSheets) {
      try {
        cleanSheet(sheet);
      } catch (err) {}
    }
  };

  run();
  addEventListener("load", () => {
    run();
    setTimeout(run, 1500);
  });
})();
