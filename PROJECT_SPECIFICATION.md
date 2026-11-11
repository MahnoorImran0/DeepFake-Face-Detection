# DeepFakeDetection — Project Specification

| Component | Specification | Description |
|-----------|---------------|-------------|
| **Frontend Environment** | React 18 + Next.js 15 (App Router) | Provides UI for authentication, video upload, result display, history, admin dashboard, and static pages (home, about, privacy). Styled with Tailwind CSS 4. |
| **ML Runtime (Inference)** | Python 3.12 + TensorFlow/Keras 2.21 (local microservice) | Trained deepfake model runs in a **local FastAPI service** on `http://127.0.0.1:8000`, not in the browser. Started via `npm run detection-service`. No GPU required on server; runs on user’s CPU. |
| **Detection Model** | CNN-LSTM (InceptionV3 + Bidirectional LSTM) — tiered by version | **v1.0** (free): `model.keras` in `src/detection-service/models/v1.0/`. **v2.0 / v3.0** (paid): reserved for enhanced/premium tiers (ONNX placeholders in repo). Architecture defined in `inference/cnn_lstm.py`. |
| **Backend Environment** | Node.js with Next.js API Routes | Handles authentication, email verification, password reset, Google OAuth, model access checks, Stripe billing, and admin APIs. Lightweight — **no video inference** on the Node backend. |
| **Detection Microservice** | Python FastAPI + Uvicorn | Separate process for video upload (`/predict/upload`), frame preprocessing (OpenCV), and Keras inference. Proxied from the browser through `/api/detect/upload`. |
| **Database** | SQLite (Prisma ORM) | Stores user accounts, email verification tokens, password reset tokens, model versions, Stripe purchases, and optional server-side detection records. File: `prisma/dev.db`. |
| **Authentication Service** | Custom auth (Prisma + JWT session cookie) | Email/password signup with verification (Nodemailer SMTP), login/logout, forgot/reset password, and **Google OAuth**. Session via `jose` JWT in HTTP-only cookie. **Not Firebase.** |
| **Payment Integration** | Stripe | Checkout sessions and webhooks grant access to paid model versions (v2.0, v3.0). Purchase records stored in `Purchase` table. |
| **Cloud Platform** | Optional — ImageKit (legacy upload path only) | ImageKit integration exists for an older cloud-upload flow. **Dashboard detection does not use cloud storage.** No AWS in the current local-detection path. |
| **User Browser** | Chrome / Firefox / Edge (modern) | Acts as the UI layer. Sends video to **localhost** detection service; stores results locally. |
| **Video Processing Module** | Python OpenCV pipeline (`inference/video_processor.py`) | Extracts 30 frames (224×224), normalizes pixels, and feeds the Keras CNN-LSTM model. Runs in the local detection service, not in the browser. |
| **Results + Local History** | Browser `localStorage` | Detection results and history stored only on the device (`deepfake-local-detections` key). Dashboard history and result pages read from local storage. Videos are not persisted on the backend during local analysis. |
| **Email Service** | Nodemailer (SMTP) | Sends verification and password-reset emails (e.g. Gmail App Password). |
| **Admin** | Role-based (`admin` user) | Admin dashboard for user management (delete users) and system oversight. Seeded admin: `admin@example.com`. |

---

## Data & Privacy Flow (Local Detection)

1. User uploads video on the **Dashboard**.
2. Browser sends file to **Next.js** `/api/detect/upload` (same origin).
3. Next.js proxies to **Python service** `http://127.0.0.1:8000/predict/upload`.
4. Python service processes video locally and returns prediction + confidence.
5. Browser saves result to **localStorage** only.
6. Video file is **not** stored on the Node backend or in the database for this flow.

---

## Model Tiers

| Version | Price | Access |
|---------|-------|--------|
| v1.0 | Free | All registered users |
| v2.0 | $9.99 | Stripe purchase required |
| v3.0 | $19.99 | Stripe purchase required |

---

## Key Runtime Commands

```bash
# Terminal 1 — Python detection service
npm run detection-service

# Terminal 2 — Next.js web app
npm run dev
```

---

## Tech Stack Summary

| Layer | Technologies |
|-------|----------------|
| Frontend | React, Next.js, TypeScript, Tailwind CSS |
| Backend API | Next.js Route Handlers, Prisma, bcryptjs, jose |
| Detection | Python, FastAPI, Uvicorn, TensorFlow, Keras, OpenCV, NumPy |
| Database | SQLite, Prisma |
| Auth | JWT cookies, Google OAuth, SMTP email verification |
| Payments | Stripe |
| Local storage | Browser localStorage |

---

## 6. API Design

Contracts between the frontend, Next.js backend, and Python detection microservice.

