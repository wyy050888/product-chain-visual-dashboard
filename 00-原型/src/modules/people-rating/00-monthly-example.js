const pcMonthlyRatingTopics={
 product:['新品交付节点','产品档案校验','补齐渠道上线资料和交付责任清单'],
 pqm:['新品质量验证','首批联检','补齐产品评审记录和供应商整改回执'],
 pqe:['退货异常排查','批次整改验证','跟踪异常批次并复核退货变化'],
 lab:['样机复测排期','测试报告评审','安排复测并归档原始测试记录'],
 system:['制度受控发布','内审核查','核对内审结论和受控文档版本'],
 sqe:['供应商过程审核','工厂整改复验','核对供应商整改证据和验收节点'],
 quality:['品质风险复核','质量整改验收','复核问题批次及整改闭环'],
 id:['外观手板评审','CMF 终稿确认','冻结外观方案并提交七视图'],
 structure:['结构可行性复核','投模评审','跟进试模问题并更新结构图'],
 electronics:['硬件测试复核','安规整改验证','复测电磁兼容性并归档测试报告'],
 patent:['外观专利检索','专利侵权风险排查','核对规避方案和专利申请回执'],
 dqe:['样机测试','测试问题复验','复核逾期问题并归档测试数据'],
 mold:['模具可制造性评估','试模验收','协同结构工程师修订模具图纸'],
 shared:['风险事项核查','重点任务验收','核对进度和交付，回填验收结论']
};
const pcMonthlyExampleScores=[
 [20,30,25,25],[18,30,25,25],[16,30,25,25],[20,25,25,25],[14,30,25,25],
 [18,25,25,25],[12,30,25,25],[16,25,25,25],[20,30,20,20],[14,25,25,25],
 [18,30,20,20],[12,25,25,25],[16,25,25,20],[20,20,20,25],[14,25,20,25],
 [18,25,20,20],[12,25,20,25],[18,20,20,20],[12,20,20,20],[10,20,20,15]
];

function pcMonthlyExampleAvailable({start}){
 const current=dashboardSyncDate().slice(0,7),month=start.slice(0,7);
 return month===current||month===riskMonthShift(current,-1)||month==='2026-10';
}

function pcMonthlySharedScores(roster=totalPeopleRatingRoster()){
 const departments=new Map(),assigned=new Map();
 for(const person of roster){
  if(!person.department)continue;
  if(!departments.has(person.department))departments.set(person.department,[]);
  departments.get(person.department).push(person);
 }
 for(let position=0;assigned.size<pcMonthlyExampleScores.length;position++){
  const round=[...departments.values()].map(members=>members[position]).filter(Boolean);
  if(!round.length)break;
  for(const person of round.slice(0,pcMonthlyExampleScores.length-assigned.size)){
   assigned.set(person.department+'|'+person.name,pcMonthlyExampleScores[assigned.size]);
  }
 }
 return assigned;
}

function pcExampleDeductionStatuses(rule,score){
 let remaining=rule.weight-score;
 const statuses=[];
 const charges=Object.entries(rule.charges).filter(([,score])=>score>0).sort((a,b)=>b[1]-a[1]);
 for(const [status,charge] of charges){
  const count=Math.floor(remaining/charge);
  statuses.push(...Array(count).fill(status));
  remaining-=count*charge;
 }
 return statuses;
}

function pcMonthlyRatingExample(person,range,department,targetScores){
 const days=[];
 for(let date=range.start;date<=range.end;date=shiftDate(date,1)){
  const day=new Date(date+'T00:00:00Z').getUTCDay();
  if(day>0&&day<6)days.push(date);
 }
 if(!days.length)return {...person,...pcScoreProductEvidence()};
 const seed=Array.from(person.name+range.start).reduce((sum,char)=>sum+char.codePointAt(0),0);
 const scores=targetScores??pcMonthlyExampleScores[seed%pcMonthlyExampleScores.length];
 const topic=department==='research'?person.position:person.group;
 const [risk,task,plan]=pcMonthlyRatingTopics[topic]||pcMonthlyRatingTopics[department]||pcMonthlyRatingTopics.shared;
 const evidence={},deviations=[];
 let daily;
 pcProductRatingRubric.forEach((rule,index)=>{
  const statuses=pcExampleDeductionStatuses(rule,scores[index]);
  if(rule.key==='submission'){
   evidence[rule.key]=days.map((date,i)=>({id:date,text:date+' · 应交日报',status:statuses[(i+seed)%days.length]||'按时'}));
   const missing=evidence[rule.key].filter(item=>item.status==='漏交').length,late=evidence[rule.key].filter(item=>item.status==='迟交').length;
   daily={expected:days.length,submitted:days.length-missing,missing,late};
   if(missing||late)deviations.push({kind:'omission',text:`本月日报未交 ${missing} 次，迟交 ${late} 次。`});
   return;
  }
  evidence[rule.key]=statuses.map((status,i)=>({id:rule.key+'-'+i,status,text:days[(seed+index+i)%days.length]+' · '+(index===1?risk:task)+(i?'（第 '+(i+1)+' 项）':'')}));
  if(statuses.length)deviations.push({kind:index===1?'omission':index===2?'blocker':'solution',text:(index===1?risk:task)+' · '+statuses[0]});
 });
 const result=pcScoreProductEvidence(evidence);
 return {...person,...result,example:true,daily,
  work:[{text:'完成'+risk+'，整理风险记录并确认责任人。'},{text:'推进'+task+'，记录进度和跨部门反馈。'}],
  plans:[{text:plan+'。'},{text:'在下月首个复盘节点核对未闭环事项。'}],
  deviations,
  advice:pcProductRatingRubric.flatMap((rule,index)=>result.parts[index].points<rule.weight?[{text:rule.advice}]:[])
 };
}
