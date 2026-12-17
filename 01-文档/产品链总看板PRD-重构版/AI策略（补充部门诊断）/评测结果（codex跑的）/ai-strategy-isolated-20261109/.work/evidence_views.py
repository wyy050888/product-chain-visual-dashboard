"""Render task-specific inputs from preserved trace requests. No inference or network."""
import datetime as dt
import hashlib
import json
import re
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent.parent
OLD = ROOT / 'outputs/ai-strategy-isolated-20261108'
WORK = OLD / '.work'
ADOPTED = json.loads((WORK / 'adopted.json').read_text('utf-8'))


def request(name):
    return json.loads((WORK / 'runs' / name / 'request.json').read_text('utf-8'))


def original(case):
    value = json.loads(request(ADOPTED[case])['messages'][-1]['content'])
    while '本轮原始输入' in value:
        value = value['本轮原始输入']
    return value


def shown(value):
    if value is None or value == '':
        return '未提供'
    if isinstance(value, (list, dict)):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    return str(value)


def dates(text):
    text = str(text)
    pattern = r'20\d{2}[-/]\d{2}[-/]\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?'
    def convert(m):
        val = m[0]
        try:
            parsed = dt.datetime.fromisoformat(val.replace('/', '-').replace('Z', '+00:00'))
            if parsed.tzinfo:
                parsed = parsed.astimezone(dt.timezone(dt.timedelta(hours=8)))
            return parsed.strftime('%y/%m/%d %H:%M:%S' if len(val) > 10 else '%y/%m/%d')
        except ValueError:
            return val
    return re.sub(pattern, convert, text)


def cell(value):
    return dates(shown(value)).replace('|', '／').replace('\r', '').replace('\n', '；')


def table(headers, rows):
    return '\n'.join(['| ' + ' | '.join(headers) + ' |', '| ' + ' | '.join(['---'] * len(headers)) + ' |'] +
                     ['| ' + ' | '.join(cell(v) for v in row) + ' |' for row in rows])


def fields(value, keys):
    return table(['字段', '原记录值'], [[k, value.get(k)] for k in keys])


def people(block):
    rows = block.get('人员及归属关系', []) if isinstance(block, dict) else []
    return '人员快照日期：' + dates(block.get('快照日期', '未提供')) + '\n\n' + table(
        ['人员', '岗位', '已核主部门', '核验情况'],
        [[p.get('姓名'), p.get('岗位'), p.get('唯一展示部门'), p.get('映射状态')] for p in rows])


def document(doc):
    parts = ['### ' + doc['报告名称'], fields(doc, ['报告ID', '报告类型', '作者', '作者原部门', '工作日期', '提交时间', '业务期间', '报告归属'])]
    if '正文' in doc:
        parts += ['#### 完整正文', doc['正文']]
    for block in doc.get('完整正文表格', []):
        parts += ['#### ' + block['位置']]
        content = block.get('内容', '')
        if isinstance(content, str):
            parts.append(content)
        elif isinstance(content, list):
            for row in content:
                parts.append('原表第' + str(row.get('行', '?')) + '行：' + ' | '.join(shown(v) for v in row.get('单元格', [])))
        for image in block.get('图片', []):
            parts.append('本段引用图片：' + shown(image))
    images = doc.get('内嵌图片', [])
    if images:
        parts += ['#### 原文件图片', table(['图片', '原文引用位置', '本地附件路径'],
                    [[p.get('源标签'), p.get('引用位置'), p.get('原文件路径')] for p in images])]
    parts += ['读取范围：' + doc.get('读取范围', '以本次提供材料为限'), '独立外链附件：' + doc.get('外部附件', '未提供可读内容')]
    return '\n\n'.join(parts)


def excerpts(docs):
    parts = []
    for doc in docs:
        parts += ['### ' + doc.get('报告名称', doc.get('报告ID', '关联原文')), '报告类型：' + doc.get('报告类型', '未提供') + '；期间：' + dates(shown(doc.get('业务期间')))]
        for seg in doc.get('原文片段', []):
            parts.append('位置：' + seg.get('位置', '未提供'))
            if '表头' in seg:
                parts.append('表头：' + shown(seg['表头']))
            parts.append(shown(seg.get('单元格', seg.get('内容', seg))))
    return '\n\n'.join(parts)


