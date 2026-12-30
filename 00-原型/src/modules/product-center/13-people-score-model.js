function pcPeopleScoreLight(score){
 return score===null?null:score>=80?'绿灯':score>=60?'黄灯':'红灯';
}

function pcPeopleRatingSummary(people,deviationPeople=people,bands){
 const lights=Object.fromEntries((bands?.map(band=>band.label)||['红灯','黄灯','绿灯']).map(label=>[label,0]));
 const rated=people.filter(person=>person.score!==null);
 for(const {score} of rated)lights[bands?bands.find(band=>score>=band.min).label:pcPeopleScoreLight(score)]++;
 const deviations=deviationPeople.flatMap(person=>person.deviations||[]);
 const deviationStats=gdTabs.resource.map(([kind,label])=>[label,deviations.filter(item=>item.kind===kind).length]);
 return {
  average:rated.length?rated.reduce((sum,person)=>sum+person.score,0)/rated.length:null,
  rated:rated.length,reported:people.length,lights,
  deviations:deviations.length,deviationStats
 };
}

function pcProductRatingDefaultWeek(reports){
 return reports.find(row=>row.reports.product&&pcPeopleWeeklyReports[row.monday])?.monday||dateRangePreset('week',DATA_CUTOFF)[0];
}

function pcProductReportedPeople(report){
 return report?.reports.product?pcPeopleWeeklyReports[report.monday]||[]:[];
}

// 跨月周归入周四所在月份。
function pcRatingMonth(state,week=state.week){
 if(state.month)return state.month;
 if(state.mode==='month')return totalPeopleRatingDefaultMonth();
 const thursday=shiftDate(week,3),date=thursday>DATA_CUTOFF?DATA_CUTOFF:thursday;
 return {mode:'month',year:Number(date.slice(0,4)),value:Number(date.slice(5,7))};
}
function pcPeopleRatingData(context){
 const {state,weeks,defaultWeek,peopleForWeek,filterPerson,scoring}=context,reports=weeks(),week=state.week||defaultWeek(reports);
 const mode=state.mode,month=pcRatingMonth(state,week),range=uiNaturalPeriodRange(month,context.monthCutoff??(context.monthlyRoster?dashboardSyncDate():undefined));
 const selected=mode==='week'?reports.filter(r=>r.monday===week):reports.filter(r=>{
  const day=shiftDate(r.monday,3);return day>=range.start&&day<=range.end;
 });
 let people;
 if(scoring){
  const period=mode==='month'?range:dateRangeWeek(week);
  people=scoring.people(context,selected,period,mode);
 }else{
  const byWeek=new Map(reports.map(r=>[r.monday,r]));
  const scored=selected.map(report=>({report,rows:pcRatedWeek(context,report,byWeek.get(shiftDate(report.monday,-7)))}));
  people=mode==='month'?pcRatedMonth(scored):scored[0]?.rows||[];
 }
 const deviationPeople=mode==='month'&&scoring?people:selected.flatMap(peopleForWeek);
 return {mode,week,month,range,people:filterPerson?people.filter(filterPerson):people,
  label:mode==='month'?uiNaturalPeriodLabel(month):selected[0]?.label||week,
  deviationPeople:filterPerson?deviationPeople.filter(filterPerson):deviationPeople};
}
// 按员工评级逐月取分，各月等权。使用独立期间，不改变评级页的日期和分页。
function pcMetricScores(context,start,end){
 const cutoff=dashboardSyncDate(),last=(end<cutoff?end:cutoff).slice(0,7);
 const totals=new Map();
 for(let key=start.slice(0,7);key<=last;key=dateRangeMonthShift(key,1)){
  const [year,value]=key.split('-').map(Number);
  const state={mode:'month',month:{mode:'month',year,value},week:''};
  const {people}=pcPeopleRatingData({...context,state,monthCutoff:cutoff});
  for(const {name,score} of people){
   if(!Number.isFinite(score))continue;
   const item=totals.get(name)??{sum:0,count:0};
   item.sum+=score;
   item.count++;
   totals.set(name,item);
  }
 }
 return new Map([...totals].map(([name,{sum,count}])=>[name,sum/count]));
}
