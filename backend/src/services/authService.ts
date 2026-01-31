import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import bcrypt from 'bcrypt';
import { query } from '../db';
import { User } from '../types/models';
import dotenv from 'dotenv';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const SALT_ROUNDS = 10;

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

export interface TokenPayload {
  userId: number;
  email: string;
}

/**
 * Verify Google OAuth token and get user info
 */
export const verifyGoogleToken = async (
  token: string
): Promise<{
  googleId: string;
  email: string;
  name?: string;
  picture?: string;
}> => {
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload) {
      throw new Error('Invalid token payload');
    }

    return {
      googleId: payload.sub,
      email: payload.email!,
      name: payload.name,
      picture: payload.picture,
    };
  } catch (error) {
    console.error('Google token verification failed:', error);
    throw new Error('Invalid Google token');
  }
};

/**
 * Find or create user from Google OAuth data
 */
export const findOrCreateUser = async (googleData: {
  googleId: string;
  email: string;
  name?: string;
  picture?: string;
}): Promise<User> => {
  try {
    // Check if user exists
    const result = await query('SELECT * FROM users WHERE google_id = $1', [
      googleData.googleId,
    ]);

    if (result.rows.length > 0) {
      // Update user info
      const updateResult = await query(
        `UPDATE users 
         SET name = $1, avatar_url = $2, updated_at = CURRENT_TIMESTAMP 
         WHERE google_id = $3 
         RETURNING *`,
        [googleData.name, googleData.picture, googleData.googleId]
      );
      return updateResult.rows[0];
    }

    // Create new user
    const insertResult = await query(
      `INSERT INTO users (google_id, email, name, avatar_url) 
       VALUES ($1, $2, $3, $4) 
       RETURNING *`,
      [googleData.googleId, googleData.email, googleData.name, googleData.picture]
    );

    return insertResult.rows[0];
  } catch (error) {
    console.error('User creation/update failed:', error);
    throw error;
  }
};

/**
 * Generate JWT token for user
 */
export const generateToken = (user: User): string => {
  const payload: TokenPayload = {
    userId: user.id,
    email: user.email,
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
};

/**
 * Verify JWT token
 */
export const verifyToken = (token: string): TokenPayload => {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
};

/**
 * Get user by ID
 */
export const getUserById = async (userId: number): Promise<User | null> => {
  const result = await query('SELECT * FROM users WHERE id = $1', [userId]);
  return result.rows.length > 0 ? result.rows[0] : null;
};

/**
 * Register a new user with email and password
 */
export const registerUser = async (
  email: string,
  password: string,
  name?: string
): Promise<User> => {
  try {
    // Check if user already exists
    const existingUser = await query('SELECT * FROM users WHERE email = $1', [email]);
    
    if (existingUser.rows.length > 0) {
      throw new Error('User with this email already exists');
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    // Create new user
    const result = await query(
      `INSERT INTO users (email, password, name) 
       VALUES ($1, $2, $3) 
       RETURNING *`,
      [email, hashedPassword, name || null]
    );

    return result.rows[0];
  } catch (error) {
    console.error('User registration failed:', error);
    throw error;
  }
};

/**
 * Login user with email and password
 */
export const loginUser = async (
  email: string,
  password: string
): Promise<User> => {
  try {
    // Find user by email
    const result = await query('SELECT * FROM users WHERE email = $1', [email]);
    
    if (result.rows.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = result.rows[0];

    // Check if user has a password (not OAuth-only user)
    if (!user.password) {
      throw new Error('This account uses Google login. Please sign in with Google.');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    
    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    return user;
  } catch (error) {
    console.error('User login failed:', error);
    throw error;
  }
};
