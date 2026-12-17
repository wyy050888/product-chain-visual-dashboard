"""Check actual model returns by field name; keep raw prose and formatting."""
import json
from pathlib import Path
import re
from engine import WORK
import evidence_views as e


def plain(value):
    return re.sub(r'[*`]', '', value).strip()


def sections(text):
    starts=list(re.finditer(r'^#{1,6}\s+(.+?)\s*$',text,re.M))
    return {plain(m[1]):text[m.end():starts[i+1].start() if i+1<len(starts) else len(text)].strip()
            for i,m in enumerate(starts)}


def tables(text):
    lines=text.splitlines();result=[];i=0
    while i+1<len(lines):
        if lines[i].lstrip().startswith('|') and re.match(r'^\s*\|(?:\s*:?-+:?\s*\|)+\s*$',lines[i+1]):
            split=lambda s:[x.strip().replace('\\|','|') for x in re.split(r'(?<!\\)\|',s.strip().strip('|'))]
            heads=[plain(x) for x in split(lines[i])];rows=[];i+=2
            while i<len(lines) and lines[i].lstrip().startswith('|'):
                cells=split(lines[i])
                if len(cells)!=len(heads):raise ValueError('Table width mismatch')
                rows.append(dict(zip(heads,cells)));i+=1
            result.append((heads,rows))
        else:i+=1
    return result


def rows_for(text,required):
    found=[rows for heads,rows in tables(text) if set(required)<=set(heads)]
    if len(found)!=1:raise ValueError('Expected one field table: '+str(required)+' found '+str(len(found)))
    return found[0]


def check(name):
    folder=WORK/'runs'/name
    receipt=json.loads((folder/'receipt.json').read_text('utf-8'))
    request=json.loads((folder/'request.json').read_text('utf-8'))
    errors=[];notes=[]
    if not receipt['isolated_call_valid']:errors.append('模型调用未成功或发生工具调用')
    output=(folder/'output.md').read_text('utf-8') if (folder/'output.md').exists() else ''
    task=request.get('logical_task',request['task']);body=[]
    try:
        if task.startswith(('04-','05-','06-','07-','08-','09-')):
            rows=rows_for(output,['本次结果标识','问题描述','行动建议'])
            ids=[r['本次结果标识'] for r in rows]
            if len(ids)!=len(set(ids)):errors.append('本次结果标识重复')
            for r in rows:
                body.extend(r.get(k,'') for k in ['问题描述','行动建议'])
                for k in ['建议负责人','涉及人员']:
                    if k in r and any(x in r[k] for x in ['-品质','（品质','-产品','（产品']):errors.append('模型人员字段夹带部门')
                if r.get('跟进状态','').strip() not in ['','未开始','跟进中','已暂停','已完成','—','暂无']:errors.append('跟进状态枚举不符')
        elif task.startswith(('11-','12-')):
            parts=sections(output)
            for h in ['经营结论','问题分析','部门行动']:
                if h not in parts:errors.append('缺少正文区：'+h)
                body.append(parts.get(h,''))
            highlights=rows_for(output,['所属正文','原文片段','语义类型','出现次序'])
            allowed=['核心结论','决策','风险','关注','行动部门']
            for row in highlights:
                segment=row['原文片段'];region=parts.get(row['所属正文'],'')
                if row['语义类型'] not in allowed:errors.append('未知重点语义')
                count=region.count(segment)
                if count==0:errors.append('重点片段与正文不一致：'+segment[:25])
                if not re.fullmatch(r'[1-9]\d*',row['出现次序']) or int(row['出现次序'])>count:
                    errors.append('出现次序没有对应同名片段：'+segment[:25])
        elif task.startswith('13-'):
            members=rows_for(output,['原风险标识','对应证据及待核原因'])
            case=name.split('-v')[0]
            expected=set(map(str,e.original(case)['全部风险单ID']))
            actual=[plain(r['原风险标识']) for r in members]
            if set(actual)!=expected:errors.append('根因成员集合不完整或混入其他部门')
            if len(actual)!=len(set(actual)):errors.append('根因成员重复')
            groups=rows_for(output,['稳定组标识','原因标题','根因简述'])
            gids={r['稳定组标识'] for r in groups}
            pending=set(re.findall(r'([A-Za-z]+\d+)[”"\s]*[为是]+原因待核集合',output))
            pending.update(re.findall(r'待核集合\s*([A-Za-z]+\d+)',output))
            if any(r['稳定组标识'] not in gids and '待核' not in r['稳定组标识'] and r['稳定组标识'] not in pending for r in members):errors.append('成员引用原因组不存在')
            for r in groups:
                body.extend([r['原因标题'],r['根因简述']])
                if len(plain(r['根因简述']))>70:notes.append('根因简述超过70字，需业务复核简洁性')
                if re.search(r'导致|造成|阻止|后续|从而|才能|需整改|需要重新',r['原因标题']+' '+r['根因简述']):
                    errors.append('原因组混入后果或处理动作：'+r['稳定组标识'])
        elif task.startswith('10-'):
            parts=sections(output)
            rows=rows_for(parts.get('报告主表',''),['内部报告关联','问题说明']) if '报告主表' in parts else []
            body.extend(r['问题说明'] for r in rows)
            docs=e.original(name.split('-v')[0])['目标报告完整材料']
            expected={d['报告ID'] for d in docs}
            actual={plain(r['内部报告关联']) for _,rr in tables(output) for r in rr if '内部报告关联' in r}
            if not expected<=actual:errors.append('目标报告缺少主表或审阅记录归属')
    except (ValueError,KeyError) as err:errors.append(str(err))
    for text in body:
        if re.search(r'\b(?:RED|PENDING|PROCESS|B0[1-9])\b|\b\d{17,19}\b',text):errors.append('业务正文含接口值或内部标识')
        if re.search(r'(?<!\d)\d+\[\d+\]|\[\^\d+\]',text):errors.append('业务正文残留引用编号')
        if task.startswith('12-') and '同比' in text and '25/' not in request['input']:
            errors.append('同年相邻月份比较误称同比')
    result={'case':name,'task':task,'passed':not errors,'errors':sorted(set(errors)),'notes':notes,
            'raw_output_unchanged':True,'strategy_hashes':request['strategy_hashes']}
    current=folder/'checks.json';prior=folder/'checks-initial.json'
    if current.exists() and not prior.exists():prior.write_bytes(current.read_bytes())
    current.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    return result


if __name__=='__main__':
    import sys
    for name in sys.argv[1:]:print(json.dumps(check(name),ensure_ascii=False))
