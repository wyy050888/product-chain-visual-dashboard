// v3保存且/或条件组；读取时兼容v1数值、v2区间，旧存储保留。
const BRC_STORAGE='dashboard-business-rules-v3',BRC_PREVIOUS_STORAGE='dashboard-business-rules-v2',BRC_LEGACY_STORAGE='dashboard-business-rules-v1';
// 本次仅一次重置旧新品成功方案；升级后新增、编辑的规则正常保留。
const BRC_SUCCESS_DEFAULT_REVISION=1;
// 目标与季度、年度考核条件分开升级，修改目标不重置已保存的生效期间。
const BRC_SUCCESS_TARGET_REVISION=1;
const BRC_QUARTER_GSV_REVISION=1;
// 仅修正旧版四季品季度 GSV 单项门槛。年度方案、复合条件和后续主动编辑保持原值。
function brcUpgradeQuarterGsv(saved){
 if(saved.quarterGsvRevision)return false;
 const key='new.quarterGsv',timeline=saved.successTimeline;
 let changed=false;
 for(const conditions of [saved.conditions,timeline.baseline,...timeline.quarter.map(row=>row.conditions)]){
  const rule=conditions[key];
  if(rule?.op!=='gte'||rule.a!==510||rule.groupSkip||(rule.metric&&rule.metric!=='gsv'))continue;
  rule.a=brcDefaults[key];
  if(conditions===saved.conditions)saved.values[key]=rule.a;
  changed=true;
 }
 return changed;
}
const brcFixedConditionKeys=new Set([
 'quality.worsenReturn','quality.worsenReceived',
 'stock.warning.units','stock.top.minAgeDays'
]);
function brcRead(){
 try{
  const data=JSON.parse(localStorage.getItem(BRC_STORAGE)||localStorage.getItem(BRC_PREVIOUS_STORAGE)||localStorage.getItem(BRC_LEGACY_STORAGE)||'null');
  if(![1,2,3].includes(data?.version)||!Number.isInteger(data.revision)||data.revision<0)return null;
  const values=Object.fromEntries(brcDefinitions.map(rule=>[rule.key,rule.source==='数智罗盘SABC规则配置'?rule.value:data.values?.[rule.key]??rule.value]));
  // 将旧默认10天订正为15天；保留其他自定义值，后续显式保存的配置不再迁移。
  if(data.deliveryRuleRevision!==1&&values['new.deliveryDays']===10)values['new.deliveryDays']=brcDefaults['new.deliveryDays'];
  // 店铺退货改为实际减目标＞3%，旧相对比例条件不能沿用。
  const upgradeShopReturns=data.shopReturnRuleRevision!==1;
  if(upgradeShopReturns)values['shops.returnExcess']=brcDefaults['shops.returnExcess'];
  // 旧的本地SABC覆盖值不再参与运行，等级和经营标签始终读取统一来源。
  // 本次订正仅升级退货灯色，保留其他业务配置；后续用户保存的条件正常保留。
  const upgradeReturns=data.returnRuleRevision!==1,returnKeys=new Set(brcBands.filter(b=>b.id.startsWith('return.')).flatMap(b=>b.keys));
  if(upgradeReturns){values['lights.return']=2;values['lights.received']=.5;}
  // 退货恶化使用增长率门槛，呆滞预警和已呆滞按固定库龄分段。
  for(const key of brcFixedConditionKeys)values[key]=brcDefaults[key];
  const defaults=brcDefaultConditions(values),conditions=brcExpandLegacyFallbacks(Object.fromEntries(Object.entries(defaults).map(([key,c])=>[key,data.version>=2&&data.conditions?.[key]&&!brcFixedConditionKeys.has(key)&&!(upgradeReturns&&returnKeys.has(key))&&!key.startsWith('grades.')&&!(upgradeShopReturns&&key==='shops.returnExcess')?brcNormalizeCondition(data.conditions[key]):c])));
  // 旧配置只沿用目标值，达标方向由指标定义决定。
  for(const key of ['new.deliveryRate','new.costRate','new.successRate','new.returnAchievementRate']){
   conditions[key]={...defaults[key],a:conditions[key]?.a??values[key]};
  }
  if(!data.successTargetRevision)conditions['new.successRate']=defaults['new.successRate'];
  brcNormalizeGradeAxes(conditions,defaults);
  const projected=brcProjectValues(values,conditions);
  if(brcValidate(projected,conditions))return null;
  return {
   version:3,returnRuleRevision:1,deliveryRuleRevision:1,shopReturnRuleRevision:1,
   revision:data.revision,values:projected,conditions,updatedAt:String(data.updatedAt||''),
   successDefaultRevision:data.successDefaultRevision||0,successTargetRevision:data.successTargetRevision||0,
   quarterGsvRevision:data.quarterGsvRevision||0,
   successTimeline:brcSuccessReadTimeline(data.successDefaultRevision===BRC_SUCCESS_DEFAULT_REVISION?data.successTimeline:null,conditions,projected)
  };
 }catch(_){return null}
}
let brcSaved=brcRead()||{version:3,returnRuleRevision:1,deliveryRuleRevision:1,shopReturnRuleRevision:1,revision:0,values:{...brcDefaults},conditions:brcDefaultConditions(brcDefaults),updatedAt:''};
// 默认季度、年度各一套显式生效规则。
brcSaved.successTimeline??=brcSuccessReadTimeline(null,brcSaved.conditions,brcSaved.values);
const brcUpgradeSuccessTarget=!brcSaved.successTargetRevision&&brcSaved.values['new.successRate']===66;
const brcQuarterGsvChanged=brcUpgradeQuarterGsv(brcSaved);
if(brcSaved.successDefaultRevision!==BRC_SUCCESS_DEFAULT_REVISION||brcUpgradeSuccessTarget||brcQuarterGsvChanged){
 const next={...brcSaved,successDefaultRevision:BRC_SUCCESS_DEFAULT_REVISION,successTargetRevision:BRC_SUCCESS_TARGET_REVISION};
 if(brcUpgradeSuccessTarget){
  next.values={...next.values,'new.successRate':brcDefaults['new.successRate']};
  next.conditions={...next.conditions,'new.successRate':{op:'gte',a:next.values['new.successRate']}};
 }
 if(brcRead()){
  try{brcPersistRules({...next,revision:brcSaved.revision+1})}catch(_){brcSaved=next}
 }else brcSaved=next;
}
function brcNumber(key){return brcSaved.values[key]??brcDefaults[key]}
function brcCommit(group,draft,draftConditions=brcDefaultConditions(draft)){
 if(!brcGroups.some(([key])=>key===group))throw Error('业务对象不存在');
 if((brcRead()?.revision||0)!==brcSaved.revision)throw Error('配置已在其他页面更新，请取消更改后重试');
 const values={...brcSaved.values},conditions=brcCopyConditions(brcSaved.conditions);
 for(const item of brcConfigurableItems.filter(item=>item.group===group)){if(item.kind==='parameter')values[item.key]=draft[item.key];else conditions[item.key]=brcNormalizeCondition(draftConditions[item.key]);}
 const projected=brcProjectValues(values,conditions),invalid=brcValidate(projected,conditions);
 if(invalid)throw Object.assign(Error(invalid.message),{field:invalid.key});
 const next={version:3,returnRuleRevision:1,deliveryRuleRevision:1,shopReturnRuleRevision:1,revision:brcSaved.revision+1,values:projected,conditions,successTimeline:brcSuccessReadTimeline(brcSaved.successTimeline,brcSaved.conditions,brcSaved.values),updatedAt:new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'})};
 return brcPersistRules(next);
}
function brcPersistRules(next){
 next={...next,successDefaultRevision:BRC_SUCCESS_DEFAULT_REVISION,successTargetRevision:BRC_SUCCESS_TARGET_REVISION,quarterGsvRevision:BRC_QUARTER_GSV_REVISION};
 // 只持久化本系统维护的规则；SABC配置不写入本地规则存储。
 const owned=entries=>Object.fromEntries(Object.entries(entries).filter(([key])=>!key.startsWith('grades.')));
 try{localStorage.setItem(BRC_STORAGE,JSON.stringify({...next,values:owned(next.values),conditions:owned(next.conditions)}))}catch(_){throw Error('保存失败，请检查浏览器存储空间')}
 brcSaved=next;return next;
}
