// ============================================================
// MCP Client - Giao tiếp với MCP server (mock hoặc thật)
// Adapter pattern: dễ chuyển đổi từ mock sang real
// ============================================================

const fetch = require('node-fetch');
const mock = require('./mock-data');

const MCP_URL = process.env.MCP_URL || 'https://pm.rikkei.edu.vn/api/mcp';
const MCP_TOKEN = process.env.MCP_TOKEN || 'wl_V6tBH4-TuQbNvVDI2CyfVIvKv6JbNO65';
const USE_MOCK = false; // Bắt buộc kết nối MCP server thật

let _reqId = 1;

// ---- Low-level SSE MCP caller ----
async function callMCPTool(toolName, args = {}) {
  if (USE_MOCK) return callMockTool(toolName, args);

  const body = JSON.stringify({
    jsonrpc: '2.0', id: _reqId++,
    method: 'tools/call',
    params: { name: toolName, arguments: args }
  });

  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${MCP_TOKEN}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream'
    },
    body
  });

  const text = await res.text();
  // Parse SSE: extract data: {...}
  const match = text.match(/^data:\s*(.+)$/m);
  if (!match) throw new Error('Không parse được SSE response');
  const json = JSON.parse(match[1]);
  if (json.error) throw new Error(json.error.message || 'MCP error');
  const content = json.result?.content?.[0]?.text;
  if (!content) throw new Error('Không có content trong response');
  return JSON.parse(content);
}

// ---- Mock implementations ----
function callMockTool(toolName, args) {
  return new Promise((resolve) => {
    setTimeout(() => {
      switch (toolName) {
        case 'list_departments':
          resolve(mock.MOCK_DEPARTMENTS);
          break;

        case 'list_projects': {
          const dept = args.department;
          // Tìm theo slug, key hoặc name
          const key = Object.keys(mock.MOCK_PROJECTS).find(k =>
            k === dept || mock.MOCK_DEPARTMENTS.find(d =>
              (d.slug === dept || d.key === dept) && k === d.slug
            )
          ) || 'dao-tao';
          const projects = mock.MOCK_PROJECTS[key] || [];
          // Filter theo keyword nếu có
          const filtered = args.keyword
            ? projects.filter(p =>
              p.name.toLowerCase().includes(args.keyword.toLowerCase()) ||
              p.key.toLowerCase().includes(args.keyword.toLowerCase())
            )
            : projects;
          resolve({ department: 'Đào tạo', projects: filtered });
          break;
        }

        case 'list_issues': {
          const proj = args.project;
          const issues = mock.MOCK_ISSUES[proj] || [];
          const statusMap = {
            'COMPLETED': ['Hoàn thành'],
            'STARTED': ['Đang làm'],
            'UNSTARTED': ['Chưa bắt đầu'],
            'CANCELLED': ['Hủy'],
            'BACKLOG': ['Backlog']
          };
          const filtered = args.status
            ? issues.filter(i => (statusMap[args.status] || []).includes(i.state))
            : issues;
          resolve({ project: proj, count: filtered.length, issues: filtered });
          break;
        }

        case 'list_daily_reports': {
          const date = args.date || new Date().toISOString().split('T')[0];
          const reports = mock.MOCK_DAILY_REPORTS[date] || [];
          resolve({ date, count: reports.length, reports });
          break;
        }

        case 'create_issue':
          resolve({
            success: true,
            issue: {
              code: `${args.project}-${Math.floor(Math.random() * 900 + 100)}`,
              title: args.title,
              state: 'Chưa bắt đầu',
              priority: args.priority || 'NONE',
              assigneeEmail: args.assigneeEmail || null,
              dueDate: args.dueDate || null
            }
          });
          break;

        default:
          resolve({ error: `Tool "${toolName}" chưa có mock` });
      }
    }, 80); // Giả lập network delay nhỏ
  });
}

module.exports = { callMCPTool };
