# 🚀 Deployment Guide - Railway

## Prerequisites
- GitHub account (already have)
- Railway account (free - sign up with GitHub)
- Code pushed to GitHub (✅ already done)

## Step-by-Step Deployment to Railway

### 1. Sign Up for Railway
1. Go to https://railway.app/
2. Click "Login" → "Login with GitHub"
3. Authorize Railway to access your GitHub
4. You get **$5 free credit** (enough for demo/testing)

### 2. Create New Project
1. Click "New Project" button
2. Select "Deploy from GitHub repo"
3. Find and select: `Vtsrinivas07/reachinbox-email-scheduler`
4. Railway will analyze your repo

### 3. Configure Services

Railway should detect your `docker-compose.yml`. If not, add services manually:

#### **Service 1: PostgreSQL**
- Click "New" → "Database" → "PostgreSQL"
- Railway will auto-provision
- Copy the connection URL (you'll need this)

#### **Service 2: Redis**
- Click "New" → "Database" → "Redis"
- Railway will auto-provision
- Copy the connection URL

#### **Service 3: Backend**
- Click "New" → "GitHub Repo" → Select your repo
- Root Directory: `/backend`
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Port: `3001`

#### **Service 4: Worker**
- Click "New" → "GitHub Repo" → Select your repo
- Root Directory: `/backend`
- Start Command: `npm run worker`

#### **Service 5: Frontend**
- Click "New" → "GitHub Repo" → Select your repo
- Root Directory: `/frontend`
- Build Command: `npm install && npm run build`
- Start Command: `npm start`

### 4. Set Environment Variables

For **Backend Service**, add these variables:

```env
PORT=3001
DATABASE_URL=<your-railway-postgres-url>
REDIS_URL=<your-railway-redis-url>
FRONTEND_URL=<your-railway-frontend-url>
JWT_SECRET=<generate-random-string>
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>

# SMTP (Ethereal - use existing or create new)
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=<your-ethereal-user>
SMTP_PASS=<your-ethereal-pass>

# Rate limiting configs
MAX_EMAILS_PER_HOUR_PER_SENDER=200
WORKER_CONCURRENCY=5
MIN_DELAY_BETWEEN_EMAILS_MS=2000
```

For **Frontend Service**, add:

```env
NEXT_PUBLIC_API_URL=<your-railway-backend-url>
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<your-google-client-id>
```

For **Worker Service**, use same variables as Backend.

### 5. Deploy
1. Click "Deploy" on each service
2. Wait for builds to complete
3. Railway will provide public URLs

### 6. Update Google OAuth
1. Go to Google Cloud Console
2. Add Railway frontend URL to authorized origins
3. Add callback URL: `https://your-frontend.railway.app`

### 7. Test Your Deployment
1. Visit your frontend URL
2. Test login
3. Test email scheduling

---

## Alternative: Render (Free Forever)

If you want completely free hosting:

### 1. Sign Up for Render
https://render.com/

### 2. Create Services

#### PostgreSQL (Free)
- Dashboard → "New +" → "PostgreSQL"
- Name: `reachinbox-db`
- Copy internal connection URL

#### Redis (Free)
- Dashboard → "New +" → "Redis"
- Name: `reachinbox-redis`
- Copy internal connection URL

#### Backend (Free)
- Dashboard → "New +" → "Web Service"
- Connect GitHub repo
- Name: `reachinbox-backend`
- Root Directory: `backend`
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Add environment variables (same as Railway)

#### Worker (Background Worker)
- Dashboard → "New +" → "Background Worker"
- Connect GitHub repo
- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm run worker`
- Add environment variables

#### Frontend (Static Site)
- Dashboard → "New +" → "Static Site"
- Connect GitHub repo
- Root Directory: `frontend`
- Build Command: `npm install && npm run build`
- Publish Directory: `.next`

**Note:** Render free tier spins down after inactivity, may take 30s to wake up.

---

## Simplest Option: Vercel (Frontend Only)

If you just need to show the UI:

1. Go to https://vercel.com/
2. Import GitHub repo
3. Select `frontend` folder
4. Deploy
5. Update backend URL in frontend to point to local/another service

**Note:** This won't work for full demo unless backend is also hosted.

---

## What to Submit

Once deployed, you'll have URLs like:
- **Frontend**: `https://reachinbox-email-scheduler.railway.app`
- **Backend API**: `https://reachinbox-backend.railway.app`

Submit the **frontend URL** in the assignment form.

---

## Important Notes

1. **Free Tier Limitations:**
   - Railway: $5 credit (~140 hours of usage)
   - Render: Free forever but slower cold starts
   - Vercel: Free for frontend only

2. **For Assignment Demo:**
   - Deploy should work for demo video recording
   - Keep services running during evaluation period
   - Can tear down after assignment is reviewed

3. **Environment Variables:**
   - Never commit `.env` files
   - Set all variables in Railway/Render dashboard
   - Test locally first

---

## Troubleshooting

**Build fails:**
- Check build logs
- Ensure all dependencies in package.json
- Verify Node version compatibility

**Database connection fails:**
- Use internal URLs provided by Railway/Render
- Check SSL requirements (add `?sslmode=require` if needed)

**Redis connection fails:**
- Use internal Redis URL
- Check connection string format

**Frontend can't reach backend:**
- Update CORS settings in backend
- Add frontend URL to allowed origins
- Check API URL in frontend env variables

---

## Cost Estimate

**Railway (Recommended for assignment):**
- $5 free credit = ~5-7 days of 24/7 usage
- Perfect for assignment demo period
- Can add payment method if needed later

**Render (Free Forever):**
- Completely free
- Services sleep after 15 min inactivity
- 30 second wake-up time
- Good for long-term demo

Choose based on your needs!
