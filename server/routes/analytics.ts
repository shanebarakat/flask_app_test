import { Router, Request, Response } from 'express';
import { Database } from '../database/database';
import { authenticateToken } from './auth';

const router = Router();
const db = new Database();

interface AuthRequest extends Request {
  user?: any;
}

// Get user statistics
router.get('/stats', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const stats = await db.getUserStats(req.user.userId);
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user activity
router.get('/activity', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const limit = parseInt((req.query?.limit as string) || '20');
    const activity = await db.getActivity(req.user.userId, limit);
    res.json(activity);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export { router as analyticsRoutes };
