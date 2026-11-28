# MFA Demo Project

[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen?logo=node.js&logoColor=white)](https://nodejs.org/) [![React](https://img.shields.io/badge/react-18.3.1-61DAFB?logo=react&logoColor=white)](https://react.dev/) [![Vite](https://img.shields.io/badge/vite-6.0.5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/) [![Express](https://img.shields.io/badge/express-4.21.2-black?logo=express)](https://expressjs.com/)

> A clean, full-stack multi-factor authentication (MFA) demo built with React, Vite, Express, JWT, TOTP, and email OTP fallback.

---

## 🚀 Project Overview

This repository contains a working MFA demo with:

- User registration and login flows
- Password hashing with `bcryptjs`
- JWT access + refresh token authentication
- TOTP MFA setup via QR code
- Email OTP fallback authentication
- Backup codes for account recovery
- Simple file-based user storage for local development

---

## 📁 Repository Structure

| Folder      | Purpose                          |
| ----------- | -------------------------------- |
| `backend/`  | Express API server and MFA logic |
| `frontend/` | React + Vite user interface      |

---

## 💡 Features

- Register with email and password validation
- Secure password storage
- JWT session management
- MFA setup with authenticator apps
- Email-based one-time passcode support
- Backup codes for secondary access
- Refresh token endpoint for session renewal

---

## 🛠️ Tech Stack

- Frontend: React, Vite, React Router, Axios
- Backend: Node.js, Express, JWT, bcryptjs, speakeasy, nodemailer
- Storage: JSON file storage for demo purposes

---

## ✅ Getting Started

### Prerequisites

- Node.js 18+ or later
- npm

### 1. Configure backend environment

Copy the example env file and update the values:

```bash
cd backend
cp .env.example .env

# Windows PowerShell alternative:
# Copy-Item .env.example .env
```

Example `.env` contents:

```env
PORT=5000
APP_NAME=MFA Demo
JWT_SECRET=your_long_random_secret
JWT_REFRESH_SECRET=your_long_random_refresh_secret
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM="MFA Demo <no-reply@example.com>"
```

> If SMTP is not configured, the backend will print email OTP codes in the terminal for development.

### 2. Install dependencies

Install backend dependencies:

```bash
cd backend
npm ci
```

Install frontend dependencies:

```bash
cd ../frontend
npm ci
```

### 3. Run the application

Start the backend server:

```bash
cd backend
npm run dev
```

Start the frontend app:

```bash
cd frontend
npm run dev
```

### 4. Open the app

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`

---

## 🧪 Recommended Workflow

1. Register a new user at `/register`
2. Log in at `/login`
3. Set up MFA from the dashboard
4. Scan the QR code with Authenticator or Authy
5. Enter the TOTP code to enable MFA
6. Log out and sign in again
7. Complete MFA using TOTP, email OTP, or backup codes

---

## 📌 Notes

- User data is stored in `backend/data/users.json` for demo purposes.
- The backend supports both TOTP and email OTP for flexible MFA.
- Backup codes are included to help recover access if an authenticator app is unavailable.

---

## 📂 Backend Scripts

From `backend/`:

```bash
npm run dev    # run with nodemon
npm start      # run production server
```

## 📂 Frontend Scripts

From `frontend/`:

```bash
npm run dev     # start Vite development server
npm run build   # build production bundle
npm run preview # preview production build
```

---

## 💬 Contribution

Feel free to open an issue or submit a pull request to improve the demo, add features, or harden the authentication flow.

---

## Security and demo limits

This repository is a local learning demo, not a production-ready authentication service. It stores user records in a JSON file and includes an unauthenticated debug handler that returns stored user records. Do not add real user data or expose the backend to untrusted networks. Remove or protect that handler before any shared deployment.

Generate unique local JWT secrets, configure SMTP only when using email OTP, and do not commit `.env` files or real credentials.

---

## Testing

No automated test script or test suite is included in the current repository. The frontend provides a Vite build script (`npm run build`); it has not been run during this review.

---

## ⚠️ Disclaimer

This demo is intended for learning and prototyping MFA flows. It is not production-ready and should not be used as-is in a secure production environment.
