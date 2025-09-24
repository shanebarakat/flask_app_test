from flask import Flask, render_template, request, jsonify, session, flash, redirect, url_for
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import sqlite3
import os
from datetime import datetime, timedelta
import secrets
import json

app = Flask(__name__)
app.secret_key = secrets.token_hex(16)  # Generate a secure secret key

# Configuration
UPLOAD_FOLDER = 'static/uploads'
ALLOWED_EXTENSIONS = {'txt', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'doc', 'docx'}
DATABASE = 'enhanced_todos.db'

# Ensure upload directory exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    """Check if file extension is allowed."""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def init_db():
    """Initialize the enhanced database with multiple tables."""
    with sqlite3.connect(DATABASE) as conn:
        # Users table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                profile_pic TEXT,
                theme_preference TEXT DEFAULT 'light'
            )
        ''')
        
        # Categories table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                color TEXT DEFAULT '#667eea',
                user_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        ''')
        
        # Enhanced todos table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS todos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task TEXT NOT NULL,
                description TEXT,
                completed BOOLEAN DEFAULT FALSE,
                priority INTEGER DEFAULT 2,
                due_date DATE,
                category_id INTEGER,
                user_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (category_id) REFERENCES categories (id),
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        ''')
        
        # Todo attachments table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS todo_attachments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                todo_id INTEGER NOT NULL,
                filename TEXT NOT NULL,
                original_filename TEXT NOT NULL,
                file_path TEXT NOT NULL,
                file_size INTEGER,
                uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (todo_id) REFERENCES todos (id) ON DELETE CASCADE
            )
        ''')
        
        # Activity log table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS activity_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                action TEXT NOT NULL,
                details TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        ''')
        
        # Tags table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS tags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        ''')
        
        # Todo tags junction table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS todo_tags (
                todo_id INTEGER NOT NULL,
                tag_id INTEGER NOT NULL,
                PRIMARY KEY (todo_id, tag_id),
                FOREIGN KEY (todo_id) REFERENCES todos (id) ON DELETE CASCADE,
                FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
            )
        ''')
        
        conn.commit()

def get_db_connection():
    """Get a database connection."""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def log_activity(user_id, action, details=None):
    """Log user activity."""
    conn = get_db_connection()
    conn.execute('INSERT INTO activity_log (user_id, action, details) VALUES (?, ?, ?)',
                (user_id, action, details))
    conn.commit()
    conn.close()

def require_login(f):
    """Decorator to require login for routes."""
    from functools import wraps
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function

# Authentication Routes
@app.route('/register', methods=['GET', 'POST'])
def register():
    """User registration."""
    if request.method == 'GET':
        return render_template('auth/register.html')
    
    data = request.get_json()
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    
    if not all([username, email, password]):
        return jsonify({'error': 'All fields are required'}), 400
    
    conn = get_db_connection()
    
    # Check if user already exists
    existing_user = conn.execute('SELECT id FROM users WHERE username = ? OR email = ?',
                                (username, email)).fetchone()
    if existing_user:
        conn.close()
        return jsonify({'error': 'Username or email already exists'}), 409
    
    # Create new user
    password_hash = generate_password_hash(password)
    cursor = conn.execute('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
                         (username, email, password_hash))
    user_id = cursor.lastrowid
    
    # Create default categories
    default_categories = [
        ('Personal', '#667eea'),
        ('Work', '#28a745'),
        ('Shopping', '#ffc107'),
        ('Health', '#dc3545')
    ]
    
    for cat_name, cat_color in default_categories:
        conn.execute('INSERT INTO categories (name, color, user_id) VALUES (?, ?, ?)',
                    (cat_name, cat_color, user_id))
    
    conn.commit()
    conn.close()
    
    log_activity(user_id, 'User registered')
    
    return jsonify({'message': 'Registration successful', 'user_id': user_id}), 201

@app.route('/login', methods=['GET', 'POST'])
def login():
    """User login."""
    if request.method == 'GET':
        return render_template('auth/login.html')
    
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    if not all([username, password]):
        return jsonify({'error': 'Username and password are required'}), 400
    
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE username = ? OR email = ?',
                       (username, username)).fetchone()
    conn.close()
    
    if user and check_password_hash(user['password_hash'], password):
        session['user_id'] = user['id']
        session['username'] = user['username']
        log_activity(user['id'], 'User logged in')
        return jsonify({'message': 'Login successful', 'user': {
            'id': user['id'],
            'username': user['username'],
            'email': user['email']
        }})
    else:
        return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/logout', methods=['POST'])
def logout():
    """User logout."""
    if 'user_id' in session:
        log_activity(session['user_id'], 'User logged out')
    session.clear()
    return jsonify({'message': 'Logged out successfully'})

# Main Routes
@app.route('/')
def index():
    """Main dashboard."""
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return render_template('dashboard.html')

@app.route('/profile')
def profile():
    """User profile page."""
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return render_template('profile.html')

@app.route('/analytics')
def analytics():
    """Analytics dashboard."""
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return render_template('analytics.html')

# API Routes
@app.route('/api/todos', methods=['GET'])
@require_login
def get_todos():
    """Get all todos for the current user with filtering and search."""
    user_id = session['user_id']
    
    # Get query parameters
    category_id = request.args.get('category_id', type=int)
    priority = request.args.get('priority', type=int)
    completed = request.args.get('completed')
    search = request.args.get('search', '').strip()
    sort_by = request.args.get('sort_by', 'created_at')
    order = request.args.get('order', 'DESC')
    
    conn = get_db_connection()
    
    # Build query
    query = '''
        SELECT t.*, c.name as category_name, c.color as category_color,
               GROUP_CONCAT(tag.name) as tags
        FROM todos t
        LEFT JOIN categories c ON t.category_id = c.id
        LEFT JOIN todo_tags tt ON t.id = tt.todo_id
        LEFT JOIN tags tag ON tt.tag_id = tag.id
        WHERE t.user_id = ?
    '''
    params = [user_id]
    
    # Add filters
    if category_id:
        query += ' AND t.category_id = ?'
        params.append(category_id)
    
    if priority is not None:
        query += ' AND t.priority = ?'
        params.append(priority)
    
    if completed is not None:
        completed_bool = completed.lower() == 'true'
        query += ' AND t.completed = ?'
        params.append(completed_bool)
    
    if search:
        query += ' AND (t.task LIKE ? OR t.description LIKE ?)'
        search_param = f'%{search}%'
        params.extend([search_param, search_param])
    
    query += f' GROUP BY t.id ORDER BY t.{sort_by} {order}'
    
    todos = conn.execute(query, params).fetchall()
    conn.close()
    
    return jsonify([{
        'id': todo['id'],
        'task': todo['task'],
        'description': todo['description'],
        'completed': bool(todo['completed']),
        'priority': todo['priority'],
        'due_date': todo['due_date'],
        'category': {
            'id': todo['category_id'],
            'name': todo['category_name'],
            'color': todo['category_color']
        } if todo['category_id'] else None,
        'tags': todo['tags'].split(',') if todo['tags'] else [],
        'created_at': todo['created_at'],
        'updated_at': todo['updated_at']
    } for todo in todos])

@app.route('/api/todos', methods=['POST'])
@require_login
def add_todo():
    """Add a new todo."""
    user_id = session['user_id']
    data = request.get_json()
    
    task = data.get('task', '').strip()
    if not task:
        return jsonify({'error': 'Task is required'}), 400
    
    description = data.get('description', '').strip()
    priority = data.get('priority', 2)
    due_date = data.get('due_date')
    category_id = data.get('category_id')
    tags = data.get('tags', [])
    
    conn = get_db_connection()
    
    # Insert todo
    cursor = conn.execute('''
        INSERT INTO todos (task, description, priority, due_date, category_id, user_id)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (task, description, priority, due_date, category_id, user_id))
    
    todo_id = cursor.lastrowid
    
    # Add tags
    for tag_name in tags:
        tag_name = tag_name.strip()
        if tag_name:
            # Get or create tag
            tag = conn.execute('SELECT id FROM tags WHERE name = ? AND user_id = ?',
                             (tag_name, user_id)).fetchone()
            if not tag:
                cursor = conn.execute('INSERT INTO tags (name, user_id) VALUES (?, ?)',
                                    (tag_name, user_id))
                tag_id = cursor.lastrowid
            else:
                tag_id = tag['id']
            
            # Link tag to todo
            conn.execute('INSERT OR IGNORE INTO todo_tags (todo_id, tag_id) VALUES (?, ?)',
                        (todo_id, tag_id))
    
    conn.commit()
    conn.close()
    
    log_activity(user_id, 'Todo created', f'Created todo: {task}')
    
    return jsonify({'message': 'Todo added successfully', 'todo_id': todo_id}), 201

