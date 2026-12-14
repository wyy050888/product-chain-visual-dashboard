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

function totalPeopleRatingLowEmblem(){
 return `<svg class="total-rating-emblem" aria-hidden="true" focusable="false" viewBox="0 0 195 45" preserveAspectRatio="none">
  <ellipse cx="188" cy="38" rx="96" ry="44" fill="#dce8f9" fill-opacity=".6"/>
  <path d="M64 45C60 16 113 0 168 0m-82 45C85 21 126 6 177 6m-65 39c0-17 33-32 76-32m-49 32c0-12 22-22 56-23" fill="none" stroke="#7598c5" stroke-opacity=".52"/>
  <circle cx="119" cy="31" r="3" fill="#6f95c5" stroke="#eef5ff" stroke-width="1.5"/>
 </svg>`;
}

const totalPeopleRatingArrow='<span class="total-rating-rank-arrow" aria-hidden="true">›</span>';
const totalPeopleRatingLaurel=(onStage=false)=>`<span class="${onStage?'total-rating-stage-laurel':'total-rating-laurel'}" aria-hidden="true">${'<i></i>'.repeat(6)}</span>`;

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

function totalPeopleRatingPodium(people){
 return `<ol class="total-rating-podium" aria-label="高分榜前三名">${people.map((person,index)=>{
  const rank=index+1;
  return `<li class="total-rating-podium-place" data-rank="${rank}">${rank===1?'':totalPeopleRatingLaurel(true)}${totalPeopleRatingEntry(person,`
   <span class="total-rating-podium-portrait">${totalPeopleRatingAvatar(person.name)}${totalPeopleRatingRankValue(rank,true)}</span>
   <span class="total-rating-podium-face">
    ${totalPeopleRatingName(person,true)}
    <small class="total-rating-podium-meta"><span class="total-rating-rank-department">${esc(person.department||'—')}</span>${person.role?' · '+esc(person.role):''}</small>
    <span class="total-rating-rank-score"><b>${fmt(person.score)}</b> 分</span>
   </span>`,'total-rating-rank-entry total-rating-podium-entry')}</li>`;
 }).join('')}</ol>`;
}

function totalPeopleRatingBand(key,title,people){
 const high=key==='high',leaderCount=high?3:0;
 const headers=['名次','人员','部门','月评分'].map(label=>`<span class="total-rating-column-label">${label}</span>`);
 const rows=people.slice(leaderCount).map((person,index)=>[
   totalPeopleRatingRankValue(leaderCount+index+1,false),
   totalPeopleRatingEntry(person,totalPeopleRatingIdentity(person)),
   `<span class="total-rating-rank-department">${esc(person.department||'—')}</span>`,
   `<span class="total-rating-rank-score"><b>${fmt(person.score)}</b> 分</span>`
 ]);
 const laurel=high?totalPeopleRatingLaurel():'';
 const heading=`<div class="total-rating-band-head"><h3 id="total-rating-${key}-title">${laurel}${title}${laurel}</h3>${high?'':totalPeopleRatingLowEmblem()}</div>`;
 return `<section class="total-rating-band" data-total-rating-rank="${key}" aria-labelledby="total-rating-${key}-title">
  ${high?`<div class="total-rating-honor">${heading}${people.length?totalPeopleRatingPodium(people.slice(0,leaderCount)):''}</div>`:heading}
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
  const score=Number.isFinite(person.score)?`<span class="total-rating-detail-score">${pcScoreValue(person.score)}</span>`:'<span class="total-rating-pending">待评分</span>';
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

function totalPeopleRatingMatches(person,{department,chain}){
 return (!department||person.department===department)&&(!chain||person.chains.includes(chain));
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
 const monthFields=root.querySelector('[data-total-rating-month]'),rangeLabel=root.querySelector('[data-total-rating-range]');
 const ranks=root.querySelector('.total-rating-bands'),tableHost=root.querySelector('[data-total-rating-table]');
 const filters=root.querySelector('.total-rating-filters'),selection={department:'',chain:''};
 const pager=root.querySelector('[data-total-rating-pager]');
 const state={month:totalPeopleRatingDefaultMonth(),people:[],page:1};
 const sort={key:'score',direction:'desc'};
 const rankRowObserver=new ResizeObserver(()=>{
  const podium=ranks.querySelector('.total-rating-podium');
  if(!podium)return;
  const heights=Array.from(ranks.querySelectorAll('[data-total-rating-rank="low"] tbody tr'),row=>row.getBoundingClientRect().height);
  const count=podium.childElementCount;
  const stageHeight=heights.slice(0,count).reduce((sum,height)=>sum+height,0);
  if(!stageHeight)return;
  podium.style.setProperty('--rating-podium-height',`${stageHeight}px`);
  ranks.querySelectorAll('[data-total-rating-rank="high"] tbody tr').forEach((row,index)=>{
   row.style.setProperty('--rating-matched-row-height',`${heights[count+index]}px`);
  });
 });
 const paintFilters=()=>{
  const departments=[...new Set(state.people.map(person=>person.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  if(!departments.includes(selection.department))selection.department='';
  dashboardRenderMarkup(filters,totalPeopleRatingFilterGroup(state.people,selection,'department','部门',departments)+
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
  const {high,low}=totalPeopleRatingRanks(state.people);
  dashboardRenderMarkup(monthFields,periodSelectFields(state.month,'人员评分','data-period-month',today));
  rangeLabel.textContent=`${pcRiskDate(start)} — ${pcRiskDate(cutoff)}`;
  rankRowObserver.disconnect();
  dashboardRenderMarkup(ranks,totalPeopleRatingBand('high','高分 Top 10',high)+totalPeopleRatingBand('low','低分 Top 10',low));
  ranks.querySelectorAll('[data-total-rating-rank="low"] tbody tr').forEach(row=>rankRowObserver.observe(row));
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
 paintMonth();
}
window.addEventListener('dashboard:ready',mountTotalPeopleRatings,{once:true});
