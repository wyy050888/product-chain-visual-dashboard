const scpMetricLabels={reserved:'意向储备',newReserved:'新增意向储备',admitted:'准入储备',newAdmitted:'新增准入',cooperated:'已合作',newCooperation:'新增合作'};
function scpPeriodControl(key,period){
 const label={category:'类目准入',material:'二级供应商','category-list':'三级类目',resource:'核心战略合作供应商'}[key];
 return '<div class="scp-period period-picker ui-business-filters" data-scp-period="'+key+'"><select aria-label="'+label+'年份" data-scp-year>'+[...stYears].reverse().map(year=>'<option value="'+year+'" '+(period.year===year?'selected':'')+'>'+year+'年</option>').join('')+'</select></div>';
}

function scpCount(scope,metric,value,range,{threshold=null,tone='',tag=true,unit=true}={}){
 const color=range.future?'':tone||(threshold!==null?(value<threshold?'red':'green'):''),classes='scp-count '+color+' '+(tag?numberSignalClass(color):'');
 const text=range.future?'—':scpValue(value)+(unit&&Number.isFinite(value)?'<span class="scp-count-unit">家</span>':''),destination=range.future?null:scpCountDestination(scope,metric,range);
 if(!destination)return `<span class="${classes}">${text}</span>`;
 return `<button type="button" class="${classes}" data-scp-jump="${esc(JSON.stringify(destination))}" data-jump-toast="${esc(scpCountDestinationText(destination))}" aria-label="${esc('跳转'+destination.path)}">${text}</button>`;
}

function scpRateCell(value,{tag=true}={}){return `<span class="scp-rate ${value===null?'':value>=100?'green':'red'} ${value===null||!tag?'':numberSignalClass(value>=100?'green':'red')}">${value===null?'—':fmt(value,1)+'%'}</span>`}
function scpTable(headers,body,klass=''){const count=[...(headers.split('</tr>')[0]).matchAll(/<th(?:\s[^>]*)?>/g)].reduce((sum,match)=>sum+Number(match[0].match(/colspan="(\d+)"/)?.[1]||1),0);return `<table class="scp-table ${klass}"><thead>${headers}</thead><tbody>${body||`<tr><td class="empty" colspan="${count||1}">暂无数据</td></tr>`}</tbody></table>`}
function scpSortControl(key,label,sort,defaults=null){return rpSortHeader(key,label,sort,undefined,defaults).replaceAll('榜单排序','默认顺序').replace(/ title="[^"]*"/,'')}
function scpSortHead(key,label,sort,defaults=null){return `<th data-up-basic>${scpSortControl(key,label,sort,defaults)}</th>`}
// 用数量与年度门槛展示缺口，下钻仍使用原数量。
function scpReadiness(scope,metric,value,range,minimum){
 const configured=Number.isFinite(minimum),state=range.future||!configured?'':value<minimum?'is-short':'is-ready';
 return `<div class="scp-readiness ${state}"><div>${scpCount(scope,metric,value,range,{threshold:configured?minimum:null,tag:false,unit:false})}<span class="scp-readiness-standard">/ ${configured?minimum:'—'}</span></div></div>`;
}
function scpRender(scope=null){
 const grid=$('#suppliergrid'),parts={projects:['.scp-project-card',scpProjectCard],categories:['.scp-category-card',scpCategoryCard],materialSummary:['.scp-material-card',scpMaterialCard]},part=parts[scope];
 let host=grid;
 if(part&&grid.querySelector(part[0])){grid.querySelector(part[0]).outerHTML=part[1]();host=grid.querySelector(part[0])}
 else{grid.className='suppliergrid scp-workspace';grid.innerHTML=`<section class="scp-machine-section" aria-label="一级供应商">${scpTierHeading('machine')}<div class="scp-machine-grid">${supplierPartnerProducts()}${scpProjectCard()}${scpCategoryCard()}</div></section>${scpMaterialTable()}`}
 scpMountTierLinks();
 host.querySelectorAll('.scp-project-card [data-rp-sort]').forEach(b=>b.dataset.scpSort='projects');host.querySelectorAll('.scp-category-table [data-rp-sort]').forEach(b=>b.dataset.scpSort='categories');host.querySelectorAll('.scp-material-summary-table [data-rp-sort]').forEach(b=>b.dataset.scpSort='materialSummary');
 for(const [key,sort] of Object.entries(scpState.sorts)){
  const buttons=[...host.querySelectorAll(`[data-scp-sort="${key}"]`)];
  for(const head of new Set(buttons.map(button=>button.closest('th')))){
   const active=buttons.some(button=>button.closest('th')===head&&button.dataset.rpSort===sort.key);
   head.setAttribute('aria-sort',active?(sort.direction==='asc'?'ascending':'descending'):'none');
  }
 }
}