@app.route('/api/categories', methods=['GET'])
@require_login
def get_categories():
    """Get all categories for the current user."""
    user_id = session['user_id']
    conn = get_db_connection()
    categories = conn.execute('SELECT * FROM categories WHERE user_id = ? ORDER BY name',
                             (user_id,)).fetchall()
    conn.close()
    
    return jsonify([{
        'id': cat['id'],
        'name': cat['name'],
        'color': cat['color'],
        'created_at': cat['created_at']
    } for cat in categories])

@app.route('/api/categories', methods=['POST'])
@require_login
def add_category():
    """Add a new category."""
    user_id = session['user_id']
    data = request.get_json()
    
    name = data.get('name', '').strip()
    color = data.get('color', '#667eea')
    
    if not name:
        return jsonify({'error': 'Category name is required'}), 400
    
    conn = get_db_connection()
    cursor = conn.execute('INSERT INTO categories (name, color, user_id) VALUES (?, ?, ?)',
                         (name, color, user_id))
    conn.commit()
    conn.close()
    
    log_activity(user_id, 'Category created', f'Created category: {name}')
    
    return jsonify({'message': 'Category added successfully', 'category_id': cursor.lastrowid}), 201

@app.route('/api/stats', methods=['GET'])
@require_login
def get_stats():
    """Get comprehensive statistics for the current user."""
    user_id = session['user_id']
    conn = get_db_connection()
    
    # Basic stats
    total_todos = conn.execute('SELECT COUNT(*) as count FROM todos WHERE user_id = ?',
                              (user_id,)).fetchone()['count']
    
    completed_todos = conn.execute('SELECT COUNT(*) as count FROM todos WHERE user_id = ? AND completed = 1',
                                  (user_id,)).fetchone()['count']
    
    overdue_todos = conn.execute('''
        SELECT COUNT(*) as count FROM todos 
        WHERE user_id = ? AND completed = 0 AND due_date < date('now')
    ''', (user_id,)).fetchone()['count']
    
    # Priority breakdown
    priority_stats = conn.execute('''
        SELECT priority, COUNT(*) as count FROM todos 
        WHERE user_id = ? AND completed = 0
        GROUP BY priority
    ''', (user_id,)).fetchall()
    
    # Category breakdown
    category_stats = conn.execute('''
        SELECT c.name, c.color, COUNT(t.id) as count FROM categories c
        LEFT JOIN todos t ON c.id = t.category_id AND t.user_id = ?
        WHERE c.user_id = ?
        GROUP BY c.id, c.name, c.color
    ''', (user_id, user_id)).fetchall()
    
    # Completion trend (last 7 days)
    completion_trend = conn.execute('''
        SELECT date(updated_at) as date, COUNT(*) as completed
        FROM todos 
        WHERE user_id = ? AND completed = 1 
        AND updated_at >= date('now', '-7 days')
        GROUP BY date(updated_at)
        ORDER BY date(updated_at)
    ''', (user_id,)).fetchall()
    
    conn.close()
    
    return jsonify({
        'total_todos': total_todos,
        'completed_todos': completed_todos,
        'pending_todos': total_todos - completed_todos,
        'overdue_todos': overdue_todos,
        'completion_rate': round((completed_todos / total_todos * 100) if total_todos > 0 else 0, 1),
        'priority_breakdown': [{'priority': p['priority'], 'count': p['count']} for p in priority_stats],
        'category_breakdown': [{'name': c['name'], 'color': c['color'], 'count': c['count']} for c in category_stats],
        'completion_trend': [{'date': c['date'], 'completed': c['completed']} for c in completion_trend]
    })

