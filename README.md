# Digital Bank Passbook

A full-stack, beginner-friendly **educational banking simulation** built for a **BTech 2nd-Year Backend Development Fundamentals** project. It recreates a traditional bank passbook digitally with user authentication, simulated deposits and withdrawals, searchable transaction history, SQLite activity logging, and downloadable **PDF** and **CSV** bank statements.

> **Disclaimer:** This project uses **fictional accounts and simulated transactions only**. Do not connect real bank accounts, UPI, payment gateways, or sensitive personal financial information.

---

## Objectives

1. Understand and implement a clean **RESTful API** architecture using Node.js and Express.js.
2. Design relational-style document schemas and references in **MongoDB with Mongoose**.
3. Handle money accurately using **integer paise** (`1 INR = 100 paise`) instead of floating-point arithmetic.
4. Implement secure **JWT authentication**, **bcrypt password hashing**, and user-scoped authorization.
5. Practice **atomic transaction processing**, centralized error handling, request/error logging, and **streaming file generation** (PDFKit & CSV).
6. Integrate a lightweight secondary **SQLite activity log** without duplicating banking ledger records.

---

## Features

- **Landing Page (`index.html`)** — Project overview, passbook preview card, feature highlights, and Login/Register navigation.
- **User Registration & Login (`register.html`, `login.html`)** — Full validation, duplicate email prevention, bcrypt password hashing, JWT authentication, and unique fictional 12-digit account number generation.
- **Dashboard (`dashboard.html`)** — Personalized welcome, masked account number, account type, available balance, total deposits, total withdrawals, recent transactions, and SQLite activity log.
- **Account Details (`account.html`)** — View complete passbook details, update safe profile fields (`name`, `phone`, `accountType`), and optionally upload/remove a profile photo using **Multer**.
- **Simulated Deposits (`deposit.html`)** — Positive amount validation, quick-amount chips, atomic balance credit, MongoDB ledger entry, and instant receipt.
- **Simulated Withdrawals (`withdraw.html`)** — Positive amount validation, atomic sufficient-balance check (rejects overdrafts), debit ledger entry, and receipt.
- **Transaction History (`transactions.html`)** — Color-coded table (green deposits, red withdrawals), search by ID or remarks, filter by type & date range, sort newest/oldest first, pagination, and click-to-inspect receipt modal.
- **Bank Statements (`statements.html`)** — Date range selection with presets, live preview with opening & closing balances, and streaming **PDF** / **CSV** downloads (no permanent files saved on disk).

---

## Technologies Used

| Layer | Technologies |
| --- | --- |
| **Frontend** | HTML5, CSS3 (custom responsive banking theme), Vanilla JavaScript (Fetch API), Inline SVG icons |
| **Backend** | Node.js, Express.js, REST APIs, Mongoose |
| **Primary Database** | MongoDB (Collections: `users`, `accounts`, `transactions`) |
| **Secondary Database** | SQLite via built-in `node:sqlite` (Table: `activity_logs` — optional audit trail) |
| **Auth & Security** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `dotenv` |
| **Files & Streams** | `pdfkit` (streaming PDF statements), native streaming CSV generator, `multer` (optional avatar uploads) |

---

## Project Folder Structure

