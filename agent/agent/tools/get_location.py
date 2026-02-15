"""Tool: reverse geocode GPS coordinates into address, ward, zone."""

from __future__ import annotations

import logging

import httpx

logger = logging.getLogger(__name__)

TOOL_SCHEMA = {
    "type": "object",
    "properties": {
        "lat": {"type": "number", "description": "Latitude"},
        "lng": {"type": "number", "description": "Longitude"},
    },
    "required": ["lat", "lng"],
}

NOMINATIM_URL = "https://nominatim.openstreetmap.org/reverse"


async def get_location(lat: float, lng: float) -> dict:
    """Reverse geocode coordinates using OpenStreetMap Nominatim."""
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                NOMINATIM_URL,
                params={"lat": lat, "lon": lng, "format": "json", "addressdetails": 1, "zoom": 18},
                headers={"User-Agent": "Shikayat-CivicApp/1.0"},
            )
            resp.raise_for_status()
            data = resp.json()

        addr = data.get("address", {})
        display = data.get("display_name", "")

        # Build structured response from OSM address components
        road = addr.get("road", addr.get("pedestrian", addr.get("footway", "")))
        suburb = addr.get("suburb", addr.get("neighbourhood", addr.get("quarter", "")))
        city = addr.get("city", addr.get("town", addr.get("village", addr.get("state_district", ""))))
        state = addr.get("state", "")
        postcode = addr.get("postcode", "")

        # Try to extract ward info (some Indian cities have it in suburb/neighbourhood)
        ward = ""
        for key in ("suburb", "neighbourhood", "quarter", "city_district"):
            val = addr.get(key, "")
            if val and ("ward" in val.lower() or val != road):
                ward = val
                break

        # Build a readable address
        parts = [p for p in [road, suburb, city] if p]
        readable_address = ", ".join(parts) if parts else display.split(",")[0]

        return {
            "success": True,
            "address": readable_address,
            "full_address": display,
            "ward": ward or suburb or "Unknown",
            "zone": city or "Unknown",
            "city": city or "Unknown",
            "state": state,
            "pin_code": postcode,
            "landmark": "",
        }

    except Exception as exc:
        logger.error("Reverse geocoding failed for %s, %s: %s", lat, lng, exc)
        return {
            "success": False,
            "address": f"GPS: {lat:.6f}, {lng:.6f}",
            "ward": "Unknown",
            "zone": "Unknown",
            "city": "Unknown",
            "pin_code": "",
            "error": str(exc),
        }
