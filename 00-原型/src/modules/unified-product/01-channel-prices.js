// 按统计截止日查渠道价格档案，指导价与供价共用主销渠道销量最高的 SKU。
function upChannelPrices(identity,platform,end){
 const records=productChannelPriceSamples[identity.spuId]?.[platform]??[];
 const effective=records.find(row=>row.from<=end);
 const guide=upProduct(identity).guidePriceCents;
 const supply=productSupplySamples[identity.spuId]??null;
 return upStockSkus(identity).map((sku,index)=>{
  const record=effective?.skus[index];
  return {skuId:sku.skuId,guide:record?record[0]:guide,supply:record?record[1]:supply};
 });
}
function upSpuChannelPrice(identity,{start,end},platforms){
 const facts=upChannels(platforms).map(channel=>upSummary(identity,start,end,channel));
 const primary=upPrimaryPrices(facts,[identity],end);
 const price=primary?.priceCents??null;
 return {primaryChannel:primary?.channel??null,guidePriceCents:price,priceCents:price};
}
function upPrimaryPrices(platformFacts,members,end){
 const main=upMainSalesChannel(platformFacts);
 if(!main)return null;
 const channel=main.platform;
 const prices=members.flatMap(member=>{
  const identity=upIdentity(member);
  const volumes=new Map(upSkuOperatingRows(identity,main.start,end,channel).map(sku=>[sku.skuId,sku.sales]));
  return upChannelPrices(identity,channel,end).map(row=>({...row,sales:volumes.get(row.skuId)}));
 });
 // 同销量保持成员及 SKU 的档案顺序，任一价格缺失均不改取下一名。
 const top=prices.reduce((best,item)=>item.sales>(best?.sales??0)?item:best,null);
 return {channel,priceCents:top?.guide??null,supplyCents:top?.supply??null,supplySkuId:top?.skuId??null};
}