```text
digital-bank-passbook/
├── frontend/
│   ├── index.html          # Home / Landing page
│   ├── register.html       # User registration
│   ├── login.html          # User login
│   ├── dashboard.html      # Main passbook dashboard
│   ├── account.html        # Account details & safe profile editor
│   ├── deposit.html        # Simulated deposit form
│   ├── withdraw.html       # Simulated withdrawal form
│   ├── transactions.html   # Searchable & filterable transaction history
│   ├── statements.html     # Preview + PDF/CSV statement downloads
│   ├── css/
│   │   └── styles.css      # Responsive dark-blue/white/grey banking theme
│   └── js/
│       ├── api.js          # Fetch wrapper, auth guards, formatting, toasts
│       ├── nav.js          # Shared sidebar & topbar shell
│       ├── auth.js         # Register & login logic
│       ├── dashboard.js    # Dashboard loader
│       ├── account.js      # Profile & Multer avatar handlers
│       ├── deposit.js      # Deposit form & receipt
│       ├── withdraw.js     # Withdrawal form & receipt
│       ├── transactions.js # Search, filter, sort, pagination & modal
│       └── statements.js   # Statement preview & PDF/CSV downloads
│
├── backend/
│   ├── config/
│   │   ├── db.js           # Mongoose connection & transaction-support detection
│   │   └── sqlite.js       # SQLite activity log setup (Node 22+/24 node:sqlite)
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── accountController.js
│   │   ├── transactionController.js
│   │   └── statementController.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Account.js
│   │   └── Transaction.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── accountRoutes.js
│   │   ├── transactionRoutes.js
│   │   └── statementRoutes.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorMiddleware.js
│   │   ├── loggerMiddleware.js
│   │   ├── uploadMiddleware.js
│   │   └── validateMiddleware.js
│   ├── services/
│   │   ├── activityLogService.js
│   │   ├── statementService.js
│   │   └── transactionService.js
│   ├── utils/
│   │   ├── appError.js
│   │   ├── helpers.js
│   │   ├── logger.js
│   │   ├── money.js
│   │   └── seed.js         # Demo fictional account seeder
│   ├── logs/               # API access & error logs + SQLite DB file
│   ├── uploads/            # Optional uploaded profile avatars
│   ├── app.js              # Express app setup + static frontend serving
│   ├── server.js           # Entry point
│   └── package.json
│
├── .env.example
├── .gitignore
└── README.md
```

---

## Installation & Setup

