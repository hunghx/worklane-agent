// ============================================================
// Worklane AI Agent - Frontend Logic
// ============================================================

const API = 'http://localhost:3456/api';

// ---- State ----
let state = {
  currentTab: 'projects',
  dept: 'dao-tao',
  allProjects: [],
  filteredProjects: [],
  planData: null,           // kế hoạch tuần hiện tại
  planProjectKey: null,
  planMembers: [],
  progressIssues: [],       // cache issues cho progress tab
  dashReports: null,
  config: { selectedProjects: [], selectedMembers: {} }, // config quản lý
};

// ============================================================
// Init
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
  await loadConfig();
  setCurrentWeek();
  loadProjects();
  loadSavedPlans();

  // Set default dates cho dashboard
  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(today.getDate() - 7);
  document.getElementById('dashFrom').value = weekAgo.toISOString().split('T')[0];
  document.getElementById('dashTo').value = today.toISOString().split('T')[0];

  // Set default week cho plan
  document.getElementById('planWeek').value = getISOWeek(today);
});

function setCurrentWeek() {
  const now = new Date();
  const week = getWeekNumber(now);
  document.getElementById('currentWeek').textContent = `Tuần ${week} / ${now.getFullYear()}`;
}

function getISOWeek(date) {
  const y = date.getFullYear();
  const w = getWeekNumber(date);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function getWeekDates(isoWeek) {
  // e.g. "2026-W27"
  const [year, w] = isoWeek.split('-W');
  const jan4 = new Date(Date.UTC(+year, 0, 4));
  const weekStart = new Date(jan4);
  weekStart.setUTCDate(jan4.getUTCDate() - (jan4.getUTCDay() || 7) + 1 + (+w - 1) * 7);
  const days = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + i);
    days.push(d.toISOString().split('T')[0]);
  }
  return days; // Mon-Fri
}

// ============================================================
// Tab Navigation
// ============================================================
function switchTab(tab) {
  state.currentTab = tab;
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.getElementById(`tab-${tab}`).classList.add('active');
  document.getElementById(`nav-${tab}`).classList.add('active');

  const titles = {
    projects: ['Dự Án', 'Quản lý danh sách dự án'],
    planning: ['Kế Hoạch Tuần', 'Lên kế hoạch tuần bằng AI'],
    progress: ['Tiến Độ Công Việc', 'Theo dõi tiến độ theo dự án và thành viên'],
    dashboard: ['Dashboard Hiệu Năng', 'Thống kê và nhận xét hiệu năng nhân sự'],
    management: ['Quản Lý', 'Quản lý danh sách dự án và nhân sự đồng bộ']
  };
  document.getElementById('pageTitle').textContent = titles[tab][0] || '';
  document.getElementById('pageSubtitle').textContent = titles[tab][1] || '';

  if (tab === 'progress' && state.progressIssues.length === 0) loadProgress();
  if (tab === 'dashboard') loadDashboard();
  if (tab === 'management') loadMcpProjects();
}

// ============================================================
// Config & Management
// ============================================================
async function loadConfig() {
  try {
    const res = await fetch(`${API}/config`);
    const { data } = await res.json();
    state.config = data;
    if (!state.config.selectedProjects) state.config.selectedProjects = [];
    if (!state.config.selectedMembers) state.config.selectedMembers = {};
  } catch (err) {
    console.error('Lỗi load config:', err);
  }
}

