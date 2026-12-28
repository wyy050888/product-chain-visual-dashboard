"""Generate the blank XLSX downloads and their matching browser layout from supplied XLSX files.

Usage: python build_quality_weekly.py <original-workbooks-directory>
Requires lxml to preserve original OOXML namespace declarations and WPS/Excel extensions.
"""

import argparse
from collections import defaultdict
from copy import deepcopy
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED

from lxml import etree as xml
from weekly_roles import ROLES, fixed_addresses


ROOT = Path(__file__).resolve().parents[2]
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
SHEET, STRINGS, STYLES, BOOK = (
    'xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml', 'xl/styles.xml', 'xl/workbook.xml')


def encoded(tree):
    return xml.tostring(tree, encoding='UTF-8', xml_declaration=True, standalone=True)


def fingerprint(text):
    data = text.strip().encode('utf-16-le')
    value = 2166136261
    for i in range(0, len(data), 2):
        value = (value ^ int.from_bytes(data[i:i + 2], 'little')) * 16777619 & 0xffffffff
    return value


def merged_followers(sheet):
    covered = set()
    for merge in sheet.findall('.//{*}mergeCell'):
        left, top, right, bottom = re.fullmatch(r'([A-P])(\d+):([A-P])(\d+)', merge.get('ref')).groups()
        covered.update(f'{chr(c)}{r}' for r in range(int(top), int(bottom) + 1)
                       for c in range(ord(left), ord(right) + 1))
        covered.remove(f'{left}{top}')
    return covered


def reset_content(cell):
    cell.attrib.pop('t', None)
    for child in list(cell):
        if xml.QName(child).localname in {'f', 'v', 'is'}:
            cell.remove(child)


def store_formula(cell, expression):
    reset_content(cell)
    xml.SubElement(cell, NS + 'f').text = expression
    # Each retained IF formula returns empty on a completely blank template;
    # sums, differences, direct references and counts return zero.
    value = xml.SubElement(cell, NS + 'v')
    if expression.startswith('IF('):
        cell.set('t', 'str')
    else:
        value.text = '0'


def sanitize(source, target, role):
    with ZipFile(source) as archive:
        contents = {name: archive.read(name) for name in archive.namelist()}
    sheet, strings, styles, book = (xml.fromstring(contents[n]) for n in (SHEET, STRINGS, STYLES, BOOK))
    text_entries = list(strings)
    followers = merged_followers(sheet)
    fixed = fixed_addresses(role) - followers
    new_strings = []
    string_indices = {}
    string_count = 0
    fields, formulas, formats, aliases = {}, {}, {}, {}
    historical = defaultdict(dict)
    xfs = styles.find(NS + 'cellXfs')
    date_styles = {}
    start, end, end_row = role['bounds']
    # Clear obsolete cover rows through the normal sanitization below. Collapse them
    # in Excel to preserve the addresses used by formulas, charts and older imports.
    for row in sheet.findall('.//{*}sheetData/{*}row'):
        if int(row.get('r')) >= role['sections'][0]:
            break
        row.set('hidden', '1')

    for cell in sheet.findall('.//{*}sheetData/{*}row/{*}c'):
        addr = cell.get('r')
        row = int(re.search(r'\d+', addr).group())
        style_index = int(cell.get('s', 0))
        num_format = int(xfs[style_index].get('numFmtId', 0))
        if addr in role['dates']:
            formats[addr] = 'date'
            if num_format not in (14, 15, 16, 17, 22):
                if style_index not in date_styles:
                    xf = deepcopy(xfs[style_index])
                    xf.set('numFmtId', '14')
                    xf.set('applyNumberFormat', '1')
                    date_styles[style_index] = str(len(xfs))
                    xfs.append(xf)
                cell.set('s', date_styles[style_index])
        elif num_format in (9, 10, 176) and addr not in fixed | followers and row <= end_row:
            formats[addr] = 'percent'

        old = cell.findtext(NS + 'v') or ''
        old_si = text_entries[int(old)] if cell.get('t') == 's' else None
        if old_si is not None:
            old = ''.join(t.text or '' for t in old_si.iter(NS + 't'))
        expression = role.get('formulas', {}).get(addr) or cell.findtext(NS + 'f')
        if expression:
            store_formula(cell, expression)
            if row <= end_row:
                formulas[addr] = expression
            continue
        if addr not in fixed or not old.strip():
            if old.strip() and row <= end_row:
                historical[row][addr] = fingerprint(old)
            reset_content(cell)
            continue

        label = role.get('labels', {}).get(addr, old)
        if row <= end_row:
            fields[addr] = label
        if label != old and row <= end_row:
            aliases[addr] = [old]
        if old_si is not None:
            # Compact the shared-string table itself so removed examples cannot
            # be recovered by inspecting unused strings in the download.
            if label not in string_indices:
                string_indices[label] = len(new_strings)
                si = deepcopy(old_si) if label == old else xml.Element(NS + 'si')
                if label != old:
                    xml.SubElement(si, NS + 't').text = label
                new_strings.append(si)
            cell.find(NS + 'v').text = str(string_indices[label])
            string_count += 1

    for child in list(strings):
        strings.remove(child)
    strings.extend(new_strings)
    strings.set('count', str(string_count))
    strings.set('uniqueCount', str(len(new_strings)))
    xfs.set('count', str(len(xfs)))
    book.find(NS + 'calcPr').set('fullCalcOnLoad', '1')
    for part, tree in [(SHEET, sheet), (STRINGS, strings), (STYLES, styles), (BOOK, book)]:
        contents[part] = encoded(tree)
    for part in contents:
        if re.fullmatch(r'xl/charts/chart\d+\.xml', part):
            chart = xml.fromstring(contents[part])
            labels = role.get('chart_labels', {})
            for value in chart.findall('.//{*}strCache/{*}pt/{*}v'):
                if value.text in labels:
                    value.text = labels[value.text]
            for value in chart.findall('.//{*}numCache/{*}pt/{*}v'):
                value.text = '0'
            contents[part] = encoded(chart)
    with ZipFile(target, 'w', ZIP_DEFLATED) as archive:
        for name, data in contents.items():
            archive.writestr(name, data)
    default_width = float(sheet.find(NS + 'sheetFormatPr').get('defaultColWidth', '9'))
    widths = [round(default_width, 2)] * (end - start + 1)
    for column in sheet.findall('.//{*}col'):
        for number in range(max(start, int(column.get('min'))), min(end, int(column.get('max'))) + 1):
            widths[number - start] = round(float(column.get('width', default_width)), 2)
    return dict(sheet=book.find('.//{*}sheet').get('name'), startCol=start, endCol=end,
                endRow=end_row, widths=widths, cells=fields, formulas=formulas,
                merges=[m.get('ref') for m in sheet.findall('.//{*}mergeCell')],
                headers=role['headers'], sections=role['sections'], notes=role['notes'],
                formats=formats, aliases=aliases, legacyRows=historical)


