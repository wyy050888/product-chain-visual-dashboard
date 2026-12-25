function totalPeopleRatingAvatar(name){
 const initials=Array.from(name.trim()).slice(-2).join('');
 return `<span class="total-rating-avatar" aria-hidden="true">${esc(initials)}</span>`;
}

const totalPeopleRatingMedals=[['gold','金牌'],['silver','银牌'],['bronze','铜牌']];
function totalPeopleRatingRankValue(rank,showMedal){
 const medal=showMedal?totalPeopleRatingMedals[rank-1]:null;
 return medal?`<span class="total-rating-rank" data-medal="${medal[0]}" role="img" aria-label="第 ${rank} 名，${medal[1]}">${rank}</span>`:
  `<span class="total-rating-rank">${rank}</span>`;
}

function totalPeopleRatingSky(high){
 const curve=high?'M-10 105 Q300 -14 610 87':'M-10 44 Q300 151 610 26';
 return `<svg class="total-rating-sky" aria-hidden="true" focusable="false" viewBox="0 0 600 140" preserveAspectRatio="none">
  <g fill="none" stroke="currentColor" stroke-width=".7">${[0,4,10,18,28].map(offset=>`<path d="${curve}" transform="translate(0 ${offset})"/>`).join('')}</g>
  <path fill="white" d="M58 64q1 6 6 6-5 0-6 6-1-6-6-6 5 0 6-6M549 16q1 8 7 8-6 0-7 8-1-8-7-8 6 0 7-8M381 36q1 5 5 5-4 0-5 5-1-5-5-5 4 0 5-5"/>
  <g fill="currentColor"><circle cx="27" cy="91" r="2"/><circle cx="223" cy="38" r="1.8"/><circle cx="419" cy="17" r="1.4"/><circle cx="570" cy="62" r="2"/></g>
 </svg>`;
}
const totalPeopleRatingArrow='<span class="total-rating-rank-arrow" aria-hidden="true">›</span>';
function totalPeopleRatingEntry(person,content,classes='total-rating-rank-entry'){
 const description=[person.role,...person.chains].filter(Boolean).join('，');
 return `<button type="button" class="${classes}" aria-haspopup="dialog" aria-label="查看${esc(person.name)}的人员评分"${description?` aria-description="${esc(description)}"`:''}
  data-total-rating-person="${esc(person.key)}" data-total-rating-department="${esc(person.department)}">${content}</button>`;
}

function totalPeopleRatingName(person,showArrow=false){
 const tags=person.chains.map(chain=>`<span class="total-rating-chain-tag">${esc(chain)}</span>`).join('');
 return `<span class="total-rating-name-line">
  <strong class="total-rating-person-name">${esc(person.name)}</strong>${tags}${showArrow?totalPeopleRatingArrow:''}
 </span>`;
}

function totalPeopleRatingIdentity(person){
 return `${totalPeopleRatingAvatar(person.name)}<span class="total-rating-identity">
  ${totalPeopleRatingName(person)}
  ${person.role?`<small class="total-rating-person-role">${esc(person.role)}</small>`:''}
 </span>${totalPeopleRatingArrow}`;
}

function totalPeopleRatingPodium(people,high){
 return `<ol class="total-rating-podium" aria-label="${high?'高分':'低分'}榜前三名">${people.map((person,index)=>{
  const rank=index+1;
  return `<li class="total-rating-podium-place" data-rank="${rank}">${totalPeopleRatingEntry(person,`
   ${totalPeopleRatingRankValue(rank,high)}
   <span class="total-rating-podium-portrait">${totalPeopleRatingAvatar(person.name)}</span>
   <span class="total-rating-podium-face">
    <span class="total-rating-rank-score"><b>${fmt(person.score)}</b> 分</span>
    ${totalPeopleRatingName(person,true)}
    <small class="total-rating-podium-meta"><span class="total-rating-rank-department">${esc(person.department||'—')}</span>${person.role?'<span class="total-rating-meta-divider"> · </span>'+esc(person.role):''}</small>
   </span>`,'total-rating-rank-entry total-rating-podium-entry')}</li>`;
 }).join('')}</ol>`;
}

