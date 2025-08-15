# Flask Todo App - Full Stack Application

A simple, elegant todo application built with Flask, SQLite, and vanilla JavaScript. This is a complete full-stack application featuring a REST API backend and a responsive frontend.

## Features

✅ **Full CRUD Operations**: Create, read, update, and delete todos  
✅ **Responsive Design**: Works great on desktop and mobile  
✅ **Real-time Stats**: Track total, completed, and pending todos  
✅ **Persistent Storage**: Uses SQLite database  
✅ **Modern UI**: Clean, gradient design with animations  
✅ **REST API**: JSON API endpoints for all operations  
✅ **Error Handling**: Proper error messages and loading states  

## Technology Stack

- **Backend**: Flask (Python)
- **Database**: SQLite
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Styling**: Custom CSS with gradients and animations
- **API**: RESTful JSON API

## Project Structure

```
flask_app_test/
├── app.py              # Main Flask application
├── requirements.txt    # Python dependencies
├── todos.db           # SQLite database (created automatically)
├── templates/
│   └── index.html     # Main HTML template
└── static/
    ├── style.css      # CSS styles
    └── script.js      # JavaScript functionality
```

## Quick Start

1. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

2. **Run the Application**:
   ```bash
   python app.py
   ```

3. **Open in Browser**:
   Navigate to `http://localhost:5000`

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Main application page |
| GET | `/api/todos` | Get all todos |
| POST | `/api/todos` | Create a new todo |
| PUT | `/api/todos/<id>` | Update todo completion status |
| DELETE | `/api/todos/<id>` | Delete a todo |

## API Usage Examples

### Get all todos
```bash
curl http://localhost:5000/api/todos
```

### Add a new todo
```bash
curl -X POST http://localhost:5000/api/todos \
  -H "Content-Type: application/json" \
  -d '{"task": "Learn Flask"}'
```

### Mark todo as completed
```bash
curl -X PUT http://localhost:5000/api/todos/1 \
  -H "Content-Type: application/json" \
  -d '{"completed": true}'
```

### Delete a todo
```bash
curl -X DELETE http://localhost:5000/api/todos/1
```

## Features in Detail

### Frontend Features
- **Add Todos**: Type and press Enter or click "Add Todo"
- **Complete Todos**: Click checkbox to mark as complete
- **Delete Todos**: Click delete button with confirmation
- **Clear Completed**: Bulk delete all completed todos
- **Live Stats**: See total, completed, and pending counts
- **Responsive**: Works on mobile and desktop
- **Keyboard Shortcuts**: 
  - Enter: Add todo
  - Escape: Clear input
  - Ctrl/Cmd + Enter: Add todo

### Backend Features
- **SQLite Database**: Automatic initialization
- **RESTful API**: Clean JSON endpoints
- **Error Handling**: Proper HTTP status codes
- **CORS Ready**: Can be extended for cross-origin requests
- **Timestamps**: Automatic creation timestamps

## Customization

### Styling
Edit `static/style.css` to customize:
- Colors and gradients
- Fonts and typography
- Layout and spacing
- Animations and transitions

### Functionality
Edit `static/script.js` to add:
- Todo categories
- Due dates
- Priority levels
- Search functionality

### Backend
Edit `app.py` to add:
- User authentication
- Todo categories
- File uploads
- More advanced filtering

## Development

### Running in Development Mode
The app runs in debug mode by default, which includes:
- Auto-reload on file changes
- Detailed error messages
- Interactive debugger

### Database
The SQLite database (`todos.db`) is created automatically on first run. To reset the database, simply delete the file and restart the app.

## Deployment

This app can be easily deployed to:
- **Heroku**: Add a `Procfile` with `web: python app.py`
- **Railway**: Works out of the box
- **DigitalOcean App Platform**: Deploy directly from GitHub
- **AWS/GCP/Azure**: Use container deployment

For production, consider:
- Using PostgreSQL instead of SQLite
- Adding environment variable configuration
- Implementing proper logging
- Adding rate limiting
- Using a production WSGI server like Gunicorn

## License

This project is open source and available under the MIT License.