async function saveConfig() {
  try {
    const res = await fetch(`${API}/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state.config)
    });
    if (res.ok) {
      showToast('Đã lưu cấu hình thành công!', 'success');
      loadProjects(true); // reload filtered projects
    }
  } catch (err) {
    showToast('Lỗi lưu cấu hình', 'error');
  }
}

async function loadMcpProjects() {
  const listEl = document.getElementById('mgmtProjectsList');
  listEl.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Đang tải...</p></div>';
  try {
    const res = await fetch(`${API}/projects?force=true`);
    const { data } = await res.json();
    renderManagementProjects(data || []);
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state">Lỗi: ${err.message}</div>`;
  }
}

function renderManagementProjects(mcpProjects) {
  const listEl = document.getElementById('mgmtProjectsList');
  const selEl = document.getElementById('mgmtProjectSelect');
  
  if (!mcpProjects.length) {
    listEl.innerHTML = '<div class="empty-state">Không tìm thấy dự án nào.</div>';
    return;
  }

  // Projects list
  listEl.innerHTML = mcpProjects.map(p => {
    const checked = state.config.selectedProjects.includes(p.key) ? 'checked' : '';
    return `
      <div class="mgmt-item">
        <input type="checkbox" id="chk-proj-${p.key}" ${checked} onchange="toggleProject('${p.key}')">
        <label for="chk-proj-${p.key}" class="mgmt-item-info">
          <div class="mgmt-item-title">${p.key} - ${p.name}</div>
          <div class="mgmt-item-desc">${p.description || ''}</div>
        </label>
      </div>
    `;
  }).join('');

  // Dropdown for members panel
  const selectedProjs = mcpProjects.filter(p => state.config.selectedProjects.includes(p.key));
  selEl.innerHTML = '<option value="">-- Chọn dự án --</option>' + 
    selectedProjs.map(p => `<option value="${p.key}">${p.key} - ${p.name}</option>`).join('');
}

function toggleProject(key) {
  const idx = state.config.selectedProjects.indexOf(key);
  if (idx > -1) {
    state.config.selectedProjects.splice(idx, 1);
  } else {
    state.config.selectedProjects.push(key);
  }
  // Re-render dropdown to match selection
  const selEl = document.getElementById('mgmtProjectSelect');
  const mcpProjects = state.allProjects.length > 0 ? state.allProjects : [];
  // For now, let's just trigger a full reload of mgmt projects or just wait for user to save
  showToast('Đã thay đổi dự án, nhớ bấm Lưu Cấu Hình.', 'info');
}

async function renderManagementMembers() {
  const key = document.getElementById('mgmtProjectSelect').value;
  const listEl = document.getElementById('mgmtMembersList');
  if (!key) {
    listEl.innerHTML = '<div class="empty-state">Chọn dự án để xem nhân sự</div>';
    return;
  }

  listEl.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Đang tải...</p></div>';
  try {
    const res = await fetch(`${API}/members/${key}`);
    const { data } = await res.json();
    const members = data || [];
    
    if (!members.length) {
      listEl.innerHTML = '<div class="empty-state">Dự án này chưa có nhân sự (file input trống)</div>';
      return;
    }

    if (!state.config.selectedMembers[key]) state.config.selectedMembers[key] = [];
    const selected = state.config.selectedMembers[key];

    listEl.innerHTML = members.map(m => {
      const checked = selected.includes(m.name) ? 'checked' : '';
      return `
        <div class="mgmt-item">
          <input type="checkbox" id="chk-mem-${m.name}" ${checked} onchange="toggleMember('${key}', '${m.name}')">
          <label for="chk-mem-${m.name}" class="mgmt-item-info">
            <div class="mgmt-item-title">${m.name}</div>
            <div class="mgmt-item-desc">${m.role || m.email || ''}</div>
          </label>
        </div>
      `;
    }).join('');
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state">Lỗi: ${err.message}</div>`;
  }
}

function toggleMember(projectKey, memberName) {
  if (!state.config.selectedMembers[projectKey]) state.config.selectedMembers[projectKey] = [];
  const selected = state.config.selectedMembers[projectKey];
  const idx = selected.indexOf(memberName);
  if (idx > -1) {
    selected.splice(idx, 1);
  } else {
    selected.push(memberName);
  }
}

function onDeptChange() {
  state.dept = document.getElementById('deptSelect').value;
  loadProjects(true);
}

// ============================================================
// Projects Tab
// ============================================================
async function loadProjects(force = false) {
  const grid = document.getElementById('projectsGrid');
  if (!force && state.allProjects.length > 0) {
    renderProjects(state.allProjects);
    return;
  }

  grid.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Đang tải dự án...</p></div>';
  const btn = document.getElementById('btnSyncProjects');
  btn.disabled = true;

  try {
    const res = await fetch(`${API}/projects?dept=${state.dept}&force=${force}`);
    const responseData = await res.json();
    
    if (responseData.error) throw new Error(responseData.error);
    const { data, cached } = responseData;

    state.allProjects = data || [];
    
    // Chỉ hiển thị các dự án được chọn trong config
    state.filteredProjects = state.allProjects.filter(p => state.config.selectedProjects.includes(p.key));
    
    // Populate dropdowns ở các tab khác
    populateProjectDropdowns(state.allProjects);

    renderProjects(state.filteredProjects);
    showToast(cached ? '⚡ Đã dùng cache' : `✅ Đã tải ${state.allProjects.length} dự án từ MCP`, cached ? 'info' : 'success');
  } catch (err) {
    grid.innerHTML = `<div class="loading-state"><p>❌ Lỗi: ${err.message}</p></div>`;
    showToast('❌ Không kết nối được server', 'error');
  } finally {
    btn.disabled = false;
  }
}

function renderProjects(projects) {
  const grid = document.getElementById('projectsGrid');
  if (!projects.length) {
    grid.innerHTML = '<div class="loading-state"><p>Không có dự án nào</p></div>';
    return;
  }

  grid.innerHTML = projects.map(p => `
    <div class="project-card" onclick="openProject('${p.key}')" id="proj-${p.key}">
      <span class="project-key">${p.key}</span>
      <p class="project-name">${p.name}</p>
      <div class="project-meta">
        <div class="project-pic">
          ${p.pic ? `
            <div class="avatar">${initials(p.pic.name)}</div>
            <span>${p.pic.name}</span>
          ` : `<span style="color:var(--text-muted)">Chưa có PIC</span>`}
        </div>
        <span class="health-badge health-${p.health || 'ON_TRACK'}">${healthLabel(p.health)}</span>
      </div>
    </div>
  `).join('');
}

function filterProjects() {
  const keyword = document.getElementById('projectSearch').value.toLowerCase();
  const filtered = keyword
    ? state.allProjects.filter(p =>
      p.name.toLowerCase().includes(keyword) ||
      p.key.toLowerCase().includes(keyword)
    )
    : state.allProjects;
  renderProjects(filtered);
}

function openProject(key) {
  // Chuyển sang tab planning với project đã chọn
  switchTab('planning');
  document.getElementById('planProject').value = key;
  onPlanProjectChange();
}

function populateProjectDropdowns(projects) {
  const ids = ['planProject', 'progressProject', 'dashProject'];
  const filtered = projects.filter(p => state.config.selectedProjects.includes(p.key));
  ids.forEach(id => {
    const sel = document.getElementById(id);
    const firstOpt = sel.options[0];
    sel.innerHTML = '';
    sel.appendChild(firstOpt);
    filtered.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.key;
      opt.textContent = `[${p.key}] ${p.name.substring(0, 45)}...`;
      sel.appendChild(opt);
    });
  });
}

// ============================================================
// Planning Tab
// ============================================================
async function onPlanProjectChange() {
  const key = document.getElementById('planProject').value;
  state.planProjectKey = key;
  if (!key) {
    document.getElementById('planExistingIssues').style.display = 'none';
    return;
  }

  document.getElementById('btnRescanMembers').style.display = 'block';
  await loadPlanMembers(key, false);
  await loadPlanExistingIssues();
}

