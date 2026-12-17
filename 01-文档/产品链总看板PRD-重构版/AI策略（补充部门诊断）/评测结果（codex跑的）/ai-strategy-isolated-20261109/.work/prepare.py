"""Freeze real source cases; never supply previous answers as fresh facts."""
import json
from pathlib import Path
import re
import sys
import evidence_views as e
from engine import freeze, WORK, STRATEGIES, digest

CASES = {
 'project': ('04-项目卡点', e.project_view),
 'product': ('11-产品诊断', e.product_view),
 'shop': ('12-店铺诊断', e.shop_view),
 'product-a967': ('11-产品诊断', lambda:e.product_view('holdout-product-1')),
 'product-egh': ('11-产品诊断', lambda:e.product_view('holdout-product-2')),
 **{x:('13-部门项目风险根因',lambda x=x:e.root_view(x)) for x in ['root-product','root-quality','root-development','root-purchase']},
 **{x:('10-日周月报诊断',lambda x=x:e.report_view(x)) for x in ['report-daily','report-week41','report-week43','report-month']},
 'report-follow':('15-报告问题跟进',e.report_update_view),
}


def freeze_cases():
    metadata = {}
    for name,(task,view) in CASES.items():
        if (WORK/'runs'/name).exists():
            continue
        images=[]
        if name.startswith('report-') and name!='report-follow':
            for doc in e.original(name)['目标报告完整材料']:
                images.extend(x['原文件路径'] for x in doc.get('内嵌图片',[]))
        freeze(name,task,view(),images=images)
        metadata[name]={'task':task,'images':len(images)}
    (WORK/'cases.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),encoding='utf-8')


def freeze_match():
    raw=json.loads(e.request('match-scoped')['messages'][-1]['content'])
    extracted=(WORK/'runs/extract-03/output.md').read_text('utf-8')
    for kind in ['SPU','供应商']:
        name='match-spu' if kind=='SPU' else 'match-supplier'
        evidence='### 原文\n'+e.extraction_view()+'\n\n### 本轮抽取的待核线索\n'+extracted
        evidence+='\n\n### 实际档案候选\n'+json.dumps(raw['实际档案候选'][kind],ensure_ascii=False,indent=2)
        evidence+='\n\n### 查询覆盖\n'+e.shown(raw.get('查询覆盖'))
        freeze(name,'主体匹配分类型/'+kind,evidence)


def freeze_work():
    for case,task in [('omission','06-工作遗漏'),('coordination','07-协同卡点'),('solution','08-缺少方案'),('resource','09-资源错配')]:
        text=e.work_view(case).split('## 主体核验的已有中间记录')[0]
        for m in ['match-spu','match-supplier']:
            text+='\n\n## 本轮主体核验中间结果（仍须与原文核对）\n'+(WORK/'runs'/m/'output.md').read_text('utf-8')
        freeze(case,task,text)


def static():
    errors=[]
    files=list(STRATEGIES.rglob('*.md'))+list(STRATEGIES.rglob('*.txt'))
    for p in files:
        s=p.read_text('utf-8')
        if p.suffix=='.txt' and ('【system】' in s or '【developer】' in s):errors.append(str(p)+': role label')
        for link in re.findall(r'\]\(([^)]+)\)',s):
            if ':' in link or link.startswith('#'):continue
            local=link.split('#')[0]
            if local and not (p.parent/local).exists():errors.append(str(p)+': missing '+local)
    manifest={str(p.relative_to(STRATEGIES)):digest(p.read_text('utf-8')) for p in files}
    result={'formal_files':len(files),'checks':'local links and role markers','errors':errors,'strategy_hashes':manifest}
    (WORK/'formal-static.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'files':len(files),'errors':errors},ensure_ascii=False))
    if errors:raise SystemExit(1)


if __name__=='__main__':
    {'cases':freeze_cases,'match':freeze_match,'work':freeze_work,'static':static}[sys.argv[1]]()
