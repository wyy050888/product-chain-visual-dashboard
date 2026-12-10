import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source=readFileSync(new URL('../../src/modules/quality-center/08-pqe-board.js',import.meta.url),'utf8');
const load=name=>readFileSync(new URL('../../src/modules/quality-center/'+name,import.meta.url),'utf8');
const departmentRules=load('07-shared-scope.js').split('function qcDiagnosisDepartment')[1].split('const qcPreviousDiagnosis=')[0];
const quality='品质中心',linked=['环境'];
const grants={roleBoards:{'board-pqe':{modules:['rating','deviation','key-work','tasks'],
 departments:Object.fromEntries(['deviation','key-work','tasks'].map(key=>[key,{[quality]:linked}])),
 positionScopes:{rating:{pqe:null}},reports:[]}}};
const code=[load('08-access.js'),load('01-people-data.js'),load('08-pqm-board.js'),
 'function qcDiagnosisDepartment'+departmentRules,load('08-diagnosis-scope.js'),source].join('\n');
const run=(expression,extra={})=>vm.runInNewContext(code+'\nqcAccess=qcPqeAccess(grants);\n'+expression,{
 URLSearchParams,location:{search:''},grants,chains:['清洁','厨电','环境','个护'],gdLedgerChain:v=>v,qcIsActive:()=>true,
 filterCatalog:{normalizeChain:c=>c,normalizeDepartment:d=>d==='品质部'?quality:d},
 gdAnalysisDepartments:r=>r.participants?.map(p=>p.department)||[r.department],qcRiskKinds:()=>[0,1,6,8],...extra
});
test('PQE 评分包含跨链同岗人员，不包含其他岗位',()=>{
 const names=run('qcRoster.filter(p=>qcBoardRatesPerson(p.name)).map(p=>p.name)');
 assert.deepEqual([...names],['杨绪平','王志振']);
});
test('重点工作按本链和主责部门，偏差包括同链其他人的行动',()=>{
 const own={assignee:'王志振',department:'品质部',action:'复核整改'},other={...own,assignee:'程相杰'};
 const base={department:'品质中心',categories:['环境'],participants:[other],keyType:'project'};
 const rows=[{...base,id:1},{...base,id:2,department:'研发中心',participants:[own]},
  {...base,id:3,categories:['清洁']},{...base,id:4,keyType:'high-risk',riskBoardKind:8},
  {...base,id:5,keyType:'high-risk',riskBoardKind:1}];
 assert.deepEqual([...run("qcRoleDiagnosisRows(rows,'key-work').map(r=>r.id)",{rows})],[1,4,5]);
 const devs=[{...base,id:1,participants:[own,other]},{...base,id:2},{...base,categories:['清洁'],participants:[own]},
  {...base,participants:[{...own,department:'采购部'}]},{...base,id:3,participants:[{...own,assignee:'王志振明'}]}];
 const visible=run("qcRoleDiagnosisRows(devs,'deviation')",{devs});
 assert.deepEqual(Array.from(visible,r=>r.id),[1,2,3]);assert.deepEqual(Array.from(visible[0].participants,p=>p.assignee),['王志振','程相杰']);
 assert.deepEqual([...run('Object.keys(qcAccess.departments.tasks)')],['品质中心']);
 assert.equal(run("qcChainTask({task:{gdCategory:'环境',department:'研发中心'}})"),false);
 assert(run("qcChainTask({task:{gdCategory:'环境',department:'品质中心',primaryOwner:'甲'}})"));
 assert.equal(run("qcChainTask({task:{gdCategory:'清洁',department:'品质中心',requestor:'王志振'}})"),false);
});
test('生命周期项目完成按授权链取数，保留新品、老品及其他阶段',()=>{
 const records=[['环境','老品普通整改'],['环境','新品专项整改'],['厨电','老品普通整改']].map(([category,correctionType])=>({category,correctionType}));
 const source=load('07-shared-scope.js').split('const qcBaseLifeProjects=')[1].split('const qcPreviousLifeRender')[0];
 const visible=vm.runInNewContext('const qcBaseLifeProjects='+source+';[0,5,6].map(stage=>ppLifecycleCompletedProjects(stage))',{
  qcScope:()=>['环境'],ppLifecycleCompletedProjects:()=>records
 });
 for(const rows of visible)assert.deepEqual(Array.from(rows),records.slice(0,2));
});
