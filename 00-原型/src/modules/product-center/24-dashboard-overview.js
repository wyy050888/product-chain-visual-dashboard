// 标题、图形和两栏样式与品质中心共用。考核明细仍按产品人员的链群归属打开。
function pcDashOverview(d,id){
 const monthly=d.mode==='month',period=periodShortText(d);
 const assessment=monthly?'Q'+Math.ceil(d.value/3):period;
 const business=[['sales','新品 GSV'],['margin','新品利润率']];
 if(!monthly)business.push(['scale','新品规模达成率']);
 const section=(title,note,kind,items)=>`<div>${qcFocusTitle(title,'',note)}<div class="deck ${kind}">${items.join('')}</div></div>`;
 return `<div class="qc-focus department pc-dash-business"><div class="overview">
  ${section('新品经营',period,'bizdeck',business.map(([key,label])=>pcBusinessCard(d,key,label,id)))}
  ${section('新品品质',assessment,'rates',pcMetricGroups.launch.rows[0].map(metric=>pcQualityCard(d,...metric)))}
 </div></div>`;
}
function pcDashSplit(read){
 return '<div class="qdetails pc-dash-split">'+['自研','自选'].map((type,i)=>{
  const {value,note,result,description}=read(type,i);
  return `<span class="split"><span data-project-type="${type}">${type}</span><b data-result="${result}"${description?' aria-description="'+description+'"':''}>${value}</b>${note?'<small>'+note+'</small>':''}</span>`;
 }).join('')+'</div>';
}
function pcBusinessCard(d,key,label,id){
 const sales=key==='sales',scale=key==='scale';
 const number=v=>!Number.isFinite(v)?pcDashEmpty:sales?fmt(v,1)+'<small>万元</small>':upPercent(v);
 const target=n=>!Number.isFinite(n)?'':(scale?'时间进度 ':'目标 ')+(sales?formatTargetAmount(n,true)+'万':Number(n.toFixed(1))+'%');
 const value=d[key],goal=d.targets[key],result=pcTargetResult(value,goal);
 const split=pcDashSplit((type,i)=>{
  const part=i?d.selected:d.self,v=part[key],t=part.targets[key];
  const status=pcTargetResult(v,t);
  return {value:number(v),result:status,note:scale?(status==='empty'?'':'偏差 '+msDeviation(v-t)):target(t)};
 });
 const more=result==='empty'?'':sales?(goal>0?'达成 '+upPercent(msRatio(value,goal)):''):(scale?'偏差 ':'差额 ')+msDeviation(value-goal);
 const tone=sales?(result==='below'?'red':'good'):pcGapTone(value,goal);
 return `<section class="biz pc-dash-kpi ${sales?'b0':''} ${d.mode==='month'?'actual':''}" data-pc-metric="${key}" data-result="${result}">
  <h5>${label}${scale?nspKpiHelp(label):''}</h5>
  <strong class="figure ${value==null?'dim':''}">${number(value)}</strong>
  ${value==null?'':qcBusinessArt(key,'pc-'+id)}
  <div class="qnote pc-dash-goals"><span class="pc-dash-target">${target(goal)}</span><em class="${tone}">${more}</em></div>${split}</section>`;
}
function pcRateDetail(key,label,type,rate){
 if(!Number.isFinite(rate))return pcDashEmpty;
 const text=upPercent(rate);
 if(key==='onTimeLaunch')return text;
 return nspDetailNumber(text,(type==='all'?'整体':type)+label,`data-pc-launch-detail="${key}" data-pc-launch-type="${type}"`);
}
function pcQualityCard(d,key,label,verb){
 const {passed,total,rate}=d.launch[key],goal=d.launch.targets[key];
 const result=pcTargetResult(rate,goal);
 const help=key==='salesSuccess'?nspAssessmentHelpButton():nspKpiHelp(label);
 const counts=p=>p.total?`${p.passed} / ${p.total}`:'';
 const split=pcDashSplit((type,i)=>{
  const part=(i?d.selected:d.self).launch[key];
  return {value:pcRateDetail(key,label,type,part.rate),result:pcTargetResult(part.rate,goal),note:counts(part),description:verb+' '+part.passed+' / '+part.total};
 });
 const bar=result==='empty'?'':`<span class="qbar"><i style="width:${Math.min(100,rate)}%"></i><u style="left:${goal}%"></u></span>`;
 return `<section class="rate" data-pc-metric="${key}" data-result="${result}">
  <h5>${label}${help}</h5>
  <strong class="figure pc-dash-rate ${rate==null?'dim':''}" aria-description="${verb} ${passed} / ${total}">${pcRateDetail(key,label,'all',rate)}</strong>
  <div class="qnote"><span>${goal==null?'':'目标 '+goal+'%'}</span><em>${total?verb+' '+counts(d.launch[key]):''}</em></div>
  ${bar}${split}</section>`;
}
