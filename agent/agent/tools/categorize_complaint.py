"""Tool: categorize a complaint with rich structured data extraction."""

CATEGORY_MAP = {
    "roads": {"id": "roads", "name": "Roads & Potholes", "name_hi": "सड़कें और गड्ढे", "role": "road_inspector"},
    "water_supply": {"id": "water_supply", "name": "Water Supply", "name_hi": "जल आपूर्ति", "role": "water_supply_engineer"},
    "drainage": {"id": "drainage", "name": "Drainage & Sewage", "name_hi": "नाली और सीवेज", "role": "sanitation_head"},
    "electricity": {"id": "electricity", "name": "Electricity", "name_hi": "बिजली", "role": "electrical_engineer"},
    "garbage": {"id": "garbage", "name": "Garbage & Waste", "name_hi": "कचरा और अपशिष्ट", "role": "sanitation_head"},
    "street_lights": {"id": "street_lights", "name": "Street Lights", "name_hi": "स्ट्रीट लाइट", "role": "electrical_engineer"},
    "sanitation": {"id": "sanitation", "name": "Public Toilets", "name_hi": "सार्वजनिक शौचालय", "role": "sanitation_head"},
    "parks": {"id": "parks", "name": "Parks & Gardens", "name_hi": "पार्क और बगीचे", "role": "ward_officer"},
    "encroachment": {"id": "encroachment", "name": "Encroachment", "name_hi": "अतिक्रमण", "role": "ward_officer"},
    "building": {"id": "building", "name": "Building & Construction", "name_hi": "भवन और निर्माण", "role": "building_inspector"},
    "noise": {"id": "noise", "name": "Noise Pollution", "name_hi": "ध्वनि प्रदूषण", "role": "ward_officer"},
    "stray_animals": {"id": "stray_animals", "name": "Stray Animals", "name_hi": "आवारा पशु", "role": "ward_officer"},
    "traffic": {"id": "traffic", "name": "Traffic & Parking", "name_hi": "यातायात और पार्किंग", "role": "traffic_officer"},
    "other": {"id": "other", "name": "Other", "name_hi": "अन्य", "role": "ward_officer"},
}

TOOL_SCHEMA = {
    "type": "object",
    "properties": {
        "category": {
            "type": "string",
            "enum": list(CATEGORY_MAP.keys()),
            "description": "Primary complaint category",
        },
        "sub_category": {
            "type": "string",
            "description": "More specific sub-category (e.g., 'pothole', 'water_leak', 'sewage_overflow')",
        },
        "priority": {
            "type": "string",
            "enum": ["low", "medium", "high", "critical"],
            "description": "Priority based on severity, injuries, and impact",
        },
        "summary_en": {
            "type": "string",
            "description": "Detailed English summary of the complaint for officer records",
        },
        "summary_citizen_lang": {
            "type": "string",
            "description": "Summary in the citizen's language for confirmation",
        },
        "location_text": {
            "type": "string",
            "description": "Full location as described by citizen",
        },
        "severity_level": {
            "type": "string",
            "enum": ["low", "medium", "high", "critical"],
        },
        "injuries_reported": {"type": "boolean"},
        "injury_details": {"type": "string"},
        "property_damage": {"type": "boolean"},
        "damage_details": {"type": "string"},
        "safety_hazard": {"type": "boolean"},
        "hazard_type": {"type": "string"},
        "health_risk": {"type": "boolean"},
        "health_risk_details": {"type": "string"},
        "blocking_traffic": {"type": "boolean"},
        "blocking_access": {"type": "boolean"},
        "started_when": {"type": "string", "description": "When the problem started"},
        "frequency": {"type": "string", "description": "How often the problem occurs"},
        "getting_worse": {"type": "boolean"},
        "worst_time": {"type": "string"},
        "recent_incident": {"type": "string", "description": "Any recent incident related to this"},
        "estimated_people_affected": {"type": "string"},
        "affected_groups": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Groups affected: children, elderly, commuters, residents, etc.",
        },
        "disruption_type": {"type": "string"},
        "economic_impact": {"type": "string"},
        "reported_before": {"type": "boolean"},
        "previous_complaint_details": {"type": "string"},
        "temp_fixes_attempted": {"type": "string"},
    },
    "required": ["category", "priority", "summary_en", "location_text", "severity_level"],
}


async def categorize_complaint(**kwargs) -> dict:
    """Extract and categorize all complaint data."""
    category = kwargs.get("category", "other")
    cat_info = CATEGORY_MAP.get(category, CATEGORY_MAP["other"])

    return {
        "success": True,
        "category_id": cat_info["id"],
        "category_name": cat_info["name"],
        "category_name_hi": cat_info["name_hi"],
        "responsible_role": cat_info["role"],
        "priority": kwargs.get("priority", "medium"),
        "summary_en": kwargs.get("summary_en", ""),
        "summary_citizen_lang": kwargs.get("summary_citizen_lang", ""),
        "sub_category": kwargs.get("sub_category", ""),
        # Severity
        "severity_level": kwargs.get("severity_level", "medium"),
        "injuries_reported": kwargs.get("injuries_reported", False),
        "injury_details": kwargs.get("injury_details", ""),
        "property_damage": kwargs.get("property_damage", False),
        "damage_details": kwargs.get("damage_details", ""),
        "safety_hazard": kwargs.get("safety_hazard", False),
        "hazard_type": kwargs.get("hazard_type", ""),
        "health_risk": kwargs.get("health_risk", False),
        "health_risk_details": kwargs.get("health_risk_details", ""),
        "blocking_traffic": kwargs.get("blocking_traffic", False),
        "blocking_access": kwargs.get("blocking_access", False),
        # Timeline
        "started_when": kwargs.get("started_when", ""),
        "frequency": kwargs.get("frequency", ""),
        "getting_worse": kwargs.get("getting_worse", False),
        "worst_time": kwargs.get("worst_time", ""),
        "recent_incident": kwargs.get("recent_incident", ""),
        # Impact
        "estimated_people_affected": kwargs.get("estimated_people_affected", ""),
        "affected_groups": kwargs.get("affected_groups", []),
        "disruption_type": kwargs.get("disruption_type", ""),
        "economic_impact": kwargs.get("economic_impact", ""),
        # Previous efforts
        "reported_before": kwargs.get("reported_before", False),
        "previous_complaint_details": kwargs.get("previous_complaint_details", ""),
        "temp_fixes_attempted": kwargs.get("temp_fixes_attempted", ""),
        # Location
        "location_text": kwargs.get("location_text", ""),
        "confidence": 0.9,
    }
