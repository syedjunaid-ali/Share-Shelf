# ShareShelf

ShareShelf is a full-stack community platform where neighbors can lend, borrow, and share **books** and **useful household items**.

## Tech Stack
- **Frontend:** React.js, Vite, Tailwind CSS, React Router, Axios (`frontend/`)
- **Backend:** Node.js, Express.js, Multer (`backend/`)
- **Database:** MongoDB Atlas with Mongoose
- **Auth:** JWT (`jsonwebtoken`) + `bcryptjs`
- **Deployment:** Vercel (frontend), Render (backend), MongoDB Atlas (database)

## Project Structure
```text
shareshelf/
├── backend/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   └── upload.js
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
│   │   └── server.js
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
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
└── render.yaml
```

---

## Step-by-Step Beginner Setup Guide

### 1. Create a Free MongoDB Atlas Database
1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free **M0** cluster.
2. Under **Database Access**, create a database user with a username and password.
3. Under **Network Access**, add `0.0.0.0/0` (or your current IP for local dev; `0.0.0.0/0` is needed for Render).
4. Click **Connect -> Drivers -> Node.js** and copy your connection string:
   `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/shareshelf?retryWrites=true&w=majority`

### 2. Run Locally
**Backend:**
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env and paste your MONGODB_URI and a long JWT_SECRET
npm run dev
```
The API starts on `http://localhost:5000` and automatically seeds demo users and 12 sample items if the database is empty (`AUTO_SEED=true`).

**Frontend (new terminal):**
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### Demo Accounts (password: `shareshelf`)
- **Admin:** `admin@shareshelf.local`
- **Both (Lend & Borrow):** `maya@shareshelf.local`
- **Lender Only:** `arjun@shareshelf.local`
- **Borrower Only:** `marcus@shareshelf.local`

---

## Deploying Online (Render + Vercel)

### Deploy Backend to Render
1. Push this `shareshelf` folder to a GitHub repository.
2. In [Render](https://render.com), click **New + -> Blueprint** (uses `render.yaml`) or **New Web Service**:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Add environment variables in Render:
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `JWT_SECRET` = a long random string
   - `AUTO_SEED` = `true`
   - `CLIENT_URL` = your Vercel URL (e.g. `https://shareshelf.vercel.app`)
4. Copy your Render backend URL (e.g. `https://shareshelf-api.onrender.com`).

### Deploy Frontend to Vercel
1. In [Vercel](https://vercel.com), click **Add New -> Project** and import your GitHub repo.
2. Set **Root Directory** to `frontend` (Framework Preset: `Vite`).
3. Add Environment Variable:
   - `VITE_API_URL` = `https://shareshelf-api.onrender.com` (your Render URL, no trailing slash)
4. Click **Deploy**. `frontend/vercel.json` handles React Router SPA routes automatically.