@app.route('/api/activity', methods=['GET'])
@require_login
def get_activity():
    """Get recent activity for the current user."""
    user_id = session['user_id']
    limit = request.args.get('limit', 20, type=int)
    
    conn = get_db_connection()
    activities = conn.execute('''
        SELECT * FROM activity_log 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT ?
    ''', (user_id, limit)).fetchall()
    conn.close()
    
    return jsonify([{
        'id': activity['id'],
        'action': activity['action'],
        'details': activity['details'],
        'created_at': activity['created_at']
    } for activity in activities])

@app.route('/api/search', methods=['GET'])
@require_login
def search():
    """Advanced search functionality."""
    user_id = session['user_id']
    query = request.args.get('q', '').strip()
    
    if not query:
        return jsonify({'results': []})
    
    conn = get_db_connection()
    
    # Search todos
    todos = conn.execute('''
        SELECT t.*, c.name as category_name, c.color as category_color
        FROM todos t
        LEFT JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = ? AND (t.task LIKE ? OR t.description LIKE ?)
        ORDER BY 
            CASE WHEN t.task LIKE ? THEN 1 ELSE 2 END,
            t.created_at DESC
        LIMIT 10
    ''', (user_id, f'%{query}%', f'%{query}%', f'{query}%')).fetchall()
    
    # Search categories
    categories = conn.execute('''
        SELECT * FROM categories
        WHERE user_id = ? AND name LIKE ?
        ORDER BY name
        LIMIT 5
    ''', (user_id, f'%{query}%')).fetchall()
    
    # Search tags
    tags = conn.execute('''
        SELECT * FROM tags
        WHERE user_id = ? AND name LIKE ?
        ORDER BY name
        LIMIT 5
    ''', (user_id, f'%{query}%')).fetchall()
    
    conn.close()
    
    return jsonify({
        'query': query,
        'results': {
            'todos': [{
                'id': todo['id'],
                'task': todo['task'],
                'description': todo['description'],
                'completed': bool(todo['completed']),
                'category': {
                    'name': todo['category_name'],
                    'color': todo['category_color']
                } if todo['category_name'] else None
            } for todo in todos],
            'categories': [{'id': cat['id'], 'name': cat['name'], 'color': cat['color']} for cat in categories],
            'tags': [{'id': tag['id'], 'name': tag['name']} for tag in tags]
        }
    })

if __name__ == '__main__':
    # Initialize database
    init_db()
    
    # Run the app
    app.run(debug=True, host='0.0.0.0', port=5000)