function totalPeopleRatingBand(key,title,people){
 const high=key==='high',leaderCount=3;
 const headers=['名次','人员','部门','月评分'].map(label=>`<span class="total-rating-column-label">${label}</span>`);
 const rows=people.slice(leaderCount).map((person,index)=>[
   totalPeopleRatingRankValue(leaderCount+index+1,false),
   totalPeopleRatingEntry(person,totalPeopleRatingIdentity(person)),
   `<span class="total-rating-rank-department">${esc(person.department||'—')}</span>`,
   `<span class="total-rating-rank-score"><b>${fmt(person.score)}</b> 分</span>`
 ]);
 const icon=high?'<path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5m-5 3v5m-5 1h10"/>':
  '<circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5M9 11l3 3 3-3"/>';
 const heading=`<div class="total-rating-band-head"><h3 id="total-rating-${key}-title"><svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">${icon}</svg>${title}</h3></div>`;
 return `<section class="total-rating-band" data-total-rating-rank="${key}" aria-labelledby="total-rating-${key}-title">
  <div class="total-rating-stage ${high?'total-rating-honor':'total-rating-low-stage'}">${totalPeopleRatingSky(high)}${heading}${people.length?totalPeopleRatingPodium(people.slice(0,leaderCount),high):''}</div>
  ${rows.length?`<div class="tablewrap">${table(headers,rows,'total-rating-rank-table')}</div>`:''}
  ${people.length?'':'<p class="total-rating-empty">暂无有效月评分</p>'}
 </section>`;
}

function totalPeopleRatingDetails(people,start,sort){
 const identityHeadings=['序号','人员','所属部门'].map(label=>`<th scope="col">${label}</th>`);
 const scoreHeadings=[['score','月评分'],...pcProductRatingRubric.map(({key,label,weight})=>[key,`${label}（${weight}分）`])]
  .map(([key,label])=>{
   const direction=sort.key===key?sort.direction:'';
   const aria=direction?` aria-sort="${direction==='asc'?'ascending':'descending'}"`:'';
   return `<th scope="col"${aria}><button type="button" class="rp-sort-header"
    data-total-rating-sort="${key}" data-direction="${direction}" aria-label="${esc(label)}，切换为${direction==='desc'?'升序':'降序'}">${esc(label)}<span class="rp-sort-arrows" aria-hidden="true"></span></button></th>`;
  });
 const rows=people.map((person,index)=>{
  const score=Number.isFinite(person.score)?`<span class="total-rating-detail-score">${pcScoreValue(person.score,pcProductRatingBands)}</span>`:'<span class="total-rating-pending">待评分</span>';
  const fields=[esc(person.department||'—'),score,
   ...pcProductRatingRubric.map((_,index)=>Number.isFinite(person.parts[index]?.points)?fmt(person.parts[index].points):'—')];
  const rank=totalPeopleRatingRankValue(start+index+1,Number.isFinite(totalPeopleRatingSortValue(person,sort.key)));
  return `<tr><td class="total-rating-detail-index">${rank}</td>
   <th scope="row">${totalPeopleRatingEntry(person,totalPeopleRatingIdentity(person),'total-rating-detail-entry')}</th>
   ${fields.map(field=>`<td>${field}</td>`).join('')}</tr>`;
 }).join('');
 return `<table aria-label="人员月评分明细"><thead><tr>${[...identityHeadings,...scoreHeadings].join('')}</tr></thead>
  <tbody>${rows||`<tr><td colspan="${identityHeadings.length+scoreHeadings.length}" class="total-rating-empty">暂无符合条件的人员</td></tr>`}</tbody></table>`;
}