async function loadPlanExistingIssues() {
  const key = state.planProjectKey;
  if (!key) return;
  
  const container = document.getElementById('planExistingIssues');
  const listEl = document.getElementById('planExistingIssuesList');
  container.style.display = 'block';
  listEl.innerHTML = '<div class="loading-state" style="padding:1rem 0"><div class="spinner" style="width:20px;height:20px"></div><p>Đang tải task...</p></div>';
  
  try {
    // Chỉ lấy task đang mở
    const res = await fetch(`${API}/issues/${key}?status=STARTED&force=true`);
    const { data } = await res.json();
    const issues = data?.issues || [];
    
    if (!issues.length) {
      listEl.innerHTML = '<div class="empty-state" style="padding:1rem 0">Không có task nào đang mở</div>';
      return;
    }
    
    listEl.innerHTML = issues.map(i => `
      <div class="mgmt-item" style="padding:0.5rem">
        <div class="mgmt-item-info">
          <div class="mgmt-item-title" style="font-size:0.8rem">${i.code} - ${i.title}</div>
          <div class="mgmt-item-desc" style="display:flex;justify-content:space-between;margin-top:0.25rem">
            <span>👤 ${i.assignee || '—'}</span>
            <span style="color:var(--amber-500)">Trạng thái: ${i.state}</span>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state" style="padding:1rem 0;color:var(--rose-500)">Lỗi: ${err.message}</div>`;
  }
}

async function loadPlanMembers(key, rescan) {
  const membersList = document.getElementById('planMembersList');
  membersList.innerHTML = '<p class="hint-text">Đang tải nhân sự...</p>';

  try {
    const res = await fetch(`${API}/members/${key}?rescan=${rescan}`);
    const { data, source, hint } = await res.json();
    state.planMembers = data || [];

    if (!data.length) {
      membersList.innerHTML = `<p class="hint-text">${hint || 'Chưa có nhân sự. Tạo file input/${key}.json'}</p>`;
      return;
    }

    membersList.innerHTML = data.map(m => `
      <div class="member-chip">
        <div class="avatar" style="background:${avatarColor(m.name)}">${initials(m.name)}</div>
        <span style="font-size:0.82rem">${m.name}</span>
        <span class="member-role">${m.role || 'GV'}</span>
      </div>
    `).join('');

    if (source === 'cache') showToast('⚡ Nhân sự từ cache', 'info');
    else showToast(`✅ Đã tải ${data.length} nhân sự`, 'success');
  } catch (err) {
    membersList.innerHTML = `<p class="hint-text">❌ Lỗi: ${err.message}</p>`;
  }
}

async function rescanMembers() {
  const key = state.planProjectKey;
  if (!key) return;
  await loadPlanMembers(key, true);
  showToast('🔄 Đã quét lại nhân sự', 'info');
}

async function generatePlan() {
  const projectKey = document.getElementById('planProject').value;
  const idea = document.getElementById('planIdea').value.trim();
  const weekVal = document.getElementById('planWeek').value;

  if (!projectKey) { showToast('⚠️ Chọn dự án trước', 'error'); return; }
  if (!idea) { showToast('⚠️ Nhập ý tưởng trước', 'error'); return; }
  if (!state.planMembers.length) { showToast('⚠️ Chưa có nhân sự cho dự án này', 'error'); return; }

  // Lấy issues hiện tại để AI tham khảo
  let existingIssues = [];
  try {
    const issRes = await fetch(`${API}/issues/${projectKey}?status=STARTED`);
    const { data } = await issRes.json();
    existingIssues = data?.issues || [];
  } catch (e) { }

  const project = state.allProjects.find(p => p.key === projectKey);
  const projectName = project?.name || projectKey;
  const weekDates = weekVal ? getWeekDates(weekVal) : [];

  // Hiển thị AI modal
  showAIModal();
  animateAIProgress();

  try {
    // Bước 1: Lấy prompt từ server
    const res = await fetch(`${API}/ai/generate-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectKey, projectName,
        members: state.planMembers,
        idea, week: weekVal,
        weekDates: weekDates.join(' → '),
        existingIssues
      })
    });

    const { prompt, meta } = await res.json();

    updateAIStatus('AI đang tạo kế hoạch tuần...');

    // Bước 2: Gọi Antigravity AI (window.__antigravity hoặc fetch streaming)
    const planJson = await callAntigravityAI(prompt);

    closeAIModal();

    if (planJson) {
      state.planData = planJson;
      state.planData._meta = { projectKey, projectName, week: weekVal, weekDates };
      renderPlanPreview(planJson, projectName, weekVal, weekDates);
      showToast('✅ Kế hoạch đã được tạo thành công!', 'success');
    }
  } catch (err) {
    closeAIModal();
    showToast(`❌ Lỗi: ${err.message}`, 'error');
    console.error(err);
  }
}

async function callAntigravityAI(prompt) {
  // Gọi server-side AI endpoint với structured data
  updateAIStatus('Đang kết nối AI...');

  const projectKey = document.getElementById('planProject').value;
  const project = state.allProjects.find(p => p.key === projectKey);
  const weekVal = document.getElementById('planWeek').value;
  const idea = document.getElementById('planIdea').value.trim();

  const response = await fetch('/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      members: state.planMembers,
      idea,
      week: weekVal,
      projectName: project?.name || projectKey,
      projectKey
    })
  });

  if (response.ok) {
    const data = await response.json();
    if (data.result) return data.result;
  }

  // Fallback: Tạo kế hoạch mẫu thông minh dựa trên input
  return generateSmartMockPlan(prompt);
}

function generateSmartMockPlan(prompt) {
  // Fallback thông minh khi AI không available
  const members = state.planMembers;
  const idea = document.getElementById('planIdea').value;
  const weekVal = document.getElementById('planWeek').value;
  const weekDates = weekVal ? getWeekDates(weekVal) : ['2026-07-07', '2026-07-08', '2026-07-09', '2026-07-10', '2026-07-11'];
  const dayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu'];

  // Phân tích ý tưởng để tạo tasks phù hợp
  const keywords = idea.toLowerCase();
  const tasks = [];

  members.forEach((member, idx) => {
    const day = dayNames[idx % 5];
    const date = weekDates[idx % 5];
    tasks.push({
      title: `${extractTaskFromIdea(idea, idx)} - ${member.name}`,
      description: `Phụ trách bởi ${member.name} (${member.role || 'Giảng viên'})`,
      assignee: member.name,
      assigneeEmail: member.email,
      day,
      hours: member.role?.includes('Senior') ? 4 : 3,
      priority: idx === 0 ? 'HIGH' : 'MEDIUM',
      dueDate: date
    });
  });

  // Thêm task chung
  tasks.push({
    title: 'Họp đồng bộ tiến độ tuần',
    description: 'Review tiến độ các công việc, giải quyết vướng mắc',
    assignee: members[0]?.name || 'Quản lý',
    assigneeEmail: members[0]?.email || '',
    day: 'Thứ Sáu',
    hours: 1,
    priority: 'MEDIUM',
    dueDate: weekDates[4] || weekDates[weekDates.length - 1]
  });

  return {
    weekSummary: `Tuần này tập trung: ${idea.substring(0, 80)}...`,
    tasks,
    notes: 'Kế hoạch được tạo tự động. Hãy review và điều chỉnh trước khi đẩy lên MCP.'
  };
}

function extractTaskFromIdea(idea, idx) {
  const verbs = ['Xây dựng', 'Hoàn thiện', 'Review', 'Chuẩn bị', 'Cập nhật', 'Kiểm tra'];
  const nouns = idea.split(/[,;.]/)[idx] || idea.substring(idx * 20, idx * 20 + 30);
  const verb = verbs[idx % verbs.length];
  return `${verb} ${nouns.trim().substring(0, 40)}`;
}

function renderPlanPreview(plan, projectName, week, weekDates) {
  const container = document.getElementById('planContent');
  document.getElementById('planActions').style.display = 'flex';

  const dayColors = {
    'Thứ Hai': '#6366f1', 'Thứ Ba': '#8b5cf6', 'Thứ Tư': '#10b981',
    'Thứ Năm': '#f59e0b', 'Thứ Sáu': '#0ea5e9'
  };

  container.innerHTML = `
    <div class="plan-summary-box">
      <strong>📌 Mục tiêu tuần:</strong> ${plan.weekSummary}
    </div>
    <div class="plan-table-wrapper">
      <table class="plan-table">
        <thead>
          <tr>
            <th>Công việc</th>
            <th>Người phụ trách</th>
            <th>Ngày</th>
            <th>Giờ</th>
            <th>Ưu tiên</th>
            <th>Deadline</th>
          </tr>
        </thead>
        <tbody>
          ${plan.tasks.map(t => `
            <tr>
              <td>
                <div style="font-weight:500">${t.title}</div>
                ${t.description ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.2rem">${t.description}</div>` : ''}
              </td>
              <td>
                <div style="display:flex;align-items:center;gap:0.5rem">
                  <div class="avatar" style="background:${avatarColor(t.assignee)};width:22px;height:22px;font-size:0.6rem">${initials(t.assignee)}</div>
                  <span style="font-size:0.82rem">${t.assignee}</span>
                </div>
              </td>
              <td>
                <span style="color:${dayColors[t.day] || '#6366f1'};font-weight:600;font-size:0.82rem">${t.day}</span>
              </td>
              <td style="text-align:center;font-weight:700;color:var(--text-secondary)">${t.hours}h</td>
              <td><span class="priority-badge priority-${t.priority}">${t.priority}</span></td>
              <td style="font-size:0.78rem;color:var(--text-muted)">${t.dueDate || ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    ${plan.notes ? `<div style="margin-top:1rem;padding:0.75rem 1rem;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.2);border-radius:8px;font-size:0.82rem;color:var(--amber-500)">💡 ${plan.notes}</div>` : ''}
  `;
}

async function savePlan() {
  if (!state.planData) return;
  const { projectKey, projectName, week } = state.planData._meta;
  const weekStr = week.replace('-', '').replace('W', 'W');
  const filename = `plan_${weekStr}_${projectKey}.md`;
  const content = buildMarkdown(state.planData, projectName, week);

  try {
    const res = await fetch(`${API}/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, content, projectKey, week })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`💾 Đã lưu: ${filename}`, 'success');
      loadSavedPlans();
    }
  } catch (err) {
    showToast('❌ Lỗi lưu file', 'error');
  }
}

