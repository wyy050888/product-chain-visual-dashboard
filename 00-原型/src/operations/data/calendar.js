
const workCalendarTypes = { work: "工作日", rest: "休息日" };
const workCalendarDefaultHolidays = new Set(["01-01", "05-01", "09-10"]);
const workCalendarDatabaseName = "dashboard-work-calendar-v1";
const workCalendarChangedEvent = "dashboard:work-calendar-changed";
const workCalendarImportModule = "工作日历";
const workCalendarImportKeyPrefix = "import:";
let workCalendarImportRecords = [];
let workCalendarOverrides = {};
let workCalendarDatabase;
let workCalendarReadVersion = 0;

function workCalendarDefaultType(date) {
  const weekday = new Date(date + "T00:00:00Z").getUTCDay();
  return weekday === 0 || weekday === 6 || workCalendarDefaultHolidays.has(date.slice(5)) ? "rest" : "work";
}

function workCalendarType(date, overrides = workCalendarOverrides) {
  return overrides[date] ?? workCalendarDefaultType(date);
}

function cleanWorkCalendarOverrides(value) {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([date, type]) =>
    /^[1-9]\d{3}-/.test(date) && riskValidDate(date) && (type === "work" || type === "rest")
  ));
}

function applyWorkCalendarOverrides(value) {
  const next = cleanWorkCalendarOverrides(value);
  const previous = workCalendarOverrides;
  const keys = Object.keys(next);
  workCalendarOverrides = next;
  if (keys.length !== Object.keys(previous).length || keys.some(date => next[date] !== previous[date])) {
    document.dispatchEvent(new Event(workCalendarChangedEvent));
  }
}

function openWorkCalendarDatabase() {
  workCalendarDatabase ||= openProcurementSettingsDatabase(workCalendarDatabaseName, "settings").catch(error => {
    workCalendarDatabase = null;
    throw error;
  });
  return workCalendarDatabase;
}

async function readWorkCalendar() {
  const version = ++workCalendarReadVersion;
  const database = await openWorkCalendarDatabase();
  const record = await new Promise((resolve, reject) => {
    const request = database.transaction("settings").objectStore("settings").get("dates");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  if (version === workCalendarReadVersion) applyWorkCalendarOverrides(record);
}

let workCalendarChannel;
try {
  workCalendarChannel = new BroadcastChannel(workCalendarDatabaseName);
  workCalendarChannel.addEventListener("message", () => readWorkCalendar().catch(() => {}));
} catch {}

