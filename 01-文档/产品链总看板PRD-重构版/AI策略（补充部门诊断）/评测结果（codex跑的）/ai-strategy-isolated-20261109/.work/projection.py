"""Mechanical projection only. Business text is selected from accepted model fields."""
import html
import json
from pathlib import Path
import re
from checks import sections,rows_for,tables,plain
from engine import WORK
import evidence_views as e

COLORS={'核心结论':None,'决策':'#1677ff','风险':'#e53935','关注':'#9254de','行动部门':'#9254de'}


def raw(name):
    return (WORK/'runs'/name/'output.md').read_text('utf-8')


def display(value):
    text=e.dates(str(value))
    text=re.sub(r'(\d{2}/\d{2}/\d{2}) \d{2}:\d{2}:\d{2}',r'\1',text)
    text=re.sub(r'<br\s*/?>','；',text,flags=re.I)
    return text.replace('|','／').strip()


def titles(text):
    return re.sub(r'(?<!\*\*)【([^】]+)】(?!\*\*)',r'**【\1】**',text)


def table(headers,rows):
    # e.table date conversion deliberately retains timestamps; front lists use display instead.
    return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+
      ['| '+' | '.join(display(v).replace('\n','；') for v in row)+' |' for row in rows])


def person(name,case):
    name=plain(name)
    if not name or name in ['—','暂无','未提供']:return '暂无'
    p=e.original(case).get('B12',{})
    rows=[r for r in p.get('人员及归属关系',[]) if r.get('姓名')==name]
    departments={r.get('唯一展示部门') for r in rows if r.get('唯一展示部门') and not any(x in r['唯一展示部门'] for x in ['未','候选','待核'])}
    return name+'-'+next(iter(departments)) if len(departments)==1 else name


def styled_body(name,metadata=None):
    output=raw(name);parts=sections(output)
    highlights=rows_for(raw(metadata) if metadata else output,['所属正文','原文片段','语义类型','出现次序'])
    result={}
    for heading in ['经营结论','问题分析','部门行动']:
        body=parts[heading];intervals=[]
        for h in highlights:
            if h['所属正文']!=heading:continue
            fragment=h['原文片段'];matches=list(re.finditer(re.escape(fragment),body))
            occurrence=int(h['出现次序'])-1
            if occurrence<0 or occurrence>=len(matches):raise ValueError(name+': unresolved highlight')
            m=matches[occurrence];intervals.append((m.start(),m.end(),h['语义类型']))
        # Nested emphasis is valid; partially overlapping or double colored spans are not.
        events={}
        for a,b,kind in intervals:
            color=COLORS[kind]
            op='<strong>' if color is None else '<span style="color:'+color+';font-weight:700">'
            cl='</strong>' if color is None else '</span>'
            events.setdefault(a,[]).append((0,-b,op));events.setdefault(b,[]).append((-1,-a,cl))
        rebuilt=[]
        for i in range(len(body)+1):
            for _,__,tag in sorted(events.get(i,[])):rebuilt.append(tag)
            if i<len(body):rebuilt.append(body[i])
        result[heading]=titles(display(''.join(rebuilt)))
    return result


def source_name(source,case):
    """Map known input source families; do not label missing data as an acquired source."""
    s=plain(source)
    if any(x in s for x in ['人员依据','B12','实际缺口','读取缺口','本次缺口','源岗位配置']):
        if not any(x in s for x in ['project','performance','shop-ready','项目','周报','日报']):return None
    for key,title in [('week41','周报-产品链2026年第41周总结'),('week43','周报-产品链2026年第43周总结'),
                      ('quarter3','月报-2026年Q3经营分析会产品链汇报')]:
        if key in s:return title
    if '第41周' in s:return '周报-产品链2026年第41周总结'
    if '第43周' in s:return '周报-产品链2026年第43周总结'
    if 'Q3' in s:return '月报-2026年Q3经营分析会产品链汇报'
    if any(x in s for x in ['performance','shop-ready','经营数据','SKU业绩','SPU业绩']):return '数智罗盘-经营业绩'
    if any(x in s.lower() for x in ['inventory','库存']):return '运营罗盘-库存管理'
    if any(x in s for x in ['项目','任务','审厂','认证','853041']):return '运营罗盘-项目管理'
    if any(x in s for x in ['档案','SPU:','SKU:','供应商']):return '运营罗盘-产品档案' if '供应商' not in s else '运营罗盘-供应商管理'
    dailies=json.loads((e.WORK/'dailies.json').read_text('utf-8'))
    for doc in dailies:
        if doc['报告ID'] in s:return '日报-'+doc['报告名称']+'（提交'+e.dates(str(doc.get('提交时间','')))[:8]+'）'
    if '日报' in s:return '运营罗盘-项目管理' if case.startswith('project') else '日报-原日报'
    if case.startswith('root-'):return '运营罗盘-项目风险台账'
    # Unknown source references stay in the backend; no fabricated module name.
    return None


def source_rows(name,case=None):
    case=case or name
    result=[]
    for heads,rows in tables(raw(name)):
        if not {'来源标识','相关原文或指标'}<=set(heads):continue
        for row in rows:
            source=source_name(row['来源标识'],case)
            if source:
                result.append([source,row['相关原文或指标']+'；位置：'+row.get('原文位置','原记录')+'；时间：'+row.get('业务时间','未单列')])
    return result
