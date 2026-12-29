"""Field definitions of the supplied quality weekly report workbooks."""

from string import ascii_uppercase


def addresses(columns, first, last):
    return [f'{column}{row}' for row in range(first, last + 1) for column in columns]


def totals(columns, row, first, last):
    return {f'{c}{row}': f'IF(COUNT({c}{first}:{c}{last})=0,"",SUM({c}{first}:{c}{last}))'
            for c in columns}


# Everything outside the fixed rows/addresses below is editable unless formula-backed.
ROLES = {
    'sqe': dict(pattern='SQE', bounds=(1, 11, 60), headers=[5, 13, 28, 37, 46, 54],
                sections=[2, 3, 10, 11, 24, 25, 35, 44, 52], notes=[4, 12, 26, 34, 36, 45, 53],
                prompts=['A9', 'A27', 'A60'],
                fixed=addresses('A', 6, 8) + sum((addresses('A', a, b) for a, b in
                      [(14, 23), (29, 33), (38, 43), (47, 51), (55, 59)]), []),
                dates=addresses('I', 38, 43) + addresses('K', 47, 51) + addresses('I', 55, 59)),
    'pqm': dict(pattern='PQM', bounds=(2, 16, 50), headers=[3, 21, 30, 38, 47],
                labels={'B2': '新品退货按在池产品简称统计，选全平台累计 GSV 最高的 SPU，再看该 SPU 主销渠道的总退率是否达标。卡点只写一句话。'},
                sections=[1, 19, 28, 36, 45], notes=[2, 20, 26, 29, 37, 46],
                fixed=addresses('BCD', 4, 17) + ['B18', 'B25'] + addresses('B', 22, 24)
                + addresses('B', 31, 34) + addresses('B', 39, 43) + addresses('B', 48, 50),
                dates=addresses('K', 39, 43) + addresses('P', 48, 50),
                formulas={**totals('FGHI', 18, 4, 17), **totals('DEFGHI', 25, 22, 24)}),
    'pqe': dict(pattern='PQE', bounds=(2, 11, 57), headers=[4, 7, 12, 26, 34, 35, 38, 45, 51],
                sections=[2, 3, 6, 11, 25, 32, 37, 44, 50], notes=[33, 57],
                fixed=['B8', 'B9', 'B10'] + sum((addresses('B', a, b) for a, b in
                      [(13, 24), (27, 31), (39, 43), (46, 49), (52, 56)]), []),
                dates=addresses('J', 39, 43) + addresses('K', 46, 49) + addresses('I', 52, 56),
                labels={'B25': '1.4 验货情况', 'B32': '1.5 供应商审厂汇总'},
                formulas={'I5': 'IF(B5=0,"",E5/B5)', 'H10': 'SUM(H8:H9)',
                          'F36': 'IF(OR(COUNT(C36:D36)<2,SUM(C36:D36)=0),"",C36/(C36+D36))',
                          'J36': 'IF(OR(COUNT(G36:H36)<2,SUM(G36:H36)=0),"",G36/(G36+H36))'}),
    'system': dict(pattern='体系', bounds=(2, 16, 65), headers=[6, 16, 25, 35, 44, 53, 62],
                   labels={'D8': '企标、立项、复盘、新品退货达标'},
                   sections=[4, 14, 23, 33, 42, 51, 60], notes=[5, 15, 24, 34, 43, 52, 61],
                   fixed=addresses('BCD', 7, 12) + addresses('BC', 17, 20) + addresses('BC', 26, 30)
                   + addresses('BC', 36, 39) + ['B21', 'B31', 'B40'] + addresses('B', 45, 49)
                   + addresses('B', 54, 58) + addresses('B', 63, 65),
                   dates=addresses('L', 54, 58) + addresses('O', 63, 65)),
    'lab': dict(pattern='实验室', bounds=(1, 8, 54), headers=[4, 11, 19, 26, 33, 41, 47],
                sections=[2, 3, 10, 18, 25, 32, 40, 46, 54], notes=[],
                fixed=['A8', 'A16', 'A23', 'F23', 'A30'] + addresses('A', 12, 15)
                + addresses('A', 34, 38) + addresses('A', 42, 44) + addresses('A', 48, 52)
                + ['C93', 'D93'] + addresses('C', 94, 98) + addresses('CDEF', 103, 103)
                + addresses('C', 104, 108),
                dates=addresses('G', 42, 44) + addresses('F', 48, 52),
                labels={'A25': '④ 市场问题机分析', 'C97': '市场问题机分析'},
                chart_labels={'问题分析': '市场问题机分析'},
                formulas={'F8': 'COUNTA(F5:F7)', 'B30': 'COUNTA(B27:B29)',
                          'D107': 'B15', 'E107': 'C15', 'F107': 'E15'}),
}


def fixed_addresses(role):
    start, end, _ = role['bounds']
    columns = ascii_uppercase[start - 1:end]
    return set(role['fixed']).union(role.get('prompts', []),
        *(addresses(columns, row, row) for row in role['headers'] + role['sections'] + role['notes']))
