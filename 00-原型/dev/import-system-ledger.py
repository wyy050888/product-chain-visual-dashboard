"""Refresh the small system dashboard snapshot from the two supplied workbooks."""
import datetime
import json
import posixpath
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
ROOT = Path(__file__).resolve().parents[1]


def rows(file, sheet, *, strip=True, merged_column=None, with_numbers=False):
    with ZipFile(file) as z:
        strings = ["".join(t.text or "" for t in s.iter(NS + "t"))
                   for s in ET.fromstring(z.read("xl/sharedStrings.xml"))]
        root = ET.fromstring(z.read(f"xl/worksheets/sheet{sheet}.xml"))
        # Only expand explicit vertical merges of the requested source field.
        anchors = {}
        if merged_column:
            for cell in root.iter(NS + "mergeCell"):
                span = re.fullmatch(fr"{merged_column}(\d+):{merged_column}(\d+)", cell.get("ref", ""))
                if span:
                    start, end = map(int, span.groups())
                    anchors.update((i, start) for i in range(start, end + 1))
        labels = {}
        for row in root.iter(NS + "row"):
            values = {}
            for cell in row.findall(NS + "c"):
                value = cell.findtext(NS + "v") or ""
                if cell.get("t") == "s" and value:
                    value = strings[int(value)]
                values[re.sub(r"\d", "", cell.get("r"))] = value.strip() if strip else value
            number = int(row.get("r"))
            if number in anchors:
                anchor = anchors[number]
                if number == anchor:
                    labels[anchor] = values.get(merged_column, "")
                values[merged_column] = labels.get(anchor, "")
            get = lambda key, values=values: values.get(key, "")
            yield (number, get) if with_numbers else get


def date(value):
    if re.fullmatch(r"\d{5}(\.\d+)?", value):
        return str(datetime.date(1899, 12, 30) + datetime.timedelta(days=int(float(value))))
    return value[:10] if re.match(r"^\d{4}-\d\d-\d\d", value) else ""

def audit_images(workbook, open_rows):
    """Extract the worksheet's anchored evidence images for unclosed issues."""
    drawing = "xl/drawings/drawing1.xml"
    asset_dir = Path("assets/quality-audit")
    images = {}
    with ZipFile(workbook) as archive:
        if drawing not in archive.namelist():
            return images
        rels = ET.fromstring(archive.read("xl/drawings/_rels/drawing1.xml.rels"))
        targets = {rel.get("Id"): rel.get("Target") for rel in rels}
        for anchor in ET.fromstring(archive.read(drawing)):
            origin = anchor.find("{*}from")
            blip = anchor.find(".//{*}blip")
            if origin is None or blip is None or origin.findtext("{*}col") != "8":
                continue
            line = int(origin.findtext("{*}row")) + 1
            if line not in open_rows:
                continue
            reference = blip.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
            target = posixpath.normpath(posixpath.join("xl/drawings", targets[reference]))
            path = asset_dir / Path(target).name
            (ROOT / asset_dir).mkdir(exist_ok=True)
            (ROOT / path).write_bytes(archive.read(target))
            images.setdefault(line, []).append(path.as_posix())
    return images


def snapshot(folder):
    audits, documents = [], []
    workbook = folder / "品质全流程SOP与流程清单 --最新.xlsx"
    cells = rows(workbook, 1, strip=False, merged_column="B")
    columns = "ABCDEFGHIJKLMNOPQRST"
    first = next(cells)
    headers = [first(k) for k in columns]
    ledger = [[(date(g(k)) or g(k)) if k in "RST" else g(k) for k in columns]
              for g in cells if g("D").strip()]
    dumps = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    (ROOT/"src/modules/quality-center/02-system-document-source.js").write_text(
        "// 《品质全流程SOP与流程清单》文件清单，按原表顺序；Excel 日期转为日历日期。\n"
        + "const qcSysFileHeaders=" + dumps(headers) + ";\nconst qcSysFileRows=[\n"
        + ",\n".join(" " + dumps(r) for r in ledger) + "\n];\n", encoding="utf-8")
    audit_book = folder / "内审稽核表-11月.xlsx"
    audit_rows = rows(audit_book, 1, strip=False, with_numbers=True)
    next(audit_rows)  # worksheet title
    _, headings = next(audit_rows)
    audit_columns = [key for key in "ABCDEFGHIJKLMNOP" if headings(key).strip()]
    audit_data = [(line, get) for line, get in audit_rows if date(get("B")) and get("D").strip()]
    images = audit_images(audit_book, {line for line, get in audit_data
                                     if get("O").strip() not in ("闭环", "已闭环")})
    for line, get in audit_data:
        audits.append([images[line] if key == "I" and line in images else
                       (date(get(key)) or get(key)) if key in "BKL" else get(key)
                       for key in audit_columns])
    standard_columns = "ABCDEFGHIJKLMNO"
    standard_rows = dict(rows(workbook, 2, strip=False, with_numbers=True))
    standard_headers = [standard_rows[1](key) for key in standard_columns]
    # Read the original worksheet's stage validation list instead of inferring states.
    with ZipFile(workbook) as archive:
        standard_sheet = ET.fromstring(archive.read("xl/worksheets/sheet2.xml"))
    validation = next(item for item in standard_sheet.iter(NS + "dataValidation")
                      if (item.get("sqref") or "").startswith("G2:"))
    formula = validation.findtext(NS + "formula1")
    match = re.fullmatch(r"\$?([A-Z]+)\$?(\d+):\$?\1\$?(\d+)", formula)
    list_col, start, end = match.groups()
    stage_states = [standard_rows[line](list_col) for line in range(int(start), int(end) + 1)]
    for get in standard_rows.values():
        if get("B").strip() == "企业标准" and get("D").strip():
            documents.append([(date(get(key)) or get(key)) if key in "MNO" else get(key) for key in standard_columns])
    training_columns = "ABCDEFGHIJKLMNOPQ"
    training_sheet = rows(workbook, 3, strip=False, merged_column="B")
    training_headings = next(training_sheet)
    training_rows = [[(date(get(key)) or get(key)) if key in "GM" else get(key) for key in training_columns]
                     for get in training_sheet if get("C").strip()]
    content = "// 11 月原表摘录；未填字段保留为空。\n"
    content += "const qcSysAuditHeaders=" + dumps([headings(key) for key in audit_columns]) + ";\n"
    content += "const qcSysStandardHeaders=" + dumps(standard_headers) + ";\n"
    content += "const qcSysStandardStageStates=" + dumps(stage_states) + ";\n"
    content += "const qcSysTrainingHeaders=" + dumps([training_headings(key) for key in training_columns]) + ";\n"
    for key, records in (("Findings",audits),("Docs",documents),("Training",training_rows)):
        content += "const qcSysSource" + key + "=[\n" + ",\n".join(
            " " + json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in records) + "\n];\n"
    (ROOT/"src/modules/quality-center/02-system-source.js").write_text(content, encoding="utf-8")
    print(f"{len(audits)} 条稽核问题，{len(documents)} 条企业标准记录，{len(training_rows)} 条培训课程")


if __name__ == "__main__":
    snapshot(Path(sys.argv[1]))
