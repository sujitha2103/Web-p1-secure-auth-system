# Secure User Authentication System
React + Tailwind frontend, Node/Express REST API, MongoDB Atlas.

## Run (Node 20.19+)
1. `cd backend && npm install && cp .env.example .env`
2. Fill in `MONGODB_URI` (allow your IP in Atlas) and `JWT_SECRET`
   (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
3. `npm start`
4. In a second terminal: `cd frontend && npm install && npm run dev`, then open http://localhost:5173
5. Register, then sign in. With no SMTP set, the OTP prints in the backend terminal.
6. Make an admin: `cd backend && npm run make-admin you@example.com`, then reload.

## API (prefix /api)
| Method | Route | Purpose |
|---|---|---|
| POST | /auth/register | Create account |
| POST | /auth/login | Check password, send OTP |
| POST | /auth/verify-otp | Start session |
| POST | /auth/refresh, /auth/logout | Rotate or end session |
| POST | /auth/forgot-password, /auth/reset-password | OTP reset |
| GET, DELETE | /sessions, /sessions/:id | Manage own sessions |
| GET, PATCH | /admin/users, /admin/users/:id/role | Admin only |

## Security controls
- bcrypt (cost 12); 6-digit OTP, hashed, 10 min expiry, 5 attempts, 60 s resend wait
- 15 min JWT kept in memory; rotating 7-day refresh token in an HttpOnly, SameSite=Strict cookie
- Sessions checked on every request, so revocation is immediate
- Server-side role checks, rate limits, input type checks, Helmet, generic account replies

## Security testing (only on systems you own)
- **OWASP ZAP:** scan http://localhost:5173 and review alerts.
- **Burp Suite:** try a user token on /api/admin/users (expect 403), a 6th OTP guess (rejected),
  a reused refresh cookie (401), and `{"email":{"$ne":null}}` on login (rejected).
- **Wireshark:** local HTTP traffic is readable. Deploy behind HTTPS and confirm it is encrypted.

## Before production
Set NODE_ENV=production and SMTP, serve both apps from one HTTPS domain, add security headers
(including CSP) to the frontend host, set Express `trust proxy` for your proxy, and use a shared
rate-limit store if running several instances.