def project_view():
    d = original('project')
    p = d['项目原值']
    parts = ['资料方式：已保存真实快照，未重新联网。分析截至原快照26/11/07。',
             '程序入选结果：本项目选定两项任务。项目、阶段、任务均为红灯，任务未完成，风险和执行单关联为空。',
             '### 项目', fields(p, ['内部记录标识', '名称', '状态', '项目红绿灯', '计划交付日期', '动态交付日期', '项目经理', '产品经理', '供应商称呼'])]
    for row in d['规则选定项']:
        t = row['任务']
        parts += ['### 任务：' + t['名称'], '所属阶段：' + row['阶段']['名称'], fields(t, ['内部记录标识', '状态', '计划开始日期', '计划完成日期', '项目或任务完成时间', '进度（%）', '源任务延期天数', '延期原因', '前置任务', '审批单号', '审批状态', '执行要求', '原评审要求']),
                  '原任务负责人：' + shown([{k: x.get(k) for k in ['姓名', '源任职部门']} for x in t.get('任务原负责人', [])]),
                  '前置任务的实际状态、完成时间和评审结论：本次未提供。']
    parts += ['### 项目日报原文', p['项目日报原文'], '日报时间字段：' + dates(p['项目日报时间字段']) + '。正文含未单列年份的10/23；二者不能直接对齐。',
              '源延期88天、85天与26/11/07分别减计划完成日的结果一致；系统计算基准未独立确认，保留为源值。',
              '### 人员依据', people(d['B12'])]
    return '\n\n'.join(parts)


def work_view(case):
    d = original(case)
    docs = d['B11日报原文']
    parts = ['资料方式：4份真实日报及相关周月原文。报告提交日已知、工作日期未提供，分析以各条原文时间和适用范围为准。']
    for doc in docs:
        parts.append(document(doc))
    parts += ['## 相关周月报原文', excerpts(d.get('B11周月原文选段', [])), '## 人员依据', people(d['B12'])]
    # Prior entity decisions are intermediate judgments, never presented as raw archive facts.
    parts += ['## 主体核验的已有中间记录（待本次核对，不是原单事实）', d.get('本轮主体核验判断', '')]
    return '\n\n'.join(parts)


METRICS = ['GSV（元）', '销量（件）', '去退后销量（件）', '利润率（%）', '系统利润（元）', '我司可售库存（件）', '工厂可售库存（件）']
STOCK = ['我司可售库存（件）', '工厂可售库存（件）', '在途库存（件）', '工厂待检库存（件）', '工厂次品库存（件）', '未生产订单库存（件）', '待翻新库存（件）', '总库存（件）', '库存货值（元）', '我司可售天数', '可售库存天数', '总库存天数', '近14日日均销量（件）', '库存标签']
ALIASES = {'未登记字段（last7DaysSalesCnt）': '库存序列近7日销量（件）', '未登记字段（last14DaysSalesCnt）': '库存序列近14日销量（件）',
           '未登记字段（last30DaysSalesCnt）': '库存序列近30日销量（件）', '未登记字段（safetyInventory）': '安全库存（件）',
           '未登记字段（purchaseDay）': '源采购天数字段（天，实际交期含义未确认）',
           '未登记字段（less30DaysInventoryAge）': '库龄小于30日（件）', '未登记字段（between30And60DaysInventoryAge）': '库龄30—60日（件）',
           '未登记字段（between60And90DaysInventoryAge）': '库龄60—90日（件）', '未登记字段（more90DaysInventoryAge）': '库龄大于90日（件）'}


def stock_view(v):
    rows = [[k, v[k]] for k in STOCK if k in v]
    rows += [[label, v[key]] for key, label in ALIASES.items() if key in v]
    children = v.get('源SKU子行', v.get('未登记字段（children）', [])) or []
    parts = [table(['库存字段', '原值'], rows)]
    if children:
        parts += ['库存SKU明细（父子行不相加）：', table(['规格编码', '规格名称'] + STOCK,
                   [[x.get('业务编码', x.get('SPU编码')), x.get('名称', x.get('SPU名称'))] + [x.get(k) for k in STOCK] for x in children])]
    return '\n\n'.join(parts)


def performance_view(records):
    rows, sku_rows = [], []
    for record in records:
        v = record['原值']
        if '指标原值' not in v:
            continue
        p = v['指标原值']
        q = v['统计查询范围']['查询条件']
        period = dates(q['期间开始']) + '—' + dates(q['期间结束'])
        rate = Decimal(str(p['利润率（%）'])) - Decimal('10')
        net = Decimal(str(p['GSV（元）'])) * rate / Decimal('100')
        rows.append([record['记录ID'], period] + [p.get(k) for k in METRICS] + [str(rate), str(net.quantize(Decimal('.01')))])
        children = v.get('源SKU子行', p.get('源SKU子行', p.get('未登记字段（children）', []))) or []
        for child in children:
            sku_rows.append([record['记录ID'], period, child.get('业务编码'), child.get('名称')] + [child.get(k) for k in METRICS])
    result = [table(['证据记录', '期间'] + METRICS + ['净利润率测算（%）', '净利润测算（元）'], rows),
              '测算由程序依本次输入“利润率减10个百分点”生成；不作为财务实绩，也不与系统利润相加。']
    if sku_rows:
        result += ['SKU业绩（不重复累计父子行）：', table(['证据记录', '期间', 'SKU编码', 'SKU名称'] + METRICS, sku_rows)]
    return '\n\n'.join(result)


