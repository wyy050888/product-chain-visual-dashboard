"""Write reviewable Markdown artifacts from accepted, unedited model fields."""
import datetime as dt
import json,re
from pathlib import Path
from engine import WORK,ROOT,STRATEGIES,digest
from checks import rows_for,sections,tables,plain,check
from projection import raw,display,titles,table,person,styled_body,source_rows
from audit import main as audit
import evidence_views as e

OUT=WORK.parent
ADOPTED={'project':'project-v3','omission':'omission','coordination':'coordination-v2',
 'solution':'solution','resource':'resource','product':'product-v4',
 'product-a967':'product-a967-final','product-egh':'product-egh-v3','shop':'shop-v4',
 'root-product':'root-product-v3','root-quality':'root-quality-v2',
 'root-development':'root-development-v2','root-purchase':'root-purchase-v2',
 'report-daily':'report-daily','report-week41':'report-week41',
 'report-week43':'report-week43-v2','report-month':'report-month-v3',
 'business-follow':'business-follow','report-follow':'report-follow'}


def status(value):
    return display(value) if value and plain(value) not in ['—','暂无','未提供'] else '<span style="color:#8c8c8c">暂无</span>'


def root_rows(case):
    name=ADOPTED[case];text=raw(name)
    groups=rows_for(text,['稳定组标识','原因标题','根因简述'])
    overrides=rows_for(raw('repair-root-texts'),['案例','稳定组标识','原因标题','根因简述'])
    byid={r['稳定组标识']:r for r in groups}
    for r in overrides:
        if r['案例']==case:
            if r['稳定组标识'] not in byid:raise ValueError('Unknown group override')
            byid[r['稳定组标识']].update({k:r[k] for k in ['原因标题','根因简述']})
    members=rows_for(text,['稳定组标识','原风险标识','对应证据及待核原因'])
    facts={str(r['内部记录标识']):r for r in e.original(case)['B06全部风险原值']}
    if set(facts)!={plain(r['原风险标识']) for r in members}:raise ValueError('Root coverage failed')
    ranked=[];pending=0
    for gid,g in byid.items():
        mm=[r for r in members if r['稳定组标识']==gid]
        if '待核' in g['原因标题'] or '非原因组' in g['原因标题']:
            pending+=len(mm);continue
        projects={facts[plain(r['原风险标识'])]['内部项目标识'] for r in mm}
        ranked.append((len(mm),len(projects),gid,g))
    assigned=sum(r[0] for r in ranked)
    pending=len(facts)-assigned
    ranked.sort(key=lambda r:(-r[0],-r[1],r[2]))
    return ranked,assigned,pending


