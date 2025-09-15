import { Request, Response, NextFunction } from 'express';
import admin from 'firebase-admin';
import type { User } from '@shared/schema';
import { storage } from '../../../storage';

// Initialize Firebase Admin (only if environment variables are available)
if (!admin.apps.length && process.env.VITE_FIREBASE_PROJECT_ID) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      }),
    });
    console.log('Firebase Admin initialized successfully');
  } catch (error) {
    console.warn('Firebase Admin initialization failed:', error);
  }
}

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

// Helper function to verify token directly
export async function verifyFirebaseToken(token: string) {
  if (!admin.apps.length) {
    throw new Error('Firebase not initialized');
  }
  return await admin.auth().verifyIdToken(token);
}

export async function validateFirebaseToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = req.headers.authorization?.split('Bearer ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decodedToken = await verifyFirebaseToken(token);
    const user = await storage.getUserByFirebaseUid(decodedToken.uid);
    
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Token validation error:', error);
    res.status(401).json({ error: 'Invalid token' });
  }
}
