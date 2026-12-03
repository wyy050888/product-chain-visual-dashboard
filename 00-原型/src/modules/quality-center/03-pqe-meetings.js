const qcPqeTaskKey=id=>'qc.pqe.meeting-task.'+id;

function qcRenderPqeTasks(panel,range,name='汇总',chain=''){
 const files=qcPqeSources().files;
 const visible=name==='汇总'?qcMetricRoster('pqe').flatMap(([chains,members])=>
  members.flatMap(member=>chains.flatMap(chain=>qcPqmVisible({...member,chain},'owner',files)))):qcPqmVisible({name,chain},'owner',files);
 const records=qcPqeMinutes(visible,range),latest=new Map();
 for(const record of records)if(!latest.has(record.factory))latest.set(record.factory,record);
 const tasks=qcCoreSupplierNames.filter(factory=>latest.has(factory)).map(factory=>{
  const file=latest.get(factory);
  const items=file.tasks.map((text,index)=>{
   const id=file.id+'-'+index,checked=localStorage.getItem(qcPqeTaskKey(id))==='closed';
   return `<label><input type="checkbox" data-qc-meeting-task="${esc(id)}"${checked?' checked':''}><span>${esc(text)}</span></label>`;
  }).join('');
  return `<article><header><h4>${esc(factory)}</h4><span class="qc-pqe-task-source">最新 <time datetime="${esc(file.date)}">${esc(file.date)}</time> · ${esc(file.owner)}</span></header>
   <div class="qc-pqe-task-list">${items||'<p>暂无待办</p>'}</div></article>`;
 }).join('');
 const host=panel.querySelector('#qc-pqe-supplier-tasks');
 host.innerHTML=`<h3 id="qc-pqe-tasks-title">核心整机供应商质量复盘待办</h3>
  ${tasks?`<div class="qc-pqe-tasks">${tasks}</div>`:'<p>本期暂无供应商复盘待办</p>'}`;
 for(const button of panel.querySelectorAll('[data-qc-minutes-person]')){
  button.setAttribute('aria-pressed',String(button.dataset.qcMinutesPerson===name&&button.dataset.qcMinutesChain===chain));
 }
 host.onchange=event=>{
  const input=event.target;
  if(!input.matches('[data-qc-meeting-task]'))return;
  const key=qcPqeTaskKey(input.dataset.qcMeetingTask);
  if(input.checked)localStorage.setItem(key,'closed');
  else localStorage.removeItem(key);
 };
}
