# DeepFake Face Detection — Team Guide & System Overview

This document explains how the entire **DeepFake Face Detection** web application works—from the frontend UI and authentication to our **privacy-preserving Split Inference** pipeline, **Grad-CAM++** explainability, and database/deployment architecture.

---

## 1. High-Level Architecture

The project has two main services that work together:

1. **Next.js Web App (`src/app`, `src/components`, `src/lib`)**
   - Handles the UI, user authentication (Email/Password + Google OAuth), PostgreSQL database via Prisma, client-side video frame extraction, and PDF forensic report generation.
2. **Python FastAPI Detection Service (`src/detection-service`)**
   - Runs the fine-tuned **PyTorch `EfficientNet-B4`** model (`model.pt`) and computes **Grad-CAM++** heatmaps and facial region bounding boxes in RAM.

```mermaid
flowchart LR
    U[User Browser] -->|1. Extract 30 face crops 256x256| ONNX[client_encoder.onnx WebGPU/WASM]
    ONNX -->|2. Send only float16 features| API[Next.js /api/detect/features]
    API -->|3. Forward in RAM| PY[FastAPI /predict/features]
    PY -->|4. Run tail + Grad-CAM++| U
    U -->|5. Blend heatmaps & save locally| LS[Browser Storage + PDF Report]
    API -.->|Auth & non-media metadata| DB[(PostgreSQL via Prisma)]
```

---

## 2. How Video Detection Works (Split Inference)

Instead of uploading the user's raw video to our server—and without exposing our full trained model to the browser—we use **Split Inference**:

1. **On-Device Frame Extraction ([`src/lib/splitInference.ts`](src/lib/splitInference.ts)):**
   - When a user selects a video, the browser loads it locally via `URL.createObjectURL(file)`.
   - It seeks **30 evenly spaced frames**, detects the largest face with `@mediapipe/tasks-vision` (falling back to a centered square crop if needed), crops a **1.3× square** around the face, and resizes it to **`256×256` RGB** normalized to **`[0, 1]`**.
   - The video URL is revoked immediately—the raw video never leaves the user's device.

2. **Client-Side Early Encoder ([`public/models/client_encoder.onnx`](public/models/client_encoder.onnx)):**
   - The browser runs the first 10 blocks (`_conv_stem` → `_blocks[0..9]`, `1.07 MB`) via `onnxruntime-web` (**WebGPU** when available, **WASM** fallback).
   - This produces a `[30, 56, 32, 32]` intermediate feature tensor, converted to `float16` (`~3.4 MB`) and sent to `/api/detect/features`.

3. **Server-Side Deep Tail & Grad-CAM++ ([`src/detection-service/inference/pytorch_runner.py`](src/detection-service/inference/pytorch_runner.py)):**
   - FastAPI receives the `float16` tensor **strictly in RAM** (zero disk writes).
   - It runs the remaining 95% of `EfficientNet-B4` (`_blocks[10..31]` → `_conv_head` → `_fc`), computes per-frame probabilities (`softmax[:, 1]`), and averages them (`>= 0.50` → `Deepfake`, `< 0.50` → `Real`).
   - For **Vision**, it hooks `net._conv_head` to compute **Grad-CAM++** heatmaps and extracts normalized bounding boxes via `cv2.findContours`.

4. **Local Blending & Reporting ([`src/components/ResultsCard.tsx`](src/components/ResultsCard.tsx), [`src/components/FrameAnalysisPanel.tsx`](src/components/FrameAnalysisPanel.tsx)):**
   - The browser blends the returned `64×64` Grad-CAM++ masks (Inferno colormap) onto the in-memory face crops.
   - Results are saved per-user in browser storage (`localStorage` + `sessionStorage` fallback), and users can export a formatted **`.pdf` forensic report** via `jsPDF`.

---

## 3. Model Tiers

All three free tiers use the same `EfficientNet-B4` model (`model.pt`), exposing progressively richer outputs:

| Display Name | Internal ID | Price | Output |
| :--- | :--- | :--- | :--- |
| **Core** | `v1.0` | Free | Overall verdict, confidence gauge, processing time & video metadata |
| **Plus** | `v2.0` | Free | Everything in Core + 30-frame timeline & plain face-crop previews |
| **Vision** | `v3.0` | Free | Everything in Plus + Grad-CAM++ Inferno heatmaps & automated region boxes |
| **Ultra** | `v4.0` | `$9.99` | Paid tier (unlocked via Stripe Checkout + webhook) |

---

## 4. Authentication, Database & Privacy

- **Database (`prisma/schema.prisma`):** Uses **PostgreSQL** (`User`, `Admin`, `ModelVersion`, `Purchase`, `DetectionHistory`).
- **Auth (`src/app/api/auth/*`, `src/lib/auth.ts`):**
  - Email/password signup with SMTP email verification + password reset.
  - **Google OAuth** (`/api/auth/google` → `/api/auth/google/callback`) with an *"already have an account — logging you in"* banner for returning users.
- **Privacy Guarantee:**
  - Raw videos, face crops, and Grad-CAM++ images stay **only** in the user's browser (isolated per user ID in `localStorage`).
  - Only non-media analytics metadata (filename, verdict, confidence, timing) is sent to `/api/detections/metadata`.

---

## 5. Key Files Map

| Path | Purpose |
| :--- | :--- |
| `src/components/Home.tsx` | Landing page (hero, 5s/60s demo videos, Models slider, How It Works, Privacy protection) |
| `src/components/Auth.tsx` | Login & Signup forms with Google OAuth and Show/Hide password toggle |
| `src/components/UploadForm.tsx` | Tier selector cards, drag-and-drop video preview, sample video button, live pipeline progress & cancel |
| `src/components/ResultsCard.tsx` | Verdict banner, confidence gauge, video metadata, Detect Again & PDF export |
| `src/components/FrameAnalysisPanel.tsx` | Interactive 30-bar timeline, frame strip, Grad-CAM++ preview & region boxes |
| `src/components/DetectionHistoryTable.tsx` | Per-user browser history with summary stats, search & Real/Deepfake filter |
| `src/lib/splitInference.ts` | Browser frame extraction, MediaPipe face cropping, ONNX WebGPU encoding & heatmap blending |
| `src/lib/localDetection.ts` | Per-user `localStorage` + `sessionStorage` quota-safe persistence |
| `src/detection-service/routers/predict.py` | FastAPI `/predict/features` and `/predict/upload` endpoints |
| `.github/workflows/ci.yml` | GitHub Actions CI for Next.js build/typecheck and Python service verification |

---

## 6. Running Locally

```powershell
# 1. Install dependencies & push Prisma schema
npm install
npx prisma generate
npx prisma db push
npm run db:seed

# 2. Start Python detection service (Terminal 1)
npm run detection-service

# 3. Start Next.js frontend & API (Terminal 2)
npm run dev
```

Open `http://localhost:3000`.