function buildMarkdown(plan, projectName, week) {
  const now = new Date().toLocaleString('vi-VN');
  let md = `# Kế Hoạch Tuần - ${projectName}\n\n`;
  md += `**Tuần:** ${week}  \n`;
  md += `**Tạo lúc:** ${now}  \n\n`;
  md += `## Mục Tiêu Tuần\n\n${plan.weekSummary}\n\n`;
  md += `## Phân Công Công Việc\n\n`;
  md += `| Công việc | Người phụ trách | Ngày | Giờ | Ưu tiên | Deadline |\n`;
  md += `|-----------|-----------------|------|-----|---------|----------|\n`;
  plan.tasks.forEach(t => {
    md += `| ${t.title} | ${t.assignee} | ${t.day} | ${t.hours}h | ${t.priority} | ${t.dueDate || '-'} |\n`;
  });
  if (plan.notes) md += `\n## Ghi Chú\n\n${plan.notes}\n`;
  return md;
}

function downloadPlan() {
  if (!state.planData) return;
  const { projectKey, projectName, week } = state.planData._meta;
  const content = buildMarkdown(state.planData, projectName, week);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `plan_${week.replace('-', '')}_${projectKey}.md`;
  a.click();
  showToast('⬇️ Đang tải file .md', 'success');
}

