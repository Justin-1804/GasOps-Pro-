/* ================================================================
   GasOps Pro — Main Application Script
   Gas Processing Plant Operations Platform
   
   Modules:
   - DB       : localStorage-based data layer (swap for Firebase/SQL)
   - Auth     : User session management
   - UI       : Navigation, modals, toasts, theme
   - Charts   : Chart.js wrappers
   - Dashboard: KPIs and overview rendering
   - Compressors: Compressor monitoring
   - Loading  : Skid loading records
   - Shifts   : Shift management
   - Tasks    : Task & scheduling system
   - Reports  : Incident & report management
   - Logs     : Operations log
   - Manual   : SOP knowledge base
   ================================================================ */

'use strict';

// ================================================================
// DB — Local Storage data layer
// Replace with Firebase/MongoDB API calls in production
// ================================================================
const DB = {
  get: (key) => JSON.parse(localStorage.getItem('gasops_' + key) || 'null'),
  set: (key, val) => localStorage.setItem('gasops_' + key, JSON.stringify(val)),
  push: (key, item) => {
    const arr = DB.get(key) || [];
    arr.push(item);
    DB.set(key, arr);
    return item;
  },
  update: (key, id, patch) => {
    const arr = DB.get(key) || [];
    const idx = arr.findIndex(i => i.id === id);
    if (idx !== -1) { arr[idx] = { ...arr[idx], ...patch }; DB.set(key, arr); }
  },
  delete: (key, id) => {
    const arr = (DB.get(key) || []).filter(i => i.id !== id);
    DB.set(key, arr);
  },
  id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
};

// ================================================================
// SEED DATA — pre-populate on first load
// ================================================================
function seedData() {
  if (DB.get('seeded')) return;

  const now = Date.now();
  const h = (offset) => now - offset * 3600000;
  const fmt = (ts) => new Date(ts).toISOString();

  // User
  DB.set('user', { name: 'John Adeyemi', role: 'Administrator', shift: 'morning', initials: 'JA' });

  // Compressor readings — last 24h
  const compData = [];
  for (let i = 23; i >= 0; i--) {
    ['C1','C2','C3','C4'].forEach((c, ci) => {
      const base = [680,720,650,700][ci];
      const t    = [72,68,75,70][ci];
      compData.push({
        id: DB.id(), comp: c,
        timestamp: fmt(h(i)),
        suction: +(base * 0.15 + Math.random()*5).toFixed(1),
        discharge: +(base + Math.random()*20 - 10).toFixed(1),
        temp: +(t + Math.random()*6 - 3).toFixed(1),
        power: +(180 + Math.random()*30 - 15).toFixed(1),
        runtime: +(16 + Math.random()*8).toFixed(1),
        status: ci === 3 && i < 6 ? 'standby' : 'running',
        notes: ''
      });
    });
  }
  DB.set('compReadings', compData);

  // Compressor current state
  DB.set('compressors', [
    { id:'C1', name:'Compressor 1', model:'Ajax DPC-2800', location:'Train A', status:'running', runtime:4820, lubeTank:85, crankcase:78 },
    { id:'C2', name:'Compressor 2', model:'Ariel JGC/4',  location:'Train A', status:'running', runtime:3210, lubeTank:72, crankcase:65 },
    { id:'C3', name:'Compressor 3', model:'Ajax DPC-2800', location:'Train B', status:'running', runtime:5100, lubeTank:91, crankcase:82 },
    { id:'C4', name:'Compressor 4', model:'Caterpillar G3606', location:'Train B', status:'standby', runtime:2780, lubeTank:60, crankcase:55 },
  ]);

  // Loading records
  const loads = [];
  for (let d = 6; d >= 0; d--) {
    const date = new Date(now - d * 86400000);
    const count = 3 + Math.floor(Math.random()*3);
    for (let s = 0; s < count; s++) {
      loads.push({
        id: DB.id(),
        date: date.toISOString().split('T')[0],
        time: `${8 + s*2}:${Math.floor(Math.random()*60).toString().padStart(2,'0')}`,
        skid: `SKID-0${(s%4)+1}`,
        pressure: +(680 + Math.random()*80).toFixed(1),
        temp: +(55 + Math.random()*20).toFixed(1),
        volume: +(8 + Math.random()*6).toFixed(2),
        operator: ['Emeka Obi','Tunde Bello','Chidi Nwosu','Yusuf Garba'][s%4],
        shift: ['morning','afternoon','night'][Math.floor(s/2)%3],
        notes: ''
      });
    }
  }
  DB.set('loadings', loads);

  // Shifts
  DB.set('shifts', [
    { id:'S1', name:'Morning',   label:'Morning Shift',   time:'08:00–14:00', operator:'Emeka Obi',    supervisor:'Ayo Dada' },
    { id:'S2', name:'Afternoon', label:'Afternoon Shift', time:'14:00–21:00', operator:'Tunde Bello',  supervisor:'Kemi Adio' },
    { id:'S3', name:'Night',     label:'Night Shift',     time:'21:00–08:00', operator:'Chidi Nwosu',  supervisor:'Ayo Dada' },
  ]);

  // Handovers
  DB.set('handovers', [
    { id: DB.id(), timestamp: fmt(h(6)),  fromShift:'morning',   incoming:'Tunde Bello',
      condition:'All systems nominal. C4 on standby as per maintenance plan.',
      pending:'Check C4 lube tank before restart.',
      readings:'Gas: 4,820 MCF/d | Line P: 710 PSI | Sep Temp: 68°C', shift:'morning' },
    { id: DB.id(), timestamp: fmt(h(14)), fromShift:'afternoon', incoming:'Chidi Nwosu',
      condition:'Minor pressure fluctuation on C2 inlet — being monitored.',
      pending:'Follow up on C2 suction strainer. Report to supervisor.',
      readings:'Gas: 4,650 MCF/d | Line P: 695 PSI | Sep Temp: 71°C', shift:'afternoon' },
  ]);

  // Tasks
  const tomorrow = new Date(now + 86400000).toISOString().split('T')[0];
  const yesterday = new Date(now - 86400000).toISOString().split('T')[0];
  DB.set('tasks', [
    { id:DB.id(), title:'Replace C2 suction strainer',     category:'Maintenance', priority:'high',     assignee:'Emeka Obi',   due: tomorrow, status:'open',        desc:'Strainer showing 15% blockage.', created: fmt(h(2)) },
    { id:DB.id(), title:'Calibrate pressure transmitters', category:'Inspection',  priority:'medium',   assignee:'Tunde Bello', due: tomorrow, status:'in-progress', desc:'Annual calibration check.', created: fmt(h(4)) },
    { id:DB.id(), title:'Lube oil analysis — C1 & C3',     category:'Maintenance', priority:'medium',   assignee:'Yusuf Garba', due: yesterday, status:'open',       desc:'Send samples to lab.', created: fmt(h(24)) },
    { id:DB.id(), title:'Fire & gas detector quarterly test', category:'Safety',   priority:'critical', assignee:'Chidi Nwosu', due: tomorrow, status:'open',        desc:'Test all F&G detectors on Train A & B.', created: fmt(h(1)) },
    { id:DB.id(), title:'Update emergency shutdown procedure', category:'Safety',  priority:'low',      assignee:'Ayo Dada',    due: tomorrow, status:'done',        desc:'Review and sign off updated ESD doc.', created: fmt(h(48)) },
  ]);

  // Incidents
  DB.set('incidents', [
    { id:DB.id(), type:'emergency', severity:'high',   title:'High discharge temp on C2',       desc:'C2 discharge temperature exceeded 95°C. Tripped on high-temp alarm. Operator reduced load.', equip:'Compressor 2', action:'Reduced load, investigating cooler fouling.', timestamp: fmt(h(10)), operator:'Emeka Obi', shift:'morning' },
    { id:DB.id(), type:'technical', severity:'medium', title:'Pressure fluctuation — Train A',  desc:'Intermittent pressure drop observed between separator and slug catcher. Possible slugging.', equip:'Train A Pipeline', action:'Increased separator level control check.', timestamp: fmt(h(18)), operator:'Tunde Bello', shift:'afternoon' },
    { id:DB.id(), type:'technical', severity:'low',    title:'C4 lube oil level low',           desc:'Lube oil tank on C4 dropped to 60%. Topped up as per procedure.', equip:'Compressor 4', action:'Topped up lube oil. Scheduled oil analysis.', timestamp: fmt(h(30)), operator:'Chidi Nwosu', shift:'night' },
    { id:DB.id(), type:'maintenance', severity:'low',  title:'Routine inspection — SKID-02',    desc:'Weekly inspection of SKID-02 completed. All readings within normal range.', equip:'SKID-02', action:'No action required.', timestamp: fmt(h(36)), operator:'Yusuf Garba', shift:'morning' },
  ]);

  // Operations log
  const logEntries = [
    { cat:'Reading',   desc:'Compressor hourly readings logged', ref:'COMP-RDG' },
    { cat:'Handover',  desc:'Morning to afternoon shift handover completed', ref:'HO-001' },
    { cat:'Incident',  desc:'High temp alarm on C2 — investigated and resolved', ref:'INC-001' },
    { cat:'Loading',   desc:'SKID-01 loading completed — 9.4 MCF', ref:'LOAD-001' },
    { cat:'Task',      desc:'C2 suction strainer replacement assigned', ref:'TSK-001' },
  ];
  DB.set('opLog', logEntries.map((e, i) => ({
    id: DB.id(), ...e,
    timestamp: fmt(h(i * 3)),
    shift: ['morning','afternoon','night'][i % 3],
    operator: ['Emeka Obi','Tunde Bello','Chidi Nwosu','Yusuf Garba','Ayo Dada'][i]
  })));

  DB.set('seeded', true);
}

