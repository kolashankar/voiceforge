import { Request, Response, NextFunction } from 'express';
import { storage } from '../storage';

export interface AdminRequest extends Request {
  user?: any;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
}

export const requireAdmin = async (req: AdminRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Check if user has admin role
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    req.isAdmin = true;
    req.isSuperAdmin = req.user.role === 'super_admin';
    next();
  } catch (error) {
    console.error('Admin auth error:', error);
    res.status(500).json({ error: 'Authentication error' });
  }
};

export const requireSuperAdmin = async (req: AdminRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Super admin access required' });
    }

    req.isSuperAdmin = true;
    next();
  } catch (error) {
    console.error('Super admin auth error:', error);
    res.status(500).json({ error: 'Authentication error' });
  }
};

export const logAdminAction = async (
  adminUserId: string,
  action: string,
  targetType: string,
  targetId?: string,
  details?: any,
  req?: Request
) => {
  try {
    await storage.createAdminAuditLog({
      adminUserId,
      action,
      targetType,
      targetId,
      details,
      ipAddress: req?.ip || req?.connection?.remoteAddress,
      userAgent: req?.get('User-Agent')
    });
  } catch (error) {
    console.error('Failed to log admin action:', error);
  }
};