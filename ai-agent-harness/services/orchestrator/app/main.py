from contextlib import asynccontextmanager

import asyncpg
from fastapi import FastAPI
from langchain_core.messages import HumanMessage
from pydantic import BaseModel

from app.config import settings
from app.graph import build_graph

_graph = build_graph()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.pool = await asyncpg.create_pool(settings.database_url, min_size=1, max_size=5)
    yield
    await app.state.pool.close()


app = FastAPI(title="Agent Orchestrator", lifespan=lifespan)


class ChatRequest(BaseModel):
    user_id: str
    text: str


class ChatResponse(BaseModel):
    reply: str


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest) -> ChatResponse:
    pool: asyncpg.Pool = app.state.pool
    run_id = await pool.fetchval(
        "INSERT INTO agent_runs (user_id, input) VALUES ($1, $2) RETURNING id",
        req.user_id, req.text,
    )

    result = await _graph.ainvoke(
        {
            "messages": [HumanMessage(content=req.text)],
            "user_id": req.user_id,
            "retrieved_memory": [],
        }
    )
    reply = str(result["messages"][-1].content)

    await pool.execute(
        "UPDATE agent_runs SET output = $2, finished_at = now() WHERE id = $1",
        run_id, reply,
    )

    return ChatResponse(reply=reply)
