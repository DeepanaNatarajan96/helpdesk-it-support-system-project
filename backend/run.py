"""Entry point.

Local development:   python run.py            (http://localhost:5000)
Production (Render): gunicorn run:app
"""
import os

from app import create_app

app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=True)
