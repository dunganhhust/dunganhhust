# Hướng dẫn cài đặt

## 1. Tạo database PostgreSQL

```bash
createdb company_ops
psql -d company_ops -f docs/DATABASE_SCHEMA.sql
```

> Lưu ý: các câu lệnh SQL trong file đã được rà soát cú pháp thủ công nhưng chưa chạy thử trên một PostgreSQL thật trong quá trình tạo ra chúng. Hãy chạy thử trên môi trường dev trước khi dùng cho dữ liệu thật.

## 2. Tạo Telegram bot

1. Mở Telegram, chat với **@BotFather** → gõ `/newbot` → đặt tên bot → nhận **bot token**.
2. Thêm bot vào nhóm Telegram của kế toán/quản lý.
3. Lấy `chat_id` của nhóm: gửi 1 tin nhắn bất kỳ vào nhóm, sau đó gọi:
   ```bash
   curl "https://api.telegram.org/bot<BOT_TOKEN>/getUpdates"
   ```
   và đọc trường `chat.id` (số âm nếu là group) trong kết quả trả về.
4. Điền `TELEGRAM_BOT_TOKEN` và `TELEGRAM_MANAGER_CHAT_ID` vào file `.env` (copy từ `.env.example`).

## 3. Import workflow vào n8n

Trong n8n: **Workflows → Import from File**, chọn lần lượt 5 file trong `workflows/`:

1. `01-employee-master-data.json`
2. `02-monthly-attendance-import.json`
3. `03-payroll-calculation.json`
4. `04-accounting-transactions.json`
5. `05-weekly-expense-report.json`

Với mỗi workflow, mở từng node **Postgres** và **Telegram**, gán credential tương ứng (tạo mới nếu chưa có, dùng thông tin trong `.env`). Node Postgres dùng `operation: Execute Query` với tham số hoá qua `$1, $2, ...` — tuỳ phiên bản n8n, tên trường "Query Parameters"/"queryReplacement" trong UI có thể khác đôi chút; nếu n8n báo thiếu field khi mở node, chỉ cần chọn lại đúng field đó và dán lại danh sách tham số đã có sẵn trong node (không cần viết lại logic).

Node Telegram dùng `chatId: {{ $env.TELEGRAM_MANAGER_CHAT_ID }}` — nếu n8n instance của bạn chặn truy cập biến môi trường trong expression (`N8N_BLOCK_ENV_ACCESS_IN_NODE=true`), hãy thay biểu thức này bằng chat_id dạng chuỗi trực tiếp.

Sau khi cấu hình xong, bấm **Activate** cho cả 5 workflow.

## 4. Nạp dữ liệu ban đầu

### 4.1. Nạp danh sách nhân sự (`01-employee-master-data`)

Gọi 1 request cho mỗi nhân viên:

```bash
curl -X POST https://<n8n-host>/webhook/employee-upsert \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Nguyễn Văn A",
    "email": "a.nguyen@phongkham.vn",
    "phone": "0900000000",
    "department": "Khám bệnh",
    "position": "Bác sĩ",
    "monthly_salary": 15000000,
    "start_date": "2024-01-01",
    "status": "active"
  }'
```

Gọi lại với cùng `email` sẽ **cập nhật** bản ghi cũ (upsert), không tạo trùng.

### 4.2. Nhập chấm công cuối tháng (`02-monthly-attendance-import`)

Gọi 1 request duy nhất cho cả tháng, với `standard_working_days`/`standard_working_hours` là chuẩn chung của tháng đó và mảng `records` liệt kê từng nhân viên:

```bash
curl -X POST https://<n8n-host>/webhook/attendance-import \
  -H "Content-Type: application/json" \
  -d '{
    "period_month": 8,
    "period_year": 2026,
    "standard_working_days": 26,
    "standard_working_hours": 208,
    "records": [
      { "employee_email": "a.nguyen@phongkham.vn", "actual_working_days": 24, "overtime_hours": 10 },
      { "employee_email": "b.tran@phongkham.vn",   "actual_working_days": 26, "overtime_hours": 0 }
    ]
  }'
```

Kết quả trả về gồm `imported` (số bản ghi nhập thành công) và `not_found` (danh sách email không khớp nhân viên nào đang `active` — kiểm tra lại chính tả email nếu danh sách này không rỗng).

### 4.3. Chạy tính lương (`03-payroll-calculation`)

```bash
curl -X POST https://<n8n-host>/webhook/run-payroll \
  -H "Content-Type: application/json" \
  -d '{ "period_month": 8, "period_year": 2026 }'
```

**Ví dụ đối chiếu công thức** — với nhân viên A ở trên (`monthly_salary = 15,000,000`, `standard_working_days = 26`, `standard_working_hours = 208`, `actual_working_days = 24`, `overtime_hours = 10`):

```
lương_theo_ngày = (15,000,000 / 26) * 24        = 13,846,154
lương_làm_thêm  = (15,000,000 / 208) * 10 * 1.5 = 1,081,731
gross_salary    = 13,846,154 + 1,081,731        = 14,927,885
insurance (10.5%) = 1,567,428
net_salary        = 14,927,885 - 1,567,428      = 13,360,457
```

So khớp số `gross_salary`/`net_salary` trong `payroll_items` (hoặc trong tin nhắn Telegram gửi về) với phép tính tay ở trên để xác nhận workflow chạy đúng.

Nếu chưa import chấm công cho kỳ đó, webhook trả lỗi 400 "Chưa import chấm công cho kỳ ...".

### 4.4. Ghi nhận thu/chi hoạt động (`04-accounting-transactions`)

```bash
curl -X POST https://<n8n-host>/webhook/accounting-transaction \
  -H "Content-Type: application/json" \
  -d '{
    "type": "expense",
    "category": "Vật tư y tế",
    "amount": 3500000,
    "description": "Mua vật tư tiêu hao tháng 8",
    "transaction_date": "2026-08-15",
    "created_by": "ketoan@phongkham.vn"
  }'
```

Nếu `type=expense` và `amount` > 5,000,000đ (ngưỡng đặt trong node If "Large Expense?" của workflow), hệ thống tự gửi cảnh báo Telegram — có thể chỉnh ngưỡng này trực tiếp trong node.

### 4.5. Báo cáo chi phí hàng tuần (`05-weekly-expense-report`)

Chạy tự động mỗi Thứ Hai 07:00 (giờ server chạy n8n), không cần gọi thủ công. Muốn test ngay: mở workflow trong n8n và bấm **Execute Workflow** trên node Schedule Trigger.

## 5. Giới hạn cần biết

- Chưa có cơ chế xác thực (API key/HMAC) trên các webhook — nếu n8n instance public ra Internet, nên thêm xác thực (ví dụ Header Auth trong node Webhook) trước khi dùng thật.
- % bảo hiểm/thuế trong workflow 03 là hằng số đơn giản hoá, cần kế toán rà soát theo quy định hiện hành.
- Chi phí lương trong báo cáo tuần (workflow 05) là **ước lượng** (lấy tổng lương của kỳ lương gần nhất chia đều cho ~4.33 tuần/tháng), không phải số thực chi trong đúng 7 ngày đó.