def product_view(case='product'):
    d = original(case)
    s = d['主体索引']
    parts = ['资料方式：原真实快照；业绩截至26/11/05，库存为原采集快照，不能当成26/11/09实时值。',
             '### 产品档案', fields(s, ['主体索引', '名称', '简称', 'SPU型号', 'SPU编码', '品牌', '品类']),
             '### SPU与SKU业绩及程序测算', performance_view(d['业务域记录'])]
    for row in d['业务域记录']:
        if '指标原值' not in row['原值']:
            parts += ['### 库存证据：' + row['记录ID'], stock_view(row['原值'])]
    for p in d.get('关联项目', []):
        parts += ['### 关联项目：' + shown(p.get('类型')), fields(p, ['内部记录标识', '名称', 'SPU编码', '类型', '状态', '计划开始日期', '计划完成日期', '项目或任务完成时间', '当前阶段', '当前任务', '预计规模', '项目经理', '产品经理', '采购角色', '品质角色', '结构角色', '电子角色', '供应商称呼', '项目原因记录', '整改目标', '迭代标记', '改善前成本', '改善后成本', '成本', '目标成本', '目标售价', '最终报价', '原描述', '原进度说明', '项目进展原文'])]
    if d.get('B11相关原文'):
        parts += ['### 关联报告原文', excerpts(d['B11相关原文'])]
    defs = d.get('相关口径', [])
    parts += ['### 本次涉及的指标定义', table(['名称', '定义'], [[x.get('名称'), x.get('定义')] for x in defs])]
    if d.get('B12'):
        parts += ['### 人员依据', people(d['B12'])]
    parts += ['### 实际未取得的资料', '\n'.join('- ' + x for x in d.get('明确缺口', d.get('读取缺口', [])))]
    return '\n\n'.join(parts)


def shop_view():
    d = original('shop')
    cols = ['GSV（元）', '去退后销量（件）', '利润率（%）', '退款率（%）', '费用率（%）', '店铺评分', '商品体验评分', '物流体验评分', '服务体验评分', 'GSV达成', '利润率达成', '规模达成']
    rows = []
    for r in d['B01_B08']:
        q = r['查询条件与时间']['查询条件']
        rows.append([r['记录ID'], dates(q['期间开始']) + '—' + dates(q['期间结束'])] + [r['原值'].get(k) for k in cols])
    p = d['B01_B08'][0]['原值']
    parts = ['资料方式：已保存的真实店铺快照，业绩截至26/11/05。', '### 店铺', fields(d['主体索引'], ['内部店铺标识', '店铺名称', '平台']),
             '### 经营数据', table(['证据记录', '期间'] + cols, rows),
             '源岗位配置：' + shown({k: p.get(k) for k in ['策略角色', '内容角色', '投放角色']}),
             '评分随业绩查询返回，但未独立证明为对应历史时点；不得据此生成历史评分趋势。',
             '### 平台及商品关联资料', shown(d['B08违规事件']),
             '### 本次指标定义', table(['名称', '定义'], [[x.get('名称'), x.get('定义')] for x in d['相关口径']]),
             '### 人员依据', people(d['B12']), '### 实际缺口', '\n'.join('- ' + x for x in d['明确缺口'])]
    return '\n\n'.join(parts)


RISK_KEYS = ['内部记录标识', '内部项目标识', '风险单编号', '内部任务标识', '任务名称', '问题描述', '原根因', '纠正措施', '风险灯色', '发生日期', '记录创建时间', '记录更新时间', '整改状态', '闭环验证', '实际整改日期', '验证日期', '责任部门', '风险负责人', '责任链主']
PROJECT_KEYS = ['内部记录标识', '名称', 'SPU编码', '类型', '状态', '项目红绿灯', '计划交付日期', '动态交付日期', '实际交付日期', '项目日报时间字段', '项目日报原文', '项目进展原文']


