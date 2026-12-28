let brcActiveGroup=brcGroups[0][0],brcDraft={...brcSaved.values},brcDraftConditions=brcCopyConditions(brcSaved.conditions),brcError='',brcErrorField='';
function brcDirty(group=brcActiveGroup){return brcConfigurableItems.some(item=>item.group===group&&(item.kind==='parameter'?brcDraft[item.key]!==brcSaved.values[item.key]:!brcSameCondition(brcDraftConditions[item.key],brcSaved.conditions[item.key])))}
function brcField(item,instance='table'){return brcTableField(item.key,instance)}
function brcUpdateGroupMark(){
 const tab=$('#brc-tab-'+brcActiveGroup);
 if(!tab)return;
 tab.querySelector('.brc-dirty')?.remove();
 if(brcDirty())tab.insertAdjacentHTML('beforeend','<i class="brc-dirty" aria-label="未保存"></i>');
}
function brcRender(){
 const host=$('#business-rule-page');if(!host)return;
 brcUpdateGroupMark();
 host.querySelector('#brc-cards').classList.toggle('brc-new-layout',brcActiveGroup==='new');
 const {title,tabs,panel,target}=brcRenderSections(brcActiveGroup);
 const sections=host.querySelector('.brc-new-tabs');
 sections.setAttribute('aria-label',title+'规则模块');
 sections.innerHTML=tabs;
 host.querySelector('#brc-panel').hidden=!!target;
 for(const item of brcTargetSections.values()){
  item.pane.hidden=item.controls.hidden=item!==target;
 }
 target?.onShow();
 host.querySelector('#brc-cards').innerHTML=panel;
 host.querySelector('.brc-footer').hidden=brcActiveGroup==='new'&&brcActiveNewSection==='success';
 host.querySelector('#brc-error').textContent=brcError;host.querySelector('[data-brc-save]').disabled=!brcDirty();host.querySelector('[data-brc-cancel]').disabled=!brcDirty()&&!brcError;requestAnimationFrame(brcEnsureActiveTab);
}
registerProductChainTarget({id:'business-rule-page',markup:`
 <section class="lt-panel brc-panel">
  <nav class="brc-new-tabs sm-target-options" role="tablist"></nav>
  <form id="brc-panel" novalidate>
   <div id="brc-cards"></div>
   <p id="brc-error" role="alert"></p>
   <footer class="brc-footer">
    <button type="button" class="link" data-brc-defaults>恢复默认值</button>
    <div><button type="button" class="btn" data-brc-cancel>取消更改</button><button type="submit" class="btn primary" data-brc-save>保存配置</button></div>
   </footer>
  </form>
 </section>`,onShow(group){
  if(group!==brcActiveGroup){brcActiveGroup=group;brcError='';brcErrorField=''}
  if(smActiveRoute===turnoverTargetRoute)brcSelectSection(group,'turnover-target');
  brcRender();
 }});

const brcPage=$('#business-rule-page'),brcClearedConditions=new Map();
// 自动保存的目标表单独立挂载，切换业务规则时保留输入状态及事件绑定。
function brcRegisterTargetSection(group,{id,title,controls,markup,onShow}){
 const pane=document.createElement('section');
 pane.id=id+'-page';
 pane.setAttribute('role','tabpanel');
 pane.setAttribute('aria-labelledby',brcSectionTabId(group,id));
 pane.innerHTML=markup;
 const field=document.createElement('label');
 field.className='lt-year-field';
 field.innerHTML=controls;
 pane.hidden=field.hidden=true;
 brcPage.querySelector('.sm-target-head').append(field);
 brcPage.querySelector('.brc-panel').append(pane);
 brcTargetSections.set(group+'/'+id,{group,id,title,keys:[],pane,controls:field,onShow});
 return {pane,field};
}
