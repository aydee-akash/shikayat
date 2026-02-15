"""Tool: register a complaint in the system via backend API."""
from __future__ import annotations

import logging

import httpx

logger = logging.getLogger(__name__)

TOOL_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {
            "type": "string",
            "description": "Short title for the complaint",
        },
        "description": {
            "type": "string",
            "description": "Detailed description of the complaint",
        },
        "category": {
            "type": "string",
            "description": "Complaint category (e.g. roads, water, drainage, electricity, garbage, street_lights, sanitation, parks, encroachment, building, traffic, other)",
        },
        "severity": {
            "type": "string",
            "enum": ["low", "medium", "high", "critical"],
        },
        "location": {
            "type": "string",
            "description": "Location of the issue",
        },
    },
    "required": ["title", "description", "category", "severity", "location"],
}

# Maps chat category strings to DB category lookup keys
CATEGORY_LOOKUP = {
    "roads": "Roads & Potholes",
    "pothole": "Roads & Potholes",
    "water": "Water Supply",
    "water_supply": "Water Supply",
    "drainage": "Drainage & Sewage",
    "sewage": "Drainage & Sewage",
    "electricity": "Electricity",
    "garbage": "Garbage & Waste",
    "waste": "Garbage & Waste",
    "street_lights": "Street Lights",
    "sanitation": "Public Toilets",
    "parks": "Parks & Gardens",
    "encroachment": "Encroachment",
    "building": "Building & Construction",
    "traffic": "Traffic & Signals",
    "noise": "Noise Pollution",
    "stray_animals": "Stray Animals",
    "other": "Other",
}


async def _lookup_category_id(category: str, api_base_url: str) -> str | None:
    """Look up the category UUID from the backend."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{api_base_url}/api/v1/categories")
            resp.raise_for_status()
            categories = resp.json()

        # Try exact name match first
        target_name = CATEGORY_LOOKUP.get(category.lower(), category)
        for cat in categories:
            if cat["name"].lower() == target_name.lower():
                return str(cat["id"])

        # Fuzzy match
        for cat in categories:
            if category.lower() in cat["name"].lower() or cat["name"].lower() in category.lower():
                return str(cat["id"])

        return None
    except Exception as exc:
        logger.error("Category lookup failed: %s", exc)
        return None


async def _lookup_officer_id(category: str, ward: str, api_base_url: str) -> str | None:
    """Look up the officer for this category/ward."""
    from agent.agent.tools.categorize_complaint import CATEGORY_MAP
    cat_info = CATEGORY_MAP.get(category.lower(), CATEGORY_MAP.get("other", {}))
    role = cat_info.get("role", "ward_officer")

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{api_base_url}/api/v1/internal/lookup-officer",
                params={"role": role, "ward": ward},
            )
            if resp.status_code == 200:
                return resp.json().get("id")
    except Exception as exc:
        logger.error("Officer lookup failed: %s", exc)
    return None


async def register_complaint(
    title: str,
    description: str,
    category: str,
    severity: str,
    location: str,
    *,
    api_base_url: str = "http://localhost:8000",
    auth_token: str = "",
) -> dict:
    """Register the complaint by calling the backend API."""
    if not auth_token:
        return {"success": False, "error": "No authentication token available"}

    # Look up category ID and officer
    category_id = await _lookup_category_id(category, api_base_url)
    officer_id = await _lookup_officer_id(category, location, api_base_url)

    api_url = f"{api_base_url}/api/v1/complaints"

    payload: dict = {
        "title": title,
        "description": description,
        "priority": severity,
        "location_address": location,
        "language_detected": "en",
    }
    if category_id:
        payload["category_id"] = category_id
    if officer_id:
        payload["assigned_officer_id"] = officer_id

    headers = {"Authorization": f"Bearer {auth_token}"}

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(api_url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()

        return {
            "success": True,
            "tracking_number": data["tracking_number"],
            "complaint_id": str(data["id"]),
            "message": f"Complaint registered as {data['tracking_number']}",
            "assigned_to": "Concerned officer has been notified" if data.get("assigned_officer_id") else "Pending assignment",
        }
    except httpx.HTTPStatusError as exc:
        logger.error("Complaint registration HTTP error %s: %s", exc.response.status_code, exc.response.text)
        return {"success": False, "error": f"Backend returned {exc.response.status_code}"}
    except Exception as exc:
        logger.error("Complaint registration failed: %s", exc, exc_info=True)
        return {"success": False, "error": str(exc)}
