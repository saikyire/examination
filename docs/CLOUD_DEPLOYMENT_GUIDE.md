# Cloud Deployment Guide (Vercel + Render + MongoDB Atlas)

1. **Database**: Create a MongoDB Atlas cluster, restrict IP access, and copy the connection string.
2. **Backend (Render)**: Deploy `server/` with `.env.cloud.example` variables (`APP_MODE=cloud`, `COOKIE_SECURE=true`, `CORS_ORIGIN=https://your-app.vercel.app`, `PUBLIC_BASE_URL=https://your-app.vercel.app`).
3. **Frontend (Vercel)**: Deploy `client/` with `VITE_API_BASE_URL=https://your-backend.onrender.com/api`.
4. **Verify**: Check `/api/health` and `/api/ready`, then sign in to `/admin/login`.
