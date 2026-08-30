"""The core LangGraph agent: retrieve memory -> reason/call tools -> persist memory.

    retrieve_memory -> agent <-> tools
                          |
                    persist_memory -> END
"""

from typing import Annotated, TypedDict

from langchain_anthropic import ChatAnthropic
from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage
from langgraph.graph import END, StateGraph
from langgraph.graph.message import add_messages

from app import memory
from app.config import settings
from app.mcp_client import load_mcp_tools

SYSTEM_PROMPT = (
    "You are the operations assistant for the company. Use the available "
    "tools to look up or change company data (tasks, long-term memory). "
    "Never invent task IDs, statuses, or facts you have not retrieved via a "
    "tool. Keep replies short and in the language the user wrote in."
)


class AgentState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
    user_id: str
    retrieved_memory: list[str]


def _last_human_text(messages: list[AnyMessage]) -> str:
    for m in reversed(messages):
        if isinstance(m, HumanMessage):
            return str(m.content)
    return ""


async def retrieve_memory_node(state: AgentState) -> dict:
    query = _last_human_text(state["messages"])
    memories = await memory.retrieve(query, state["user_id"]) if query else []
    return {"retrieved_memory": memories}


async def agent_node(state: AgentState) -> dict:
    tools = await load_mcp_tools()
    llm = ChatAnthropic(
        model=settings.anthropic_model,
        api_key=settings.anthropic_api_key,
    ).bind_tools(tools)

    context = "\n".join(f"- {m}" for m in state["retrieved_memory"]) or "(none)"
    system = SystemMessage(content=f"{SYSTEM_PROMPT}\n\nRelevant memory:\n{context}")

    response = await llm.ainvoke([system, *state["messages"]])
    return {"messages": [response]}


async def tools_node(state: AgentState) -> dict:
    tools = {t.name: t for t in await load_mcp_tools()}
    last_message = state["messages"][-1]
    outputs: list[ToolMessage] = []
    for call in last_message.tool_calls:
        tool = tools.get(call["name"])
        if tool is None:
            content = f"error: unknown tool {call['name']}"
        else:
            try:
                content = str(await tool.ainvoke(call["args"]))
            except Exception as exc:  # surfaced to the LLM, not raised, so it can retry/adjust
                content = f"error: {exc}"
        outputs.append(ToolMessage(content=content, tool_call_id=call["id"]))
    return {"messages": outputs}


async def persist_memory_node(state: AgentState) -> dict:
    last_user = _last_human_text(state["messages"])
    last_ai = next(
        (m.content for m in reversed(state["messages"]) if isinstance(m, AIMessage)), None
    )
    if last_user and last_ai:
        await memory.store(
            f"User asked: {last_user}\nAssistant answered: {last_ai}",
            state["user_id"],
        )
    return {}


def should_continue(state: AgentState) -> str:
    last_message = state["messages"][-1]
    if getattr(last_message, "tool_calls", None):
        return "tools"
    return "persist_memory"


def build_graph():
    graph = StateGraph(AgentState)
    graph.add_node("retrieve_memory", retrieve_memory_node)
    graph.add_node("agent", agent_node)
    graph.add_node("tools", tools_node)
    graph.add_node("persist_memory", persist_memory_node)

    graph.set_entry_point("retrieve_memory")
    graph.add_edge("retrieve_memory", "agent")
    graph.add_conditional_edges(
        "agent", should_continue, {"tools": "tools", "persist_memory": "persist_memory"}
    )
    graph.add_edge("tools", "agent")
    graph.add_edge("persist_memory", END)

    return graph.compile()
