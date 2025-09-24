# Utility Functions and Helpers
import sqlite3
import secrets
import string
from datetime import datetime, timedelta
from functools import wraps
from flask import session, jsonify, request
import re

def generate_secure_token(length=32):
    """Generate a secure random token."""
    alphabet = string.ascii_letters + string.digits
    return ''.join(secrets.choice(alphabet) for _ in range(length))

def validate_email(email):
    """Validate email format."""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

def validate_password(password):
    """Validate password strength."""
    if len(password) < 6:
        return False, "Password must be at least 6 characters long"
    
    if not re.search(r'[A-Za-z]', password):
        return False, "Password must contain at least one letter"
    
    if not re.search(r'[0-9]', password):
        return False, "Password should contain at least one number"
    
    return True, "Password is valid"

def sanitize_filename(filename):
    """Sanitize filename for safe storage."""
    # Remove any path components
    filename = filename.split('/')[-1].split('\\')[-1]
    
    # Remove or replace dangerous characters
    filename = re.sub(r'[^\w\-_\.]', '_', filename)
    
    # Limit length
    name, ext = filename.rsplit('.', 1) if '.' in filename else (filename, '')
    name = name[:50]  # Limit name part to 50 chars
    
    return f"{name}.{ext}" if ext else name

def format_file_size(size_bytes):
    """Format file size in human readable format."""
    if size_bytes == 0:
        return "0 B"
    
    size_names = ["B", "KB", "MB", "GB"]
    i = 0
    while size_bytes >= 1024 and i < len(size_names) - 1:
        size_bytes /= 1024.0
        i += 1
    
    return f"{size_bytes:.1f} {size_names[i]}"

def calculate_streak(completion_dates):
    """Calculate current completion streak."""
    if not completion_dates:
        return 0
    
    # Sort dates in descending order
    dates = sorted([datetime.strptime(date, '%Y-%m-%d').date() for date in completion_dates], reverse=True)
    
    streak = 0
    current_date = datetime.now().date()
    
    # Check if there's activity today or yesterday
    if dates[0] == current_date:
        streak = 1
        check_date = current_date - timedelta(days=1)
    elif dates[0] == current_date - timedelta(days=1):
        streak = 1
        check_date = dates[0] - timedelta(days=1)
    else:
        return 0
    
    # Count consecutive days
    for date in dates[1:]:
        if date == check_date:
            streak += 1
            check_date -= timedelta(days=1)
        else:
            break
    
    return streak

def get_productivity_insights(stats):
    """Generate productivity insights based on stats."""
    insights = []
    
    completion_rate = stats.get('completion_rate', 0)
    total_todos = stats.get('total_todos', 0)
    overdue_todos = stats.get('overdue_todos', 0)
    
    # Completion rate insights
    if completion_rate >= 80:
        insights.append({
            'type': 'success',
            'icon': 'fa-trophy',
            'title': 'Excellent Progress!',
            'message': f'You have a {completion_rate}% completion rate. Keep up the great work!'
        })
    elif completion_rate >= 60:
        insights.append({
            'type': 'info',
            'icon': 'fa-thumbs-up',
            'title': 'Good Progress',
            'message': f'You\'re doing well with a {completion_rate}% completion rate. Try to push it higher!'
        })
    else:
        insights.append({
            'type': 'warning',
            'icon': 'fa-exclamation-circle',
            'title': 'Room for Improvement',
            'message': f'Your completion rate is {completion_rate}%. Consider breaking down larger tasks.'
        })
    
    # Overdue tasks insights
    if overdue_todos > 0:
        insights.append({
            'type': 'warning',
            'icon': 'fa-clock',
            'title': 'Overdue Tasks',
            'message': f'You have {overdue_todos} overdue task(s). Consider reviewing your deadlines.'
        })
    
    # Productivity tips
    if total_todos == 0:
        insights.append({
            'type': 'info',
            'icon': 'fa-lightbulb',
            'title': 'Get Started',
            'message': 'Create your first task to begin tracking your productivity!'
        })
    elif completion_rate < 50 and total_todos > 10:
        insights.append({
            'type': 'info',
            'icon': 'fa-lightbulb',
            'title': 'Productivity Tip',
            'message': 'Try focusing on 3-5 high-priority tasks per day for better results.'
        })
    
    return insights

def get_priority_color(priority):
    """Get color code for priority level."""
    colors = {
        1: '#dc3545',  # High - Red
        2: '#ffc107',  # Medium - Yellow
        3: '#17a2b8'   # Low - Blue
    }
    return colors.get(priority, '#6c757d')

