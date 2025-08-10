# Recoupment + Split Waterfall (Master + Publishing, 50/50 Writers/Publisher, 4 writers)

**Features**
- Master recoupment (budget/advance) and post-recoup splits
- Publishing per-stream rate, admin fee (e.g., Songtrust 15%)
- **Publishing 50/50 split**: Writers (normalized across 4 writers) and Publisher Owner (Artist or Label)
- Tag which writer is the **Artist** and which is **You/Label**
- **Scenario cards** at 500k / 1M / 5M streams
- Color-coded chart; PDF export
- Node 18 + ESLint ignored for smooth Vercel deploys

## Run locally
1. Install Node.js 18 (LTS).
2. In Terminal inside this folder:
   ```bash
   npm install
   npm run dev
   ```
3. Open http://localhost:3000

## Deploy (GitHub → Vercel)
1. Push this folder to a GitHub repo.
2. In Vercel: **Add New → Project → Import Git Repository** → Deploy.
3. If needed, set **Node.js Version: 18** in Project Settings → Build & Development.