function totalPeopleRatingMatches(person,{department,chain,grade}){
 if((department&&person.department!==department)||(chain&&!person.chains.includes(chain)))return false;
 return !grade||(Number.isFinite(person.score)&&pcProductRatingBands.find(band=>person.score>=band.min)?.label===grade);
}

function totalPeopleRatingFilterGroup(people,selection,key,label,values){
 const buttons=['',...values].map(value=>{
  const criteria={...selection,[key]:value};
  const count=people.filter(person=>totalPeopleRatingMatches(person,criteria)).length,active=value===selection[key];
  return `<button type="button" data-total-rating-filter="${key}" data-total-rating-value="${esc(value)}" aria-pressed="${active}" class="${active?'active':''}">${esc(value||'全部')}<span>${count}</span></button>`;
 }).join('');
 return `<div class="kpm-scope-group" role="group" aria-label="${label}筛选"><span class="kpm-scope-label">${label}</span>${buttons}</div>`;
}

function mountTotalPeopleRatings(){
 const root=$('#people-rating');
 if(!root)return;
 const syncAccess=()=>{
  const visible=dpState.view==='director'&&!smActiveRoute&&rmCanViewRatings('total');
  root.hidden=!visible;
  document.querySelectorAll('a[href="#people-rating"]').forEach(link=>link.hidden=!visible);
  if(visible)paintMonth();
  else for(const section of [ranks,tableHost,grades,averages,filters])section.replaceChildren();
 };
 window.addEventListener('dashboard-role-change',syncAccess);
 window.addEventListener('dashboard:view-change',syncAccess);
 const monthFields=root.querySelector('[data-total-rating-month]'),rangeLabel=root.querySelector('[data-total-rating-range]');
 const ranks=root.querySelector('.total-rating-bands'),tableHost=root.querySelector('[data-total-rating-table]');
 const filters=root.querySelector('.total-rating-filters'),grades=root.querySelector('[data-total-rating-grades]');
 const averages=root.querySelector('[data-total-rating-averages]');
 const selection={department:'',chain:'',grade:''};
 const pager=root.querySelector('[data-total-rating-pager]');
 const state={month:totalPeopleRatingDefaultMonth(),people:[],departments:[],page:1};
 const sort={key:'score',direction:'desc'};
 const rankRowObserver=new ResizeObserver(()=>{
  // 两榜前三均使用台座，余下条目按相同名次对齐。
  const high=ranks.querySelector('[data-total-rating-rank="high"]');
  const low=ranks.querySelector('[data-total-rating-rank="low"]');
  const stage=low?.querySelector('.total-rating-podium');
  if(!stage)return;
  const height=stage.getBoundingClientRect().height;
  const heights=Array.from(low.querySelectorAll('tbody tr'),row=>row.getBoundingClientRect().height);
  high.style.setProperty('--rating-podium-height',height+'px');
  high.querySelectorAll('tbody tr').forEach((row,index)=>{
   row.style.setProperty('--rating-matched-row-height',heights[index]+'px');
  });
 });
 const paintAverages=()=>{
  const scores=totalPeopleRatingDepartmentAverages(state.people);
  dashboardRenderMarkup(averages,state.departments.map(name=>{
   const score=scores.get(name);
   const value=score===undefined?'—':`<strong>${fmt(score,1)}</strong> 分`;
   return `<div data-department="${esc(name)}"><span>${esc(name)}</span><span>${value}</span></div>`;
  }).join(''));
 };
 const paintFilters=()=>{
  // 卡片人数只受月份、部门和链群限制，切换等级时仍能看到其他档位的人数。
  const scope={...selection,grade:''};
  const {lights}=pcPeopleRatingSummary(state.people.filter(person=>totalPeopleRatingMatches(person,scope)),[],pcProductRatingBands);
  const cards=pcProductRatingBands.map(({label,tone})=>
   `<button type="button" data-grade="${label}" data-tone="${tone}" aria-pressed="${selection.grade===label}"><span>${label}</span><span><strong>${lights[label]}</strong> 人</span></button>`);
  dashboardRenderMarkup(grades,cards.join(''));
  dashboardRenderMarkup(filters,totalPeopleRatingFilterGroup(state.people,selection,'department','部门',state.departments)+
   totalPeopleRatingFilterGroup(state.people,selection,'chain','链群',filterCatalog.chains));
 };
 const paintDetails=()=>{
  const people=totalPeopleRatingSortRows(state.people.filter(person=>totalPeopleRatingMatches(person,selection)),sort);
  const size=listPageSize(pager),start=(state.page-1)*size;
  dashboardRenderMarkup(tableHost,totalPeopleRatingDetails(people.slice(start,start+size),start,sort));
  mountListPager(pager,people.length,state.page,next=>{state.page=next;paintDetails()});
 };
 const paintMonth=()=>{
  const today=dashboardSyncDate(),{start,cutoff}=bounds(state.month);
  state.people=totalPeopleRatingData(state.month,today);state.page=1;
  state.departments=[...new Set(state.people.map(person=>person.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  if(!state.departments.includes(selection.department))selection.department='';
  paintAverages();
  const {high,low}=totalPeopleRatingRanks(state.people);
  dashboardRenderMarkup(monthFields,periodSelectFields(state.month,'人员评分','data-period-month',today));
  rangeLabel.textContent=`${pcRiskDate(start)} — ${pcRiskDate(cutoff)}`;
  rankRowObserver.disconnect();
  dashboardRenderMarkup(ranks,totalPeopleRatingBand('high','高分 Top 10',high)+totalPeopleRatingBand('low','低分 Top 10',low));
  ranks.querySelectorAll('[data-total-rating-rank="low"] :is(.total-rating-podium,tbody tr)').forEach(row=>rankRowObserver.observe(row));
  paintFilters();paintDetails();
 };
 const openPerson=event=>{
  const button=event.target.closest('[data-total-rating-person]');if(!button)return;
  const {totalRatingPerson:key,totalRatingDepartment:department}=button.dataset;
  const person=state.people.find(person=>String(person.key)===key&&person.department===department);
  if(person)pcOpenPeopleScoreDetail(person,{range:uiNaturalPeriodRange(state.month,dashboardSyncDate())});
 };
 ranks.onclick=openPerson;
 tableHost.onclick=event=>{
  const button=event.target.closest('[data-total-rating-sort]');
  if(!button){openPerson(event);return;}
  const key=button.dataset.totalRatingSort;
  sort.direction=sort.key===key&&sort.direction==='desc'?'asc':'desc';
  sort.key=key;state.page=1;
  paintDetails();
  tableHost.querySelector(`[data-total-rating-sort="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
 };
 grades.onclick=event=>{
  const grade=event.target.closest('button[data-grade]')?.dataset.grade;
  if(!grade)return;
  selection.grade=selection.grade===grade?'':grade;
  state.page=1;paintFilters();paintDetails();
  grades.querySelector(`[data-grade="${CSS.escape(grade)}"]`)?.focus({preventScroll:true});
 };
 filters.onclick=event=>{
  const button=event.target.closest('[data-total-rating-filter]');if(!button)return;
  const {totalRatingFilter:key,totalRatingValue:value}=button.dataset;
  if(selection[key]===value)return;
  selection[key]=value;state.page=1;
  paintFilters();paintDetails();
  filters.querySelector(`[data-total-rating-filter="${key}"][data-total-rating-value="${CSS.escape(value)}"]`)?.focus({preventScroll:true});
 };
 bindPeriodMonthFields(monthFields,()=>state.month,(_start,month)=>{
  const focused=[...monthFields.querySelectorAll('select')].indexOf(document.activeElement);
  state.month=month;paintMonth();
  if(focused>=0)monthFields.querySelectorAll('select')[focused]?.focus({preventScroll:true});
 });
 syncAccess();
}
window.addEventListener('dashboard:ready',mountTotalPeopleRatings,{once:true});
