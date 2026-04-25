@echo off
echo Starting Twittrain Backend...
echo Installing dependencies...
pip install -r requirements.txt
echo.
echo Starting Flask server on http://localhost:5000
echo Press Ctrl+C to stop the server
echo.
python app.py
