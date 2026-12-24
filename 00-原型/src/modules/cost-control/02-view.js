const ccDepartmentSort={key:'',direction:''};
const ccCategorySort={key:'',direction:''};
let ccView='category';
function ccSortButton(key,label,sort,description=label){
 const direction=sort.key===key?sort.direction:'',next=!direction?'降序':direction==='desc'?'升序':'恢复默认顺序';
 return `<button type="button" class="rp-sort-header" data-cc-sort="${key}" data-direction="${direction}" aria-label="${esc(description)}：${next}">${esc(label)}<span class="rp-sort-arrows" aria-hidden="true"></span></button>`;
}
function ccChallengeAmount(actual,challenge,compact=false){
 const amount=ccAmount(challenge,compact);
 if(!Number.isFinite(actual)||!Number.isFinite(challenge))return amount;
 const reached=actual>=challenge,label=reached?'已达成':'未达成';
 return amount+`<span class="cc-challenge-status ${reached?'green':'red'}" role="img" aria-label="${label}">${reached?'✓':'×'}</span>`;
}
function ccTable(period,rows,{first='部门',action,summary=null,extraSummary=null,sort=null,actualOnly=false,annualChallenge=false,contextLabel=''}={}){
 const groups=ccGroups(period),showChallenge=mode=>annualChallenge&&mode==='year';
 const amountHeaders=groups.flatMap(({mode,label})=>{
  if(actualOnly)return [{keys:sort?[mode+'-actual']:null,html:sort?ccSortButton(mode+'-actual',label+'实际降本',sort):esc(label+'实际降本')}];
  const columns=sort?[
   {keys:[mode+'-actual',mode+'-target'],html:`<span class="cc-amount-header">${esc(label)}${ccSortButton(mode+'-actual','实际',sort,label+'实际降本')}/${ccSortButton(mode+'-target','目标降本',sort,label+'目标降本')}</span>`},
   {keys:[mode+'-gap'],html:ccSortButton(mode+'-gap',label+'差额',sort)}
  ]:[{html:esc(label+'实际/目标降本')},{html:esc(label+'差额')}];
  if(showChallenge(mode))columns.push({className:'cc-challenge-cell',html:esc(label+'挑战目标')});
  return columns;
 });
 const headers=[{html:esc(first)},...(contextLabel?[{html:esc(contextLabel)}]:[]),...amountHeaders,...(action?[{html:'操作'}]:[])];
 const widths=action?[actualOnly?138:112,...groups.flatMap(({mode})=>{
  if(actualOnly)return [154];
  return [mode==='year'?206:mode==='quarter'?184:178,108,...(showChallenge(mode)?[138]:[])];
 }),72]:[];
 const minWidth=widths.reduce((sum,width)=>sum+width,0);
 const columns=minWidth?`<colgroup>${widths.map(width=>`<col style="width:${width/minWidth*100}%">`).join('')}</colgroup>`:'';
 const cells=values=>groups.map(({mode})=>{
  const {actual,target,gap,challenge}=values[mode];
  if(actualOnly)return `<td data-cc-value="${mode}-actual">${ccAmount(actual)}</td>`;
  const challengeCell=showChallenge(mode)?`<td class="cc-challenge-cell" data-cc-value="year-challenge"><strong>${ccChallengeAmount(actual,challenge)}</strong></td>`:'';
  return `<td data-cc-value="${mode}-amount">${gap<0?`<span class="target-missed">${ccAmount(actual)}</span>`:ccAmount(actual)}<span class="cc-divider"> / </span>${ccAmount(target)}</td><td data-cc-value="${mode}-gap">${ccGap(gap)}</td>${challengeCell}`;
 }).join('');
 const summaryRow=(label,values)=>`<tr><td${contextLabel?' colspan="2"':''}>${esc(label)}</td>${cells(values)}${action?'<td>—</td>':''}</tr>`;
 return `<table class="cc-table${actualOnly?' cc-actual-only':''}${contextLabel?' cc-with-context':''}${minWidth?' cc-dashboard-table':''}"${minWidth?` style="min-width:${minWidth}px"`:''}>${columns}<thead><tr>${headers.map(({html,keys,className})=>`<th scope="col" data-up-basic${className?` class="${className}"`:''}${keys?` aria-sort="${keys.includes(sort.key)?sort.direction==='asc'?'ascending':'descending':'none'}"`:''}>${html}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(row=>`<tr data-cc-row="${esc(row.id)}"><td><span class="cc-row-name">${esc(row.name)}</span>${!contextLabel&&row.subtitle?`<small>${esc(row.subtitle)}</small>`:""}</td>${contextLabel?`<td class="cc-context" data-cc-context>${esc(row.subtitle||'—')}</td>`:''}${cells(row.values)}${action?'<td>'+action(row)+'</td>':''}</tr>`).join(''):`<tr><td colspan="${headers.length}" class="empty">暂无符合条件的数据</td></tr>`}</tbody>${summary?`<tfoot>${extraSummary?summaryRow(extraSummary.label,extraSummary.values):''}${summaryRow('合计',summary)}</tfoot>`:''}</table>`;
}
function ccSummary(metrics,period,actualOnly=false,includeRow){return Object.fromEntries(ccGroups(period).map(({mode})=>[mode,ccTotals(metrics,period,mode,!actualOnly,includeRow)]))}
function ccDashboardMetrics(){
 if(!qcIsActive())return ccMetrics;
 const departments=qcAllowedDepartments('cost');
 return ccMetrics.filter(metric=>departments.includes(metric.department));
}
function ccRender(){
 const period=periodFor('cost'),groups=ccGroups(period),summary=ccSummary(ccDashboardMetrics(),period),cards=$('#costcards');
 cards.className='costtop cc-cards';cards.dataset.periods=groups.length;
 cards.innerHTML=groups.map(({mode,label})=>{
  const {actual,target,gap,challenge,challengeComplete}=summary[mode];
  const challengeMetric=mode==='year'?`<div class="cc-challenge"><span>挑战目标</span><strong>${ccChallengeAmount(challengeComplete?actual:null,challenge,true)}</strong></div>`:'';
  return `<article class="cc-card" data-cc-card="${mode}"><header><h3>${label}降本</h3></header><div class="cc-card-metrics"><div class="cc-actual"><span>实际</span><strong${gap<0?' class="target-missed"':''}>${ccAmount(actual,true)}</strong></div><div><span>目标</span><strong>${ccAmount(target,true)}</strong></div><div><span>目标差额</span><strong>${ccGap(gap,true)}</strong></div>${challengeMetric}</div></article>`;
 }).join('');
 ccRenderDepartments(period);
}

// 两个维度保留独立排序；切换只改变分组，不改变总览卡片的统计范围。
function ccRenderDepartments(period=periodFor('cost')){
 const host=$('#costtable'),scroll=host.querySelector('table')?host.scrollLeft:0,modes=ccGroups(period).map(group=>group.mode);
 const byCategory=ccView==='category',sort=byCategory?ccCategorySort:ccDepartmentSort;
 if(sort.key&&(!modes.some(mode=>sort.key.startsWith(mode+'-'))||byCategory&&!sort.key.endsWith('-actual')))Object.assign(sort,{key:'',direction:''});
 const metrics=ccDashboardMetrics();
 const rows=ccSortedDepartmentRows(byCategory?ccCategoryRows(period,metrics):ccRows(period,metrics),sort);
 host.innerHTML=ccTable(period,rows,{first:byCategory?'降本分类':'部门',sort,actualOnly:byCategory,annualChallenge:!byCategory,action:row=>`<button type="button" class="link" data-cc-${byCategory?'category':'department'}="${row.id}">查看</button>`});if(scroll)host.scrollLeft=scroll;
 for(const button of $$('#cost [data-cc-view]')){const active=button.dataset.ccView===ccView;button.setAttribute('aria-pressed',String(active));button.classList.toggle('active',active)}
}
