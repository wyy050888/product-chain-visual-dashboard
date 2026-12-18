const qcDetailTitles={first:'首批退货考核明细',day90:'上市90天退货考核明细'};
const qcDetailDays=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/86400000);

function qcDetailProduct(row){
 const link=upIdentity(row.spuId);
 const base=link?upProduct(link):null;
 const name=base?.name||row.name||'未关联产品';
 return {
  name,spuId:link?.spuId,image:base?.image,channel:base?.channel,
  type:['自研','自选'].includes(link?.developmentType)?link.developmentType:'-',
  chain:filterCatalog.normalizeChain(row.category),
  query:[name,row.name,link?.model,link?.spuCode].filter(Boolean).join(' ').toLowerCase()
 };
}

// 与岗位卡按同一人员和链群组合取数，筛选项只提供当前权限内的记录。
function qcDetailScope(role){
 const members=qcRosterByChain(qcMetricRoster(role));
 const grants=new Map(members.map(([chain,people])=>[chain,new Set(people.map(p=>p.name))]));
 return (row,field)=>grants.get(filterCatalog.normalizeChain(row.category))?.has(row[field]);
}

function qcReturnDetails(detail,range){
 const first=detail==='first',source=qcPqmSources(range),allowed=qcDetailScope('pqm');
 const products=first&&source.firstReviewLaunches||source.launches;
 return qcPqmReviewRows(products.filter(p=>allowed(p,'quality')),range,first,true).map(row=>{
  const {product,review,sold,returned,pending,passed,asOf,start,end}=row;
  const rate=sold?returned*100/sold:null;
  const launch=product.launch;
  return {
   ...qcDetailProduct(product),owner:product.quality,launch,review,start,end,
   quarter:launch.slice(0,4)+' Q'+Math.ceil(Number(launch.slice(5,7))/3),
   age:qcDetailDays(launch,pending?asOf:review)+1,remaining:pending?qcDetailDays(asOf,review):0,
   sold,returned,rate,target:product.target,diff:rate===null?null:rate-product.target,
   status:pending?'待复盘':passed?'已达标':'未达标'
  };
 });
}

function qcDetailStats(rows){
 const states=['已达标','未达标','待复盘'];
 const counts=Object.fromEntries(states.map(key=>[key,rows.filter(r=>r.status===key).length]));
 const total=rows.length-(counts['待复盘']||0);
 return {total,counts,percent:qcMetricPercent(qcMetricRatio(counts[states[0]],total))};
}

function qcDetailFilterGroups(detail,rows,chain){
 const values=key=>[...new Set(rows.map(row=>row[key]).filter(Boolean))];
 const groups=[['type','项目类型',['自研','自选','-']]];
 if(detail==='day90')groups.push(['quarter','上市季度',values('quarter').sort()]);
 const chains=values('chain');
 if(chain&&!chains.includes(chain))chains.push(chain);
 groups.push(['chain','链群',chains]);
 return groups;
}

function qcDetailFilterRows(rows,selected,query,status){
 const matches=row=>status==='全部'?row.status!=='待复盘':row.status===status;
 const searched=rows.filter(row=>row.query.includes(query)||row.owner?.toLowerCase().includes(query));
 const filters=Object.entries(selected).filter(([,value])=>value);
 const accepts=(row,skip)=>filters.every(([key,value])=>key===skip||row[key]===value);
 const scope=searched.filter(row=>accepts(row));
 // 每组忽略自身选择，数量代表切换到该选项后的记录数。
 const counts={};
 for(const key of Object.keys(selected)){
  const group=counts[key]=new Map([['',0]]);
  for(const row of searched){
   if(!matches(row)||!accepts(row,key))continue;
   group.set('',group.get('')+1);
   group.set(row[key],(group.get(row[key])||0)+1);
  }
 }
 return {scope,filtered:scope.filter(matches),counts};
}