def write_main():
    parts=['# AI策略隔离评测：最终结果展示',
      '生成日期：26/11/09。本次使用已保存的真实材料回放：经营数据截至26/11/05，系统快照主要采集于26/11/07。以下是模型实际返回经核验后的业务字段；首次发现日、建议期限和业务更新时间未接生产台账，不补造。',
      '来源原文、完整模型返回及程序处理见另外三份文件。产品和店铺保留语义字色及加粗；列表未知跟进状态为灰色“暂无”。',
      '## 重点工作清单','### 项目卡点']
    name=ADOPTED['project'];rr=rows_for(raw(name),['本次结果标识','问题描述','行动建议','建议负责人'])
    state={r['本次结果标识']:r['跟进状态'] for r in rows_for(raw(name),['本次结果标识','跟进状态','实际进展'])}
    tasks={str(x['任务']['内部记录标识']):x['任务']['名称'] for x in e.original('project')['规则选定项']}
    parts.append(table(['业务对象','问题描述','行动建议','建议负责人','跟进状态'],[
      ['项目：苏泊尔吸烫款挂烫机；任务：'+tasks[r['本次结果标识']],titles(r['问题描述']),titles(r['行动建议']),person(r['建议负责人'],'project'),status(state.get(r['本次结果标识']))] for r in rr]))
    parts.extend(['### 新增高危','本轮未验证：未取得完整入榜事件、系统有效规则及所需历史范围，不生成名单。','## 工作偏差预警'])
    for case,title in [('omission','工作遗漏'),('coordination','协同卡点'),('solution','缺少方案'),('resource','资源错配')]:
        parts.append('### '+title);name=ADOPTED[case]
        rr=rows_for(raw(name),['本次结果标识','业务对象','问题描述','行动建议'])
        rr=[r for r in rr if r['业务对象'].strip() not in ['','—','无','暂无']]
        if not rr:parts.append('本次所给材料未确认成立项。');continue
        parts.append(table(['业务对象','优先级','问题描述','行动建议','涉及人员','跟进状态'],[
          [r['业务对象'],r.get('优先级',''),titles(r['问题描述']),titles(r['行动建议']),person(r.get('涉及人员',''),case),status(r.get('跟进状态'))] for r in rr]))
    parts.extend(['## 日周月报诊断','以下诊断报告表达、数据一致性、成果与后续安排的衔接；报告披露的业务故障不直接列为报告问题。周月报原部门目录未随下载文件保存，本次不猜作者或部门。'])
    for case,label in [('report-daily','日报'),('report-week41','第41周周报'),('report-week43','第43周周报'),('report-month','月报（Q3经营分析会产品链汇报）')]:
        parts.append('### '+label)
        txt=raw(ADOPTED[case]);sec=sections(txt)
        rr=rows_for(sec.get('报告主表',''),['内部报告关联','问题说明'])
        docs={d['报告ID']:d for d in e.original(case)['目标报告完整材料']}
        shown=set()
        for r in rr:
            doc=docs[plain(r['内部报告关联'])];shown.add(doc['报告ID'])
            meta=person(doc['作者'],'omission') if doc.get('作者') else '部门归属未取得'
            period=doc.get('业务期间');period='—'.join(map(e.dates,period)) if isinstance(period,list) else ''
            parts.append('**'+meta+'**'+('；报告期间：'+period if period else ''))
            text=titles(display(r['问题说明']))
            text=re.sub(r'；+(?=\*\*【)','\n\n',text)
            parts.append(text)
        for rid,doc in docs.items():
            if rid not in shown:parts.append((doc.get('作者') or doc['报告名称'])+'：本轮未确认报告表达问题。')
    parts.extend(['### 日报未提交','本轮未验证：未取得完整应交人员、工作日及截止规则，不输出未交名单。'])
    for case,title in [('product','产品诊断'),('product-a967','产品诊断：A967'),('product-egh','产品诊断：EGH936B'),('shop','店铺诊断')]:
        parts.append('## '+title)
        if case=='shop':caption='天猫 · '+e.original('shop')['主体索引']['店铺名称']
        else:
            key={'product':'product','product-a967':'holdout-product-1','product-egh':'holdout-product-2'}[case]
            obj=e.original(key)['主体索引'];caption=obj.get('简称') or obj['名称']
        parts.append(('店铺：' if case=='shop' else '产品：')+caption)
        for heading,body in styled_body(ADOPTED[case]).items():parts.extend(['### '+heading,body])
    parts.extend(['## 部门项目风险根因','卡片按未闭环风险计算；原因分组包含本次所有灯色及已闭环历史记录。未取得有效高危规则，不补高危数量。TOP3由程序按风险数、项目数及组标识排序。'])
    allrisks={str(r['内部记录标识']):r for c in ['root-product','root-quality','root-development','root-purchase'] for r in e.original(c)['B06全部风险原值']}
    denominator=sum(r['风险灯色']=='红灯' and (r['整改状态']!='已整改' or r['闭环验证']!='已验证') for r in allrisks.values())
    for case in ['root-product','root-quality','root-development','root-purchase']:
        d=e.original(case);ranked,assigned,pending=root_rows(case)
        risks=d['B06全部风险原值'];opened=[r for r in risks if r['整改状态']!='已整改' or r['闭环验证']!='已验证']
        ids={str(r['内部项目标识']) for r in opened}
        redprojects={str(p['内部记录标识']) for p in d['B05关联项目'] if str(p['内部记录标识']) in ids and p.get('项目红绿灯')=='红灯'}
        red=sum(r['风险灯色']=='红灯' for r in opened)
        parts.extend(['### '+d['范围']['部门'],table(['高危项目','红灯项目','红灯风险占比'],[['—',len(redprojects),f'{red/denominator:.1%}' if denominator else '—']]),
          f'本次风险{len(risks)}张；已归因{assigned}张，原因待核{pending}张。',
          table(['排名','共性根因','根因简述','风险数','项目数'],[[i,r[3]['原因标题'],r[3]['根因简述'],r[0],r[1]] for i,r in enumerate(ranked[:3],1)])])
    parts.extend(['## 跟进验证','### 业务事项：无新证据控制例'])
    rr=rows_for(raw(ADOPTED['business-follow']),['本次进展与判断','跟进状态','剩余行动及建议接手人','对应依据'])
    parts.append(table(['核对日期','本次进展与判断','跟进状态','剩余行动及建议接手人'],[['26/11/09',r['本次进展与判断'],status(r['跟进状态']),titles(r['剩余行动及建议接手人'])] for r in rr]))
    parts.extend(['### 原报告问题跟进','此处按原样例核对日26/11/08回放两批真实报告；核对报告是否补正，不使用业务四种处置状态。'])
    rr=rows_for(raw(ADOPTED['report-follow']),['本次问题与判断','处理情况','对应依据'])
    parts.append(table(['核对日期','本次问题与判断','处理情况'],[['26/11/08',r['本次问题与判断'],r['处理情况']] for r in rr]))
    (OUT/'最终结果展示.md').write_text('\n\n'.join(parts)+'\n',encoding='utf-8')


