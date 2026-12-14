// 库存管控展示已发生呆滞：按真实库存库龄判断，与可售天数预警分离。
const ipStagnantMinAgeDays=60;
let ipStagnantChain='all';
function ipStagnantEligible(row){
 return Number.isFinite(row.staleUnits)&&row.staleUnits>0&&Number.isFinite(row.staleMaxAgeDays)&&row.staleMaxAgeDays>=ipStagnantMinAgeDays;
}
function ipStagnantShare(row){return Number.isFinite(row.staleUnits)&&Number.isFinite(row.totalUnits)&&row.totalUnits>0?row.staleUnits/row.totalUnits:null}
function ipStagnantBandOrder(row){return ipStaleAgeBand(row.staleMaxAgeDays)?.min??null}
function ipStagnantCompare(a,b){return rpStockNumericCompare(a,b,[['staleValueCents',-1],[ipStagnantBandOrder,-1],[ipStagnantShare,-1]])}
// 点击区间表头，只翻转区间顺序；同档始终优先展示积压件数多的 SKU。
function ipSortByAgeBand(rows,direction){
 return rows.slice().sort((a,b)=>rpStockNumericCompare(a,b,[[ipStagnantBandOrder,direction==='asc'?1:-1],['staleAgeBandUnits',-1]]));
}
function ipInventorySkuRows(){return pcUnscoped(rpStockSkuRows)}
function ipStagnantTopModel(rows,chains=null){
 const eligible=ipSeasonLedger(chains===null?rows:ipChainRows(rows,chains)).filter(ipStagnantEligible);
 const byChain=new Map(pfCategories.map(chain=>[chain,[]]));
 for(const row of eligible)byChain.get(pfIdentity(row).category)?.push(row);
 const activeChain=chains===null||chains.includes(ipStagnantChain)?ipStagnantChain:'all';
 const selected=activeChain==='all'?eligible:byChain.get(activeChain)||[];
 const counts={all:eligible.length,...Object.fromEntries([...byChain].map(([chain,items])=>[chain,items.length]))};
 return {count:selected.length,rows:selected.sort(ipStagnantCompare).slice(0,10),counts,activeChain};
}