def root_view(case):
    d = original(case)
    risks = d['B06全部风险原值']
    parts = ['资料方式：原真实快照；完整读取当前部门所给全部风险，包含所有灯色及已闭环记录。',
             '### 分析范围', fields(d['范围'], ['部门', '业务范围', '分析截至']),
             '完整原风险标识列表：' + '、'.join(map(str, d['全部风险单ID'])),
             '### 全部风险原记录', table(RISK_KEYS, [[r.get(k) for k in RISK_KEYS] for r in risks])]
    for p in d['B05关联项目']:
        parts += ['### 按项目外键关联的项目记录', fields(p, PROJECT_KEYS)]
    parts += ['### 本次缺口', '\n'.join('- ' + x for x in d.get('明确缺口', [])),
              '原风险与项目按内部项目标识连接，不能按相近名称借用项目。创建时间不证明当前文本在创建时已经存在；原文中未标年份或存在时点冲突的事实保留原精度。']
    return '\n\n'.join(parts)


def report_view(case):
    d = original(case)
    parts = ['目标报告保持本次完整可读范围；业务期间以报告元数据为准，不用采集日代替。']
    parts += [document(doc) for doc in d['目标报告完整材料']]
    other = d.get('其他报告关联原文', [])
    if other:
        parts += ['## 其他报告对照', shown(other)]
    compare = d.get('本次可比系统对照', [])
    parts += ['## 系统对照', shown(compare) if compare else '本次未取得可用于裁定原期业务实绩的同对象同期间完整系统对照。',
              '## 实际读取限制', '\n'.join('- ' + x for x in d.get('读取限制', []))]
    return '\n\n'.join(parts)


def extraction_view():
    d = json.loads(request('extract-current')['messages'][-1]['content'])
    return '\n\n'.join(document(x) for x in d['目标材料'])


def match_view(kind):
    d = json.loads(request('match-scoped')['messages'][-1]['content'])
    rows = d['实际档案候选'][kind]
    aliases = {'subject_key': '档案索引', 'name': '档案名称', 'models': 'SPU型号', 'spuCode': 'SPU编码', 'brandName': '品牌', 'productCategoryName': '品类', 'id': '档案标识', 'abbreviation': '简称', 'supplierCode': '供应商编码', 'city': '地区', 'supplierStatusName': '供应商状态'}
    keys = [k for k in aliases if any(k in r for r in rows)]
    return '\n\n'.join(['本次主体类型：' + ('SPU' if kind == 'SPU' else '供应商'),
                          '### 原始材料', extraction_view(),
                          '### 原抽取中间结果（仅是待核线索，不是档案事实）', d['本轮抽取返回'],
                          '### 本类档案匹配依据', shown(d['本类匹配规则'].get(kind, {})),
                          '### 实际召回候选', table([aliases[k] for k in keys], [[r.get(k) for k in keys] for r in rows]),
                          '候选来自原查询；本次未重新查询。召回未覆盖的字段保留缺口。'])


def update_view():
    old = (WORK / 'runs/valid-first-omission/output.md').read_text('utf-8')
    return '\n\n'.join(['场景：检查已存在的事项，无新增业务证据。此为trace材料编辑样例，不是连续两天线上采集。',
                          '原业务事项判断（需续核，不作为新事实）：', old,
                          '原事项标识：样例仅使用原来源“胡磊26/11/04提交日报—制程稽核”定位，不伪造生产事项ID。',
                          '新增事实：本次未取得。原跟进状态：空值。样例核对日：26/11/08。原出处保留：', document(json.loads((WORK / 'dailies.json').read_text('utf-8'))[2])])


def report_update_view():
    d = json.loads(request('daily-update-final')['messages'][-1]['content'])
    parts = ['场景：两批真实日报顺序回放；不是实际连续两个自然日采集。样例核对日26/11/08。',
             '### 原问题记录（历史AI判断，需重新核对）', shown(d['需更新的报告问题']), '### 原报告全文']
    parts += [document(x) for x in d['前期报告完整原文']]
    parts += ['### 后到报告全文'] + [document(x) for x in d['目标报告完整材料']]
    return '\n\n'.join(parts)


def repair_view():
    d = json.loads(request('local-root-time')['messages'][-1]['content'])
    # This is a historical field-repair example, not an expected answer for a new eval.
    return '\n\n'.join([fields(d, ['目标对象', '字段', '原字段', '确认错误', '原输出指纹']),
                          '### 原风险证据', fields(d['原单'], RISK_KEYS),
                          '### 已关联项目', fields(d.get('关联项目') or {}, PROJECT_KEYS),
                          '本次仅展示原trace中的修正输入，不执行修正调用。'])
