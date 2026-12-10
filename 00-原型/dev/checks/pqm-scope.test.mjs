import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const load=name=>readFileSync(new URL('../../src/modules/quality-center/'+name,import.meta.url),'utf8');
const mainDepartment='品质中心',linkedChain=['环境'];
const shared={reports:[['quality',mainDepartment]],departments:{
 cost:{quality:null},tasks:{[mainDepartment]:linkedChain},deviation:{[mainDepartment]:linkedChain},'key-work':{[mainDepartment]:linkedChain}
},scopes:{violation:linkedChain}};
const grants={roleBoards:{'board-pqm':shared}};
const code=['08-access.js','08-diagnosis-scope.js','08-pqm-board.js'].map(load).join('\n');
const run=(expression,values={})=>vm.runInNewContext(code+'\nqcAccess=qcPqmAccess(grants);\n'+expression,{
 URLSearchParams,location:{search:''},grants,gdLedgerChain:v=>v,filterCatalog:{normalizeChain:v=>v},
 qcDiagnosisDepartment:v=>v,qcUsesDecember:()=>false,...values
});
const scope=run('qcAccess');
assert.deepEqual([...scope.scopes.violation],['环境']);
assert.equal(scope.scopes['store-risk'],undefined);
assert.equal(scope.reports,shared.reports);
assert.equal(scope.departments.cost,shared.departments.cost);
assert.deepEqual(Object.keys(scope.departments.tasks),['品质中心']);
for(const [category,department,expected] of [['环境','品质中心',true],['环境','研发中心',false],['环境','',false],['清洁','品质中心',false]]){
 assert.equal(run('qcChainTask(row)',{row:{task:{gdCategory:category,department,primaryOwner:'王志振'}},gdLedgerChain:v=>v,qcDiagnosisDepartment:v=>v}),expected);
}
const quality='品质中心',name='程相杰',own={assignee:name,department:quality,action:'跟进本项复核'};
const finding={id:'own',categories:['环境'],participants:[own,{assignee:'唐琪',department:'采购部',action:'核对补货'}]};
const rows=[finding,{...finding,id:'other',participants:[{...own,assignee:'张工（演示）'}]},
 {...finding,id:'substring',participants:[{...own,assignee:'程相杰明'}]},
 {...finding,id:'department',participants:[{...own,department:'采购部'}]},
 {...finding,id:'chain',categories:['清洁']}];
assert.deepEqual(Object.keys(scope.departments.deviation),[quality]);
assert.deepEqual(Object.keys(scope.departments['key-work']),[quality]);
assert.deepEqual([...scope.departments['key-work'][quality]],['环境']);
const result=run('qcChainDeviationRows(rows)',{rows,qcDiagnosisDepartment:v=>v});
assert.deepEqual(Array.from(result,r=>r.id),['own','other','substring']);
assert.deepEqual(Array.from(result[0].participants,p=>p.assignee),[name]);
assert.deepEqual([...result[0].departments],[quality]);
assert.equal(finding.participants.length,2);
const demo=range=>run('qcPqmDemoDeviations(range)',{range});
const [sample]=demo({start:'2026-11-04',end:'2026-12-03'});
assert(sample.isDemo&&sample.kind==='omission');
assert.deepEqual([...sample.categories],['环境']);
assert.deepEqual(Array.from(sample.participants,p=>[p.assignee,p.department]),[['程相杰','品质中心']]);
assert.equal(demo({start:'2026-12-01',end:'2026-12-03'}).length,0);
