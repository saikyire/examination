# Offline College LAN Setup Guide

1. **Prerequisites**: Install Node.js 20+ and MongoDB Community Server locally on the lab server.
2. **Build Frontend**:
   ```powershell
   cd client && npm install && npm run build
   ```
3. **Configure Environment**: Copy `.env.lan.example` to `server/.env`, set `APP_MODE=lan`, `HOST=0.0.0.0`, `PORT=5000`, and `PUBLIC_BASE_URL=http://<LAN_IP>:5000`.
4. **Firewall & Network**: Allow inbound TCP port `5000` in Windows Defender Firewall. Keep MongoDB port `27017` bound to `127.0.0.1` only. Use wired Ethernet for 50–200+ students.
5. **Start Server**:
   ```powershell
   cd server && npm install && npm run build && npm start
   ```
6. **Student Access**: Share `http://<LAN_IP>:5000/exam/<publicExamId>` with students on the same LAN.
