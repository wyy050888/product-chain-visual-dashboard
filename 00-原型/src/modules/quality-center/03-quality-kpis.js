// 每张经营卡使用独立渐变，避免部门和岗位共用页面时 ID 冲突。
function qcBusinessArt(key,role){
 const shapes={
  sales:`<svg aria-hidden="true" class="art" viewBox="0 0 100 84"><defs><linearGradient id="col" x1="0" y1="1" x2="0.92" y2="0.05"><stop stop-color="#3471ff"/><stop offset="1" stop-color="#8dcaff"/></linearGradient><linearGradient id="edge"><stop stop-color="#2859e6"/><stop offset="1" stop-color="#609dff"/></linearGradient></defs>${[22,38,55].map((h,i)=>`<g transform="translate(${9+i*24},${68-i*5-h})"><path fill="url(#col)" d="M0 0l13 5v${h}l-13 -5z"/><path fill="#c4e2ff" d="M0 0l10 -5 13 5-10 5z"/><path fill="url(#edge)" d="M13 5l10 -5v${h}l-10 5z"/></g>`).join('')}</svg>`,
  margin:`<svg aria-hidden="true" class="art" viewBox="0 0 100 84"><defs><linearGradient id="mint"><stop stop-color="#04a79e"/><stop offset="1" stop-color="#91ead8"/></linearGradient></defs><path fill="url(#mint)" d="M12 38v15a36 21 0 1 0 72 0V38Z"/><path fill="#47cbbb" d="M84 38A36 21 0 1 1 41 17L46 30A13 8 0 1 0 61 38Z"/><path fill="url(#mint)" d="M48 10A38 22 0 0 1 87 31L63 31Q61 24 53 24Z"/><path fill="#0baf9f" d="M63 31H87V36H63Z"/></svg>`,
  scale:`<svg aria-hidden="true" class="art" viewBox="0 0 100 84"><defs><linearGradient id="violet"><stop stop-color="#8173ef"/><stop offset="1" stop-color="#c9baff"/></linearGradient></defs><g transform="rotate(-20 50 42)"><ellipse cx="49" cy="43" rx="30" ry="35" fill="#9c8aff"/><ellipse cx="43" cy="42" rx="30" ry="35" fill="url(#violet)"/><ellipse cx="43" cy="42" rx="22" ry="26" fill="#faf8ff"/><ellipse cx="43" cy="42" rx="16" ry="19" fill="url(#violet)"/><ellipse cx="43" cy="42" rx="9" ry="11" fill="#faf8ff"/></g><path d="M44 44L81 14" stroke="#8463ee" stroke-width="5" stroke-linecap="round"/><path d="M69 22L70 13L86 2L85 12L96 12L81 24Z" fill="url(#violet)"/></svg>`
 };
 return shapes[key].replaceAll('id="','id="qc-'+role+'-').replaceAll('url(#','url(#qc-'+role+'-');
}

function qcFocusTitle(label,help='',note=''){
 const icon=['新品表现','新品经营'].includes(label)?pcMetricIcon('launch'):qcSectionIcon(label);
 return `<h4 class="qc-focus-title">${icon}${label}${help}${note?'<small>'+note+'</small>':''}</h4>`;
}

function qcNewMetricHelp(key,label){
 if(key==='salesSuccess')return nspAssessmentHelpButton();
 return ['scale','onTimeLaunch','returns'].includes(key)?nspKpiHelp(label):'';
}

