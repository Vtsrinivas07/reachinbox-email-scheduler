import { pool } from './index';

const createTables = async () => {
  console.log('Running database migrations...');

  try {
    // Users table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        google_id VARCHAR(255) UNIQUE,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255),
        name VARCHAR(255),
        avatar_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Email jobs table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_jobs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        sender_email VARCHAR(255) NOT NULL,
        recipient_email VARCHAR(255) NOT NULL,
        subject VARCHAR(500) NOT NULL,
        body TEXT NOT NULL,
        body_html TEXT,
        scheduled_time TIMESTAMP NOT NULL,
        sent_at TIMESTAMP,
        status VARCHAR(50) DEFAULT 'scheduled',
        error_message TEXT,
        job_id VARCHAR(255) UNIQUE,
        archived BOOLEAN DEFAULT FALSE,
        attachments JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Check and add new columns if they don't exist (for existing databases)
    await pool.query(`
      DO $$ 
      BEGIN
        -- Make google_id nullable for email/password users
        ALTER TABLE users ALTER COLUMN google_id DROP NOT NULL;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name='users' AND column_name='password') THEN
          ALTER TABLE users ADD COLUMN password VARCHAR(255);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name='users' AND column_name='google_id') THEN
          ALTER TABLE users ADD COLUMN google_id VARCHAR(255) UNIQUE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name='email_jobs' AND column_name='body_html') THEN
          ALTER TABLE email_jobs ADD COLUMN body_html TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name='email_jobs' AND column_name='archived') THEN
          ALTER TABLE email_jobs ADD COLUMN archived BOOLEAN DEFAULT FALSE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name='email_jobs' AND column_name='attachments') THEN
          ALTER TABLE email_jobs ADD COLUMN attachments JSONB;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name='email_jobs' AND column_name='starred') THEN
          ALTER TABLE email_jobs ADD COLUMN starred BOOLEAN DEFAULT FALSE;
        END IF;
      EXCEPTION
        WHEN OTHERS THEN
          -- Ignore errors if constraint doesn't exist
          NULL;
      END $$;
    `);

    // Create indexes for better query performance
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_email_jobs_user_id ON email_jobs(user_id);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_status ON email_jobs(status);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_scheduled_time ON email_jobs(scheduled_time);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_sender_email ON email_jobs(sender_email);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_job_id ON email_jobs(job_id);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_archived ON email_jobs(archived);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_recipient_email ON email_jobs(recipient_email);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_sent_at ON email_jobs(sent_at);
      CREATE INDEX IF NOT EXISTS idx_email_jobs_starred ON email_jobs(starred);
    `);

    // Rate limit tracking table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rate_limits (
        id SERIAL PRIMARY KEY,
        sender_email VARCHAR(255) NOT NULL,
        hour_window TIMESTAMP NOT NULL,
        email_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(sender_email, hour_window)
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_rate_limits_sender_hour ON rate_limits(sender_email, hour_window);
    `);

    console.log('✅ Database migrations completed successfully');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }
};

// Run migrations if this file is executed directly
if (require.main === module) {
  createTables()
    .then(() => {
      console.log('Migration script completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration script failed:', error);
      process.exit(1);
    });
}

export default createTables;
