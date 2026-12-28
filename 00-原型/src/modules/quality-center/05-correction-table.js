// 同一处配置表头、列宽、排序字段与展示口径。
const qcCostColumns=[
 ['产品名称',300],['整改投入日期',132,'investedAt','整改版首批出货日期'],
 ['改前已收退',115,'receivedBefore','改前已收退率 = 改前总退率 − 改前未收退率'],
 ['改后已收退',115,'receivedAfter','改后已收退率 = 改后总退率 − 改后未收退率'],
 ['浮动',96,'change','改后已收退 − 改前已收退'],
 ['盈亏线',112,'breakEven',{summary:'盈亏线 = 改善新增单件成本 ÷［售价 ×（1 − 平台费率）− 原始单件成本］'}],
 ['单量',92,'sales','本期纳入核算的整改版产品销量（台）'],
 ['单品投入',126,'unitInput',{summary:'单品投入 = 改善新增单件成本'}],
 ['总投入',126,'totalInvestment',{summary:'总投入 = 单量 ×（原始单件成本 + 改善新增单件成本）'}],
 ['总产出',140,'totalOutput',{summary:'总产出 = 单量 × 产品售价'}],
 ['单品盈亏',126,'unitGain',{summary:'单品盈亏 = 总盈亏 ÷ 销量'}],
 ['总盈亏',160,'gain',{summary:'总盈亏 = （总产出 − 总投入）×（改前已收退率 − 盈亏线 − 改后已收退率）'}],
 ['工厂承担比例',140,'factoryShare','工厂成本分摊金额 ÷ 改善新增单件成本 × 100%，新增成本为 0 时显示「—」'],
 ['品质问题根因',290],['整改方案简述',300],['品质',90],['操作',80]
];
const qcCostCompactColumnKey='qc-cost-details-compact:'+qcCostColumns.map(([name])=>name).join('|');
const qcCostCompact=matchMedia('(max-width:600px)');
qcCostCompact.addEventListener('change',()=>document.querySelectorAll('.qc-cost-table').forEach(qcSizeCostTable));
function qcSizeCostTable(grid){
 const widths=qcCostColumns.map(([,width])=>width);
 // 小屏保留中间列的滚动空间，桌面和小屏各自记忆拖动后的宽度。
 if(qcCostCompact.matches){widths[0]=176;grid.dataset.columnKey=qcCostCompactColumnKey}
 else delete grid.dataset.columnKey;
 grid.dataset.columnDefaults=grid.dataset.columnMinimums=JSON.stringify({...widths});
 grid.dataset.columnFill='';
 if(grid.querySelector('colgroup')){uiColumnInit(grid);return}
 const group=document.createElement('colgroup');
 for(const width of widths){const col=document.createElement('col');col.style.width=width+'px';group.append(col)}
 grid.prepend(group);
 grid.style.minWidth=widths.reduce((sum,w)=>sum+w,0)+'px';
}

function qcCostProjectTable(rows,start,end){
 const yuan=value=>value==null?'—':qcCorrectionMoney(value)+' 元';
 const percent=(value,digits=1)=>value==null?'—':fmt(value,digits)+'%';
 const body=rows.map(row=>{
  const {gain,change}=row;
  const tone=gain>0?'green':gain<0?'red':'muted';
  const mark=gain>0?'✓':gain<0?'×':'';
  const spu=row.product,name=spu?.name||row.spuCode||'—';
  const thumb=spu?.image?`<img ${productMediaAttributes(spu.image)} width="40" height="40" alt="" decoding="async">`:'';
  // 与产品管理共用主销渠道口径，仅取当前期间的 SPU 业绩。
  const primary=spu&&upMainSalesChannel(upChannels('all').map(platform=>upSummary(spu,start,end,platform)));
  const channel=primary?rpPlatformMark(primary.platform,{primary:true}):'';
  const product=`<div class="qc-cost-product">${thumb}<div><div class="pp-product-title"><span class="qc-cost-product-name">${esc(name)}</span>${channel}</div><small>${projectTypeBadge("品质整改",row.correctionType||"整改类型待确认")}</small></div></div>`;
  const movement=`<b class="${change<0?'green':change>0?'red':'muted'}">${change>0?'+':''}${percent(change,2)}</b>`;
  const limit=percent(row.breakEven,2);
  const result=`<span class="${tone}">${yuan(gain)}${mark?`<i class="qc-gain-mark" aria-label="${gain>0?'盈利':'亏损'}">${mark}</i>`:gain===0?' 持平':''}</span>`;
  return [product,row.investedAt||'—',percent(row.receivedBefore,2),percent(row.receivedAfter,2),movement,
   `<b>${limit}</b>`,row.sales==null?'—':fmt(row.sales),yuan(row.unitInput),yuan(row.totalInvestment),yuan(row.totalOutput),yuan(row.unitGain),
   result,percent(row.factoryShare,2),row.cause?gdCellPreview(esc(row.cause),'品质问题根因','更多'):'—',row.plan?gdCellPreview(esc(row.plan),'整改方案简述','更多'):'—',
   esc(row.owner||'—'),
   `<button type="button" class="link" data-qc-product="${esc(row.id)}">查看</button>`];
 });
 return table(qcCostColumns.map(([label,,key,rule])=>{
  if(!key)return label;
  const dir=key===qcCostState.sort?qcCostState.direction:'';
  const nextDirection=dir==='asc'?'降序':'升序';
  const sortLabel=`${label}，点击${nextDirection}排列`;
  const help=rule?.summary?`<button type="button" class="metric-help" aria-label="查看${esc(label)}指标口径" data-preserve-terms data-metric-rule="${esc(rule.summary)}"></button>`:'';
  const hint=help?'':rule;
  return `<button type="button" class="rp-sort-header" data-qc-cost-sort="${key}" data-direction="${dir}" aria-label="${sortLabel}"${hint?' title="'+esc(hint)+'"':''}>${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button>${help}`;
 }),body,'cc-table qc-cost-table');
}
