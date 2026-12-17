"""Three independent calls at a time, dependency-driven; no blind repair loop."""
import concurrent.futures as cf
import json
import time
from engine import WORK,freeze,run
from reviews import prepare as review
from checks import check
import evidence_views as e

INITIAL=['match-supplier-v2','product-v2','product-a967-v2','product-egh-v2',
         'root-product','root-quality','root-development','root-purchase',
         'report-daily','report-week43','report-month','report-follow']
GROUPS={
 'review-project-v2':['project-v2'], 'review-shop-v2':['shop-v2'],
 'review-products-main':['product-v2','product-a967-v2'],
 'review-product-egh':['product-egh-v2'],
 'review-roots-pq':['root-product','root-quality'],
 'review-roots-dp':['root-development','root-purchase'],
 'review-reports':['report-daily','report-week41','report-week43'],
 'review-month':['report-month'], 'review-report-follow':['report-follow'],
 **{'review-'+x:[x] for x in ['omission','coordination','solution','resource','business-follow']},
}


def successful(name):
    p=WORK/'runs'/name/'receipt.json'
    return p.exists() and json.loads(p.read_text('utf-8'))['isolated_call_valid']


def work_cases():
    names=[]
    for case,task in [('omission','06-工作遗漏'),('coordination','07-协同卡点'),('solution','08-缺少方案'),('resource','09-资源错配')]:
        text=e.work_view(case).split('## 主体核验的已有中间记录')[0]
        for m in ['match-spu','match-supplier-v2']:
            text+='\n\n## 本轮主体核验中间结果（不代替原文事实）\n'+(WORK/'runs'/m/'output.md').read_text('utf-8')
        freeze(case,task,text)
        names.append(case)
    return names


def follow():
    f=WORK/'runs/omission'
    text='无新增业务证据控制例：本轮回放同一批原始资料，核对日期26/11/09，不冒充新增线上采集。\n\n'
    text+='### 原事项输入证据\n'+json.loads((f/'request.json').read_text('utf-8'))['input']
    text+='\n\n### 原有效结果及后台状态（逐条核对）\n'+(f/'output.md').read_text('utf-8')
    text+='\n新增事实：未取得。原事项身份使用本轮返回的事项标识，不创建生产ID。'
    freeze('business-follow','14-业务事项跟进',text)


def main():
    pending=list(INITIAL);done=set();submitted=set();running={};failed=[]
    pool=cf.ThreadPoolExecutor(max_workers=3)
    work_ready=False;follow_ready=False
    while pending or running or not work_ready:
        if not work_ready and successful('match-supplier-v2'):
            pending.extend(work_cases());work_ready=True
        if not follow_ready and successful('omission'):
            follow();pending.append('business-follow');follow_ready=True
        for name,cases in GROUPS.items():
            if name not in submitted and name not in pending and all(successful(c) for c in cases):
                review(name,cases);pending.append(name)
        while pending and len(running)<3:
            name=pending.pop(0)
            if successful(name):done.add(name);submitted.add(name);continue
            submitted.add(name);running[pool.submit(run,name)]=name
        if not running:
            break
        completed,_=cf.wait(running,timeout=1,return_when=cf.FIRST_COMPLETED)
        for future in completed:
            name=running.pop(future)
            try:
                r=future.result()
                if r['isolated_call_valid']:
                    done.add(name)
                    if not name.startswith('review-'):check(name)
                else:failed.append(name)
            except Exception as ex:
                failed.append(name);print('FAILED '+name+' '+repr(ex),flush=True)
        (WORK/'schedule-state.json').write_text(json.dumps({'done':sorted(done),'failed':failed,'pending':pending,'running':list(running.values())},ensure_ascii=False,indent=2),encoding='utf-8')
    pool.shutdown(wait=True)
    print('SCHEDULE COMPLETE '+json.dumps({'done':len(done),'failed':failed}),flush=True)


if __name__=='__main__':main()
