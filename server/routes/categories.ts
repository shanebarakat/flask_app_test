import { Router, Request, Response } from 'express';
import { Database } from '../database/database';
import { authenticateToken } from './auth';

const router = Router();
const db = new Database();

interface AuthRequest extends Request {
  user?: any;
}

// Get user categories
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const categories = await db.getCategoriesByUser(req.user.userId);
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create category
router.post('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { name, color = '#667eea' } = req.body;
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const categoryId = await db.createCategory(name.trim(), color, req.user.userId);
    await db.logActivity(req.user.userId, 'Category created', `Created category: ${name}`);

    res.status(201).json({
      message: 'Category created successfully',
      categoryId
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export { router as categoryRoutes };
