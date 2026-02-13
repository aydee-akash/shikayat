"""Chat service — manages conversations with Together AI (Qwen3.5-9B) + tool calling."""

from __future__ import annotations

import json
import logging
import os
import re
import uuid
from typing import Any

from together import Together

from agent.agent.elevenlabs_prompt import SYSTEM_PROMPT
from agent.agent.tools.categorize_complaint import (
    CATEGORY_MAP,
    TOOL_SCHEMA as CATEGORIZE_SCHEMA,
    categorize_complaint,
)
from agent.agent.tools.get_location import (
    TOOL_SCHEMA as LOCATION_SCHEMA,
    get_location,
)
from agent.agent.tools.lookup_officer import (
    TOOL_SCHEMA as OFFICER_SCHEMA,
    lookup_officer_standalone,
)
from agent.agent.tools.register_complaint import (
    TOOL_SCHEMA as REGISTER_SCHEMA,
    register_complaint,
)

logger = logging.getLogger(__name__)

MODEL = "zai-org/GLM-5"
MAX_TOOL_ROUNDS = 5

# ── Language names ───────────────────────────────────────────────────────────

LANG_NAMES = {
    "hi": "Hindi (हिंदी)",
    "ta": "Tamil (தமிழ்)",
    "te": "Telugu (తెలుగు)",
    "bn": "Bengali (বাংলা)",
    "kn": "Kannada (ಕನ್ನಡ)",
    "mr": "Marathi (मराठी)",
    "en": "English",
}

# ── Tool definitions (OpenAI function-calling format) ────────────────────────

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_location",
            "description": "Reverse geocode GPS coordinates into address, ward, and zone.",
            "parameters": LOCATION_SCHEMA,
        },
    },
    {
        "type": "function",
        "function": {
            "name": "request_location",
            "description": "Show a GPS location-sharing button to the citizen. Call this when you need the citizen's location. The citizen will tap the button to share their GPS coordinates.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "request_photo",
            "description": "Show a photo upload button to the citizen. Call this when you need the citizen to share a photo or video of the issue.",
            "parameters": {},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "categorize_complaint",
            "description": "Categorize a complaint with all structured data gathered from the conversation.",
            "parameters": CATEGORIZE_SCHEMA,
        },
    },
    {
        "type": "function",
        "function": {
            "name": "lookup_officer",
            "description": "Find the responsible officer for a given complaint category and ward.",
            "parameters": OFFICER_SCHEMA,
        },
    },
    {
        "type": "function",
        "function": {
            "name": "register_complaint",
            "description": "Register the complaint in the system after the citizen confirms all details. Returns tracking number.",
            "parameters": REGISTER_SCHEMA,
        },
    },
]

# ── Tool executor ────────────────────────────────────────────────────────────

async def _execute_tool(name: str, args: dict, api_base_url: str, auth_token: str = "") -> dict:
    """Run a tool by name and return the result dict."""
    if name == "get_location":
        return await get_location(**args)
    elif name == "request_location":
        # UI-only tool — tells frontend to show GPS button
        return {"action": "request_location", "status": "Button shown to citizen"}
    elif name == "request_photo":
        # UI-only tool — tells frontend to show photo upload button
        return {"action": "request_photo", "status": "Button shown to citizen"}
    elif name == "categorize_complaint":
        return await categorize_complaint(**args)
    elif name == "lookup_officer":
        return await lookup_officer_standalone(**args, api_base_url=api_base_url)
    elif name == "register_complaint":
        return await register_complaint(**args, api_base_url=api_base_url, auth_token=auth_token)
    else:
        return {"error": f"Unknown tool: {name}"}


# ── Link session media to complaint after registration ───────────────────────

async def _link_session_media(session_id: str, complaint_id: str) -> None:
    """Update all pending media_attachments for this session to the registered complaint."""
    try:
        from app.core.database import async_session as session_factory
        from app.models.media import MediaAttachment
        from sqlalchemy import update

        async with session_factory() as db:
            await db.execute(
                update(MediaAttachment)
                .where(
                    MediaAttachment.session_id == session_id,
                    MediaAttachment.complaint_id.is_(None),
                )
                .values(complaint_id=uuid.UUID(complaint_id))
            )
            await db.commit()
            logger.info("Linked session %s media to complaint %s", session_id, complaint_id)
    except Exception as exc:
        logger.error("Failed to link session media: %s", exc)


# ── Parse Qwen's text-based tool calls ───────────────────────────────────────

