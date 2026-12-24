// 目标按岗位配置。季度可单独调整，年度仅累加数量目标。
const rdElectronicsGoals=Array.from({length:4},()=>({
 starts:1,sales:1,迭代升级方案:1,竞品拆机报告:1
}));
function rdElectronicsTargets(mode,start){
 if(mode==='month')return null;
 const quarter=pcPeoplePeriod('quarter',start).value;
 const goals=mode==='year'?rdElectronicsGoals:[rdElectronicsGoals[quarter-1]];
 return Object.fromEntries(Object.keys(goals[0]).map(key=>[key,goals.reduce((n,g)=>n+g[key],0)]));
}

// 原型台账按年复用月日。每条专利只记录一次受理和一次关联产品首次有效销售。
const rdElectronicsLedger={
 熊鸿强:{starts:['01-12','10-08'],patents:[['01-06','03-12'],['05-08','10-16'],['07-15'],['11-03']]},
 古昌林:{starts:['02-08','05-11'],patents:[['02-15','07-18'],['08-03'],['10-21']]},
 王雄:{starts:['11-12'],patents:[['03-05'],['06-12','11-07'],['08-14'],['12-06']]}
};
function rdElectronicsDeliveries(name,{month,start,end}){
 const m=Number(month.slice(5)),offset=(m-1)%3,year=month.slice(0,4);
 const inMonth=date=>date&&date.startsWith(month.slice(5))&&qcPqmWithin(year+'-'+date,[start,end]);
 const accepted=rdElectronicsLedger[name]?.patents.filter(([date])=>inMonth(date)).length??0;
 // 交付台账按完成事件归期，未完成任务只出现在应交月。
 const lead=name==='熊鸿强',second=name==='古昌林';
 const files=[];
 function add(file,completed,source){
  files.push({file,stage:file,qty:1,completed:Number(completed),source,type:'台账'});
 }
 if(offset===(lead?0:second?1:2))add('迭代升级方案',lead||second&&m===2,'方案审核台账');
 for(let i=0;i<accepted;i++)add('实用新型专利',true,'专利受理台账');
 if(offset===2&&lead)add('实用新型专利',false,'专利受理台账');
 if(offset===1&&lead||offset===2&&second)add('竞品拆机报告',lead||m===6,'拆机报告台账');
 if(offset===0||offset===1&&(lead||second))add('设计质量工程',!second||offset===0,'设计质量台账');
 return files;
}

function rdElectronicsIntro(rows,range,chain,mode,targets){
 const [start,end]=range,year=start.slice(0,4);
 const inRange=date=>date&&qcPqmWithin(year+'-'+date,range);
 const people=new Map(),total={starts:0,sales:0};
 for(const {person:{name}} of rows){
  const ledger=rdElectronicsLedger[name];
  const starts=ledger?.starts.filter(inRange).length??0;
  const sales=ledger?.patents.filter(([,firstSale])=>inRange(firstSale)).length??0;
  people.set(name,{starts,sales});
  total.starts+=starts;
  total.sales+=sales;
 }
 // 与 ID 和结构共用新品专项的成本口径，按岗位授权链群过滤。
 const period=pcPeoplePeriod(mode,start);
 const scope=row=>qcPqmVisibleChain({group:'electronics',chain},pfCategory(row));
 const launch=pcLaunchOutcomes(period,{start,end},scope)();
 const costMetrics=pcMetricGroups.launch.rows[0].filter(([key])=>key==='costPass');
 const innovationHelp=qcRuleHelpButton('查看研发创新指标口径',{
  summary:'按所选期间统计电子硬件立项和实用新型专利销售转化。',
  items:[['电子硬件创新立项数','按电子硬件创新项目的立项日期统计。'],
   ['转化销售专利数','按关联产品首次有效销售日期统计，每件实用新型专利只计一次。']]
 },'研发创新');
 const costHelp=qcRuleHelpButton('查看新品目标成本达标率口径',{
  summary:'按岗位可见链群统计，月视图显示截至当月的季度表现。',
  items:pcMetricGroupRules.launch.items.filter(([key])=>key==='新品目标成本达标率')
 },'新品目标成本达标率');
 const missed=(value,target)=>pcTargetResult(value,target)==='below'?'target-missed':'';
 const cost=`<section class="qc-card-section pc-metric-group rd-electronics-cost">
  <header><h4>${pcMetricIcon('launch')}${launch.label} 新品表现${costHelp}</h4></header>
  ${pcLaunchStrip(costMetrics,launch,true)}</section>`;
 function intro(values,summary){
  const metric=(key,title,unit)=>{
   const target=summary?targets?.[key]:null;
   return `<div><dt>${title}</dt><dd><strong class="${missed(values[key],target)}">${values[key]}</strong>${target==null?'':`<span>/ ${target}</span>`} ${unit}</dd></div>`;
  };
  return `<div class="rd-electronics-performance" data-metric-help-disabled>
   <section class="qc-card-section rd-electronics-innovation"><header><h4>${qcSectionIcon('研发创新')}研发创新${summary?innovationHelp:''}</h4>
    ${summary&&targets?'<small>实际 / 目标</small>':''}</header>
    <dl>${metric('starts','电子硬件创新立项数','个')}${metric('sales','转化销售专利数<small>（实用新型）</small>','项')}</dl>
   </section>${summary?cost:''}</div>`;
 }
 return {overviewIntro:intro(total,true),personIntro:name=>intro(people.get(name),false)};
}
