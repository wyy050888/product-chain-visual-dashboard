// 滚动和自定义日期仅参考结束月目标，避免把跨月销售额当作整月进度。
function nspGoalLine(key,value,goal,period){
 const referenceOnly=period.mode==='day';
 const money=key==='sales',field=money?'gsv':'margin';
 const target=money&&goal.gsv!==null?Math.round(goal.gsv*1e6):goal[field];
 const label=goal.label+(referenceOnly?'参考目标':'目标');
 const targetText=target===null?'—':(money?upMoney(target):upPercent(target));
 if(referenceOnly)return `<div class="nsp-goal-line" data-goal-value="${target??''}">
  <div class="nsp-goal-comparison"><span>${label} ${targetText}</span></div>
 </div>`;
 const diff=Number.isFinite(value)&&Number.isFinite(target)?value-target:null;
 const missed=goalMissed(value,target);
 const status=diff===null?'':missed?'missed':'met';
 let badge='',achievement='',deviation='';
 if(diff!==null){
  const gap=Math.abs(diff)<1e-10?0:diff;
  if(money){
   badge='差额 '+upMoney(gap,true);
   if(target>0){
    const rate=value/target*100;
    achievement='达成 '+upPercent(rate);
    const delta=Number((rate-msProgress(period)).toFixed(1));
    deviation=`<b class="nsp-goal-deviation" data-status="${delta<0?'missed':'met'}">偏差 ${msDeviation(delta)}</b>`;
   }else achievement=missed?'未达标':'已达标';
  }else{
   const points=gap&&Math.abs(gap)<0.05?gap.toPrecision(1):fmt(gap,1);
   badge='差额 '+(gap>0?'+':'')+points+'%';
  }
 }
 return `<div class="nsp-goal-line" data-goal-value="${target??''}">
  ${badge?`<div class="nsp-goal-badges"><b class="nsp-goal-badge" data-status="${status}">${badge}</b>${deviation}</div>`:''}
  <div class="nsp-goal-comparison">${achievement?`<b>${achievement}</b>`:''}<span>${label} ${targetText}</span></div>
 </div>`;
}
function nspReturnAchievement(rows,plan){
 const seen=new Set();
 let total=0,passed=0;
 for(const row of rows)for(const member of row.members){
  if(seen.has(member.spuId))continue;
  seen.add(member.spuId);
  const identity=upIdentity(member),actual=upSummary(identity,plan.start,plan.end,'all').returnRate;
  if(!Number.isFinite(actual))continue;
  const target=rpLossReturnTarget(identity,'all',plan.start,plan.end);
  if(!Number.isFinite(target))continue;
  total++;
  if(actual<=target)passed++;
 }
 return {total,passed,rate:total?passed/total*100:null};
}
function nspAchievementCard(key,title,value,details,periodTag,missed=false,countGap=null){
 return `<div class="newmetric nsp-static-kpi" data-nsp-achievement="${key}">
  <span>${title}${nspKpiHelp(title)}${periodTag}</span>
  <strong class="num${missed?' target-missed':''}">${value}</strong>
  ${nspCountGapBadge(countGap)}
  <div class="nsp-kpi-details">${details}</div>
 </div>`;
}
function nspAchievement(source){
 const mode=source.mode==='year'?'year':'quarter';
 const {period,cutoff}=nspAssessmentQuery(source,mode);
 const {assessment,summary}=nspCardAssessment(source,mode);
 const plan=nspStructurePlan(source);
 plan.start=assessment.start;plan.end=cutoff;
 const rows=drawerWithPeriod(period,()=>nspFilterRows(nspCategoryRows(nspFilters.season,{start:plan.start,cutoff})),'new');
 const pool=rows.filter(p=>p.inNewPool);
 const periodTag=`<em class="nsp-period">${assessment.annual?period.year+'年':assessment.label}</em>`;
 const cost=nspCostSummary(assessment),returns=nspReturnAchievement(pool,plan);
 const levels=nspStructureActuals(pool,plan),sa=levels.S+levels.A,saTarget=plan.targets.S+plan.targets.A;
 const unsold=nspUnsoldSummary({origin:nspSelectedOrigin()});
 const delivery=nspDeliverySummary(assessment);
 const cards={
  success:nspSuccessKpi(summary,periodTag),
  cost:nspCostKpi(cost,periodTag),
  returns:nspAchievementCard('returns','新品目标退货率达成率',upPercent(returns.rate),
   `<small>达标 <b>${returns.passed}个</b> / 纳入统计 <b>${returns.total}个</b></small><span class="nsp-success-target">目标 ${brcNumber('new.returnAchievementRate')}%</span>`,
   periodTag,
   brcRateResult('new.returnAchievementRate',returns.rate)==='below'),
  sa:nspAchievementCard('sa','SA目标达成率',upPercent(saTarget?sa/saTarget*100:null),
   `<small>SA新品数 <b>${sa}个</b></small><span class="nsp-success-target">目标 ${saTarget}个</span>`,
   periodTag,saTarget>0&&sa<saTarget,sa-saTarget),
  delivery:nspDeliveryKpi(delivery,periodTag),
  unsold:nspAchievementCard('unsold','已提货未销售',`${unsold.rows.length}<span class="unit">个</span>`,
   `<button type="button" class="nsp-kpi-link" data-nsp-unsold aria-haspopup="dialog">查看明细</button>`,
   '')
 };
 return {cards,cost,plan,levels,unsold,delivery,periodTag};
}
