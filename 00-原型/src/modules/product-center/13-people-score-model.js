const pcPeopleRatingState={mode:'week',week:'',month:null,page:1};

function pcPeopleScoreLight(score){
 return score===null?null:score>=80?'绿灯':score>=60?'黄灯':'红灯';
}

function pcPeopleRatingSummary(people,deviationPeople=people){
 const lights={红灯:0,黄灯:0,绿灯:0};
 const rated=people.filter(person=>person.score!==null);
 for(const {score} of rated)lights[pcPeopleScoreLight(score)]++;
 const deviations=deviationPeople.flatMap(person=>person.deviations||[]);
 const deviationStats=gdTabs.resource.map(([kind,label])=>[label,deviations.filter(item=>item.kind===kind).length]);
 return {
  average:rated.length?rated.reduce((sum,person)=>sum+person.score,0)/rated.length:null,
  rated:rated.length,reported:people.length,lights,
  deviations:deviations.length,deviationStats
 };
}

function pcDailyReportSummary(week,chain,snapshot=pcDailyReportWeeks[week]){
 if(!snapshot)return null;
 const {capturedBySubmissionDay,ledger,demoCounts}=snapshot;
 const captured=chain===null&&capturedBySubmissionDay?capturedBySubmissionDay.reduce((sum,count)=>sum+count,0):null;
 // 只有同步完整的应交名册及提交明细可按人员、工作日期分类。
 if(!ledger?.complete)return {captured,counts:null,demoCounts:chain===null?demoCounts:null};
 const {asOf,expected,submissions}=ledger,end=shiftDate(week,6),cutoff=Date.parse(asOf);
 if(!Number.isFinite(cutoff)||chain!==null&&expected.some(row=>!Array.isArray(row.chains)))return {captured,counts:null};
 const keyOf=row=>JSON.stringify([row.personId,row.workDate]);
 const firstSubmissions=new Map();
 for(const row of submissions){
  const submitted=Date.parse(row.submittedAt),key=keyOf(row);
  if(submitted<=cutoff&&submitted<(firstSubmissions.get(key)??Infinity))firstSubmissions.set(key,submitted);
 }
 const due=new Map();
 for(const row of expected){
  if(row.exempt||row.workDate<week||row.workDate>end||chain!==null&&!row.chains.includes(chains[chain]))continue;
  const deadline=Date.parse(gdReportDeadline(row.workDate));
  if(deadline<=cutoff)due.set(keyOf(row),deadline);
 }
 const counts={expected:due.size,submitted:0,onTime:0,late:0,missing:0};
 for(const [key,deadline] of due){
  const submitted=firstSubmissions.get(key);
  if(submitted===undefined)counts.missing++;
  else{
   counts.submitted++;
   counts[submitted<=deadline?'onTime':'late']++;
  }
 }
 return {captured,counts};
}

function pcProductRatingDefaultWeek(reports){
 return reports.find(row=>row.reports.product&&pcPeopleWeeklyReports[row.monday])?.monday||dateRangePreset('week',DATA_CUTOFF)[0];
}

function pcProductRatingPeople(report){
 const chain=pcChain();
 return (report?.reports.product?pcPeopleWeeklyReports[report.monday]||[]:[]).filter(person=>chain===null||person.chains?.includes(chains[chain]));
}

// 跨月周归入周四所在月份。
function pcRatingMonth(state,week=state.week){
 if(state.month)return state.month;
 const thursday=shiftDate(week,3),date=thursday>DATA_CUTOFF?DATA_CUTOFF:thursday;
 return {mode:'month',year:Number(date.slice(0,4)),value:Number(date.slice(5,7))};
}
function pcPeopleRatingData(context){
 const {state,weeks,defaultWeek,peopleForWeek,filterPerson}=context,reports=weeks(),week=state.week||defaultWeek(reports);
 const mode=state.mode,month=pcRatingMonth(state,week),range=uiNaturalPeriodRange(month);
 const byWeek=new Map(reports.map(r=>[r.monday,r]));
 const selected=mode==='week'?reports.filter(r=>r.monday===week):reports.filter(r=>{
  const day=shiftDate(r.monday,3);return day>=range.start&&day<=range.end;
 });
 const scored=selected.map(report=>({report,rows:pcRatedWeek(context,report,byWeek.get(shiftDate(report.monday,-7)))}));
 const people=mode==='month'?pcRatedMonth(scored):scored[0]?.rows||[];
 const deviationPeople=selected.flatMap(peopleForWeek);
 return {mode,week,month,people:filterPerson?people.filter(filterPerson):people,
  label:mode==='month'?uiNaturalPeriodLabel(month):selected[0]?.label||week,
  deviationPeople:filterPerson?deviationPeople.filter(filterPerson):deviationPeople};
}