// 月视图按自然月展示经营和首批复盘，其他考核显示所在季度。
function qcFocusNew(parts,block,{person,scope,role,id}){
 const owner=person.name==='汇总'?'':person.name;
 const attribute=qcFocusValueAttr(person);
 const period=pcPeoplePeriod(qcPeopleState.mode,qcPeopleState.date);
 const monthly=period.mode==='month',pqm=role==='pqm';
 const businessPeriod=monthly?period.value+'月':period.mode==='quarter'?'Q'+period.value:period.mode==='year'?String(period.year).slice(-2)+'年':'';
 const assessmentPeriod=monthly?'Q'+Math.ceil(period.value/3):businessPeriod;
 const labels={sales:'新品 GSV',margin:'新品利润率',scale:'新品规模达成率',salesSuccess:'新品销售成功率',onTimeLaunch:'新品上线及时率',first:'新品品质成功率',returns:'新品退货目标达成率'};
 const biz=['sales','margin'];
 if(!pqm&&!monthly&&parts[0].scale!=null)biz.push('scale');
 const rates=['salesSuccess','onTimeLaunch',...(pqm?['first']:[]),'returns'];
 function card(key){
  const label=labels[key],business=biz.includes(key),sales=key==='sales',scale=key==='scale';
  const index=block.groups.findIndex(group=>group.detail===key);
  const group=block.groups[index],counts=block.summary[index];
  const read=(part,type)=>{
   const launch=part.launch[key],ratio=type?counts?.byType[type]:counts;
   let value=part[key],goal=part.targets[key],extra='';
   if(launch){
    value=launch.rate;goal=part.launch.targets[key];
    extra=(type?'':key==='salesSuccess'?'成功 ':'按时 ')+launch.passed+' / '+launch.total;
   }else if(ratio){
    value=msRatio(ratio.numerator,ratio.denominator);goal=group.targetPercent;
    extra=(type?'':key==='first'?'成功 ':'达标 ')+ratio.numerator+' / '+ratio.denominator;
   }else if(Number.isFinite(value)&&Number.isFinite(goal)){
    if(scale)extra='偏差 '+msDeviation(value-goal);
    else if(!type&&sales&&goal>0)extra='达成 '+upPercent(msRatio(value,goal));
    else if(!type&&!sales)extra='差额 '+msDeviation(value-goal);
   }
   if(value==null)extra='';
   const target=goal==null?'':(scale?'时间进度 ':'目标 ')+(sales?formatTargetAmount(goal,true)+'万':Number(goal.toFixed(1))+'%');
   const tone=value==null?'dim':goal!=null&&value<goal?'red':'';
   let number=value==null?'—':sales?fmt(value,1)+'<small>万元</small>':upPercent(value);
   if(key==='salesSuccess')number=nspDetailNumber(number,label,`data-qc-pqm-sales="${esc(scope.join('|'))}" data-type="${type||'all'}"`);
   if(group&&value==null&&!type)number=qcQualityRateButton(group,ratio,person,attribute);
   if(group&&value!=null){
    number=nspDetailNumber(qcMetricPercent(ratio),label,`data-qc-quality-detail="${key}" data-owner="${esc(owner)}" data-chain="${esc(person.chain)}" data-type="${type}"${!type?' '+attribute:''}`);
   }
   return {value,goal,extra,target,tone,number};
  };
  const main=read(parts[0],'');
  const detail=parts.slice(1).map((part,i)=>{
   const type=i?'自选':'自研',sub=read(part,type);
   return `<div class="split qc-dept-part"><span>${type}</span><b class="${sub.tone}">${sub.number}</b><small>${business&&!scale?sub.target:sub.extra}</small></div>`;
  }).join('');
  const help=key==='first'?qcRoleMetricHelp(group,label):qcNewMetricHelp(key,label);
  const tag=monthly&&pqm&&!business?`<small class="periodTag">${key==='first'?businessPeriod:assessmentPeriod}</small>`:'';
  const bar=!business&&!pqm&&main.value!=null&&main.goal!=null?`<span class="qbar"><i style="width:${Math.min(100,main.value)}%"></i><u style="left:${main.goal}%"></u></span>`:'';
  return `<section data-pc-metric="${key}" class="${business?'biz':'rate'} ${sales?'b0':''} ${business&&main.goal==null?'actual':''}">
   <h5>${label}${help}${tag}</h5><strong class="figure ${main.tone}">${main.number}</strong>
   ${business&&main.value!=null?qcBusinessArt(key,id):''}
   <div class="qnote"><span>${main.target}</span><em class="${business?main.tone||'good':''}">${main.extra}</em></div>
   ${bar}<div class="qdetails">${detail}</div></section>`;
 }
 return `<div class="overview" data-scope="${esc(scope.join('|'))}">
  <div>${qcFocusTitle(pqm?'新品表现':'新品经营','',businessPeriod)}<div class="deck bizdeck">${biz.map(card).join('')}</div></div>
  <div data-qc-card-section="新品品质">${qcFocusTitle('新品品质','',monthly&&pqm?'':assessmentPeriod)}<div class="deck rates">${rates.map(card).join('')}</div></div></div>`;
}
