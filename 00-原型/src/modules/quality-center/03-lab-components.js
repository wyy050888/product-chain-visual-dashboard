function qcLbEsc(v){return esc(String(v==null||v===''?'—':v))}
function qcLbMatches(x,s,except){
 for(const [k,v] of Object.entries(s.filters))if(k!==except&&v!=='all'&&x[k]!==v)return false;
 if(s.symptom){
  if(!['NG','不合格'].includes(x.r.result)||x.status==='待分析')return false;
  if(!qcLbPhenCounts([x.r]).entries.some(([p])=>p===s.symptom))return false;
 }
 if(s.person&&x.owner!==s.person)return false;
 return !s.query||[...x.values,x.r.issue,x.r.model,x.r.demo?'':x.r.id].join(' ').toLowerCase().includes(s.query.trim().toLowerCase());
}
