from flask import Flask, request, jsonify, session
from flask_cors import CORS
from textblob import TextBlob
import sqlite3

app = Flask(__name__)
CORS(app)
app.secret_key = "secret123"

# 🔹 Create DB table (runs once)
def init_db():
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()
    
    # Check if posts table exists and has user_id column
    cursor.execute("PRAGMA table_info(posts)")
    columns = [col[1] for col in cursor.fetchall()]
    
    if 'user_id' not in columns:
        # Backup existing data
        cursor.execute("SELECT * FROM posts")
        existing_data = cursor.fetchall()
        
        # Drop old table
        cursor.execute("DROP TABLE IF EXISTS posts")
        
        # Create new table with user_id
        cursor.execute('''
            CREATE TABLE posts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                text TEXT,
                sentiment TEXT,
                polarity REAL
            )
        ''')
        
        # Restore data with default user_id = 1
        for row in existing_data:
            cursor.execute(
                "INSERT INTO posts (user_id, text, sentiment, polarity) VALUES (?, ?, ?, ?)",
                (1, row[1], row[2], row[3])
            )
    else:
        # Table already has user_id, just ensure it exists
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS posts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                text TEXT,
                sentiment TEXT,
                polarity REAL
            )
        ''')
    
    # Chat history table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS chat_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            message TEXT,
            reply TEXT
        )
    ''')
    
    conn.commit()
    conn.close()

init_db()

# 🔹 Analyze + Save post
@app.route('/analyze', methods=['POST'])
def analyze():
    from flask import session
    
    user_id = session.get('user_id', 1)  # Default to user 1 if not logged in
    
    data = request.json
    text = data['text'].lower()

    # Sentiment analysis
    analysis = TextBlob(text)
    polarity = analysis.sentiment.polarity

    if polarity > 0:
        sentiment = "Positive 😊"
    elif polarity < 0:
        sentiment = "Negative 😡"
    else:
        sentiment = "Neutral 😐"

    # 🔹 Mental health keyword detection
    stress_keywords = [
        "sad", "depressed", "tired", "alone",
        "anxious", "stress", "hopeless",
        "worthless", "cry", "pain"
    ]

    mental_flag = any(word in text for word in stress_keywords)

    # 🔹 Suggestion message
    suggestion = ""
    if mental_flag and polarity < 0:
        suggestion = "You seem stressed. Consider talking to a friend or a professional."

    # Save to DB
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO posts (user_id, text, sentiment, polarity) VALUES (?, ?, ?, ?)",
        (user_id, text, sentiment, polarity)
    )
    conn.commit()
    conn.close()

    return jsonify({
        "text": text,
        "sentiment": sentiment,
        "suggestion": suggestion
    })

# Get all posts
@app.route('/posts', methods=['GET'])
def get_posts():
    from flask import session
    
    user_id = session.get('user_id', 1)  # Default to user 1 if not logged in
    
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()
    cursor.execute("SELECT id, text, sentiment FROM posts WHERE user_id=? ORDER BY id DESC", (user_id,))
    rows = cursor.fetchall()
    conn.close()

    posts = []
    for r in rows:
        # Analyze each post for mental health detection
        text = r[1].lower()
        analysis = TextBlob(text)
        polarity = analysis.sentiment.polarity
        
        stress_keywords = [
            "sad", "depressed", "tired", "alone",
            "anxious", "stress", "hopeless",
            "worthless", "cry", "pain"
        ]
        
        mental_flag = any(word in text for word in stress_keywords)
        suggestion = ""
        if mental_flag and polarity < 0:
            suggestion = "You seem stressed. Consider talking to a friend or a professional."
        
        posts.append({
            "id": r[0], 
            "text": r[1], 
            "sentiment": r[2],
            "suggestion": suggestion
        })

    return jsonify(posts)

