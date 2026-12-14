
(() => {
  "use strict";
  const view = document.getElementById("purchasing-view");
  if (!view) return;

  const moduleMap = {
    supplier: { id: "pb-suppliers", section: "suppliers", label: "供应商管理" },
    selection: { id: "pb-selection", section: "selection", label: "自选品管理" }
  };
  let scheduled = false;
  let applying = false;
  let restoring = false;
  let desiredManagementTab = null;
  let desiredProcessTab = null;
  let supplierTargetButton = document.getElementById("st-open-targets");
  let selectionPeriod = null;
  const defaultSelectionChainCounts = { "0": 6, "1": 6, "2": 6, "3": 6 };
  const selectionChainOptions = [
    ["all", "全部"],
    ["2", "环境"],
    ["0", "清洁"],
    ["1", "厨电"],
    ["3", "个护&健康"]
  ];

  function removeFirstLevelEntries() {
    view.querySelectorAll('.pb-nav a[href="#pb-suppliers"], .pb-nav a[href="#pb-selection"]')
      .forEach((anchor) => anchor.remove());
    for (const { id } of Object.values(moduleMap)) {
      const source = view.querySelector(`:scope > #${id}`);
      if (!source) continue;
      source.hidden = true;
      source.setAttribute("aria-hidden", "true");
    }
    if (location.hash === "#pb-suppliers" || location.hash === "#pb-selection") {
      history.replaceState(null, "", `${location.pathname}${location.search}#pb-management`);
    }
  }

  function renameProcessTab(management) {
    const supplierTab = management.querySelector('[data-pb-tab="process"][data-value="supplier"]');
    if (supplierTab && supplierTab.textContent.trim() !== "供应商管理") {
      supplierTab.textContent = "供应商管理";
    }
  }

  function currentProcessTab(content) {
    const active = content.querySelector('[data-pb-tab="process"].active, [data-pb-tab="process"][aria-pressed="true"]');
    return active?.dataset.value || "supplier";
  }

  function currentManagementTab(content) {
    const scope = content.closest("#pb-management") || content;
    const active = content.querySelector('[data-pb-tab="management"].active, [data-pb-tab="management"][aria-pressed="true"]')
      || scope.querySelector('[data-pb-tab="management"].active, [data-pb-tab="management"][aria-pressed="true"]');
    return active?.dataset.value || "score";
  }

  function rememberTabState(event) {
    const tab = event.target.closest('#pb-management [data-pb-tab]');
    if (!tab) return;
    const management = document.getElementById("pb-management");
    if (!management) return;
    if (tab.dataset.pbTab === "management") {
      desiredManagementTab = tab.dataset.value;
      management.dataset.pmManagementTab = desiredManagementTab;
    }
    if (tab.dataset.pbTab === "process") {
      desiredManagementTab = "process";
      desiredProcessTab = tab.dataset.value;
      management.dataset.pmManagementTab = desiredManagementTab;
      management.dataset.pmProcessTab = desiredProcessTab;
    }
  }

  function restoreTabState(management, content) {
    /*
     * 常驻面板的首次预热会依次装配各模块。此时只允许模块完成自己的
     * 初始化，不能让旧的“恢复上次 TAB”逻辑反向 click 并打断预热队列。
     */
    if (content.dataset.pmFastPreparing === "true") return true;
    /*
     * 局部切换器会先写入 data-pm-*，再在下一帧替换内容。旧恢复逻辑必须
     * 以这次请求为准；内容处于 aria-busy 时更不能点击上一个 TAB 把请求撤销。
     */
    if (management.dataset.pmManagementTab) {
      desiredManagementTab = management.dataset.pmManagementTab;
    }
    if (management.dataset.pmProcessTab) {
      desiredProcessTab = management.dataset.pmProcessTab;
    }
    if (content.hasAttribute("aria-busy")) return false;
    const activeManagement = currentManagementTab(content);
    if (!desiredManagementTab) {
      desiredManagementTab = management.dataset.pmManagementTab || activeManagement;
    }
    management.dataset.pmManagementTab = desiredManagementTab;
    const desiredManagement = desiredManagementTab;
    if (!restoring && desiredManagement && activeManagement !== desiredManagement) {
      const target = management.querySelector(
        `:scope > .sectionhead [data-pb-tab="management"][data-value="${desiredManagement}"]`
      ) || content.querySelector(
        `[data-pb-tab="management"][data-value="${desiredManagement}"]`
      );
      if (target) {
        restoring = true;
        target.click();
        restoring = false;
        schedule();
        return false;
      }
    }
    if (activeManagement !== "process") return true;

    const activeProcess = currentProcessTab(content);
    if (!desiredProcessTab) {
      desiredProcessTab = management.dataset.pmProcessTab || activeProcess;
    }
    management.dataset.pmProcessTab = desiredProcessTab;
    const desiredProcess = desiredProcessTab;
    if (!restoring && desiredProcess && activeProcess !== desiredProcess) {
      const target = content.querySelector(
        `[data-pb-tab="process"][data-value="${desiredProcess}"]`
      );
      if (target) {
        restoring = true;
        target.click();
        restoring = false;
        schedule();
        return false;
      }
    }
    return true;
  }

  function processTabHost(content) {
    return content.querySelector('[data-pb-tab="process"]')?.parentElement || null;
  }

  function enhanceProcessTabs(content) {
    const host = processTabHost(content);
    if (!host) return;
    host.classList.add("pm-process-tabs");
    host.setAttribute("role", "tablist");
    host.setAttribute("aria-label", "关键指标大盘模块");
    host.querySelectorAll('[data-pb-tab="process"]').forEach((tab) => {
      const selected = tab.classList.contains("active") || tab.getAttribute("aria-pressed") === "true";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
  }

  function ensureSelectionChainSelect() {
    let chainSelect = document.getElementById("pb-chain");
    if (chainSelect) {
      window.__pmSelectionChainValue__ = chainSelect.value;
      chainSelect.hidden = true;
      chainSelect.tabIndex = -1;
      chainSelect.setAttribute("aria-hidden", "true");
      chainSelect.dataset.pmSelectionChainSource = "true";
      return chainSelect;
    }
    chainSelect = document.createElement("select");
    chainSelect.id = "pb-chain";
    chainSelect.hidden = true;
    chainSelect.tabIndex = -1;
    chainSelect.setAttribute("aria-hidden", "true");
    chainSelect.dataset.pmSelectionChainSource = "true";
    selectionChainOptions.forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value === "all" ? "全部品类" : label;
      chainSelect.append(option);
    });
    const remembered = window.__pmSelectionChainValue__ || "all";
    chainSelect.value = [...chainSelect.options].some((option) => option.value === remembered)
      ? remembered
      : "all";
    return chainSelect;
  }

  function buildSelectionChainControls() {
    const chainSelect = ensureSelectionChainSelect();
    const total = Object.values(defaultSelectionChainCounts).reduce((sum, count) => sum + count, 0);
    const control = document.createElement("div");
    control.className = "pm-quote-chain-in-tabs pm-selection-chain-in-tabs pb-risk-facet-group pb-risk-chain-group";
    control.setAttribute("role", "group");
    control.setAttribute("aria-label", "自选品管理链群筛选");
    if (chainSelect.dataset.pmSelectionChainSource === "true") control.append(chainSelect);
    selectionChainOptions.forEach(([value, name]) => {
      const count = value === "all" ? total : defaultSelectionChainCounts[value] ?? 0;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.selectionChain = value;
      button.setAttribute("aria-pressed", String(chainSelect.value === value));
      button.setAttribute("aria-label", `${name}链群，${count}项自选品`);
      const text = document.createElement("span");
      text.textContent = name;
      const badge = document.createElement("b");
      badge.textContent = String(count);
      button.append(text, badge);
      control.append(button);
    });
    return control;
  }

  function syncSupplierTargetButton(content, activeKey) {
    const host = processTabHost(content);
    if (!host) return;

    supplierTargetButton ||= document.getElementById("st-open-targets");
    if (!supplierTargetButton) return;
    if (activeKey !== "supplier") {
      supplierTargetButton.hidden = true;
      if (supplierTargetButton.parentElement === host) supplierTargetButton.remove();
      return;
    }

    supplierTargetButton.hidden = false;
    supplierTargetButton.setAttribute("aria-label", "配置供应商目标");
    if (supplierTargetButton.parentElement !== host || supplierTargetButton !== host.lastElementChild) {
      host.append(supplierTargetButton);
    }
  }

  function clearAfter(host) {
    let node = host.nextSibling;
    while (node) {
      const next = node.nextSibling;
      node.remove();
      node = next;
    }
  }

  function buildIntegratedSection(source, config) {
    source.classList.add("pm-integrated-section");
    source.dataset.pbSection = config.section;
    source.hidden = false;
    source.removeAttribute("aria-hidden");

    const wrapper = document.createElement("div");
    wrapper.className = "pm-integrated-module";
    wrapper.dataset.pmIntegratedModule = config.section;
    wrapper.append(source);
    return wrapper;
  }

  function mountSelectionPeriod(tabs, source, activeKey) {
    if (activeKey !== "selection") return;
    const currentContext = tabs.querySelector(":scope > .pm-selection-context-in-tabs");
    const period = source.querySelector(':scope > .sectionhead > [data-pb-period="selection"]')
      || currentContext?.querySelector(':scope > .pm-selection-period-in-tabs[data-pb-period="selection"]')
      || selectionPeriod;
    if (!period || (currentContext && period.parentElement === currentContext)) return;
    selectionPeriod = period;
    period.classList.add("pm-selection-period-in-tabs");
    period.setAttribute("aria-label", "自选品管理统计时间");
    const context = document.createElement("div");
    context.className = "pm-selection-context-in-tabs";
    const chainControl = buildSelectionChainControls();
    if (chainControl) context.append(chainControl);
    context.append(period);
    if (currentContext) currentContext.replaceWith(context);
    else tabs.append(context);
  }

  function restoreSelectionPeriod(tabs) {
    const context = tabs.querySelector(":scope > .pm-selection-context-in-tabs");
    if (!context) return;
    const period = context.querySelector(":scope > .pm-selection-period-in-tabs");
    if (period) {
      selectionPeriod = period;
      period.classList.remove("pm-selection-period-in-tabs");
      period.removeAttribute("aria-label");
      document.querySelector("#pb-selection > .sectionhead")?.append(period);
    }
    context.remove();
  }

  function handleSelectionChainClick(event) {
    const trigger = event.target.closest?.("[data-selection-chain]");
    if (!trigger) return;
    const chainSelect = document.getElementById("pb-chain");
    if (!chainSelect || ![...chainSelect.options].some((option) => option.value === trigger.dataset.selectionChain)) return;
    event.preventDefault();
    event.stopPropagation();
    if (chainSelect.value === trigger.dataset.selectionChain) return;
    chainSelect.value = trigger.dataset.selectionChain;
    window.__pmSelectionChainValue__ = chainSelect.value;
    chainSelect.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function mountActiveModule() {
    if (applying) return;
    applying = true;
    try {
      const management = document.getElementById("pb-management");
      const content = management?.querySelector(":scope > .pb-content");
      if (!management || !content) return;
      /* 快速切换面板已接管内容缓存，禁止旧观察器在每次节点交换后重建模块。 */
      if (content.dataset.pmFastShell === "true") return;
      removeFirstLevelEntries();
      renameProcessTab(management);
      if (!restoreTabState(management, content)) return;
      const isFastPreparing = content.dataset.pmFastPreparing === "true";
      enhanceProcessTabs(content);
      if (isFastPreparing
        ? management.dataset.pmManagementTab !== "process"
        : currentManagementTab(content) !== "process") return;

      const activeKey = isFastPreparing
        ? management.dataset.pmProcessTab || currentProcessTab(content)
        : desiredProcessTab || currentProcessTab(content);
      const tabs = processTabHost(content);
      if (!tabs) return;
      if (activeKey !== "selection") restoreSelectionPeriod(tabs);
      syncSupplierTargetButton(content, activeKey);
      if (activeKey === "quote" || !moduleMap[activeKey]) return;
      const config = moduleMap[activeKey];

      const directSource = view.querySelector(`:scope > #${config.id}`);
      const integrated = content.querySelector(`:scope > .pm-integrated-module[data-pm-integrated-module="${config.section}"]`);
      if (!directSource) {
        if (integrated) {
          const mountedSource = integrated.querySelector(":scope > .pm-integrated-section");
          if (mountedSource) {
            mountSelectionPeriod(tabs, mountedSource, activeKey);
          }
          return;
        }
        schedule();
        return;
      }

      clearAfter(tabs);
      mountSelectionPeriod(tabs, directSource, activeKey);
      content.append(buildIntegratedSection(directSource, config));
      if (activeKey === "selection") {
        directSource.dispatchEvent(new CustomEvent("pb:section-rendered", {
          bubbles: true, detail: { section: "selection" }
        }));
      }
    } finally {
      applying = false;
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      mountActiveModule();
    });
  }

  const previousAfterRender = window.__PROCUREMENT_PARITY_AFTER_RENDER__;
  window.__PROCUREMENT_PARITY_AFTER_RENDER__ = function (...args) {
    const result = previousAfterRender?.apply(this, args);
    schedule();
    return result;
  };

  view.addEventListener("click", handleSelectionChainClick);
  view.addEventListener("click", rememberTabState);
  view.addEventListener("pb:management-rendered", schedule);
  new MutationObserver(schedule).observe(view, { childList: true, subtree: false });
  schedule();
})();