def write_process():
    intro=['# 提示词、输入与原始输出','按实际调用开始时间排列。组装提示词中“本次输入”之后是本次实际输入；分区和原始字段保留于后台，不作为业务页正文。以下包含首次错误返回、独立复核、修正和再次生成，不是只保存通过答案。模型思维过程不列入交付。']
    calls=[]
    for p in (WORK/'runs').glob('*/receipt.json'):
        r=json.loads(p.read_text('utf-8'));q=json.loads((p.parent/'request.json').read_text('utf-8'))
        calls.append((r['started_at'],p.parent.name,r,q))
    for _,name,r,q in sorted(calls):
        intro+=['## '+name,'任务：'+q['task']+'；模型：'+r['model']+'；隔离会话：'+r.get('isolated_session_id','未建立')+'；耗时：'+str(r['elapsed_seconds'])+'秒。',
                '策略版本：`'+json.dumps(q['strategy_hashes'],ensure_ascii=False)+'`','### 实际组装的提示词与输入',
                '````text\n'+(WORK/'runs'/name/'prompt.txt').read_text('utf-8')+'\n````','### 原始输出',
                '````markdown\n'+(raw(name) if (WORK/'runs'/name/'output.md').exists() else '调用失败，未生成模型结果。')+'\n````']
    (OUT/'提示词与输入输出.md').write_text('\n\n'.join(intro)+'\n',encoding='utf-8')


def write_trace():
    audit();data=json.loads((WORK/'audit.json').read_text('utf-8'))
    text=['# trace','业务来源名称与原文摘录采用同次结果；内部ID、运行参数和失败记录只在本文件及工作记录中保存。',
      '## 最终采用结果',table(['业务范围','结果版本'],ADOPTED.items()),'## 运行记录',
      table(['调用','耗时（秒）','输入token','输出token','独立调用完成'],[[r['case'],r['elapsed_seconds'],(r['usage'] or {}).get('input_tokens',''),(r['usage'] or {}).get('output_tokens',''),r['isolated_call_valid']] for r in data['current_calls']]),
      '## 来源依据']
    for key,name in ADOPTED.items():
        rr=source_rows(name,key)
        if rr:text+=['### '+key,e.table(['来源','内容'],rr)]
    text+=['## 确定性核验记录','供应商召回、SKU映射、原表核算、原型投影和字段检查各自保存原始操作数与结果。']
    for filename in ['retrieval-audit.json','sku-mapping-check.json','report-arithmetic.json','month-arithmetic.json','final-validation.json']:
        p=WORK/filename
        if p.exists():text+=['### '+filename,'```json\n'+p.read_text('utf-8')+'\n```']
    (OUT/'trace.md').write_text('\n\n'.join(text)+'\n',encoding='utf-8')


def main():
    # Publication is deliberately separate from generation and acceptance.
    (WORK/'adopted.json').write_text(json.dumps(ADOPTED,ensure_ascii=False,indent=2),encoding='utf-8')
    write_main();write_process();write_trace()
    print('Published final display, full prompt/input/output log and trace')


if __name__=='__main__':main()
