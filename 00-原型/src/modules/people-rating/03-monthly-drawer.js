const pcScoreFieldIconPaths={
 work:'M3 7h18v13H3z M8 7V4h8v3 M3 11q9 5 18 0 M10 13h4',
 plans:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 15l2 2 5-5',
 deviations:'M11 4a1.2 1.2 0 0 1 2 0l8 14a1.2 1.2 0 0 1-1 2H5a1.2 1.2 0 0 1-1-2z M12 9v4 M12 16v.3',
 advice:'M9 16c0-2-3-3-3-7a6 6 0 0 1 12 0c0 4-3 5-3 7z M9 19h6 M11 22h2'
};

function pcScoreDetailTable(parts){
 const rows=pcProductRatingRubric.map((rule,index)=>{
  const part=parts?.[index],points=part?.points;
  const score=Number.isFinite(points)?`${points} / ${rule.weight} 分`:'待评分';
  const pending=Number.isFinite(points)?'':`<p class="pc-score-pending">${esc(part?.note||rule.pending)}</p>`;
  return [esc(rule.label),`<strong class="pc-score-monthly-points">${score}</strong>${pending}`,
   pcWeeklyLines(part?.records?.map(text=>({text})))];
 });
 return table(['评分维度','月度得分','扣分依据'],rows,'pc-score-rubric');
}

function pcRenderMonthlyScoreRules(host){
 const body=metricRuleCard(host,'月度扣分规则');
 body.classList.add('pc-score-rule-body');
 metricRuleList(body,pcProductRatingRubric.map(({label,weight,ruleLines})=>({
  title:label,value:weight+' 分',description:ruleLines.join('\n')
 })));
}

function pcOpenPeopleScoreDetail(person,{label,range}){
 const recorded=Number.isFinite(person.score);
 const grade=recorded?pcProductRatingBands.find(band=>person.score>=band.min):null;
 const score=recorded?fmt(person.score,1):'—';
 const period=range?`${pcRiskDate(range.start)} — ${pcRiskDate(range.end)}`:label;
 const status=[grade?.label??'待评分',period,person.role].filter(Boolean).join(' · ');
 const [advice,...activity]=pcRatingNarrativeFields;
 const cards=[...activity,advice].map(([title,key,render])=>`<article class="pc-score-field" data-field="${key}">
  <h3><svg class="pc-score-field-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${pcScoreFieldIconPaths[key]}"/></svg>${title}</h3>
  ${render(person[key])}</article>`);
 openModal('人员评分',`<div class="pc-score-detail" data-preserve-terms>
  <section class="pc-score-summary" aria-label="人员评分概览" data-tone="${grade?.tone??'pending'}">
   <div class="pc-score-ring" role="img" aria-label="${recorded?`总分 ${score} 分，${grade.label}`:'待评分'}" style="--pc-score-progress:${recorded?person.score:0}%"><strong>${score}</strong></div>
   <div class="pc-score-rules"><h3>${esc(person.name)}</h3><div class="pc-score-status">${esc(status)}</div>
    <ul class="pc-score-bands" aria-label="评分等级">${pcProductRatingBands.map(band=>`<li data-tone="${band.tone}"><b>${band.label}</b><span>${band.range}</span></li>`).join('')}</ul>
   </div>
  </section>
  <section class="pc-score-breakdown" aria-label="评分明细">
   <h3 class="pc-score-section-title">评分明细<button type="button" class="metric-help" aria-label="月度扣分规则说明" data-preserve-terms data-personnel-score-rule-help data-metric-rule="月度扣分规则"></button></h3>
   <div class="pc-score-table-scroll">${pcScoreDetailTable(person.parts)}</div>
  </section>
  <section class="pc-score-fields" aria-label="工作明细">${cards.join('')}</section>
 </div>`,true);
}

const pcPreviousScoreDrawerProfile=drawerProfile;
drawerProfile=function(body,title){
 const root=body.querySelector(':scope>.pc-score-detail');
 return root?{root,entries:[{node:root,key:'shared'}],tabs:[]}:pcPreviousScoreDrawerProfile(body,title);
};