// ================================================================
// AUTH — User session
// ================================================================
const Auth = {
  login() {
    const name  = document.getElementById('loginName').value.trim() || 'Plant Operator';
    const role  = document.getElementById('loginRole').value;
    const shift = document.getElementById('loginShift').value;
    const initials = name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();
    DB.set('user', { name, role, shift, initials });
    Auth.apply();
    UI.closeModal('loginModal');
    UI.toast('Signed in as ' + name, 'ok');
  },
  apply() {
    const u = DB.get('user') || { name:'Plant Operator', role:'Operator', shift:'morning', initials:'PO' };
    document.getElementById('sidebarUserName').textContent = u.name;
    document.getElementById('sidebarUserRole').textContent = u.role;
    document.getElementById('sidebarUserRole').className   = 'role-' + u.role.toLowerCase();
    document.getElementById('sidebarAvatar').textContent   = u.initials;
    document.getElementById('loginName').value  = u.name;
    document.getElementById('loginRole').value  = u.role;
    document.getElementById('loginShift').value = u.shift;
  }
};

// ================================================================
// UI — Navigation, modals, toasts, theme, clock
// ================================================================
const UI = {
  currentPage: 'dashboard',

  navigate(page, el) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const pageEl = document.getElementById('page-' + page);
    if (pageEl) pageEl.classList.add('active');
    if (el) el.classList.add('active');
    else {
      document.querySelectorAll('.nav-item').forEach(n => {
        if (n.getAttribute('onclick') && n.getAttribute('onclick').includes("'" + page + "'")) n.classList.add('active');
      });
    }
    UI.currentPage = page;
    UI.closeSidebar();
    const titles = {
      dashboard:   ['Operations Dashboard',         'Real-time plant overview'],
      compressors: ['Compressor Monitoring',         'Individual unit performance & logs'],
      loading:     ['Skid Loading Operations',       'Record and track gas loading per skid'],
      shifts:      ['Shift Management',              'Daily shift assignments and handovers'],
      tasks:       ['Tasks & Maintenance Schedule',  'Assign, track and schedule work orders'],
      reports:     ['Reports & Incident Register',   'Emergency and technical reports'],
      logs:        ['Operations Log',                'Timestamped plant activity history'],
      manual:      ['Operations Manual',             'Standard Operating Procedures (SOPs)'],
    };
    if (titles[page]) {
      document.getElementById('pageTitle').textContent    = titles[page][0];
      document.getElementById('pageSubtitle').innerHTML   = titles[page][1] + ' — <span id="currentShiftLabel">' + UI.shiftLabel() + '</span>';
    }
    // Render page
    const renders = { dashboard: Dashboard.render, compressors: Compressors.render,
      loading: Loading.render, shifts: Shifts.render, tasks: Tasks.render,
      reports: () => Reports.switchTab('incidents'), logs: Logs.render, manual: Manual.render };
    if (renders[page]) renders[page]();
  },

  shiftLabel() {
    const h = new Date().getHours();
    if (h >= 8 && h < 14)  return 'Morning Shift';
    if (h >= 14 && h < 21) return 'Afternoon Shift';
    return 'Night Shift';
  },

  openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
  },
  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('active');
    document.body.style.overflow = '';
  },

  showModal(id) { document.getElementById(id).classList.add('open'); },
  closeModal(id) { document.getElementById(id).classList.remove('open'); },

  toast(msg, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    const icons = { ok:'✅', warn:'⚠️', danger:'🚨', info:'ℹ️' };
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<span>${icons[type]||'ℹ️'}</span> <span style="flex:1">${msg}</span>`;
    container.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(30px)'; t.style.transition = '0.3s ease'; setTimeout(() => t.remove(), 300); }, duration);
  },

  toggleTheme() {
    document.body.classList.toggle('light-mode');
    const btn = document.getElementById('themeBtn');
    btn.textContent = document.body.classList.contains('light-mode') ? '☀️' : '🌙';
    DB.set('theme', document.body.classList.contains('light-mode') ? 'light' : 'dark');
  },

  clock() {
    const now = new Date();
    document.getElementById('liveTime').textContent =
      now.toTimeString().slice(0,8) + ' — ' + now.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
    const h = now.getHours();
    let shift, cls;
    if (h >= 8 && h < 14)  { shift = '☀ Morning';   cls = 'shift-morning'; }
    else if (h >= 14 && h < 21) { shift = '🌆 Afternoon'; cls = 'shift-afternoon'; }
    else                        { shift = '🌙 Night';    cls = 'shift-night'; }
    const pill = document.getElementById('shiftPill');
    pill.textContent = shift;
    pill.className   = 'shift-pill ' + cls;

    // Uptime counter (mock)
    const hours = Math.floor((Date.now() - 1700000000000) / 3600000) % 8760;
    document.getElementById('sidebarUptime').textContent = `Runtime: ${hours}h continuous`;
  },

  updateBadges() {
    const tasks    = (DB.get('tasks') || []).filter(t => t.status !== 'done');
    const overdue  = tasks.filter(t => t.due && new Date(t.due) < new Date() && t.status !== 'done');
    const incidents = (DB.get('incidents') || []).filter(i => ['high','critical'].includes(i.severity));

    const tb = document.getElementById('taskBadge');
    tb.textContent = tasks.length;
    tb.style.display = tasks.length > 0 ? 'inline-flex' : 'none';

    const ab = document.getElementById('alertBadge');
    ab.textContent = incidents.length;
    ab.style.display = incidents.length > 0 ? 'inline-flex' : 'none';

    const dot = document.getElementById('alertDot');
    dot.style.display = incidents.length > 0 ? 'block' : 'none';
  },

  escHtml: (s = '') => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
  fmtTs: (ts) => new Date(ts).toLocaleString('en-GB', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }),
  fmtDate: (d) => new Date(d).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }),
};

// ================================================================
// CHARTS — Chart.js wrappers
// ================================================================
const Charts = {
  instances: {},

  defaults() {
    const isDark = !document.body.classList.contains('light-mode');
    return {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: isDark ? '#8fa8c8' : '#3a5070', font: { family: 'Barlow', size: 11 } } } },
      scales: {
        x: { grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)' },
             ticks: { color: isDark ? '#4a6080' : '#8098b8', font: { size: 10 } } },
        y: { grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)' },
             ticks: { color: isDark ? '#4a6080' : '#8098b8', font: { size: 10 } } },
      }
    };
  },

  make(id, type, data, options = {}) {
    if (Charts.instances[id]) Charts.instances[id].destroy();
    const canvas = document.getElementById(id);
    if (!canvas) return;
    Charts.instances[id] = new Chart(canvas, {
      type,
      data,
      options: { ...Charts.defaults(), ...options }
    });
    return Charts.instances[id];
  },

  initProduction() {
    const hours = Array.from({length:24}, (_,i) => `${i.toString().padStart(2,'0')}:00`);
    const data  = hours.map(() => +(170 + Math.random()*60).toFixed(1));
    Charts.make('productionChart', 'line', {
      labels: hours,
      datasets: [{
        label: 'Gas Output (MCF/h)',
        data, fill: true,
        borderColor: '#00c8ff', backgroundColor: 'rgba(0,200,255,0.08)',
        tension: 0.4, pointRadius: 2, pointHoverRadius: 5
      }]
    });
  },

  initPressureTemp() {
    const labels = Array.from({length:12}, (_,i) => `-${(11-i)*2}h`);
    Charts.make('pressureTempChart', 'line', {
      labels,
      datasets: [
        { label:'Line Pressure (PSI)', data: labels.map(()=>+(700+Math.random()*40).toFixed(0)), borderColor:'#00e676', tension:0.4, yAxisID:'y', pointRadius:2 },
        { label:'Sep Temp (°C)',       data: labels.map(()=>+(65+Math.random()*10).toFixed(1)),  borderColor:'#ff6b1a', tension:0.4, yAxisID:'y1', pointRadius:2 },
      ]
    }, {
      plugins: { legend: { labels: { color:'#8fa8c8', font: { size: 10 } } } },
      scales: {
        x:  { grid:{color:'rgba(255,255,255,0.04)'}, ticks:{color:'#4a6080',font:{size:9}} },
        y:  { position:'left',  grid:{color:'rgba(255,255,255,0.04)'}, ticks:{color:'#4a6080',font:{size:9}} },
        y1: { position:'right', grid:{drawOnChartArea:false}, ticks:{color:'#4a6080',font:{size:9}} }
      }
    });
  },

  initCompressors() {
    const labels = Array.from({length:12}, (_,i) => `-${(11-i)*2}h`);
    const colors = ['#00c8ff','#00e676','#ff6b1a','#ffb300'];
    const compIds = ['C1','C2','C3','C4'];
    const pData = compIds.map((c, ci) => ({
      label: 'C' + (ci+1) + ' Discharge',
      data: labels.map(()=>+(680+Math.random()*80).toFixed(0)),
      borderColor: colors[ci], tension: 0.4, pointRadius: 1
    }));
    Charts.make('compPressureChart', 'line', { labels, datasets: pData });

    const tData = compIds.map((c, ci) => ({
      label: 'C' + (ci+1) + ' Temp',
      data: labels.map(()=>+(65+Math.random()*20).toFixed(1)),
      borderColor: colors[ci], tension: 0.4, pointRadius: 1
    }));
    Charts.make('compTempChart', 'line', { labels, datasets: tData });
  },

  initLoading() {
    const days = Array.from({length:7}, (_,i) => {
      const d = new Date(Date.now() - (6-i)*86400000);
      return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'});
    });
    const loads = DB.get('loadings') || [];
    const vols = days.map((_, i) => {
      const d = new Date(Date.now() - (6-i)*86400000).toISOString().split('T')[0];
      return +loads.filter(l => l.date === d).reduce((s,l) => s + +l.volume, 0).toFixed(2);
    });
    Charts.make('loadingChart', 'bar', {
      labels: days,
      datasets: [{ label:'Gas Loaded (MCF)', data: vols, backgroundColor:'rgba(0,200,255,0.6)', borderColor:'#00c8ff', borderWidth:1, borderRadius: 4 }]
    });

    const loads30 = loads.slice(-30);
    Charts.make('loadingScatterChart', 'scatter', {
      datasets: [{
        label:'Readings',
        data: loads30.map(l => ({ x: +l.pressure, y: +l.temp })),
        backgroundColor: 'rgba(0,230,118,0.5)', pointRadius: 5
      }]
    }, {
      scales: {
        x: { title: { display:true, text:'Pressure (PSI)', color:'#8fa8c8' }, ...Charts.defaults().scales.x },
        y: { title: { display:true, text:'Temperature (°C)', color:'#8fa8c8' }, ...Charts.defaults().scales.y }
      }
    });
  },

  updateProductionRange(range) { Charts.initProduction(); },
  updateCompChart() { Charts.initCompressors(); }
};

// ================================================================
// DASHBOARD
// ================================================================
const Dashboard = {
  render() {
    Dashboard.renderKPIs();
    Dashboard.renderCompressorList();
    Dashboard.renderAlerts();
    Dashboard.renderSummary();
    Dashboard.renderShiftTasks();
    Charts.initProduction();
    Charts.initPressureTemp();
    document.getElementById('todayDateLabel').textContent =
      new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
    document.getElementById('lastReadingTime').textContent = 'Updated ' + new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  },

  renderKPIs() {
    const loads = DB.get('loadings') || [];
    const today = new Date().toISOString().split('T')[0];
    const todayLoads = loads.filter(l => l.date === today);
    const todayVol = todayLoads.reduce((s,l) => s + +l.volume, 0);
    const comps = DB.get('compressors') || [];
    const running = comps.filter(c => c.status === 'running').length;

    const kpis = [
      { label:'Gas Output',        value:'4,820',    unit:'MCF/day', icon:'⛽', status:'ok',    footer:'↑ 3.2% vs yesterday' },
      { label:'Running Compressors', value:running,   unit:'/ 4',     icon:'⚙', status:'ok',    footer:`${4-running} on standby` },
      { label:'Line Pressure',     value:'712',       unit:'PSI',     icon:'🔧', status:'ok',    footer:'Normal range: 680–750' },
      { label:'Separator Temp',    value:'68',        unit:'°C',      icon:'🌡', status:'warn',  footer:'Upper limit: 80°C' },
      { label:'Power Consumption', value:'742',       unit:'kW',      icon:'⚡', status:'ok',    footer:'Efficiency: 94.2%' },
      { label:"Today's Loading",   value:todayVol.toFixed(1), unit:'MCF', icon:'🛢', status:'primary', footer:`${todayLoads.length} skid loads` },
      { label:'Active Alerts',     value:(DB.get('incidents')||[]).filter(i=>['high','critical'].includes(i.severity)).length, unit:'alerts', icon:'🚨', status:'danger', footer:'Review required' },
      { label:'Tasks Pending',     value:(DB.get('tasks')||[]).filter(t=>t.status!=='done').length, unit:'tasks', icon:'✓', status:'warn', footer:'2 overdue' },
    ];

    document.getElementById('kpiRow').innerHTML = kpis.map(k => `
      <div class="kpi-card ${k.status}">
        <div class="kpi-top">
          <span class="kpi-label">${k.label}</span>
          <span class="kpi-icon">${k.icon}</span>
        </div>
        <div><span class="kpi-value">${k.value}</span><span class="kpi-unit">${k.unit}</span></div>
        <div class="kpi-footer">${k.footer}</div>
      </div>`).join('');
  },

  renderCompressorList() {
    const comps = DB.get('compressors') || [];
    const readings = DB.get('compReadings') || [];
    document.getElementById('dashCompressorList').innerHTML = comps.map(c => {
      const last = readings.filter(r => r.comp === c.id).slice(-1)[0] || {};
      const statusColor = { running:'ok', standby:'warn', shutdown:'danger', fault:'danger' }[c.status] || 'info';
      return `<div style="display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--border)">
        <div class="status-dot ${statusColor}"></div>
        <div style="flex:1">
          <div style="font-size:13px;font-weight:600">${c.name}</div>
          <div style="font-size:11px;color:var(--text-muted)">${last.discharge||'—'} PSI · ${last.temp||'—'}°C</div>
        </div>
        <span class="badge ${statusColor}">${c.status.toUpperCase()}</span>
      </div>`;
    }).join('');
  },

  renderAlerts() {
    const incidents = (DB.get('incidents') || []).filter(i => ['high','critical'].includes(i.severity));
    const el = document.getElementById('activeAlertsList');
    if (incidents.length === 0) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">✅</div><p>No active alerts</p></div>';
      return;
    }
    el.innerHTML = incidents.slice(0,5).map(i => `
      <div class="incident-row">
        <div class="incident-severity ${i.severity === 'critical' ? 'danger' : 'warn'}"></div>
        <div class="incident-body">
          <div class="incident-title">${UI.escHtml(i.title)}</div>
          <div class="incident-meta">
            <span class="badge ${i.severity==='critical'?'danger':'warn'}">${i.severity}</span>
            <span class="incident-time">${UI.fmtTs(i.timestamp)}</span>
          </div>
        </div>
      </div>`).join('');
  },

  renderSummary() {
    const loads = DB.get('loadings') || [];
    const today = new Date().toISOString().split('T')[0];
    const tl = loads.filter(l => l.date === today);
    const totalVol = tl.reduce((s,l) => s + +l.volume, 0);
    const comps = DB.get('compressors') || [];
    document.getElementById('productionSummary').innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0">
        ${[
          ['Gas Output', '4,820 MCF/day', 'ok'],
          ['Skid Loads', tl.length + ' loads today', 'primary'],
          ['Total Volume', totalVol.toFixed(2) + ' MCF', 'primary'],
          ['Compressors', comps.filter(c=>c.status==='running').length + ' / 4 running', 'ok'],
          ['Avg Pressure', '712 PSI', 'ok'],
          ['Efficiency',   '94.2%',   'ok'],
        ].map(([l,v,t]) => `
          <div style="padding:10px 14px;border-bottom:1px solid var(--border);border-right:1px solid var(--border)">
            <div style="font-size:10px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.6px;margin-bottom:3px">${l}</div>
            <div class="text-${t}" style="font-family:'Barlow Condensed',sans-serif;font-size:16px;font-weight:700">${v}</div>
          </div>`).join('')}
      </div>`;
  },

  renderShiftTasks() {
    const tasks = (DB.get('tasks') || []).filter(t => t.status !== 'done').slice(0,5);
    const el = document.getElementById('dashTaskList');
    if (tasks.length === 0) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">🎉</div><p>All tasks complete</p></div>';
      return;
    }
    el.innerHTML = tasks.map(t => {
      const overdue = t.due && new Date(t.due) < new Date();
      return `<div class="task-item">
        <div class="task-check ${t.status==='done'?'done':''}" onclick="Tasks.toggleStatus('${t.id}')">${t.status==='done'?'✓':''}</div>
        <div class="task-body">
          <div class="task-title ${t.status==='done'?'done':''}">${UI.escHtml(t.title)}</div>
          <div class="task-meta">
            <span class="badge ${overdue?'danger':Compressors.priorityColor(t.priority)}">${t.priority}</span>
            <span>${UI.escHtml(t.assignee)}</span>
            ${overdue ? '<span class="text-danger">⚠ Overdue</span>' : ''}
          </div>
        </div>
      </div>`;
    }).join('');
  }
};