### Prerequisites
- **Node.js v22.5+ or v24+** (recommended — enables built-in `node:sqlite` automatically; older Node 18+/20+ also works with SQLite gracefully disabled)
- **MongoDB** (either [MongoDB Community Server](https://www.mongodb.com/try/download/community) running locally, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)

### 1. Install Backend Dependencies
```bash
cd digital-bank-passbook/backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` inside the `backend/` folder (or the project root):

```bash
# On Windows PowerShell
Copy-Item ..\.env.example .env

# On macOS / Linux
cp ../.env.example .env
```

Edit `.env` and configure:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/digital_bank_passbook
JWT_SECRET=replace_with_a_long_random_secret_string
JWT_EXPIRES_IN=24h
SQLITE_DB_PATH=./logs/activity_logs.sqlite
CLIENT_ORIGIN=http://localhost:5000
```

> **Using MongoDB Atlas?** Replace `MONGO_URI` with your Atlas connection string (`mongodb+srv://<user>:<password>@cluster.mongodb.net/digital_bank_passbook`). On replica sets and Atlas, the backend automatically enables multi-document ACID transactions. On standalone local MongoDB, it uses atomic conditional updates with compensating rollback.

### 3. Seed Sample Fictional Data (Optional)
Create a ready-to-use demo account with 9 sample deposits and withdrawals:
```bash
npm run seed
```
Demo login credentials:
- **Email:** `aarav.demo@passbook.edu`
- **Password:** `Password123`

### 4. Start the Application
```bash
npm start
# or for auto-restart during development:
npm run dev
```

Open your browser at: **http://localhost:5000**

The Express server serves **both** the REST API (`/api/*`) and the frontend static pages (`/`), so no separate frontend server is required.

---

## Database Schema (MongoDB + Mongoose)

### `users` Collection
| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | Account holder full name |
| `email` | String | Unique, lowercase |
| `phone` | String | 10-digit phone number |
| `password` | String | Salted bcrypt hash (`select: false`) |
| `avatarUrl` | String \| null | Optional uploaded profile image path |
| `createdAt` | Date | Registration timestamp |

### `accounts` Collection
| Field | Type | Notes |
| --- | --- | --- |
| `userId` | ObjectId | Unique ref to `User` |
| `accountNumber` | String | Unique fictional 12-digit number (masked in UI/PDF/CSV) |
| `accountType` | String | `Savings Account`, `Student Savings Account`, or `Current Account` |
| `balance` | Number | Stored as **integer paise** (`>= 0`) |
| `createdAt` | Date | Account creation timestamp |

### `transactions` Collection
| Field | Type | Notes |
| --- | --- | --- |
| `transactionId` | String | Unique ref ID (`TXNYYYYMMDD-XXXXXXXX`) |
| `userId` | ObjectId | Ref to `User` |
| `accountId` | ObjectId | Ref to `Account` |
| `transactionType` | String | `deposit` or `withdrawal` |
| `amount` | Number | Stored as **integer paise** (`>= 1`) |
| `description` | String | Remarks (max 160 chars) |
| `transactionDate` | Date | Indexed for fast chronological filtering |
| `balanceAfterTransaction` | Number | Snapshot balance in **integer paise** |
| `status` | String | `completed` or `failed` |

### SQLite `activity_logs` Table (Audit Only)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER | Primary key auto-increment |
| `user_id` | TEXT | MongoDB User ID |
| `activity_type` | TEXT | e.g., `REGISTER`, `LOGIN`, `DEPOSIT`, `STATEMENT_PDF` |
| `description` | TEXT | Short non-sensitive description |
| `created_at` | TEXT | ISO timestamp |

---

## REST API Documentation

All protected endpoints require the HTTP header:
```http
Authorization: Bearer <your_jwt_token>
```

### Health Check
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server, MongoDB, and SQLite status |

### Authentication
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user and create a linked account |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT token |
| `GET` | `/api/auth/me` | Protected | Fetch logged-in user and masked account summary |

### Accounts
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/accounts/me` | Protected | Full dashboard summary, recent transactions & activity log |
| `GET` | `/api/accounts/balance` | Protected | Current balance, total deposits & total withdrawals |
| `PUT` | `/api/accounts/profile` | Protected | Update safe fields (`name`, `phone`, `accountType`) |
| `POST` | `/api/accounts/avatar` | Protected | Upload optional profile image (`multipart/form-data`, field `avatar`) |
| `DELETE` | `/api/accounts/avatar` | Protected | Delete uploaded profile image |

### Transactions
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/transactions` | Protected | Query history (`search`, `type`, `from`, `to`, `sort`, `page`, `limit`) |
| `GET` | `/api/transactions/:transactionId` | Protected | Retrieve single transaction owned by the user |
| `POST` | `/api/transactions/deposit` | Protected | Create simulated deposit (`{ amount, description }`) |
| `POST` | `/api/transactions/withdraw` | Protected | Create simulated withdrawal (`{ amount, description }`) |

### Statements
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/statements/generate` | Protected | Generate preview JSON or stream PDF/CSV (`{ format, from, to }`) |
| `GET` | `/api/statements/pdf?from=&to=` | Protected | Stream downloadable PDF statement |
| `GET` | `/api/statements/csv?from=&to=` | Protected | Stream downloadable CSV statement |

---

## Security & Error Logging

- Passwords are hashed using `bcryptjs` (10 salt rounds) and excluded from default Mongoose queries (`select: false`).
- All monetary values are validated strictly on both frontend and backend and stored as integer paise.
- Users cannot directly overwrite `balance` or `accountNumber` via profile updates (rejected with HTTP `403`).
- Every database query for accounts, transactions, and statements includes `userId: req.user._id`.
- API requests and server errors are written to `backend/logs/access.log` and `backend/logs/error.log` with automatic redaction of passwords, tokens, and account numbers.

---

## Testing Checklist

After starting the server with MongoDB connected, verify the following scenarios (either through the UI or via Postman/Thunder Client):

1. Register a new user and verify duplicate email registration returns `409 Conflict`.
2. Log in with valid credentials (receives JWT) and invalid credentials (returns `401 Unauthorized`).
3. Confirm protected routes return `401` when called without a Bearer token.
4. View Account Details and confirm masked account number format (`XXXX-XXXX-1234`).
5. Attempt to send `balance` inside `PUT /api/accounts/profile` (rejected with `403 Forbidden`).
6. Make a valid deposit (`₹1,500.50`) and verify balance and `balanceAfterTransaction` match precisely.
7. Reject negative, zero, non-numeric, or >2-decimal amounts (`400 Bad Request`).
8. Make a valid withdrawal (`₹500.25`) and verify updated balance is `₹1,000.25`.
9. Attempt a withdrawal exceeding available balance (`400 Insufficient balance`).
10. Search transactions by ID/description, filter by deposit/withdrawal, filter by date range, and toggle sort order.
11. Download both PDF and CSV statements and verify opening balance, closing balance, and masked account number.
12. Log in as a second user and confirm they cannot view the first user's transactions (`404 Not Found`).