def get_priority_label(priority):
    """Get label for priority level."""
    labels = {
        1: 'High',
        2: 'Medium', 
        3: 'Low'
    }
    return labels.get(priority, 'Unknown')

def require_auth(f):
    """Decorator to require authentication."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            if request.is_json:
                return jsonify({'error': 'Authentication required'}), 401
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function

def admin_required(f):
    """Decorator to require admin privileges."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        
        # In a real app, you'd check if user is admin
        # For now, we'll assume all users are admins
        return f(*args, **kwargs)
    return decorated_function

def rate_limit(max_requests_per_minute=60):
    """Simple rate limiting decorator."""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            # In a real app, you'd implement proper rate limiting
            # This is a placeholder for demonstration
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def validate_todo_data(data):
    """Validate todo data."""
    errors = []
    
    if not data.get('task') or not data['task'].strip():
        errors.append('Task title is required')
    elif len(data['task'].strip()) > 200:
        errors.append('Task title must be less than 200 characters')
    
    if data.get('description') and len(data['description']) > 1000:
        errors.append('Description must be less than 1000 characters')
    
    if data.get('priority') and data['priority'] not in [1, 2, 3]:
        errors.append('Priority must be 1 (High), 2 (Medium), or 3 (Low)')
    
    if data.get('due_date'):
        try:
            due_date = datetime.strptime(data['due_date'], '%Y-%m-%d').date()
            if due_date < datetime.now().date():
                errors.append('Due date cannot be in the past')
        except ValueError:
            errors.append('Invalid due date format')
    
    return errors

def get_database_stats():
    """Get database statistics."""
    try:
        conn = sqlite3.connect('enhanced_todos.db')
        cursor = conn.cursor()
        
        stats = {}
        
        # Count tables and records
        tables = ['users', 'todos', 'categories', 'tags', 'activity_log']
        for table in tables:
            cursor.execute(f'SELECT COUNT(*) FROM {table}')
            stats[f'{table}_count'] = cursor.fetchone()[0]
        
        # Database size (approximation)
        cursor.execute("SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()")
        size = cursor.fetchone()[0]
        stats['database_size'] = format_file_size(size)
        
        conn.close()
        return stats
        
    except Exception as e:
        print(f"Error getting database stats: {e}")
        return {}

class TodoFilter:
    """Class to handle todo filtering and searching."""
    
    def __init__(self, user_id):
        self.user_id = user_id
        self.filters = {}
    
    def add_category_filter(self, category_id):
        if category_id:
            self.filters['category_id'] = category_id
        return self
    
    def add_priority_filter(self, priority):
        if priority is not None:
            self.filters['priority'] = priority
        return self
    
    def add_status_filter(self, completed):
        if completed is not None:
            self.filters['completed'] = completed
        return self
    
    def add_search_filter(self, search_term):
        if search_term and search_term.strip():
            self.filters['search'] = search_term.strip()
        return self
    
    def add_date_range_filter(self, start_date, end_date):
        if start_date:
            self.filters['start_date'] = start_date
        if end_date:
            self.filters['end_date'] = end_date
        return self
    
    def build_query(self):
        """Build SQL query based on filters."""
        base_query = '''
            SELECT t.*, c.name as category_name, c.color as category_color,
                   GROUP_CONCAT(tag.name) as tags
            FROM todos t
            LEFT JOIN categories c ON t.category_id = c.id
            LEFT JOIN todo_tags tt ON t.id = tt.todo_id
            LEFT JOIN tags tag ON tt.tag_id = tag.id
            WHERE t.user_id = ?
        '''
        
        params = [self.user_id]
        
        if 'category_id' in self.filters:
            base_query += ' AND t.category_id = ?'
            params.append(self.filters['category_id'])
        
        if 'priority' in self.filters:
            base_query += ' AND t.priority = ?'
            params.append(self.filters['priority'])
        
        if 'completed' in self.filters:
            base_query += ' AND t.completed = ?'
            params.append(self.filters['completed'])
        
        if 'search' in self.filters:
            base_query += ' AND (t.task LIKE ? OR t.description LIKE ?)'
            search_param = f"%{self.filters['search']}%"
            params.extend([search_param, search_param])
        
        if 'start_date' in self.filters:
            base_query += ' AND date(t.created_at) >= ?'
            params.append(self.filters['start_date'])
        
        if 'end_date' in self.filters:
            base_query += ' AND date(t.created_at) <= ?'
            params.append(self.filters['end_date'])
        
        base_query += ' GROUP BY t.id ORDER BY t.created_at DESC'
        
        return base_query, params
