from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status

from app.core.security import decode_access_token
from app.models.user import UserRole
from app.websocket.manager import manager

router = APIRouter(tags=["WebSockets"])


def _verify_ws_token(token: str, allowed_roles: set[str]) -> bool:
    if not token:
        return False
    try:
        payload = decode_access_token(token)
        return payload.get("role") in allowed_roles
    except Exception:
        return False


@router.websocket("/ws/staff")
async def ws_staff(websocket: WebSocket, token: str = Query("")):
    if not _verify_ws_token(token, {UserRole.STAFF.value, UserRole.ADMIN.value}):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    await manager.connect_staff(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_staff(websocket)


@router.websocket("/ws/kitchen")
async def ws_kitchen(websocket: WebSocket, token: str = Query("")):
    if not _verify_ws_token(token, {UserRole.KITCHEN.value, UserRole.ADMIN.value}):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    await manager.connect_kitchen(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_kitchen(websocket)


@router.websocket("/ws/table/{qr_identifier}")
async def ws_table(websocket: WebSocket, qr_identifier: str):
    await manager.connect_table(qr_identifier, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_table(qr_identifier, websocket)
