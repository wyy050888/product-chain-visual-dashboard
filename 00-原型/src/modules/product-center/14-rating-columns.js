const pcRatingMetricKeys=['submission','match','closure','advice','work','plans','deviations'];

function pcRatingColumnsKey({pager}){
 return 'people-rating.columns.'+pager+'.v2';
}
function pcRatingColumnSelection(context){
 if(context.state.columns)return context.state.columns;
 const storageKey=pcRatingColumnsKey(context);
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey));
  // 旧版数组只有六列；新格式可区分旧配置和用户主动隐藏整改建议。
  const selected=Array.isArray(saved)?[...saved,'advice']:saved?.selected;
  if(Array.isArray(selected))return context.state.columns=pcRatingMetricKeys.filter(key=>selected.includes(key));
 }catch{}
 return context.state.columns=['submission','match','closure','advice'];
}

function pcRatingConfigButton(id){
 return `<span class="pc-rating-actions">操作<button class="pc-rating-settings" type="button" popovertarget="${id}" title="指标配置" aria-label="指标配置"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 7h5m5 0h8M3 17h11m5 0h2"/><circle cx="10.5" cy="7" r="2.5"/><circle cx="16.5" cy="17" r="2.5"/></svg></button></span>`;
}

function pcRatingConfigPanel(id,labels){
 return `<div id="${id}" popover="auto" role="group" aria-label="指标配置" class="pc-rating-config"><strong>指标配置</strong>${labels.map((label,i)=>
  `<label><input type="checkbox" value="${pcRatingMetricKeys[i]}">${esc(label)}</label>`).join('')}</div>`;
}

function pcBindRatingColumns(host,context){
 const grid=host.querySelector('.pc-rating-table'),panel=host.querySelector('.pc-rating-config');
 const boxes=[...panel.querySelectorAll('input')];
 const trigger=grid.querySelector('.pc-rating-settings');
 function position(){
  const rect=trigger.getBoundingClientRect();
  const top=rect.bottom+panel.offsetHeight+4<=innerHeight?rect.bottom+4:rect.top-panel.offsetHeight-4;
  panel.style.top=Math.max(8,Math.min(top,innerHeight-panel.offsetHeight-8))+'px';
  panel.style.left=Math.max(8,Math.min(rect.right-panel.offsetWidth,innerWidth-panel.offsetWidth-8))+'px';
 }
 let events;
 panel.ontoggle=()=>{
  events?.abort();
  if(!panel.matches(':popover-open'))return;
  position();
  events=new AbortController();
  window.addEventListener('resize',position,{signal:events.signal});
  document.addEventListener('scroll',position,{capture:true,signal:events.signal});
 };
 function display(keys){
  const textKeys=['advice','work','plans','deviations'];
  const units=keys.length+keys.filter(key=>textKeys.includes(key)).length;
  for(const box of boxes)box.checked=keys.includes(box.value);
  for(const row of grid.rows){
   if(row.cells.length===1){row.cells[0].colSpan=3+keys.length;continue}
   pcRatingMetricKeys.forEach((key,i)=>{row.cells[i+2].hidden=!keys.includes(key)});
  }
  grid.style.minWidth=Math.max(760,342+units*210)+'px';
  for(const key of textKeys){
   const header=grid.rows[0].cells[2+pcRatingMetricKeys.indexOf(key)];
   header.style.width=keys.includes(key)?`max(420px, calc((100cqw - 342px) * 2 / ${units}))`:'';
  }
 }
 display(pcRatingColumnSelection(context));
 panel.onchange=()=>{
  const keys=boxes.filter(box=>box.checked).map(box=>box.value);
  context.state.columns=keys;
  try{localStorage.setItem(pcRatingColumnsKey(context),JSON.stringify({selected:keys}))}catch{}
  display(keys);
  position();
 };
}
