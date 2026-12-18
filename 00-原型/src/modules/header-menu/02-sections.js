// 已挂载的看板直接读取当前可见的导航。跨页面时只传 Tab 标识，交给目标页原有的导航处理。
function installChainSections(pages, closeMenu) {
  const menu = document.getElementById('chain-menu');
  const buttons = [...menu.querySelectorAll('button')];
  const labels = {
    risk:'风险预警', ai:'AI 总诊断', management:'部门管理', sales:'销售达成', new:'新品专项',
    projects:'项目进度', lifecycle:'产品规划', matrix:'产品管理', inventory:'库存管控',
    suppliers:'供应链采购', cost:'降本增效', 'people-rating':'人员评分',
    'cost-benefit':'品质经营', 'cost-efficiency':'成本管控'
  };
  const tabs = (prefix, keys, overrides = {}) => keys.split(' ').map(key => [prefix + key, overrides[key] || labels[key]]);
  const catalog = {
    director: tabs('', 'risk ai sales new projects lifecycle matrix inventory suppliers cost people-rating'),
    product: tabs('dp-', 'risk ai management sales new projects lifecycle matrix inventory'),
    quality: tabs('qc-', 'risk ai management new projects cost-benefit lifecycle matrix cost'),
    research: tabs('rd-department-', 'risk ai management new projects lifecycle matrix inventory', {
      risk:'研发部高危预警榜单 TOP6', ai:'研发部AI 全局智能诊断'
    }),
    procurement: tabs('pb-', 'risk ai management cost-efficiency new projects lifecycle matrix', {matrix:'关键产品'}),
    supply: [['management','计划管理部'], ['fulfillment','订单管理部'], ['shipping','发货部']]
  };
  const procurement = pages.find(page => page.view === 'procurement');
  const entries = [...pages, {view:'supply', menu:6, file:procurement.file + '#plan-shipping'}];
  const tabId = node => node.dataset.psDept || node.hash.slice(1);
  const visibleTabs = () => [...document.querySelectorAll('.jumpnav a, .dp-nav-links a, .dp-nav-links [data-ps-dept]')]
    .filter(node => node.getClientRects().length);
  function activate(id) {
    const tab = visibleTabs().find(node => tabId(node) === id);
    tab?.click();
    return !!tab;
  }
  window.addEventListener('dashboard:ready', () => {
    const url = new URL(location.href);
    const id = url.searchParams.get('dashboard-tab');
    if (!id) return;
    url.searchParams.delete('dashboard-tab');
    history.replaceState(history.state, '', url);
    requestAnimationFrame(() => activate(id));
  }, {once:true});

  const panel = document.createElement('div');
  panel.id = 'chain-sections';
  panel.setAttribute('role', 'menu');
  panel.hidden = true;
  menu.after(panel);
  let owner, switchTimer;
  function hide() {
    clearTimeout(switchTimer);
    owner?.setAttribute('aria-expanded', 'false');
    owner = null;
    panel.hidden = true;
  }
  function place() {
    if (!owner) return;
    const rect = menu.getBoundingClientRect();
    const base = menu.parentElement.getBoundingClientRect();
    const right = rect.right + panel.offsetWidth <= innerWidth - 6;
    panel.style.left = (right ? rect.right : rect.left - panel.offsetWidth) - base.left + 'px';
    panel.style.top = Math.max(rect.top, Math.min(owner.getBoundingClientRect().top - 7,
      innerHeight - panel.offsetHeight - 8)) - base.top + 'px';
  }
  function open(entry, button) {
    hide();
    if (menu.hidden || button.disabled) return;
    const current = button.classList.contains('active') ? visibleTabs() : [];
    const items = current.length ? current.map(tab => [tabId(tab), tab.textContent.trim()]) : catalog[entry.view];
    owner = button;
    owner.setAttribute('aria-expanded', 'true');
    panel.setAttribute('aria-label', button.textContent.trim() + '模块');
    panel.replaceChildren(...items.map(([id, label], index) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      item.textContent = label;
      if (current[index]?.matches('.is-current, .active, [aria-selected="true"]')) item.setAttribute('aria-current', 'location');
      item.onclick = () => {
        closeMenu(true);
        if (current.length && activate(id)) return;
        if (button.hasAttribute('data-local-dashboard')) {
          button.click();
          requestAnimationFrame(() => activate(id));
          return;
        }
        const url = new URL(entry.file, location.href);
        const account = new URLSearchParams(location.search).get('dashboard-account');
        if (account !== null) url.searchParams.set('dashboard-account', account);
        url.searchParams.set('dashboard-tab', id);
        location.assign(url.href);
      };
      return item;
    }));
    panel.hidden = false;
    panel.scrollTop = 0;
    place();
  }
  for (const entry of entries) {
    const button = buttons[entry.menu];
    if (!button || button.hidden || entry.retired || !catalog[entry.view]) continue;
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(switchTimer);
      if (!owner) open(entry, button);
      // 鼠标斜向进入二级菜单时，短暂经过相邻部门不切换。
      else if (owner !== button) switchTimer = setTimeout(() => open(entry, button), 125);
    });
    button.addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight') return;
      event.preventDefault();
      open(entry, button);
      panel.firstElementChild?.focus();
    });
  }
  panel.addEventListener('pointerenter', () => clearTimeout(switchTimer));
  panel.addEventListener('keydown', event => {
    const items = [...panel.children], i = items.indexOf(event.target);
    if (event.key === 'ArrowLeft') { owner?.focus(); hide(); }
    else if (event.key === 'Escape') closeMenu(true);
    else if (event.key === 'Home') items[0].focus();
    else if (event.key === 'End') items.at(-1).focus();
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      items[(i + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });
  menu.addEventListener('focusin', event => { if (event.target !== owner) hide(); });
  document.getElementById('chain-menu-trigger').addEventListener('pointerenter', hide);
  new MutationObserver(() => { if (menu.hidden) hide(); }).observe(menu, {attributes:true, attributeFilter:['hidden']});
  window.addEventListener('resize', place);
}