# Legacy API endpoints for compatibility
@app.route('/api/tweets', methods=['GET'])
def get_tweets():
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()
    cursor.execute("SELECT id, text, sentiment, polarity FROM posts ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()

    tweets = [
        {
            'id': r[0],
            'text': r[1],
            'handle': '@you',
            'avatar': 'U',
            'color': '#1d9bf0',
            'time': 'now',
            'rating': None,
            'sentiment': r[2],
            'polarity': r[3]
        } for r in rows
    ]

    return jsonify(tweets)

@app.route('/api/tweets', methods=['POST'])
def create_tweet():
    data = request.get_json()
    text = data.get('text', '').strip()
    
    if not text:
        return jsonify({'error': 'Text is required'}), 400

    # Analyze sentiment
    analysis = TextBlob(text)
    polarity = analysis.sentiment.polarity

    if polarity > 0:
        sentiment = "Positive 😊"
    elif polarity < 0:
        sentiment = "Negative 😡"
    else:
        sentiment = "Neutral 😐"

    # Save to database
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO posts (text, sentiment, polarity) VALUES (?, ?, ?)",
        (text, sentiment, polarity)
    )
    conn.commit()
    conn.close()

    tweet = {
        'id': cursor.lastrowid if cursor else len(tweets) + 1,
        'text': text,
        'handle': '@you',
        'avatar': 'U',
        'color': '#1d9bf0',
        'time': 'now',
        'rating': None,
        'sentiment': sentiment,
        'polarity': polarity
    }

    return jsonify(tweet)

# ✅ Add DELETE route
@app.route('/delete/<int:post_id>', methods=['DELETE'])
def delete_post(post_id):
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()

    cursor.execute("DELETE FROM posts WHERE id = ?", (post_id,))
    conn.commit()
    conn.close()

    return jsonify({"message": "Post deleted"})

# Add a new route to update a post
@app.route('/edit/<int:post_id>', methods=['PUT'])
def edit_post(post_id):
    data = request.json
    new_text = data['text']

    # Recalculate sentiment
    analysis = TextBlob(new_text)
    polarity = analysis.sentiment.polarity

    if polarity > 0:
        sentiment = "Positive 😊"
    elif polarity < 0:
        sentiment = "Negative 😡"
    else:
        sentiment = "Neutral 😐"

    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()

    cursor.execute(
        "UPDATE posts SET text = ?, sentiment = ?, polarity = ? WHERE id = ?",
        (new_text, sentiment, polarity, post_id)
    )

    conn.commit()
    conn.close()

    return jsonify({
        "text": new_text,
        "sentiment": sentiment
    })

# Add a new route to return analytics data
@app.route('/analytics', methods=['GET'])
def analytics():
    import sqlite3
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()

    # Sentiment counts
    cursor.execute("SELECT sentiment, COUNT(*) FROM posts GROUP BY sentiment")
    sentiment_data = cursor.fetchall()

    # Convert to dict
    sentiment_counts = {
        "Positive": 0,
        "Negative": 0,
        "Neutral": 0
    }

    for row in sentiment_data:
        if "Positive" in row[0]:
            sentiment_counts["Positive"] = row[1]
        elif "Negative" in row[0]:
            sentiment_counts["Negative"] = row[1]
        else:
            sentiment_counts["Neutral"] = row[1]

    # Total posts
    cursor.execute("SELECT COUNT(*) FROM posts")
    total_posts = cursor.fetchone()[0]

    conn.close()

    return jsonify({
        "total": total_posts,
        "sentiment": sentiment_counts
    })

