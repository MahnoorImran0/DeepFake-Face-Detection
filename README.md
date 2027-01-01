# DeepFake Face Detection

AI-powered deepfake video detection platform built with **Next.js 15 (App Router)**, **TypeScript**, **Prisma (PostgreSQL)**, **ONNX Runtime Web (WebGPU/WASM)**, and a **Python FastAPI + PyTorch (`EfficientNet-B4`)** inference service with **Grad-CAM++** explainability.

---

## Key Features

- **Privacy-First Split Inference:**
  - The browser extracts 30 facial frames (`1.3×` square crops at `256×256` RGB `[0, 1]`), runs `public/models/client_encoder.onnx` (`1.07 MB`) locally via WebGPU/WASM, and sends only compressed `float16` intermediate feature tensors to the server.
  - Raw videos and face images never leave the user's device, and server inference runs strictly in RAM with zero disk writes.
- **Model Tiers:**
  - **Core (`v1.0`):** Overall verdict, confidence score, processing time, and summary.
  - **Plus (`v2.0`):** 30-frame classification, confidence timeline, and local face-crop previews.
  - **Vision (`v3.0`):** Full frame-level analysis with **Grad-CAM++** Inferno heatmaps and automated facial region bounding boxes.
  - **Ultra (`v4.0`):** Paid tier (Stripe Checkout + webhook unlock).
- **Forensic PDF Reports:** Export a formatted `.pdf` report with verdict, metrics, and top flagged frames.
- **Authentication & Privacy:** Email/password auth with verification, **Google OAuth**, and per-user isolated browser history.

---

## Project Structure

```text
├── .github/workflows/ci.yml        # GitHub Actions CI (Next.js + Python service)
├── prisma/
│   ├── schema.prisma               # PostgreSQL schema (User, Admin, ModelVersion, Purchase, DetectionHistory)
│   └── seed.ts                     # Seeds Core, Plus, Vision, Ultra & admin account
├── public/
│   ├── assets/                     # Demo videos & static media
│   └── models/client_encoder.onnx  # Client-side early feature encoder (blocks 0..9)
└── src/
    ├── app/                        # Next.js App Router pages & API routes
    ├── components/                 # UI components (Auth, Home, UploadForm, ResultsCard, FrameAnalysisPanel, etc.)
    ├── lib/                        # Split inference, Prisma client, JWT, Google OAuth, PDF/history helpers
    ├── styles/                     # CSS Modules (Obsidian & Platinum theme)
    └── detection-service/          # Python FastAPI service (EfficientNet-B4 tail + Grad-CAM++)
        ├── main.py
        ├── routers/predict.py      # /predict/features & /predict/upload
        ├── inference/pytorch_runner.py
        └── models/v1.0..v3.0/model.pt
```

---

## Local Development

### 1. Environment Variables (`.env`)

```env
DATABASE_URL="postgresql://..."
JWT_SECRET="your-secret-at-least-32-characters-long"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DOMAIN="http://localhost:3000"
DETECTION_SERVICE_URL="http://127.0.0.1:8000"

# SMTP (Email verification & password reset)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"

# Google OAuth (optional)
GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-client-secret"
```

### 2. Setup & Run

```powershell
# Install Node.js dependencies
npm install

# Generate Prisma client, push schema to PostgreSQL, and seed models
npx prisma generate
npx prisma db push
npm run db:seed

# Install Python detection service dependencies
.\scripts\install-detection-deps.ps1
```

Run both services in separate terminals:

```powershell
# Terminal 1 — Python Detection Service (http://127.0.0.1:8000)
npm run detection-service

# Terminal 2 — Next.js App (http://localhost:3000)
npm run dev
```

---

## Deployment

- **Frontend & API (Vercel):** Connect your GitHub repo (`main` branch), attach **Neon Postgres** in Vercel Storage, and configure `JWT_SECRET`, `DATABASE_URL`, `DETECTION_SERVICE_URL`, `NEXT_PUBLIC_APP_URL`, `DOMAIN`, `SMTP_*`, and `GOOGLE_*`.
- **Detection Service (Railway / Render / HF Spaces):** Deploy `src/detection-service` with:
  ```bash
  uvicorn main:app --host 0.0.0.0 --port $PORT
  ```
