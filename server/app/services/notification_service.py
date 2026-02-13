from __future__ import annotations

"""Real-time notification service — Redis pub/sub for complaint updates."""
import json
import logging
from typing import Any

from app.core.redis import get_redis

logger = logging.getLogger(__name__)


async def notify_citizen(citizen_user_id: str, event_type: str, data: dict[str, Any]):
    """Send real-time update to a citizen's PWA."""
    redis = await get_redis()
    channel = f"citizen:{citizen_user_id}:updates"
    payload = json.dumps({
        "type": event_type,
        **data,
    })
    await redis.publish(channel, payload)
    logger.info(f"Notified citizen {citizen_user_id}: {event_type}")


async def notify_officer(officer_id: str, event_type: str, data: dict[str, Any]):
    """Send real-time update to an officer's portal."""
    redis = await get_redis()
    channel = f"officer:{officer_id}:updates"
    payload = json.dumps({
        "type": event_type,
        **data,
    })
    await redis.publish(channel, payload)
    logger.info(f"Notified officer {officer_id}: {event_type}")


async def notify_complaint_update(
    complaint_id: str,
    citizen_user_id: str,
    officer_id: str | None,
    update_type: str,  # "status_change", "phase_added", "registered", "reassigned"
    data: dict[str, Any],
):
    """Notify both citizen and officer about a complaint update."""
    # Notify citizen
    await notify_citizen(citizen_user_id, update_type, {
        "complaint_id": complaint_id,
        **data,
    })

    # Notify officer if assigned
    if officer_id:
        await notify_officer(officer_id, update_type, {
            "complaint_id": complaint_id,
            **data,
        })
