// 同一菜单下的各个页签保留独立路由，支持原有直达链接和浏览器前进后退。
function smCreateTargetGroup(title,pages){
 const tabs=document.createElement('div');
 tabs.className='sm-page-tabs';
 tabs.setAttribute('role','tablist');
 tabs.setAttribute('aria-label',title);
 tabs.innerHTML=pages.map(({id,route,label})=>
  `<button type="button" role="tab" id="${id}-tab" data-target-route="${route}">${label}</button>`
 ).join('');
 smBindTabActions([...tabs.children],tab=>{
  if(tab.dataset.targetRoute!==smActiveRoute)smNavigate(tab.dataset.targetRoute);
  tab.focus({preventScroll:true});
 });

 return function registerTarget({id,controls='',markup,onShow}){
  const {route}=pages.find(page=>page.id===id);
  const pane=smRegisterPage({
   id,route,menuId:pages[0].id,title,group:'目标管理',
   markup:`<header class="lt-page-head sm-target-head"><h2 class="sm-page-title">${esc(title)}</h2>${controls}</header>${markup}`,
   onShow(){
    pane.querySelector('.sm-page-title').after(tabs);
    for(const tab of tabs.children){
     const active=tab.dataset.targetRoute===route;
     tab.classList.toggle('active',active);
     tab.setAttribute('aria-selected',String(active));
     tab.tabIndex=active?0:-1;
    }
    onShow();
   }
  });
  const panel=pane.querySelector('.lt-panel');
  panel.id||=id+'-panel';
  tabs.querySelector('#'+id+'-tab').setAttribute('aria-controls',panel.id);
  panel.setAttribute('role','tabpanel');
  panel.setAttribute('aria-labelledby',id+'-tab');
  return pane;
 };
}

const ltRouteHash='#system-lifecycle-targets',cecRoute='#system-cost-efficiency';
const registerProductChainTarget=smCreateTargetGroup('产品链目标',[
 {id:'lt-target-page',route:ltRouteHash,label:'生命周期目标'},
 {id:'cec-page',route:cecRoute,label:'降本增效'}
]);
const registerProductTarget=smCreateTargetGroup('产品目标',[
 {id:'pt-business-page',route:'#system-product-business',label:'经营目标'},
 {id:'pt-people-page',route:'#system-product-people',label:'人员目标'}
]);
