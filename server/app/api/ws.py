"""WebSocket endpoints — real-time notifications."""
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.core.security import decode_token
from app.core.redis import get_redis

logger = logging.getLogger(__name__)

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/notifications")
async def notifications_ws(ws: WebSocket, token: str = Query(default="")):
    """Real-time complaint status updates via Redis pub/sub.

    Connect with: ws://host/api/v1/ws/notifications?token=<JWT>
    """
    await ws.accept()

    # Extract user info from token
    user_id = None
    user_type = None
    if token:
        payload = decode_token(token)
        if payload:
            user_id = payload.get("sub")
            user_type = payload.get("user_type")

    if not user_id:
        await ws.send_json({"type": "error", "message": "Authentication required"})
        await ws.close()
        return

    # Subscribe to user-specific Redis channel
    channel = f"{'citizen' if user_type == 'citizen' else 'officer'}:{user_id}:updates"
    logger.info(f"Notification WS connected: {channel}")

    redis = await get_redis()
    pubsub = redis.pubsub()
    await pubsub.subscribe(channel)

    try:
        # Send initial connected message
        await ws.send_json({"type": "connected", "channel": channel})

        # Listen for Redis messages and forward to WebSocket
        while True:
            message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            if message and message["type"] == "message":
                data = message["data"]
                if isinstance(data, str):
                    await ws.send_text(data)
                else:
                    await ws.send_text(data.decode())

            # Also check if WebSocket is still alive (heartbeat)
            try:
                # Non-blocking receive to detect disconnects
                import asyncio
                try:
                    msg = await asyncio.wait_for(ws.receive_text(), timeout=0.1)
                    # Client might send ping
                    if msg == "ping":
                        await ws.send_json({"type": "pong"})
                except asyncio.TimeoutError:
                    pass
            except WebSocketDisconnect:
                break

    except WebSocketDisconnect:
        logger.info(f"Notification WS disconnected: {channel}")
    except Exception as e:
        logger.error(f"Notification WS error: {e}")
    finally:
        await pubsub.unsubscribe(channel)
        await pubsub.close()
