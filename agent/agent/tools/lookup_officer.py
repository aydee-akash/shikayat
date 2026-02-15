"""Tool: find the responsible officer via backend API."""
from __future__ import annotations

import logging

import httpx

logger = logging.getLogger(__name__)

TOOL_SCHEMA = {
    "type": "object",
    "properties": {
        "category": {"type": "string", "description": "Complaint category"},
        "ward": {"type": "string", "description": "Ward name"},
        "zone": {"type": "string", "description": "Zone name"},
    },
    "required": ["category", "ward"],
}


async def _do_lookup(category: str, ward: str, api_base_url: str) -> dict:
    """Core lookup logic shared by both calling conventions."""
    from agent.agent.tools.categorize_complaint import CATEGORY_MAP

    cat_info = CATEGORY_MAP.get(category, CATEGORY_MAP.get("other", {}))
    role = cat_info.get("role", "ward_officer")

    api_url = f"{api_base_url}/api/v1/internal/lookup-officer"
    params = {"role": role, "ward": ward}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(api_url, params=params)
            resp.raise_for_status()
            data = resp.json()

        return {
            "success": True,
            "officer_id": data["id"],
            "officer_name": data["name"],
            "officer_designation": data.get("designation", ""),
            "officer_email": data.get("email", ""),
            "officer_role": data.get("role", role),
            "jurisdiction": ward,
        }
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            logger.warning("No officer found for role=%s ward=%s", role, ward)
            return {
                "success": False,
                "error": f"No officer found for role '{role}' in ward '{ward}'",
            }
        logger.error("Officer lookup HTTP error %s: %s", exc.response.status_code, exc.response.text)
        return {"success": False, "error": f"Backend returned {exc.response.status_code}"}
    except Exception as exc:
        logger.error("Officer lookup failed: %s", exc, exc_info=True)
        return {"success": False, "error": str(exc)}


async def lookup_officer_standalone(
    category: str,
    ward: str,
    zone: str = "",
    *,
    api_base_url: str = "http://localhost:8000",
) -> dict:
    """Find the officer (ElevenLabs webhook path — no ConversationContext)."""
    return await _do_lookup(category, ward, api_base_url)
