# Portfolio — Full-Stack Next.js (Vercel Ready)

Unified full-stack portfolio application running both frontend and backend in a single Next.js App Router project.

## Tech Stack
- **Framework:** Next.js 15 (App Router + API Route Handlers)
- **Database & Realtime:** Supabase (PostgreSQL + Realtime for Live Chat & notifications)
- **Authentication:** Firebase Auth (Email/Password, Google, GitHub + Firebase Admin SDK verification)
- **Media Storage:** Cloudinary (Profile images, project thumbnails/galleries, certificates, testimonials)
- **Deployment:** Vercel (single repo, zero separate backend)

## Setup Instructions

### 1. Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Firebase Auth (Client):** `NEXT_PUBLIC_FIREBASE_*`
- **Firebase Admin (Server):** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
- **Cloudinary:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Admin Email:** `ADMIN_EMAIL` (first sign-in with this email automatically becomes Admin & Portfolio Profile)

### 2. Supabase Database Setup
Open your Supabase project's **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it.

### 3. Run Locally
```bash
npm install
npm run dev
```
Both frontend and `/api/*` backend routes run together on `http://localhost:3000`.

### 4. Deploy to Vercel
Push this repository to GitHub and import it in Vercel. Add the same environment variables from `.env.example` in Vercel Project Settings, then deploy.
