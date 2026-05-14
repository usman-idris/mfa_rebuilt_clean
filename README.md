# MFA Demo Project (rebuilt clean version)

This is a clean, runnable full-stack MFA demo with a visible Register page, Login page, MFA setup, and MFA verification flow.

## Folder structure

- `backend/` — Express API
- `frontend/` — React + Vite UI

## What it demonstrates

- Registration with validated input
- Password hashing with bcrypt
- JWT login sessions
- TOTP MFA setup with QR code
- Email OTP fallback
- Backup codes
- Refresh token endpoint

## Prerequisites

Install:
- Node.js LTS
- VS Code

## Run it in VS Code

### 1. Open the folder
Open this project folder in VS Code.

### 2. Create backend environment file
Copy `backend/.env.example` to `backend/.env` and fill in the secrets.

Example:

```env
PORT=5000
APP_NAME=MFA Demo
JWT_SECRET=some_long_random_secret_here
JWT_REFRESH_SECRET=another_long_random_secret_here
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM="MFA Demo <no-reply@example.com>"
```

### 3. Start backend
Open a terminal in VS Code:

```bash
cd backend
npm install
npm run dev
```

Backend should run at:

```text
http://localhost:5000
```

### 4. Start frontend
Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend should run at:

```text
http://localhost:5173
```

### 5. Use the app
Open the frontend in your browser.

Use this flow:
1. Open `http://localhost:5173/register`
2. Register a user with a real name, valid email, and password of at least 8 characters.
3. Go to `http://localhost:5173/login` and log in.
4. Open the dashboard and click **Setup MFA**.
5. Scan the QR code with Google Authenticator or Authy.
6. Enter the 6-digit code to enable MFA.
7. Log out.
8. Log in again.
9. Complete MFA using TOTP, email OTP, or backup codes.

## Important notes

- Email OTP uses SMTP when configured.
- If SMTP is not configured, the backend prints the OTP in the terminal in development mode.
- The backend stores users in `backend/data/users.json` so the project works without a database.
