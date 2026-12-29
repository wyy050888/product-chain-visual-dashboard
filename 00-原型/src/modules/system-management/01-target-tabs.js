// 同一菜单下的各个页签保留独立路由，支持原有直达链接和浏览器前进后退。
function smCreateTargetGroup(title,pages){
 const tabs=document.createElement('div');
 tabs.className='sm-page-tabs';
 tabs.setAttribute('role','tablist');
 tabs.setAttribute('aria-label',title);
 tabs.innerHTML=pages.map(({id,route,label,tabId=id+'-tab'})=>
  `<button type="button" role="tab" id="${tabId}" data-target-route="${route}">${label}</button>`
 ).join('');
 smBindTabActions([...tabs.children],tab=>{
  if(tab.dataset.targetRoute!==smActiveRoute)smNavigate(tab.dataset.targetRoute);
  tab.focus({preventScroll:true});
 });

 return function registerTarget({id,controls='',markup,onShow}){
  // 同一编辑器可由多个页签复用，草稿与表单只保留一份。
  const entries=pages.filter(page=>page.id===id);
  const [route,...aliases]=entries.flatMap(page=>[page.route,...(page.aliases||[])]);
  const pane=smRegisterPage({
   id,route,aliases,menuId:pages[0].id,title,group:'目标管理',
   markup:`<header class="lt-page-head sm-target-head"><h2 class="sm-page-title">${esc(title)}</h2>${controls}</header>${markup}`,
   onShow(){
    const entry=entries.find(item=>item.route===smActiveRoute||item.aliases?.includes(smActiveRoute));
    pane.querySelector('.sm-page-title').after(tabs);
    for(const tab of tabs.children){
     const active=tab.dataset.targetRoute===entry.route;
     tab.classList.toggle('active',active);
     tab.setAttribute('aria-selected',String(active));
     tab.tabIndex=active?0:-1;
     if(active){
      panel.setAttribute('aria-labelledby',tab.id);
      if(tabs.scrollWidth>tabs.clientWidth)tab.scrollIntoView({block:'nearest',inline:'nearest'});
     }
    }
    onShow(entry.key);
   }
  });
  const panel=pane.querySelector('.lt-panel');
  panel.id||=id+'-panel';
  for(const entry of entries){
   const tab=tabs.querySelector('#'+(entry.tabId||id+'-tab'));
   tab.setAttribute('aria-controls',panel.id);
   if(entry.dataset)Object.assign(tab.dataset,entry.dataset);
  }
  panel.setAttribute('role','tabpanel');
  panel.setAttribute('aria-labelledby',entries[0].tabId||id+'-tab');
  return pane;
 };
}

const ltRouteHash='#system-lifecycle-targets',cecRoute='#system-cost-efficiency',brcRoute='#system-business-rules';
const turnoverTargetRoute='#system-turnover-targets';
const registerProductChainTarget=smCreateTargetGroup('产品链目标',[
 {id:'lt-target-page',route:ltRouteHash,label:'产品规划目标'},
 {id:'cec-page',route:cecRoute,label:'降本增效'},
 ...brcGroups.map(([key,label])=>({id:'business-rule-page',tabId:'brc-tab-'+key,key,label,dataset:{brcTab:key},
  route:key==='new'?brcRoute:brcRoute+'-'+key,aliases:key==='stock'?[turnoverTargetRoute]:[]}))
]);
const registerProductTarget=smCreateTargetGroup('产品中心目标',[
 {id:'pt-business-page',route:'#system-product-business',label:'经营指标'},
 {id:'pt-people-page',route:'#system-product-people',label:'企划任务'},
 {id:'pt-market-page',route:'#system-product-market',label:'市占率排名'},
]);
