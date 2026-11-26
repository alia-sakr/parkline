# ParkLine – QR-Code Parking Management System

A full-stack MERN web app for running a car park. Each registered car gets a unique QR code; scanning it at the gate starts and ends a parking session, and the fee is calculated from the minutes parked.

Built by Alia Sakr and team.

**Live demo:** https://parkline-alpha.vercel.app (create a driver account to try it; the API runs at https://parkline-api.vercel.app)

**Stack:** MongoDB, Express.js, React (Vite), Node.js

## Features
- Drivers sign up with their car and get a QR code; the dashboard shows sessions, payments and messages.
- Gate staff scan the QR to start and end parking sessions; the fee is charged by duration.
- Anyone who scans a car's QR can send its owner a message (for example, "your lights are on").

## Security
- Passwords are hashed with bcrypt; login returns a signed JWT that expires after 7 days.
- Drivers can only read their own car, sessions, payments and messages.
- Gate actions need a `guard` or `admin` account; the all-sessions and all-payments views need `admin`.
- Login and signup are rate-limited, and the API only accepts requests from the frontend's address.
- Only the last 4 card digits are stored (payments are a mock; no real card is charged).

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
