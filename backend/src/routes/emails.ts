import express from 'express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { query } from '../db';
import { emailQueue } from '../queue';
import { addSeconds } from 'date-fns';
import { getNextAvailableSendTime } from '../services/rateLimitService';

const router = express.Router();

// Configure multer for file upload (memory storage)
const upload = multer({ storage: multer.memoryStorage() });

/**
 * POST /api/emails/schedule
 * Schedule emails to be sent
 */
router.post(
  '/schedule',
  authenticateToken,
  upload.fields([{ name: 'recipients', maxCount: 1 }, { name: 'attachments', maxCount: 10 }]),
  async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.userId;
      const { subject, body, bodyHtml, startTime, delayBetweenEmails, hourlyLimit, to } = req.body;
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      const recipientsFile = files?.recipients?.[0];
      const attachmentFiles = files?.attachments || [];

      // Validation
      if (!subject || !body || !startTime) {
        return res.status(400).json({
          error: 'Subject, body, and startTime are required',
        });
      }

      // Process attachments
      const attachments = attachmentFiles.map((file) => ({
        filename: file.originalname,
        contentType: file.mimetype,
        size: file.size,
        data: file.buffer.toString('base64'),
      }));

      let recipients: string[] = [];

      // Handle comma-separated emails in 'to' field
      if (to && typeof to === 'string' && to.trim()) {
        recipients = to
          .split(/[,;]+/)
          .map((email: string) => email.trim())
          .filter((email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      }

      // If no recipients from 'to' field, try file
      if (recipients.length === 0 && recipientsFile) {
        // Parse CSV file
        const csvContent = recipientsFile.buffer.toString('utf-8');

        try {
          const records = parse(csvContent, {
            skip_empty_lines: true,
            trim: true,
          });

        // Extract emails from CSV (assuming first column or single column)
        recipients = records.flat().filter((email: string) => {
          // Basic email validation
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        });
      } catch (csvError) {
        // If CSV parsing fails, try splitting by newlines
        recipients = csvContent
          .split(/[\r\n]+/)
          .map((line) => line.trim())
          .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      }
      }

      if (recipients.length === 0) {
        return res.status(400).json({
          error: 'No valid email addresses found. Please provide emails in the To field (comma-separated) or upload a file',
        });
      }

      // Get user's email as sender
      const userResult = await query('SELECT email FROM users WHERE id = $1', [
        userId,
      ]);
      const senderEmail = userResult.rows[0].email;

      const startDateTime = new Date(startTime);
      const delaySeconds = parseInt(delayBetweenEmails) || 0;

      const scheduledJobs = [];

      // Schedule each email with appropriate delay
      for (let i = 0; i < recipients.length; i++) {
        const recipientEmail = recipients[i];
        const scheduledTime = addSeconds(startDateTime, i * delaySeconds);

        // Check and adjust for rate limiting
        const adjustedTime = await getNextAvailableSendTime(
          senderEmail,
          scheduledTime
        );

        // Insert into database
        const result = await query(
          `INSERT INTO email_jobs 
           (user_id, sender_email, recipient_email, subject, body, body_html, scheduled_time, status, attachments)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'scheduled', $8)
           RETURNING *`,
          [userId, senderEmail, recipientEmail, subject, body, bodyHtml || null, adjustedTime, attachments.length > 0 ? JSON.stringify(attachments) : null]
        );

        const emailJob = result.rows[0];

        // Calculate delay for BullMQ
        const delay = Math.max(0, adjustedTime.getTime() - Date.now());

        // Add job to BullMQ with delay
        const job = await emailQueue.add(
          'send-email',
          {
            emailJobId: emailJob.id,
            senderEmail,
            recipientEmail,
            subject,
            body,
          },
          {
            delay,
            jobId: `email-${emailJob.id}`,
          }
        );

        // Update job_id in database
        await query('UPDATE email_jobs SET job_id = $1 WHERE id = $2', [
          job.id,
          emailJob.id,
        ]);

        scheduledJobs.push({
          id: emailJob.id,
          recipientEmail,
          scheduledTime: adjustedTime,
        });
      }

      res.json({
        message: `Successfully scheduled ${recipients.length} emails`,
        totalEmails: recipients.length,
        scheduledJobs: scheduledJobs.slice(0, 10), // Return first 10 for preview
      });
    } catch (error: any) {
      console.error('Email scheduling error:', error);
      res.status(500).json({ error: error.message || 'Failed to schedule emails' });
    }
  }
);

