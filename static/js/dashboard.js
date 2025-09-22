// Enhanced Dashboard JavaScript
class EnhancedTodoApp {
    constructor() {
        this.todos = [];
        this.categories = [];
        this.currentFilters = {
            category_id: null,
            priority: null,
            completed: null,
            search: ''
        };
        this.currentView = 'list';
        this.init();
    }

    async init() {
        try {
            await this.loadUserData();
            await this.loadCategories();
            await this.loadTodos();
            this.updateStats();
            this.setupEventListeners();
            this.checkAuthentication();
        } catch (error) {
            console.error('Initialization error:', error);
            this.showNotification('Failed to initialize app', 'error');
        }
    }

    async checkAuthentication() {
        // This would normally check if user is authenticated
        // For now, we'll assume they are if they reach this page
        document.getElementById('currentUser').textContent = 'User';
    }

    async loadUserData() {
        // Load user data and welcome message
        const now = new Date();
        const hour = now.getHours();
        let greeting = 'Good morning';
        
        if (hour >= 12 && hour < 17) greeting = 'Good afternoon';
        else if (hour >= 17) greeting = 'Good evening';
        
        document.getElementById('welcomeMessage').textContent = `${greeting}! Ready to be productive?`;
    }

    async loadCategories() {
        try {
            const response = await fetch('/api/categories');
            if (!response.ok) throw new Error('Failed to load categories');
            
            this.categories = await response.json();
            this.populateCategoryDropdowns();
        } catch (error) {
            console.error('Error loading categories:', error);
            this.showNotification('Failed to load categories', 'error');
        }
    }

    populateCategoryDropdowns() {
        const categoryFilter = document.getElementById('categoryFilter');
        const taskCategory = document.getElementById('taskCategory');
        
        // Clear existing options (except "All Categories" for filter)
        categoryFilter.innerHTML = '<option value="">All Categories</option>';
        taskCategory.innerHTML = '<option value="">No Category</option>';
        
        this.categories.forEach(category => {
            const filterOption = new Option(category.name, category.id);
            const taskOption = new Option(category.name, category.id);
            
            categoryFilter.appendChild(filterOption);
            taskCategory.appendChild(taskOption);
        });
    }

    async loadTodos() {
        try {
            const params = new URLSearchParams();
            
            Object.entries(this.currentFilters).forEach(([key, value]) => {
                if (value !== null && value !== '') {
                    params.append(key, value);
                }
            });
            
            const response = await fetch(`/api/todos?${params}`);
            if (!response.ok) throw new Error('Failed to load todos');
            
            this.todos = await response.json();
            this.renderTodos();
            this.updateStats();
        } catch (error) {
            console.error('Error loading todos:', error);
            this.showNotification('Failed to load todos', 'error');
        }
    }

