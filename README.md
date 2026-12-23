# Sip & Social Cafe Management

A cafe ordering and operations app with QR table ordering, live order tracking, kitchen workflow, billing, and admin tools. Customers can browse the menu and order without signing in. Staff accept and serve orders, kitchen staff update preparation status, and administrators manage menu items, tables, team accounts, bills, and sales analytics.

## Features

- Table selection page and QR based customer menus
- Menu search, category navigation, item customization, and cart checkout
- Live order status updates over WebSockets
- Customer cancellation while an order is **Placed** or **Accepted**; cancellation is unavailable once preparation starts
- Staff order acceptance and rejection, ready order service, bill generation, payment recording, and printable receipts
- Kitchen dashboard for moving accepted orders through **Preparing** and **Ready**
- Admin tools for menu, image uploads, categories, table QR codes, staff, order history, and bills
- Sales analytics for 7, 30, or 90 days, including paid sales, order volume, daily activity, and top dishes

## Project structure

```text
frontend/      React, Vite, customer pages, and staff/admin dashboards
backend/       FastAPI, SQLAlchemy models, API routers, and services
backend/app/db Seed and database setup
docs/          API notes and system architecture
```

## Requirements

- Python with pip
- Node.js and npm
- PostgreSQL

## Run locally

Open two PowerShell terminals from the project folder.

### 1. Configure PostgreSQL and start the backend

Create a PostgreSQL database, then configure the backend environment:

```powershell
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` and set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` for your database. Keep `SEED_DEMO_DATA=true` for a local demo database.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --env-file .env
```

The API runs at `http://localhost:8000`. Open `http://localhost:8000/docs` for the interactive API reference and `http://localhost:8000/health` for the health check.

### 2. Start the frontend

In a second terminal, from the project folder:

```powershell
Copy-Item frontend/.env.example frontend/.env
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. `VITE_API_BASE_URL` defaults to `http://localhost:8000` and can be changed in `frontend/.env`.

## Local demo accounts

When demo seeding is enabled, these accounts are created for local development:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@fablecafe.com` | `Admin@123` |
| Staff | `staff1@fablecafe.com` | `Staff@123` |
| Staff | `staff2@fablecafe.com` | `Staff@123` |
| Kitchen | `kitchen@fablecafe.com` | `Kitchen@123` |

These are demo credentials. Change them and use a strong `JWT_SECRET_KEY` before deploying. Do not commit either `.env` file.

## App routes

| Route | Purpose |
| --- | --- |
| `/` | Choose a table |
| `/menu/:tableId` | Customer menu and ordering |
| `/order/:orderId?table=:qrId` | Track an order |
| `/bill/:tableId` | View table bills |
| `/login` | Team sign in |
| `/staff/dashboard` | Staff overview |
| `/staff/orders` | Manage orders |
| `/staff/billing` | Bills and payments |
| `/kitchen/dashboard` | Kitchen order workflow |
| `/admin/dashboard` | Administration and sales analytics |

## Order workflow

Orders move through **Placed → Accepted → Preparing → Ready → Served → Completed**. Staff can reject a placed order. Customers can cancel a placed or accepted order; the kitchen start action moves an accepted order into **Preparing**, after which customer cancellation is disabled. Status updates are sent to the customer, staff, and kitchen views in real time.

The customer can request a bill after the order is served. Staff generate the bill and record the payment method. Online payment is currently simulated.

## Configuration and data

- `backend/.env.example` documents backend and PostgreSQL settings.
- `frontend/.env.example` documents the API base URL.
- Uploaded menu images are served from `backend/uploads/`. The menu catalog images in `backend/uploads/menu-images/` are versioned with the project; runtime uploads are ignored by Git.
- `SEED_DEMO_DATA=true` runs the development seed at startup. Set it to `false` where demo data should not be created or refreshed.
- `Base.metadata.create_all` creates missing tables at startup. This project does not currently configure database migrations.
- The WebSocket manager stores connections in process memory. Multi-worker deployments need shared pub/sub infrastructure.

## Deploy for free

The [`render.yaml`](render.yaml) Blueprint uses a free Render static site and free Render web service with an external PostgreSQL database. Create a free Neon Postgres project, then paste its connection string into Render's `DATABASE_URL` prompt. Neon currently lists a no-cost plan with 1 GB storage and 100 compute hours per month per project. Its quotas apply, so monitor the project usage. Render's own free Postgres is not used because it expires after 30 days. See [Render's free service limits](https://render.com/docs/free) and [Neon's free plan](https://neon.com/docs/introduction/plans).

1. Push this repository to GitHub.
2. Create a free PostgreSQL project in Neon and copy its connection string.
3. In Render, choose **New → Blueprint** and connect this repository.
4. Review that the API service uses the **Free** plan. Enter the Neon connection string for `DATABASE_URL` and a strong random value for `JWT_SECRET_KEY` when prompted.
5. Deploy, then set up the frontend and API from the generated Render URLs. The Blueprint wires the API hostname into the frontend and the frontend hostname into the API's CORS and QR settings.
6. Verify `/health`, sign in, and try an order and its status updates.

All catalog photos in `backend/uploads/menu-images/` are part of the repository and deploy with the API. The free Render filesystem is ephemeral and cannot attach a persistent disk, so photos uploaded later through admin tools can disappear after a restart or sleep. Keep menu photos in the committed catalog for this free setup. Render free services also spin down when idle and can take about a minute to wake. Neon can suspend database compute after its free monthly quota is used. This setup is suitable for a demo; it does not promise uninterrupted production availability or durable runtime uploads.

## Useful commands

```powershell
# Frontend production build
cd frontend
npm run build

# Frontend lint
npm run lint
```

See [system architecture](docs/system_architecture.md) and the [API reference](docs/api.md) for more detail.
