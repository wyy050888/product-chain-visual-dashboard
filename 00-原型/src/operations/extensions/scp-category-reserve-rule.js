
(() => {
  const triggerSelector = "#suppliergrid [data-scp-category-help]";

  function append(parent, tagName, text, className = "") {
    const node = document.createElement(tagName);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function positionTooltip(trigger, tooltip) {
    const triggerBox = trigger.getBoundingClientRect();
    const tooltipBox = tooltip.getBoundingClientRect();
    const left = Math.max(8, Math.min(innerWidth - tooltipBox.width - 8, triggerBox.left - 8));
    const below = triggerBox.bottom + 9;
    const top = below + tooltipBox.height <= innerHeight - 8
      ? below
      : Math.max(8, triggerBox.top - tooltipBox.height - 9);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function renderCategoryReserveRule(trigger) {
    const tooltip = document.getElementById("metric-tooltip");
    if (!tooltip || !trigger.isConnected) return;

    tooltip.className = "metric-tooltip metric-tooltip-scp-sourcing";
    tooltip.hidden = false;
    tooltip.replaceChildren();
    append(tooltip, "h4", "类目准入储备预警");

    const rules = append(tooltip, "div", "", "scp-sourcing-rules scp-category-rules");
    const rule = append(rules, "div", "", "scp-sourcing-rule");
    append(rule, "span", "准入储备数量");
    append(rule, "strong", "＜3");
    append(tooltip, "p", "三级产品类目的准入储备数量低于 3 家时触发预警。", "scp-sourcing-note");

    trigger.setAttribute("aria-describedby", "metric-tooltip");
    positionTooltip(trigger, tooltip);
  }

  function scheduleRuleRender(trigger) {
    if (!trigger) return;
    queueMicrotask(() => {
      renderCategoryReserveRule(trigger);
      requestAnimationFrame(() => {
        const tooltip = document.getElementById("metric-tooltip");
        if (tooltip && !tooltip.hidden && trigger.isConnected) positionTooltip(trigger, tooltip);
      });
    });
  }

  function categoryTriggerFrom(event) {
    return event.target.closest?.(triggerSelector) || null;
  }

  document.addEventListener("pointerover", (event) => scheduleRuleRender(categoryTriggerFrom(event)));
  document.addEventListener("focusin", (event) => scheduleRuleRender(categoryTriggerFrom(event)));
  document.addEventListener("click", (event) => scheduleRuleRender(categoryTriggerFrom(event)), true);
  document.addEventListener("keydown", (event) => {
    if (["Enter", " "].includes(event.key)) scheduleRuleRender(categoryTriggerFrom(event));
  }, true);
})();
