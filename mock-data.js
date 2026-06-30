// ============================================================
// Mock MCP Data - Schema khớp với MCP server thật
// Được tạo từ dữ liệu thực tế của https://pm.rikkei.edu.vn/api/mcp
// ============================================================

const MOCK_DEPARTMENTS = [
  { key: "DT", slug: "dao-tao", name: "Đào tạo" }
];

const MOCK_PROJECTS = {
  "dao-tao": [
    { key: "SANXUAT", slug: "san-xuat-tai-nguyen-k23", name: "[HN-KS25-CNTT] Sản xuất tài nguyên Python Web", status: "ACTIVE", health: "ON_TRACK", pic: { name: "Trịnh Quốc Hải", email: "haitq@rikkeieducation.com" } },
    { key: "K24CSAN2", slug: "k24-cntt-san-xuat-tai-nguyen-mon-it212-a-2", name: "[K24-CNTT] Sản xuất tài nguyên môn IT212 - AI Application in Action", status: "ACTIVE", health: "ON_TRACK", pic: { name: "Hồ Xuân Hùng", email: "hunghx@rikkeieducation.com" } },
    { key: "CAULAC", slug: "cau-lac-bo-chuyen-mon-bcc", name: "[QTKD số] Câu lạc bộ chuyên môn BCC", status: "ACTIVE", health: "ON_TRACK", pic: { name: "Nguyễn Thị Hồng Minh", email: "minnth@rikkeieducation.com" } },
    { key: "RASOAT", slug: "ra-soat-dieu-chinh-ctdt-k25-26-qtkd", name: "[QTKD số] Rà soát, điều chỉnh CTĐT K25, 26", status: "ACTIVE", health: "ON_TRACK", pic: { name: "Hoàng Thị Kim Oanh", email: "oanhhtk@rikkeieducation.com" } },
    { key: "KHAOTHI", slug: "khao-thi", name: "Khảo Thí", status: "ACTIVE", health: "ON_TRACK", pic: null },
    { key: "KS25GIAN", slug: "ks25-cntt-giang-day", name: "[HN-KS25-CNTT] giảng dạy", status: "ACTIVE", health: "ON_TRACK", pic: { name: "Trịnh Quốc Hải", email: "haitq@rikkeieducation.com" } },
    { key: "PTITTRIE", slug: "ptit-k24-trien-khai-giang-day-k24-mon-ai", name: "[PTIT-K24] Triển khai giảng dạy K24 môn AI Application in Action", status: "ACTIVE", health: "ON_TRACK", pic: { name: "Hồ Xuân Hùng", email: "hunghx@rikkeieducation.com" } },
    { key: "QLDTXAY", slug: "qldt-xay-dung-bo-tieu-chuan-qldt", name: "[QLĐT] - Xây dựng bộ tiêu chuẩn QLĐT", status: "ACTIVE", health: "ON_TRACK", pic: { name: "Nguyễn Thị Tài", email: "taint@rikkeieducation.com" } }
  ]
};

const MOCK_ISSUES = {
  "SANXUAT": [
    { code: "SANXUAT-25", title: "Sản xuất session 07", state: "Đang làm", priority: "HIGH", assignee: "Ngô Văn Quá", assigneeEmail: "quanv@rikkeieducation.com", dueDate: "2026-07-05T00:00:00.000Z" },
    { code: "SANXUAT-24", title: "Sản xuất session 06", state: "Hoàn thành", priority: "HIGH", assignee: "Lại Trung Lâm", assigneeEmail: "laitrunglamjr@gmail.com", dueDate: "2026-06-28T00:00:00.000Z" },
    { code: "SANXUAT-23", title: "Review tài liệu session 05", state: "Hoàn thành", priority: "MEDIUM", assignee: "Trịnh Quốc Hải", assigneeEmail: "haitq@rikkeieducation.com", dueDate: "2026-06-20T00:00:00.000Z" },
    { code: "SANXUAT-26", title: "Sản xuất session 08", state: "Chưa bắt đầu", priority: "MEDIUM", assignee: "Ngô Văn Quá", assigneeEmail: "quanv@rikkeieducation.com", dueDate: "2026-07-12T00:00:00.000Z" },
    { code: "SANXUAT-27", title: "Làm đề thi cuối khóa", state: "Chưa bắt đầu", priority: "URGENT", assignee: "Trịnh Quốc Hải", assigneeEmail: "haitq@rikkeieducation.com", dueDate: "2026-07-20T00:00:00.000Z" }
  ],
  "K24CSAN2": [
    { code: "K24CSAN2-10", title: "Xây dựng lab thực hành Module 3", state: "Đang làm", priority: "HIGH", assignee: "Hồ Xuân Hùng", assigneeEmail: "hunghx@rikkeieducation.com", dueDate: "2026-07-08T00:00:00.000Z" },
    { code: "K24CSAN2-11", title: "Soạn slide bài giảng AI Agent", state: "Đang làm", priority: "MEDIUM", assignee: "Hoàng Thị Hữu", assigneeEmail: "hauht@rikkeieducation.com", dueDate: "2026-07-10T00:00:00.000Z" },
    { code: "K24CSAN2-09", title: "Cập nhật rubric đánh giá", state: "Hoàn thành", priority: "MEDIUM", assignee: "Hồ Xuân Hùng", assigneeEmail: "hunghx@rikkeieducation.com", dueDate: "2026-06-25T00:00:00.000Z" }
  ],
  "KS25GIAN": [
    { code: "KS25GIAN-15", title: "Dạy thực hành Python CNTT1", state: "Hoàn thành", priority: "HIGH", assignee: "Lại Trung Lâm", assigneeEmail: "laitrunglamjr@gmail.com", dueDate: "2026-06-29T00:00:00.000Z" },
    { code: "KS25GIAN-16", title: "Chấm bài tập về nhà session 4", state: "Đang làm", priority: "MEDIUM", assignee: "Phan Ngọc Tài", assigneeEmail: "taipn@rikkeiedu.io.vn", dueDate: "2026-07-02T00:00:00.000Z" },
    { code: "KS25GIAN-17", title: "Chuẩn bị đề kiểm tra giữa kỳ", state: "Chưa bắt đầu", priority: "URGENT", assignee: "Trịnh Quốc Hải", assigneeEmail: "haitq@rikkeieducation.com", dueDate: "2026-07-15T00:00:00.000Z" }
  ]
};

