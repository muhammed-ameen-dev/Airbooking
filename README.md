# AirBooking — Full-Stack Flight Booking Platform

AirBooking is a full-stack flight reservation and operations platform built with **Django REST Framework** and **React (Vite)** for the YUAI Soft Solutions Full Stack Developer assignment.

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Technologies Used](#technologies-used)
3. [Key Features](#key-features)
4. [Project Structure](#project-structure)
5. [Environment Configuration](#environment-configuration)
6. [Backend Installation & Migrations](#backend-installation--migrations)
7. [Administrator Account Creation](#administrator-account-creation)
8. [Celery & Redis Setup](#celery--redis-setup)
9. [Frontend Installation](#frontend-installation)
10. [Running the Complete Application](#running-the-complete-application)
11. [API Documentation](#api-documentation)
12. [Testing Instructions](#testing-instructions)
13. [Documented Limitations & Engineering Notes](#documented-limitations--engineering-notes)

---

## Project Overview

AirBooking provides separate traveler and administrator portals backed by a secure REST API:
- **Travelers** register accounts (starting with `Pending` approval status), authenticate via JWT once approved, search available flights, inspect flight details and status, reserve seats with simulated payment, view booking confirmations with unique booking references, and manage their trips.
- **Administrators** review pending user registrations (triggering an account activation email on approval), manage flight schedules and statuses (`On-time`, `Delayed`, `Cancelled`), and monitor platform bookings and revenue statistics.

---

## Technologies Used

### Backend
- **Python** (3.11)
- **Django** (5.1)
- **Django REST Framework** (3.16)
- **SQLite** (built-in `db.sqlite3`)
- **Django REST Framework SimpleJWT** (JWT authentication & token refresh)
- **django-cors-headers** (CORS support for Vite frontend)
- **Celery** (5.5) & **Redis** (5.3 client / broker)
- **python-dotenv** (environment variable loading)
- **requests** (external AirLabs / OpenSky HTTP client)

### Frontend
- **React** (18)
- **JavaScript** (ES modules)
- **Vite** (5)
- **React Router** (`react-router-dom` 6)
- **Axios** (with JWT Authorization & automatic token-refresh interceptors)
- **CSS** (responsive Navy Blue & White design system in `src/styles/global.css`)

---

## Key Features

### Traveler Features
- **Registration & Approval Gate**: Supports First Name, Last Name, Username, Email, and a user-friendly minimum 8-character password (blocks common and numeric-only passwords while allowing simple passwords without symbol/uppercase rules, with show/hide eye toggles on all password fields). New accounts receive `Pending` status and cannot log in until approved by an administrator (`Rejected` and `Pending` logins return clear `403` messages).
- **JWT Authentication & Session Strategy**: Login by username or email issues SimpleJWT `access` and `refresh` tokens. Tokens are stored in browser `localStorage` (`client.js`) with an Axios single-flight `401` refresh interceptor and automatic session cleanup on logout or refresh failure (chosen for clean cross-origin `localhost:5173` ↔ `127.0.0.1:8000` local development compatibility while keeping token lifetimes bounded and re-verifying user approval on refresh).
- **User Dashboard**: Account overview, quick flight search, recent My Trips preview, and upcoming available flights.
- **Flight Search & Filtering**: Filter by departure airport, arrival airport, travel date (`YYYY-MM-DD`), minimum seats, and seat availability.
- **Flight Details & Status**: Displays itinerary, seat counts, ticket price, and real-time flight status (or clearly labelled stored database status when external API keys are unconfigured).
- **Interactive 3-3 Aircraft Seat Selection & Transactional Holds**:
  - `FlightSeat` stores per-flight seats in a `3-3` cabin layout (`A, B, C | D, E, F`) with `Available`, `Reserved`, and `Occupied` states plus `Extra Legroom` surcharges (`Row 1` for flights with `>= 18` seats and `Row 12` for `>= 14` rows).
  - Reserving seats (`POST /api/bookings/`) uses `transaction.atomic()` with SQLite `IMMEDIATE` locking to lock the flight and requested `FlightSeat` rows, verify passenger count, compute `total_amount` strictly on the server, and place a 10-minute `Pending` hold (`reserved_until`).
- **Two-Step Simulated Payment & Auto-Expiry**:
  - `POST /api/bookings/{id}/payment/` confirms `Paid` / `Confirmed` and permanently marks seats `Occupied`, or handles failed/expired holds by marking `payment_status='Failed'` and releasing seats back to `Available`.
  - Generates a unique human-readable `booking_reference` (e.g., `AB-7K9M3P2Q`).
- **My Trips**: Displays only the authenticated user's bookings with individual seat numbers, confirmation receipts, pending payment resumption, and cancellation with atomic seat restoration.

### Administrator Features
- **Protected Admin Portal**: Separate admin layout and login guarded on both React routes (`AdminRoute`) and Django endpoints (`IsAdminStaffUser`).
- **Dashboard Statistics**: Live database counts for registered users (total, pending, approved, rejected), total flights, bookings (confirmed/cancelled), and confirmed revenue.
- **User Management**: Filter users by approval status (`Pending`, `All`, `Approved`, `Rejected`), approve registrations (dispatching activation email), or reject registrations. Self-approval is blocked.
- **Flight Management**: Create flights, edit flight details, monitor `available_seats / total_seats`, delete unbooked flights, and update `flight_status` (`On-time`, `Delayed`, `Cancelled`).
- **Booking Oversight**: Filter and search all platform booking records.

---

## Project Structure

```text
AirBooking/
├── backend/
│   ├── config/
│   │   ├── __init__.py
│   │   ├── asgi.py
│   │   ├── celery.py
│   │   ├── settings.py
│   │   ├── urls.py
│   │   └── wsgi.py
│   ├── accounts/
│   │   ├── migrations/
│   │   ├── admin.py
│   │   ├── admin_urls.py
│   │   ├── models.py
│   │   ├── permissions.py
│   │   ├── serializers.py
│   │   ├── tasks.py
│   │   ├── tests.py
│   │   ├── urls.py
│   │   └── views.py
│   ├── flights/
│   │   ├── migrations/
│   │   ├── admin.py
│   │   ├── admin_urls.py
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── services.py
│   │   ├── tests.py
│   │   ├── urls.py
│   │   └── views.py
│   ├── bookings/
│   │   ├── migrations/
│   │   ├── admin.py
│   │   ├── admin_urls.py
│   │   ├── models.py
│   │   ├── permissions.py
│   │   ├── serializers.py
│   │   ├── tests.py
│   │   ├── urls.py
│   │   └── views.py
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/
│   │   └── images/
│   │       ├── dest-bengaluru.jpg
│   │       ├── dest-delhi.jpg
│   │       ├── dest-goa.jpg
│   │       ├── dest-mumbai.jpg
│   │       └── hero-plane.jpg
│   ├── src/
│   │   ├── api/
│   │   │   ├── adminApi.js
│   │   │   ├── authApi.js
│   │   │   ├── bookingsApi.js
│   │   │   ├── client.js
│   │   │   └── flightsApi.js
│   │   ├── components/
│   │   │   ├── AdminLayout.jsx
│   │   │   ├── AlertBanner.jsx
│   │   │   ├── FlightCard.jsx
│   │   │   ├── LoadingSpinner.jsx
│   │   │   ├── PasswordInput.jsx
│   │   │   ├── SiteFooter.jsx
│   │   │   ├── StatusBadge.jsx
│   │   │   ├── UserLayout.jsx
│   │   │   └── formatters.js
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── user/
│   │   │   │   ├── BookingConfirmationPage.jsx
│   │   │   │   ├── BookingPaymentPage.jsx
│   │   │   │   ├── FlightDetailsPage.jsx
│   │   │   │   ├── FlightSearchPage.jsx
│   │   │   │   ├── HomePage.jsx
│   │   │   │   ├── LoginPage.jsx
│   │   │   │   ├── MyTripsPage.jsx
│   │   │   │   ├── RegisterPage.jsx
│   │   │   │   ├── SeatSelectionPage.jsx
│   │   │   │   └── UserDashboardPage.jsx
│   │   │   └── admin/
│   │   │       ├── AdminBookingsPage.jsx
│   │   │       ├── AdminDashboardPage.jsx
│   │   │       ├── AdminFlightsPage.jsx
│   │   │       ├── AdminLoginPage.jsx
│   │   │       └── AdminUsersPage.jsx
│   │   ├── routes/
│   │   │   ├── AdminRoute.jsx
│   │   │   ├── AppRoutes.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── styles/
│   │   │   └── global.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

---

## Environment Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and customize as needed (never commit `.env`):

```env
DJANGO_SECRET_KEY=replace-with-a-secure-random-secret-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

CELERY_BROKER_URL=redis://127.0.0.1:6379/0
CELERY_RESULT_BACKEND=redis://127.0.0.1:6379/0

EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
DEFAULT_FROM_EMAIL=noreply@airbooking.local

# Real-time flight status provider: 'airlabs' or 'opensky'
FLIGHT_STATUS_PROVIDER=airlabs
AIRLABS_API_KEY=
OPENSKY_CLIENT_ID=
OPENSKY_CLIENT_SECRET=
```

### Frontend (`frontend/.env`)
Optionally copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

---

## Backend Installation & Migrations

From `AirBooking/backend`:

```powershell
# 1. Create and activate a virtual environment (Python 3.11+)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install dependencies
pip install -r requirements.txt

# 3. Apply database migrations (AUTH_USER_MODEL = 'accounts.User' is already configured)
python manage.py migrate

# 4. Verify Django system configuration
python manage.py check
```

*(On Linux/macOS, activate with `source .venv/bin/activate`.)*

---

## Administrator Account Creation

No default administrator credentials are hardcoded. Create a local administrator account using Django's built-in CLI from `AirBooking/backend`:

```powershell
python manage.py createsuperuser
```

Follow the prompts to enter a username, email address, and password. Superusers are created with `is_staff=True`, `is_superuser=True`, and `approval_status='Approved'` so they can sign in at `/admin/login` (or Django Admin at `/admin/`).

---

## Celery & Redis Setup

AirBooking uses Celery with Redis to send activation emails asynchronously when an administrator approves a user.

1. Start a local Redis server on `127.0.0.1:6379`.
2. Start a Celery worker from `AirBooking/backend`:
   ```powershell
   celery -A config worker -l info
   ```
   *(On Windows, add `--pool=solo`: `celery -A config worker -l info --pool=solo`.)*

**Development Fallback**: If Redis is unavailable locally, `accounts.tasks.dispatch_activation_email` detects the unreachable broker in ~0.5s and executes `send_activation_email_task` synchronously in-process (writing to Django's configured `EMAIL_BACKEND`, which defaults to `console.EmailBackend`).

---

## Frontend Installation

From `AirBooking/frontend`:

```powershell
npm install
```

---

## Running the Complete Application

1. **Terminal 1 — Backend API (`AirBooking/backend`)**:
   ```powershell
   .\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
   ```
2. **Terminal 2 — Celery Worker (optional, when Redis is running, `AirBooking/backend`)**:
   ```powershell
   .\.venv\Scripts\celery.exe -A config worker -l info --pool=solo
   ```
3. **Terminal 3 — Frontend (`AirBooking/frontend`)**:
   ```powershell
   npm run dev
   ```
4. Open `http://localhost:5173` for the traveler portal or `http://localhost:5173/admin/login` for the administrator portal.

---

## API Documentation

All protected endpoints require header:
```http
Authorization: Bearer <access_token>
```

### Authentication (`/api/auth/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register/` | Public | Register a new user (`Pending` status). |
| `POST` | `/api/auth/login/` | Public | Log in with username/email + password (Approved users & staff only). |
| `POST` | `/api/auth/token/refresh/` | Public | Refresh JWT access token (re-verifies user is active & approved). |
| `GET` | `/api/auth/me/` | Approved User | Get current user profile. |

**Example — Register (`POST /api/auth/register/`)**:
```json
{
  "full_name": "Jane Doe",
  "username": "janedoe",
  "email": "jane@example.com",
  "password": "StrongPassword123!",
  "confirm_password": "StrongPassword123!"
}
```
Response (`201 Created`):
```json
{
  "message": "Registration successful. Your account is pending administrator approval and cannot be used to log in until approved.",
  "user": {
    "id": 2,
    "username": "janedoe",
    "first_name": "Jane",
    "last_name": "Doe",
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "approval_status": "Pending",
    "is_staff": false,
    "is_active": true,
    "date_joined": "2026-12-16T10:00:00Z"
  }
}
```

**Example — Login (`POST /api/auth/login/`)**:
```json
{
  "identifier": "janedoe",
  "password": "StrongPassword123!"
}
```
Response (`200 OK` when approved, `403 Forbidden` if `Pending` or `Rejected`, `401 Unauthorized` if invalid credentials):
```json
{
  "refresh": "<jwt_refresh_token>",
  "access": "<jwt_access_token>",
  "user": { "id": 2, "username": "janedoe", "approval_status": "Approved", "is_staff": false }
}
```

---

### Flights (`/api/flights/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/flights/search/` | Approved User | Search flights (`departure`, `arrival`, `departure_airport`, `arrival_airport`, `departure_city`, `arrival_city`, `airline`, `travel_date`, `available_only`, `min_seats`, `flight_status`). |
| `GET` | `/api/flights/{id}/` | Approved User | Retrieve flight details including `live_status` metadata. |
| `GET` | `/api/flights/{id}/seats/` | Approved User | Retrieve `3-3` cabin seat map (`Available`, `Reserved`, `Occupied`, `Extra Legroom`), releasing any expired holds first. |
| `GET` | `/api/flights/{id}/status/` | Approved User | Retrieve dedicated real-time AirLabs/OpenSky flight status with stored DB fallback. |

---

### Bookings (`/api/bookings/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings/` | Approved User | Atomically reserve individual seats (`seat_ids` or `seat_numbers`) in `Pending` state with 10-minute hold (`201 Created`). |
| `POST` | `/api/bookings/{id}/payment/` | Booking Owner | Complete or simulate failure of a `Pending` reservation (`Paid` / `Confirmed` on success, `Failed` + seat release on failure/expiry). |
| `GET` | `/api/bookings/` | Approved User | List authenticated user's own bookings (My Trips). |
| `GET` | `/api/bookings/{id}/` | Booking Owner | Retrieve a single booking (`403` if owned by another user). |
| `POST` | `/api/bookings/{id}/cancel/` | Booking Owner | Cancel own `Confirmed` or `Pending` booking and atomically release seats back to `Available`. |

**Example — Reserve Seats (`POST /api/bookings/`)**:
```json
{
  "flight": 1,
  "seat_numbers": ["1A", "2A"],
  "number_of_seats": 2
}
```
Response (`201 Created`):
```json
{
  "message": "Seats reserved temporarily. Complete simulated payment before the hold expires to confirm your booking.",
  "booking": {
    "id": 1,
    "booking_reference": "AB-7K9M3P2Q",
    "number_of_seats": 2,
    "selected_seats": ["1A", "2A"],
    "total_amount": "5500.00",
    "payment_status": "Pending",
    "booking_status": "Pending",
    "simulated_payment": true
  }
}
```

---

### Administration (`/api/admin/`) *(Requires `is_staff=True`)*

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/dashboard/` | Real database counts (`total_users`, `pending_users`, `approved_users`, `rejected_users`, `total_flights`, `total_bookings`, `confirmed_bookings`, `cancelled_bookings`, `total_revenue`). |
| `GET` | `/api/admin/users/` | List all non-staff users (optional `?approval_status=`). |
| `GET` | `/api/admin/users/pending/` | List `Pending` user registrations. |
| `POST` | `/api/admin/users/{id}/approve/` | Approve user & dispatch activation email (blocks self-approval). |
| `POST` | `/api/admin/users/{id}/reject/` | Reject user registration. |
| `GET` | `/api/admin/flights/` | List all flights (supports `?search=` and `?flight_status=`). |
| `POST` | `/api/admin/flights/` | Create a new flight. |
| `GET` / `PUT` / `PATCH` / `DELETE` | `/api/admin/flights/{id}/` | Retrieve, update, or delete unbooked flight (`400` if bookings exist). |
| `PUT` / `PATCH` | `/api/admin/flights/{id}/status/` | Update `flight_status` (`On-time`, `Delayed`, `Cancelled`). |
| `GET` | `/api/admin/bookings/` | Monitor all bookings (supports `?booking_status=`, `?payment_status=`, `?search=`). |

---

## Testing Instructions

### Backend Automated Test Suite
From `AirBooking/backend`:
```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py test accounts flights bookings -v 2
```
Covers registration, password policy validation, pending/rejected login rejection, JWT auth & refresh, admin approval/rejection, self-approval protection, Celery eager & fallback email dispatch, flight search filters, `3-3` seat-map initialization, AirLabs integration & fallback, server-side seat & extra-legroom pricing, reservation expiry & failed-payment seat release, concurrent same-seat booking protection, booking ownership, seat restoration, and admin flight/booking permissions (`25` tests passing).

### Frontend Production Build
From `AirBooking/frontend`:
```powershell
npm run build
```

---

## Documented Limitations & Engineering Notes

1. **Redis / Celery Runtime**: Redis is not installed in the local development environment used during verification. `CELERY_TASK_ALWAYS_EAGER=True` and the synchronous `.apply()` fallback were verified, while live Redis broker queueing with a separate Celery worker was not executed locally.
2. **External Live Flight Status APIs**: AirLabs (`/api/v9/flight`) returns live status (`is_live: true`) when `AIRLABS_API_KEY` is configured in `backend/.env` and an active flight record matches, and safely falls back to stored database status (`is_live: false`) when credentials are missing, rate-limited, or no live flight matches. Live OpenSky OAuth calls were not exercised against an external OpenSky account.
3. **SQLite Concurrency Serialization**: Booking seat reservation uses `transaction.atomic()`, `select_for_update()`, an atomic conditional SQL `UPDATE`, SQLite `IMMEDIATE` transactions (`timeout=20`), and transient lock retries in `BookingListCreateView`, verified with simultaneous 2-thread booking contention tests in both Django's `TransactionTestCase` and live server requests.
4. **Browser E2E Testing**: Full-stack workflows were verified end-to-end via live HTTP integration tests against running Django and Vite servers, plus `vite build`; automated browser DOM testing was not run locally because neither Chrome remote debugging nor Playwright was available.
