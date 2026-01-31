import { redisConnection } from '../queue';
import { query } from '../db';
import { addHours, startOfHour, format } from 'date-fns';

const MAX_EMAILS_PER_HOUR = parseInt(
  process.env.MAX_EMAILS_PER_HOUR_PER_SENDER || '200'
);

/**
 * Get the current hour window as a timestamp
 */
const getCurrentHourWindow = (): Date => {
  return startOfHour(new Date());
};

/**
 * Generate Redis key for rate limiting
 */
const getRateLimitKey = (senderEmail: string, hourWindow: Date): string => {
  return `rate_limit:${senderEmail}:${format(hourWindow, 'yyyy-MM-dd-HH')}`;
};

/**
 * Check if sender can send an email in current hour window
 * Returns true if allowed, false if rate limit exceeded
 */
export const checkRateLimit = async (
  senderEmail: string
): Promise<{ allowed: boolean; currentCount: number; limit: number; nextAvailableHour?: Date }> => {
  const hourWindow = getCurrentHourWindow();
  const redisKey = getRateLimitKey(senderEmail, hourWindow);

  try {
    // Get current count from Redis (faster than DB)
    const currentCountStr = await redisConnection.get(redisKey);
    const currentCount = currentCountStr ? parseInt(currentCountStr) : 0;

    if (currentCount >= MAX_EMAILS_PER_HOUR) {
      const nextAvailableHour = addHours(hourWindow, 1);
      return {
        allowed: false,
        currentCount,
        limit: MAX_EMAILS_PER_HOUR,
        nextAvailableHour,
      };
    }

    return {
      allowed: true,
      currentCount,
      limit: MAX_EMAILS_PER_HOUR,
    };
  } catch (error) {
    console.error('Rate limit check error:', error);
    // Fail open - allow the email if Redis is down
    return { allowed: true, currentCount: 0, limit: MAX_EMAILS_PER_HOUR };
  }
};

/**
 * Increment rate limit counter for sender
 * Thread-safe using Redis INCR
 */
export const incrementRateLimit = async (
  senderEmail: string
): Promise<number> => {
  const hourWindow = getCurrentHourWindow();
  const redisKey = getRateLimitKey(senderEmail, hourWindow);

  try {
    // Atomic increment in Redis
    const newCount = await redisConnection.incr(redisKey);

    // Set expiry to 2 hours (current + next hour buffer)
    await redisConnection.expire(redisKey, 7200);

    // Also update database for persistence (async, non-blocking)
    updateDatabaseRateLimit(senderEmail, hourWindow, newCount).catch((err) => {
      console.error('Failed to update DB rate limit:', err);
    });

    return newCount;
  } catch (error) {
    console.error('Rate limit increment error:', error);
    throw error;
  }
};

/**
 * Update database with current rate limit count
 * This persists the data across Redis restarts
 */
const updateDatabaseRateLimit = async (
  senderEmail: string,
  hourWindow: Date,
  count: number
): Promise<void> => {
  try {
    await query(
      `
      INSERT INTO rate_limits (sender_email, hour_window, email_count, updated_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (sender_email, hour_window)
      DO UPDATE SET email_count = $3, updated_at = CURRENT_TIMESTAMP
    `,
      [senderEmail, hourWindow, count]
    );
  } catch (error) {
    console.error('Database rate limit update error:', error);
    throw error;
  }
};

/**
 * Get rate limit status for a sender
 */
export const getRateLimitStatus = async (
  senderEmail: string
): Promise<{ currentCount: number; limit: number; resetTime: Date }> => {
  const hourWindow = getCurrentHourWindow();
  const redisKey = getRateLimitKey(senderEmail, hourWindow);

  const currentCountStr = await redisConnection.get(redisKey);
  const currentCount = currentCountStr ? parseInt(currentCountStr) : 0;

  return {
    currentCount,
    limit: MAX_EMAILS_PER_HOUR,
    resetTime: addHours(hourWindow, 1),
  };
};

/**
 * Calculate next available send time based on rate limiting
 * Returns immediate send time if under limit, or next hour if limit reached
 */
export const getNextAvailableSendTime = async (
  senderEmail: string,
  requestedTime: Date
): Promise<Date> => {
  const requestedHourWindow = startOfHour(requestedTime);
  const redisKey = getRateLimitKey(senderEmail, requestedHourWindow);

  const currentCountStr = await redisConnection.get(redisKey);
  const currentCount = currentCountStr ? parseInt(currentCountStr) : 0;

  if (currentCount >= MAX_EMAILS_PER_HOUR) {
    // Move to next available hour window
    return addHours(requestedHourWindow, 1);
  }

  return requestedTime;
};
