const qcPqeTaskKey=id=>'qc.pqe.meeting-task.'+id;

function qcPqeMeetingMinutes(roster,range){
 const files=qcPqeSources(range).files;
 const visible=new Set(roster.flatMap(([chains,members])=>
  members.flatMap(member=>chains.flatMap(chain=>qcPqmVisible({...member,chain},'owner',files)))));
 return qcPqeMinutes(visible,range);
}

function qcPqeMeetingPanel(roster,range,chain=''){
 if(chain)roster=roster.filter(([labels])=>labels.includes(chain)).map(([,people])=>[[chain],people]);
 const records=qcPqeMeetingMinutes(roster,range);
 const counts=new Map(roster.flatMap(([,members])=>members.map(({name})=>[name,0])));
 for(const {owner} of records)counts.set(owner,counts.get(owner)+1);
 const summaries=[['汇总',records.length],...counts].map(([name,count])=>{
  const label=name==='汇总'?'全部':name;
  return `<button type="button" class="rp-platform-tag" data-qc-minutes-person="${esc(name)}" aria-pressed="${name==='汇总'}" aria-controls="qc-pqe-task-content" aria-label="${esc(label)} ${count} 次，查看供应商复盘待办">
   <span>${esc(label)}</span><b class="rp-platform-count">${count}</b>
  </button>`;
 }).join('');
 return `<section id="qc-pqe-supplier-tasks" data-qc-minutes-chain="${esc(chain)}" aria-labelledby="qc-pqe-tasks-title" data-preserve-terms>
  <header class="qc-metric-block-title"><h3 id="qc-pqe-tasks-title">核心整机供应商质量复盘待办</h3>
   <div class="qc-pqe-meeting-counts" role="group" aria-labelledby="qc-pqe-review-count-label">
    <span id="qc-pqe-review-count-label">复盘次数</span>${qcRuleHelpButton('查看复盘次数指标口径',qcPqeMeetingHelp,'复盘次数')}${summaries}
   </div>
  </header>
  <div id="qc-pqe-task-content"></div>
 </section>`;
}

function qcPqeTaskItem(item,id){
 const {text,dueAt}=typeof item==='string'?{text:item}:item;
 const checked=localStorage.getItem(qcPqeTaskKey(id))==='closed';
 const deadline=dueAt?`<time datetime="${esc(dueAt)}">${esc(dueAt)}</time>`:'—';
 return `<div class="qc-pqe-task">
  <label><input type="checkbox" data-qc-meeting-task="${esc(id)}"${checked?' checked':''}><span class="qc-pqe-task-title">${esc(text)}</span><span class="qc-pqe-task-deadline">${deadline}</span></label>
 </div>`;
}

function qcRenderPqeTasks(panel,range,name='汇总'){
 const section=panel.querySelector('[data-qc-minutes-chain]');
 const chain=section?.dataset.qcMinutesChain;
 const records=qcPqeMeetingMinutes(qcMetricRoster('pqe'),range).filter(row=>!chain||filterCatalog.normalizeChain(row.category)===chain),latest=new Map();
 const buttons=panel.querySelectorAll('[data-qc-minutes-person]');
 if(![...buttons].some(button=>button.dataset.qcMinutesPerson===name))name='汇总';
 for(const record of records){
  if(name!=='汇总'&&record.owner!==name)continue;
  if(!latest.has(record.factory))latest.set(record.factory,record);
 }
 const tasks=qcCoreSupplierNames.filter(factory=>latest.has(factory)).map(factory=>{
  const file=latest.get(factory);
  const items=file.tasks.map((item,index)=>qcPqeTaskItem(item,file.id+'-'+index)).join('');
  return `<article><header><h4>${esc(factory)}</h4><span class="qc-pqe-task-source">最新 <time datetime="${esc(file.date)}">${esc(file.date)}</time> · ${esc(file.owner)}</span></header>
   <div class="qc-pqe-task-list">${items||'<p>暂无待办</p>'}</div></article>`;
 }).join('');
 const host=panel.querySelector('#qc-pqe-task-content');
 host.innerHTML=`${tasks?`<div class="qc-pqe-tasks" role="region" aria-label="供应商待办列表"${latest.size>6?' tabindex="0"':''}>${tasks}</div>`:'<p>本期暂无供应商复盘待办</p>'}`;
 for(const button of buttons){
  button.setAttribute('aria-pressed',String(button.dataset.qcMinutesPerson===name));
 }
 host.onchange=event=>{
  const input=event.target;
  if(!input.matches('[data-qc-meeting-task]'))return;
  const key=qcPqeTaskKey(input.dataset.qcMeetingTask);
  if(input.checked)localStorage.setItem(key,'closed');
  else localStorage.removeItem(key);
 };
}