async function pushToMCP() {
  if (!state.planData) return;
  const { projectKey } = state.planData._meta;

  await savePlan(); // Lưu trước

  const tasks = state.planData.tasks.map(t => ({
    title: t.title,
    description: t.description || '',
    assigneeEmail: t.assigneeEmail || '',
    dueDate: t.dueDate || '',
    priority: t.priority || 'MEDIUM'
  }));

  const filename = buildFilename(state.planData._meta);

  try {
    showToast('🚀 Đang đẩy lên MCP...', 'info');
    const res = await fetch(`${API}/plans/${filename}/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasks, projectKey })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`✅ Đã tạo ${data.pushed} issues trên MCP!`, 'success');
    }
  } catch (err) {
    showToast('❌ Lỗi khi đẩy lên MCP: ' + err.message, 'error');
  }
}

function buildFilename(meta) {
  const weekStr = meta.week.replace('-', '').replace('W', 'W');
  return `plan_${weekStr}_${meta.projectKey}.md`;
}

async function loadSavedPlans() {
  try {
    const res = await fetch(`${API}/plans`);
    const { data } = await res.json();
    const container = document.getElementById('savedPlansList');

    if (!data.length) {
      container.innerHTML = '<p class="hint-text">Chưa có kế hoạch nào được lưu</p>';
      return;
    }

    container.innerHTML = data.map(f => `
      <div class="saved-plan-item">
        <span class="plan-filename">📄 ${f.filename}</span>
        <span class="plan-date">${new Date(f.modified).toLocaleDateString('vi-VN')}</span>
        <button class="btn btn-ghost btn-sm" onclick="viewPlan('${f.filename}')">Xem</button>
      </div>
    `).join('');
  } catch (err) { }
}

async function viewPlan(filename) {
  try {
    const res = await fetch(`${API}/plans/${encodeURIComponent(filename)}`);
    const { data } = await res.json();
    document.getElementById('mdModalTitle').textContent = filename;
    document.getElementById('mdModalContent').textContent = data.content;
    document.getElementById('mdModal').style.display = 'flex';
  } catch (err) {
    showToast('❌ Không đọc được file', 'error');
  }
}

function closeMdModal(e) {
  if (e.target.id === 'mdModal') document.getElementById('mdModal').style.display = 'none';
}

async function pushSavedPlanToMCP() {
  const filename = document.getElementById('mdModalTitle').textContent;
  const content = document.getElementById('mdModalContent').textContent;
  
  if (!filename || !content) return;
  
  const match = filename.match(/plan_([^_]+)_(.+)\.md$/);
  if (!match) {
    showToast('❌ Tên file không hợp lệ để trích xuất projectKey', 'error');
    return;
  }
  const projectKey = match[2];
  
  const tasks = [];
  const lines = content.split('\n');
  let inTable = false;
  
  for (const line of lines) {
    if (line.trim().startsWith('| Công việc')) {
      inTable = true;
      continue;
    }
    if (inTable && line.trim().startsWith('|---')) continue;
    
    if (inTable && line.trim().startsWith('|')) {
      const parts = line.split('|').map(p => p.trim());
      if (parts.length >= 7) {
        tasks.push({
          title: parts[1],
          assigneeEmail: '', // MCP sẽ fallback
          dueDate: parts[6] === '-' ? '' : parts[6],
          priority: parts[5],
          description: `👤 Phân công: ${parts[2]}\n📅 Ngày: ${parts[3]}\n⏱️ Giờ dự kiến: ${parts[4]}`
        });
      }
    } else if (inTable && line.trim() === '') {
      inTable = false;
    }
  }
  
  if (!tasks.length) {
    showToast('⚠️ Không tìm thấy công việc nào trong file', 'error');
    return;
  }
  
  try {
    const btn = document.getElementById('btnPushSavedPlan');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:14px;height:14px;border-width:2px;display:inline-block"></div> Đang đẩy...';
    
    showToast('🚀 Đang đẩy lên MCP...', 'info');
    const res = await fetch(`${API}/plans/${filename}/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasks, projectKey })
    });
    const data = await res.json();
    
    if (data.success) {
      showToast(`✅ Đã đồng bộ ${data.pushed} task lên MCP!`, 'success');
      document.getElementById('mdModal').style.display = 'none';
    } else {
      throw new Error(data.error || 'Lỗi không xác định');
    }
  } catch (err) {
    showToast('❌ Lỗi: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('btnPushSavedPlan');
    btn.disabled = false;
    btn.innerHTML = '🚀 Đồng bộ task lên MCP';
  }
}

