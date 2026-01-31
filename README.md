# 🚀 ReachInbox Email Scheduler

A production-grade email scheduling system built with **Express.js**, **BullMQ**, **Redis**, **PostgreSQL**, and **Next.js**. This application demonstrates reliable email scheduling at scale with rate limiting, concurrency control, and persistent job management.

![Tech Stack](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)

## 📋 Table of Contents

- [Features](#-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Prerequisites](#-prerequisites)
- [Installation](#-installation)
- [Configuration](#-configuration)
- [Running the Application](#-running-the-application)
- [API Documentation](#-api-documentation)
- [How It Works](#-how-it-works)
- [Rate Limiting & Concurrency](#-rate-limiting--concurrency)
- [Persistence & Restart Handling](#-persistence--restart-handling)
- [Project Structure](#-project-structure)
- [Demo Video](#-demo-video)

## ✨ Features

### Backend
- ✅ **Email Scheduling with BullMQ** - Persistent job queue with Redis
- ✅ **Rate Limiting** - Per-sender hourly limits with Redis counters
- ✅ **Worker Concurrency** - Configurable parallel job processing
- ✅ **Delay Between Emails** - Minimum delay to simulate provider throttling
- ✅ **Persistent State** - Survives server restarts without losing jobs
- ✅ **Google OAuth Authentication** - Secure user authentication
- ✅ **RESTful API** - Clean API design with TypeScript
- ✅ **PostgreSQL Database** - Relational data storage
- ✅ **Ethereal Email** - Fake SMTP for testing

### Frontend
- ✅ **Next.js 14** - Modern React framework with App Router
- ✅ **Google OAuth Login** - Real authentication flow
- ✅ **Responsive Dashboard** - Clean UI matching Figma design
- ✅ **Email Scheduling Interface** - CSV upload for bulk emails
- ✅ **Real-time Stats** - Email statistics dashboard
- ✅ **Scheduled/Sent Email Views** - Separate tabs for different states
- ✅ **Loading States** - Proper UX with loading indicators
- ✅ **Error Handling** - Toast notifications for user feedback

## 🏗 Architecture

### System Design

```
┌─────────────────────────────────────────────────────────────┐
│                        USER BROWSER                          │
│                     (http://localhost:3000)                  │
└────────────────────────┬────────────────────────────────────┘
                         │ Google OAuth
                         │ JWT Token
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   Next.js Frontend (Port 3000)               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ Login Page   │  │  Dashboard   │  │ Compose Modal│     │
│  │ (OAuth)      │  │  (Stats)     │  │ (CSV Upload) │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└────────────────────────┬────────────────────────────────────┘
                         │ REST API
                         │ (axios)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              Express.js Backend (Port 3001)                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ Auth Routes  │  │ Email Routes │  │ JWT Middle.  │     │
│  │ /auth/google │  │ /schedule    │  │ (Protected)  │     │
│  └──────┬───────┘  └──────┬───────┘  └──────────────┘     │
│         │                  │                                 │
│         ▼                  ▼                                 │
│  ┌──────────────┐  ┌──────────────┐                        │
│  │ Auth Service │  │Email Service │                        │
│  │(Google OAuth)│  │ (Nodemailer) │                        │
│  └──────────────┘  └──────────────┘                        │
└────────┬───────────────────┬──────────────────────────────┘
         │                   │
         ▼                   ▼
┌─────────────────┐   ┌─────────────────┐
│   PostgreSQL    │   │   BullMQ Queue  │
│   (Port 5432)   │   │   (emailQueue)  │
│                 │   │                 │
│  Tables:        │   │  Delayed Jobs   │
│  - users        │   │  - Job ID       │
│  - email_jobs   │   │  - Delay Time   │
│  - rate_limits  │   │  - Retry Logic  │
└────────┬────────┘   └────────┬────────┘
         │                     │
         │                     │ Stored in Redis
         │                     ▼
         │            ┌─────────────────┐
         │            │   Redis Server  │
         │            │   (Port 6379)   │
         │            │                 │
         │            │  Persistence:   │
         │            │  - Queue Jobs   │
         │            │  - Rate Limits  │
         │            └────────┬────────┘
         │                     │
         │                     │ Polls for Jobs
         │                     ▼
         │            ┌─────────────────────────────────┐
         │            │   BullMQ Worker (Separate)      │
         │            │                                 │
         │            │  Concurrency: 5 parallel jobs   │
         │            │  Rate Check → Send → Update DB  │
         │            └────────┬────────────────────────┘
         │                     │
         │                     │ 2-way sync
         └─────────────────────┤
                               │
                               ▼
                      ┌─────────────────┐
                      │ Ethereal SMTP   │
                      │ (smtp:587)      │
                      │                 │
                      │ Preview URL:    │
                      │ ethereal.email  │
                      └─────────────────┘
```

### Detailed Data Flow

#### 1. **Authentication Flow**
```
User clicks "Sign in with Google"
  → Frontend redirects to Google OAuth
  → User authorizes
  → Google redirects back with auth code
  → Backend exchanges code for user info
  → Backend creates/updates user in PostgreSQL
  → Backend generates JWT token
  → Frontend stores token in context
  → All API requests include JWT in Authorization header
```

#### 2. **Email Scheduling Flow**
```
User fills compose form + uploads CSV
  → Frontend parses CSV, extracts emails
  → Frontend sends POST /emails/schedule with:
      - recipients (comma-separated or file)
      - subject, body
      - startTime
      - delayBetweenEmails
      - hourlyLimit
  
Backend receives request:
  → Validates JWT token
  → Parses recipients (CSV or comma-separated)
  → For each recipient email:
      1. INSERT email_jobs table with status='pending'
      2. Calculate scheduled_time
      3. Add BullMQ delayed job with delay=(scheduled_time - now)
      4. Job data includes: emailJobId, senderEmail, recipientEmail, subject, body
  
  → Returns: { success: true, totalEmails: 10, scheduledTime: "..." }
```

#### 3. **Worker Processing Flow**
```
Worker polls Redis (BullMQ) for due jobs
  → Job delay expires, worker picks up job
  → Worker reads: { emailJobId, senderEmail, recipientEmail, subject, body }
  
1. CHECK RATE LIMIT:
   Redis key: rate_limit:{sender}:{YYYY-MM-DD-HH}
   → INCR counter (atomic)
   → If counter > MAX_EMAILS_PER_HOUR:
       - Calculate next available hour
       - UPDATE email_jobs SET scheduled_time = nextHour, status='pending'
       - Re-add BullMQ job with new delay
       - THROW error (job rescheduled)
   
2. SEND EMAIL:
   → UPDATE email_jobs SET status='sending'
   → Wait MIN_DELAY_BETWEEN_EMAILS_MS (2000ms)
   → Call nodemailer.sendMail() via Ethereal SMTP
   → Get preview URL from Ethereal
   
3. UPDATE STATUS:
   → UPDATE email_jobs SET status='sent', sent_at=NOW()
   → INCR rate limit counter in Redis
   → Log success with preview URL
   
4. ERROR HANDLING:
   → If SMTP fails: UPDATE status='failed'
   → If rate limit exceeded: status='pending' (rescheduled)
   → BullMQ handles retries automatically
```

#### 4. **Server Restart & Persistence**
```
Server crashes/restarts:
  
1. Redis Persistence:
   → All BullMQ jobs stored in Redis with AOF (Append-Only File)
   → Jobs survive Redis restart
   → Delayed jobs remain scheduled with correct timestamps
   
2. Database Persistence:
   → All email_jobs records remain in PostgreSQL
   → Status preserved: pending/sending/sent/failed
   → No data loss
   
3. Worker Reconnects:
   → Worker connects to Redis
   → BullMQ automatically loads existing jobs
   → Worker resumes processing from queue
   → Checks database status before sending (prevents duplicates)
   
4. Idempotency:
   → Each job has unique ID
   → Database check: IF status='sent' THEN skip
   → Redis atomic operations prevent race conditions
```

#### 5. **Rate Limiting Deep Dive**
```
Implementation: Redis Counters + Hourly Windows

Key Format: rate_limit:{sender_email}:{YYYY-MM-DD-HH}
Example: rate_limit:user@gmail.com:2026-01-31-14

When worker processes job:
  1. current_hour = startOfHour(now)
  2. redis_key = `rate_limit:${sender}:${format(current_hour)}`
  3. current_count = REDIS.GET(redis_key) || 0
  
  4. IF current_count >= MAX_EMAILS_PER_HOUR:
       next_hour = current_hour + 1 hour
       delay_ms = next_hour - now
       
       UPDATE email_jobs SET 
         scheduled_time = next_hour,
         status = 'pending'
       WHERE id = emailJobId
       
       BULLMQ.add(job, { delay: delay_ms })
       
       RETURN "Rate limit exceeded, rescheduled"
  
  5. ELSE:
       Send email
       REDIS.INCR(redis_key)
       REDIS.EXPIRE(redis_key, 7200)  # 2 hours TTL
       
       # Async database sync
       UPDATE rate_limits SET 
         count = current_count + 1,
         hour_window = current_hour
       WHERE sender_email = sender

Thread Safety:
  → Redis INCR is atomic (no race conditions)
  → Multiple workers can run simultaneously
  → Each INCR is guaranteed sequential
  → No locks needed
```

#### 6. **Concurrency & Throughput**
```
Configuration: WORKER_CONCURRENCY=5

Worker spawns 5 parallel processors:
  
  [Job 1] → Rate Check → Delay 2s → Send → Update DB
  [Job 2] → Rate Check → Delay 2s → Send → Update DB
  [Job 3] → Rate Check → Delay 2s → Send → Update DB
  [Job 4] → Rate Check → Delay 2s → Send → Update DB
  [Job 5] → Rate Check → Delay 2s → Send → Update DB

Max throughput with MIN_DELAY=2s:
  → 5 jobs every 2 seconds
  → 150 emails/minute
  → 9,000 emails/hour (theoretical max)

Actual throughput with rate limit=200/hour:
  → 200 emails in first hour
  → Remaining jobs auto-scheduled to next hours
  
Example: 1000 emails scheduled at 2:00 PM
  → Hour 1 (2-3 PM): 200 sent
  → Hour 2 (3-4 PM): 200 sent
  → Hour 3 (4-5 PM): 200 sent
  → Hour 4 (5-6 PM): 200 sent
  → Hour 5 (6-7 PM): 200 sent
```

### Why BullMQ (Not Cron)?

**Cron Problems:**
- ❌ Fixed intervals only
- ❌ No dynamic scheduling
- ❌ Hard to track individual jobs
- ❌ No built-in retry logic
- ❌ Difficult to reschedule
- ❌ No job history

**BullMQ Advantages:**
- ✅ Delayed jobs with exact timestamps
- ✅ Persistent queue (survives restarts)
- ✅ Built-in retry with backoff
- ✅ Job progress tracking
- ✅ Easy rescheduling (change delay)
- ✅ Concurrency control
- ✅ Job history and events
- ✅ Dashboard available (bull-board)

### Database Schema

```sql
-- Users table (OAuth)
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  google_id VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  picture TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Email jobs table
CREATE TABLE email_jobs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  sender_email VARCHAR(255) NOT NULL,
  recipient_email VARCHAR(255) NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  scheduled_time TIMESTAMP NOT NULL,
  sent_at TIMESTAMP,
  status VARCHAR(50) DEFAULT 'pending',
  -- pending | sending | sent | failed
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_status (status),
  INDEX idx_scheduled_time (scheduled_time),
  INDEX idx_sender (sender_email)
);

-- Rate limits table (backup to Redis)
CREATE TABLE rate_limits (
  id SERIAL PRIMARY KEY,
  sender_email VARCHAR(255) NOT NULL,
  hour_window TIMESTAMP NOT NULL,
  count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(sender_email, hour_window)
);
```

## 🛠 Tech Stack

### Backend
- **TypeScript** - Type-safe development
- **Express.js** - Web framework
- **BullMQ** - Job queue for scheduling
- **Redis** - In-memory data store for queues
- **PostgreSQL** - Relational database
- **Nodemailer** - Email sending
- **Google OAuth Library** - Authentication
- **JWT** - Token-based auth

### Frontend
- **Next.js 14** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Utility-first styling
- **React OAuth Google** - Google login
- **Axios** - HTTP client
- **React Hot Toast** - Notifications
- **Lucide React** - Icon library
- **date-fns** - Date utilities

### Infrastructure
- **Docker** - Containerization for Redis & PostgreSQL
- **Docker Compose** - Multi-container orchestration

## 📦 Prerequisites

- **Node.js** 18+ and npm
- **Docker** and Docker Compose
- **Google Cloud Console** account (for OAuth)
- **Ethereal Email** account (free at https://ethereal.email)

## 🚀 Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd Reach
```

### 2. Start Docker Services

```bash
docker-compose up -d
```

This starts:
- Redis on port 6379
- PostgreSQL on port 5432

### 3. Backend Setup

```bash
cd backend
npm install
```

Create `.env` file from example:

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Database
DATABASE_URL=postgresql://reachinbox:reachinbox_password@localhost:5432/email_scheduler

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Server
PORT=3001
NODE_ENV=development

# Ethereal Email (Get from https://ethereal.email/create)
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=your-ethereal-user@ethereal.email
SMTP_PASS=your-ethereal-password

# JWT Secret (change in production)
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# Google OAuth (Get from Google Cloud Console)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Rate Limiting Configuration
MAX_EMAILS_PER_HOUR_PER_SENDER=200
WORKER_CONCURRENCY=5
MIN_DELAY_BETWEEN_EMAILS_MS=2000

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:3000
```

Run database migrations:

```bash
npm run migrate
```

### 4. Frontend Setup

```bash
cd ../frontend
npm install
```

Create `.env.local` file:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

## ⚙️ Configuration

### Getting Ethereal Email Credentials

1. Go to https://ethereal.email/create
2. Click "Create Ethereal Account"
3. Copy the SMTP credentials to your backend `.env` file

### Setting Up Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Enable "Google+ API"
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client ID"
5. Configure consent screen
6. Add authorized redirect URIs:
   - `http://localhost:3000`
   - `http://localhost:3001`
7. Copy Client ID and Client Secret to your `.env` files

## 🏃 Running the Application

### Option 1: Run All Services Together

From the root directory:

```bash
npm install
npm run dev
```

This starts:
- Backend on http://localhost:3001
- Frontend on http://localhost:3000
- Worker process for email jobs

### Option 2: Run Services Separately

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 - Worker:**
```bash
cd backend
npm run worker:dev
```

**Terminal 3 - Frontend:**
```bash
cd frontend
npm run dev
```

### Verify Everything is Running

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001/health
- Redis: Check with `docker ps`
- PostgreSQL: Check with `docker ps`

## 📡 API Documentation

### Authentication

#### POST /api/auth/google
Authenticate with Google OAuth token

**Request:**
```json
{
  "token": "google-oauth-token"
}
```

**Response:**
```json
{
  "token": "jwt-token",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe",
    "avatarUrl": "https://..."
  }
}
```

#### GET /api/auth/me
Get current user info

**Headers:**
```
Authorization: Bearer <jwt-token>
```

### Email Operations

#### POST /api/emails/schedule
Schedule emails to be sent

**Headers:**
```
Authorization: Bearer <jwt-token>
Content-Type: multipart/form-data
```

**Body (Form Data):**
- `subject` - Email subject
- `body` - Email body (HTML supported)
- `startTime` - ISO 8601 datetime
- `delayBetweenEmails` - Seconds between each email
- `hourlyLimit` - Max emails per hour
- `recipients` - CSV/TXT file with email addresses

**Response:**
```json
{
  "message": "Successfully scheduled 50 emails",
  "totalEmails": 50,
  "scheduledJobs": [...]
}
```

#### GET /api/emails/scheduled
Get all scheduled emails

**Response:**
```json
{
  "emails": [
    {
      "id": 1,
      "email": "recipient@example.com",
      "subject": "Test Email",
      "scheduledTime": "2024-01-30T10:00:00Z",
      "status": "scheduled"
    }
  ]
}
```

#### GET /api/emails/sent
Get all sent emails

#### GET /api/emails/stats
Get email statistics

## 🔧 How It Works

### Email Scheduling Process

1. **User submits form** with email details and CSV file
2. **Backend parses CSV** to extract email addresses
3. **For each recipient:**
   - Creates database record with status `scheduled`
   - Calculates scheduled time (start time + delay * index)
   - Checks rate limit and adjusts time if needed
   - Adds BullMQ delayed job with calculated delay
   - Updates record with job ID

4. **BullMQ stores jobs** in Redis with delay timestamps
5. **Worker polls Redis** for jobs ready to execute
6. **When job is due:**
   - Worker picks up job
   - Checks rate limit
   - If allowed: sends email, increments counter
   - If rate limited: reschedules to next hour
   - Updates database with result

### Persistence Mechanism

The system maintains persistence through:

1. **Database Records** - All email jobs stored in PostgreSQL
2. **Redis Persistence** - BullMQ uses Redis AOF (Append-Only File)
3. **Job IDs** - Database stores BullMQ job IDs for correlation
4. **Status Tracking** - Jobs track state: scheduled → sending → sent/failed

On restart:
- BullMQ automatically loads jobs from Redis
- Database maintains authoritative state
- No jobs are lost or duplicated

## ⚡ Rate Limiting & Concurrency

### Rate Limiting Strategy

**Implementation:** Per-sender hourly limit using Redis counters

**How it works:**
1. Redis key format: `rate_limit:{sender_email}:{YYYY-MM-DD-HH}`
2. Counter incremented atomically with `INCR`
3. Key expires after 2 hours
4. Database synced asynchronously for persistence

**When limit exceeded:**
- Job is NOT failed or dropped
- Job is rescheduled to next available hour window
- Order is preserved as much as possible

**Configuration:**
```env
MAX_EMAILS_PER_HOUR_PER_SENDER=200
```

### Worker Concurrency

**Configuration:**
```env
WORKER_CONCURRENCY=5  # Process 5 jobs in parallel
```

BullMQ worker processes multiple jobs simultaneously using Node.js event loop.

### Delay Between Emails

**Configuration:**
```env
MIN_DELAY_BETWEEN_EMAILS_MS=2000  # 2 seconds minimum
```

Implemented via:
- BullMQ rate limiter: `{ max: 1, duration: 2000 }`
- Additional delay in worker logic

### Behavior Under Load

**Scenario:** 1000+ emails scheduled for same time with 200/hour limit

**What happens:**
1. First 200 emails: Sent in first hour
2. Next 200 emails: Auto-rescheduled to hour 2
3. Next 200 emails: Auto-rescheduled to hour 3
4. And so on...

**Thread Safety:**
- Redis atomic operations ensure no race conditions
- Multiple worker instances can run safely
- Rate limit counters are instance-independent

## 🔄 Persistence & Restart Handling

### Server Restart Scenario

**Before Restart:**
- 100 emails scheduled for future times
- 50 already sent
- Worker processing jobs

**After Restart:**
1. **Backend starts** → Connects to DB and Redis
2. **Worker starts** → Connects to BullMQ
3. **BullMQ loads jobs** from Redis persistence
4. **Future emails** still scheduled correctly
5. **Sent emails** remain marked as sent (not re-sent)
6. **No duplicates** - idempotency via job IDs

### Idempotency

Jobs are idempotent through:
- Unique job IDs stored in database
- Status checks before sending
- Redis key-based rate limiting
- Transaction-safe database updates

## 📁 Project Structure

```
Reach/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── index.ts           # Database connection
│   │   │   └── migrate.ts         # Schema migrations
│   │   ├── middleware/
│   │   │   └── auth.ts            # JWT authentication
│   │   ├── queue/
│   │   │   └── index.ts           # BullMQ setup
│   │   ├── routes/
│   │   │   ├── auth.ts            # Auth endpoints
│   │   │   └── emails.ts          # Email endpoints
│   │   ├── services/
│   │   │   ├── authService.ts     # Google OAuth logic
│   │   │   ├── emailService.ts    # Nodemailer setup
│   │   │   └── rateLimitService.ts # Rate limiting
│   │   ├── types/
│   │   │   └── models.ts          # TypeScript types
│   │   ├── index.ts               # Express server
│   │   └── worker.ts              # BullMQ worker
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx       # Dashboard page
│   │   │   ├── layout.tsx         # Root layout
│   │   │   ├── page.tsx           # Login page
│   │   │   └── globals.css        # Global styles
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   │   ├── Button.tsx     # Button component
│   │   │   │   ├── Input.tsx      # Input component
│   │   │   │   ├── Modal.tsx      # Modal component
│   │   │   │   └── Table.tsx      # Table component
│   │   │   ├── ComposeEmailModalNew.tsx
│   │   │   ├── Header.tsx
│   │   │   └── SidebarLayout.tsx
│   │   ├── contexts/
│   │   │   └── AuthContext.tsx    # Auth context
│   │   └── lib/
│   │       └── api.ts             # API client
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   └── .env.example
├── docker-compose.yml
├── package.json
└── README.md
```

## 🎥 Demo Video

### Recording Instructions

**Tools Needed:**
- Screen recording software (OBS Studio, Loom, or built-in)
- Max duration: 5 minutes
- Recommended resolution: 1920x1080

### Demo Script (5 minutes)

#### 1. System Overview (30 seconds)
- Show project folder structure in VS Code
- Briefly explain: "This is a production-grade email scheduler using Express.js, BullMQ, Redis, PostgreSQL, and Next.js"
- Show docker-compose.yml and mention Redis + PostgreSQL containers

#### 2. Starting Services (1 minute)
```bash
# Terminal 1: Start Docker
docker-compose up -d

# Terminal 2: Backend + Worker
cd backend
npm run dev        # In one terminal
npm run worker     # In another terminal

# Terminal 3: Frontend
cd frontend
npm run dev
```
- Show all terminals running simultaneously
- Show backend logs: "Server running on port 3001"
- Show worker logs: "Worker started, waiting for jobs"

#### 3. Google Login (30 seconds)
- Open http://localhost:3000
- Click "Sign in with Google"
- Complete OAuth flow
- Show dashboard with your name, email, and avatar
- Point to logout button

#### 4. Scheduling Emails (1.5 minutes)
- Click "Compose New Email" button
- **Single Email Demo:**
  - Type: test@example.com
  - Subject: "Test Email"
  - Body: "This is a scheduled test email"
  - Set delay: 5 seconds
  - Set hourly limit: 200
  - Choose start time (1 minute from now)
  - Click "Schedule"
  
- **CSV Upload Demo:**
  - Click "Upload List"
  - Upload sample-recipients.csv
  - Show: "Detected 10 emails"
  - Set start time
  - Click "Schedule"
  
- Show success toast: "Successfully scheduled 10 emails!"

#### 5. Dashboard Views (1 minute)
- **Statistics Section:**
  - Point to scheduled count
  - Point to sent count
  
- **Scheduled Emails Tab:**
  - Show table with pending emails
  - Point out: recipient, subject, scheduled time, status
  
- **Sent Emails Tab:**
  - Switch to "Sent" tab
  - Show previously sent emails
  - Show sent time and status

#### 6. Server Restart Test (1.5 minutes) ⭐ **CRITICAL**
```bash
# Stop both backend and worker (Ctrl+C in both terminals)
# Show: "Server stopped"

# Verify jobs still in database
psql -U reachinbox -d email_scheduler -c "SELECT COUNT(*) FROM email_jobs WHERE status='pending';"

# Or use pgAdmin to show scheduled emails

# Restart services
cd backend
npm run dev        # Terminal 1
npm run worker     # Terminal 2

# Show worker logs: "Reconnected to Redis"
# Show worker logs: "Processing existing jobs from queue"
```

- **Wait for scheduled time to arrive**
- Show worker console: "📧 Processing job..."
- Show worker console: "✅ Email sent: {previewURL}"
- Open the Ethereal preview URL in browser
- Show the sent email with correct subject and body
- Go back to dashboard
- Refresh and show email now in "Sent" tab

#### 7. Rate Limiting Behavior (30 seconds) - Optional
- Schedule 250 emails for immediate sending
- Show worker logs respecting 200/hour limit
- Show console: "⏳ Rate limit exceeded"
- Show console: "🔄 Rescheduling job to next hour"
- Explain: "First 200 sent in hour 1, remaining auto-scheduled to hour 2"

### Key Points to Emphasize

✅ **Persistence:** After restart, jobs still execute correctly  
✅ **No Duplicates:** Already sent emails are not re-sent  
✅ **Rate Limiting:** Automatic rescheduling when limits hit  
✅ **Real OAuth:** Actual Google login integration  
✅ **CSV Support:** Bulk email upload from file  
✅ **BullMQ:** No cron jobs, pure queue-based scheduling  

### Video Upload

Upload to:
- YouTube (unlisted)
- Google Drive (public link)
- Loom
- Vimeo

Include link in assignment submission form.

## 🚧 Assumptions & Trade-offs

### Assumptions

1. **Single Tenant per Sender** - Rate limiting is per sender email
2. **Email Validation** - Basic regex validation for email addresses
3. **CSV Format** - Simple format with one email per line
4. **Time Zone** - All times in server's local timezone
5. **Ethereal Email** - Production would use real SMTP

### Trade-offs

1. **BullMQ vs Custom Scheduler**
   - ✅ Chose BullMQ for reliability and features
   - ❌ Adds Redis dependency

2. **Database Syncing**
   - ✅ Async updates don't block email sending
   - ❌ Slight delay in rate limit persistence

3. **Worker Concurrency**
   - ✅ Parallel processing for throughput
   - ❌ More complex rate limiting logic

4. **Monorepo Structure**
   - ✅ Easier development and deployment
   - ❌ Larger repository size

## 🔒 Security Considerations

- JWT tokens expire after 7 days
- Passwords never stored (OAuth only)
- CORS enabled for specific origin
- SQL injection prevented with parameterized queries
- Rate limiting prevents abuse
- Environment variables for secrets

## 🚀 Production Deployment

For production, consider:

1. **Environment Variables**
   - Use secure secret management
   - Different configs per environment

2. **Database**
   - Use managed PostgreSQL (AWS RDS, Azure, etc.)
   - Enable SSL connections
   - Regular backups

3. **Redis**
   - Use managed Redis (AWS ElastiCache, Redis Labs)
   - Enable persistence
   - Configure max memory

4. **SMTP**
   - Replace Ethereal with real provider (SendGrid, Mailgun, SES)
   - Configure SPF/DKIM records
   - Monitor deliverability

5. **Scaling**
   - Run multiple worker instances
   - Use load balancer for API
   - Horizontal scaling with Redis cluster

6. **Monitoring**
   - Add logging (Winston, Pino)
   - APM tools (DataDog, New Relic)
   - Queue monitoring (BullMQ Dashboard)

## 📝 License

This project is created for the ReachInbox hiring assignment.

## 👤 Author

[Your Name]

## 🙏 Acknowledgments

- ReachInbox for the assignment
- BullMQ for excellent queue management
- Next.js team for amazing framework

---

**Note:** This is a demonstration project. For production use, add comprehensive testing, monitoring, and security hardening.
