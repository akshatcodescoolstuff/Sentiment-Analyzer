import sqlite3

# Test database connection
conn = sqlite3.connect('posts.db')
cursor = conn.cursor()

# Check if table exists
cursor.execute('SELECT name FROM sqlite_master WHERE type="table"')
tables = cursor.fetchall()
print('Tables:', tables)

# Check table structure
cursor.execute('PRAGMA table_info(posts)')
columns = cursor.fetchall()
print('Columns:', columns)

# Check if there's any data
cursor.execute('SELECT COUNT(*) FROM posts')
count = cursor.fetchone()[0]
print('Number of records:', count)

# Show sample data if any
if count > 0:
    cursor.execute('SELECT * FROM posts LIMIT 3')
    sample = cursor.fetchall()
    print('Sample data:', sample)

conn.close()
print('Database connection test completed!')