// ============================================================
// Progress Tab
// ============================================================
async function loadProgress(force = false) {
  const projectKey = document.getElementById('progressProject').value;
  const status = document.getElementById('progressStatus').value;

  if (!projectKey) {
    // Load tất cả projects
    await loadAllProgressIssues(force, status);
    return;
  }

  document.getElementById('progressList').innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Đang tải...</p></div>';

  try {
    const url = `${API}/issues/${projectKey}?status=${status}&force=${force}`;
    const res = await fetch(url);
    const { data } = await res.json();
    state.progressIssues = data?.issues || [];
    renderProgress(state.progressIssues);
    updateProgressSummary(state.progressIssues);
    populateMemberFilter(state.progressIssues);
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
}

async function loadAllProgressIssues(force, status) {
  if (!state.allProjects.length) {
    showToast('⚠️ Hãy tải dự án trước', 'error');
    return;
  }

  document.getElementById('progressList').innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Đang tải tất cả dự án...</p></div>';

  const allIssues = [];
  const projectsToLoad = state.allProjects
    .filter(p => state.config.selectedProjects.includes(p.key))
    .slice(0, 5); // Giới hạn 5 để tránh quá tải

  for (const p of projectsToLoad) {
    try {
      const url = `${API}/issues/${p.key}?status=${status}&force=${force}`;
      const res = await fetch(url);
      const { data } = await res.json();
      if (data?.issues) {
        allIssues.push(...data.issues.map(i => ({ ...i, _project: p.key, _projectName: p.name })));
      }
    } catch (e) { }
  }

  state.progressIssues = allIssues;
  renderProgress(allIssues);
  updateProgressSummary(allIssues);
  populateMemberFilter(allIssues);
}

function renderProgress(issues) {
  const list = document.getElementById('progressList');
  if (!issues.length) {
    list.innerHTML = '<div class="loading-state"><p>Không có công việc nào</p></div>';
    return;
  }

  const stateClass = {
    'Đang làm': 'started', 'Hoàn thành': 'completed',
    'Chưa bắt đầu': 'unstarted', 'Hủy': 'cancelled'
  };

  list.innerHTML = issues.map(issue => {
    const isOverdue = issue.dueDate && new Date(issue.dueDate) < new Date() && issue.state !== 'Hoàn thành';
    const dueStr = issue.dueDate ? new Date(issue.dueDate).toLocaleDateString('vi-VN') : '';
    return `
      <div class="issue-card">
        <div>
          <div class="issue-code">${issue.code} ${issue._project ? `• ${issue._project}` : ''}</div>
          <div class="issue-title">${issue.title}</div>
        </div>
        <span class="state-badge state-${stateClass[issue.state] || 'unstarted'}">${issue.state}</span>
        <span class="assignee-tag">${issue.assignee ? `👤 ${issue.assignee}` : '—'}</span>
        <span class="due-tag ${isOverdue ? 'due-overdue' : ''}">${dueStr ? `📅 ${dueStr}` : ''}</span>
      </div>
    `;
  }).join('');
}

function updateProgressSummary(issues) {
  const total = issues.length;
  const done = issues.filter(i => i.state === 'Hoàn thành').length;
  const inProgress = issues.filter(i => i.state === 'Đang làm').length;
  const overdue = issues.filter(i => i.dueDate && new Date(i.dueDate) < new Date() && i.state !== 'Hoàn thành').length;

  document.getElementById('progressSummary').innerHTML = `
    <div class="stat-card">
      <div class="stat-value">${total}</div>
      <div class="stat-label">Tổng công việc</div>
    </div>
    <div class="stat-card">
      <div class="stat-value" style="background:var(--gradient-accent);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${done}</div>
      <div class="stat-label">Hoàn thành</div>
    </div>
    <div class="stat-card">
      <div class="stat-value" style="background:linear-gradient(135deg,#6366f1,#818cf8);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${inProgress}</div>
      <div class="stat-label">Đang làm</div>
    </div>
    <div class="stat-card">
      <div class="stat-value" style="background:var(--gradient-warm);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${overdue}</div>
      <div class="stat-label">Quá hạn</div>
    </div>
  `;
}

function populateMemberFilter(issues) {
  const members = [...new Set(issues.filter(i => i.assignee).map(i => i.assignee))];
  const sel = document.getElementById('progressMember');
  const firstOpt = sel.options[0];
  sel.innerHTML = '';
  sel.appendChild(firstOpt);
  members.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    sel.appendChild(opt);
  });
}

function filterProgressByMember() {
  const member = document.getElementById('progressMember').value;
  const filtered = member ? state.progressIssues.filter(i => i.assignee === member) : state.progressIssues;
  renderProgress(filtered);
  updateProgressSummary(filtered);
}

// ============================================================
// Dashboard Tab
// ============================================================
async function loadDashboard() {
  const from = document.getElementById('dashFrom').value;
  const to = document.getElementById('dashTo').value;
  const projectKey = document.getElementById('dashProject').value;

  const grid = document.getElementById('dashboardGrid');
  grid.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Đang phân tích dữ liệu...</p></div>';

  try {
    // Lấy báo cáo ngày
    const dates = getDateRange(from, to);
    const allReports = [];

    for (const date of dates.slice(-7)) { // Tối đa 7 ngày gần nhất
      try {
        const url = `${API}/reports?date=${date}&dept=${state.dept}`;
        const res = await fetch(url);
        const { data } = await res.json();
        if (data?.reports) allReports.push(...data.reports.map(r => ({ ...r, date })));
      } catch (e) { }
    }

    // Nếu không có data thật, dùng data mẫu
    const reports = allReports.length > 0 ? allReports : generateSampleReports();
    renderDashboard(reports);
  } catch (err) {
    grid.innerHTML = `<div class="loading-state"><p>❌ ${err.message}</p></div>`;
  }
}

function generateSampleReports() {
  // Dữ liệu mẫu cho demo dashboard
  return [
    { user: 'Trịnh Quốc Hải', email: 'haitq@rikkeieducation.com', stats: { total: 8, done: 7, hours: 8 }, date: '2026-06-30' },
    { user: 'Lại Trung Lâm', email: 'laitrunglamjr@gmail.com', stats: { total: 3, done: 3, hours: 8 }, date: '2026-06-30' },
    { user: 'Hoàng Thị Hữu', email: 'hauht@rikkeieducation.com', stats: { total: 6, done: 6, hours: 8 }, date: '2026-06-30' },
    { user: 'Phan Ngọc Tài', email: 'taipn@rikkeiedu.io.vn', stats: { total: 4, done: 0, hours: 6 }, date: '2026-06-30' },
    { user: 'Giáp Thị Minh Hưng', email: 'hanggtm@rikkeieducation.com', stats: { total: 4, done: 3, hours: 6.5 }, date: '2026-06-30' },
    { user: 'Hồ Xuân Hùng', email: 'hunghx@rikkeieducation.com', stats: { total: 5, done: 4, hours: 7 }, date: '2026-06-29' },
  ];
}

