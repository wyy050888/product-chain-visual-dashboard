
/**
 * 采购部看板 · 新品专项运行时样式修复
 *
 * 修复内容：
 * 1. 将总看板 #new 模块的样式规则映射到采购部克隆模块 #pb-new / #pnp-new*。
 * 2. 清理由克隆后重复增强产生的“销售渠道”触发器和浮层。
 * 3. 修复克隆节点中 aria-controls / aria-labelledby / aria-describedby / label[for]
 *    对应目标已经添加 pnp- 前缀、引用值却仍指向旧 ID 的问题。
 *
 * 该补丁不修改业务数据、图表算法或筛选逻辑。
 */
(function installProcurementNewProductFix() {
  'use strict';

  var ROOT_ID = 'pb-new';
  var PREFIX = 'pnp-';
  var STYLE_ID = 'pb-new-selector-aliases';
  var observer = null;
  var scheduled = false;
  var repairing = false;

  function mapNewProductSelector(cssText) {
    return cssText
      .replace(/#new([A-Za-z0-9_-]+)/g, '#pnp-new$1')
      .replace(/#new\b/g, '#pb-new');
  }

  function installSelectorAliases() {
    if (document.getElementById(STYLE_ID)) return;

    var mappedRules = [];

    Array.prototype.forEach.call(document.styleSheets, function (sheet) {
      if (sheet.ownerNode && sheet.ownerNode.id === STYLE_ID) return;

      try {
        Array.prototype.forEach.call(sheet.cssRules || [], function (rule) {
          var cssText = rule.cssText || '';
          if (/#new(?:[A-Za-z0-9_-]+|\b)/.test(cssText)) {
            mappedRules.push(mapNewProductSelector(cssText));
          }
        });
      } catch (error) {
        // 跨域样式表不允许读取 cssRules 时跳过；当前看板主样式为同源资源。
      }
    });

    if (!mappedRules.length) return;

    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.setAttribute('data-source', 'procurement-new-product-fix');
    style.textContent = mappedRules.join('\n');
    document.head.appendChild(style);
  }

  function resolvePrefixedId(id) {
    if (!id || document.getElementById(id)) return id;
    return document.getElementById(PREFIX + id) ? PREFIX + id : id;
  }

  function repairIdReferences(root) {
    var tokenAttributes = ['aria-controls', 'aria-labelledby', 'aria-describedby'];

    tokenAttributes.forEach(function (attribute) {
      root.querySelectorAll('[' + attribute + ']').forEach(function (element) {
        var current = element.getAttribute(attribute);
        if (!current) return;

        var repaired = current
          .split(/\s+/)
          .map(resolvePrefixedId)
          .join(' ');

        if (repaired !== current) element.setAttribute(attribute, repaired);
      });
    });

    root.querySelectorAll('label[for]').forEach(function (label) {
      var current = label.getAttribute('for');
      var repaired = resolvePrefixedId(current);
      if (repaired !== current) label.setAttribute('for', repaired);
    });
  }

  function cleanPlatformSelect(host) {
    var triggers = Array.prototype.filter.call(host.children, function (child) {
      return child.matches && child.matches('.ui-platform-trigger');
    });
    var menus = Array.prototype.filter.call(host.children, function (child) {
      return child.matches && child.matches('.ui-platform-options');
    });

    if (!triggers.length) return;

    var nativeSelect = host.querySelector('select');
    var mountedControl = nativeSelect && nativeSelect.uiPlatformControl;
    var mountedButton = mountedControl && mountedControl.button;
    var keep = mountedButton && host.contains(mountedButton)
      ? mountedButton
      : triggers[triggers.length - 1];
    var keepControls = keep.getAttribute('aria-controls') || '';

    triggers.forEach(function (trigger) {
      if (trigger === keep) return;
      var controls = trigger.getAttribute('aria-controls') || '';
      var controlled = controls ? document.getElementById(controls) : null;
      trigger.remove();
      if (controlled && controlled.parentElement === host && controlled.id !== keepControls) {
        controlled.remove();
      }
    });

    menus.forEach(function (menu) {
      if (menu.id !== keepControls && menu.parentElement === host) {
        menu.remove();
      }
    });

    if (nativeSelect && nativeSelect.uiPlatformControl && !host.contains(nativeSelect.uiPlatformControl.button)) {
      delete nativeSelect.uiPlatformControl;
      var remountSignal = document.createComment('remount-platform-select');
      host.appendChild(remountSignal);
      remountSignal.remove();
    }
  }

  function bindFilterToggle(root) {
    var button = root.querySelector('.nsp-filter-toggle[data-nsp-filter-toggle]');
    if (!button || button.dataset.pbNewFixBound === 'true') return;

    button.dataset.pbNewFixBound = 'true';
    button.addEventListener('click', function (event) {
      var filters = button.closest('.nsp-filters');
      if (!filters) return;

      event.preventDefault();
      var expanded = button.getAttribute('aria-expanded') !== 'true';
      var state = String(expanded);
      var text = expanded ? '收起' : '展开';

      filters.setAttribute('data-expanded', state);
      button.setAttribute('aria-expanded', state);
      button.setAttribute('aria-label', text + '新品筛选');

      var label = button.querySelector('span');
      if (label) label.textContent = text;
    });
  }

  function repair(root) {
    if (!root || repairing) return;
    if (root.classList.contains('pb-total-parity')) return;
    repairing = true;

    try {
      root.querySelectorAll('.ui-platform-select').forEach(cleanPlatformSelect);
      repairIdReferences(root);
      bindFilterToggle(root);
    } finally {
      repairing = false;
    }
  }

  function scheduleRepair(root) {
    if (scheduled) return;
    scheduled = true;

    requestAnimationFrame(function () {
      scheduled = false;
      repair(root);
    });
  }

  function init() {
    installSelectorAliases();

    var root = document.getElementById(ROOT_ID);
    if (!root) return;

    repair(root);

    if (observer) observer.disconnect();
    observer = new MutationObserver(function (mutations) {
      if (repairing) return;
      var needsRepair = mutations.some(function (mutation) {
        return mutation.type === 'childList' && (mutation.addedNodes.length || mutation.removedNodes.length);
      });
      if (needsRepair) scheduleRepair(root);
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  if (document.documentElement.dataset.dashboardBoot === 'ready') {
    init();
  } else {
    window.addEventListener('dashboard:ready', init, { once: true });
    if (document.readyState === 'complete') init();
  }
})();

