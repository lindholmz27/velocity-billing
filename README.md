# Velocity Billing

A work order management system built as an Electron desktop app, with a React front end and an
Express + SQLite backend.

## What it does
- Tracks work orders end-to-end: creation, assignment, status, and billing.
- Role-based auth (JWT) with a setup/"wizard" flow for first-time configuration.
- Google integration (Drive/Calendar via `googleapis`) for scheduling and file handling.
- Packaged as a native desktop app via Electron + `electron-builder`.

## Stack
- **Frontend:** React, React Router, Tailwind CSS, Vite
- **Backend:** Express, better-sqlite3, JWT auth (`jsonwebtoken`, `bcryptjs`)
- **Desktop shell:** Electron

## Status
Published as a portfolio snapshot of the current codebase.
