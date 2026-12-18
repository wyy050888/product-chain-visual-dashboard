function rpViolationListActions(){
 return `<div class="rp-violation-actions">
  <button type="button" class="btn small" id="rp-download-violations" title="按平台分表下载所选期间的产品和店铺违规，含无法关联产品的店铺违规及已复核记录">下载全平台明细</button>
  <button type="button" class="btn small" id="qrb-list-config">配置总退货率目标</button>
 </div>`;
}

// 详情中的店铺和违规对象各占一格，导出时拆分名称和 ID，六个平台均保留链接信息。
function rpViolationSheet(platform){
 const columns=[
  ['产品名称','name',32],['SPU码','spuCode',26],['风险类型','penalty',16],
  ['记录来源','origin',20],['品牌','brand',14],['型号','model',20],
  ['店铺名称','shop',28],['店铺ID','shopId',22],['链接标题','linkTitle',46],['链接ID','linkId',24],
  ['处罚类型','penalty',16],['涉及金额（元）','amount',16],
  ...upViolationColumns[platform].filter(([,key])=>key!=='shop'&&key!=='object'),
  ['排查说明','note',42],['复核非品质违规','reviewed',18]
 ];
 const widths={number:26,reason:28,action:24,description:36,advice:36,period:30,occurredAt:24,updatedAt:24,appealDeadline:24,subject:26};
 return {
  name:platform,headers:columns.map(([label])=>label),rows:[],
  layout:{dataExport:true,frozenColumns:3,rowHeight:42,widths:columns.map(([,key,width])=>width||widths[key]||18),
   numericColumns:[columns.findIndex(([,key])=>key==='amount')]},
  append(record){this.rows.push(columns.map(([,key])=>record[key]??''))}
 };
}

// 仅按平台、店铺、原始违规编号和处罚类型合并两份台账，保留同源多笔及不同链接。
function rpCombineViolations(products,shops){
 const pending=new Map(),rows=[...products];
 const key=row=>row.originalNumber&&row.shopId?JSON.stringify([row.platform,String(row.shopId),String(row.originalNumber),row.penalty]):null;
 for(const row of products){
  const id=key(row);
  if(!id)continue;
  if(!pending.has(id))pending.set(id,[]);
  pending.get(id).push(row);
 }
 for(const shop of shops){
  const list=pending.get(key(shop));
  const index=list?.findIndex(p=>(!shop.linkId||!p.linkId||String(shop.linkId)===String(p.linkId))&&(!shop.spuCode||!p.spuCode||shop.spuCode===p.spuCode))??-1;
  if(index<0){rows.push(shop);continue}
  const [match]=list.splice(index,1);
  match.origin='产品及店铺违规';
  match.note=[...new Set([match.note,shop.note].filter(Boolean))].join('\n');
  if(shop.reviewed==='是')match.reviewed='是';
 }
 return rows;
}

function rpExportViolation(event,detail,product,platform,review,origin){
 const type=rpViolationMetricKey(event.type),originalNumber=event.violationId??event.number;
 return {...detail,platform,origin,originalNumber,number:originalNumber||detail.number,
  name:product?.name,spuCode:product?.spuCode,brand:product?.brand,model:product?.model,
  penalty:sdEventNames[type]||event.type,amount:['fine','frozen'].includes(type)?event.amount:null,
  note:review?.note,reviewed:review?.reviewed?'是':'否'};
}

function rpShopViolationExportRows(filters,reviews){
 if(!qcCan(qcRiskPermissions[1]))return [];
 const shops=qcScopedRiskRows(1,pcRiskScopeRows(1,sbAllShops(false)));
 const {start,end}=qrWindow(),rows=[];
 const productFilters={...filters,qualityRisk:'all'};
 for(const shop of shops){
  for(const event of sdEvents(shop,start,end,false)){
   if((filters.qualityOnly&&event.reasonType!=='quality')||!pfIncludes(filters.qualityRisk,event.type))continue;
   const product=event.linkedProduct;
   if(product){
    const allowed=qcScopedRiskRows(0,pcRiskScopeRows(0,[product]));
    if(!rpFilterRows(0,allowed,productFilters).length)continue;
   }else{
    // 未到品的处罚只能按店铺已知属性匹配，不能借用主营 SPU 的型号或分级。
    if(filters.query?.trim()||pfSelected(filters.grade).length||
     !pfMatches(shop,filters,{brand:shop.brand,chain:shop.chain,category:pfCategory(shop)}))continue;
   }
   const detail=sdViolationDetail({shop},event);
   rows.push(rpExportViolation(event,detail,product,shop.channel,reviews.get(event.reviewKey),'店铺违规'));
  }
 }
 return rows;
}

function rpViolationExportSheets(filters){
 // 跨平台、跨页取数。复核结果作为导出列，不能预先扣除。
 const records=rpFilterRows(0,rpListRows(0,false,'all'),{...filters,excludeReviewed:false});
 const sheets=new Map(qrPlatforms.map(platform=>[platform,rpViolationSheet(platform)]));
 const reviews=rpReadViolationReviews(),products=[];
 for(const record of records){
  const product=rpProduct(record);
  const events=upViolationRows({quality:[record]},filters.qualityOnly,record.platform,false);
  for(const event of events){
   if(!pfIncludes(filters.qualityRisk,rpViolationMetricKey(event.type)))continue;
   products.push(rpExportViolation(event,upViolationDetail(product,event),product,record.platform,reviews.get(event.reviewKey),'产品违规'));
  }
 }
 const shops=rpShopViolationExportRows(filters,reviews);
 for(const row of rpCombineViolations(products,shops))sheets.get(row.platform).append(row);
 return [...sheets.values()];
}

function rpDownloadViolations(filters){
 try{
  const {sheets,start,end}=rpWithListPeriod(()=>({sheets:rpViolationExportSheets(filters),...qrWindow()}));
  downloadImportTemplate(sheets[0].headers,[],`全平台店铺及产品违规明细_${start}_${end}`,{sheets});
  toast(`已导出 ${sheets.length} 个平台，共 ${sheets.reduce((sum,sheet)=>sum+sheet.rows.length,0)} 条违规明细`);
 }catch(error){
  console.error('店铺及产品违规明细导出失败',error);
  toast('违规明细下载失败，请重试');
 }
}
