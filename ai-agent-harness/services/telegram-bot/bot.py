"""Telegram bot: the main human entry point into the agent harness.

Forwards every text message to the orchestrator's /chat endpoint and relays
the reply back. Deliberately has no business logic of its own — all
reasoning and tool use lives in the orchestrator, so the same conversation
behaves identically whether it started on Telegram or was triggered by n8n.
"""

import logging
import os

import httpx
from telegram import Update
from telegram.ext import Application, ContextTypes, MessageHandler, filters

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("telegram-bot")

TELEGRAM_BOT_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
ORCHESTRATOR_URL = os.environ.get("ORCHESTRATOR_URL", "http://orchestrator:8000")


async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or not update.message.text:
        return

    user_id = str(update.effective_user.id) if update.effective_user else "unknown"
    text = update.message.text

    await update.message.chat.send_action("typing")

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                f"{ORCHESTRATOR_URL}/chat", json={"user_id": user_id, "text": text}
            )
            resp.raise_for_status()
            reply = resp.json()["reply"]
    except Exception:
        log.exception("orchestrator call failed for user %s", user_id)
        reply = "Xin lỗi, hệ thống đang gặp sự cố. Vui lòng thử lại sau."

    await update.message.reply_text(reply)


def main() -> None:
    app = Application.builder().token(TELEGRAM_BOT_TOKEN).build()
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message))
    log.info("bot starting, forwarding to %s", ORCHESTRATOR_URL)
    app.run_polling()


if __name__ == "__main__":
    main()
