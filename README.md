# ParkLine – QR-Code Parking Management System

A full-stack MERN web app for running a car park. Each registered car gets a unique QR code; scanning it at the gate starts and ends a parking session, and the fee is calculated from the minutes parked.

Built by Alia Sakr and team.

**Stack:** MongoDB, Express.js, React (Vite), Node.js

## Contents
- `code/backend` – Express API (20+ endpoints) and 6 MongoDB models: users, cars, sessions, payments, messages, notifications
- `code/frontend` – React app: dashboard, QR code, session history, payment and messaging pages
- `ParkLine - documentation.docx` and `ParkLine - final presentation.pptx`

## Run it
1. Backend: in `code/backend`, copy `.env.example` to `.env` and fill in `PORT` and `MONGO_URL`, then run `npm install` and `node server.js`.
2. Frontend: in `code/frontend`, run `npm install` and `npm run dev`.
