# Công cụ n8n: tính lương & chi phí hoạt động phòng khám

Bộ 5 workflow n8n tự động hoá 2 việc cốt lõi cho phòng khám: **tính lương** theo ngày công thực tế + giờ làm thêm, và **theo dõi chi phí hoạt động** (thu/chi) kèm **báo cáo chi phí hàng tuần**. Backend dữ liệu là PostgreSQL, thông báo/kết quả gửi qua Telegram.

Xem chi tiết:
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — kiến trúc, luồng dữ liệu, công thức tính lương, phạm vi hiện tại vs mở rộng sau.
- [`docs/DATABASE_SCHEMA.sql`](docs/DATABASE_SCHEMA.sql) — schema PostgreSQL.
- [`docs/SETUP.md`](docs/SETUP.md) — cài đặt DB, tạo Telegram bot, import workflow, ví dụ cURL cho từng webhook.

## Các workflow

| File | Chức năng | Trigger |
|---|---|---|
| `01-employee-master-data.json` | Nạp/cập nhật danh sách nhân sự (họ tên, lương/tháng, phòng ban...) | Webhook `POST /employee-upsert` |
| `02-monthly-attendance-import.json` | Nhập tổng hợp ngày công + giờ làm thêm cuối tháng cho toàn bộ nhân viên | Webhook `POST /attendance-import` |
| `03-payroll-calculation.json` | Tự động tính lương theo công thức ngày công + làm thêm 1.5x, ghi kết quả, báo cáo Telegram | Webhook `POST /run-payroll` |
| `04-accounting-transactions.json` | Ghi nhận thu/chi hoạt động phòng khám, cảnh báo khi chi phí lớn | Webhook `POST /accounting-transaction` |
| `05-weekly-expense-report.json` | Tổng hợp thu/chi + chi phí lương ước tính theo tuần, gửi báo cáo Telegram | Schedule (Thứ Hai 07:00) |

## Công thức tính lương

```
gross_salary = (monthly_salary / standard_working_days) * actual_working_days
             + (monthly_salary / standard_working_hours) * overtime_hours * 1.5
net_salary   = gross_salary - bảo_hiểm - thuế   (% đặt hằng số, xem docs/ARCHITECTURE.md)
```

## Phạm vi

Đợt này **chưa bao gồm**: quản lý nghỉ phép, quản lý kho/vật tư, đồng bộ hiệu quả quảng cáo Meta Ads — để dành mở rộng sau khi phần lương/chi phí đã vận hành ổn định.