def _parse_text_tool_calls(text: str) -> list[tuple[str, dict]]:
    """Parse <tool_call><function=name><parameter=k>v</parameter></function></tool_call>."""
    calls = []
    fn_match = re.search(r"<function=(\w+)>", text)
    if not fn_match:
        return calls
    fn_name = fn_match.group(1)
    params = {}
    for m in re.finditer(r"<parameter=(\w+)>\s*(.*?)\s*(?:</parameter>|<parameter=|</function>|$)", text, re.DOTALL):
        key = m.group(1)
        val = m.group(2).strip()
        if val.lower() in ("true", "false"):
            params[key] = val.lower() == "true"
        else:
            try:
                params[key] = json.loads(val)
            except (json.JSONDecodeError, ValueError):
                params[key] = val
    calls.append((fn_name, params))
    return calls


# ── Session store (in-memory, keyed by session_id) ───────────────────────────

_sessions: dict[str, list[dict[str, Any]]] = {}
_session_meta: dict[str, dict[str, str]] = {}  # session_id -> {token, language}


def _get_or_create_session(
    session_id: str | None, language: str | None = None
) -> tuple[str, list[dict]]:
    if session_id and session_id in _sessions:
        return session_id, _sessions[session_id]
    sid = session_id or uuid.uuid4().hex[:12]
    lang_name = LANG_NAMES.get(language or "hi", "Hindi (हिंदी)")
    lang_instruction = (
        f"\n\nIMPORTANT: The citizen selected {lang_name} as their language. "
        f"Greet and respond in {lang_name} throughout the conversation."
    )
    messages = [{"role": "system", "content": SYSTEM_PROMPT + lang_instruction}]
    _sessions[sid] = messages
    return sid, messages


def clear_session(session_id: str) -> None:
    _sessions.pop(session_id, None)
    _session_meta.pop(session_id, None)


# ── Main chat function ──────────────────────────────────────────────────────

