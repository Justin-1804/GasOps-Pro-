// ===================== STATE =====================
let tasks   = JSON.parse(localStorage.getItem("gp_tasks"))   || [];
let habits  = JSON.parse(localStorage.getItem("gp_habits"))  || [];
let notes   = JSON.parse(localStorage.getItem("gp_notes"))   || [];
let alerts  = JSON.parse(localStorage.getItem("gp_alerts"))  || [];
let readings = JSON.parse(localStorage.getItem("gp_readings")) || { gas: null, pressure: null, temp: null };
let currentFilter = "all";

// ===================== INIT =====================
window.onload = function () {
  setDate();
  resetHabitsDaily();
  renderTasks();
  renderHabits();
  renderNotes();
  renderAlerts();
  loadReadings();
  updateProgress();
  updateDashboardSummary();
  applyTheme();

  document.getElementById("taskInput").addEventListener("keypress",  e => { if (e.key === "Enter") addTask(); });
  document.getElementById("habitInput").addEventListener("keypress", e => { if (e.key === "Enter") addHabit(); });
  document.getElementById("alertInput").addEventListener("keypress", e => { if (e.key === "Enter") addAlert(); });
  document.getElementById("noteInput").addEventListener("input", updateCharCount);
  document.getElementById("themeToggle").onclick = toggleTheme;
};

// ===================== MOBILE SIDEBAR =====================
function openSidebar() {
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("sidebarOverlay").classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("active");
  document.body.style.overflow = "";
}

// ===================== NAVIGATION =====================
const sectionMeta = {
  dashboard: ["Dashboard",     "Gas Plant Operations Overview"],
  tasks:     ["Work Orders",   "Track and manage plant work orders"],
  safety:    ["Safety Checks", "Daily safety verification procedures"],
  notes:     ["Shift Log",     "Operational log and handover entries"],
};

function switchSection(name, el) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById("section-" + name).classList.add("active");
  el.classList.add("active");
  document.getElementById("sectionTitle").textContent = sectionMeta[name][0];
  document.getElementById("sectionSub").textContent   = sectionMeta[name][1];
  closeSidebar(); // auto-close on mobile after navigation
}

function setDate() {
  const opts = { weekday: "long", year: "numeric", month: "short", day: "numeric" };
  document.getElementById("currentDate").textContent = new Date().toLocaleDateString(undefined, opts);
}

// ===================== KPI READINGS =====================
function updateReadings() {
  const gas  = document.getElementById("inputGas").value.trim();
  const pres = document.getElementById("inputPressure").value.trim();
  const temp = document.getElementById("inputTemp").value.trim();
  if (!gas && !pres && !temp) { showToast("Enter at least one reading"); return; }

  if (gas)  readings.gas      = gas;
  if (pres) readings.pressure = pres;
  if (temp) readings.temp     = temp;

  // Save to history
  let history = JSON.parse(localStorage.getItem("gp_readings_history")) || [];
  history.unshift({
    gas: gas || readings.gas,
    pressure: pres || readings.pressure,
    temp: temp || readings.temp,
    timestamp: Date.now()
  });
  if (history.length > 100) history = history.slice(0, 100);
  localStorage.setItem("gp_readings_history", JSON.stringify(history));
  localStorage.setItem("gp_readings", JSON.stringify(readings));

  loadReadings();
  document.getElementById("inputGas").value = "";
  document.getElementById("inputPressure").value = "";
  document.getElementById("inputTemp").value = "";
  showToast("Readings saved ✓");
}

function loadReadings() {
  document.getElementById("kpiGas").textContent      = readings.gas      ? readings.gas + " MCF"  : "—";
  document.getElementById("kpiPressure").textContent = readings.pressure ? readings.pressure + " PSI" : "—";
  document.getElementById("kpiTemp").textContent     = readings.temp     ? readings.temp + " °C"  : "—";
}

