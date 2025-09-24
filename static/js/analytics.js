// Analytics Dashboard JavaScript
class AnalyticsDashboard {
    constructor() {
        this.charts = {};
        this.stats = {};
        this.init();
    }

    async init() {
        try {
            await this.loadAnalytics();
            await this.loadActivity();
            this.setupEventListeners();
        } catch (error) {
            console.error('Analytics initialization error:', error);
            this.showNotification('Failed to load analytics', 'error');
        }
    }

    async loadAnalytics() {
        try {
            const response = await fetch('/api/stats');
            if (!response.ok) throw new Error('Failed to load analytics');
            
            this.stats = await response.json();
            this.updateAnalytics();
        } catch (error) {
            console.error('Error loading analytics:', error);
            this.showNotification('Failed to load analytics data', 'error');
        }
    }

    async loadActivity() {
        try {
            const response = await fetch('/api/activity?limit=10');
            if (!response.ok) throw new Error('Failed to load activity');
            
            const activities = await response.json();
            this.renderActivity(activities);
        } catch (error) {
            console.error('Error loading activity:', error);
        }
    }

    updateAnalytics() {
        this.updateQuickStats();
        this.renderCompletionChart();
        this.renderPriorityChart();
        this.renderCategoryChart();
        this.renderTrendChart();
    }

    updateQuickStats() {
        const { total_todos, completed_todos, overdue_todos, completion_rate } = this.stats;
        
        // Update completion rate display
        document.getElementById('completionRate').textContent = `${completion_rate}%`;
        document.getElementById('completedCount').textContent = completed_todos;
        document.getElementById('totalCount').textContent = total_todos;
        
        // Update other stats
        document.getElementById('overdueCount').textContent = overdue_todos;
        
        // Calculate streak (mock data for demo)
        document.getElementById('currentStreak').textContent = '5 days';
        document.getElementById('bestDay').textContent = 'Monday';
        document.getElementById('avgPerDay').textContent = Math.round(completed_todos / 30) || 0;
    }

    renderCompletionChart() {
        const ctx = document.getElementById('completionChart').getContext('2d');
        const completionRate = this.stats.completion_rate;
        
        if (this.charts.completion) {
            this.charts.completion.destroy();
        }
        
        this.charts.completion = new Chart(ctx, {
            type: 'doughnut',
            data: {
                datasets: [{
                    data: [completionRate, 100 - completionRate],
                    backgroundColor: ['#28a745', '#e9ecef'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        enabled: false
                    }
                }
            }
        });
    }

    renderPriorityChart() {
        const ctx = document.getElementById('priorityChart').getContext('2d');
        const priorityData = this.stats.priority_breakdown || [];
        
        if (this.charts.priority) {
            this.charts.priority.destroy();
        }
        
        const labels = [];
        const data = [];
        const backgroundColors = [];
        
        priorityData.forEach(item => {
            const priorityMap = { 1: 'High', 2: 'Medium', 3: 'Low' };
            const colorMap = { 1: '#dc3545', 2: '#ffc107', 3: '#17a2b8' };
            
            labels.push(priorityMap[item.priority] || 'Unknown');
            data.push(item.count);
            backgroundColors.push(colorMap[item.priority] || '#6c757d');
        });
        
        this.charts.priority = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: backgroundColors,
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
                    }
                }
            }
        });
    }

    renderCategoryChart() {
        const ctx = document.getElementById('categoryChart').getContext('2d');
        const categoryData = this.stats.category_breakdown || [];
        
        if (this.charts.category) {
            this.charts.category.destroy();
        }
        
        const labels = categoryData.map(item => item.name);
        const data = categoryData.map(item => item.count);
        const backgroundColors = categoryData.map(item => item.color);
        
        this.charts.category = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Tasks',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderRadius: 5,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }

    renderTrendChart() {
        const ctx = document.getElementById('trendChart').getContext('2d');
        const trendData = this.stats.completion_trend || [];
        
        if (this.charts.trend) {
            this.charts.trend.destroy();
        }
        
        // Generate last 7 days
        const labels = [];
        const data = [];
        const today = new Date();
        
        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            
            labels.push(date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
            
            const dayData = trendData.find(item => item.date === dateStr);
            data.push(dayData ? dayData.completed : 0);
        }
        
        this.charts.trend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Completed Tasks',
                    data: data,
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#667eea',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                }
            }
        });
    }

    renderActivity(activities) {
        const container = document.getElementById('recentActivity');
        
        if (activities.length === 0) {
            container.innerHTML = '<p>No recent activity</p>';
            return;
        }
        
        container.innerHTML = activities.map(activity => `
            <div class="activity-item">
                <div class="activity-icon">
                    <i class="fas ${this.getActivityIcon(activity.action)}"></i>
                </div>
                <div class="activity-content">
                    <div class="activity-action">${activity.action}</div>
                    <div class="activity-details">${activity.details || ''}</div>
                    <div class="activity-time">${this.formatActivityTime(activity.created_at)}</div>
                </div>
            </div>
        `).join('');
    }

    getActivityIcon(action) {
        const iconMap = {
            'User registered': 'fa-user-plus',
            'User logged in': 'fa-sign-in-alt',
            'User logged out': 'fa-sign-out-alt',
            'Todo created': 'fa-plus',
            'Todo updated': 'fa-edit',
            'Todo deleted': 'fa-trash',
            'Category created': 'fa-folder-plus'
        };
        
        return iconMap[action] || 'fa-info-circle';
    }

    formatActivityTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        
        return date.toLocaleDateString();
    }

    setupEventListeners() {
        // Time range selector
        document.getElementById('timeRange').addEventListener('change', (e) => {
            this.loadAnalytics();
        });
        
        // Set current user
        document.getElementById('currentUser').textContent = 'User';
    }

    showNotification(message, type = 'info') {
        // Create notification element if it doesn't exist
        let notification = document.getElementById('notification');
        if (!notification) {
            notification = document.createElement('div');
            notification.id = 'notification';
            notification.className = 'notification hidden';
            document.body.appendChild(notification);
        }
        
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.remove('hidden');
        
        setTimeout(() => {
            notification.classList.add('hidden');
        }, 3000);
    }
}

// Logout function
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

// Initialize analytics dashboard
document.addEventListener('DOMContentLoaded', () => {
    window.analytics = new AnalyticsDashboard();
    
    // Load saved theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
    }
});
