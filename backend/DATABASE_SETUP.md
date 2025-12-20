# Email System Enhancement - Database Setup Guide

## Quick Setup

### Option 1: Automatic Setup (Recommended)
The database will be created automatically when you start the server. Just make sure:
1. MySQL is running
2. Your `.env` file has correct credentials

### Option 2: Manual Setup
If automatic setup fails, run this in MySQL:

```sql
CREATE DATABASE IF NOT EXISTS sendEmail CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## Database Configuration

Update your `.env` file with your MySQL credentials:

```env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=sendEmail
```

## Common Issues

### Error: "Access denied for user 'root'@'localhost'"
**Solution**: Update `DB_PASSWORD` in `.env` with your MySQL root password

### Error: "Unknown database 'sendEmail'"
**Solution**: The database will be created automatically. If it fails, create it manually using Option 2 above.

### Error: "connect ECONNREFUSED"
**Solution**: Make sure MySQL server is running
- Windows: Check Services for "MySQL" service
- Start it if it's stopped

## Testing Database Connection

After fixing the configuration, restart the server:
```bash
cd backend
node server.js
```

You should see:
```
✅ Database initialized successfully
✅ Server running on http://localhost:3000
```