# Enhanced Chat API with context
@app.route('/chat', methods=['POST'])
def chat():
    from flask import session
    import sqlite3
    from textblob import TextBlob
    import random

    data = request.json
    message = data['message'].lower()
    user_id = session.get('user_id', 1)  # Default to user 1 if not logged in

    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()

    # 🔹 Get last post
    cursor.execute(
        "SELECT sentiment FROM posts WHERE user_id=? ORDER BY id DESC LIMIT 1",
        (user_id,)
    )
    last_post = cursor.fetchone()

    last_sentiment = last_post[0] if last_post else "Neutral"

    # 🔹 Analyze current message
    analysis = TextBlob(message)
    polarity = analysis.sentiment.polarity

    # 🔹 Enhanced keyword detection
    negative_keywords = ["sad", "depressed", "hopeless", "alone", "lonely", "worried", "anxious", "stressed", "tired", "exhausted", "pain", "hurt", "angry", "frustrated", "upset", "crying", "cry", "unhappy", "miserable"]
    positive_keywords = ["happy", "good", "great", "awesome", "wonderful", "amazing", "excited", "joy", "love", "grateful", "thankful", "cheerful", "optimistic", "confident", "proud", "satisfied"]
    support_keywords = ["help", "advice", "support", "talk", "listen", "guidance", "suggest", "recommend"]
    
    # 🔹 Priority 1: Current message keywords
    if any(word in message for word in negative_keywords):
        replies = [
            "I'm really sorry you're feeling this way. What's been bothering you?",
            "It sounds like you're going through a tough time. Would you like to talk about it?",
            "I'm here for you. Can you tell me more about what's making you feel this way?",
            "That sounds really difficult. Remember, it's okay to not be okay sometimes.",
            "I hear you. Would it help to talk about what's on your mind?"
        ]
        reply = random.choice(replies)
    elif any(word in message for word in positive_keywords):
        replies = [
            "That's wonderful to hear! What's been making you feel so good?",
            "I'm so glad you're feeling positive! Keep up that great energy!",
            "That's amazing! What's been going well for you lately?",
            "Your positive attitude is inspiring! What brings you joy today?",
            "It's great to hear you're doing well! What's been the highlight of your day?"
        ]
        reply = random.choice(replies)
    elif any(word in message for word in support_keywords):
        replies = [
            "I'm here to help. What kind of support are you looking for?",
            "I'd be happy to help. What would you like to talk about?",
            "I'm listening. What can I help you with today?",
            "I'm here for you. Feel free to share whatever's on your mind.",
            "I want to support you. What would be most helpful right now?"
        ]
        reply = random.choice(replies)
    # 🔹 Priority 2: Current message sentiment
    elif polarity < -0.3:
        replies = [
            "I can sense you're feeling down. Would you like to talk about what's bothering you?",
            "It sounds like things are tough right now. I'm here to listen if you want to share.",
            "I notice you're feeling low. Remember, it's okay to reach out for support.",
            "That sounds really difficult. Would it help to talk through it?",
            "I'm here for you. What's been weighing on your mind?"
        ]
        reply = random.choice(replies)
    elif polarity > 0.3:
        replies = [
            "You seem to be in a good mood! What's been making you feel this way?",
            "I love your positive energy! What's been going well for you?",
            "That's great to hear! What's bringing you joy today?",
            "Your positivity is contagious! What's been the highlight of your day?",
            "I'm glad you're feeling good! What's been working out well for you?"
        ]
        reply = random.choice(replies)
    # 🔹 Priority 3: Post history context
    elif "Negative" in last_sentiment:
        replies = [
            "I noticed you've been feeling low recently. How are you coping?",
            "It seems like things have been tough lately. Would you like to talk about it?",
            "I'm thinking about you. How have you been managing lately?",
            "I remember you've been going through a hard time. How are things now?",
            "I'm here to support you. How have you been feeling since we last talked?"
        ]
        reply = random.choice(replies)
    elif "Positive" in last_sentiment:
        replies = [
            "You seem to have been in a good mood lately! What's been going well?",
            "I've noticed your positive posts. What's been making you happy?",
            "Your recent posts have been so positive! What's bringing you joy?",
            "It's great to see you've been doing well! What's been the highlight?",
            "Your positive energy is amazing! What's been working out for you?"
        ]
        reply = random.choice(replies)
    # 🔹 Priority 4: Default engaging responses
    else:
        replies = [
            "I'm here to listen. What's on your mind today?",
            "How are you feeling right now? I'd love to hear about it.",
            "What's been on your mind lately? I'm here to chat.",
            "I'm here whenever you need someone to talk to. What would you like to share?",
            "Feel free to tell me anything that's on your mind. I'm listening."
        ]
        reply = random.choice(replies)

    # 🔹 Save chat
    cursor.execute(
        "INSERT INTO chat_history (user_id, message, reply) VALUES (?, ?, ?)",
        (user_id, message, reply)
    )
    conn.commit()
    conn.close()

    return jsonify({"reply": reply})

# Chat history API
@app.route('/chat-history', methods=['GET'])
def chat_history():
    from flask import session
    import sqlite3

    user_id = session.get('user_id', 1)  # Default to user 1 if not logged in

    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()

    cursor.execute(
        "SELECT message, reply FROM chat_history WHERE user_id=?",
        (user_id,)
    )

    rows = cursor.fetchall()
    conn.close()

    chats = [{"message": r[0], "reply": r[1]} for r in rows]

    return jsonify(chats)

@app.route('/api/tweets/<int:tweet_id>', methods=['DELETE'])
def delete_tweet(tweet_id):
    conn = sqlite3.connect('posts.db')
    cursor = conn.cursor()
    cursor.execute("DELETE FROM posts WHERE id = ?", (tweet_id,))
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Tweet deleted'})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
