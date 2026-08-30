# Kiến trúc hệ thống AI Agent Harness quản lý công ty

## Mục tiêu

Một "harness" điều phối nhiều agent AI để vận hành các tác vụ nghiệp vụ của
công ty (trả lời yêu cầu, tạo/theo dõi task, tra cứu dữ liệu, nghiên cứu web,
xử lý tài liệu...), với con người là điểm vào chính qua Telegram và n8n chạy
các workflow nền 24/7.

## Sơ đồ luồng dữ liệu

```
                         ┌──────────────────┐
                         │   Telegram Bot    │  ← cửa vào chính (người dùng)
                         └─────────┬─────────┘
                                   │ HTTP
                                   ▼
                         ┌──────────────────┐        ┌─────────────┐
                         │  Orchestrator     │◄──────►│  Postgres    │
                         │  (LangGraph)      │  SQL   │  + pgvector  │
                         │  - retrieve memory│        │  (memory,    │
                         │  - reasoning LLM  │        │   tasks,     │
                         │  - tool routing   │        │   audit log) │
                         │  - persist memory │        └─────────────┘
                         └─────────┬─────────┘
                                   │ MCP (stdio/SSE)
                                   ▼
                         ┌──────────────────┐
                         │   MCP Gateway     │  chuẩn hoá tool cho agent
                         │  - company tools  │  (task CRUD, search memory,
                         │  - (mở rộng: web  │   KPI, v.v.)
                         │    search, docs)  │
                         └──────────────────┘

        ┌───────────────────────────────────────────────┐
        │                     n8n                         │  workflow automation
        │  cron jobs, tích hợp email/CRM/POS, webhook...  │  chạy độc lập 24/7,
        │  có thể gọi Orchestrator hoặc MCP Gateway        │  gọi vào cùng Postgres
        └───────────────────────────────────────────────┘

        Redis + BullMQ  → hàng đợi job nền cho n8n/orchestrator (Phase 2)
        Caddy           → reverse proxy HTTPS cho n8n + orchestrator webhook
```

## Bảng ánh xạ công cụ → vai trò (theo yêu cầu gốc)

| Tác vụ | Công cụ | Trạng thái trong scaffold này |
|---|---|---|
| Giao tiếp người dùng | Telegram Bot | ✅ Đã dựng (`services/telegram-bot`) |
| Workflow automation | n8n | ✅ Đã khai báo service trong `docker-compose.yml` |
| Agent orchestration | LangGraph | ✅ Đã dựng (`services/orchestrator/app/graph.py`) |
| Coding agent | Claude Code | Dùng ngoài hệ thống (dev-time), không chạy trong compose |
| LLM reasoning | Claude / GPT-5.x | ✅ Cấu hình qua `ANTHROPIC_API_KEY` (đổi sang provider khác nếu cần) |
| Tool protocol | MCP | ✅ Đã dựng (`services/mcp-gateway`) |
| Database nghiệp vụ | PostgreSQL | ✅ `db/init.sql` |
| Vector / semantic search | pgvector | ✅ bảng `long_term_memory` |
| Long-term memory | Mem0 / custom Postgres | ✅ custom Postgres (`app/memory.py`), Mem0 là lựa chọn thay thế Phase 2 |
| Job queue | Redis + BullMQ | ⏳ Phase 2 — service Redis có sẵn trong compose (profile `queue`), worker BullMQ chưa viết |
| Durable workflow | Temporal | ⏳ Phase 3 — chỉ ghi trong roadmap, chưa triển khai |
| Browser automation | Playwright | ⏳ Phase 2 — thêm như 1 MCP tool mới |
| Search/web research | Tavily / Exa | ⏳ Phase 2 — thêm như 1 MCP tool mới (`TAVILY_API_KEY`) |
| Document parsing | LlamaParse / Unstructured | ⏳ Phase 2 — thêm như 1 MCP tool mới |
| Observability | Langfuse | ⏳ Phase 3 |
| LLM evaluation | Braintrust / LangSmith | ⏳ Phase 3 |
| Error monitoring | Sentry | ⏳ Phase 3 |
| Metrics | Prometheus + Grafana | ⏳ Phase 3 |
| Secrets | 1Password Secrets / Vault | ⏳ hiện dùng `.env` (chỉ dev); production cần vault thật |
| Containers | Docker | ✅ mọi service có Dockerfile |
| Deployment | VPS + Docker Compose | ✅ `docker-compose.yml` |
| Reverse proxy | Caddy | ✅ `Caddyfile` |
| Object storage | S3 / R2 / MinIO | ⏳ Phase 2 |
| Dashboard BI | Metabase | ⏳ Phase 3 |
| Git | GitHub | ✅ repo này |
| CI/CD | GitHub Actions | ⏳ Phase 3 |