// ===================== ALERTS =====================
function addAlert() {
  const input = document.getElementById("alertInput");
  const text  = input.value.trim();
  if (!text) return;
  alerts.unshift({ text, created: Date.now(), resolved: false });
  saveAlerts();
  renderAlerts();
  input.value = "";
  showToast("Alert logged 🚨");
}

function resolveAlert(index) {
  alerts[index].resolved = true;
  saveAlerts();
  renderAlerts();
  showToast("Alert resolved ✓");
}

function deleteAlert(index) {
  alerts.splice(index, 1);
  saveAlerts();
  renderAlerts();
}

function renderAlerts() {
  const panel = document.getElementById("alertPanel");
  const list  = document.getElementById("alertList");
  const active = alerts.filter(a => !a.resolved);
  const count  = active.length;

  document.getElementById("kpiAlerts").textContent = count;
  document.getElementById("kpiAlertCard").classList.toggle("kpi-alert-active", count > 0);

  if (count === 0) {
    panel.innerHTML = "<p class='empty-state'>✅ No active alerts</p>";
  } else {
    panel.innerHTML = `<p class="alert-summary">⚠ <strong>${count}</strong> unresolved alert${count !== 1 ? "s" : ""}</p>`;
  }

  list.innerHTML = "";
  alerts.forEach((alert, i) => {
    if (alert.resolved) return;
    const li = document.createElement("li");
    li.className = "item-row alert-item";
    const t = new Date(alert.created).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    li.innerHTML = `
      <div class="item-left">
        <span class="alert-dot-sm"></span>
        <div>
          <span class="item-text">${escapeHtml(alert.text)}</span>
          <span class="item-meta">${t}</span>
        </div>
      </div>
      <div class="item-actions">
        <button class="btn-resolve" onclick="resolveAlert(${i})">✓ Resolve</button>
        <button class="delete-btn" onclick="deleteAlert(${i})">✕</button>
      </div>
    `;
    list.appendChild(li);
  });
}

function saveAlerts() { localStorage.setItem("gp_alerts", JSON.stringify(alerts)); }

// ===================== TASKS / WORK ORDERS =====================
function addTask() {
  const input    = document.getElementById("taskInput");
  const priority = document.getElementById("taskPriority").value;
  const dept     = document.getElementById("taskDept").value;
  const text     = input.value.trim();
  if (!text) return;

  tasks.push({ text, completed: false, priority, dept, created: Date.now() });
  saveTasks();
  renderTasks();
  updateDashboardSummary();
  updateProgress();
  input.value = "";
  showToast("Work order added ✓");
}

function renderTasks() {
  const list = document.getElementById("taskList");
  list.innerHTML = "";
  let filtered = tasks;
  if (currentFilter === "pending")   filtered = tasks.filter(t => !t.completed);
  if (currentFilter === "completed") filtered = tasks.filter(t =>  t.completed);
  if (currentFilter === "critical")  filtered = tasks.filter(t =>  t.priority === "critical");

  if (filtered.length === 0) {
    list.innerHTML = `<li class="empty-state">${currentFilter === "completed" ? "No completed orders yet" : "No work orders found"}</li>`;
    updateTaskStats();
    return;
  }

  filtered.forEach(task => {
    const realIdx = tasks.indexOf(task);
    const li = document.createElement("li");
    li.className = `item-row task-item priority-${task.priority} ${task.completed ? "completed" : ""}`;
    const t = new Date(task.created).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    li.innerHTML = `
      <div class="item-left" onclick="toggleTask(${realIdx})">
        <span class="check-circle ${task.completed ? "checked" : ""}">
          ${task.completed ? "✓" : ""}
        </span>
        <div>
          <span class="item-text">${escapeHtml(task.text)}</span>
          <span class="item-meta">
            <span class="dept-tag">${escapeHtml(task.dept || "")}</span>
            <span class="priority-tag tag-${task.priority}">${task.priority}</span>
            <span class="time-tag">${t}</span>
          </span>
        </div>
      </div>
      <button class="delete-btn" onclick="deleteTask(${realIdx})">✕</button>
    `;
    list.appendChild(li);
  });
  updateTaskStats();
}

