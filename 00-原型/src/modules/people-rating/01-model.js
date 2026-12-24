function totalPeopleRatingDefaultMonth(){
 const [year,value]=dashboardSyncDate().split('-').map(Number);
 return {mode:'month',year,value};
}

function totalPeopleRatingRoster(){
 const product=pcProductRatingRoster().map(person=>({...person,key:person.personId??person.name,department:'产品中心'}));
 const known=[...product,...qcRoster.map(({name,role,group})=>({
  key:name,name,role,group,department:'品质中心',
  chains:qcMetricChainAssignments.flatMap(([labels,names])=>names.includes(name)?labels:[])
 }))];
 const knownNames=new Set(known.map(person=>person.name));
 const directory=gdTaskPeople().filter(person=>!knownNames.has(person.name))
  .map(({name,department})=>({key:name,name,department,role:'',chains:[]}));
 return [...known,...directory];
}

// 原型四项分值按既有部门名册分配，避免试算记录增加人员数量。
function totalPeopleRatingWithExampleScores(roster,range){
 const scores=pcMonthlySharedScores(roster),departments={'产品中心':'product','品质中心':'quality'};
 return roster.map(person=>{
  const points=scores.get(person.department+'|'+person.name);
  return points?pcMonthlyRatingExample(person,range,departments[person.department],points):person;
 });
}

function totalPeopleRatingData(month,monthCutoff){
 const {people}=pcPeopleRatingData({
  state:{mode:'month',month},monthCutoff,scoring:pcProductRatingScoring,ledger:week=>pcDailyReportWeeks[week]?.ledger,
  weeks:gdWeeklyReportRows,defaultWeek:pcProductRatingDefaultWeek,peopleForWeek:pcProductReportedPeople
 });
 const scores=new Map(people.map(person=>[person.personId??person.name,person]));
 const pending=pcScoreProductEvidence();
 const roster=totalPeopleRatingRoster().map(person=>{
  const rating=person.department==='产品中心'?scores.get(person.key):null;
  return {...rating,...person,score:rating?.score??null,parts:rating?.parts||pending.parts};
 });
 const [currentYear,currentMonth]=monthCutoff.split('-').map(Number);
 const exampleMonth=(month.year===2026&&month.value===10)||(month.year===currentYear&&month.value===currentMonth);
 if(!exampleMonth||roster.some(person=>Number.isFinite(person.score)))return roster;
 return totalPeopleRatingWithExampleScores(roster,uiNaturalPeriodRange(month,monthCutoff));
}

function totalPeopleRatingDepartmentAverages(people){
 const totals=new Map();
 for(const person of people){
  if(!Number.isFinite(person.score))continue;
  const entry=totals.get(person.department)||{sum:0,count:0};
  entry.sum+=person.score;entry.count++;
  totals.set(person.department,entry);
 }
 return new Map(Array.from(totals,([name,{sum,count}])=>[name,sum/count]));
}

function totalPeopleRatingRanks(people){
 const rated=people.filter(({score})=>Number.isFinite(score));
 const byName=(a,b)=>a.name.localeCompare(b.name,'zh-CN')||a.department.localeCompare(b.department,'zh-CN');
 return {
  high:[...rated].sort((a,b)=>b.score-a.score||byName(a,b)).slice(0,10),
  low:rated.sort((a,b)=>a.score-b.score||byName(a,b)).slice(0,10)
 };
}

function totalPeopleRatingSortValue(person,key){
 if(key==='score')return person.score;
 const index=pcProductRatingRubric.findIndex(rule=>rule.key===key);
 return person.parts[index]?.points;
}

function totalPeopleRatingSortRows(people,sort){
 return rpSortRows(people,sort,totalPeopleRatingSortValue);
}