**Base URL (Next.js):** `http://localhost:3000`  
**Base URL (Python service):** `http://127.0.0.1:8000`

**Auth:** Most protected routes use a `session` HTTP-only cookie (JWT) set on login.

---

### Authentication APIs

| Endpoint | Method | Input | Output |
|----------|--------|-------|--------|
| `/api/auth/signup` | POST | JSON: `{ name, email, password }` | `{ message, requiresVerification: true }` |
| `/api/auth/login` | POST | JSON: `{ email, password }` | `{ message, user: { id, name, email } }` + sets session cookie |
| `/api/auth/logout` | POST | — | `{ message: "Logged out" }` |
| `/api/auth/me` | GET | Session cookie | `{ user: { id, name, email, role } }` |
| `/api/auth/verify-email` | POST | JSON: `{ token }` | `{ message, email }` |
| `/api/auth/resend-verification` | POST | JSON: `{ email }` | `{ message }` |
| `/api/auth/forgot-password` | POST | JSON: `{ email }` | `{ message }` |
| `/api/auth/reset-password` | POST | JSON: `{ token, newPassword }` | `{ message }` |
| `/api/auth/google` | GET | — | Redirect to Google OAuth consent screen |
| `/api/auth/google/callback` | GET | Query: `code` (from Google) | Redirect to `/home` + session cookie |

---

### Detection APIs (primary dashboard flow)

| Endpoint | Method | Input | Output |
|----------|--------|-------|--------|
| `/api/detect/upload` | POST | `multipart/form-data`: `file` (video), `modelVersion` (e.g. `"v1.0"`) | `{ prediction, confidence, modelVersion, framesProcessed, processingTime }` |
| `/api/models` | GET | Session cookie | `{ models: [{ id, version, price, description, hasAccess }] }` |

**Note:** Dashboard saves results to **browser localStorage** — not via a save API.

---

### Python Detection Microservice

| Endpoint | Method | Input | Output |
|----------|--------|-------|--------|
| `/health` | GET | — | `{ status: "ok" }` |
| `/predict/upload` | POST | `multipart/form-data`: `file`, `modelVersion` | `{ prediction, confidence, modelVersion, framesProcessed, processingTime }` |
| `/predict` | POST | JSON: `{ fileUrl, modelVersion }` + header `X-Service-Secret` | Same as `/predict/upload` (server-to-server / legacy) |

**`prediction` values:** `"Real"` or `"Deepfake"`  
**`confidence`:** number (0–100, e.g. `59.4`)

---

### Billing APIs

| Endpoint | Method | Input | Output |
|----------|--------|-------|--------|
| `/api/billing/checkout` | POST | Session cookie + JSON: `{ modelVersion }` | `{ url }` (Stripe Checkout URL) |
| `/api/billing/webhook` | POST | Raw Stripe event body + `stripe-signature` header | `{ received: true }` |

---

### Admin APIs (admin role required)

| Endpoint | Method | Input | Output |
|----------|--------|-------|--------|
| `/api/admin/users` | GET | Session cookie | `{ users: [{ id, name, email, role, provider, createdAt, _count }] }` |
| `/api/admin/users/[id]` | DELETE | Session cookie | `{ message: "User deleted" }` |
| `/api/admin/models` | GET | Session cookie | `{ models: [...] }` |
| `/api/admin/models` | PATCH | JSON: `{ id, isActive?, price? }` | `{ model: {...} }` |
| `/api/admin/detections` | GET | Session cookie | `{ detections: [...] }` (server DB records, legacy) |

---

### Legacy / Optional APIs (not used by main dashboard flow)

| Endpoint | Method | Input | Output |
|----------|--------|-------|--------|
| `/api/detect` | POST | JSON: `{ fileUrl, fileName, modelVersion }` | `{ detectionId, status }` |
| `/api/detections` | GET | Session cookie | `{ detections: [...] }` |
| `/api/detections/[id]` | GET | Session cookie | `{ detection: {...} }` |
| `/api/detections/[id]` | DELETE | Session cookie | `{ message: "Deleted" }` |
| `/api/upload` | POST | `multipart/form-data`: `file` | `{ fileUrl, fileId, fileName }` |
| `/api/imagekit-auth` | GET | Session cookie | ImageKit auth params for client upload |

---

### Common Error Responses

| Status | Body example | Meaning |
|--------|--------------|---------|
| 400 | `{ message: "..." }` | Invalid input |
| 401 | `{ message: "Unauthorized" }` | Not logged in |
| 403 | `{ message: "Forbidden" }` | No permission / model locked |
| 404 | `{ message: "Not found" }` | Resource missing |
| 503 | `{ message: "Detection service is not running..." }` | Python service down |

