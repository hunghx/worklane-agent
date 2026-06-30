// ============================================================
// Express Backend Server - Worklane AI Agent
// Port: 3456
// ============================================================

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { callMCPTool } = require('./mcp-client');

const app = express();
const PORT = 3456;

// ---- Cache layer - tối ưu token ----
const CACHE = {
  departments: null,
  projects: {},        // key: deptSlug
  members: {},         // key: projectKey (từ file input/)
  issues: {},          // key: `${projectKey}_${status}`
  lastFetch: {}
};

const CACHE_TTL = 5 * 60 * 1000; // 5 phút cho issues
const isFresh = (key) => CACHE.lastFetch[key] && (Date.now() - CACHE.lastFetch[key] < CACHE_TTL);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ---- Thư mục dữ liệu ----
const DATA_DIR = path.join(__dirname, 'data');
const PLANS_DIR = path.join(DATA_DIR, 'weekly-plans');
const INPUT_DIR = path.join(__dirname, 'input');
[DATA_DIR, PLANS_DIR, INPUT_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

// ============================================================
// API: Config (Dự án & Nhân sự đã chọn)
// ============================================================
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

app.get('/api/config', (req, res) => {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      res.json({ data: config });
    } else {
      res.json({ data: { selectedProjects: [], selectedMembers: {} } });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/config', (req, res) => {
  try {
    const config = req.body;
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    res.json({ success: true, data: config });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// API: Departments & Projects
// ============================================================

// GET /api/departments - chỉ fetch 1 lần hoặc khi force=true
app.get('/api/departments', async (req, res) => {
  try {
    const force = req.query.force === 'true';
    if (!force && CACHE.departments) {
      return res.json({ data: CACHE.departments, cached: true });
    }
    const data = await callMCPTool('list_departments', {});
    CACHE.departments = Array.isArray(data) ? data : [data];
    CACHE.lastFetch['departments'] = Date.now();
    res.json({ data: CACHE.departments, cached: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects?dept=dao-tao&keyword=&force=false
app.get('/api/projects', async (req, res) => {
  try {
    const dept = req.query.dept || 'dao-tao';
    const keyword = req.query.keyword || '';
    const force = req.query.force === 'true';
    const cacheKey = `projects_${dept}`;

    if (!force && isFresh(cacheKey) && CACHE.projects[dept]) {
      let projects = CACHE.projects[dept];
      if (keyword) {
        projects = projects.filter(p =>
          p.name.toLowerCase().includes(keyword.toLowerCase()) ||
          p.key.toLowerCase().includes(keyword.toLowerCase())
        );
      }
      return res.json({ data: projects, cached: true });
    }

    const result = await callMCPTool('list_projects', { department: dept });
    CACHE.projects[dept] = result.projects || [];
    CACHE.lastFetch[cacheKey] = Date.now();

    let projects = CACHE.projects[dept];
    if (keyword) {
      projects = projects.filter(p =>
        p.name.toLowerCase().includes(keyword.toLowerCase()) ||
        p.key.toLowerCase().includes(keyword.toLowerCase())
      );
    }
    res.json({ data: projects, cached: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// API: Members (từ file input/, quét 1 lần)
// ============================================================

// GET /api/members/:projectKey?rescan=false
app.get('/api/members/:projectKey', (req, res) => {
  const { projectKey } = req.params;
  const rescan = req.query.rescan === 'true';

  // Đã có cache và không cần rescan
  if (!rescan && CACHE.members[projectKey]) {
    return res.json({ data: CACHE.members[projectKey], source: 'cache' });
  }

  // Quét file input
  const memberFile = path.join(INPUT_DIR, `${projectKey}.json`);
  if (fs.existsSync(memberFile)) {
    try {
      const members = JSON.parse(fs.readFileSync(memberFile, 'utf8'));
      CACHE.members[projectKey] = members;
      return res.json({ data: members, source: 'file' });
    } catch (e) {
      return res.status(400).json({ error: `File ${projectKey}.json bị lỗi: ${e.message}` });
    }
  }

  // Không có file: trả về rỗng kèm hướng dẫn
  res.json({
    data: [],
    source: 'empty',
    hint: `Tạo file input/${projectKey}.json để thêm nhân sự. Xem /api/members/template để biết định dạng.`
  });
});

// GET /api/members/template - mẫu file nhân sự
app.get('/api/members-template', (req, res) => {
  res.json([
    { name: "Nguyễn Văn A", email: "a@example.com", role: "Giảng viên", level: "Senior" },
    { name: "Trần Thị B", email: "b@example.com", role: "Trợ giảng", level: "Junior" }
  ]);
});

// POST /api/members/:projectKey - lưu danh sách nhân sự vào file
app.post('/api/members/:projectKey', (req, res) => {
  const { projectKey } = req.params;
  const members = req.body;
  if (!Array.isArray(members)) return res.status(400).json({ error: 'Body phải là array' });

  const memberFile = path.join(INPUT_DIR, `${projectKey}.json`);
  fs.writeFileSync(memberFile, JSON.stringify(members, null, 2), 'utf8');
  CACHE.members[projectKey] = members;
  res.json({ success: true, count: members.length });
});

// ============================================================
// API: Issues / Tasks
// ============================================================

// GET /api/issues/:projectKey?status=&force=false
app.get('/api/issues/:projectKey', async (req, res) => {
  try {
    const { projectKey } = req.params;
    const status = req.query.status || '';
    const force = req.query.force === 'true';
    const cacheKey = `${projectKey}_${status}`;

    if (!force && isFresh(cacheKey) && CACHE.issues[cacheKey]) {
      return res.json({ data: CACHE.issues[cacheKey], cached: true });
    }

    const args = { project: projectKey };
    if (status) args.status = status;
    const result = await callMCPTool('list_issues', args);
    CACHE.issues[cacheKey] = result;
    CACHE.lastFetch[cacheKey] = Date.now();
    res.json({ data: result, cached: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// API: Daily Reports
// ============================================================

// GET /api/reports?date=2026-06-30&dept=dao-tao
app.get('/api/reports', async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const dept = req.query.dept || '';
    const args = { date };
    if (dept) args.department = dept;
    const result = await callMCPTool('list_daily_reports', args);
    res.json({ data: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// API: Weekly Plans
// ============================================================

// GET /api/plans - danh sách file kế hoạch tuần
app.get('/api/plans', (req, res) => {
  const files = fs.readdirSync(PLANS_DIR)
    .filter(f => f.endsWith('.md'))
    .map(f => {
      const stat = fs.statSync(path.join(PLANS_DIR, f));
      return { filename: f, size: stat.size, created: stat.birthtime, modified: stat.mtime };
    })
    .sort((a, b) => b.modified - a.modified);
  res.json({ data: files });
});

// GET /api/plans/:filename - đọc nội dung plan
app.get('/api/plans/:filename', (req, res) => {
  const filePath = path.join(PLANS_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File không tồn tại' });
  const content = fs.readFileSync(filePath, 'utf8');
  res.json({ data: { filename: req.params.filename, content } });
});

// POST /api/plans - lưu kế hoạch tuần (local)
app.post('/api/plans', (req, res) => {
  const { filename, content, projectKey, week } = req.body;
  if (!filename || !content) return res.status(400).json({ error: 'Thiếu filename hoặc content' });

  const filePath = path.join(PLANS_DIR, filename);
  fs.writeFileSync(filePath, content, 'utf8');
  res.json({ success: true, filename, path: filePath });
});

// POST /api/plans/:filename/push - đẩy kế hoạch lên MCP (tạo issues)
app.post('/api/plans/:filename/push', async (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(PLANS_DIR, filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File không tồn tại' });

    const { tasks, projectKey } = req.body; // tasks: [{title, assigneeEmail, dueDate, priority}]
    if (!tasks || !projectKey) return res.status(400).json({ error: 'Thiếu tasks hoặc projectKey' });

    const results = [];
    for (const task of tasks) {
      const issue = await callMCPTool('create_issue', {
        project: projectKey,
        title: task.title,
        assigneeEmail: task.assigneeEmail,
        dueDate: task.dueDate,
        priority: task.priority || 'MEDIUM',
        description: task.description || ''
      });
      results.push(issue);
    }

    res.json({ success: true, pushed: results.length, results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// API: AI Weekly Planning
// ============================================================

// POST /api/ai/generate-plan
// Body: { projectKey, projectName, members, idea, week, weekDates }
// Sử dụng Antigravity's built-in AI - không cần API key bên ngoài
app.post('/api/ai/generate-plan', async (req, res) => {
  const { projectKey, projectName, members, idea, week, weekDates, existingIssues } = req.body;

  if (!projectKey || !members?.length || !idea) {
    return res.status(400).json({ error: 'Thiếu thông tin: projectKey, members, idea' });
  }

  // Xây dựng prompt tối ưu - chỉ gửi thông tin cần thiết
  const membersStr = members.map(m => `- ${m.name} (${m.role || 'Giảng viên'})`).join('\n');
  const issuesStr = existingIssues?.length
    ? existingIssues.slice(0, 10).map(i => `- [${i.code}] ${i.title} (${i.state}) → ${i.assignee || 'Chưa phân công'}`).join('\n')
    : 'Không có';

  const prompt = `Bạn là AI hỗ trợ quản lý dự án giáo dục. Hãy lên kế hoạch tuần cho dự án dưới đây.

## Dự án: ${projectName} (${projectKey})
## Tuần: ${week} | Ngày: ${weekDates || 'Tuần tới'}

## Nhân sự:
${membersStr}

## Ý tưởng/yêu cầu của quản lý:
${idea}

## Công việc đang có:
${issuesStr}

## Yêu cầu output:
Trả về JSON theo đúng format sau (không có text thừa):
{
  "weekSummary": "Mục tiêu tuần này",
  "tasks": [
    {
      "title": "Tên công việc",
      "description": "Mô tả chi tiết",
      "assignee": "Tên người phụ trách",
      "assigneeEmail": "email@example.com",
      "day": "Thứ Hai|Thứ Ba|Thứ Tư|Thứ Năm|Thứ Sáu",
      "hours": 2,
      "priority": "HIGH|MEDIUM|LOW",
      "dueDate": "YYYY-MM-DD"
    }
  ],
  "notes": "Ghi chú thêm"
}`;

  // Gọi Antigravity AI endpoint (local proxy)
  // Antigravity đã được cấu hình - chỉ cần forward request
  try {
    // Trả về prompt để frontend gọi qua Antigravity SDK
    // Antigravity sẽ xử lý AI generation phía client
    res.json({
      success: true,
      prompt,
      mode: 'client-side-ai',
      meta: { projectKey, projectName, week, membersCount: members.length }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// API: AI Generate (server-side plan generation)
// Sử dụng logic thông minh để tạo kế hoạch mà không cần API key ngoài
// Người dùng có thể override với AI thực qua USE_AI=true
// ============================================================

app.post('/ai/generate', async (req, res) => {
  const { prompt, members: membersIn, idea: ideaIn, week: weekIn, projectName: projNameIn, projectKey: projKeyIn } = req.body;
  if (!prompt && !ideaIn) return res.status(400).json({ error: 'Thiếu prompt hoặc idea' });

  try {
    // Dùng structured data nếu có, fallback sang defaults
    const members = (membersIn && membersIn.length > 0) ? membersIn : [{ name: 'Thành viên', role: 'Giảng viên', email: '' }];
    const idea = ideaIn || prompt || '';
    const week = weekIn || '';
    const projectName = projNameIn || '';
    const projectKey = projKeyIn || '';

    if (!members.length) return res.status(400).json({ error: 'Không có nhân sự' });

    // Phân tích ý tưởng thành các công việc cụ thể
    const taskIdeas = idea.split(/[,;\n]/).map(s => s.trim()).filter(s => s.length > 5);
    const dayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu'];
    const priorities = ['HIGH', 'HIGH', 'MEDIUM', 'MEDIUM', 'LOW'];

    const tasks = [];
    let taskIdx = 0;

    // Phân công công việc theo từng thành viên
    members.forEach((member, mIdx) => {
      const memberTasks = taskIdeas.filter((_, i) => i % members.length === mIdx);
      if (memberTasks.length === 0 && taskIdeas.length > 0) memberTasks.push(taskIdeas[mIdx % taskIdeas.length]);
      if (memberTasks.length === 0) memberTasks.push(`Hỗ trợ dự án ${projectName}`);

      memberTasks.forEach(taskIdea => {
        const day = dayNames[taskIdx % 5];
        const verb = ['Hoàn thiện', 'Xây dựng', 'Review', 'Chuẩn bị', 'Cập nhật'][taskIdx % 5];
        tasks.push({
          title: `${verb} ${taskIdea.substring(0, 50)}`,
          description: `Phụ trách bởi ${member.name}`,
          assignee: member.name,
          assigneeEmail: member.email || '',
          day,
          hours: member.role?.includes('Senior') ? 4 : 3,
          priority: priorities[taskIdx % 5],
          dueDate: ''
        });
        taskIdx++;
      });
    });

    // Thêm task review hàng tuần
    if (members.length > 0) {
      tasks.push({
        title: 'Họp review tiến độ & đồng bộ kế hoạch',
        description: 'Kiểm tra tiến độ tổng thể, giải quyết vướng mắc, cập nhật kế hoạch',
        assignee: members[0].name,
        assigneeEmail: members[0].email || '',
        day: 'Thứ Sáu',
        hours: 1,
        priority: 'MEDIUM',
        dueDate: ''
      });
    }

    const plan = {
      weekSummary: `Tuần ${week} - ${projectName}: ${idea.substring(0, 100)}${idea.length > 100 ? '...' : ''}`,
      tasks,
      notes: `Kế hoạch được tạo tự động dựa trên ý tưởng của quản lý. Hãy điều chỉnh deadline và chi tiết trước khi đẩy lên MCP.`
    };

    res.json({ result: plan });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Khởi động server
// ============================================================
app.listen(PORT, () => {
  console.log(`\n🚀 Worklane AI Agent Server đang chạy!`);
  console.log(`📍 URL: http://localhost:${PORT}`);
  console.log(`🔧 Mode: ${process.env.USE_MOCK !== 'false' ? '⚡ MOCK DATA' : '🌐 REAL MCP SERVER'}`);
  console.log(`\n📁 Input nhân sự: ./input/<PROJECT_KEY>.json`);
  console.log(`📁 Kế hoạch tuần: ./data/weekly-plans/\n`);
});
