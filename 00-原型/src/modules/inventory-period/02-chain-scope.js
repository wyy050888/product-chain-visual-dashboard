const ipPreviewAccountId=new URLSearchParams(location.search).get('dashboard-account');
const ipPreviewProductOwner={id:'product-center:张晓阳',name:'张晓阳'};
const ipChainSelections=new Map();

function ipInventoryAccess(boardId=dpState.view==='department'?dwActive:'total'){
 const board=rmBoards.find(board=>board.id===boardId),{roles}=rmReadRoles();
 const roleCode=boardId!=='total'&&dpState.role==='owner'?'chain-owner':'director';
 const previewOwner=roleCode==='chain-owner'&&boardId==='product'?ipPreviewProductOwner:null;
 const account=ipPreviewAccountId===null?previewOwner:rmSystemAccounts().find(account=>account.id===ipPreviewAccountId);
 const grants=roles.filter(role=>role.status==='enabled'&&(ipPreviewAccountId===null
  ? role.code===roleCode&&(!previewOwner||!role.users?.length||rmRoleHasAccount(role,previewOwner))
  : account&&rmRoleHasAccount(role,account)))
  .filter(role=>role.dashboards[boardId]?.modules.includes(rmInventoryModule.id));
 const key=JSON.stringify([boardId,ipPreviewAccountId??roleCode]);
 if(!grants.length)return {key,visible:false,chains:[]};
 if(grants.some(role=>role.dashboards[boardId].scopes.inventory==='full'))return {key,visible:true,chains:pfCategories,full:true};
 if(!account)return {key,visible:true,chains:[]};
 const assigned=previewOwner&&ipPreviewAccountId===null?grants.map(role=>({...role,users:[account.id]})):grants;
 const departments=smChainAccessRows(account,board,rmInventoryModule,assigned,smReadChainMemberships().groups);
 const chains=pfCategories.filter(chain=>departments.some(row=>chain==='个护&健康'
  ? ['个护','健康'].every(part=>row.chains.includes(part))
  : row.chains.includes(chain)));
 return {key,visible:true,chains};
}
function ipChainSelection(access){return pfSelected(ipChainSelections.get(access.key)).filter(chain=>access.chains.includes(chain))}
function ipEffectiveChains(access){
 const selected=ipChainSelection(access);
 return selected.length?selected:access.full?null:access.chains;
}
function ipRecordChain(row){return pfIdentity(row).category}
function ipChainRows(records,chains){return chains===null?records:records.filter(row=>chains.includes(ipRecordChain(row)))}
function ipInventoryLedger(){return pcUnscoped(()=>inventoryProductLedger())}

function ipSetChain(access,value){
 if(value!=='all'&&!access.chains.includes(value))return false;
 ipChainSelections.set(access.key,pfToggleChoice(ipChainSelection(access),value));
 return true;
}
function ipChainFilterMarkup(access,records){
 const counts=new Map(),fixed=access.chains.length===1;
 for(const row of records){const chain=ipRecordChain(row);counts.set(chain,(counts.get(chain)??0)+1)}
 const selected=fixed?access.chains:ipChainSelection(access),options=fixed?access.chains:['all',...access.chains];
 const buttons=options.map(chain=>`<button type="button" data-ip-chain="${esc(chain)}" aria-pressed="${pfOptionSelected(selected,chain)}"${fixed?' aria-disabled="true"':''}>${chain==='all'?'全部':esc(chain)}<span>${chain==='all'?records.length:counts.get(chain)??0}</span></button>`).join('');
 return access.chains.length?`<span class="ip-chain-filter kpm-scope-group" role="group" aria-label="库存链群"><span class="ip-chain-label kpm-scope-label">链群</span>${buttons}</span>`:'';
}

function dpInventoryRows(access=ipInventoryAccess()){
 return ipChainRows(ipInventoryLedger(),ipEffectiveChains(access));
}
function dpInventoryChainFilter(access){
 return ipChainFilterMarkup(access,ipChainRows(ipInventoryLedger(),access.full?null:access.chains));
}
document.addEventListener('click',event=>{
 const button=event.target.closest('section#dp-inventory [data-ip-chain]');
 if(!button||button.getAttribute('aria-disabled')==='true'||!ipSetChain(ipInventoryAccess(),button.dataset.ipChain))return;
 renderDepartment();
 $(`section#dp-inventory [data-ip-chain="${button.dataset.ipChain}"]`)?.focus({preventScroll:true});
});
document.addEventListener('keydown',event=>{
 const next=ipFilterTabInDirection(event.target.closest('section#dp-inventory [data-ip-chain]'),event.key);if(!next)return;
 event.preventDefault();next.focus({preventScroll:true});
});
