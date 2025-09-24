from flask import Flask, render_template, request, jsonify, redirect, url_for
import sqlite3
import os
from datetime import datetime

app = Flask(__name__)

# Database setup
DATABASE = 'todos.db'

def init_db(): 
    """Initialize the database with the todos table."""
    with sqlite3.connect(DATABASE) as conn:
        conn.execute('''
            CREATE TABLE IF NOT EXISTS todos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task TEXT NOT NULL,
                completed BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        conn.commit()

def get_db_connection():
    """Get a database connection."""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

# Routes
@app.route('/')
def index():
    """Main page showing all todos."""
    return render_template('index.html')

@app.route('/api/todos', methods=['GET'])
def get_todos():
    """Get all todos as JSON."""
    conn = get_db_connection()
    todos = conn.execute('SELECT * FROM todos ORDER BY created_at DESC').fetchall()
    conn.close()
    
    return jsonify([{
        'id': todo['id'],
        'task': todo['task'],
        'completed': bool(todo['completed']),
        'created_at': todo['created_at']
    } for todo in todos])

@app.route('/api/todos', methods=['POST'])
def add_todo():
    """Add a new todo."""
    data = request.get_json()
    
    if not data or not data.get('task'):
        return jsonify({'error': 'Task is required'}), 400
    
    conn = get_db_connection()
    conn.execute('INSERT INTO todos (task) VALUES (?)', (data['task'],))
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Todo added successfully'}), 201

@app.route('/api/todos/<int:todo_id>', methods=['PUT'])
def update_todo(todo_id):
    """Update a todo's completion status."""
    data = request.get_json()
    
    if 'completed' not in data:
        return jsonify({'error': 'Completed status is required'}), 400
    
    conn = get_db_connection()
    conn.execute('UPDATE todos SET completed = ? WHERE id = ?', 
                (data['completed'], todo_id))
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Todo updated successfully'})

@app.route('/api/todos/<int:todo_id>', methods=['DELETE'])
def delete_todo(todo_id):
    """Delete a todo."""
    conn = get_db_connection()
    conn.execute('DELETE FROM todos WHERE id = ?', (todo_id,))
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Todo deleted successfully'})

if __name__ == '__main__':
    # Initialize database
    init_db()
    
    # Run the app
    app.run(debug=True, host='0.0.0.0', port=5000)
