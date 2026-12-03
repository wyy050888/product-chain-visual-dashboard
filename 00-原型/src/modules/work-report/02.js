
const pwwPreviousOpen=pbOpenRiskList;pbOpenRiskList=function(index){return index===6?pwwOpen():pwwPreviousOpen(index);};
const pwwPreviousDetail=pbDetails;pbDetails=function(r){return r?.kind==='workflow-warning'?pwwDetail(r):pwwPreviousDetail(r);};
const pwwPreviousPlan=pbPlan;pbPlan=function(r){return r.kind==='workflow-warning'?'1. 核对漏报、延期与虚假闭环记录，纠正进度偏差。\n2. 补齐成果物，重新提交责任人验收；复发问题重新开单。\n3. 明确提交与整改期限，凭验收记录销项。':pwwPreviousPlan(r);};
const pwwPreviousModal=openModal;openModal=function(...args){$('#dialog').classList.remove('pww-dialog');return pwwPreviousModal(...args);};