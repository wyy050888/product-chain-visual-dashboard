"""Fresh reviewers see only the task contract, original evidence and raw results."""
import json
import sys
from engine import WORK,freeze
from checks import check


def prepare(name,cases):
    chunks=[];images=[];tasks=set()
    for case in cases:
        d=WORK/'runs'/case
        r=json.loads((d/'request.json').read_text('utf-8'))
        tasks.add(r.get('logical_task',r['task']))
        result=check(case)
        chunks.extend(['## 案例 '+case,'### 原专项要求\n'+r['instruction'],
                       '### 本案例原始资料\n'+r['input'],
                       '### 待复核的原始返回\n'+(d/'output.md').read_text('utf-8'),
                       '### 本案例程序检查\n'+json.dumps(result,ensure_ascii=False)])
        images.extend(r['images'])
    if len(tasks)!=1:raise ValueError('Only identical task types may share a review')
    evidence='本批各案例分别检查，不借用其他案例的资料。没有人工答案；只依据原专项要求与真实资料。\n\n'+'\n\n'.join(chunks)
    freeze(name,'16-独立结果复核',evidence,images=list(dict.fromkeys(images)))


if __name__=='__main__':prepare(sys.argv[1],sys.argv[2:])
