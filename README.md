# AirBooking — Full-Stack Flight Booking Platform

AirBooking is a full-stack flight reservation and operations application built with **Django REST Framework** and **React (Vite)** for the **YUAI Soft Solutions Full Stack Developer** assignment.

---

## 1. Project Overview

AirBooking separates the application into a **Traveler Portal** and an **Administrator Portal**, connected through a Django REST API with JWT (JSON Web Token) authentication:

- **Travelers** register an account (`Pending` until approved), sign in, search flights, pick individual seats on a `3-3` aircraft map, complete simulated payment, view booking confirmation details, and manage reservations in **My Trips**.
- **Administrators** review and approve or reject new registrations (sending an activation email on approval), create and manage flights, update flight statuses (`On-time`, `Delayed`, `Cancelled`), and monitor bookings.

---

## 2. Tech Stack

**Backend**
- **Python & Django (`5.1`) + Django REST Framework (DRF)**: REST API server and business logic
- **SQLite (`db.sqlite3`)**: Local relational database
- **SimpleJWT**: Token-based authentication (`access` and `refresh` JWTs)
- **`django-cors-headers`**: Allows requests from the local React/Vite frontend (CORS)
- **Celery & Redis**: Background task queue and message broker for sending activation emails
- **`python-dotenv` & `requests`**: Environment variable loading and external API requests

**Frontend**
- **React (`18`) & Vite (`5`)**: Component-based UI and fast development/build tooling
- **JavaScript (ES modules) & CSS**: Application logic and responsive styling
- **React Router**: Client-side page routing and protected user/admin routes
- **Axios**: HTTP API client with automatic Bearer token headers and token refresh

---

## 3. Key Features

### Traveler Features
- **Account Registration & Approval Gate**: New accounts receive `Pending` status and cannot sign in until an administrator approves them.
- **JWT Authentication**: Sign in with username or email to receive JWT access and refresh tokens, with automatic token refresh in Axios.
- **Flight Search & Filters**: Filter available flights by departure/arrival airport or city, travel date, airline, flight status, price, and minimum seats.
- **Interactive 3-3 Seat Selection**: Choose specific seats (`A, B, C | D, E, F`) with Extra Legroom surcharges and atomic 10-minute seat holds enforced on the backend.
- **Simulated Checkout & Confirmation**: Server-calculated total fares, simulated payment completion (`Paid` / `Confirmed`), unique booking references (`AB-...`), and seat release on expiry or cancellation.
- **My Trips**: View personal booking history, seat assignments, flight status, receipts, and cancel bookings.

### Administrator Features
- **Protected Admin Portal**: Staff-only login and role-protected routes (`/admin/*`) enforced by Django permissions (`IsAdminStaffUser`).
- **Dashboard Statistics**: Live database counts for users, flights, confirmed/cancelled bookings, and confirmed revenue.
- **User Approval Management**: Approve or reject pending registrations (with self-approval blocked) and send activation emails.
- **Flight & Status Management**: Create, edit, and delete unbooked flights, and update flight status (`On-time`, `Delayed`, `Cancelled`).
- **Booking Oversight**: Search and filter all platform bookings.

---

## 4. Project Structure

```text
AirBooking/
├── backend/
│   ├── config/          # Django settings, root URLs, Celery app
│   ├── accounts/        # Custom User model, JWT auth, admin user management
│   ├── flights/         # Flight & FlightSeat models, search, AirLabs/OpenSky client
│   ├── bookings/        # Seat reservation, simulated payment, My Trips, admin bookings
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/images/   # Local airline logos, cabin, destination, and hero assets
│   ├── src/
│   │   ├── api/         # Axios client and endpoint modules
│   │   ├── components/  # Reusable UI components (layouts, FlightCard, AirlineLogo, etc.)
│   │   ├── context/     # AuthContext for JWT session & user profile
│   │   ├── pages/       # Traveler pages (pages/user/) & Admin pages (pages/admin/)
│   │   ├── routes/      # AppRoutes, ProtectedRoute, AdminRoute
│   │   ├── styles/      # Global responsive CSS
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
├── README.md
└── .gitignore
```

---

## 5. Installation & Setup

### Prerequisites
- Python `3.11+`
- Node.js `18+` and `npm`
- *(Optional)* Redis server on `127.0.0.1:6379` for running Celery asynchronously

### Backend Setup (`AirBooking/backend`)

```powershell
cd backend

# 1. Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # macOS/Linux: source .venv/bin/activate

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Copy environment template (edit values as needed)
Copy-Item .env.example .env         # macOS/Linux: cp .env.example .env

# 4. Create SQLite database tables (migrations) and start the API server
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

*(Optional — only if Redis is running locally)* Start a Celery worker in a separate terminal from `backend/`:
```powershell
celery -A config worker -l info --pool=solo
```

### Frontend Setup (`AirBooking/frontend`)

```powershell
cd frontend

# 1. Install Node dependencies
npm install

# 2. (Optional) Copy frontend environment template
Copy-Item .env.example .env         # macOS/Linux: cp .env.example .env

