# VVIT University – JEE Mock Examination Portal

Production-ready, cloud-based computer-based testing (CBT) and examination management platform for VVIT University.

## Project Structure
- `client/`: React + Vite + TypeScript + Tailwind CSS frontend
- `server/`: Node.js + Express + TypeScript + Mongoose backend
- `private-reference/`: Local-only original HTML and extracted assets (gitignored)
- `docs/`: Setup, deployment, and backup documentation

## Quick Start
1. Copy `.env.example` to `server/.env` and `client/.env` (or configure environment variables).
2. Install dependencies in `server/` and `client/`:
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
3. Import examination data and seed admin:
   ```bash
   cd server
   npm run seed:admin
   npm run import:exam
   ```
4. Run development servers:
   ```bash
   # Terminal 1
   cd server && npm run dev
   # Terminal 2
   cd client && npm run dev
   ```
