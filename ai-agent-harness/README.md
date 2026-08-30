# AI Agent Harness

Hệ thống AI agent harness để điều hành các tác vụ vận hành công ty: Telegram
làm cửa vào cho người dùng, LangGraph điều phối agent, MCP chuẩn hoá tool nội
bộ, Postgres + pgvector làm nguồn sự thật (tasks, bộ nhớ dài hạn, audit log),
n8n chạy workflow automation nền, Caddy làm reverse proxy HTTPS.

Xem [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) để biết sơ đồ luồng dữ
liệu đầy đủ, bảng ánh xạ công cụ → vai trò, và roadmap các phần chưa triển
khai (Temporal, observability, BI, CI/CD...).

## Chạy thử (local)

```bash
cp .env.example .env
# điền ANTHROPIC_API_KEY, TELEGRAM_BOT_TOKEN, các mật khẩu Postgres/n8n

make up      # build và khởi động toàn bộ service
make logs    # xem log
make down    # dừng
```

Sau khi lên: nhắn tin cho bot Telegram, hoặc gọi thẳng orchestrator để test
mà không cần Telegram:

```bash
curl -s http://localhost:8000/chat \
  -H 'content-type: application/json' \
  -d '{"user_id":"test","text":"Tạo task nhắc gọi khách hàng A vào ngày mai"}'
```

n8n chạy tại `N8N_HOST` (qua Caddy) hoặc `localhost:5678` nếu bạn expose
cổng đó trực tiếp để dev.

## Cấu trúc thư mục

```
docs/ARCHITECTURE.md       kiến trúc, bảng ánh xạ công cụ, roadmap
db/init.sql                schema Postgres (tasks, long_term_memory, audit_log, agent_runs)
services/telegram-bot/     cửa vào Telegram, chỉ forward tới orchestrator
services/orchestrator/     LangGraph agent (FastAPI), tool-calling qua MCP, bộ nhớ pgvector
services/mcp-gateway/      MCP server: các tool nghiệp vụ (task CRUD, search memory)
n8n/workflows/             nơi lưu workflow n8n export ra (JSON)
docker-compose.yml         wiring toàn bộ service cho 1 VPS
Caddyfile                  reverse proxy HTTPS cho n8n + orchestrator
```

## Thêm một tool mới cho agent

1. Thêm hàm `@mcp.tool()` trong `services/mcp-gateway/server.py`.
2. Không cần đổi gì ở `orchestrator` — nó tự khám phá tool qua MCP
   (`app/mcp_client.py`) mỗi lần agent chạy.
3. Nếu tool cần một API key riêng (Tavily, LlamaParse...), thêm biến vào
   `.env.example` và truyền vào service `mcp-gateway` trong
   `docker-compose.yml`.