    async addTodo() {
        const form = document.getElementById('addTodoForm');
        const formData = new FormData(form);
        
        const task = formData.get('task').trim();
        if (!task) {
            this.showNotification('Task title is required', 'error');
            return;
        }
        
        const todoData = {
            task: task,
            description: formData.get('description').trim(),
            priority: parseInt(formData.get('priority')),
            due_date: formData.get('due_date') || null,
            category_id: formData.get('category_id') || null,
            tags: formData.get('tags').split(',').map(tag => tag.trim()).filter(tag => tag)
        };
        
        try {
            const response = await fetch('/api/todos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(todoData)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to add todo');
            }
            
            form.reset();
            this.closeAddTodoModal();
            await this.loadTodos();
            this.showNotification('Task added successfully!', 'success');
        } catch (error) {
            console.error('Error adding todo:', error);
            this.showNotification(error.message, 'error');
        }
    }

    async toggleTodo(id, completed) {
        try {
            const response = await fetch(`/api/todos/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ completed: completed })
            });
            
            if (!response.ok) throw new Error('Failed to update todo');
            
            await this.loadTodos();
            this.showNotification(completed ? 'Task completed!' : 'Task reopened', 'success');
        } catch (error) {
            console.error('Error updating todo:', error);
            this.showNotification('Failed to update task', 'error');
        }
    }

    async deleteTodo(id) {
        if (!confirm('Are you sure you want to delete this task?')) return;
        
        try {
            const response = await fetch(`/api/todos/${id}`, { method: 'DELETE' });
            if (!response.ok) throw new Error('Failed to delete todo');
            
            await this.loadTodos();
            this.showNotification('Task deleted successfully', 'success');
        } catch (error) {
            console.error('Error deleting todo:', error);
            this.showNotification('Failed to delete task', 'error');
        }
    }

    renderTodos() {
        const container = document.getElementById('todoContainer');
        const emptyState = document.getElementById('emptyState');
        
        if (this.todos.length === 0) {
            container.style.display = 'none';
            emptyState.style.display = 'block';
            return;
        }
        
        container.style.display = 'block';
        emptyState.style.display = 'none';
        
        container.className = `todo-list ${this.currentView}`;
        
        container.innerHTML = this.todos.map(todo => this.renderTodoItem(todo)).join('');
    }

    renderTodoItem(todo) {
        const priorityMap = { 1: 'high', 2: 'medium', 3: 'low' };
        const priorityLabels = { 1: 'High', 2: 'Medium', 3: 'Low' };
        
        const dueDate = todo.due_date ? new Date(todo.due_date) : null;
        const now = new Date();
        const isOverdue = dueDate && dueDate < now && !todo.completed;
        
        return `
            <div class="todo-item ${todo.completed ? 'completed' : ''} priority-${todo.priority}">
                <div class="todo-header">
                    <input 
                        type="checkbox" 
                        class="todo-checkbox" 
                        ${todo.completed ? 'checked' : ''}
                        onchange="app.toggleTodo(${todo.id}, this.checked)"
                    >
                    <div class="todo-content">
                        <div class="todo-title">${this.escapeHtml(todo.task)}</div>
                        ${todo.description ? `<div class="todo-description">${this.escapeHtml(todo.description)}</div>` : ''}
                        
                        <div class="todo-meta">
                            <span class="todo-priority ${priorityMap[todo.priority]}">
                                ${priorityLabels[todo.priority]} Priority
                            </span>
                            
                            ${todo.category ? `
                                <span class="todo-category" style="background-color: ${todo.category.color}">
                                    ${this.escapeHtml(todo.category.name)}
                                </span>
                            ` : ''}
                            
                            ${dueDate ? `
                                <span class="todo-due-date ${isOverdue ? 'overdue' : ''}">
                                    <i class="fas fa-calendar"></i>
                                    ${isOverdue ? 'Overdue: ' : ''}${this.formatDate(dueDate)}
                                </span>
                            ` : ''}
                        </div>
                        
                        ${todo.tags.length > 0 ? `
                            <div class="todo-tags">
                                ${todo.tags.map(tag => `<span class="todo-tag">${this.escapeHtml(tag)}</span>`).join('')}
                            </div>
                        ` : ''}
                        
                        <div class="todo-actions">
                            <button class="btn-edit" onclick="app.editTodo(${todo.id})">
                                <i class="fas fa-edit"></i> Edit
                            </button>
                            <button class="btn-delete" onclick="app.deleteTodo(${todo.id})">
                                <i class="fas fa-trash"></i> Delete
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    async updateStats() {
        try {
            const response = await fetch('/api/stats');
            if (!response.ok) throw new Error('Failed to load stats');
            
            const stats = await response.json();
            
            document.getElementById('totalTodos').textContent = stats.total_todos;
            document.getElementById('completedTodos').textContent = stats.completed_todos;
            document.getElementById('pendingTodos').textContent = stats.pending_todos;
            document.getElementById('overdueTodos').textContent = stats.overdue_todos;
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    setupEventListeners() {
        // Add todo form
        document.getElementById('addTodoForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addTodo();
        });
        
        // Global search
        const searchInput = document.getElementById('globalSearch');
        let searchTimeout;
        
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.performSearch(e.target.value);
            }, 300);
        });
        
        // Set minimum date for due date picker
        const dueDateInput = document.getElementById('taskDueDate');
        if (dueDateInput) {
            dueDateInput.min = new Date().toISOString().split('T')[0];
        }
    }

    async performSearch(query) {
        if (!query.trim()) {
            this.closeSearchModal();
            return;
        }
        
        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            if (!response.ok) throw new Error('Search failed');
            
            const results = await response.json();
            this.showSearchResults(results);
        } catch (error) {
            console.error('Search error:', error);
            this.showNotification('Search failed', 'error');
        }
    }

    showSearchResults(results) {
        const modal = document.getElementById('searchModal');
        const container = document.getElementById('searchResults');
        
        let html = '';
        
        if (results.results.todos.length > 0) {
            html += '<div class="search-section"><h3>Tasks</h3>';
            results.results.todos.forEach(todo => {
                html += `
                    <div class="search-item" onclick="app.selectSearchResult('todo', ${todo.id})">
                        <strong>${this.escapeHtml(todo.task)}</strong>
                        ${todo.description ? `<p>${this.escapeHtml(todo.description)}</p>` : ''}
                        ${todo.category ? `<span class="todo-category" style="background-color: ${todo.category.color}">${todo.category.name}</span>` : ''}
                    </div>
                `;
            });
            html += '</div>';
        }
        
        if (results.results.categories.length > 0) {
            html += '<div class="search-section"><h3>Categories</h3>';
            results.results.categories.forEach(category => {
                html += `
                    <div class="search-item" onclick="app.selectSearchResult('category', ${category.id})">
                        <span class="todo-category" style="background-color: ${category.color}">${category.name}</span>
                    </div>
                `;
            });
            html += '</div>';
        }
        
        if (results.results.tags.length > 0) {
            html += '<div class="search-section"><h3>Tags</h3>';
            results.results.tags.forEach(tag => {
                html += `
                    <div class="search-item" onclick="app.selectSearchResult('tag', '${tag.name}')">
                        <span class="todo-tag">${tag.name}</span>
                    </div>
                `;
            });
            html += '</div>';
        }
        
        if (html === '') {
            html = '<p>No results found.</p>';
        }
        
        container.innerHTML = html;
        modal.style.display = 'block';
    }

    selectSearchResult(type, value) {
        this.closeSearchModal();
        
        if (type === 'category') {
            document.getElementById('categoryFilter').value = value;
            this.applyFilters();
        } else if (type === 'todo') {
            // Scroll to todo or highlight it
            const todoElement = document.querySelector(`[data-todo-id="${value}"]`);
            if (todoElement) {
                todoElement.scrollIntoView({ behavior: 'smooth' });
                todoElement.style.animation = 'pulse 1s';
            }
        }
    }

    applyFilters() {
        this.currentFilters = {
            category_id: document.getElementById('categoryFilter').value || null,
            priority: document.getElementById('priorityFilter').value || null,
            completed: document.getElementById('statusFilter').value || null,
            search: ''
        };
        
        this.loadTodos();
    }

    clearFilters() {
        document.getElementById('categoryFilter').value = '';
        document.getElementById('priorityFilter').value = '';
        document.getElementById('statusFilter').value = '';
        
        this.currentFilters = {
            category_id: null,
            priority: null,
            completed: null,
            search: ''
        };
        
        this.loadTodos();
    }

    setView(view) {
        this.currentView = view;
        
        document.querySelectorAll('.btn-toggle').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-view="${view}"]`).classList.add('active');
        
        this.renderTodos();
    }

    openAddTodoModal() {
        document.getElementById('addTodoModal').style.display = 'block';
        document.getElementById('taskTitle').focus();
    }

    closeAddTodoModal() {
        document.getElementById('addTodoModal').style.display = 'none';
        document.getElementById('addTodoForm').reset();
    }

    closeSearchModal() {
        document.getElementById('searchModal').style.display = 'none';
        document.getElementById('globalSearch').value = '';
    }

    editTodo(id) {
        // Implement edit functionality
        this.showNotification('Edit functionality coming soon!', 'info');
    }

    formatDate(date) {
        const now = new Date();
        const diffTime = Math.abs(date - now);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Tomorrow';
        if (diffDays <= 7) return `${diffDays} days`;
        
        return date.toLocaleDateString();
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.remove('hidden');
        
        setTimeout(() => {
            notification.classList.add('hidden');
        }, 3000);
    }

    toggleTheme() {
        const body = document.body;
        const themeIcon = document.getElementById('themeIcon');
        
        if (body.getAttribute('data-theme') === 'dark') {
            body.removeAttribute('data-theme');
            themeIcon.className = 'fas fa-moon';
        } else {
            body.setAttribute('data-theme', 'dark');
            themeIcon.className = 'fas fa-sun';
        }
        
        localStorage.setItem('theme', body.getAttribute('data-theme') || 'light');
    }
}

// Global functions
function openAddTodoModal() {
    app.openAddTodoModal();
}

function applyFilters() {
    app.applyFilters();
}

function clearFilters() {
    app.clearFilters();
}

function setView(view) {
    app.setView(view);
}

function toggleTheme() {
    app.toggleTheme();
}

async function logout() {
    try {
        const response = await fetch('/logout', { method: 'POST' });
        if (response.ok) {
            window.location.href = '/login';
        }
    } catch (error) {
        console.error('Logout error:', error);
    }
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    window.app = new EnhancedTodoApp();
    
    // Load saved theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        document.getElementById('themeIcon').className = 'fas fa-sun';
    }
    
    // Close modals when clicking outside
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal').forEach(modal => {
                modal.style.display = 'none';
            });
        }
        
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            document.getElementById('globalSearch').focus();
        }
        
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            app.openAddTodoModal();
        }
    });
});