function renderDashboard(reports) {
  // Tập hợp danh sách các nhân sự được chọn từ config
  const validMembers = new Set();
  Object.values(state.config.selectedMembers || {}).forEach(arr => {
    arr.forEach(m => validMembers.add(m));
  });

  // Gộp theo thành viên
  const memberMap = {};
  reports.forEach(r => {
    if (!validMembers.has(r.user)) return; // Bỏ qua nếu không có trong danh sách theo dõi
    
    if (!memberMap[r.user]) {
      memberMap[r.user] = { name: r.user, totalTasks: 0, doneTasks: 0, totalHours: 0, days: 0 };
    }
    const m = memberMap[r.user];
    m.totalTasks += r.stats?.total || 0;
    m.doneTasks += r.stats?.done || 0;
    m.totalHours += r.stats?.hours || 0;
    m.days++;
  });

  const members = Object.values(memberMap).map(m => {
    const completionRate = m.totalTasks > 0 ? Math.round((m.doneTasks / m.totalTasks) * 100) : 0;
    const avgHours = m.days > 0 ? +(m.totalHours / m.days).toFixed(1) : 0;
    // Tính điểm: 70% dựa trên tỉ lệ hoàn thành, 30% dựa trên giờ làm việc
    const score = Math.round((m.doneTasks / Math.max(m.totalTasks, 1)) * 70 + Math.min(avgHours / 8, 1) * 30);
    return { ...m, completionRate, avgHours, score };
  }).sort((a, b) => b.score - a.score);

  const maxTasks = Math.max(...members.map(m => m.doneTasks), 1);
  const maxHours = Math.max(...members.map(m => m.totalHours), 1);

  const grid = document.getElementById('dashboardGrid');
  grid.innerHTML = `
    <!-- Biểu đồ task hoàn thành -->
    <div class="dash-card">
      <div class="dash-card-title">📊 Số Task Hoàn Thành</div>
      <div class="bar-chart">
        ${members.map(m => `
          <div class="bar-row">
            <span class="bar-label" title="${m.name}">${m.name.split(' ').slice(-2).join(' ')}</span>
            <div class="bar-track">
              <div class="bar-fill" style="width:${(m.doneTasks / maxTasks * 100).toFixed(1)}%"></div>
            </div>
            <span class="bar-value">${m.doneTasks}</span>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- Biểu đồ giờ làm việc -->
    <div class="dash-card">
      <div class="dash-card-title">⏱️ Tổng Giờ Làm Việc</div>
      <div class="bar-chart">
        ${members.map(m => `
          <div class="bar-row">
            <span class="bar-label" title="${m.name}">${m.name.split(' ').slice(-2).join(' ')}</span>
            <div class="bar-track">
              <div class="bar-fill" style="width:${(m.totalHours / maxHours * 100).toFixed(1)}%;background:var(--gradient-accent)"></div>
            </div>
            <span class="bar-value">${m.totalHours}h</span>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- Leaderboard -->
    <div class="dash-card">
      <div class="dash-card-title">🏆 Bảng Xếp Hạng Hiệu Năng</div>
      <div class="leaderboard">
        ${members.map((m, i) => `
          <div class="leaderboard-item">
            <div class="rank rank-${i < 3 ? i + 1 : 'other'}">${i + 1}</div>
            <div class="avatar" style="background:${avatarColor(m.name)}">${initials(m.name)}</div>
            <div class="lb-info">
              <div class="lb-name">${m.name}</div>
              <div class="lb-meta">${m.doneTasks}/${m.totalTasks} tasks • ${m.totalHours}h • ${m.completionRate}% hoàn thành</div>
            </div>
            <div class="lb-score">
              <div class="score-value">${m.score}</div>
              <div class="score-label">điểm</div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- AI Nhận xét -->
    <div class="dash-card">
      <div class="dash-card-title">🤖 Nhận Xét AI Về Hiệu Năng</div>
      <div class="ai-comments">
        ${members.map(m => {
    const scoreClass = m.score >= 80 ? 'score-high' : m.score >= 50 ? 'score-mid' : 'score-low';
    const comment = generateAIComment(m);
    return `
            <div class="ai-comment-card" style="border-left-color:${m.score >= 80 ? 'var(--emerald-500)' : m.score >= 50 ? 'var(--amber-500)' : 'var(--rose-500)'}">
              <div class="ai-comment-header">
                <div class="avatar" style="width:24px;height:24px;font-size:0.62rem;background:${avatarColor(m.name)}">${initials(m.name)}</div>
                <span class="ai-comment-name">${m.name}</span>
                <span class="ai-comment-score ${scoreClass}">${m.score}/100</span>
              </div>
              <p class="ai-comment-text">${comment}</p>
            </div>
          `;
  }).join('')}
      </div>
    </div>
  `;

  // Animate bars
  setTimeout(() => {
    document.querySelectorAll('.bar-fill').forEach(el => {
      const w = el.style.width;
      el.style.width = '0%';
      setTimeout(() => el.style.width = w, 50);
    });
  }, 100);
}

function generateAIComment(member) {
  const { name, completionRate, avgHours, doneTasks, totalTasks, score } = member;
  const firstName = name.split(' ').pop();

  if (score >= 85) {
    return `${firstName} thể hiện hiệu năng xuất sắc với tỷ lệ hoàn thành ${completionRate}%. Đây là nguồn lực mạnh của dự án. Có thể giao thêm trách nhiệm mentor cho các thành viên khác.`;
  } else if (score >= 70) {
    return `${firstName} làm việc ổn định với ${doneTasks}/${totalTasks} tasks hoàn thành. Nên tập trung vào việc giảm thời gian xử lý mỗi task và chú ý deadline.`;
  } else if (score >= 50) {
    return `${firstName} cần cải thiện tỷ lệ hoàn thành công việc (${completionRate}%). Đề xuất check-in hàng ngày để phát hiện vướng mắc sớm hơn.`;
  } else {
    return `${firstName} đang gặp khó khăn với chỉ ${completionRate}% tasks hoàn thành. Cần ưu tiên họp 1-1 để tìm hiểu nguyên nhân và hỗ trợ kịp thời.`;
  }
}

function getDateRange(from, to) {
  const dates = [];
  const d = new Date(from);
  const end = new Date(to);
  while (d <= end) {
    dates.push(d.toISOString().split('T')[0]);
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

// ============================================================
// AI Modal
// ============================================================
function showAIModal() {
  document.getElementById('aiModal').style.display = 'flex';
  document.getElementById('aiProgressFill').style.width = '0%';
}

function closeAIModal() {
  document.getElementById('aiModal').style.display = 'none';
}

function updateAIStatus(msg) {
  document.getElementById('aiModalStatus').textContent = msg;
}

function animateAIProgress() {
  const steps = [
    { pct: 15, msg: 'Đang phân tích ý tưởng...', delay: 300 },
    { pct: 40, msg: 'Xem xét nhân sự và công việc...', delay: 800 },
    { pct: 65, msg: 'AI đang tạo kế hoạch tối ưu...', delay: 1500 },
    { pct: 85, msg: 'Đang phân công công việc...', delay: 2200 },
    { pct: 95, msg: 'Hoàn thiện kế hoạch...', delay: 2800 },
  ];

  steps.forEach(({ pct, msg, delay }) => {
    setTimeout(() => {
      if (document.getElementById('aiModal').style.display !== 'none') {
        document.getElementById('aiProgressFill').style.width = pct + '%';
        updateAIStatus(msg);
      }
    }, delay);
  });
}

// ============================================================
// Toast
// ============================================================
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'none';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ============================================================
// Utilities
// ============================================================
function initials(name) {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarColor(name) {
  const colors = [
    'linear-gradient(135deg,#6366f1,#8b5cf6)',
    'linear-gradient(135deg,#10b981,#0ea5e9)',
    'linear-gradient(135deg,#f59e0b,#f97316)',
    'linear-gradient(135deg,#f43f5e,#ec4899)',
    'linear-gradient(135deg,#06b6d4,#6366f1)',
    'linear-gradient(135deg,#84cc16,#10b981)',
  ];
  let hash = 0;
  for (const c of (name || '')) hash = (hash + c.charCodeAt(0)) * 31;
  return colors[Math.abs(hash) % colors.length];
}

function healthLabel(h) {
  return { ON_TRACK: 'Đúng tiến độ', AT_RISK: 'Có rủi ro', OFF_TRACK: 'Chậm tiến độ' }[h] || h;
}

function getDateRange(from, to) {
  const dates = [];
  const d = new Date(from);
  const end = new Date(to);
  while (d <= end) {
    dates.push(d.toISOString().split('T')[0]);
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

// ============================================================
// AI Modal
// ============================================================
function showAIModal() {
  document.getElementById('aiModal').style.display = 'flex';
  document.getElementById('aiProgressFill').style.width = '0%';
}

function closeAIModal() {
  document.getElementById('aiModal').style.display = 'none';
}

function updateAIStatus(msg) {
  document.getElementById('aiModalStatus').textContent = msg;
}

function animateAIProgress() {
  const steps = [
    { pct: 15, msg: 'Đang phân tích ý tưởng...', delay: 300 },
    { pct: 40, msg: 'Xem xét nhân sự và công việc...', delay: 800 },
    { pct: 65, msg: 'AI đang tạo kế hoạch tối ưu...', delay: 1500 },
    { pct: 85, msg: 'Đang phân công công việc...', delay: 2200 },
    { pct: 95, msg: 'Hoàn thiện kế hoạch...', delay: 2800 },
  ];

  steps.forEach(({ pct, msg, delay }) => {
    setTimeout(() => {
      if (document.getElementById('aiModal').style.display !== 'none') {
        document.getElementById('aiProgressFill').style.width = pct + '%';
        updateAIStatus(msg);
      }
    }, delay);
  });
}

// ============================================================
// Toast
// ============================================================
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'none';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ============================================================
// Utilities
// ============================================================
function initials(name) {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarColor(name) {
  const colors = [
    'linear-gradient(135deg,#6366f1,#8b5cf6)',
    'linear-gradient(135deg,#10b981,#0ea5e9)',
    'linear-gradient(135deg,#f59e0b,#f97316)',
    'linear-gradient(135deg,#f43f5e,#ec4899)',
    'linear-gradient(135deg,#06b6d4,#6366f1)',
    'linear-gradient(135deg,#84cc16,#10b981)',
  ];
  let hash = 0;
  for (const c of (name || '')) hash = (hash + c.charCodeAt(0)) * 31;
  return colors[Math.abs(hash) % colors.length];
}

function healthLabel(h) {
  return { ON_TRACK: 'Đúng tiến độ', AT_RISK: 'Có rủi ro', OFF_TRACK: 'Chậm tiến độ' }[h] || h;
}
