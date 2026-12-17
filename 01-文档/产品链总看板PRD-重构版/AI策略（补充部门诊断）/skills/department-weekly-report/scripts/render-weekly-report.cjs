const fs = require("node:fs");
const path = require("node:path");

const template = fs.readFileSync(path.join(__dirname, "../assets/weekly-report.html"), "utf8");
// Percentages follow the fixed header order in references/report-format.md.
const tableWidths = {
  decisions: [23, 47, 18, 12],
  work: [20, 46, 34],
  plan: [24, 17, 14, 45],
  risks: [7, 17, 26, 16, 13, 21],
  daily: [28, 18, 18, 18, 18],
  "daily-people": [14, 13, 13, 30, 30],
  "daily-submissions": [14, 22, 16, 16, 16, 16],
  "chain-decisions": [10, 19, 42, 17, 12],
  "chain-work": [10, 17, 42, 31],
  "chain-plan": [10, 20, 15, 13, 42],
  "launch-table": [8, 7, 25, 8, 10, 8, 10, 7, 10, 7],
};
const riskColors = { 高: "high", 中: "medium", 低: "low" };
const dailyHeaders = ["日期", "应交", "已交", "未交", "未按时交"];
const blockTitle = /^\s*#{2,3}\s+(?:后台\s*)?证据关联/;
const submissionSummary = /^日报提交(?:总结|统计)$/;
const fieldLabel = /^(?:\*\*(重点工作总结|本周工作偏差|下周工作计划)[:：]?\*\*[:：]?|(重点工作总结|本周工作偏差|下周工作计划)(?:[:：]|$))\s*/;
const deviationType = /^(?:\*\*)?(?:【(工作遗漏|协同卡点|缺少方案|资源错配)】|(工作遗漏|协同卡点|缺少方案|资源错配)(?=[:：。\s]|\*\*|$))(?:\*\*)?\s*[:：。]?\s*/;
const listMarker = /^(?:[-+*]|\d+[.、)])\s+/;
const circledMarker = /^[①-⑳]\s*/;
const circledNumbers = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳";