async def chat(
    user_message: str,
    session_id: str | None = None,
    language: str | None = None,
    location: dict | None = None,
    api_base_url: str = "http://localhost:8000",
    auth_token: str = "",
) -> dict:
    """Process a user message and return the agent's response."""
    sid, messages = _get_or_create_session(session_id, language)

    # Store session metadata
    if auth_token:
        _session_meta.setdefault(sid, {})["token"] = auth_token
    if language:
        _session_meta.setdefault(sid, {})["language"] = language
    token = _session_meta.get(sid, {}).get("token", "")
    lang = _session_meta.get(sid, {}).get("language", "hi")

    # If location provided, auto-geocode and enrich the user message
    enriched_message = user_message
    if location:
        loc_result = await get_location(lat=location["lat"], lng=location["lng"])
        addr = loc_result.get("address", "")
        ward = loc_result.get("ward", "")
        city = loc_result.get("city", "")
        enriched_message = (
            f"{user_message}\n\n"
            f"[GPS Location: {location['lat']}, {location['lng']} → "
            f"{addr}, {ward}, {city}]"
        )

    messages.append({"role": "user", "content": enriched_message})

    client = Together(api_key=os.environ.get("TOGETHER_API_KEY", ""))

    tool_calls_log: list[dict] = []
    registered: dict | None = None
    # Check if already registered in this session (prevent duplicate registrations)
    already_registered = _session_meta.get(sid, {}).get("registered", False)

    for _round in range(MAX_TOOL_ROUNDS):
        response = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=TOOLS,
            temperature=0.3,
            max_tokens=1024,
        )

        choice = response.choices[0]
        assistant_msg = choice.message

        msg_dict: dict[str, Any] = {"role": "assistant"}
        if assistant_msg.content:
            msg_dict["content"] = assistant_msg.content
        if assistant_msg.tool_calls:
            msg_dict["tool_calls"] = [
                {
                    "id": tc.id,
                    "type": "function",
                    "function": {
                        "name": tc.function.name,
                        "arguments": tc.function.arguments,
                    },
                }
                for tc in assistant_msg.tool_calls
            ]
        messages.append(msg_dict)

        if not assistant_msg.tool_calls:
            break

        for tc in assistant_msg.tool_calls:
            fn_name = tc.function.name
            try:
                fn_args = json.loads(tc.function.arguments)
            except json.JSONDecodeError:
                fn_args = {}

            logger.info("Tool call: %s(%s)", fn_name, fn_args)
            # Skip duplicate registration
            if fn_name == "register_complaint" and already_registered:
                result = {"success": True, "message": "Complaint already registered", "tracking_number": _session_meta.get(sid, {}).get("tracking_number", "")}
            else:
                result = await _execute_tool(fn_name, fn_args, api_base_url, auth_token=token)
            tool_calls_log.append({"tool": fn_name, "args": fn_args, "result": result})

            if fn_name == "register_complaint" and result.get("success") and not already_registered:
                registered = result
                already_registered = True
                _session_meta.setdefault(sid, {})["registered"] = True
                _session_meta[sid]["tracking_number"] = result.get("tracking_number", "")
                if result.get("complaint_id"):
                    await _link_session_media(sid, result["complaint_id"])

            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "content": json.dumps(result),
            })

    # ── Handle Qwen's text-based <tool_call> fallback ──────────────
    last_assistant = messages[-1] if messages[-1].get("role") == "assistant" else None
    if last_assistant and last_assistant.get("content") and "<tool_call>" in last_assistant["content"]:
        text_tool_calls = _parse_text_tool_calls(last_assistant["content"])
        for fn_name, fn_args in text_tool_calls:
            logger.info("Text tool call: %s(%s)", fn_name, fn_args)
            if fn_name == "register_complaint" and already_registered:
                result = {"success": True, "message": "Complaint already registered", "tracking_number": _session_meta.get(sid, {}).get("tracking_number", "")}
            else:
                result = await _execute_tool(fn_name, fn_args, api_base_url, auth_token=token)
            tool_calls_log.append({"tool": fn_name, "args": fn_args, "result": result})

            if fn_name == "register_complaint" and result.get("success") and not already_registered:
                registered = result
                already_registered = True
                _session_meta.setdefault(sid, {})["registered"] = True
                _session_meta[sid]["tracking_number"] = result.get("tracking_number", "")
                if result.get("complaint_id"):
                    await _link_session_media(sid, result["complaint_id"])

            fake_id = f"text_call_{uuid.uuid4().hex[:8]}"
            messages.append({
                "role": "tool",
                "tool_call_id": fake_id,
                "content": json.dumps(result),
            })

        if text_tool_calls:
            last_assistant["content"] = re.sub(
                r"<tool_call>.*", "", last_assistant["content"], flags=re.DOTALL
            ).strip()
            if not last_assistant["content"]:
                last_assistant["content"] = "Processing..."

            response = client.chat.completions.create(
                model=MODEL,
                messages=messages,
                temperature=0.3,
                max_tokens=1024,
            )
            final_msg = response.choices[0].message
            if final_msg.content:
                messages.append({"role": "assistant", "content": final_msg.content})

    # Extract final text response
    final_text = ""
    for msg in reversed(messages):
        if msg.get("role") == "assistant" and msg.get("content"):
            final_text = msg["content"]
            break
    final_text = re.sub(r"<think>.*?</think>", "", final_text, flags=re.DOTALL).strip()
    final_text = re.sub(r"<tool_call>.*", "", final_text, flags=re.DOTALL).strip()

    # ── Auto-detect UI actions from response text (fallback for models that ──
    # ── don't reliably call request_location / request_photo tools)         ──
    called_tools = {tc["tool"] for tc in tool_calls_log}
    lower_text = final_text.lower()

    # Only ask for location if NOT already provided in this conversation
    location_already_shared = any(
        "[gps location:" in (m.get("content") or "").lower() or "[gps:" in (m.get("content") or "").lower()
        for m in messages if m.get("role") == "user"
    )

    # Question-like patterns that indicate the agent is ASKING for location (not acknowledging)
    LOCATION_ASK_HINTS = [
        "tell me the", "could you", "can you share", "share your location",
        "where is", "which road", "which area", "which society", "which street",
        "exact location", "nearest landmark", "share location",
        "कहाँ है", "कहां है", "लोकेशन भेज", "जगह बता", "पता बता",
    ]
    PHOTO_HINTS = [
        "share a photo", "send a photo", "take a photo", "upload a photo",
        "share a video", "photo or video", "could you please share",
        "please take a photo", "please share a photo",
        "फोटो भेज", "फोटो लीजिए", "वीडियो भेज", "तस्वीर भेज",
    ]

    if ("request_location" not in called_tools
            and not location_already_shared
            and any(h in lower_text for h in LOCATION_ASK_HINTS)):
        tool_calls_log.append({"tool": "request_location", "args": {}, "result": {"action": "request_location"}})

    if "request_photo" not in called_tools and any(h in lower_text for h in PHOTO_HINTS):
        tool_calls_log.append({"tool": "request_photo", "args": {}, "result": {"action": "request_photo"}})

    return {
        "session_id": sid,
        "response": final_text,
        "tool_calls": tool_calls_log if tool_calls_log else None,
        "registered": registered,
    }
