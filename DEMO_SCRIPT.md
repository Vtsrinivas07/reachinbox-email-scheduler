# 🎬 Demo Video Script (5 minutes)

## Setup Recording
- **Resolution**: 1920x1080 (or 1280x720 minimum)
- **Audio**: Enable microphone for narration
- **Duration**: Max 5 minutes
- **Upload**: YouTube (unlisted) / Loom / Google Drive

---

## Script Timeline

### 1️⃣ Introduction (30 seconds)
**Say:**
> "Hi, this is my submission for the ReachInbox Full-stack Email Scheduler assignment. 
> I've built a production-grade email scheduling system using Express.js, BullMQ, Redis, 
> PostgreSQL, and Next.js with features like rate limiting, worker concurrency, and 
> persistent job management."

**Show:**
- VS Code with project structure open
- Briefly show `docker-compose.yml`, `backend/`, `frontend/` folders

---

### 2️⃣ Starting Services (1 minute)

**Terminal 1 - Docker:**
```powershell
cd C:\Reach
docker-compose up -d
docker-compose ps  # Show Redis and PostgreSQL running
```

**Terminal 2 - Backend:**
```powershell
cd C:\Reach\backend
npm run dev
```
Wait for: `✅ Database connected`, `✅ SMTP connection verified`, `🚀 Server running on port 3001`

**Terminal 3 - Worker:**
```powershell
cd C:\Reach\backend
npm run worker
```
Wait for: `Worker started`, `Waiting for jobs...`

**Terminal 4 - Frontend:**
```powershell
cd C:\Reach\frontend
npm run dev
```
Wait for: `Ready on http://localhost:3000`

**Say:** 
> "All services are now running: PostgreSQL for data persistence, Redis for job queue, 
> Express backend with worker, and Next.js frontend."

---

### 3️⃣ Google Login (30 seconds)

**Open**: http://localhost:3000

**Show:**
- Click "Sign in with Google"
- Complete OAuth flow
- Show dashboard with your profile (name, email, avatar)

**Say:**
> "I've implemented real Google OAuth authentication with JWT tokens."

---

### 4️⃣ Schedule Emails - Single Email (45 seconds)

**Show:**
- Click "Compose" button
- Enter:
  - **To**: `test@example.com`
  - **Subject**: `Demo Test Email`
  - **Body**: `This is a test email scheduled via ReachInbox`
  - **Start Time**: 2 minutes from now
  - **Delay Between Emails**: `2` seconds
  - **Hourly Limit**: `50`
- Click "Schedule"

**Show:**
- Success toast notification
- Email appears in "Scheduled" tab
- Show status as "pending"

**Say:**
> "I can schedule individual emails or bulk emails via CSV upload."

---

### 5️⃣ Schedule Bulk Emails - CSV Upload (1 minute)

**Show:**
- Click "Compose" again
- Click "Upload Recipients CSV"
- Select `sample-recipients.csv`
- Show: "10 email addresses detected" (or actual count)
- Enter:
  - **Subject**: `Bulk Campaign Demo`
  - **Body**: `Hello! This is a bulk email sent via ReachInbox scheduler.`
  - **Start Time**: 1 minute from now
  - **Delay Between Emails**: `2` seconds
  - **Hourly Limit**: `5` (to demonstrate rate limiting)
- Click "Schedule"

**Show:**
- Success message with email count
- Multiple emails appear in "Scheduled" tab
- Show different recipients

**Say:**
> "I've uploaded a CSV file with 10 recipients. The system will schedule them with 
> 2 second delays and enforce a rate limit of 5 emails per hour."

---

### 6️⃣ View Scheduled & Sent Emails (30 seconds)

**Show:**
- **Scheduled Tab**: Show list of pending emails
  - Sort/filter by recipient or date
  - Show countdown timers
- Wait for first email to send
- **Sent Tab**: Show email marked as "sent" with timestamp
- Show worker logs: `✅ Email sent: { messageId, previewURL }`

**Say:**
> "The dashboard shows real-time status updates. Emails move from 'scheduled' to 
> 'sent' automatically when processed by the worker."

---

### 7️⃣ CRITICAL: Server Restart Test (1 minute)

**Say:**
> "Now I'll demonstrate persistence across server restarts - a key requirement."

**Show:**
- Note current time
- Show scheduled emails still pending
- **Stop backend server** (Ctrl+C in backend terminal)
- **Stop worker** (Ctrl+C in worker terminal)
- **Wait 10-15 seconds**
- **Restart backend**: `npm run dev`
- **Restart worker**: `npm run worker`

**Show:**
- Worker logs: "Reprocessing X delayed jobs..."
- Emails still in "Scheduled" tab (not lost!)
- Wait for scheduled time to pass
- Show email gets sent successfully
- Check worker logs for: `✅ Email sent`

**Say:**
> "Even after restarting the server, scheduled emails are not lost. They're persisted 
> in Redis and PostgreSQL, and the worker automatically resumes processing them at 
> the correct scheduled time. No emails were duplicated or lost."

---

### 8️⃣ Rate Limiting Demonstration (45 seconds)

**Show:**
- Go to "Scheduled" tab
- Show emails queued beyond the hourly limit (5 in this demo)
- Point to worker logs showing:
  ```
  ⏳ Rate limit exceeded for user@gmail.com. Current: 5/5
  🔄 Rescheduling job to next hour
  ```
- Show emails automatically rescheduled to next hour in database

**Say:**
> "The system enforces rate limits using Redis counters with atomic operations. 
> When the limit is reached, jobs are automatically rescheduled to the next hour 
> window instead of being dropped. This ensures delivery while respecting rate limits."

---

### 9️⃣ Closing (15 seconds)

**Say:**
> "This completes my demo. The system includes all required features: BullMQ job 
> scheduling, rate limiting with Redis, worker concurrency, CSV bulk upload, 
> persistence across restarts, and a clean dashboard built with Next.js and Tailwind. 
> Thank you for reviewing my submission!"

**Show:**
- Quick scroll through README.md
- Show GitHub repository (if already created)

---

## 📤 After Recording

1. **Upload video** to:
   - YouTube (Unlisted) - Recommended
   - Loom - Easy sharing
   - Google Drive - Make sure sharing is enabled

2. **Get shareable link** and add to:
   - README.md (under "🎥 Demo Video" section)
   - Assignment submission form

3. **Test the link** in incognito mode to ensure access

---

## ✅ Checklist Before Recording

- [ ] All terminals ready (Docker, Backend, Worker, Frontend)
- [ ] sample-recipients.csv has 10+ email addresses
- [ ] Google OAuth is configured
- [ ] Screen recording software tested
- [ ] Microphone works for narration
- [ ] Browser zoom at 100%
- [ ] Close unnecessary tabs/windows
- [ ] Disable notifications

---

## 🎯 Key Points to Emphasize

1. ✅ **No cron jobs** - Using BullMQ delayed jobs
2. ✅ **Persistence** - Survives server restarts
3. ✅ **Rate limiting** - Redis atomic counters, auto-reschedule
4. ✅ **Concurrency** - Configurable worker concurrency
5. ✅ **Idempotency** - No duplicate sends
6. ✅ **Real OAuth** - Not mocked Google login
7. ✅ **CSV upload** - Bulk email scheduling
8. ✅ **Clean UI** - Matching Figma design