/**
 * GET /api/emails/scheduled
 * Get all scheduled emails for the authenticated user with optional filters
 */
router.get('/scheduled', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { status, recipient, startDate, endDate, archived } = req.query;

    let whereConditions = ['user_id = $1'];
    let queryParams: any[] = [userId];
    let paramIndex = 2;

    // Filter by archived status
    // If archived='true', show ALL emails (archived and non-archived)
    // If archived is not provided or 'false', show only non-archived
    if (archived !== 'true') {
      whereConditions.push('archived = FALSE');
    }

    // Filter by status
    if (status) {
      whereConditions.push(`status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex++;
    } else {
      whereConditions.push(`status IN ('scheduled', 'pending')`);
    }

    // Filter by recipient
    if (recipient) {
      whereConditions.push(`recipient_email ILIKE $${paramIndex}`);
      queryParams.push(`%${recipient}%`);
      paramIndex++;
    }

    // Filter by date range
    if (startDate) {
      whereConditions.push(`scheduled_time >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }
    if (endDate) {
      whereConditions.push(`scheduled_time <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    const result = await query(
      `SELECT id, sender_email, recipient_email, subject, body, body_html, scheduled_time, status, archived, starred, attachments, created_at
       FROM email_jobs
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY scheduled_time ASC`,
      queryParams
    );

    res.json({
      emails: result.rows.map((row: any) => ({
        id: row.id,
        sender_email: row.sender_email,
        recipient_email: row.recipient_email,
        subject: row.subject,
        body: row.body,
        body_html: row.body_html,
        scheduled_time: row.scheduled_time,
        status: row.status,
        archived: row.archived,
        starred: row.starred,
        attachments: row.attachments,
        created_at: row.created_at,
      })),
    });
  } catch (error: any) {
    console.error('Fetch scheduled emails error:', error);
    res.status(500).json({ error: 'Failed to fetch scheduled emails' });
  }
});

/**
 * GET /api/emails/sent
 * Get all sent emails for the authenticated user with optional filters
 */
router.get('/sent', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { status, recipient, startDate, endDate, archived } = req.query;

    let whereConditions = ['user_id = $1'];
    let queryParams: any[] = [userId];
    let paramIndex = 2;

    // Filter by archived status
    // If archived='true', show ALL emails (archived and non-archived)
    // If archived is not provided or 'false', show only non-archived
    if (archived !== 'true') {
      whereConditions.push('archived = FALSE');
    }

    // Filter by status
    if (status) {
      whereConditions.push(`status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex++;
    } else {
      whereConditions.push(`status IN ('sent', 'failed')`);
    }

    // Filter by recipient
    if (recipient) {
      whereConditions.push(`recipient_email ILIKE $${paramIndex}`);
      queryParams.push(`%${recipient}%`);
      paramIndex++;
    }

    // Filter by date range
    if (startDate) {
      whereConditions.push(`sent_at >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }
    if (endDate) {
      whereConditions.push(`sent_at <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    const result = await query(
      `SELECT id, sender_email, recipient_email, subject, body, body_html, sent_at, status, error_message, archived, starred, attachments, created_at
       FROM email_jobs
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY sent_at DESC NULLS LAST, created_at DESC`,
      queryParams
    );

    res.json({
      emails: result.rows.map((row: any) => ({
        id: row.id,
        sender_email: row.sender_email,
        recipient_email: row.recipient_email,
        subject: row.subject,
        body: row.body,
        body_html: row.body_html,
        sent_at: row.sent_at,
        status: row.status,
        error_message: row.error_message,
        archived: row.archived,
        starred: row.starred,
        attachments: row.attachments,
        created_at: row.created_at,
      })),
    });
  } catch (error: any) {
    console.error('Fetch sent emails error:', error);
    res.status(500).json({ error: 'Failed to fetch sent emails' });
  }
});

/**
 * PATCH /api/emails/:id/star
 * Star or unstar an email
 */
router.patch('/:id/star', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const emailId = parseInt(req.params.id);
    const { starred } = req.body;

    if (starred === undefined) {
      return res.status(400).json({ error: 'starred field is required' });
    }

    // Verify the email belongs to the user
    const checkResult = await query(
      'SELECT id FROM email_jobs WHERE id = $1 AND user_id = $2',
      [emailId, userId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }

    // Update starred status
    await query(
      'UPDATE email_jobs SET starred = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [starred, emailId]
    );

    res.json({ message: `Email ${starred ? 'starred' : 'unstarred'} successfully`, starred });
  } catch (error: any) {
    console.error('Star email error:', error);
    res.status(500).json({ error: 'Failed to star email' });
  }
});

/**
 * GET /api/emails/starred
 * Get all starred emails for the authenticated user
 */
router.get('/starred', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const result = await query(
      `SELECT id, sender_email, recipient_email, subject, body, body_html, scheduled_time, sent_at, status, archived, starred, attachments, created_at
       FROM email_jobs
       WHERE user_id = $1 AND starred = TRUE
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json({
      emails: result.rows.map((row: any) => ({
        id: row.id,
        sender_email: row.sender_email,
        recipient_email: row.recipient_email,
        subject: row.subject,
        body: row.body,
        body_html: row.body_html,
        scheduled_time: row.scheduled_time,
        sent_at: row.sent_at,
        status: row.status,
        archived: row.archived,
        starred: row.starred,
        attachments: row.attachments,
        created_at: row.created_at,
      })),
    });
  } catch (error: any) {
    console.error('Fetch starred emails error:', error);
    res.status(500).json({ error: 'Failed to fetch starred emails' });
  }
});

/**
 * PATCH /api/emails/:id/archive
 * Archive or unarchive an email
 */
router.patch('/:id/archive', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const emailId = parseInt(req.params.id);
    const { archived } = req.body;

    if (archived === undefined) {
      return res.status(400).json({ error: 'archived field is required' });
    }

    // Verify the email belongs to the user
    const checkResult = await query(
      'SELECT id FROM email_jobs WHERE id = $1 AND user_id = $2',
      [emailId, userId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }

    // Update archived status
    await query(
      'UPDATE email_jobs SET archived = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [archived, emailId]
    );

    res.json({ message: `Email ${archived ? 'archived' : 'unarchived'} successfully` });
  } catch (error: any) {
    console.error('Archive email error:', error);
    res.status(500).json({ error: 'Failed to archive email' });
  }
});

/**
 * GET /api/emails/archived
 * Get all archived emails for the authenticated user
 */
router.get('/archived', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const result = await query(
      `SELECT id, sender_email, recipient_email, subject, body, body_html, scheduled_time, sent_at, status, archived, attachments, created_at
       FROM email_jobs
       WHERE user_id = $1 AND archived = TRUE
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json({
      emails: result.rows.map((row: any) => ({
        id: row.id,
        sender_email: row.sender_email,
        recipient_email: row.recipient_email,
        subject: row.subject,
        body: row.body,
        body_html: row.body_html,
        scheduled_time: row.scheduled_time,
        sent_at: row.sent_at,
        status: row.status,
        archived: row.archived,
        attachments: row.attachments,
        created_at: row.created_at,
      })),
    });
  } catch (error: any) {
    console.error('Fetch archived emails error:', error);
    res.status(500).json({ error: 'Failed to fetch archived emails' });
  }
});

/**
 * DELETE /api/emails/:id
 * Delete an email job
 */
router.delete('/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const emailId = parseInt(req.params.id);

    // Verify the email belongs to the user
    const checkResult = await query(
      'SELECT id FROM email_jobs WHERE id = $1 AND user_id = $2',
      [emailId, userId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }

    // Delete the email
    await query('DELETE FROM email_jobs WHERE id = $1', [emailId]);

    res.json({ message: 'Email deleted successfully' });
  } catch (error: any) {
    console.error('Delete email error:', error);
    res.status(500).json({ error: 'Failed to delete email' });
  }
});

/**
 * GET /api/emails/stats
 * Get email statistics for the user
 */
router.get('/stats', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const result = await query(
      `SELECT 
        COUNT(*) FILTER (WHERE status = 'scheduled') as scheduled_count,
        COUNT(*) FILTER (WHERE status = 'sent') as sent_count,
        COUNT(*) FILTER (WHERE status = 'failed') as failed_count,
        COUNT(*) as total_count
       FROM email_jobs
       WHERE user_id = $1`,
      [userId]
    );

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error('Fetch stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

export default router;
