import asyncio
import json
from typing import Any, Optional

from fastapi import WebSocket


class ConnectionManager:
    """In-memory WebSocket connection manager scoped by role and table QR identifier.

    Note: In a multi-worker production deployment, replace in-memory sets with
    a shared pub/sub broker such as Redis.
    """

    def __init__(self) -> None:
        self.staff_connections: set[WebSocket] = set()
        self.kitchen_connections: set[WebSocket] = set()
        self.table_connections: dict[str, set[WebSocket]] = {}
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    def set_event_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    async def connect_staff(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.staff_connections.add(websocket)

    def disconnect_staff(self, websocket: WebSocket) -> None:
        self.staff_connections.discard(websocket)

    async def connect_kitchen(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.kitchen_connections.add(websocket)

    def disconnect_kitchen(self, websocket: WebSocket) -> None:
        self.kitchen_connections.discard(websocket)

    async def connect_table(self, qr_identifier: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.table_connections.setdefault(qr_identifier, set()).add(websocket)

    def disconnect_table(self, qr_identifier: str, websocket: WebSocket) -> None:
        if qr_identifier in self.table_connections:
            self.table_connections[qr_identifier].discard(websocket)
            if not self.table_connections[qr_identifier]:
                del self.table_connections[qr_identifier]

    async def _send_group(self, connections: set[WebSocket], message: dict[str, Any]) -> None:
        if not connections:
            return
        payload = json.dumps(message, default=str)
        dead: list[WebSocket] = []
        for ws in list(connections):
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            connections.discard(ws)

    async def broadcast_staff(self, event: str, data: dict[str, Any]) -> None:
        await self._send_group(self.staff_connections, {"event": event, "data": data})

    async def broadcast_kitchen(self, event: str, data: dict[str, Any]) -> None:
        await self._send_group(self.kitchen_connections, {"event": event, "data": data})

    async def broadcast_table(self, qr_identifier: str, event: str, data: dict[str, Any]) -> None:
        conns = self.table_connections.get(qr_identifier)
        if conns:
            await self._send_group(conns, {"event": event, "data": data})

    def schedule(self, coro) -> None:
        """Schedule a broadcast coroutine safely from sync threadpool or async contexts."""
        try:
            running = asyncio.get_running_loop()
            running.create_task(coro)
            return
        except RuntimeError:
            pass
        if self._loop and self._loop.is_running():
            asyncio.run_coroutine_threadsafe(coro, self._loop)
        else:
            coro.close()


manager = ConnectionManager()
