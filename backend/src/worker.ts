import { Worker, Job } from 'bullmq';
import { redisConnection } from './queue';
import { sendEmail } from './services/emailService';
import { query } from './db';
import { checkRateLimit, incrementRateLimit } from './services/rateLimitService';
import { addHours } from 'date-fns';
import dotenv from 'dotenv';

dotenv.config();

// Configuration
const WORKER_CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || '5');
const MIN_DELAY_BETWEEN_EMAILS_MS = parseInt(
  process.env.MIN_DELAY_BETWEEN_EMAILS_MS || '2000'
);

interface EmailJobData {
  emailJobId: number;
  senderEmail: string;
  recipientEmail: string;
  subject: string;
  body: string;
}

// Add delay between emails
const delayBetweenEmails = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

// Process email job
const processEmailJob = async (job: Job<EmailJobData>): Promise<void> => {
  const { emailJobId, senderEmail, recipientEmail, subject, body } = job.data;

  console.log(`📧 Processing job ${job.id} for email job ${emailJobId}`);

  try {
    // Check rate limit before sending
    const rateLimitCheck = await checkRateLimit(senderEmail);

    if (!rateLimitCheck.allowed) {
      console.log(
        `⏳ Rate limit exceeded for ${senderEmail}. Current: ${rateLimitCheck.currentCount}/${rateLimitCheck.limit}`
      );

      // Reschedule to next available hour
      const nextHour = rateLimitCheck.nextAvailableHour!;
      const delayMs = nextHour.getTime() - Date.now();

      console.log(`🔄 Rescheduling job ${job.id} to ${nextHour}`);

      // Update database status to pending
      await query(
        `UPDATE email_jobs 
         SET status = 'pending', 
             scheduled_time = $1,
             updated_at = CURRENT_TIMESTAMP 
         WHERE id = $2`,
        [nextHour, emailJobId]
      );

      // Re-add job with delay
      await job.updateData({
        ...job.data,
      });

      throw new Error(
        `Rate limit exceeded. Rescheduled to ${nextHour.toISOString()}`
      );
    }

    // Update status to sending
    await query(
      `UPDATE email_jobs 
       SET status = 'sending', updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1`,
      [emailJobId]
    );

    // Add delay before sending (simulates provider throttling)
    await delayBetweenEmails(MIN_DELAY_BETWEEN_EMAILS_MS);

    // Send the email
    const result = await sendEmail({
      from: senderEmail,
      to: recipientEmail,
      subject,
      body,
    });

    // Increment rate limit counter
    await incrementRateLimit(senderEmail);

    // Update database: mark as sent
    await query(
      `UPDATE email_jobs 
       SET status = 'sent', 
           sent_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1`,
      [emailJobId]
    );

    console.log(`✅ Email job ${emailJobId} sent successfully`);
    console.log(`📬 Preview URL: ${result.previewURL}`);
  } catch (error: any) {
    console.error(`❌ Email job ${emailJobId} failed:`, error.message);

    // Update database: mark as failed
    await query(
      `UPDATE email_jobs 
       SET status = 'failed', 
           error_message = $1,
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`,
      [error.message, emailJobId]
    );

    throw error;
  }
};

// Create worker with concurrency and rate limiting
export const emailWorker = new Worker<EmailJobData>(
  'email-jobs',
  processEmailJob,
  {
    connection: redisConnection,
    concurrency: WORKER_CONCURRENCY,
    limiter: {
      max: 1, // Process 1 job per duration
      duration: MIN_DELAY_BETWEEN_EMAILS_MS, // Minimum delay between jobs
    },
  }
);

// Worker event handlers
emailWorker.on('completed', (job) => {
  console.log(`✅ Job ${job.id} completed`);
});

emailWorker.on('failed', (job, err) => {
  console.error(`❌ Job ${job?.id} failed:`, err.message);
});

emailWorker.on('error', (err) => {
  console.error('❌ Worker error:', err);
});

console.log(`👷 Email worker started with concurrency: ${WORKER_CONCURRENCY}`);
console.log(`⏱️  Minimum delay between emails: ${MIN_DELAY_BETWEEN_EMAILS_MS}ms`);

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('⚠️  SIGTERM received, closing worker...');
  await emailWorker.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('⚠️  SIGINT received, closing worker...');
  await emailWorker.close();
  process.exit(0);
});