## Nguyên tắc thiết kế

1. **Một cửa vào cho con người (Telegram), nhiều cửa vào cho automation (n8n)** —
   cả hai đều đi qua cùng một lớp dữ liệu (Postgres) và cùng một bộ tool (MCP),
   để agent và workflow không "nhìn thấy" hai phiên bản sự thật khác nhau.
2. **MCP là ranh giới duy nhất giữa LLM và hệ thống nội bộ.** Không cho LLM gọi
   thẳng SQL hay API nội bộ — mọi thao tác đi qua tool đã được định nghĩa rõ
   input/output trong `mcp-gateway`, dễ audit và giới hạn quyền.
3. **Postgres là nguồn sự thật duy nhất** (source of truth) — kể cả bộ nhớ dài
   hạn của agent (bảng `long_term_memory` với pgvector) cũng nằm trong cùng
   một database, không tách riêng một "memory service" mờ ám khó backup.
4. **Mọi thứ chạy được trong Docker Compose trước, rồi mới tính Temporal/K8s.**
   Không thêm hạ tầng phức tạp (Temporal, Langfuse...) trước khi có nhu cầu
   thực tế — xem phần Roadmap.

## Roadmap

- **Phase 0 (đã có trong commit này):** Telegram bot, LangGraph orchestrator
  1 agent + tool routing, MCP gateway với vài tool nghiệp vụ mẫu (task
  CRUD, semantic search memory), Postgres + pgvector, n8n, Caddy.
- **Phase 1:** Thêm Redis + BullMQ cho job nền (ví dụ: nhắc việc định kỳ,
  đồng bộ dữ liệu), thêm MCP tool cho Tavily/Exa (web research), Playwright
  (thao tác web), LlamaParse/Unstructured (đọc PDF/hoá đơn).
- **Phase 2:** Observability — Langfuse (trace agent), Sentry (lỗi runtime),
  Prometheus + Grafana (health hạ tầng). Đây là lúc nên bật vì hệ thống đã
  có nhiều agent/tool chạy song song, cần biết cái gì đang lỗi/chậm.
- **Phase 3:** Temporal cho các quy trình dài không được mất state (vd.
  quy trình duyệt chi phí nhiều bước, onboarding nhân sự), MinIO/R2 cho
  lưu file, Metabase cho dashboard BI, GitHub Actions cho CI/CD, chuyển
  secrets từ `.env` sang Vault/1Password thực sự.

## Bảo mật & quyền hạn (lưu ý khi triển khai thật)

- Mỗi tool trong MCP gateway nên có scope quyền rõ ràng (đọc-only vs
  ghi-được), không để một agent duy nhất có toàn quyền xoá/sửa dữ liệu công
  ty mà không qua bước xác nhận (đặc biệt tool `create_task`,
  `update_task_status`).
- `TELEGRAM_BOT_TOKEN`, `ANTHROPIC_API_KEY`, mật khẩu Postgres/n8n **không**
  được commit — đã có trong `.gitignore`, dùng `.env` cục bộ hoặc vault khi
  lên production.
- Ghi `audit_log` cho mọi hành động ghi dữ liệu do agent thực hiện, để có
  thể truy vết agent nào/khi nào đã thay đổi gì.
