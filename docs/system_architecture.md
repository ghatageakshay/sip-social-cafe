# System architecture

## Application shape

```mermaid
flowchart LR
  Guest[Customer browser] --> UI[React and Vite]
  Team[Staff, kitchen and admin browsers] --> UI
  UI -->|HTTP JSON / JWT| API[FastAPI routers]
  UI <-->|Role or table scoped events| WS[FastAPI WebSocket manager]
  API --> Services[Business services]
  Services --> Repos[Repositories]
  Repos --> DB[(PostgreSQL)]
  Services --> WS
  API --> Uploads[Local menu image uploads]
```

The React application contains customer, staff, kitchen and admin routes for Nukkad Cafe. Customer pages are public and identify a table by its QR identifier. Staff, kitchen and admin routes use JWT authentication and role checks. Axios API methods are grouped by feature in `frontend/src/api/services.js`.

The backend follows a router → service → repository → database structure. SQLAlchemy models define users, café tables, categories, menu items, orders, order items, status history and bills. Pydantic schemas validate input and describe API responses.

## Order and billing lifecycle

```mermaid
stateDiagram-v2
  [*] --> PLACED
  PLACED --> ACCEPTED: staff accepts
  PLACED --> REJECTED: staff rejects
  PLACED --> CANCELLED: cancellation
  ACCEPTED --> PREPARING: kitchen starts
  ACCEPTED --> CANCELLED: cancellation
  PREPARING --> READY: kitchen marks ready
  READY --> SERVED: staff serves
  SERVED --> COMPLETED: payment recorded
  COMPLETED --> [*]
  REJECTED --> [*]
  CANCELLED --> [*]
```

Order item names and prices are snapshots, so menu edits do not change historical orders. Order totals and tax are calculated on the backend. A bill is generated per served order, and payment records one of Cash, Counter or simulated Online. Successful payment moves a served order to Completed.

## Realtime events

The in-memory connection manager separates staff, kitchen and customer table connections. New orders are sent to staff; accepted and subsequent workflow updates are sent to staff and kitchen; table-specific order and bill updates go to that table's QR channel. Staff and kitchen sockets validate the JWT role when connecting. A multi-worker deployment needs shared pub/sub such as Redis because in-memory connections are local to one process.

## Data and setup notes

The database URL is assembled from backend environment variables in `backend/.env`. On app startup SQLAlchemy metadata creates missing tables. Development seeding is controlled by `SEED_DEMO_DATA`; disable it outside development. This prototype does not yet configure schema migrations. Local menu images are served from `/uploads`; storage uses the backend upload directory unless an image storage adapter is added.

The available API operations and schemas are documented by FastAPI OpenAPI at `/docs` when the backend is running. See the root README for setup, demo accounts and the end-to-end workflow.
