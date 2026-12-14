
(() => {
  "use strict";
  if (window.__PROCUREMENT_SWITCH_DISPLAY_FIX_20261117__) return;
  window.__PROCUREMENT_SWITCH_DISPLAY_FIX_20261117__ = true;

  const nativeRequestAnimationFrame = window.requestAnimationFrame.bind(window);
  const blockedLegacyFrames = new Set([
    "syncProcurementCurrentModule",
    "syncProcurementRiskNavigationOnScroll"
  ]);

  /* 关闭两套旧滚动高亮器，避免它们在新状态提交后再回写上一项。 */
  window.requestAnimationFrame = function procurementFastRequestAnimationFrame(callback) {
    if (typeof callback === "function" && blockedLegacyFrames.has(callback.name)) return 0;
    return nativeRequestAnimationFrame(callback);
  };

  const afterStableFrame = (callback) => {
    nativeRequestAnimationFrame(() => nativeRequestAnimationFrame(callback));
  };

  const purchasingView = document.getElementById("purchasing-view");
  let mainAlignment = null;
  let pendingRiskAlignment = null;

  function mainModuleEntries() {
    const links = purchasingView?.querySelectorAll(".pb-nav .dp-nav-links a[href^='#pb-']") || [];
    return [...links]
      .map((link) => {
        const panel = purchasingView.querySelector(link.hash);
        return panel?.parentElement === purchasingView && panel.matches(".dp-section[id]")
          ? { link, panel }
          : null;
      })
      .filter(Boolean);
  }

  function setAttributeValue(element, name, value) {
    if (element?.getAttribute(name) !== value) element?.setAttribute(name, value);
  }

  function procurementAnchorOffset() {
    return Number.parseFloat(getComputedStyle(purchasingView).getPropertyValue("--pb-anchor-offset")) || 128;
  }

  function keepMainLinkVisible(link) {
    const strip = link?.closest?.(".dp-nav-links");
    if (!strip) return;
    const stripBox = strip.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    if (linkBox.left < stripBox.left) strip.scrollLeft += linkBox.left - stripBox.left - 8;
    else if (linkBox.right > stripBox.right) strip.scrollLeft += linkBox.right - stripBox.right + 8;
  }

  function alignMainModule(panelId) {
    const alignment = { panelId };
    mainAlignment = alignment;
    const start = performance.now();
    let stableSince = start;
    const align = (now) => {
      if (mainAlignment !== alignment) return;
      const panel = document.getElementById(alignment.panelId);
      if (!panel || !purchasingView.checkVisibility()) {
        mainAlignment = null;
        return;
      }
      const maxTop = Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight);
      const targetTop = Math.max(0, Math.min(maxTop,
        window.scrollY + panel.getBoundingClientRect().top - procurementAnchorOffset()));
      if (Math.abs(window.scrollY - targetTop) > 1) {
        window.scrollTo({ top: targetTop, behavior: "instant" });
        stableSince = now;
      }
      // Deferred sections can change height as they enter or leave the viewport.
      if (now - stableSince < 120 && now - start < 360) {
        nativeRequestAnimationFrame(align);
        return;
      }
      mainAlignment = null;
      scheduleFastNavigationSync();
    };
    align(start);
  }

  function showMainModule(hash, options = {}) {
    const entries = mainModuleEntries();
    if (!entries.length) return false;
    const requested = entries.find(({ link }) => link.hash === hash) || entries[0];
    entries.forEach(({ link, panel }) => {
      const selected = link === requested.link;
      link.classList.toggle("active", selected);
      link.classList.toggle("is-current", selected);
      if (selected) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
      panel.dataset.fastMainPanel = "true";
      if (panel.hidden) panel.hidden = false;
      if (panel.inert) panel.inert = false;
      setAttributeValue(panel, "aria-hidden", "false");
      panel.classList.toggle("pb-module-current", selected);
      if (selected) panel.setAttribute("data-pb-current-module", "true");
      else panel.removeAttribute("data-pb-current-module");
    });
    purchasingView.dataset.fastMainModule = requested.panel.id;
    if (options.updateHash !== false && location.hash !== requested.link.hash) {
      history.replaceState(null, "", requested.link.hash);
    }
    if (options.scroll !== false) {
      pendingRiskAlignment = null;
      alignMainModule(requested.panel.id);
    }
    keepMainLinkVisible(requested.link);
    return true;
  }

  purchasingView?.addEventListener("click", (event) => {
    const link = event.target.closest?.(".pb-nav .dp-nav-links a[href^='#pb-']");
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const panel = purchasingView.querySelector(link.hash);
    if (!panel || panel.parentElement !== purchasingView) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showMainModule(link.hash, { updateHash: true, scroll: true });
  }, true);

  function openSelectionIntakeRoute() {
    if (location.hash !== "#pb-selection-intake") return false;
    if (!showMainModule("#pb-management", { updateHash: false, scroll: false })) return false;
    const intake = purchasingView.querySelector("#pb-selection-intake");
    if (intake?.checkVisibility()) {
      intake.scrollIntoView({ block: "start", behavior: "instant" });
    } else {
      window.__PB_MANAGEMENT_RUNTIME__.openSelectionIntake();
    }
    return true;
  }

  window.addEventListener("hashchange", () => {
    if (openSelectionIntakeRoute()) return;
    if (mainModuleEntries().some(({ link }) => link.hash === location.hash)) {
      showMainModule(location.hash, { updateHash: false, scroll: true });
    }
  });

  function keepRiskTabVisible(tab) {
    const tablist = tab?.parentElement;
    if (!tablist) return;
    const listBox = tablist.getBoundingClientRect();
    const tabBox = tab.getBoundingClientRect();
    if (tabBox.left < listBox.left) tablist.scrollLeft += tabBox.left - listBox.left - 8;
    else if (tabBox.right > listBox.right) tablist.scrollLeft += tabBox.right - listBox.right + 8;
  }

  function scrollRiskCardIntoView(riskSection, card) {
    if (!card) return;
    const stickyHead = riskSection.querySelector(":scope > .sectionhead.pb-risk-tabbed-head");
    const stickyHeight = stickyHead?.getBoundingClientRect().height || 0;
    const top = Math.max(
      0,
      window.scrollY + card.getBoundingClientRect().top - procurementAnchorOffset() - stickyHeight - 8
    );
    window.scrollTo({ top, behavior: "instant" });
  }

  function applyRiskTab(riskSection, requestedIndex, options = {}) {
    const tabs = [...riskSection.querySelectorAll(".pb-risk-header-tabs [data-pb-risk-tab]")];
    const cards = [...riskSection.querySelectorAll(".pb-risk-grid > .riskcard")];
    if (!tabs.length || !cards.length) return;
    const index = Math.max(0, Math.min(Number(requestedIndex) || 0, Math.min(tabs.length, cards.length) - 1));
    const activeTab = tabs.find((tab) => Number(tab.dataset.pbRiskTab) === index) || tabs[index];
    const activeCard = cards[index];
    riskSection.dataset.fastRiskTabs = "true";
    riskSection.dataset.fastRiskActive = String(index);
    if (riskSection.dataset.pbRiskActive !== String(index)) riskSection.dataset.pbRiskActive = String(index);
    tabs.forEach((tab) => {
      const selected = tab === activeTab;
      if (tab.hasAttribute("role")) tab.removeAttribute("role");
      if (tab.hasAttribute("aria-selected")) tab.removeAttribute("aria-selected");
      if (selected) setAttributeValue(tab, "aria-current", "location");
      else if (tab.hasAttribute("aria-current")) tab.removeAttribute("aria-current");
      tab.tabIndex = selected ? 0 : -1;
      if (cards[Number(tab.dataset.pbRiskTab)]) {
        tab.setAttribute("aria-controls", cards[Number(tab.dataset.pbRiskTab)].id);
      }
    });
    cards.forEach((card, cardIndex) => {
      const selected = cardIndex === index;
      card.classList.toggle("fast-risk-active", selected);
      if (card.hidden) card.hidden = false;
      setAttributeValue(card, "aria-hidden", "false");
      card.setAttribute("role", "region");
      if (tabs[cardIndex]?.id) card.setAttribute("aria-labelledby", tabs[cardIndex].id);
    });

    const period = riskSection.querySelector('[data-pb-period="risk"]');
    if (period && activeCard) {
      const hidePeriod = ["1", "2", "3", "4", "9"].includes(activeCard.dataset.pbRiskCategory) || activeCard.classList.contains("pb-return-ranking");
      if (period.hidden !== hidePeriod) period.hidden = hidePeriod;
      setAttributeValue(period, "aria-hidden", String(hidePeriod));
      if (!hidePeriod) {
        const action = activeCard.querySelector(":scope > .rhead > .link");
        const head = activeCard.querySelector(":scope > .rhead");
        if (action && period.nextElementSibling !== action) action.before(period);
        else if (!action && head && period.parentElement !== head) head.append(period);
      }
    }
    keepRiskTabVisible(activeTab);
    if (options.scroll === true) {
      const align = () => {
        if (activeCard.isConnected && purchasingView.checkVisibility()) scrollRiskCardIntoView(riskSection, activeCard);
      };
      pendingRiskAlignment = align;
      nativeRequestAnimationFrame(() => {
        if (pendingRiskAlignment !== align) return;
        align();
        // 前面的榜单进入视口后可能重新计算高度。
        afterStableFrame(() => {
          if (pendingRiskAlignment !== align) return;
          align();
          pendingRiskAlignment = null;
          scheduleFastNavigationSync();
        });
      });
    }
  }

  function initializeRiskTabs() {
    const riskSection = document.getElementById("pb-risk");
    const tablist = riskSection?.querySelector(".pb-risk-header-tabs");
    if (!riskSection || !tablist) return;
    if (!tablist.dataset.fastTabsReady) {
      tablist.dataset.fastTabsReady = "true";
      tablist.setAttribute("role", "navigation");
      tablist.setAttribute("aria-label", "采购部风险预警快速定位");
      tablist.addEventListener("click", (event) => {
        const tab = event.target.closest?.("[data-pb-risk-tab]");
        if (!tab) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        applyRiskTab(riskSection, tab.dataset.pbRiskTab, { scroll: true });
      }, true);
      tablist.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const tabs = [...tablist.querySelectorAll("[data-pb-risk-tab]")];
        let index = tabs.findIndex((tab) => tab.getAttribute("aria-current") === "location");
        if (index < 0) index = 0;
        if (event.key === "Home") index = 0;
        else if (event.key === "End") index = tabs.length - 1;
        else if (event.key === "ArrowLeft") index = (index - 1 + tabs.length) % tabs.length;
        else index = (index + 1) % tabs.length;
        event.preventDefault();
        event.stopImmediatePropagation();
        applyRiskTab(riskSection, tabs[index].dataset.pbRiskTab, { scroll: true });
        tabs[index].focus({ preventScroll: true });
      }, true);
    }

    const selected = Number(riskSection.dataset.fastRiskActive
      ?? riskSection.dataset.pbRiskActive
      ?? tablist.querySelector('[aria-current="location"],[aria-current="page"]')?.dataset.pbRiskTab
      ?? 0);
    applyRiskTab(riskSection, selected, { scroll: false });

    if (!riskSection.__fastRiskObserver) {
      let scheduled = false;
      riskSection.__fastRiskObserver = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        nativeRequestAnimationFrame(() => {
          scheduled = false;
          initializeRiskTabs();
        });
      });
      riskSection.__fastRiskObserver.observe(riskSection, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden", "aria-current", "aria-selected", "data-pb-risk-active"]
      });
    }
  }

  document.getElementById("pb-risk")?.addEventListener("pb:section-rendered", () => afterStableFrame(initializeRiskTabs));

  const genericImage = "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2296%22%20height%3D%2296%22%20viewBox%3D%220%200%2096%2096%22%3E%3Crect%20width%3D%2296%22%20height%3D%2296%22%20rx%3D%2212%22%20fill%3D%22%23f3f6fb%22%2F%3E%3Cpath%20d%3D%22M28%2061l13-14%2010%2010%208-8%2010%2012%22%20fill%3D%22none%22%20stroke%3D%22%23b8c4d8%22%20stroke-width%3D%224%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3Ccircle%20cx%3D%2236%22%20cy%3D%2234%22%20r%3D%226%22%20fill%3D%22%23c9d3e3%22%2F%3E%3C%2Fsvg%3E";
  document.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || image.dataset.assetFallback === "true") return;
    image.dataset.assetFallback = "true";
    if (image.matches(".platform-mark, .rp-platform-mark, .ms-platform-label img, [class*='platform'] img")) {
      image.remove();
      return;
    }
    image.src = genericImage;
  }, true);

  function syncFastMainNavigationFromScroll() {
    if (mainAlignment || !purchasingView?.checkVisibility()) return;
    const entries = mainModuleEntries();
    if (!entries.length) return;
    const activationLine = procurementAnchorOffset() + 24;
    let current = entries[0];
    entries.forEach((entry) => {
      if (entry.panel.getBoundingClientRect().top <= activationLine) current = entry;
    });
    const visibilityNeedsRepair = entries.some(({ panel }) =>
      panel.hidden || panel.inert || panel.getAttribute("aria-hidden") === "true" || getComputedStyle(panel).display === "none"
    );
    if (purchasingView.dataset.fastMainModule !== current.panel.id
      || !current.link.classList.contains("active")
      || !current.link.classList.contains("is-current")
      || visibilityNeedsRepair) {
      showMainModule(current.link.hash, { updateHash: false, scroll: false });
    }
  }

  function syncFastRiskNavigationFromScroll() {
    if (pendingRiskAlignment || !purchasingView?.checkVisibility()) return;
    const riskSection = document.getElementById("pb-risk");
    const cards = [...(riskSection?.querySelectorAll(".pb-risk-grid > .riskcard") || [])];
    if (!riskSection || !cards.length) return;
    const stickyHead = riskSection.querySelector(":scope > .sectionhead.pb-risk-tabbed-head");
    const activationLine = procurementAnchorOffset() + (stickyHead?.getBoundingClientRect().height || 0) + 24;
    const sectionBox = riskSection.getBoundingClientRect();
    if (sectionBox.top > activationLine || sectionBox.bottom < activationLine) return;
    let currentIndex = 0;
    cards.forEach((card, index) => {
      if (card.getBoundingClientRect().top <= activationLine) currentIndex = index;
    });
    if (riskSection.dataset.fastRiskActive !== String(currentIndex)) {
      applyRiskTab(riskSection, currentIndex, { scroll: false });
    }
  }

  let fastNavigationSyncScheduled = false;
  function scheduleFastNavigationSync() {
    if (fastNavigationSyncScheduled) return;
    fastNavigationSyncScheduled = true;
    nativeRequestAnimationFrame(() => {
      fastNavigationSyncScheduled = false;
      syncFastMainNavigationFromScroll();
      syncFastRiskNavigationFromScroll();
    });
  }

  for (const event of ["wheel", "touchstart"]) {
    window.addEventListener(event, () => {
      if (!mainAlignment) return;
      mainAlignment = null;
      scheduleFastNavigationSync();
    }, { passive: true });
  }
  window.addEventListener("scroll", scheduleFastNavigationSync, { passive: true });
  window.addEventListener("resize", scheduleFastNavigationSync, { passive: true });
  document.addEventListener("pb:management-rendered", scheduleFastNavigationSync);
  document.addEventListener("pb:section-rendered", scheduleFastNavigationSync);

  purchasingView?.querySelectorAll("img").forEach((image) => {
    if (!image.hasAttribute("loading")) image.loading = "lazy";
    image.decoding = "async";
  });

  initializeRiskTabs();
  const initialEntries = mainModuleEntries();
  const initialHash = initialEntries.some(({ link }) => link.hash === location.hash)
    ? location.hash
    : initialEntries.find(({ link }) => link.classList.contains("active") || link.classList.contains("is-current"))?.link.hash
      || initialEntries[0]?.link.hash;
  if (!openSelectionIntakeRoute() && initialHash) {
    showMainModule(initialHash, { updateHash: !location.hash, scroll: false });
  }
  if (initialHash && location.hash === initialHash) {
    window.addEventListener("load", () => afterStableFrame(() => {
      if (location.hash === initialHash && purchasingView.checkVisibility()) {
        showMainModule(initialHash, { updateHash: false, scroll: true });
      }
    }), { once: true });
  }
  scheduleFastNavigationSync();

  if (purchasingView && !purchasingView.__fastMainPanelObserver) {
    let mainPanelSyncScheduled = false;
    purchasingView.__fastMainPanelObserver = new MutationObserver(() => {
      if (mainPanelSyncScheduled) return;
      mainPanelSyncScheduled = true;
      nativeRequestAnimationFrame(() => {
        mainPanelSyncScheduled = false;
        const currentId = purchasingView.dataset.fastMainModule;
        if (currentId) showMainModule(`#${currentId}`, { updateHash: false, scroll: false });
      });
    });
    mainModuleEntries().forEach(({ panel }) => {
      purchasingView.__fastMainPanelObserver.observe(panel, {
        attributes: true,
        attributeFilter: ["hidden"]
      });
    });
  }
})();
