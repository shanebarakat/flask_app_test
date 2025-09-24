import { Router, Request, Response } from 'express';
import { Database } from '../database/database';
import { authenticateToken } from './auth';

const router = Router();
const db = new Database();

interface AuthRequest extends Request {
  user?: any;
}

// Get all todos with filtering
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user.userId;
    const filters = {
      category_id: req.query.category_id ? parseInt(req.query.category_id as string) : undefined,
      priority: req.query.priority ? parseInt(req.query.priority as string) : undefined,
      completed: req.query.completed ? req.query.completed === 'true' : undefined,
      search: req.query.search as string
    };

    const todos = await db.getTodosByUser(userId, filters);
    res.json(todos);
  } catch (error) {
    console.error('Get todos error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new todo
router.post('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user.userId;
    const { task, description, priority = 2, due_date, category_id, tags } = req.body;

    if (!task || !task.trim()) {
      return res.status(400).json({ error: 'Task is required' });
    }

    const todoData = {
      task: task.trim(),
      description: description?.trim() || null,
      priority: parseInt(priority),
      due_date: due_date || null,
      category_id: category_id || null,
      user_id: userId,
      completed: false
    };

    const todoId = await db.createTodo(todoData);

    // Handle tags if provided
    if (tags && Array.isArray(tags)) {
      // Implementation for tags would go here
      // For now, we'll skip the tag association
    }

    await db.logActivity(userId, 'Todo created', `Created todo: ${task}`);

    res.status(201).json({
      message: 'Todo created successfully',
      todoId
    });
  } catch (error) {
    console.error('Create todo error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update todo
router.put('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const todoId = parseInt(req.params.id);
    const updates = req.body;

    await db.updateTodo(todoId, updates);
    await db.logActivity(req.user.userId, 'Todo updated', `Updated todo ID: ${todoId}`);

    res.json({ message: 'Todo updated successfully' });
  } catch (error) {
    console.error('Update todo error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete todo
router.delete('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const todoId = parseInt(req.params.id);

    await db.deleteTodo(todoId);
    await db.logActivity(req.user.userId, 'Todo deleted', `Deleted todo ID: ${todoId}`);

    res.json({ message: 'Todo deleted successfully' });
  } catch (error) {
    console.error('Delete todo error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export { router as todoRoutes };
