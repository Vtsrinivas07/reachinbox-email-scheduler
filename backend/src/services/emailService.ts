import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

// Create reusable transporter using Ethereal Email
let transporter: nodemailer.Transporter;

const initializeTransporter = async () => {
  // If SMTP credentials are not provided, create a test account
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('📧 Creating test email account...');
    const testAccount = await nodemailer.createTestAccount();
    console.log('✅ Test email account created:');
    console.log('   User:', testAccount.user);
    console.log('   Pass:', testAccount.pass);
    console.log('   Preview URL: https://ethereal.email');
    
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
  } else {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.ethereal.email',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });
  }
};

// Initialize transporter
initializeTransporter();

export interface EmailData {
  from: string;
  to: string;
  subject: string;
  body: string;
}

export const sendEmail = async (emailData: EmailData): Promise<any> => {
  try {
    // Ensure transporter is initialized
    if (!transporter) {
      await initializeTransporter();
    }
    
    const info = await transporter.sendMail({
      from: emailData.from,
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.body,
      text: emailData.body.replace(/<[^>]*>/g, ''), // Strip HTML for text version
    });

    console.log('✅ Email sent:', {
      messageId: info.messageId,
      to: emailData.to,
      previewURL: nodemailer.getTestMessageUrl(info),
    });

    return {
      messageId: info.messageId,
      previewURL: nodemailer.getTestMessageUrl(info),
    };
  } catch (error) {
    console.error('❌ Email sending failed:', error);
    throw error;
  }
};

// Verify SMTP connection on startup
export const verifyEmailConnection = async (): Promise<boolean> => {
  try {
    // Ensure transporter is initialized
    if (!transporter) {
      await initializeTransporter();
    }
    await transporter.verify();
    console.log('✅ SMTP connection verified');
    return true;
  } catch (error) {
    console.error('❌ SMTP connection failed:', error);
    // Don't fail startup if SMTP is down
    console.log('⚠️  Continuing without SMTP verification...');
    return false;
  }
};
