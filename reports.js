let maintEntries   = JSON.parse(localStorage.getItem("gp_maint"))    || [];
let safetyEntries  = JSON.parse(localStorage.getItem("gp_safety_rpt")) || [];
let incidents      = JSON.parse(localStorage.getItem("gp_incidents")) || [];

window.onload = function () {
  setDate();
  applyTheme();
  loadSummary();
  renderMaint();
  renderSafetyReport();
  renderReadingsHistory();
  renderIncidents();
  document.getElementById("themeToggle").onclick = toggleTheme;

  // Set default dates
  const today = new Date().toISOString().split("T")[0];
  ["maint-date","safe-date","inc-date"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today;
  });
};

function setDate() {
  const opts = { weekday: "long", year: "numeric", month: "short", day: "numeric" };
  const el = document.getElementById("currentDate");
  if (el) el.textContent = new Date().toLocaleDateString(undefined, opts);
}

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

// ===================== REPORT TABS =====================
function switchReport(name, btn) {
  document.querySelectorAll(".report-section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".rtab").forEach(b => b.classList.remove("active"));
  document.getElementById("report-" + name).classList.add("active");
  btn.classList.add("active");
  if (name === "summary")  loadSummary();
  if (name === "readings") renderReadingsHistory();
  if (name === "safety")   renderSafetyReport();
}

// ===================== SHIFT SUMMARY =====================
function loadSummary() {
  const tasks   = JSON.parse(localStorage.getItem("gp_tasks"))   || [];
  const habits  = JSON.parse(localStorage.getItem("gp_habits"))  || [];
  const notes   = JSON.parse(localStorage.getItem("gp_notes"))   || [];
  const readings = JSON.parse(localStorage.getItem("gp_readings")) || {};

  const opts = { weekday: "long", year: "numeric", month: "short", day: "numeric" };
  document.getElementById("rptDate").textContent     = new Date().toLocaleDateString(undefined, opts);
  document.getElementById("rptGas").textContent      = readings.gas      ? readings.gas + " MCF"  : "Not logged";
  document.getElementById("rptPressure").textContent = readings.pressure ? readings.pressure + " PSI" : "Not logged";
  document.getElementById("rptTemp").textContent     = readings.temp     ? readings.temp + " °C"  : "Not logged";

  // Determine shift
  const h = new Date().getHours();
  document.getElementById("rptShift").textContent = h >= 6 && h < 14 ? "Day Shift (06:00–14:00)" :
                                                     h >= 14 && h < 22 ? "Afternoon Shift (14:00–22:00)" :
                                                     "Night Shift (22:00–06:00)";

  // Tasks
  const tList = document.getElementById("rptTaskList");
  tList.innerHTML = tasks.length === 0 ? "<p class='empty-state'>No work orders logged</p>" : "";
  tasks.forEach(t => {
    const row = document.createElement("div");
    row.className = "rpt-row";
    row.innerHTML = `
      <span class="check-circle ${t.completed ? "checked" : ""}" style="width:18px;height:18px;font-size:10px;flex-shrink:0">${t.completed ? "✓" : ""}</span>
      <span style="flex:1">${escapeHtml(t.text)}</span>
      <span class="priority-tag tag-${t.priority}">${t.priority}</span>
      <span class="dept-tag">${escapeHtml(t.dept || "")}</span>
    `;
    tList.appendChild(row);
  });

  // Safety
  const sList = document.getElementById("rptSafetyList");
  sList.innerHTML = habits.length === 0 ? "<p class='empty-state'>No safety checks defined</p>" : "";
  habits.forEach(h => {
    const row = document.createElement("div");
    row.className = "rpt-row";
    row.innerHTML = `
      <span class="check-circle ${h.completed ? "checked" : ""}" style="width:18px;height:18px;font-size:10px;flex-shrink:0">${h.completed ? "✓" : ""}</span>
      <span style="flex:1">${escapeHtml(h.text)}</span>
      <span class="dept-tag">${escapeHtml(h.cat || "")}</span>
      <span class="streak-badge">🔥 ${h.streak}</span>
    `;
    sList.appendChild(row);
  });

  // Notes
  const nList = document.getElementById("rptNoteList");
  nList.innerHTML = notes.length === 0 ? "<p class='empty-state'>No log entries today</p>" : "";
  notes.forEach(n => {
    const div = document.createElement("div");
    div.className = "rpt-note";
    const d = new Date(n.created).toLocaleString(undefined, { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" });
    div.innerHTML = `
      <div class="rpt-note-title">${escapeHtml(n.title)} <span class="dept-tag">${escapeHtml(n.cat||"")}</span> <span class="note-date">${d}</span></div>
      <div class="rpt-note-body">${escapeHtml(n.body)}</div>
    `;
    nList.appendChild(div);
  });
}

// ===================== MAINTENANCE LOG =====================
function addMaintEntry() {
  const equip  = document.getElementById("maint-equip").value.trim();
  const type   = document.getElementById("maint-type").value;
  const date   = document.getElementById("maint-date").value;
  const tech   = document.getElementById("maint-tech").value.trim();
  const status = document.getElementById("maint-status").value;
  const desc   = document.getElementById("maint-desc").value.trim();
  if (!equip || !desc) { showToast("Equipment and description required"); return; }

  maintEntries.unshift({ equip, type, date, tech, status, desc, created: Date.now(), id: Date.now() });
  localStorage.setItem("gp_maint", JSON.stringify(maintEntries));
  renderMaint();

  ["maint-equip","maint-tech","maint-desc"].forEach(id => document.getElementById(id).value = "");
  showToast("Maintenance entry added ✓");
}

function deleteMaint(id) {
  maintEntries = maintEntries.filter(m => m.id !== id);
  localStorage.setItem("gp_maint", JSON.stringify(maintEntries));
  renderMaint();
}

function renderMaint() {
  const list = document.getElementById("maintList");
  if (!list) return;
  list.innerHTML = "";
  if (maintEntries.length === 0) {
    list.innerHTML = `<div class="card"><p class="empty-state">No maintenance entries yet</p></div>`;
    return;
  }
  maintEntries.forEach(m => {
    const div = document.createElement("div");
    div.className = `sched-card ${m.status === "Completed" ? "completed" : ""}`;
    const statusColor = m.status === "Completed" ? "ok-text" : m.status === "Deferred" ? "warn-text" : "";
    div.innerHTML = `
      <div class="sched-left">
        <div class="sched-info">
          <div class="sched-title">${escapeHtml(m.equip)}</div>
          <div class="sched-meta">
            <span class="dept-tag">${escapeHtml(m.type)}</span>
            ${m.tech ? `<span class="item-meta">👤 ${escapeHtml(m.tech)}</span>` : ""}
            <span class="${statusColor}" style="font-size:12px;font-weight:600">${escapeHtml(m.status)}</span>
          </div>
          <div class="sched-desc">${escapeHtml(m.desc)}</div>
        </div>
      </div>
      <div class="sched-right">
        <span class="sched-date">${m.date || "—"}</span>
        <button class="delete-btn" onclick="deleteMaint(${m.id})">✕</button>
      </div>
    `;
    list.appendChild(div);
  });
}

// ===================== SAFETY REPORT =====================
function addSafetyEntry() {
  const title  = document.getElementById("safe-title").value.trim();
  const type   = document.getElementById("safe-type").value;
  const date   = document.getElementById("safe-date").value;
  const desc   = document.getElementById("safe-desc").value.trim();
  const action = document.getElementById("safe-action").value.trim();
  if (!title || !desc) { showToast("Title and description required"); return; }

  safetyEntries.unshift({ title, type, date, desc, action, created: Date.now(), id: Date.now() });
  localStorage.setItem("gp_safety_rpt", JSON.stringify(safetyEntries));
  renderSafetyReport();
  ["safe-title","safe-desc","safe-action"].forEach(id => document.getElementById(id).value = "");
  showToast("Safety entry logged ✓");
}

function deleteSafetyEntry(id) {
  safetyEntries = safetyEntries.filter(s => s.id !== id);
  localStorage.setItem("gp_safety_rpt", JSON.stringify(safetyEntries));
  renderSafetyReport();
}

function renderSafetyReport() {
  const habits  = JSON.parse(localStorage.getItem("gp_habits")) || [];
  const done    = habits.filter(h => h.completed).length;
  const pending = habits.filter(h => !h.completed).length;
  const el1 = document.getElementById("safe-checks-done");
  const el2 = document.getElementById("safe-checks-pending");
  const el3 = document.getElementById("safe-incidents");
  if (el1) el1.textContent = done;
  if (el2) el2.textContent = pending;
  if (el3) el3.textContent = safetyEntries.length;

  const list = document.getElementById("safetyReportList");
  if (!list) return;
  list.innerHTML = "";
  if (safetyEntries.length === 0) {
    list.innerHTML = `<div class="card"><p class="empty-state">No safety observations logged</p></div>`;
    return;
  }
  safetyEntries.forEach(s => {
    const div = document.createElement("div");
    div.className = "sched-card";
    div.innerHTML = `
      <div class="sched-left">
        <div class="sched-info">
          <div class="sched-title">${escapeHtml(s.title)}</div>
          <div class="sched-meta">
            <span class="dept-tag">${escapeHtml(s.type)}</span>
          </div>
          <div class="sched-desc">${escapeHtml(s.desc)}</div>
          ${s.action ? `<div class="sched-desc" style="color:var(--warning)">⚡ Action: ${escapeHtml(s.action)}</div>` : ""}
        </div>
      </div>
      <div class="sched-right">
        <span class="sched-date">${s.date || "—"}</span>
        <button class="delete-btn" onclick="deleteSafetyEntry(${s.id})">✕</button>
      </div>
    `;
    list.appendChild(div);
  });
}

// ===================== READINGS HISTORY =====================
function renderReadingsHistory() {
  const history = JSON.parse(localStorage.getItem("gp_readings_history")) || [];
  const container = document.getElementById("readingsHistory");
  if (!container) return;
  container.innerHTML = "";
  if (history.length === 0) {
    container.innerHTML = `<p class='empty-state'>No readings saved yet. Log readings from the Dashboard.</p>`;
    return;
  }
  const table = document.createElement("table");
  table.className = "rpt-table";
  table.innerHTML = `
    <thead><tr>
      <th>Date / Time</th><th>Gas Output (MCF)</th><th>Pressure (PSI)</th><th>Temp (°C)</th>
    </tr></thead>
    <tbody id="readingsTableBody"></tbody>
  `;
  container.appendChild(table);
  const body = document.getElementById("readingsTableBody");
  history.forEach(r => {
    const tr = document.createElement("tr");
    const d  = new Date(r.timestamp).toLocaleString(undefined, { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" });
    tr.innerHTML = `<td>${d}</td><td>${r.gas || "—"}</td><td>${r.pressure || "—"}</td><td>${r.temp || "—"}</td>`;
    body.appendChild(tr);
  });
}

// ===================== INCIDENT REGISTER =====================
function addIncident() {
  const title      = document.getElementById("inc-title").value.trim();
  const severity   = document.getElementById("inc-severity").value;
  const date       = document.getElementById("inc-date").value;
  const reporter   = document.getElementById("inc-reporter").value.trim();
  const desc       = document.getElementById("inc-desc").value.trim();
  const immediate  = document.getElementById("inc-immediate").value.trim();
  const corrective = document.getElementById("inc-corrective").value.trim();
  const status     = document.getElementById("inc-status").value;
  if (!title || !desc) { showToast("Title and description required"); return; }

  incidents.unshift({ title, severity, date, reporter, desc, immediate, corrective, status, created: Date.now(), id: Date.now() });
  localStorage.setItem("gp_incidents", JSON.stringify(incidents));
  renderIncidents();
  ["inc-title","inc-reporter","inc-desc","inc-immediate","inc-corrective"].forEach(id => document.getElementById(id).value = "");
  showToast("Incident registered ✓");
}

function deleteIncident(id) {
  incidents = incidents.filter(i => i.id !== id);
  localStorage.setItem("gp_incidents", JSON.stringify(incidents));
  renderIncidents();
}

function renderIncidents() {
  const list = document.getElementById("incidentList");
  if (!list) return;
  list.innerHTML = "";
  if (incidents.length === 0) {
    list.innerHTML = `<div class="card"><p class="empty-state">No incidents registered</p></div>`;
    return;
  }
  incidents.forEach(inc => {
    const div = document.createElement("div");
    div.className = `sched-card inc-${inc.severity}`;
    const statusColor = inc.status === "Closed" ? "ok-text" : inc.status === "Open" ? "warn-text" : "";
    div.innerHTML = `
      <div class="sched-left">
        <div class="sched-info">
          <div class="sched-title">${escapeHtml(inc.title)}</div>
          <div class="sched-meta">
            <span class="priority-tag tag-${inc.severity}">${inc.severity.toUpperCase()}</span>
            <span class="${statusColor}" style="font-size:12px;font-weight:600">${escapeHtml(inc.status)}</span>
            ${inc.reporter ? `<span class="item-meta">👤 ${escapeHtml(inc.reporter)}</span>` : ""}
          </div>
          <div class="sched-desc">${escapeHtml(inc.desc)}</div>
          ${inc.immediate  ? `<div class="sched-desc">⚡ Immediate: ${escapeHtml(inc.immediate)}</div>` : ""}
          ${inc.corrective ? `<div class="sched-desc">🔁 Corrective: ${escapeHtml(inc.corrective)}</div>` : ""}
        </div>
      </div>
      <div class="sched-right">
        <span class="sched-date">${inc.date || "—"}</span>
        <button class="delete-btn" onclick="deleteIncident(${inc.id})">✕</button>
      </div>
    `;
    list.appendChild(div);
  });
}

// ===================== EXPORT =====================
function exportReport(type) {
  let rows = [], filename = type + "_report.csv";

  if (type === "summary") {
    const tasks  = JSON.parse(localStorage.getItem("gp_tasks"))  || [];
    const habits = JSON.parse(localStorage.getItem("gp_habits")) || [];
    const notes  = JSON.parse(localStorage.getItem("gp_notes"))  || [];
    rows = [["Type","Description","Status","Priority/Category"]];
    tasks.forEach(t  => rows.push(["Work Order", t.text, t.completed ? "Done" : "Pending", t.priority]));
    habits.forEach(h => rows.push(["Safety Check", h.text, h.completed ? "Verified" : "Pending", h.cat]));
    notes.forEach(n  => rows.push(["Log Entry", n.title + ": " + n.body, n.cat, ""]));
  } else if (type === "maintenance") {
    rows = [["Equipment","Type","Date","Technician","Status","Description"]];
    maintEntries.forEach(m => rows.push([m.equip, m.type, m.date, m.tech, m.status, m.desc]));
  } else if (type === "safety") {
    rows = [["Title","Type","Date","Description","Action Required"]];
    safetyEntries.forEach(s => rows.push([s.title, s.type, s.date, s.desc, s.action]));
  } else if (type === "readings") {
    const hist = JSON.parse(localStorage.getItem("gp_readings_history")) || [];
    rows = [["Date/Time","Gas Output (MCF)","Pressure (PSI)","Temp (°C)"]];
    hist.forEach(r => {
      const d = new Date(r.timestamp).toLocaleString();
      rows.push([d, r.gas||"", r.pressure||"", r.temp||""]);
    });
  } else if (type === "incidents") {
    rows = [["Title","Severity","Date","Reporter","Status","Description","Immediate Action","Corrective Action"]];
    incidents.forEach(i => rows.push([i.title, i.severity, i.date, i.reporter, i.status, i.desc, i.immediate, i.corrective]));
  }

  const csv = rows.map(r => r.map(v => `"${String(v||"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
  showToast("Report exported ✓");
}

function printReport(type) {
  window.print();
}

// THEME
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
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove("show"), 2600);
}
function escapeHtml(s = "") { return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