function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return text.replace(/[&<>"']/g, character => entities[character]);
}

function inline(text) {
  const plain = text.replace(/!?\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`([^`]+)`/g, "$1");
  return escapeHtml(plain).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function numberedList(items) {
  return "<ol class=\"numbered-list\">" + items.map((item, index) => {
    const number = circledNumbers[index] ?? `${index + 1}.`;
    return `<li><span class="work-number">${number}</span><span>${inline(item)}</span></li>`;
  }).join("") + "</ol>";
}

function deviationList(lines) {
  const groups = new Map();
  let category = "";
  for (const line of lines) {
    const item = line.replace(listMarker, "").replace(circledMarker, "").trim();
    const type = deviationType.exec(item);
    const description = (type ? item.slice(type[0].length) : item).replace(circledMarker, "").trim();
    const name = type ? type[1] || type[2] : category;
    if (type) category = description ? "" : name;
    if (!description || /^(?:无|暂无|未发现)(?:(?:工作)?偏差)?[。.]?$/.test(description)) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(description);
  }
  if (!groups.size) return "";
  const sections = [...groups].map(([name, descriptions]) =>
    `<div class="deviation-group">${name ? `<p class="deviation-category">【${name}】</p>` : ""}${numberedList(descriptions)}</div>`
  ).join("");
  return `<div class="deviations"><p class="person-label">本周工作偏差</p>${sections}</div>`;
}

function columns(line) {
  return line.replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, "|"));
}

function workList(label, lines) {
  const items = lines.flatMap(line => {
    const text = line.replace(listMarker, "").trim();
    if (!text) return [];
    if (/^[①-⑳]/.test(text)) return text.split(/\s*(?=[①-⑳])/).map(item => item.slice(1).trim());
    if (listMarker.test(line)) return [text];
    // Give earlier prose reports a numbered layout without interpreting their facts.
    return text.match(/[^。]+。?/g) ?? [];
  }).filter(Boolean);
  if (!items.length) return "";
  return `<div class="person-work"><p class="person-label">${label}</p>${numberedList(items)}</div>`;
}

function tableType(headers) {
  const [first, second] = headers;
  if (first === "部门") {
    if (second === "重点事项") return "chain-work";
    if (second === "事项") return headers.includes("交付要求") ? "chain-plan" : "chain-decisions";
  }
  if (first === "事项" && second === "待决策内容") return "decisions";
  if (first === "日期" && headers[2] === "已交") return "daily-people daily";
  if (first === "日期" && second === "实际提交（人／份）") return "daily-submissions daily";
  return { 事项: "plan", 重点事项: "work", 等级: "risks", 日期: "daily", 链群: "launch-table" }[first] || "";
}

function productPhoto(value, images) {
  const key = Object.hasOwn(images, value) ? value : "";
  const source = key ? images[key] : "";
  return typeof source === "string" && /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(source)
    ? `<img src="${source}" alt="产品图">` : "";
}

function table(headers, records, images) {
  const type = tableType(headers);
  const widths = tableWidths[type.split(" ")[0]];
  const columnGroup = widths && widths.length === headers.length
    ? "<colgroup>" + widths.map(width => `<col style="width:${width}%">`).join("") + "</colgroup>" : "";
  const head = headers.map(cell => `<th>${inline(cell)}</th>`).join("");
  const rows = records.map(row => {
    if (row.length !== headers.length) throw new Error(`表格列数不符。表头为${headers.join("、")}`);
    return "<tr>" + row.map((cell, index) => {
      if (headers[index] === "产品图片") return `<td class="launch-photo">${productPhoto(cell, images)}</td>`;
      if (headers[index] === "等级" && Object.hasOwn(riskColors, cell)) {
        return `<td><span class="risk ${riskColors[cell]}">${cell}</span></td>`;
      }
      return `<td>${inline(cell)}</td>`;
    }).join("") + "</tr>";
  }).join("");
  return `<div class="table-wrap"><table class="weekly-table ${type}">${columnGroup}<thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderWeeklyReport(markdown, { title, period, nextPeriod, images = {}, dailySubmissions }) {
  for (const value of [title, period, nextPeriod]) {
    if (typeof value !== "string" || !value.trim()) throw new Error("报告标题、本周日期和下周日期均为必填。");
  }
  const lines = markdown.split(/\r?\n/).map(line => line.trim());
  const body = [];
  let chapterCount = 0;
  let people = false;
  let person = false;
  let hasDailyTable = false;

  function closePerson() {
    if (person) body.push("</div>");
    person = false;
  }

  function closeChapter() {
    closePerson();
    if (people) {
      if (!hasDailyTable) throw new Error("人员日报缺少逐日提交表，请传入核对后的 dailySubmissions。");
      body.push("</div>");
    }
    if (chapterCount) body.push("</div>");
  }

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (blockTitle.test(line)) break;
    if (!line || /^(?:---+|```\w*|#\s.*)$/.test(line)) continue;
    const heading = /^(#{2,6})\s+(.+)$/.exec(line);
    const headingLabel = heading?.[2].replace(/^\*+|\*+$/g, "").trim() ?? "";
    if (heading?.[1].length === 2 && /^[1-5][.．、)）]/.test(headingLabel)) {
      closeChapter();
      chapterCount++;
      people = headingLabel.includes("人员日报");
      const landscape = /Q4\s*新品上市跟进/.test(headingLabel) ? " launch-section" : "";
      body.push(`<div class="weekly-section${landscape}"><h2>${inline(headingLabel)}</h2>`);
      if (people) {
        body.push('<div class="people-list">');
        hasDailyTable = dailySubmissions !== undefined;
        if (hasDailyTable) {
          if (!Array.isArray(dailySubmissions) || dailySubmissions.length !== 7
            || dailySubmissions.some(row => !Array.isArray(row) || row.length !== dailyHeaders.length
              || row.some(cell => typeof cell !== "string" || !cell.trim()))
            || new Set(dailySubmissions.map(row => row[0])).size !== 7) {
            throw new Error("dailySubmissions 应包含统计周内七天各一行，每行五个非空字段。");
          }
          body.push(table(dailyHeaders, dailySubmissions, images));
        }
      }
      continue;
    }
    if (chapterCount === 0) continue;
    // Keep the submission table when re-exporting a report with legacy summary prose.
    if (people && heading?.[1].length === 3 && submissionSummary.test(headingLabel)) {
      while (index + 1 < lines.length && !/^(?:\||#{2,6}\s)/.test(lines[index + 1])) index++;
      continue;
    }
    if (heading) {
      if (people && heading[1].length === 4) {
        closePerson();
        body.push(`<div class="person-entry"><h5>${inline(headingLabel)}</h5>`);
        person = true;
      } else {
        closePerson();
        const role = people && !/提交|人员工作|日报统计|日期|覆盖|说明/.test(headingLabel) ? "role" : "";
        body.push(`<h4 class="${role}">${inline(headingLabel)}</h4>`);
      }
    } else if (line.startsWith("|")) {
      const tableLines = [line];
      while (lines[index + 1]?.startsWith("|")) tableLines.push(lines[++index]);
      const headers = columns(tableLines[0]);
      if (people && headers[0] === "日期") {
        if (hasDailyTable) continue;
        hasDailyTable = tableLines.length > 2;
      }
      body.push(table(headers, tableLines.slice(2).map(columns), images));
    } else {
      const paragraph = line.replace(/^- /, "");
      const label = person && fieldLabel.exec(paragraph);
      if (label) {
        const name = label[1] || label[2];
        const details = [paragraph.slice(label[0].length)];
        let next = index + 1;
        while (next < lines.length) {
          const candidate = lines[next];
          if (/^(?:#|\||```|---+$)/.test(candidate) || fieldLabel.test(candidate.replace(/^- /, ""))) break;
          if (candidate) details.push(candidate);
          next++;
        }
        body.push(name === "本周工作偏差" ? deviationList(details) : workList(name, details));
        index = next - 1;
        continue;
      }
      body.push(`<p>${inline(paragraph.replace(fieldLabel, "**$1**　"))}</p>`);
    }
  }
  closeChapter();
  if (chapterCount !== 5) throw new Error(`周报应有5章，已收到${chapterCount}章。`);
  const slots = { TITLE: escapeHtml(title), PERIOD: escapeHtml(period), NEXT_PERIOD: escapeHtml(nextPeriod), BODY: body.join("") };
  return template.replace(/\{\{(TITLE|PERIOD|NEXT_PERIOD|BODY)\}\}/g, (_, name) => slots[name]);
}

const printOptions = {
  preferCSSPageSize: true,
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate: '<div style="width:100%;text-align:center;font:10px Arial;color:#6b7b8f"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
};

module.exports = { renderWeeklyReport, printOptions };

if (require.main === module) {
  const [, , reportFile, metadataFile, outputFile] = process.argv;
  if (!outputFile) {
    process.stderr.write("用法：node render-weekly-report.cjs report.md metadata.json report.html\n");
    process.exitCode = 1;
  } else {
    const metadata = JSON.parse(fs.readFileSync(metadataFile, "utf8").replace(/^\uFEFF/, ""));
    const report = fs.readFileSync(reportFile, "utf8").replace(/^\uFEFF/, "");
    fs.writeFileSync(outputFile, renderWeeklyReport(report, metadata), "utf8");
  }
}
