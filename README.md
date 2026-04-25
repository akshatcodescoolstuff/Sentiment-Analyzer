# Twittrain - Twitter Comment Trainer

A web application for training comment rating APIs by composing and labeling tweets as good, bad, or worst.

## Features

- **Frontend**: Modern Twitter-like interface for composing and rating comments
- **Backend**: Flask REST API with full CRUD operations
- **Data Export**: Export training data in JSON, CSV, or labeled-only formats
- **Bulk Import**: Import multiple tweets at once for batch processing
- **Real-time Stats**: Track total comments and rating distribution

## Setup Instructions

### Prerequisites

- Python 3.7 or higher
- pip (Python package manager)

### Installation

1. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

2. **Start the Flask backend:**
   ```bash
   python app.py
   ```
   
   The backend will start on `http://localhost:5000`

3. **Open the frontend:**
   - Open `index.html` in your web browser
   - Or serve it with a local web server for better CORS handling

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tweets` | Get all tweets (supports `?filter=` parameter) |
| POST | `/api/tweets` | Create a new tweet |
| PUT | `/api/tweets/<id>/rate` | Rate a tweet (good/bad/worst) |
| DELETE | `/api/tweets/<id>` | Delete a tweet |
| GET | `/api/tweets/stats` | Get statistics |
| GET | `/api/export/json` | Export all data as JSON |
| GET | `/api/export/csv` | Export data as CSV |
| GET | `/api/export/labeled` | Export only labeled tweets |
| POST | `/api/tweets/bulk` | Bulk import tweets |
| POST | `/api/initialize` | Initialize with sample data |

### Filter Options

- `all` - Show all tweets
- `unrated` - Show only unrated tweets  
- `good` - Show tweets rated as "good"
- `bad` - Show tweets rated as "bad"
- `worst` - Show tweets rated as "worst"

## Usage

1. **Start the application** by running the Flask backend
2. **Open the frontend** in your browser
3. **Compose tweets** using the text area
4. **Rate tweets** by clicking the Good/Bad/Worst buttons
5. **Export data** for training your ML models
6. **Import bulk data** using the bulk import feature

## Development

### Backend Structure

- `app.py` - Main Flask application with all API endpoints
- `requirements.txt` - Python dependencies

### Frontend Structure

- `index.html` - Main HTML structure
- `ser.js` - JavaScript application logic (now API-enabled)
- `style.css` - Styling for the Twitter-like interface

### Data Storage

Currently uses in-memory storage. For production use, consider:
- SQLite database for persistence
- PostgreSQL for scalability
- Redis for caching

## License

MIT License
