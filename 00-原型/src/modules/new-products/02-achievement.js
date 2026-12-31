function nspGoalLine(key,value,goal){
 const money=key==='sales',target=money?Math.round(goal.gsv*1e6):goal[key];
 const label=goal.label+'目标';
 const targetText=money?pfTargetYuan(target/100):upPercent(target);
 const diff=Number.isFinite(value)&&Number.isFinite(target)?value-target:null;
 const missed=goalMissed(value,target);
 const status=diff===null?'':missed?'missed':'met';
 let badge='';
 if(diff!==null){
  const gap=Math.abs(diff)<1e-10?0:diff;
  if(money){
   badge='差额 '+upMoney(gap,true);
  }else{
   const points=gap&&Math.abs(gap)<0.05?gap.toPrecision(1):fmt(gap,1);
   badge='差额 '+(gap>0?'+':'')+points+'%';
  }
 }
 return `<div class="nsp-goal-line" data-goal-value="${target??''}">
  ${badge?`<div class="nsp-goal-badges"><b class="nsp-goal-badge" data-status="${status}">${badge}</b></div>`:''}
  <div class="nsp-goal-comparison"><span>${label} ${targetText}</span></div>
 </div>`;
}
// 每行是一个产品简称。先比较型号的全平台合计，再只看代表型号的主销渠道。
function nspReturnRows(series,plan){
 const rows=[];
 for(const product of series){
  const {members}=product;
  const representative=upHighestPositiveGsv(members.map(member=>{
   const identity=upIdentity(member);
   return {member,identity,gsvCents:upSummary(identity,plan.start,plan.end,'all').gsvCents};
  }));
  if(!representative)continue;
  const {identity}=representative,main=rpMainReturnFacts(identity,plan);
  if(!Number.isFinite(main?.returnRate))continue;
  const {returnTarget,receivedTarget}=qrbReturnTargets(identity,main.platform);
  if(!Number.isFinite(returnTarget))continue;
  rows.push({...product,returnAssessment:{member:representative.member,main,returnTarget,receivedTarget,passed:main.returnRate<=returnTarget}});
 }
 return rows;
}
function nspReturnAchievement(series,plan){
 const rows=nspReturnRows(series,plan);
 const total=rows.length,passed=rows.filter(row=>row.returnAssessment.passed).length;
 return {total,passed,rate:total?passed/total*100:null};
}
const nspSaRateTitle='新品SA目标达成率';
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
 const {categories,type}=nspGoalScope();
 const plan=nspStructurePlan(source,categories.length===ltCategories.length?type:null);
 const structureTag=source.mode==='month'?`<em class="nsp-period">${source.value}月</em>`:null;
 if(source.mode!=='month')plan.start=assessment.start;
 plan.end=cutoff;
 const rows=drawerWithPeriod(period,()=>nspFilterRows(nspCategoryRows(nspFilters.season,{start:assessment.start,cutoff})),'new');
 const pool=rows.filter(p=>p.inNewPool);
 const periodTag=`<em class="nsp-period">${assessment.annual?period.year+'年':assessment.label}</em>`;
 const cost=nspCostSummary(assessment),returns=nspReturnAchievement(pool,{...plan,start:assessment.start});
 const levels=nspStructureActuals(rows,plan),sa=levels.S+levels.A,saTarget=ltAggregate([plan.targets.S,plan.targets.A]).value;
 const unsold=nspUnsoldSummary({developmentType:nspFilters.developmentType,origin:nspSelectedOrigin()});
 const delivery=nspDeliverySummary(assessment);
 const cards={
  success:nspSuccessKpi(summary,periodTag),
  cost:nspCostKpi(cost,periodTag),
  returns:nspAchievementCard('returns','新品退货目标达成率',nspDetailNumber(upPercent(returns.rate),'新品退货目标达成率'),
   `<small>达标 <b>${returns.passed}个</b> / 纳入统计 <b>${returns.total}个</b></small><button type="button" class="nsp-kpi-link" data-nsp-returns-entry aria-haspopup="dialog">查看明细</button><span class="nsp-success-target">目标 ${brcNumber('new.returnAchievementRate')}%</span>`,
   periodTag,
   brcRateResult('new.returnAchievementRate',returns.rate)==='below'),
  sa:saTarget===null?nspAchievementCard('sa','SA新品数',sa+'个',`<small>S级 ${levels.S}个　A级 ${levels.A}个</small>`,structureTag||periodTag):nspAchievementCard('sa',nspSaRateTitle,upPercent(saTarget?sa/saTarget*100:null),
   `<small>SA新品数 <b>${sa}个</b> / <span class="nsp-success-target">目标 ${saTarget}个</span></small>${saTarget?'<span class="nsp-rate-goal">目标 100%</span>':''}`,
   structureTag||periodTag,saTarget>0&&sa<saTarget,sa-saTarget),
  delivery:nspDeliveryKpi(delivery,periodTag),
  unsold:nspAchievementCard('unsold','已提货未销售',nspDetailNumber(unsold.rows.length,'已提货未销售','','个'),
   `<button type="button" class="nsp-kpi-link" data-nsp-unsold aria-haspopup="dialog">查看明细</button>`,
   '')
 };
 return {cards,cost,plan,levels,unsold,delivery,periodTag:structureTag||periodTag};
}