const MOCK_DAILY_REPORTS = {
  "2026-06-30": [
    {
      user: "Phan Ngọc Tài", email: "taipn@rikkeiedu.io.vn", department: "Đào tạo", project: null,
      tasks: [
        { title: "HCM-KS25-CNTT8 - IT-215 - Session4: Chấm bài tập về nhà.", done: false, percent: 0, hours: 1 },
        { title: "HCM-KS25-CNTT8 - IT-215 - Session3: Dự giờ lớp lý thuyết.", done: false, percent: 0, hours: 2 },
        { title: "HCM-KS25-CNTT5 - IT-215 - Session3: Chấm bài tập về nhà.", done: false, percent: 0, hours: 1 },
        { title: "HCM-KS25-CNTT5 - IT-215 - Session4: Dự giờ lớp lý thuyết.", done: false, percent: 0, hours: 2 }
      ],
      stats: { total: 4, done: 0, hours: 6 },
      difficulties: "", plan: ""
    },
    {
      user: "Giáp Thị Minh Hưng", email: "hanggtm@rikkeieducation.com", department: "Đào tạo", project: null,
      tasks: [
        { title: "Xử lý gia hạn khóa online N5,4 HCM + mở lớp N4 tháng 8", done: true, percent: 100, hours: 2 },
        { title: "PTITXAY-2 Format Khung chương trình Đào tạo ngoại ngữ Tiếng Nhật KS26", done: true, percent: 100, hours: 2.5 },
        { title: "Bài chia sẻ xây dựng AI Agent cá nhân phục vụ công việc", done: false, percent: 0, hours: 1 },
        { title: "Liên lạc Mankai về buổi họp CTDT Tiếng Nhật số 2", done: true, percent: 100, hours: 1 }
      ],
      stats: { total: 4, done: 3, hours: 6.5 },
      difficulties: "", plan: ""
    },
    {
      user: "Lại Trung Lâm", email: "laitrunglamjr@gmail.com", department: "Đào tạo", project: null,
      tasks: [
        { title: "Chuẩn bị ss4 5 6 mai thực hành", done: true, percent: 100, hours: 4 },
        { title: "Dạy lớp cntt2 thực hành ss3", done: true, percent: 100, hours: 2 },
        { title: "Hỗ trợ tiết lý thuyết lớp cntt5 session5", done: true, percent: 100, hours: 2 }
      ],
      stats: { total: 3, done: 3, hours: 8 },
      difficulties: "", plan: ""
    },
    {
      user: "Hoàng Thị Hữu", email: "hauht@rikkeieducation.com", department: "Đào tạo", project: null,
      tasks: [
        { title: "Họp AI agent", done: true, percent: 100, hours: 0.5 },
        { title: "Nghiên cứu AI agent", done: true, percent: 100, hours: 3 },
        { title: "Họp cuộc thi khởi nguyên", done: true, percent: 100, hours: 0.5 },
        { title: "Chuẩn bị nội dung tư vấn cho câu lạc bộ", done: true, percent: 100, hours: 1.5 },
        { title: "Tham gia khách mời CLB", done: true, percent: 100, hours: 1.5 },
        { title: "Nghiên cứu PM môn học Nhập môn QTKD", done: true, percent: 100, hours: 1 }
      ],
      stats: { total: 6, done: 6, hours: 8 },
      difficulties: "", plan: ""
    }
  ],
  "2026-06-29": [
    {
      user: "Lại Trung Lâm", email: "laitrunglamjr@gmail.com", department: "Đào tạo", project: null,
      tasks: [
        { title: "Dạy lớp CNTT1 thực hành session3", done: true, percent: 100, hours: 3 },
        { title: "Chuẩn bị tài liệu session5", done: true, percent: 100, hours: 2 }
      ],
      stats: { total: 2, done: 2, hours: 5 },
      difficulties: "", plan: ""
    },
    {
      user: "Hoàng Thị Hữu", email: "hauht@rikkeieducation.com", department: "Đào tạo", project: null,
      tasks: [
        { title: "Soạn slide bài giảng AI Application Module 2", done: true, percent: 100, hours: 4 },
        { title: "Review lab thực hành của học viên", done: false, percent: 60, hours: 2 }
      ],
      stats: { total: 2, done: 1, hours: 6 },
      difficulties: "Một số học viên chưa cài đặt môi trường đúng", plan: ""
    },
    {
      user: "Phan Ngọc Tài", email: "taipn@rikkeiedu.io.vn", department: "Đào tạo", project: null,
      tasks: [
        { title: "Chấm bài session 3 lớp CNTT5", done: true, percent: 100, hours: 2 },
        { title: "Họp trao đổi nội dung khóa học", done: true, percent: 100, hours: 1 }
      ],
      stats: { total: 2, done: 2, hours: 3 },
      difficulties: "", plan: ""
    }
  ]
};

module.exports = { MOCK_DEPARTMENTS, MOCK_PROJECTS, MOCK_ISSUES, MOCK_DAILY_REPORTS };