// ================================================================
// COMPRESSORS
// ================================================================
const Compressors = {
  priorityColor(p) { return { critical:'danger', high:'danger', medium:'warn', low:'ok' }[p] || 'neutral'; },

  render() {
    Compressors.renderCards();
    Compressors.renderOil();
    Compressors.renderLog();
    Charts.initCompressors();
  },

  renderCards() {
    const comps   = DB.get('compressors') || [];
    const readings = DB.get('compReadings') || [];
    document.getElementById('compressorGrid').innerHTML = comps.map(c => {
      const last = readings.filter(r => r.comp === c.id).slice(-1)[0] || {};
      const sc   = { running:'ok', standby:'warn', shutdown:'danger', fault:'danger' }[c.status];
      return `<div class="comp-card">
        <div class="comp-header">
          <div class="comp-number">${c.id}</div>
          <div class="comp-header-info">
            <h4>${c.name}</h4>
            <p>${c.model} · ${c.location}</p>
          </div>
          <span class="badge ${sc}" style="margin-left:auto">${c.status.toUpperCase()}</span>
        </div>
        <div class="comp-metrics">
          <div class="comp-metric">
            <div class="comp-metric-label">Discharge</div>
            <div class="comp-metric-val ${(last.discharge||0) > 730 ? 'warn' : 'ok'}">${last.discharge||'—'} <small>PSI</small></div>
          </div>
          <div class="comp-metric">
            <div class="comp-metric-label">Temperature</div>
            <div class="comp-metric-val ${(last.temp||0) > 85 ? 'danger' : (last.temp||0) > 75 ? 'warn' : 'ok'}">${last.temp||'—'} <small>°C</small></div>
          </div>
          <div class="comp-metric">
            <div class="comp-metric-label">Power</div>
            <div class="comp-metric-val">${last.power||'—'} <small>kW</small></div>
          </div>
          <div class="comp-metric">
            <div class="comp-metric-label">Runtime</div>
            <div class="comp-metric-val">${c.runtime.toLocaleString()} <small>hrs</small></div>
          </div>
          <div class="comp-metric">
            <div class="comp-metric-label">Suction</div>
            <div class="comp-metric-val">${last.suction||'—'} <small>PSI</small></div>
          </div>
          <div class="comp-metric">
            <div class="comp-metric-label">Shift hrs</div>
            <div class="comp-metric-val">${last.runtime||'—'} <small>h</small></div>
          </div>
        </div>
        <div class="comp-footer">
          <button class="btn btn-ghost btn-sm" onclick="Compressors.addEntry('${c.id}')">+ Reading</button>
          <button class="btn btn-ghost btn-sm" onclick="Compressors.toggleStatus('${c.id}')">Toggle Status</button>
        </div>
      </div>`;
    }).join('');
  },

  renderOil() {
    const comps = DB.get('compressors') || [];
    document.getElementById('oilTrackerGrid').innerHTML = comps.map(c => {
      const ltClass = c.lubeTank < 70 ? 'warn' : 'ok';
      const ckClass = c.crankcase  < 70 ? 'warn' : 'ok';
      return `<div style="text-align:center;padding:10px">
        <div style="font-size:12px;font-weight:700;margin-bottom:8px">${c.id}</div>
        <div style="font-size:10px;color:var(--text-muted);margin-bottom:4px">Lube Tank</div>
        <div class="progress-wrap mb-12" style="height:8px">
          <div class="progress-fill ${ltClass}" style="width:${c.lubeTank}%"></div>
        </div>
        <div class="text-${ltClass}" style="font-size:13px;font-weight:700;margin-bottom:8px">${c.lubeTank}%</div>
        <div style="font-size:10px;color:var(--text-muted);margin-bottom:4px">Crankcase Oil</div>
        <div class="progress-wrap" style="height:8px">
          <div class="progress-fill ${ckClass}" style="width:${c.crankcase}%"></div>
        </div>
        <div class="text-${ckClass}" style="font-size:13px;font-weight:700;margin-top:4px">${c.crankcase}%</div>
      </div>`;
    }).join('');
  },

  renderLog(filter = '') {
    const readings = (DB.get('compReadings') || []).slice().reverse().slice(0,50);
    const filtered = filter ? readings.filter(r =>
      r.comp.toLowerCase().includes(filter.toLowerCase()) ||
      r.status?.toLowerCase().includes(filter.toLowerCase())
    ) : readings;
    document.getElementById('compLogTable').innerHTML = filtered.map(r => {
      const sc = { running:'ok', standby:'warn', shutdown:'danger', fault:'danger' }[r.status] || 'info';
      return `<tr>
        <td class="mono">${UI.fmtTs(r.timestamp)}</td>
        <td><span class="badge primary">${r.comp}</span></td>
        <td>${r.discharge}</td><td>${r.temp}</td><td>${r.power}</td>
        <td>${r.runtime}h</td>
        <td><span class="badge ${sc}">${r.status||'running'}</span></td>
      </tr>`;
    }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:20px">No records</td></tr>';
  },

  filterLogs(val) { Compressors.renderLog(val); },

  addEntry(compId) {
    if (compId) document.getElementById('crComp').value = compId;
    UI.showModal('compReadingModal');
    // Set defaults
    ['crSuction','crDischarge','crTemp','crPower','crRuntime'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('crNotes').value = '';
  },

  saveReading() {
    const entry = {
      id: DB.id(),
      comp: document.getElementById('crComp').value,
      status: document.getElementById('crStatus').value,
      suction: +document.getElementById('crSuction').value,
      discharge: +document.getElementById('crDischarge').value,
      temp: +document.getElementById('crTemp').value,
      power: +document.getElementById('crPower').value,
      runtime: +document.getElementById('crRuntime').value,
      notes: document.getElementById('crNotes').value,
      timestamp: new Date().toISOString()
    };
    DB.push('compReadings', entry);
    Logs.add('Reading', `Compressor ${entry.comp} reading logged — ${entry.discharge} PSI, ${entry.temp}°C`, 'COMP-' + entry.comp);
    UI.closeModal('compReadingModal');
    UI.toast('Reading saved for ' + entry.comp, 'ok');
    Compressors.render();
  },

  toggleStatus(id) {
    const comps = DB.get('compressors') || [];
    const c = comps.find(x => x.id === id);
    if (!c) return;
    const next = { running:'standby', standby:'running', shutdown:'running', fault:'standby' };
    c.status = next[c.status] || 'standby';
    DB.set('compressors', comps);
    Compressors.renderCards();
    UI.toast(`${c.name} → ${c.status.toUpperCase()}`, 'info');
  },

  logOil() { UI.toast('Oil log form — add via Log Reading modal', 'info'); },

  exportCSV() {
    const rows = [['Timestamp','Compressor','Discharge PSI','Temp C','Power kW','Runtime h','Status']];
    (DB.get('compReadings') || []).forEach(r =>
      rows.push([r.timestamp, r.comp, r.discharge, r.temp, r.power, r.runtime, r.status]));
    downloadCSV(rows, 'compressor_readings.csv');
  }
};

// ================================================================
// LOADING
// ================================================================
const Loading = {
  _filter: '',
  _dateFilter: '',

  render() {
    Loading.renderKPIs();
    Loading.renderTable();
    Charts.initLoading();
    document.getElementById('loadingDateFilter').valueAsDate = new Date();
  },

  renderKPIs() {
    const loads = DB.get('loadings') || [];
    const today = new Date().toISOString().split('T')[0];
    const tl = loads.filter(l => l.date === today);
    const total = tl.reduce((s,l) => s + +l.volume, 0);
    const kpis = [
      { label:"Today's Total", value: total.toFixed(2), unit:'MCF', icon:'⛽', status:'primary' },
      { label:'Loads Today',   value: tl.length,        unit:'loads',icon:'🛢',  status:'ok' },
      { label:'Avg Pressure',  value: tl.length ? (tl.reduce((s,l)=>s+(+l.pressure),0)/tl.length).toFixed(0) : '—', unit:'PSI', icon:'🔧', status:'ok' },
      { label:'Avg Temp',      value: tl.length ? (tl.reduce((s,l)=>s+(+l.temp),0)/tl.length).toFixed(1) : '—', unit:'°C', icon:'🌡', status:'ok' },
    ];
    document.getElementById('loadingKPIs').innerHTML = kpis.map(k => `
      <div class="kpi-card ${k.status}">
        <div class="kpi-top"><span class="kpi-label">${k.label}</span><span class="kpi-icon">${k.icon}</span></div>
        <div><span class="kpi-value">${k.value}</span><span class="kpi-unit">${k.unit}</span></div>
        <div class="kpi-footer">${k.unit}</div>
      </div>`).join('');
  },

  renderTable(search = '', dateF = '') {
    let loads = (DB.get('loadings') || []).slice().reverse();
    if (dateF) loads = loads.filter(l => l.date === dateF);
    if (search) loads = loads.filter(l =>
      [l.skid,l.operator,l.shift,l.notes].some(f => f?.toLowerCase().includes(search.toLowerCase()))
    );
    document.getElementById('loadingTable').innerHTML = loads.map((l,i) => `
      <tr>
        <td>${UI.fmtDate(l.date)}</td>
        <td class="mono">${l.time}</td>
        <td><span class="badge primary">${l.skid}</span></td>
        <td>${l.pressure}</td><td>${l.temp}</td>
        <td style="font-weight:700;color:var(--primary)">${l.volume}</td>
        <td>${UI.escHtml(l.operator)}</td>
        <td><span class="badge ${l.shift==='morning'?'warn':l.shift==='afternoon'?'info':'neutral'}">${l.shift}</span></td>
        <td><button class="btn btn-ghost btn-sm" onclick="Loading.delete('${l.id}')">✕</button></td>
      </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:20px">No records</td></tr>';
  },

  filter(val) { Loading._filter = val; Loading.renderTable(val, Loading._dateFilter); },
  filterByDate(val) { Loading._dateFilter = val; Loading.renderTable(Loading._filter, val); },

  openForm() {
    const now = new Date();
    document.getElementById('loadTime').value = now.toTimeString().slice(0,5);
    ['loadPressure','loadTemp','loadVolume','loadNotes'].forEach(id => document.getElementById(id).value = '');
    UI.showModal('loadingModal');
  },

  save() {
    const user = DB.get('user') || {};
    const entry = {
      id: DB.id(),
      date: new Date().toISOString().split('T')[0],
      time: document.getElementById('loadTime').value,
      skid: document.getElementById('loadSkid').value,
      pressure: +document.getElementById('loadPressure').value,
      temp: +document.getElementById('loadTemp').value,
      volume: +document.getElementById('loadVolume').value,
      notes: document.getElementById('loadNotes').value,
      operator: user.name || 'Unknown',
      shift: user.shift || 'morning',
    };
    if (!entry.volume) { UI.toast('Volume is required', 'warn'); return; }
    DB.push('loadings', entry);
    Logs.add('Loading', `${entry.skid} loaded — ${entry.volume} MCF at ${entry.time}`, entry.skid);
    UI.closeModal('loadingModal');
    UI.toast(`${entry.skid} loading saved — ${entry.volume} MCF`, 'ok');
    Loading.render();
  },

  delete(id) {
    DB.delete('loadings', id);
    Loading.renderTable(Loading._filter, Loading._dateFilter);
    UI.toast('Entry removed', 'info');
  },

  exportCSV() {
    const rows = [['Date','Time','Skid','Pressure PSI','Temp C','Volume MCF','Operator','Shift']];
    (DB.get('loadings') || []).forEach(l => rows.push([l.date,l.time,l.skid,l.pressure,l.temp,l.volume,l.operator,l.shift]));
    downloadCSV(rows, 'loading_records.csv');
  }
};

// ================================================================
// SHIFTS
// ================================================================
const Shifts = {
  render() {
    Shifts.renderTimeline();
    Shifts.renderCards();
    Shifts.renderHandovers();
  },

  renderTimeline() {
    const shifts = DB.get('shifts') || [];
    const h = new Date().getHours();
    const current = h >= 8 && h < 14 ? 'Morning' : h >= 14 && h < 21 ? 'Afternoon' : 'Night';
    document.getElementById('shiftTimeline').innerHTML = shifts.map(s => `
      <div class="shift-block ${s.name.toLowerCase()} ${s.name === current ? 'active' : ''}">
        <div class="shift-block-label">${s.name}</div>
        <div class="shift-block-time">${s.time}</div>
        <div class="shift-block-op">${s.operator}</div>
      </div>`).join('');
  },

  renderCards() {
    const shifts = DB.get('shifts') || [];
    const tasks  = DB.get('tasks') || [];
    document.getElementById('shiftCards').innerHTML = shifts.map(s => {
      const shiftTasks = tasks.filter(t => t.assignee === s.operator);
      const done = shiftTasks.filter(t => t.status === 'done').length;
      const pct  = shiftTasks.length ? Math.round((done/shiftTasks.length)*100) : 0;
      const colorClass = s.name === 'Morning' ? 'warn' : s.name === 'Afternoon' ? 'info' : 'primary';
      return `<div class="card">
        <div class="card-header">
          <div><h3>${s.label}</h3><p>${s.time}</p></div>
          <span class="badge ${colorClass}">${s.name.toUpperCase()}</span>
        </div>
        <div class="card-body">
          <div class="flex justify-between mb-12">
            <div>
              <div class="form-label" style="margin-bottom:2px">Operator</div>
              <div style="font-weight:700;font-size:14px">${s.operator}</div>
            </div>
            <div style="text-align:right">
              <div class="form-label" style="margin-bottom:2px">Supervisor</div>
              <div style="font-weight:700;font-size:14px">${s.supervisor}</div>
            </div>
          </div>
          <div class="form-label" style="margin-bottom:6px">Task Progress</div>
          <div class="progress-wrap mb-12">
            <div class="progress-fill ${pct >= 80 ? 'ok' : pct >= 50 ? 'warn' : 'danger'}" style="width:${pct}%"></div>
          </div>
          <div style="font-size:12px;color:var(--text-muted)">${done} / ${shiftTasks.length} tasks complete (${pct}%)</div>
        </div>
        <div class="card-footer">
          <button class="btn btn-ghost btn-sm" onclick="Shifts.editOperator('${s.id}')">Edit Operator</button>
          <button class="btn btn-ghost btn-sm" onclick="Shifts.openHandover('${s.name.toLowerCase()}')">Handover</button>
        </div>
      </div>`;
    }).join('');
  },

  renderHandovers(search = '') {
    let handovers = (DB.get('handovers') || []).slice().reverse();
    if (search) handovers = handovers.filter(h =>
      [h.condition,h.pending,h.incoming].some(f => f?.toLowerCase().includes(search.toLowerCase()))
    );
    document.getElementById('handoverList').innerHTML = handovers.length === 0
      ? '<div class="empty-state"><div class="empty-icon">📋</div><p>No handover notes yet</p></div>'
      : handovers.map(h => `
        <div class="incident-row">
          <div class="incident-severity info"></div>
          <div class="incident-body" style="flex:1">
            <div class="flex justify-between">
              <div class="incident-title">
                <span class="badge ${h.fromShift==='morning'?'warn':h.fromShift==='afternoon'?'info':'primary'}">${h.fromShift}</span>
                → Incoming: <strong>${UI.escHtml(h.incoming)}</strong>
              </div>
              <span class="incident-time">${UI.fmtTs(h.timestamp)}</span>
            </div>
            <div style="font-size:12px;margin-top:6px;color:var(--text-secondary)"><strong>Condition:</strong> ${UI.escHtml(h.condition)}</div>
            ${h.pending ? `<div style="font-size:12px;margin-top:3px;color:var(--text-muted)"><strong>Pending:</strong> ${UI.escHtml(h.pending)}</div>` : ''}
            ${h.readings ? `<div class="text-mono" style="margin-top:3px;font-size:11px">${UI.escHtml(h.readings)}</div>` : ''}
          </div>
        </div>`).join('');
  },

  filterHandovers(val) { Shifts.renderHandovers(val); },

  openHandover(shift) {
    if (shift) document.getElementById('hoFromShift').value = shift;
    UI.showModal('handoverModal');
  },

  saveHandover() {
    const entry = {
      id: DB.id(),
      fromShift: document.getElementById('hoFromShift').value,
      incoming:  document.getElementById('hoIncoming').value,
      condition: document.getElementById('hoCondition').value,
      pending:   document.getElementById('hoPending').value,
      readings:  document.getElementById('hoReadings').value,
      timestamp: new Date().toISOString(),
      shift:     document.getElementById('hoFromShift').value
    };
    if (!entry.incoming) { UI.toast('Incoming operator name required', 'warn'); return; }
    DB.push('handovers', entry);
    Logs.add('Handover', `${entry.fromShift} → ${entry.incoming} handover logged`, 'HO-' + DB.id());
    UI.closeModal('handoverModal');
    UI.toast('Handover logged', 'ok');
    Shifts.render();
  },

  editOperator(shiftId) { UI.toast('Edit operator — coming soon', 'info'); }
};

// ================================================================
// TASKS
// ================================================================
const Tasks = {
  _filter: 'all',
  _calYear: new Date().getFullYear(),
  _calMonth: new Date().getMonth(),

  render() {
    Tasks.renderStats();
    Tasks.renderList();
    Tasks.renderCalendar();
    document.getElementById('taskDue').valueAsDate = new Date(Date.now() + 86400000);
  },

  renderStats() {
    const tasks = DB.get('tasks') || [];
    const now = new Date();
    const s = {
      total:    tasks.length,
      open:     tasks.filter(t => t.status === 'open').length,
      inprog:   tasks.filter(t => t.status === 'in-progress').length,
      done:     tasks.filter(t => t.status === 'done').length,
      overdue:  tasks.filter(t => t.due && new Date(t.due) < now && t.status !== 'done').length
    };
    document.getElementById('taskStats').innerHTML = [
      { l:'Total Tasks', v:s.total,   c:'primary' },
      { l:'Open',        v:s.open,    c:'warn' },
      { l:'In Progress', v:s.inprog,  c:'info' },
      { l:'Completed',   v:s.done,    c:'ok' },
    ].map(x => `<div class="kpi-card ${x.c}">
      <div class="kpi-top"><span class="kpi-label">${x.l}</span></div>
      <div class="kpi-value">${x.v}</div>
      <div class="kpi-footer">${x.l}</div>
    </div>`).join('');
  },

  renderList(filter = Tasks._filter) {
    Tasks._filter = filter;
    let tasks = DB.get('tasks') || [];
    const now = new Date();
    if (filter === 'open')        tasks = tasks.filter(t => t.status === 'open');
    else if (filter === 'in-progress') tasks = tasks.filter(t => t.status === 'in-progress');
    else if (filter === 'done')   tasks = tasks.filter(t => t.status === 'done');
    else if (filter === 'overdue') tasks = tasks.filter(t => t.due && new Date(t.due) < now && t.status !== 'done');

    const el = document.getElementById('taskListBody');
    if (tasks.length === 0) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">✓</div><p>No tasks</p></div>';
      return;
    }
    el.innerHTML = tasks.map(t => {
      const overdue = t.due && new Date(t.due) < now && t.status !== 'done';
      const pc = Compressors.priorityColor(t.priority);
      return `<div class="task-item">
        <div class="task-check ${t.status==='done'?'done':''}" onclick="Tasks.toggleStatus('${t.id}')">${t.status==='done'?'✓':''}</div>
        <div class="task-body" style="flex:1">
          <div class="task-title ${t.status==='done'?'done':''}">${UI.escHtml(t.title)}</div>
          <div class="task-meta">
            <span class="badge ${pc}">${t.priority}</span>
            <span class="badge neutral">${t.category}</span>
            <span>${UI.escHtml(t.assignee)}</span>
            <span>${t.due ? UI.fmtDate(t.due) : '—'}</span>
            ${overdue ? '<span class="text-danger">⚠ Overdue</span>' : ''}
          </div>
        </div>
        <div class="flex gap-8">
          <select class="form-control" style="padding:3px 6px;font-size:11px;width:auto" onchange="Tasks.setStatus('${t.id}',this.value)">
            <option ${t.status==='open'?'selected':''} value="open">Open</option>
            <option ${t.status==='in-progress'?'selected':''} value="in-progress">In Progress</option>
            <option ${t.status==='done'?'selected':''} value="done">Done</option>
          </select>
          <button class="btn btn-ghost btn-sm" onclick="Tasks.delete('${t.id}')">✕</button>
        </div>
      </div>`;
    }).join('');
  },

  filter(val) { Tasks.renderList(val); },

  renderCalendar() {
    const { _calYear: y, _calMonth: m } = Tasks;
    const label = new Date(y, m).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    document.getElementById('calMonthLabel').textContent = label;

    const tasks  = DB.get('tasks') || [];
    const days   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const first  = new Date(y, m, 1).getDay();
    const total  = new Date(y, m + 1, 0).getDate();
    const todayStr = new Date().toISOString().split('T')[0];

    let html = days.map(d => `<div class="cal-header">${d}</div>`).join('');
    for (let i = 0; i < first; i++) html += '<div class="cal-day empty"></div>';

    for (let d = 1; d <= total; d++) {
      const ds = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const dt = tasks.filter(t => t.due === ds);
      const isToday = ds === todayStr;
      html += `<div class="cal-day ${isToday?'today':''}">
        <div class="cal-day-num">${d}</div>
        ${dt.slice(0,2).map(t => `<div class="cal-event ${Compressors.priorityColor(t.priority)}">${UI.escHtml(t.title)}</div>`).join('')}
        ${dt.length > 2 ? `<div class="cal-event info">+${dt.length-2}</div>` : ''}
      </div>`;
    }
    document.getElementById('calGrid').innerHTML = html;
  },

  prevMonth() { if (Tasks._calMonth === 0) { Tasks._calMonth = 11; Tasks._calYear--; } else Tasks._calMonth--; Tasks.renderCalendar(); },
  nextMonth() { if (Tasks._calMonth === 11) { Tasks._calMonth = 0; Tasks._calYear++; } else Tasks._calMonth++; Tasks.renderCalendar(); },

  openForm() {
    ['taskTitle','taskAssignee','taskDesc'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('taskDue').valueAsDate = new Date(Date.now() + 86400000);
    UI.showModal('taskModal');
  },

  save() {
    const title = document.getElementById('taskTitle').value.trim();
    if (!title) { UI.toast('Task title required', 'warn'); return; }
    const task = {
      id: DB.id(),
      title, category: document.getElementById('taskCategory').value,
      priority: document.getElementById('taskPriority').value,
      assignee: document.getElementById('taskAssignee').value,
      due: document.getElementById('taskDue').value,
      desc: document.getElementById('taskDesc').value,
      status: 'open',
      created: new Date().toISOString()
    };
    DB.push('tasks', task);
    Logs.add('Task', `Task created: ${title}`, 'TSK-' + task.id);
    UI.closeModal('taskModal');
    UI.toast('Task saved', 'ok');
    Tasks.render();
    UI.updateBadges();
  },

  toggleStatus(id) {
    const tasks = DB.get('tasks') || [];
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    t.status = t.status === 'done' ? 'open' : 'done';
    DB.set('tasks', tasks);
    Tasks.render();
    Dashboard.renderShiftTasks && Dashboard.renderShiftTasks();
    UI.updateBadges();
  },

  setStatus(id, status) {
    DB.update('tasks', id, { status });
    Tasks.renderList();
    UI.updateBadges();
  },

  delete(id) {
    DB.delete('tasks', id);
    Tasks.render();
    UI.updateBadges();
    UI.toast('Task removed', 'info');
  }
};

// ================================================================
// REPORTS
// ================================================================
const Reports = {
  _tab: 'incidents',

  switchTab(tab, btn) {
    Reports._tab = tab;
    document.querySelectorAll('#reportTabs .btn').forEach(b => { b.className = 'btn btn-ghost btn-sm'; });
    if (btn) btn.className = 'btn btn-primary btn-sm';
    const renders = { incidents: Reports.renderIncidents, technical: Reports.renderTechnical, daily: Reports.renderDaily };
    if (renders[tab]) renders[tab]();
  },

  renderIncidents() {
    const incidents = (DB.get('incidents') || []).slice().reverse();
    document.getElementById('reportContent').innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3>Incident Register (${incidents.length})</h3>
          <div class="search-bar" style="width:220px">
            <span class="search-icon">🔍</span>
            <input class="search-input" placeholder="Search…" oninput="Reports.filterIncidents(this.value)">
          </div>
        </div>
        <div id="incidentListBody">${Reports.buildIncidentList(incidents)}</div>
      </div>`;
  },

  buildIncidentList(incidents) {
    if (!incidents.length) return '<div class="empty-state"><div class="empty-icon">✅</div><p>No incidents logged</p></div>';
    return incidents.map(i => {
      const sc = { critical:'danger', high:'danger', medium:'warn', low:'ok', info:'info' };
      const tc = { emergency:'danger', technical:'warn', maintenance:'ok', inspection:'info' };
      return `<div class="incident-row">
        <div class="incident-severity ${sc[i.severity]||'info'}"></div>
        <div class="incident-body" style="flex:1">
          <div class="flex justify-between items-center">
            <div class="incident-title">${UI.escHtml(i.title)}</div>
            <button class="btn btn-ghost btn-sm" onclick="Reports.deleteIncident('${i.id}')">✕</button>
          </div>
          <div class="incident-meta">
            <span class="badge ${tc[i.type]||'info'}">${i.type}</span>
            <span class="badge ${sc[i.severity]||'info'}">${i.severity}</span>
            <span class="incident-time">${UI.fmtTs(i.timestamp)}</span>
            <span>${UI.escHtml(i.equip)}</span>
          </div>
          <div style="font-size:12px;margin-top:5px;color:var(--text-secondary)">${UI.escHtml(i.desc)}</div>
          ${i.action ? `<div style="font-size:11px;margin-top:3px;color:var(--ok)">✓ Action: ${UI.escHtml(i.action)}</div>` : ''}
        </div>
      </div>`;
    }).join('');
  },

  filterIncidents(val) {
    const all = DB.get('incidents') || [];
    const filtered = val ? all.filter(i =>
      [i.title,i.desc,i.equip,i.type].some(f => f?.toLowerCase().includes(val.toLowerCase()))
    ) : all;
    const el = document.getElementById('incidentListBody');
    if (el) el.innerHTML = Reports.buildIncidentList(filtered.slice().reverse());
  },

  renderTechnical() {
    const incidents = (DB.get('incidents') || []).filter(i => i.type !== 'emergency').slice().reverse();
    document.getElementById('reportContent').innerHTML = `
      <div class="card">
        <div class="card-header"><h3>Technical Reports (${incidents.length})</h3></div>
        <div>${Reports.buildIncidentList(incidents)}</div>
      </div>`;
  },

  renderDaily() {
    const today = new Date().toISOString().split('T')[0];
    const loads  = (DB.get('loadings') || []).filter(l => l.date === today);
    const tasks  = (DB.get('tasks') || []);
    const comps  = DB.get('compressors') || [];
    const totalVol = loads.reduce((s,l) => s + +l.volume, 0);

    document.getElementById('reportContent').innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3>Auto-Generated Daily Report — ${UI.fmtDate(today)}</h3>
          <button class="btn btn-ghost btn-sm" onclick="Reports.exportAll()">⬇ Export</button>
        </div>
        <div class="card-body">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:20px">
            ${[
              ['Gas Output',   '4,820 MCF',              'primary'],
              ['Total Loaded', totalVol.toFixed(2) + ' MCF', 'primary'],
              ['Skid Loads',   loads.length,               'ok'],
              ['Running Comps', comps.filter(c=>c.status==='running').length + '/4', 'ok'],
              ['Tasks Done',   tasks.filter(t=>t.status==='done').length + '/' + tasks.length, 'warn'],
            ].map(([l,v,c]) => `<div class="kpi-card ${c}">
              <div class="kpi-label">${l}</div>
              <div class="kpi-value" style="font-size:22px">${v}</div>
            </div>`).join('')}
          </div>
          <h4 style="font-size:14px;font-weight:700;margin-bottom:10px">Skid Loading Summary</h4>
          ${loads.length ? `<table class="data-table"><thead><tr><th>Time</th><th>Skid</th><th>P (PSI)</th><th>T (°C)</th><th>Volume (MCF)</th><th>Operator</th></tr></thead>
            <tbody>${loads.map(l=>`<tr><td>${l.time}</td><td>${l.skid}</td><td>${l.pressure}</td><td>${l.temp}</td><td style="font-weight:700;color:var(--primary)">${l.volume}</td><td>${l.operator}</td></tr>`).join('')}</tbody>
          </table>` : '<p class="text-muted text-sm">No loadings today</p>'}
          <h4 style="font-size:14px;font-weight:700;margin:16px 0 10px">Compressor Status Summary</h4>
          <table class="data-table"><thead><tr><th>Unit</th><th>Model</th><th>Status</th><th>Runtime (total hrs)</th><th>Lube Tank</th></tr></thead>
          <tbody>${comps.map(c=>`<tr>
            <td><span class="badge primary">${c.id}</span></td>
            <td>${c.model}</td>
            <td><span class="badge ${c.status==='running'?'ok':'warn'}">${c.status}</span></td>
            <td>${c.runtime.toLocaleString()}</td>
            <td><div class="progress-wrap" style="height:5px;width:80px"><div class="progress-fill ${c.lubeTank<70?'warn':'ok'}" style="width:${c.lubeTank}%"></div></div></td>
          </tr>`).join('')}</tbody></table>
        </div>
      </div>`;
  },

  logIncident() { UI.showModal('incidentModal'); },

  save() {
    const entry = {
      id: DB.id(),
      type: document.getElementById('incType').value,
      severity: document.getElementById('incSeverity').value,
      title: document.getElementById('incTitle').value.trim(),
      desc: document.getElementById('incDesc').value,
      equip: document.getElementById('incEquip').value,
      action: document.getElementById('incAction').value,
      timestamp: new Date().toISOString(),
      operator: (DB.get('user')||{}).name || 'Unknown',
      shift: (DB.get('user')||{}).shift || 'morning'
    };
    if (!entry.title) { UI.toast('Title required', 'warn'); return; }
    DB.push('incidents', entry);
    Logs.add('Incident', `${entry.type.toUpperCase()}: ${entry.title}`, 'INC-' + entry.id);
    UI.closeModal('incidentModal');
    UI.toast('Report submitted', entry.severity === 'critical' ? 'danger' : 'warn');
    UI.updateBadges();
    Reports.switchTab('incidents');
  },

  deleteIncident(id) { DB.delete('incidents', id); Reports.renderIncidents(); UI.updateBadges(); },

  exportAll() {
    const rows = [['Timestamp','Type','Severity','Title','Equipment','Description','Action']];
    (DB.get('incidents') || []).forEach(i =>
      rows.push([i.timestamp, i.type, i.severity, i.title, i.equip, i.desc, i.action]));
    downloadCSV(rows, 'incident_report.csv');
    UI.toast('Report exported', 'ok');
  }
};

// ================================================================
// LOGS
// ================================================================
const Logs = {
  add(category, description, ref = '') {
    DB.push('opLog', {
      id: DB.id(),
      category, description, ref,
      timestamp: new Date().toISOString(),
      shift: (DB.get('user')||{}).shift || 'morning',
      operator: (DB.get('user')||{}).name || 'System'
    });
  },

  render() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('logFrom').value = today;
    document.getElementById('logTo').value   = today;
    Logs.applyFilter();
  },

  applyFilter() {
    const from   = document.getElementById('logFrom').value;
    const to     = document.getElementById('logTo').value;
    const cat    = document.getElementById('logCategory').value;
    const search = document.getElementById('logSearch').value.toLowerCase();

    let entries = (DB.get('opLog') || []).slice().reverse();
    if (from) entries = entries.filter(e => e.timestamp.slice(0,10) >= from);
    if (to)   entries = entries.filter(e => e.timestamp.slice(0,10) <= to);
    if (cat)  entries = entries.filter(e => e.category === cat);
    if (search) entries = entries.filter(e =>
      [e.description,e.ref,e.operator].some(f => f?.toLowerCase().includes(search))
    );

    const catColors = { Reading:'primary', Incident:'danger', Task:'warn', Handover:'info', Loading:'ok' };
    document.getElementById('logTable').innerHTML = entries.map(e => `<tr>
      <td class="mono">${UI.fmtTs(e.timestamp)}</td>
      <td><span class="badge ${catColors[e.category]||'neutral'}">${e.category}</span></td>
      <td><span class="badge ${e.shift==='morning'?'warn':e.shift==='afternoon'?'info':'primary'}">${e.shift}</span></td>
      <td>${UI.escHtml(e.operator)}</td>
      <td>${UI.escHtml(e.description)}</td>
      <td class="mono text-muted">${UI.escHtml(e.ref)}</td>
    </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:20px">No entries found</td></tr>';
  },

  resetFilter() {
    ['logFrom','logTo','logSearch'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('logCategory').value = '';
    Logs.render();
  },

  exportCSV() {
    const rows = [['Timestamp','Category','Shift','Operator','Description','Ref']];
    (DB.get('opLog') || []).forEach(e => rows.push([e.timestamp,e.category,e.shift,e.operator,e.description,e.ref]));
    downloadCSV(rows, 'operations_log.csv');
    UI.toast('Log exported', 'ok');
  }
};

// ================================================================
// MANUAL — SOPs
// ================================================================
const Manual = {
  sops: [
    { id:'S1', icon:'🚀', title:'Plant Startup Procedure', cat:'General Operations', desc:'Step-by-step startup sequence from cold start to full production.', steps:['Verify all isolation valves closed','Check instrument air supply ≥ 80 PSI','Start utility systems: cooling water, instrument air','Pressurize slug catcher gradually to 50 PSI','Start inlet separator and drain before gas flow','Bring compressors online in sequence: C1 → C2 → C3','Increase throughput to target production rate','Log startup time and initial readings'] },
    { id:'S2', icon:'🛑', title:'Emergency Shutdown (ESD)', cat:'Safety', desc:'Immediate shutdown sequence for emergency conditions.', steps:['Press nearest ESD pushbutton OR trip from control room','All compressors will auto-trip','Confirm all block valves closed on ESD actuation','Notify supervisor and log incident immediately','Do not restart without supervisor authorization','Conduct area inspection for leaks before restart','Complete incident report within 2 hours'] },
    { id:'S3', icon:'⚙', title:'Compressor Startup Checklist', cat:'Compressors', desc:'Pre-start checks and startup procedure for reciprocating compressors.', steps:['Check lube oil level — min 80%','Check crankcase oil level','Inspect cooling water flow','Check all pressure and temperature gauges','Verify suction and discharge valves position','Start pre-lube pump — run for 5 minutes','Engage starter — monitor start current','Check for unusual vibration or noise','Log startup time and initial readings'] },
    { id:'S4', icon:'🔄', title:'Skid Loading Procedure', cat:'Loading Operations', desc:'Standard procedure for safe transfer of gas to transport skids.', steps:['Confirm receiving skid is certified and pressure-rated','Connect loading hose — inspect for damage','Pressurize hose slowly to equalize pressure','Open manual block valve to skid','Monitor pressure and temperature throughout transfer','Do not exceed max working pressure of 800 PSI','Record all readings in loading log','Close valves and bleed connections after loading','Inspect connections for leaks after disconnection'] },
    { id:'S5', icon:'🛢', title:'Lube Oil Change Procedure', cat:'Maintenance', desc:'Procedure for replacing compressor lube oil and crankcase oil.', steps:['Shut down compressor and allow to cool (min 30 mins)','Place drain pan under drain points','Remove drain plugs and drain all oil completely','Replace oil filter cartridges','Close drain plugs — do not overtighten','Fill with approved lubricant to correct level','Start compressor briefly and check for leaks','Record oil change in maintenance log with batch number'] },
    { id:'S6', icon:'🔥', title:'Gas Leak Response', cat:'Safety', desc:'Emergency response procedure for detected gas leaks.', steps:['Activate nearest F&G alarm point if not auto-activated','Evacuate area immediately — muster at assembly point','Do not operate electrical switches','Call supervisor and emergency services','ESD team to isolate affected section','Ventilate area before re-entry','Identify leak source with gas detector','Do not re-enter until atmosphere certified clear','Log incident and conduct investigation'] },
    { id:'S7', icon:'📊', title:'Daily Readings & Reporting', cat:'General Operations', desc:'Required readings to be logged each shift.', steps:['Log all compressor readings (P, T, Power, Runtime) hourly','Record separator levels and pressures','Log all skid loading volumes with timestamps','Document any anomalies in shift log immediately','Complete handover notes before shift change','Submit daily report to supervisor by end of shift','Archive all paper records in control room folder'] },
    { id:'S8', icon:'🔧', title:'Pressure Relief Valve Testing', cat:'Maintenance', desc:'Quarterly test procedure for PRVs on all vessels.', steps:['Isolate PRV from system per isolation procedure','Visually inspect PRV body and connections','Test lift using test lever — verify pop and reseat','Check set pressure against nameplate','Inspect discharge to safe vent','Replace disc/soft goods if required','Re-install and pressure test connections','Document test results and next test date'] },
  ],

  render() {
    const sops = Manual.sops;
    document.getElementById('sopGrid').innerHTML = sops.map(s => `
      <div class="sop-card" onclick="Manual.showDetail('${s.id}')">
        <div class="sop-icon">${s.icon}</div>
        <div class="sop-title">${s.title}</div>
        <div class="sop-desc">${s.desc}</div>
        <div class="sop-tag"><span class="badge neutral">${s.cat}</span></div>
      </div>`).join('');
    document.getElementById('sopDetail').style.display = 'none';
  },

  search(val) {
    const filtered = Manual.sops.filter(s =>
      [s.title,s.desc,s.cat].some(f => f.toLowerCase().includes(val.toLowerCase()))
    );
    document.getElementById('sopGrid').innerHTML = filtered.map(s => `
      <div class="sop-card" onclick="Manual.showDetail('${s.id}')">
        <div class="sop-icon">${s.icon}</div>
        <div class="sop-title">${s.title}</div>
        <div class="sop-desc">${s.desc}</div>
        <div class="sop-tag"><span class="badge neutral">${s.cat}</span></div>
      </div>`).join('');
    document.getElementById('sopDetail').style.display = 'none';
  },

  showDetail(id) {
    const s = Manual.sops.find(x => x.id === id);
    if (!s) return;
    const detail = document.getElementById('sopDetail');
    detail.style.display = 'block';
    detail.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>${s.icon} ${s.title}</h3>
            <p><span class="badge neutral">${s.cat}</span> &nbsp;${s.desc}</p>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="document.getElementById('sopDetail').style.display='none'">✕ Close</button>
        </div>
        <div class="card-body">
          <h4 style="font-size:13px;font-weight:700;margin-bottom:12px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.8px">Procedure Steps</h4>
          <ol style="list-style:decimal;padding-left:20px;display:flex;flex-direction:column;gap:10px">
            ${s.steps.map((step, i) => `
              <li style="font-size:14px;color:var(--text-secondary);padding-left:6px">
                <span style="font-weight:600;color:var(--text-primary)">${step}</span>
              </li>`).join('')}
          </ol>
        </div>
        <div class="card-footer">
          <span class="text-muted text-xs">Reference: SOP-${s.id}</span>
          <button class="btn btn-ghost btn-sm" onclick="window.print()">🖨 Print SOP</button>
        </div>
      </div>`;
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

// ================================================================
// UTILITIES
// ================================================================
function downloadCSV(rows, filename) {
  const csv = rows.map(r => r.map(v => `"${String(v||'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename;
  a.click();
}

// ================================================================
// INIT
// ================================================================
document.addEventListener('DOMContentLoaded', () => {
  seedData();
  Auth.apply();

  if (DB.get('theme') === 'light') {
    document.body.classList.add('light-mode');
    document.getElementById('themeBtn').textContent = '☀️';
  }

  // Live clock
  UI.clock();
  setInterval(UI.clock, 1000);

  // Initial render
  Dashboard.render();
  UI.updateBadges();

  // Update badges periodically
  setInterval(UI.updateBadges, 30000);

  // Check for overdue tasks and send alerts
  setTimeout(() => {
    const overdue = (DB.get('tasks') || []).filter(t => t.due && new Date(t.due) < new Date() && t.status !== 'done');
    if (overdue.length > 0) {
      UI.toast(`⚠ ${overdue.length} task${overdue.length > 1 ? 's are' : ' is'} overdue`, 'warn', 5000);
    }
  }, 2000);

  // Check alerts
  setTimeout(() => {
    const crit = (DB.get('incidents') || []).filter(i => i.severity === 'critical');
    if (crit.length > 0) {
      UI.toast(`🚨 ${crit.length} critical alert${crit.length > 1 ? 's' : ''} require attention`, 'danger', 6000);
    }
  }, 3500);
});
