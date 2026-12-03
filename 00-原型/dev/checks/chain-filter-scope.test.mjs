import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const code=readFileSync(new URL('../../src/modules/quality-center/08-access.js',import.meta.url),'utf8');
const options=[['all','全部'],['环境','环境'],['清洁','清洁'],['厨电','厨电']];
function choices(grants){
 const box={URLSearchParams,location:{search:''},options,grants,qcIsActive:()=>true,filterCatalog:{normalizeChain:x=>x}};
 return Array.from(vm.runInNewContext(code+"\nqcAccess={departments:{'key-work':grants}};qcChainOptions(options,qcDiagnosisChains('coordination')).map(o=>o[0]);",box));
}
test('单链按模块授权判断，不依赖当期记录',()=>{
 assert.deepEqual(choices({品质中心:['环境'],产品中心:['环境']}),['环境']);
 assert.deepEqual(choices({品质中心:['清洁']}),['清洁']);
 assert.deepEqual(choices({品质中心:[]}),[]);
});
test('跨部门合并后有多链或完整授权时保留全部',()=>{
 assert.deepEqual(choices({品质中心:['环境'],产品中心:['清洁']}),['all','环境','清洁']);
 assert.deepEqual(choices({品质中心:['环境'],产品中心:null}),options.map(o=>o[0]));
});