# 3. Start Vite dev server
npm run dev
```

- **Traveler Portal**: `http://localhost:5173`
- **Admin Portal**: `http://localhost:5173/admin/login`
- **Backend API Base**: `http://127.0.0.1:8000/api`

---

## 6. Environment Variables

Actual `.env` files stay local and are excluded by `.gitignore`. Copy the example files before running:

- **`backend/.env`** (from `backend/.env.example`):
  - `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS` — Core Django settings
  - `CORS_ALLOWED_ORIGINS` — Frontend URL allowed to access the API (`http://localhost:5173`)
  - `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` — Redis connection URLs for background emails
  - `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` — Email delivery (prints to terminal in development via `console.EmailBackend`)
  - `FLIGHT_STATUS_PROVIDER`, `AIRLABS_API_KEY`, `OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET` — Optional external flight status API keys
- **`frontend/.env`** *(optional, from `frontend/.env.example`)*:
  - `VITE_API_BASE_URL` — Backend API URL (defaults to `http://127.0.0.1:8000/api`)

---

## 7. Admin Setup

No hardcoded administrator passwords are stored in source code. Create an admin account from `AirBooking/backend`:

```powershell
python manage.py createsuperuser
```

Superusers are automatically created with `is_staff=True`, `is_superuser=True`, and `approval_status='Approved'`, allowing immediate login at `http://localhost:5173/admin/login` or Django Admin (`http://127.0.0.1:8000/admin/`).

---

## 8. API Overview

Protected routes require `Authorization: Bearer <access_token>`.

### Authentication (`/api/auth/`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register/` | Public | Register a new traveler (`Pending` status) |
| `POST` | `/api/auth/login/` | Public | Sign in and obtain JWT tokens (Approved & Staff only) |
| `POST` | `/api/auth/token/refresh/` | Public | Refresh access token while re-verifying approval status |
| `GET` | `/api/auth/me/` | Approved User | Retrieve authenticated user profile |

### Flights (`/api/flights/`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/flights/search/` | Approved User | Search/filter flights (`departure`, `arrival`, `travel_date`, `min_seats`, `airline`, `flight_status`, `available_only`) |
| `GET` | `/api/flights/{id}/` | Approved User | Retrieve flight details |
| `GET` | `/api/flights/{id}/seats/` | Approved User | Get `3-3` cabin seat map (`Available`, `Reserved`, `Occupied`) |
| `GET` | `/api/flights/{id}/status/` | Approved User | Check external AirLabs/OpenSky flight status with stored DB fallback |

### Bookings (`/api/bookings/`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings/` | Approved User | Atomically reserve selected seats (`Pending` hold for 10 minutes) |
| `POST` | `/api/bookings/{id}/payment/` | Booking Owner | Complete or fail simulated payment and update seat state |
| `GET` | `/api/bookings/` | Approved User | List authenticated user's bookings (My Trips) |
| `GET` | `/api/bookings/{id}/` | Booking Owner | Retrieve a single booking owned by the current user |
| `POST` | `/api/bookings/{id}/cancel/` | Booking Owner | Cancel own booking and release seats back to `Available` |

### Administration (`/api/admin/`) *(Requires `is_staff=True`)*
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/dashboard/` | User, flight, booking, and revenue statistics |
| `GET` | `/api/admin/users/` | List non-staff users (optional `?approval_status=`) |
| `GET` | `/api/admin/users/pending/` | List `Pending` registrations |
| `POST` | `/api/admin/users/{id}/approve/` | Approve user registration and trigger activation email |
| `POST` | `/api/admin/users/{id}/reject/` | Reject user registration |
| `GET` / `POST` | `/api/admin/flights/` | List or create flights (`?search=`, `?flight_status=`) |
| `GET` / `PUT` / `PATCH` / `DELETE` | `/api/admin/flights/{id}/` | Retrieve, edit, or delete an unbooked flight |
| `PUT` / `PATCH` | `/api/admin/flights/{id}/status/` | Update flight status (`On-time`, `Delayed`, `Cancelled`) |
| `GET` | `/api/admin/bookings/` | List and filter all platform bookings |

---

## 9. Testing

### Backend Checks & Test Suite (`AirBooking/backend`)
```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py test
```
Runs `25` automated tests across `accounts`, `flights`, and `bookings` (covering JWT auth, approval rules, search filters, seat locking, extra-legroom pricing, simulated payment, reservation expiry, and admin permissions).

### Frontend Production Build (`AirBooking/frontend`)
```powershell
npm run build
```

---

## 10. Limitations

- **Simulated Payment**: Checkout uses a backend-validated simulated payment flow (`Paid` / `Failed`); no real payment gateway (Stripe, Razorpay, etc.) is integrated.
- **Celery / Redis Fallback**: If a Redis broker is not running locally, activation email dispatch automatically falls back to synchronous execution using Django's configured `EMAIL_BACKEND` (`console.EmailBackend` by default).
- **External Live Flight Status**: Real-time lookups via AirLabs or OpenSky require valid API credentials in `backend/.env` and matching active live flight records. When credentials are missing, rate-limited, or no live record exists, the application displays the flight status stored in the local database (`On-time`, `Delayed`, or `Cancelled`).
