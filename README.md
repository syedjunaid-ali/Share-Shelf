# ShareShelf

ShareShelf is a full-stack community platform where neighbors can lend, borrow, and share **books** and **useful household items**.

## Tech Stack
- **Frontend:** React.js, Vite, Tailwind CSS, React Router, Axios (`frontend/`)
- **Backend API:** Node.js, Express.js wrapped in Netlify Functions (`backend/` + `netlify/functions/api.mjs`)
- **Image Uploads:** In-memory Multer (`multer.memoryStorage()`) stored as Data URLs in MongoDB Atlas (serverless-safe, no ephemeral disk)
- **Database:** MongoDB Atlas with Mongoose
- **Auth:** JWT (`jsonwebtoken`) + `bcryptjs`
- **Deployment:** Entirely on **Netlify** (frontend + serverless functions) + **MongoDB Atlas**

## Project Structure
```text
shareshelf/
├── netlify/
│   └── functions/
│       └── api.mjs          # Serverless Express handler (serverless-http)
├── backend/
│   ├── src/
│   │   ├── config/db.js     # Serverless connection caching + auto-seed
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   └── upload.js    # In-memory Multer + base64 Data URL converter
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Item.js
│   │   │   └── BorrowRequest.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── itemRoutes.js
│   │   │   ├── requestRoutes.js
│   │   │   └── adminRoutes.js
│   │   ├── seed/
│   │   │   ├── seedData.js
│   │   │   └── runSeed.js
│   │   ├── app.js
│   │   └── server.js        # Local development HTTP entrypoint
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── App.tsx
│   │   └── types.ts
│   ├── .env.example
│   └── package.json
├── netlify.toml             # Netlify build, functions, /api/* & SPA redirects
└── package.json             # Root build script for Netlify
```

---

## Step-by-Step Setup & Deployment Guide

### 1. MongoDB Atlas Setup
1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and open your cluster (e.g., `Cluster0`).
2. Under **Security → Database Access**, ensure you have a database user with username and password (`Read and write to any database`).
3. Under **Security → Network Access**, allow `0.0.0.0/0` so Netlify Functions can connect from dynamic serverless IPs.
4. Click **Connect → Drivers → Node.js** and copy your connection string:
   ```text
   mongodb+srv://<username>:<password>@cluster0.gsxptkr.mongodb.net/shareshelf?retryWrites=true&w=majority
   ```
   Make sure `/shareshelf` is included before `?` so data is saved in the `shareshelf` database.

### 2. Deploy Everything on Netlify
1. Push all changes in this repository to your GitHub repo (`https://github.com/syedjunaid-ali/Share-Shelf.git`).
2. Sign in to [Netlify](https://app.netlify.com) and click **Add new site → Import an existing project → Deploy with GitHub**.
3. Select your **Share-Shelf** repository. Netlify automatically reads `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `frontend/dist`
   - **Functions directory:** `netlify/functions`
4. Open **Site configuration → Environment variables** and add:
   - `MONGODB_URI` = `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/shareshelf?retryWrites=true&w=majority`
   - `JWT_SECRET` = a long random secret string (e.g. 32+ random characters)
   - `AUTO_SEED` = `true` (seeds demo users and 12 community items once when the database is empty)
   - *(Optional)* `CLIENT_URL` = your live Netlify URL (e.g. `https://your-site.netlify.app`)
5. Trigger **Deploys → Trigger deploy → Clear cache and deploy site** so the site builds with the configured environment variables.
6. Verify your live backend endpoint at `https://your-site.netlify.app/api/health` — it should return `"ok": true` and `"dbConnected": true`.

---

## Run Locally
**Backend (`http://localhost:5000`):**
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with MONGODB_URI and JWT_SECRET
npm run dev
```

**Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm install
npm run dev
```

### Demo Accounts (password: `shareshelf`)
- **Admin:** `admin@shareshelf.local`
- **Both (Lend & Borrow):** `maya@shareshelf.local`
- **Lender Only:** `arjun@shareshelf.local`
- **Borrower Only:** `marcus@shareshelf.local`
