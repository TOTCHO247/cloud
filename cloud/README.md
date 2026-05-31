# Team Cloud Workspace

An enterprise-grade, SaaS-level collaborative cloud workspace (similar to Notion + Google Drive + Figma multiplayer cursors). 

Built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Zustand**, and **Supabase**.

---

## 🚀 Key Features

*   **📁 File & Folder Management:** Deep folder mapping, favoriting (starring), renaming, and a full file trash recovery recycle bin.
*   **⚡ Multiplayer Real-time Cursors:** View co-author cursor locations, color-coded username labels, and view details dynamically (powered by Supabase Presence).
*   **📝 Collaborative Document Editor:** Rich-text note editor synced instantly via broadcast channels. Includes co-author typing indicators (*"User X is typing..."*) and edit locks.
*   **💬 Pinned Figma-style Comments:** Double-click or click anywhere on image reviews to drop a comment pin at exact coordinates `(x, y)` relative to the canvas, or leave document notes.
*   **📤 Resumable Upload Queue:** Drag and drop files directly onto the browser window. Floating drawer displays transfer progress, speeds, and cancellation handlers.
*   **🔔 Live Notification Center:** Real-time notifications for mentions, workspace invites, document reviews, and file updates.
*   **🛡️ Security & Audits:** Complete workspace audit logs, member access role allocations (Owner, Admin, Member, Guest), and Supabase Row Level Security (RLS) policies.
*   **🌓 Premium Glassmorphism UI:** macOS/Figma style visuals with glowing background overlays, smooth spring micro-animations, and full light/dark themes.
*   **📦 Standalone Sandbox Mode:** Runs automatically out of the box with simulated memory data if Supabase keys are not immediately provided, enabling quick evaluations.

---

## 🛠️ Technology Stack

*   **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Zustand, Framer Motion, Lucide Icons.
*   **Backend & Realtime:** Supabase (Auth, Realtime Presence channels, Storage buckets, PostgreSQL database triggers).

---

## ⚙️ Local Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the root folder (or copy `.env.example`):
```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```
*Note: If these variables are not provided, the application will run in **Sandbox Demo Mode** utilizing localized state storage.*

### 3. Initialize Database Schema
Copy and run the SQL migration script located in [`supabase/migrations/20260524_init.sql`](file:///c:/Users/МАГА В ТЕМЕ/Desktop/cloud/supabase/migrations/20260524_init.sql) inside your Supabase project SQL editor. This sets up:
*   Users & profile sync triggers.
*   Workspaces & membership logs.
*   Cascade delete rules for folders, files, and comments.
*   Row Level Security policies (RLS).

### 4. Enable Realtime Replication
Make sure to enable Replication for the `files`, `folders`, `documents`, `comments`, and `notifications` tables in your Supabase dashboard to sync postgres inserts/deletes to all clients live without page refreshes.

### 5. Create Storage Bucket
Create a private storage bucket named `workspace-files` inside your Supabase Storage. Set RLS policies allowing authenticated users to upload and download files.

### 6. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view your workspace.

---

## ☁️ Vercel Deployment Instructions

1.  Push the project code to your GitHub repository.
2.  Import the repository inside Vercel Dashboard.
3.  Add the environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4.  Vercel will automatically build and deploy your app.
