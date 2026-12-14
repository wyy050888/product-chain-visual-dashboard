// 季品平铺展示；仍用公共多选规则，同字段取并集，仅改变本模块范围。
let ipSeasonSelection='all';
function ipSeasonLedger(records){
 return records.filter(row=>pfIncludes(ipSeasonSelection,pfIdentity(row).attribute));
}
function ipSeasonFilterMarkup(records){
 const counts=new Map();
 for(const row of records){const season=pfIdentity(row).attribute;counts.set(season,(counts.get(season)??0)+1)}
 const options=filterCatalog.seasons,buttons=['all',...options].map(value=>{
  return `<button type="button" data-ip-season="${esc(value)}" aria-pressed="${pfOptionSelected(ipSeasonSelection,value)}">${value==='all'?'全部':esc(value)}<span>${value==='all'?records.length:counts.get(value)??0}</span></button>`;
 }).join('');
 return `<div class="ip-season-filter ip-season-tabs kpm-scope-group" role="group" aria-label="库存季品"><span class="kpm-scope-label">季品</span><select id="ip-season" multiple hidden tabindex="-1" aria-label="库存季品">${pfOptions(options,ipSeasonSelection,'全部')}</select>${buttons}</div>`;
}
function ipFilterTabInDirection(button,key){
 if(!button||!['ArrowLeft','ArrowRight','Home','End'].includes(key))return null;
 const buttons=[...button.parentElement.querySelectorAll('button')],index=buttons.indexOf(button);
 const next=key==='Home'?0:key==='End'?buttons.length-1:(index+(key==='ArrowLeft'?-1:1)+buttons.length)%buttons.length;
 return buttons[next];
}
function ipMountInventoryFilters(access,ledger){
 let host=$('#inventory>.ip-inventory-filters');
 if(!host){host=document.createElement('div');host.className='ip-inventory-filters kpm-scope-tabs';$('#inventorymetrics').before(host)}
 const visible=ipChainRows(ledger,access.full?null:access.chains);
 host.innerHTML=ipSeasonFilterMarkup(ipChainRows(visible,ipEffectiveChains(access)))+ipChainFilterMarkup(access,ipSeasonLedger(visible));
 host.onclick=event=>{
  const chain=event.target.closest('[data-ip-chain]');
  if(chain){
   if(chain.getAttribute('aria-disabled')==='true'||!ipSetChain(ipInventoryAccess(),chain.dataset.ipChain))return;
   renderInventory();host.querySelector(`[data-ip-chain="${chain.dataset.ipChain}"]`)?.focus({preventScroll:true});
   return;
  }
  const button=event.target.closest('[data-ip-season]');if(!button)return;
  const value=button.dataset.ipSeason,select=host.querySelector('#ip-season');
  pfControlSet(select,pfToggleChoice(ipSeasonSelection,value));select.dispatchEvent(new Event('change',{bubbles:true}));
  host.querySelector('[data-ip-season="'+value+'"]').focus({preventScroll:true});
 };
 host.onkeydown=event=>{
  const next=ipFilterTabInDirection(event.target.closest('[data-ip-season],[data-ip-chain]'),event.key);if(!next)return;
  event.preventDefault();next.focus({preventScroll:true});
 };
 host.onchange=event=>{
  if(event.target.id!=='ip-season')return;
  ipSeasonSelection=pfControlValue(event.target);renderInventory();
 };
}
