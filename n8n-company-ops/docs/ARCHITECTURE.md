# Kiến trúc

## Phạm vi đợt này

Công cụ tập trung vào 2 việc cốt lõi cho phòng khám:

1. **Tự động tính lương** theo ngày công thực tế + giờ làm thêm.
2. **Theo dõi chi phí hoạt động** (thu/chi) và **báo cáo chi phí hàng tuần**.

Các phần sau **chưa xây ở đợt này**, để dành cho mở rộng sau khi core payroll/chi phí đã chạy ổn:
- Quản lý nghỉ phép (leave request/approval).
- Quản lý kho/vật tư.
- Đồng bộ hiệu quả quảng cáo Meta Ads.

## Luồng dữ liệu tổng quan

```mermaid
flowchart LR
    subgraph Input["Nguồn dữ liệu đầu vào"]
        HR1["HR: danh sách nhân sự"]
        HR2["HR: chấm công cuối tháng"]
        ACC["Kế toán: phiếu thu/chi"]
    end

    subgraph Workflows["n8n workflows"]
        W1["01 Employee Master Data"]
        W2["02 Monthly Attendance Import"]
        W3["03 Payroll Calculation"]
        W4["04 Accounting Transactions"]
        W5["05 Weekly Expense Report\n(chạy tự động Thứ Hai 07:00)"]
    end

    DB[("PostgreSQL\nemployees, payroll_periods,\nmonthly_attendance, payroll_runs,\npayroll_items, accounting_transactions,\nweekly_reports")]

    TG["Telegram\n(nhóm kế toán/quản lý)"]

    HR1 --> W1 --> DB
    HR2 --> W2 --> DB
    ACC --> W4 --> DB
    W4 -. chi phí lớn .-> TG

    DB --> W3
    W3 --> DB
    W3 --> TG

    DB --> W5
    W5 --> DB
    W5 --> TG
```

## Vì sao chọn PostgreSQL + Telegram

- **PostgreSQL**: dữ liệu có quan hệ rõ ràng (nhân viên ↔ chấm công ↔ kỳ lương ↔ chi tiết lương), cần `JOIN` và ràng buộc (`UNIQUE`, `FOREIGN KEY`) để tránh trùng/thiếu dữ liệu khi tính lương — phù hợp hơn Google Sheets/Airtable cho nghiệp vụ này.
- **Telegram**: có node chính thức trong n8n (`n8n-nodes-base.telegram`), dễ tạo bot miễn phí qua BotFather, phù hợp nếu công ty chưa dùng Slack. Nếu công ty muốn dùng **Zalo OA** thay Telegram: Zalo không có node n8n chính thức, cần thay node Telegram bằng node **HTTP Request** gọi Zalo OA API (`https://openapi.zalo.me/v3.0/oa/message`) với access token của Zalo OA — về logic workflow không đổi, chỉ đổi node gửi tin.

## Công thức tính lương

Áp dụng trong Code node "Calculate Payroll" của workflow `03-payroll-calculation.json`:

```
lương_theo_ngày = (monthly_salary / standard_working_days) * actual_working_days
lương_làm_thêm  = (monthly_salary / standard_working_hours) * overtime_hours * 1.5
gross_salary    = lương_theo_ngày + lương_làm_thêm
net_salary      = gross_salary - (gross_salary * INSURANCE_RATE) - (gross_salary * TAX_RATE)
```

`INSURANCE_RATE` và `TAX_RATE` là hằng số khai báo ở đầu Code node (mặc định `INSURANCE_RATE = 0.105`, `TAX_RATE = 0`) — đây là công thức **đơn giản hoá**, không áp dụng bảng thuế TNCN luỹ tiến từng phần hay giảm trừ gia cảnh theo luật hiện hành. Kế toán cần tự điều chỉnh 2 hằng số này (hoặc bổ sung logic luỹ tiến) cho đúng quy định tại thời điểm sử dụng.

## Vì sao "ngày công chuẩn"/"giờ công chuẩn" lưu theo từng tháng

Số ngày công chuẩn và giờ công chuẩn trong tháng thay đổi theo lịch (tháng có 26 hay 27 ngày công, có nghỉ lễ hay không...), nên bảng `payroll_periods` lưu 2 giá trị này riêng cho từng `(period_month, period_year)`, do HR nhập cùng lúc với việc import chấm công (workflow 02) — không hard-code một con số cố định cho mọi tháng.
