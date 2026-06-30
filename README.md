# 🚀 Worklane AI Agent - Hướng Dẫn Sử Dụng

## Tổng Quan

AI Agent hỗ trợ quản lý dự án và giao việc cho các thầy/giảng viên. Kết nối với MCP server Worklane để đồng bộ dữ liệu.

---

## ⚡ Khởi Động Nhanh

```bash
# Di chuyển vào thư mục dự án
cd C:\Users\AD\.gemini\antigravity\scratch\worklane-agent

# Cài dependencies (chỉ lần đầu)
npm install

# Chạy ở chế độ MOCK (mặc định)
node server.js

# Chạy với MCP server thật
$env:USE_MOCK="false"; $env:MCP_TOKEN="wl_tGBlNkZJdjkK0-2P-HLqDh_5DttArlAq"; node server.js
```

Mở trình duyệt: **http://localhost:3456**

---

## 📁 Cấu Trúc Thư Mục

```
worklane-agent/
├── server.js           ← Backend Express server
├── mcp-client.js       ← MCP client (mock + real adapter)
├── mock-data.js        ← Dữ liệu mock từ MCP thật
├── index.html          ← Giao diện chính
├── style.css           ← Design system
├── app.js              ← Frontend logic
├── input/              ← Dữ liệu nhân sự (quét 1 lần)
│   ├── SANXUAT.json    ← Nhân sự dự án SANXUAT
│   ├── K24CSAN2.json   ← Nhân sự dự án K24CSAN2
│   └── [PROJECT].json  ← Thêm file mới cho dự án khác
└── data/
    └── weekly-plans/   ← Kế hoạch tuần (.md files)
```

---

## 👥 Thêm Nhân Sự Cho Dự Án

Tạo file `input/[PROJECT_KEY].json` theo định dạng:

```json
[
  { "name": "Nguyễn Văn A", "email": "a@rikkeieducation.com", "role": "Giảng viên", "level": "Senior" },
  { "name": "Trần Thị B", "email": "b@rikkeieducation.com", "role": "Trợ giảng", "level": "Junior" }
]
```

**Lưu ý:** Nhân sự chỉ được quét 1 lần. Nhấn **"Quét lại nhân sự"** nếu file thay đổi.

---

## 📋 Các Tính Năng

### Tab 1 - Dự Án
- Xem danh sách dự án đang quản lý
- Tìm kiếm theo mã hoặc tên
- **"Đồng bộ từ MCP"** → Cập nhật dữ liệu mới nhất

### Tab 2 - Kế Hoạch Tuần
1. Chọn dự án → nhân sự tự động load
2. Chọn tuần cần lên kế hoạch
3. Nhập ý tưởng/yêu cầu
4. Nhấn **"Tạo kế hoạch với AI"** → preview bảng phân công
5. **"Lưu"** → tạo file `.md` trong `data/weekly-plans/`
6. **"Đẩy lên MCP"** → tạo issues trên Worklane

### Tab 3 - Tiến Độ
- Filter theo dự án, trạng thái, thành viên
- Hiển thị tất cả công việc với trạng thái

### Tab 4 - Dashboard
- Biểu đồ số task hoàn thành và giờ làm việc
- Bảng xếp hạng hiệu năng
- AI nhận xét từng thành viên

---

## 🔌 Chuyển Sang MCP Server Thật

```powershell
# Set biến môi trường
$env:USE_MOCK = "false"
$env:MCP_URL = "https://pm.rikkei.edu.vn/api/mcp"
$env:MCP_TOKEN = "wl_tGBlNkZJdjkK0-2P-HLqDh_5DttArlAq"

# Khởi động
node server.js
```

---

## ⚙️ Biến Môi Trường

| Biến | Mặc định | Mô tả |
|------|----------|-------|
| `USE_MOCK` | `true` | `false` để dùng MCP thật |
| `MCP_URL` | `https://pm.rikkei.edu.vn/api/mcp` | URL MCP server |
| `MCP_TOKEN` | `` | Token xác thực |
| `PORT` | `3456` | Port server |

---

## 💾 Format File Kế Hoạch Tuần

File được lưu tại `data/weekly-plans/plan_YYYY-WXX_PROJECTKEY.md`

```markdown
# Kế Hoạch Tuần - [Tên dự án]

**Tuần:** 2026-W27  
**Tạo lúc:** 30/06/2026, 14:00:00

## Mục Tiêu Tuần

Tuần này tập trung vào...

## Phân Công Công Việc

| Công việc | Người phụ trách | Ngày | Giờ | Ưu tiên | Deadline |
|-----------|-----------------|------|-----|---------|----------|
| Hoàn thiện session 7 | Nguyễn Văn A | Thứ Hai | 4h | HIGH | 2026-07-07 |
...

## Ghi Chú

...
```
