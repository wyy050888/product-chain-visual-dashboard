
(() => {
  const projectSection = document.getElementById("pb-projects");
  if (!projectSection) return;

  const normalizeDepartment = (value) => {
    const departments = String(value || "")
      .split("、")
      .map((part) => part.split(/\s*[-/]\s*/)[0]?.trim())
      .filter((part) => part && !["—", "-", "待补充", "部门待补充"].includes(part));
    return [...new Set(departments)].join("、") || "待补充";
  };

  const peopleForRow = (row) => {
    const projectButton = row.querySelector("[data-pp-project]");
    const projectName = projectButton?.querySelector("b")?.textContent?.trim()
      || projectButton?.textContent?.trim()
      || "";
    const projectId = Number(row.dataset.ppRow || projectButton?.dataset.ppProject || 0);
    return window.__PB_MANAGEMENT_RUNTIME__.projectRoleProfile(projectName, projectId);
  };

  const createPersonCell = (label, value) => {
    const cell = document.createElement("td");
    cell.dataset.label = label;
    cell.dataset.ppPersonColumn = label;
    const content = document.createElement("span");
    content.className = "pp-cell-lines";
    content.title = value;
    content.textContent = value;
    cell.append(content);
    return cell;
  };

  const ensureColumns = (table) => {
    if (table.dataset.ppResponsibilityEnhanced === "true") return;
    const headerRow = table.tHead?.rows[0];
    if (!headerRow) return;
    let labels = [...headerRow.cells].map((cell) => cell.textContent.trim());
    const departmentIndex = labels.indexOf("责任部门");
    if (departmentIndex < 0 || !labels.includes("最终产品报价")) return;

    if (labels[departmentIndex + 1] !== "责任链主") {
      const header = document.createElement("th");
      header.textContent = "责任链主";
      header.dataset.ppPersonColumn = "责任链主";
      headerRow.cells[departmentIndex].after(header);
    }
    labels = [...headerRow.cells].map((cell) => cell.textContent.trim());
    const chainOwnerIndex = labels.indexOf("责任链主");
    if (labels[chainOwnerIndex + 1] !== "采购人") {
      const header = document.createElement("th");
      header.textContent = "采购人";
      header.dataset.ppPersonColumn = "采购人";
      headerRow.cells[chainOwnerIndex].after(header);
    }

    labels = [...headerRow.cells].map((cell) => cell.textContent.trim());
    const targetCellCount = labels.length;
    const colgroup = table.querySelector(":scope > colgroup");
    while (colgroup && colgroup.children.length < targetCellCount) {
      const column = document.createElement("col");
      column.style.width = colgroup.children.length === departmentIndex + 1 ? "140px" : "120px";
      const reference = colgroup.children[departmentIndex + 1];
      reference ? reference.before(column) : colgroup.append(column);
    }

    for (const row of table.tBodies[0]?.rows || []) {
      const empty = row.querySelector(".empty");
      if (empty) {
        row.cells[0]?.setAttribute("colspan", String(targetCellCount));
        continue;
      }
      if (row.cells.length === targetCellCount - 2) {
        const profile = peopleForRow(row);
        row.cells[departmentIndex].after(
          createPersonCell("责任链主", profile.chainOwner),
          createPersonCell("采购人", profile.buyer)
        );
      }
      if (row.cells.length !== targetCellCount) continue;
      const departmentCell = row.cells[departmentIndex];
      const department = normalizeDepartment(departmentCell.textContent);
      departmentCell.innerHTML = "";
      const departmentText = document.createElement("span");
      departmentText.className = "pp-cell-lines";
      departmentText.title = department;
      departmentText.textContent = department;
      departmentCell.append(departmentText);
      [...row.cells].forEach((cell, index) => {
        cell.dataset.label = labels[index];
        if (["责任链主", "采购人"].includes(labels[index])) {
          cell.dataset.ppPersonColumn = labels[index];
        }
      });
    }
    table.dataset.ppResponsibilityEnhanced = "true";
  };

  let scheduled = false;
  const enhanceProjectTables = () => {
    scheduled = false;
    projectSection.querySelectorAll("table.pp-table").forEach(ensureColumns);
  };
  const scheduleEnhancement = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(enhanceProjectTables);
  };

  scheduleEnhancement();
  new MutationObserver(scheduleEnhancement).observe(projectSection, {
    childList: true,
    subtree: true
  });
})();