function toggleTask(i) {
  tasks[i].completed = !tasks[i].completed;
  saveTasks(); renderTasks(); updateDashboardSummary(); updateProgress();
}

function deleteTask(i) {
  tasks.splice(i, 1);
  saveTasks(); renderTasks(); updateDashboardSummary(); updateProgress();
  showToast("Work order removed");
}

function filterTasks(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderTasks();
}

function saveTasks() { localStorage.setItem("gp_tasks", JSON.stringify(tasks)); }

function updateTaskStats() {
  const done    = tasks.filter(t => t.completed).length;
  const total   = tasks.length;
  const pending = total - done;
  document.getElementById("totalTasks").textContent   = total;
  document.getElementById("doneTasks").textContent    = done;
  document.getElementById("pendingTasks").textContent = pending;
  const badge = document.getElementById("navTaskBadge");
  badge.textContent     = pending;
  badge.style.display   = pending > 0 ? "inline-flex" : "none";
}

// ===================== SAFETY CHECKS =====================
function addHabit() {
  const input = document.getElementById("habitInput");
  const cat   = document.getElementById("habitCategory").value;
  const text  = input.value.trim();
  if (!text) return;
  habits.push({ text, cat, completed: false, streak: 0, lastCompleted: null });
  saveHabits(); renderHabits(); updateDashboardSummary(); updateProgress();
  input.value = "";
  showToast("Safety check added ⚠");
}

function renderHabits() {
  const list = document.getElementById("habitList");
  list.innerHTML = "";
  if (habits.length === 0) {
    list.innerHTML = `<li class="empty-state">No safety checks defined yet</li>`;
    updateHabitStats(); return;
  }
  habits.forEach((h, i) => {
    const li = document.createElement("li");
    li.className = `item-row habit-item ${h.completed ? "completed" : ""}`;
    li.innerHTML = `
      <div class="item-left" onclick="toggleHabit(${i})">
        <span class="check-circle ${h.completed ? "checked" : ""}">
          ${h.completed ? "✓" : ""}
        </span>
        <div>
          <span class="item-text">${escapeHtml(h.text)}</span>
          <span class="item-meta">
            <span class="dept-tag">${escapeHtml(h.cat || "")}</span>
            <span class="streak-badge">🔥 ${h.streak} day streak</span>
          </span>
        </div>
      </div>
      <button class="delete-btn" onclick="deleteHabit(${i})">✕</button>
    `;
    list.appendChild(li);
  });
  updateHabitStats();
}

function toggleHabit(i) {
  const h = habits[i];
  if (!h.completed) {
    h.completed = true;
    h.streak    = (h.lastCompleted === getYesterdayDate()) ? h.streak + 1 : 1;
    h.lastCompleted = getTodayDate();
    showToast("Safety check verified ✓");
  } else {
    h.completed = false;
  }
  saveHabits(); renderHabits(); updateDashboardSummary(); updateProgress();
}

function deleteHabit(i) {
  habits.splice(i, 1);
  saveHabits(); renderHabits(); updateDashboardSummary(); updateProgress();
  showToast("Check removed");
}

function saveHabits() { localStorage.setItem("gp_habits", JSON.stringify(habits)); }

function resetHabitsDaily() {
  const today = getTodayDate();
  habits.forEach(h => { if (h.lastCompleted !== today) h.completed = false; });
  saveHabits();
}

function updateHabitStats() {
  const done  = habits.filter(h => h.completed).length;
  const total = habits.length;
  const best  = habits.reduce((m, h) => Math.max(m, h.streak), 0);
  document.getElementById("totalHabits").textContent = total;
  document.getElementById("doneHabits").textContent  = done;
  document.getElementById("bestStreak").textContent  = best;
  const badge = document.getElementById("navSafetyBadge");
  const due   = total - done;
  badge.textContent   = due;
  badge.style.display = due > 0 ? "inline-flex" : "none";
}

