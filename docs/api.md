# API reference

FastAPI publishes the full OpenAPI schema and interactive request forms at `http://localhost:8000/docs`.

## Authentication

Protected HTTP requests use `Authorization: Bearer <access_token>`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | Return JWT and user profile |
| GET | `/api/auth/me` | Authenticated | Return the current profile |
| POST | `/api/auth/register` | Admin | Create a team account |

## Customer

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/customer/menu/categories` | List active categories |
| GET | `/api/customer/menu` | List menu items; accepts `category_id`, `search`, `include_unavailable` |
| GET | `/api/customer/tables/{qr_identifier}` | Validate an active table QR |
| GET | `/api/customer/tables/{qr_identifier}/orders` | List recent orders at that table |
| POST | `/api/customer/orders` | Place order with `qr_identifier`, line items and optional `client_request_id` |
| GET | `/api/customer/orders/{order_id}?qr_identifier=...` | Read an order after QR ownership check |
| POST | `/api/customer/orders/{order_id}/request-bill?qr_identifier=...` | Request a bill after service |

## Staff, kitchen and billing

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/staff/orders` | Staff/Admin | List orders; optional status and bill request filters |
| GET | `/api/staff/orders/{id}` | Staff/Admin | Read order details |
| PATCH | `/api/staff/orders/{id}/accept` | Staff/Admin | Accept a placed order |
| PATCH | `/api/staff/orders/{id}/reject` | Staff/Admin | Reject with a reason |
| PATCH | `/api/staff/orders/{id}/serve` | Staff/Admin | Serve a ready order |
| GET | `/api/staff/tables` | Staff/Admin | Table occupancy and active order counts |
| GET | `/api/kitchen/orders` | Kitchen/Admin | List accepted, preparing and ready orders |
| PATCH | `/api/kitchen/orders/{id}/start` | Kitchen/Admin | Move accepted order to preparing |
| PATCH | `/api/kitchen/orders/{id}/ready` | Kitchen/Admin | Mark a preparing order ready |
| GET | `/api/billing/bills` | Staff/Admin | List bills; optional payment status filter |
| POST | `/api/billing/orders/{id}/generate` | Staff/Admin | Generate one bill for a served order |
| GET | `/api/billing/orders/{id}` | Staff/Admin | Read order bill |
| PATCH | `/api/billing/{id}/payment` | Staff/Admin | Record `CASH`, `COUNTER` or simulated `ONLINE` |

## Admin

Admin endpoints include `GET /api/admin/dashboard`; category list/create; menu list/create/update/delete and image upload; table list/create/update and QR generation; staff list/create/update; order list with status/date filters; and bill list with payment status filter. FastAPI OpenAPI contains precise schemas and response fields.

## WebSockets

| Path | Authorization | Events sent |
| --- | --- | --- |
| `/ws/staff?token=...` | Staff/Admin JWT | New/updated orders, bill requests, bills |
| `/ws/kitchen?token=...` | Kitchen/Admin JWT | Accepted and updated orders |
| `/ws/table/{qr_identifier}` | Table QR identifier | That table's order and bill updates |

Messages are JSON objects shaped as `{ "event": "order.placed", "data": { ... } }`. Connections are held in memory and require a shared broker for multi-worker deployments.
