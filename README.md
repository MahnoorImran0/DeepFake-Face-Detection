# DeepFake Face Detection

AI-powered deepfake detection system built with **Next.js 16 (App Router)**,
TypeScript, CSS Modules, Mongoose/MongoDB, Nodemailer, and ImageKit.

---

## Project Structure

```
deepfake-detection/
├── public/
│   └── assets/                      ← static images & videos
│
├── src/
│   ├── app/                         ← Next.js App Router
│   │   ├── globals.css
│   │   ├── layout.tsx               ← root layout
│   │   ├── page.tsx                 ← / (home)
│   │   ├── about/page.tsx
│   │   ├── upload/page.tsx
│   │   ├── privacyPolicy/page.tsx
│   │   │
│   │   └── api/                     ← REST API routes (backend)
│   │       ├── auth/
│   │       │   ├── signup/          POST  – register + send verify email
│   │       │   ├── login/           POST  – authenticate, set cookie
│   │       │   ├── logout/          POST  – clear cookie
│   │       │   ├── me/              GET   – current user profile
│   │       │   ├── verify-email/    POST  – consume email verify token
│   │       │   ├── forgot-password/ POST  – send reset email
│   │       │   └── reset-password/  POST  – set new password via token
│   │       │
│   │       └── imagekit-auth/       GET   – signed upload token (auth required)
│   │
│   ├── models/
│   │   └── User.ts                  ← Mongoose User schema
│   │
│   ├── lib/
│   │   ├── dbConnect.ts             ← singleton MongoDB connection
│   │   ├── jwt.ts                   ← sign / verify JWT (Web Crypto)
│   │   ├── getAuthUser.ts           ← extract user from cookie
│   │   └── apiResponse.ts           ← success / error response helpers
│   │
│   ├── helpers/
│   │   └── mailer.ts                ← Nodemailer email sender
│   │
│   ├── components/                  ← UI components
│   │   ├── Header.tsx
│   │   ├── Contact.tsx
│   │   ├── Home.tsx
│   │   ├── About.tsx
│   │   ├── Upload.tsx
│   │   ├── PrivacyPolicy.tsx
│   │   └── ImageKitProvider.tsx
│   │
│   └── styles/                      ← CSS Modules
│
├── .env.example                     ← copy to .env.local
├── next.config.js
├── tsconfig.json
└── package.json
```

---

## API Reference

All endpoints return `{ success, message, data? }`.

### Auth

| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | `{ username, email, password }` | Register; sends verification email |
| POST | `/api/auth/login` | `{ email, password }` | Login; sets `token` HTTP-only cookie |
| POST | `/api/auth/logout` | — | Clears the auth cookie |
| GET  | `/api/auth/me` | — | Returns current user (requires cookie) |
| POST | `/api/auth/verify-email` | `{ token }` | Marks email as verified |
| POST | `/api/auth/forgot-password` | `{ email }` | Sends password reset email |
| POST | `/api/auth/reset-password` | `{ token, newPassword }` | Resets the password |

### Upload

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/imagekit-auth` | Returns signed token for ImageKit upload (auth required) |

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in all values (see table below).

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `TOKEN_SECRET` | Long random string for JWT signing |
| `DOMAIN` | App URL for email links (e.g. `http://localhost:3000`) |
| `SMTP_HOST` | SMTP server host |
| `SMTP_PORT` | SMTP port (usually 587) |
| `SMTP_SECURE` | `true` for port 465, `false` otherwise |
| `SMTP_USER` | SMTP username / sender email |
| `SMTP_PASS` | SMTP password or app password |
| `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT` | ImageKit URL endpoint |
| `NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY` | ImageKit public key |
| `IMAGEKIT_PRIVATE_KEY` | ImageKit private key |

### 3. Add static assets

Place images and videos in `public/assets/`.

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
