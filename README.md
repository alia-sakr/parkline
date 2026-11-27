# ParkLine – QR-Code Parking Management System

A full-stack MERN web app for running a car park. Each registered car gets a unique QR code; scanning it at the gate starts and ends a parking session, and the fee is calculated from the minutes parked.

Built by Alia Sakr and team.

**Live demo:** https://parkline-alpha.vercel.app (the API runs at https://parkline-api.vercel.app)

Click **Try the demo** to explore with sample data, no sign-up needed. There's a demo driver
(parking history, payments, messages and a QR code) and a **gate simulator**: in the real system
the scanner at the gate starts and ends sessions automatically, and the simulator lets you trigger
that yourself to watch a session start and its fee being calculated. The demo accounts and their
data are made up and reset every night.

**Stack:** MongoDB, Express.js, React (Vite), Node.js

## Features
- Drivers sign up with their car and get a QR code; the dashboard shows sessions, payments and messages.
- Scanning the car's QR at the gate automatically starts and ends its parking session; the fee is 10 EGP for every started hour.
- Anyone who scans a car's QR can send its owner a message (for example, "your lights are on").

## Security
- Passwords are hashed with bcrypt; login returns a signed JWT that expires after 7 days.
- Drivers can only read their own car, sessions, payments and messages.
- Gate actions need a `guard` or `admin` account; the all-sessions and all-payments views need `admin`.
- Login and signup are rate-limited, and the API only accepts requests from the frontend's address.
- Only the last 4 card digits are stored (payments are a mock; no real card is charged).

## Demo mode
- `POST /api/auth/demo` logs into the shared demo driver or the gate simulator account.
- `code/backend/demo.js` creates the demo accounts, three demo cars with made-up plates
  (`DEMO 101` to `DEMO 303`), about three weeks of sessions, matching mock payments
  (card digits `4242` only) and two messages.
- The data resets on the first demo login after midnight (UTC), so visitors' changes last one day.
- Demo accounts can't log in with a password, send notifications to other cars, or reach
  real users' cars at the gate. Real users' data is never touched by the demo or the reset.
- `npm run seed` in `code/backend` rebuilds the demo data by hand.

## Contents
- `code/backend` – Express API and MongoDB models: users, cars, sessions, payments, messages, notifications
- `code/frontend` – React app: dashboard, QR code, session history, payment and messaging pages
- `ParkLine - documentation.docx` and `ParkLine - final presentation.pptx`

## Run it locally
1. **Backend:** in `code/backend`, copy `.env.example` to `.env` and fill in:
   - `MONGO_URL` – your MongoDB connection string
   - `JWT_SECRET` – any long random string
   - `FRONTEND_URL` – `http://localhost:5173` for local development

   Then run `npm install` and `npm start`.
2. **Frontend:** in `code/frontend`, run `npm install` and `npm run dev`. To use a deployed backend, set `VITE_API_URL` (see `.env.example`).

**Deployment:** the frontend and backend are both on Vercel (the backend runs as a serverless function via `code/backend/api/index.js`), with MongoDB Atlas as the database.

New accounts are drivers. To make a guard or admin, set that user's `role` field to `guard` or `admin` in the database.
