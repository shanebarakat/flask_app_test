import sqlite3 from 'sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

export interface User {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  created_at: string;
  profile_pic?: string;
  theme_preference: string;
}

export interface Todo {
  id: number;
  task: string;
  description?: string;
  completed: boolean;
  priority: number;
  due_date?: string;
  category_id?: number;
  user_id: number;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  color: string;
  user_id: number;
  created_at: string;
}

export interface Tag {
  id: number;
  name: string;
  user_id: number;
  created_at: string;
}

export interface ActivityLog {
  id: number;
  user_id: number;
  action: string;
  details?: string;
  created_at: string;
}

export class Database {
  private db: sqlite3.Database;

  constructor(dbPath?: string) {
    const defaultPath = path.join(__dirname, '../../enhanced_todos.db');
    this.db = new sqlite3.Database(dbPath || defaultPath);
    this.init();
  }

  private init(): void {
    this.db.serialize(() => {
      // Users table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          profile_pic TEXT,
          theme_preference TEXT DEFAULT 'light'
        )
      `);

      // Categories table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          color TEXT DEFAULT '#667eea',
          user_id INTEGER NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Enhanced todos table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS todos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          task TEXT NOT NULL,
          description TEXT,
          completed BOOLEAN DEFAULT FALSE,
          priority INTEGER DEFAULT 2,
          due_date DATE,
          category_id INTEGER,
          user_id INTEGER NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (category_id) REFERENCES categories (id),
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Tags table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          user_id INTEGER NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Todo tags junction table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS todo_tags (
          todo_id INTEGER NOT NULL,
          tag_id INTEGER NOT NULL,
          PRIMARY KEY (todo_id, tag_id),
          FOREIGN KEY (todo_id) REFERENCES todos (id) ON DELETE CASCADE,
          FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
        )
      `);

      // Activity log table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS activity_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          action TEXT NOT NULL,
          details TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);
    });
  }

  // User methods
  async createUser(username: string, email: string, password: string): Promise<number> {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
        [username, email, hashedPassword],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  async getUserByUsername(username: string): Promise<User | null> {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM users WHERE username = ? OR email = ?',
        [username, username],
        (err, row) => {
          if (err) reject(err);
          else resolve(row as User || null);
        }
      );
    });
  }

  async getUserById(id: number): Promise<User | null> {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM users WHERE id = ?',
        [id],
        (err, row) => {
          if (err) reject(err);
          else resolve(row as User || null);
        }
      );
    });
  }

  // Todo methods
  async createTodo(todo: Omit<Todo, 'id' | 'created_at' | 'updated_at'>): Promise<number> {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO todos (task, description, priority, due_date, category_id, user_id, completed)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [todo.task, todo.description, todo.priority, todo.due_date, todo.category_id, todo.user_id, todo.completed],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  async getTodosByUser(userId: number, filters?: any): Promise<Todo[]> {
    let query = `
      SELECT t.*, c.name as category_name, c.color as category_color,
             GROUP_CONCAT(tag.name) as tags
      FROM todos t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN todo_tags tt ON t.id = tt.todo_id
      LEFT JOIN tags tag ON tt.tag_id = tag.id
      WHERE t.user_id = ?
    `;
    
    const params: any[] = [userId];

    if (filters?.category_id) {
      query += ' AND t.category_id = ?';
      params.push(filters.category_id);
    }

    if (filters?.priority !== undefined) {
      query += ' AND t.priority = ?';
      params.push(filters.priority);
    }

    if (filters?.completed !== undefined) {
      query += ' AND t.completed = ?';
      params.push(filters.completed);
    }

    if (filters?.search) {
      query += ' AND (t.task LIKE ? OR t.description LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm);
    }

    query += ' GROUP BY t.id ORDER BY t.created_at DESC';

    return new Promise((resolve, reject) => {
      this.db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows as Todo[]);
      });
    });
  }

  async updateTodo(id: number, updates: Partial<Todo>): Promise<void> {
    const fields = Object.keys(updates).filter(key => key !== 'id');
    const values = fields.map(key => (updates as any)[key]);
    
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE todos SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [...values, id],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  async deleteTodo(id: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run('DELETE FROM todos WHERE id = ?', [id], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  // Category methods
  async createCategory(name: string, color: string, userId: number): Promise<number> {
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO categories (name, color, user_id) VALUES (?, ?, ?)',
        [name, color, userId],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  async getCategoriesByUser(userId: number): Promise<Category[]> {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM categories WHERE user_id = ? ORDER BY name',
        [userId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows as Category[]);
        }
      );
    });
  }

  // Analytics methods
  async getUserStats(userId: number): Promise<any> {
    return new Promise((resolve, reject) => {
      const queries = [
        'SELECT COUNT(*) as total FROM todos WHERE user_id = ?',
        'SELECT COUNT(*) as completed FROM todos WHERE user_id = ? AND completed = 1',
        'SELECT COUNT(*) as overdue FROM todos WHERE user_id = ? AND completed = 0 AND due_date < date("now")',
        `SELECT priority, COUNT(*) as count FROM todos 
         WHERE user_id = ? AND completed = 0 
         GROUP BY priority`,
        `SELECT c.name, c.color, COUNT(t.id) as count 
         FROM categories c
         LEFT JOIN todos t ON c.id = t.category_id AND t.user_id = ?
         WHERE c.user_id = ?
         GROUP BY c.id, c.name, c.color`
      ];

      let results: any = {};
      let completed = 0;

      // Total todos
      this.db.get(queries[0], [userId], (err, row: any) => {
        if (err) return reject(err);
        results.total_todos = row.total;
        completed++;
        if (completed === 3) finish();
      });

      // Completed todos
      this.db.get(queries[1], [userId], (err, row: any) => {
        if (err) return reject(err);
        results.completed_todos = row.completed;
        completed++;
        if (completed === 3) finish();
      });

      // Overdue todos
      this.db.get(queries[2], [userId], (err, row: any) => {
        if (err) return reject(err);
        results.overdue_todos = row.overdue;
        completed++;
        if (completed === 3) finish();
      });

      function finish() {
        results.pending_todos = results.total_todos - results.completed_todos;
        results.completion_rate = results.total_todos > 0 
          ? Math.round((results.completed_todos / results.total_todos) * 100) 
          : 0;
        resolve(results);
      }
    });
  }

  // Activity logging
  async logActivity(userId: number, action: string, details?: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO activity_log (user_id, action, details) VALUES (?, ?, ?)',
        [userId, action, details],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  async getActivity(userId: number, limit: number = 20): Promise<ActivityLog[]> {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM activity_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
        [userId, limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows as ActivityLog[]);
        }
      );
    });
  }

  close(): void {
    this.db.close();
  }
}