def javascript_layout(layouts):
    # Group address-keyed values by source row for maintainable generated diffs.
    def js(value):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

    lines = ['// 由 dev/templates/build_quality_weekly.py 从岗位工作簿生成；坐标从 1 开始。', 'const qcWeeklyLayouts = {']
    for role, layout in layouts.items():
        lines.append(f'  {role}: {{')
        # 提示行允许直接填写，未改动时不算填报。
        if ROLES[role].get('prompts'):
            fields = layout['cells'].copy()
            prompts = {addr: fields.pop(addr) for addr in ROLES[role]['prompts']}
            layout = dict(layout, cells=fields, prompts=prompts)
        for key, value in layout.items():
            if key in ('cells', 'formulas', 'formats'):
                grouped = defaultdict(list)
                for addr, entry in value.items():
                    grouped[re.search(r'\d+', addr).group()].append(f'{addr}: {js(entry)}')
                lines.append(f'    {key}: {{')
                lines.extend('      ' + ', '.join(entries) + ',' for entries in grouped.values())
                lines.append('    },')
            elif key == 'merges':
                chunks = [value[i:i + 10] for i in range(0, len(value), 10)]
                lines.append('    merges: [')
                lines.extend('      ' + ', '.join(map(js, chunk)) + ',' for chunk in chunks)
                lines.append('    ],')
            elif key == 'legacyRows':
                lines.append('    legacyRows: {')
                lines.extend(f'      {row}: {js(entries)},' for row, entries in value.items())
                lines.append('    },')
            else:
                lines.append(f'    {key}: {js(value)},')
        lines.append('  },')
    return '\n'.join([*lines, '};', ''])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('originals', type=Path)
    args = parser.parse_args()
    destination = ROOT / 'assets/templates/quality-weekly'
    destination.mkdir(parents=True, exist_ok=True)
    layouts = {}
    for name, role in ROLES.items():
        sources = list(args.originals.glob(role['pattern'] + '*.xlsx'))
        if len(sources) != 1:
            parser.error(f'需提供唯一的 {role["pattern"]} 工作簿，实际找到 {len(sources)} 份')
        layouts[name] = sanitize(sources[0], destination / f'{name}.xlsx', role)
    (ROOT / 'src/modules/quality-center/02-weekly-layouts.js').write_text(
        javascript_layout(layouts), encoding='utf-8')


if __name__ == '__main__':
    main()
