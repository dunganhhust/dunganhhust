"""Bridge between LangGraph/LangChain tool-calling and the MCP gateway.

Discovers whatever tools the gateway currently exposes (so adding a tool to
`mcp-gateway/server.py` makes it available to the agent with no orchestrator
change), and wraps each as a LangChain StructuredTool backed by an MCP call
over SSE.
"""

from contextlib import asynccontextmanager
from typing import Any, Optional

from langchain_core.tools import StructuredTool
from mcp import ClientSession
from mcp.client.sse import sse_client
from pydantic import BaseModel, create_model

from app.config import settings

_JSON_TYPE_MAP: dict[str, type] = {
    "string": str,
    "integer": int,
    "number": float,
    "boolean": bool,
    "array": list,
    "object": dict,
}


def _schema_to_model(tool_name: str, schema: dict) -> type[BaseModel]:
    properties = schema.get("properties", {})
    required = set(schema.get("required", []))
    fields: dict[str, Any] = {}
    for field_name, field_schema in properties.items():
        py_type = _JSON_TYPE_MAP.get(field_schema.get("type"), str)
        if field_name in required:
            fields[field_name] = (py_type, ...)
        else:
            fields[field_name] = (Optional[py_type], field_schema.get("default", None))
    return create_model(f"{tool_name}_Args", **fields)


@asynccontextmanager
async def mcp_session():
    async with sse_client(settings.mcp_gateway_url) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            yield session


def _wrap_tool(name: str, description: str, args_model: type[BaseModel]) -> StructuredTool:
    async def _call(**kwargs: Any) -> str:
        # NB: opens a fresh MCP session per call for simplicity. A high-traffic
        # deployment should hold one long-lived session instead.
        clean_kwargs = {k: v for k, v in kwargs.items() if v is not None}
        async with mcp_session() as session:
            result = await session.call_tool(name, arguments=clean_kwargs)
        return "\n".join(block.text for block in result.content if hasattr(block, "text"))

    return StructuredTool.from_function(
        coroutine=_call,
        name=name,
        description=description,
        args_schema=args_model,
    )


async def load_mcp_tools() -> list[StructuredTool]:
    async with mcp_session() as session:
        listing = await session.list_tools()

    return [
        _wrap_tool(tool.name, tool.description or "", _schema_to_model(tool.name, tool.inputSchema or {}))
        for tool in listing.tools
    ]
