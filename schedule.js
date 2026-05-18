let scheduled = JSON.parse(localStorage.getItem("gp_schedule")) || [];
let schedFilter = "all";
let calYear, calMonth;

window.onload = function () {
  setDate();
  applyTheme();
  renderSchedule();
  const now = new Date();
  calYear = now.getFullYear(); calMonth = now.getMonth();
  document.getElementById("themeToggle").onclick = toggleTheme;
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("schedDate").value = today;
};

function setDate() {
  const opts = { weekday: "long", year: "numeric", month: "short", day: "numeric" };
  document.getElementById("currentDate").textContent = new Date().toLocaleDateString(undefined, opts);
}

// MOBILE SIDEBAR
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

// ADD SCHEDULED TASK
function addScheduled() {
  const title      = document.getElementById("schedTitle").value.trim();
  const type       = document.getElementById("schedType").value;
  const date       = document.getElementById("schedDate").value;
  const recurrence = document.getElementById("schedRecurrence").value;
  const assignee   = document.getElementById("schedAssignee").value.trim();
  const priority   = document.getElementById("schedPriority").value;
  const desc       = document.getElementById("schedDesc").value.trim();

  if (!title || !date) { showToast("Title and date are required"); return; }

  scheduled.push({ title, type, date, recurrence, assignee, priority, desc, completed: false, created: Date.now(), id: Date.now() });
  saveSchedule();
  renderSchedule();
  renderCalendar();

  document.getElementById("schedTitle").value    = "";
  document.getElementById("schedAssignee").value = "";
  document.getElementById("schedDesc").value     = "";
  showToast("Task scheduled 📅");
}

function toggleScheduled(id) {
  const item = scheduled.find(s => s.id === id);
  if (item) { item.completed = !item.completed; saveSchedule(); renderSchedule(); renderCalendar(); }
}

function deleteScheduled(id) {
  scheduled = scheduled.filter(s => s.id !== id);
  saveSchedule(); renderSchedule(); renderCalendar();
  showToast("Scheduled task removed");
}

function filterSchedule(f, btn) {
  schedFilter = f;
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderSchedule();
}

function setView(v, btn) {
  document.querySelectorAll("#listView,#calendarView").forEach(el => el.style.display = "none");
  document.querySelectorAll(".filter-btn[onclick*='setView']").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  if (v === "list") {
    document.getElementById("listView").style.display = "block";
  } else {
    document.getElementById("calendarView").style.display = "block";
    renderCalendar();
  }
}

function renderSchedule() {
  const today = new Date(); today.setHours(0,0,0,0);
  const in7   = new Date(today); in7.setDate(today.getDate() + 7);

  let list = scheduled;
  if (schedFilter === "upcoming")  list = scheduled.filter(s => { const d = new Date(s.date); return !s.completed && d >= today && d <= in7; });
  if (schedFilter === "overdue")   list = scheduled.filter(s => !s.completed && new Date(s.date) < today);
  if (schedFilter === "completed") list = scheduled.filter(s => s.completed);

  const container = document.getElementById("scheduleList");
  container.innerHTML = "";

  if (list.length === 0) {
    container.innerHTML = `<div class="card"><p class="empty-state">No tasks found</p></div>`;
  } else {
    list.forEach(item => {
      const d       = new Date(item.date + "T00:00:00");
      const overdue = !item.completed && d < today;
      const upcoming = !item.completed && d >= today && d <= in7;
      const formatted = d.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });

      const div = document.createElement("div");
      div.className = `sched-card ${item.completed ? "completed" : ""} ${overdue ? "overdue" : ""} ${upcoming ? "upcoming" : ""}`;
      div.innerHTML = `
        <div class="sched-left">
          <span class="check-circle ${item.completed ? "checked" : ""}" onclick="toggleScheduled(${item.id})">
            ${item.completed ? "✓" : ""}
          </span>
          <div class="sched-info">
            <div class="sched-title">${escapeHtml(item.title)}</div>
            <div class="sched-meta">
              <span class="dept-tag">${escapeHtml(item.type)}</span>
              <span class="priority-tag tag-${item.priority}">${item.priority}</span>
              ${item.recurrence !== "none" ? `<span class="dept-tag">🔁 ${item.recurrence}</span>` : ""}
              ${item.assignee ? `<span class="item-meta">👤 ${escapeHtml(item.assignee)}</span>` : ""}
            </div>
            ${item.desc ? `<div class="sched-desc">${escapeHtml(item.desc)}</div>` : ""}
          </div>
        </div>
        <div class="sched-right">
          <span class="sched-date ${overdue ? "overdue-text" : ""}">
            ${overdue ? "⚠ OVERDUE · " : ""}${formatted}
          </span>
          <button class="delete-btn" onclick="deleteScheduled(${item.id})">✕</button>
        </div>
      `;
      container.appendChild(div);
    });
  }

  // Update stats
  const totalSched    = scheduled.length;
  const doneSched     = scheduled.filter(s => s.completed).length;
  const upcomingSched = scheduled.filter(s => { const d = new Date(s.date); return !s.completed && d >= today && d <= in7; }).length;
  const overdueSched  = scheduled.filter(s => !s.completed && new Date(s.date) < today).length;

  document.getElementById("sched-total").textContent    = totalSched;
  document.getElementById("sched-done").textContent     = doneSched;
  document.getElementById("sched-upcoming").textContent = upcomingSched;
  document.getElementById("sched-overdue").textContent  = overdueSched;
}

// ===================== CALENDAR =====================
function renderCalendar() {
  const grid  = document.getElementById("calGrid");
  const label = document.getElementById("calMonthLabel");
  grid.innerHTML = "";
  const d = new Date(calYear, calMonth, 1);
  label.textContent = d.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const dayNames = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  dayNames.forEach(day => {
    const h = document.createElement("div");
    h.className = "cal-header-cell";
    h.textContent = day;
    grid.appendChild(h);
  });

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  for (let i = 0; i < firstDay; i++) {
    const blank = document.createElement("div");
    blank.className = "cal-cell empty";
    grid.appendChild(blank);
  }

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const today = new Date().toISOString().split("T")[0];

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement("div");
    cell.className = "cal-cell";
    const dateStr = `${calYear}-${String(calMonth+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    if (dateStr === today) cell.classList.add("today");

    const dayItems = scheduled.filter(s => s.date === dateStr);

    cell.innerHTML = `<span class="cal-day">${day}</span>`;
    dayItems.slice(0, 3).forEach(item => {
      const dot = document.createElement("div");
      dot.className = `cal-event priority-dot-${item.priority} ${item.completed ? "cal-done" : ""}`;
      dot.textContent = item.title.length > 14 ? item.title.slice(0,14) + "…" : item.title;
      dot.title = item.title;
      cell.appendChild(dot);
    });
    if (dayItems.length > 3) {
      const more = document.createElement("div");
      more.className = "cal-more";
      more.textContent = `+${dayItems.length - 3} more`;
      cell.appendChild(more);
    }
    grid.appendChild(cell);
  }
}

function prevMonth() { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderCalendar(); }
function nextMonth() { calMonth++; if (calMonth > 11) { calMonth = 0;  calYear++; } renderCalendar(); }

function saveSchedule() { localStorage.setItem("gp_schedule", JSON.stringify(scheduled)); }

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