// ===================== SHIFT LOG / NOTES =====================
function addNote() {
  const titleEl = document.getElementById("noteTitleInput");
  const bodyEl  = document.getElementById("noteInput");
  const catEl   = document.getElementById("noteCategory");
  const title   = titleEl.value.trim();
  const body    = bodyEl.value.trim();
  if (!body) { showToast("Log entry cannot be empty"); return; }

  notes.unshift({ title: title || "Untitled Entry", body, cat: catEl.value, created: Date.now() });
  saveNotes(); renderNotes();
  titleEl.value = ""; bodyEl.value = ""; updateCharCount();
  showToast("Log entry saved 📋");
}

function renderNotes() {
  const container = document.getElementById("noteList");
  container.innerHTML = "";
  const badge = document.getElementById("navNotesBadge");
  badge.textContent   = notes.length;
  badge.style.display = notes.length > 0 ? "inline-flex" : "none";

  if (notes.length === 0) {
    container.innerHTML = `<p class="empty-state" style="grid-column:1/-1">No log entries yet</p>`;
    return;
  }
  notes.forEach((note, i) => {
    const div  = document.createElement("div");
    div.className = "note-card";
    const date = new Date(note.created).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    div.innerHTML = `
      <div class="note-card-header">
        <div>
          <h3>${escapeHtml(note.title)}</h3>
          <span class="dept-tag" style="margin-top:4px;display:inline-block">${escapeHtml(note.cat || "")}</span>
        </div>
        <button class="delete-btn" onclick="deleteNote(${i})">✕</button>
      </div>
      <p class="note-body">${escapeHtml(note.body)}</p>
      <span class="note-date">${date}</span>
    `;
    container.appendChild(div);
  });
  updateDashboardSummary();
}

function deleteNote(i) {
  notes.splice(i, 1);
  saveNotes(); renderNotes();
  showToast("Log entry deleted");
}

function saveNotes()  { localStorage.setItem("gp_notes",  JSON.stringify(notes)); }

function updateCharCount() {
  const val = document.getElementById("noteInput").value;
  document.getElementById("charCount").textContent = `${val.length} character${val.length !== 1 ? "s" : ""}`;
}

// ===================== DASHBOARD SUMMARY =====================
function updateDashboardSummary() {
  const tOpen = tasks.filter(t => !t.completed).length;
  const tDone = tasks.filter(t =>  t.completed).length;
  const sDue  = habits.filter(h => !h.completed).length;
  const sDone = habits.filter(h =>  h.completed).length;

  document.getElementById("sumOpen").textContent      = tOpen;
  document.getElementById("sumDone").textContent      = tDone;
  document.getElementById("sumSafetyDue").textContent  = sDue;
  document.getElementById("sumSafetyDone").textContent = sDone;
  document.getElementById("sumLogs").textContent       = notes.length;
}

// ===================== PROGRESS =====================
function updateProgress() {
  const done  = tasks.filter(t => t.completed).length + habits.filter(h => h.completed).length;
  const total = tasks.length + habits.length;
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0;
  document.getElementById("progressPct").textContent = pct + "%";
  document.getElementById("progressBar").style.width  = pct + "%";
}

// ===================== THEME =====================
function toggleTheme() {
  const dark = document.body.classList.toggle("dark-mode");
  localStorage.setItem("gp_theme", dark ? "dark" : "light");
  document.getElementById("themeIcon").textContent = dark ? "☀️" : "🌙";
}

function applyTheme() {
  if (localStorage.getItem("gp_theme") === "dark") {
    document.body.classList.add("dark-mode");
    document.getElementById("themeIcon").textContent = "☀️";
  }
}

// ===================== TOAST =====================
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove("show"), 2600);
}

// ===================== HELPERS =====================
function getTodayDate()     { return new Date().toISOString().split("T")[0]; }
function getYesterdayDate() { const d = new Date(); d.setDate(d.getDate()-1); return d.toISOString().split("T")[0]; }
function escapeHtml(s = "")  { return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
