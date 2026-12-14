function procurementTargetHistoryAction(scope, label) {
  return `<td class="procurement-target-action"><button type="button" class="link" aria-haspopup="dialog"
    data-procurement-target-history="${esc(scope)}" data-target-label="${esc(label)}"
    aria-label="${esc("查看" + label + "的变更记录")}">变更记录</button></td>`;
}

function bindProcurementTargetHistory(form, autosave, { storageKey, title, formatValue,
  readHistory = () => readProcurementTargetHistory(localStorage.getItem(storageKey))
}) {
  form.addEventListener("click", async event => {
    const trigger = event.target.closest("[data-procurement-target-history]");
    if (!trigger) return;
    await autosave.flush();

    let rows = [];
    let emptyMessage = "暂无变更记录";
    try {
      rows = (await readHistory())
        .filter(record => record?.scope === trigger.dataset.procurementTargetHistory);
    } catch {
      emptyMessage = "读取变更记录失败，请刷新后重试。";
    }

    const dialog = document.createElement("dialog");
    dialog.className = "cec-dialog cec-import-dialog procurement-target-history-dialog";
    dialog.setAttribute("data-date-raw", "");
    dialog.setAttribute("aria-labelledby", "procurement-target-history-title");
    dialog.setAttribute("aria-describedby", "procurement-target-history-scope");
    dialog.innerHTML = `<header>
      <h2 id="procurement-target-history-title">${esc(title)}</h2>
      <button type="button" class="cec-close" aria-label="关闭">×</button>
    </header>
    <div class="cec-import-body">
      <p id="procurement-target-history-scope" class="procurement-target-history-scope">${esc(trigger.dataset.targetLabel)}</p>
      <div data-target-history-table></div>
    </div>
    ${rows.length ? "<footer data-target-history-pages></footer>" : ""}`;
    const moment = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Shanghai", dateStyle: "short", timeStyle: "medium"
    });
    const headers = ["变更人", "变更时间", "变更字段", "变更前", "变更后"];
    const pageKey = "procurement-target-histories";
    const host = dialog.querySelector("[data-target-history-table]");
    const pages = dialog.querySelector("[data-target-history-pages]");
    const value = amount => esc(amount == null ? "未配置" : formatValue(amount));

    function render(page = 1) {
      const size = listPageSize(pageKey, 10);
      const start = (page - 1) * size;
      const current = rows.slice(start, start + size).map(record => {
        const time = new Date(record.time);
        return [esc(record.actor || "管理员账户"),
          esc(Number.isFinite(time.getTime()) ? moment.format(time) : "—"),
          esc(record.field), value(record.before), value(record.after)];
      });
      host.innerHTML = uiHistoryTable(headers, current, emptyMessage);
      if (pages) {
        pages.innerHTML = listPager(rows.length, page, size);
        bindListPager(dialog, render, pageKey);
      }
    }

    dialog.querySelector(".cec-close").onclick = () => dialog.close();
    dialog.addEventListener("close", () => {
      dialog.remove();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    render();
    document.body.append(dialog);
    dialog.showModal();
  });
}

function bindProcurementTargetAutosave(form, { isValid, valueRule, persist, onSaved, formatSaveError }) {
  const inputSelector = 'input[type="number"]';
  const status = form.querySelector('[role="status"]');
  const error = form.querySelector('[role="alert"]');
  const isEdited = input => input.validity.badInput || input.value !== input.defaultValue;
  const hasChanges = () => [...form.querySelectorAll(inputSelector)].some(isEdited);
  let timer = 0;
  let inFlight = null;

  function feedback(message = "", problem = "") {
    status.textContent = message;
    error.textContent = problem;
    error.hidden = !problem;
  }

  function collectEdits() {
    const edits = [];
    let invalid = null;
    for (const input of form.querySelectorAll(inputSelector)) {
      const edited = isEdited(input);
      if (edited && !isValid(input)) {
        input.setAttribute("aria-invalid", "true");
        invalid ||= input;
      } else {
        input.removeAttribute("aria-invalid");
        if (edited) edits.push(input);
      }
    }
    return { edits, problem: invalid ? invalid.getAttribute("aria-label") + valueRule : "" };
  }

  function flush() {
    clearTimeout(timer);
    if (inFlight) return inFlight;
    const { edits, problem } = collectEdits();
    if (!edits.length) {
      if (problem) feedback("", problem);
      else if (status.textContent === "正在保存…") feedback("已自动保存");
      return true;
    }

    const values = edits.map(input => [input, input.value]);
    const accept = saved => {
      for (const [input, value] of values) input.defaultValue = value;
      const remaining = collectEdits();
      feedback(remaining.edits.length ? "正在保存…" : "已自动保存", remaining.problem);
      onSaved?.(saved);
      return true;
    };
    const fail = error => {
      feedback("", formatSaveError?.(error) ?? collectEdits().problem);
      return false;
    };
    let saved;
    try {
      saved = persist(edits);
    } catch (error) {
      return fail(error);
    }
    if (typeof saved?.then !== "function") return accept(saved);
    inFlight = Promise.resolve(saved).then(record => {
      inFlight = null;
      accept(record);
      return collectEdits().edits.length ? flush() : true;
    }, error => {
      inFlight = null;
      return fail(error);
    });
    return inFlight;
  }

  form.addEventListener("input", event => {
    if (!event.target.matches(inputSelector)) return;
    clearTimeout(timer);
    const { edits, problem } = collectEdits();
    feedback(edits.length || inFlight ? "正在保存…" : "", problem);
    if (edits.length) timer = setTimeout(flush, 240);
  });
  form.addEventListener("change", event => {
    if (event.target.matches(inputSelector)) flush();
  });
  form.addEventListener("keydown", event => {
    if (event.key !== "Enter" || !event.target.matches(inputSelector)) return;
    event.preventDefault();
    flush();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    flush();
  });
  window.addEventListener("pagehide", () => {
    if (hasChanges()) flush();
  });

  return {
    hasChanges,
    flush,
    syncValues(valueFor) {
      for (const input of form.querySelectorAll(inputSelector)) {
        const value = String(valueFor(input) ?? "");
        const saved = input.defaultValue;
        if (saved === value || (saved && value && Number(saved) === Number(value))) continue;
        const editing = isEdited(input);
        input.defaultValue = value;
        if (!editing) input.value = value;
      }
    },
    resetFeedback(message, problem) {
      clearTimeout(timer);
      feedback(message, problem);
    }
  };
}
