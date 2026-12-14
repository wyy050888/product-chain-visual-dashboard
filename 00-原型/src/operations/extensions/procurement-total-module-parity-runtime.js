
(() => {
  "use strict";
  const view = document.getElementById("purchasing-view");
  if (!view) return;
  const entries = ["new", "projects", "lifecycle", "matrix"].map((id) => {
    const section = document.getElementById(id);
    if (!section?.parentNode) return null;
    const marker = document.createComment(`产品链总看板 ${id} 模块原位`);
    section.before(marker);
    return { id, section, marker };
  }).filter(Boolean);
  if (entries.length !== 4) return;
  const projectSection = entries.find((entry) => entry.id === "projects").section;
  let directorProjectDepartment = "全部";
  let directorProjectFilter = [];
  let procurementProjectDepartment = "全部";
  let procurementMounted = false;

  function selectedProjectDepartment() {
    return projectSection.querySelector('.pp-dept-options [data-pp-risk-department][aria-pressed="true"]')
      ?.dataset.ppRiskDepartment || "全部";
  }

  function selectProjectDepartment(department) {
    const button = [...projectSection.querySelectorAll('.pp-dept-options [data-pp-risk-department]')]
      .find((item) => item.dataset.ppRiskDepartment === department);
    if (!button || button.getAttribute("aria-pressed") === "true") return;
    const focused = document.activeElement;
    button.click();
    if (focused instanceof HTMLElement && focused.isConnected && focused !== document.body) {
      focused.focus({ preventScroll: true });
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  function selectedProjectFilter() {
    const select = projectSection.querySelector("#pp-filter-department");
    return [...(select?.selectedOptions || [])].map((option) => option.value)
      .filter((value) => value !== "all");
  }

  function setProjectFilter(values) {
    const select = projectSection.querySelector("#pp-filter-department");
    if (!select) return;
    const wanted = values.length ? values : ["all"];
    const current = [...select.selectedOptions].map((option) => option.value);
    if (current.length === wanted.length && current.every((value) => wanted.includes(value))) return;
    for (const option of select.options) option.selected = wanted.includes(option.value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function restore() {
    for (const { section, marker } of entries) {
      if (section.previousSibling !== marker || section.parentNode !== marker.parentNode) {
        marker.after(section);
      }
    }
  }

  function restoreForExit() {
    if (!procurementMounted) { restore(); return; }
    procurementProjectDepartment = selectedProjectDepartment();
    restore();
    setProjectFilter(directorProjectFilter);
    selectProjectDepartment(directorProjectDepartment);
    procurementMounted = false;
  }

  function mount() {
    if (view.hidden) { restoreForExit(); return; }
    const enteringProcurement = !procurementMounted;
    if (!procurementMounted) {
      directorProjectDepartment = selectedProjectDepartment();
      directorProjectFilter = selectedProjectFilter();
      procurementMounted = true;
    }
    for (const { id, section } of entries) {
      const wrapper = view.querySelector(`#pb-${id}`);
      const content = wrapper?.querySelector(":scope > .pb-content");
      if (!content) continue;
      wrapper.classList.add("pb-total-parity");
      if (section.parentNode !== content || content.children.length !== 1) {
        content.replaceChildren(section);
      }
      section.hidden = false;
    }
    if (projectSection.closest("#pb-projects.pb-total-parity")) {
      setProjectFilter(["采购部"]);
      if (enteringProcurement) selectProjectDepartment(procurementProjectDepartment);
    }
  }

  function copyDirectChildStyles() {
    if (document.getElementById("procurement-total-module-layout-aliases")) return;
    const mapped = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (/\.page\s*>/.test(rule.cssText)) {
            mapped.push(rule.cssText.replace(/\.page\s*>\s*/g,
              ".page #purchasing-view .pb-total-parity > .pb-content > "));
          }
        }
      } catch { /* 跳过无法读取的外部样式表。 */ }
    }
    if (!mapped.length) return;
    const aliases = document.createElement("style");
    aliases.id = "procurement-total-module-layout-aliases";
    aliases.textContent = mapped.join("\n");
    document.head.append(aliases);
  }

  window.__PROCUREMENT_PARITY_BEFORE_RENDER__ = restore;
  window.__PROCUREMENT_PARITY_AFTER_RENDER__ = mount;
  window.__PROCUREMENT_PARITY_RESTORE__ = restoreForExit;
  copyDirectChildStyles();
  mount();
  new MutationObserver(mount).observe(view, {
    childList: true,
    attributes: true,
    attributeFilter: ["hidden"]
  });
  new MutationObserver(() => {
    if (!view.hidden && projectSection.closest("#pb-projects.pb-total-parity")) {
      setProjectFilter(["采购部"]);
    }
  }).observe(projectSection, { childList: true, subtree: true });
})();
