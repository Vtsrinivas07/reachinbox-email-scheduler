export interface User {
  id: number;
  google_id: string;
  email: string;
  name?: string;
  avatar_url?: string;
  created_at: Date;
  updated_at: Date;
}

export interface Attachment {
  filename: string;
  contentType: string;
  size: number;
  data: string; // Base64 encoded
}

export interface EmailJob {
  id: number;
  user_id: number;
  sender_email: string;
  recipient_email: string;
  subject: string;
  body: string;
  body_html?: string;
  scheduled_time: Date;
  sent_at?: Date;
  status: 'scheduled' | 'sent' | 'failed' | 'pending';
  error_message?: string;
  job_id?: string;
  archived?: boolean;
  starred?: boolean;
  attachments?: Attachment[];
  created_at: Date;
  updated_at: Date;
}

export interface RateLimit {
  id: number;
  sender_email: string;
  hour_window: Date;
  email_count: number;
  created_at: Date;
  updated_at: Date;
}
