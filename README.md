# 📧 Email Scheduler - Advanced Neon Edition

<div align="center">

![Version](https://img.shields.io/badge/version-3.0.0-00f5ff?style=for-the-badge)
![Node](https://img.shields.io/badge/node-%3E%3D14.0.0-0066ff?style=for-the-badge)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-13+-8b00ff?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-00ff88?style=for-the-badge)

**A stunning automated email scheduling system with database persistence, multiple time units, and a premium neon-themed interface featuring cyan, blue, and violet gradients.**

[Features](#-features) • [Installation](#-installation) • [Usage](#-usage) • [API](#-api-documentation) • [Screenshots](#-screenshots)

</div>

---

## ✨ Features

### 🎯 **Core Functionality**

- **📅 Flexible Time Scheduling** - Schedule emails with multiple time units:
  - ⏱️ **Seconds** - For rapid testing and immediate sending
  - ⏰ **Minutes** - For short-term campaigns
  - 🕐 **Hours** - For daily updates and reminders
  - 📆 **Days** - For weekly/monthly newsletters

- **💾 Database Persistence** - PostgreSQL integration ensures:
  - ✅ Emails continue after server restart
  - ✅ Emails continue after system shutdown
  - ✅ Real-time progress tracking
  - ✅ Complete job history and status

- **🔄 Automatic Job Recovery** - Smart recovery system:
  - Automatically resumes all active schedules on server start
  - Picks up exactly where it left off
  - No emails lost or duplicated

- **📊 Multiple Concurrent Jobs** - Run unlimited email schedules simultaneously:
  - Each job tracked independently
  - Separate cron jobs for each schedule
  - Isolated progress monitoring

### 📎 **Advanced Features**

- **📁 File Attachments** - Send files with your emails:
  - 🖼️ Images (JPG, PNG, GIF, WebP, SVG)
  - 📄 Documents (PDF, DOC, DOCX, TXT, RTF)
  - 📊 Spreadsheets (XLS, XLSX, CSV)
  - 📦 Archives (ZIP, RAR)
  - Maximum 10MB per file, 25MB total

- **⏰ Intelligent Cron Scheduling** - Automatic cron expression generation:
  - Seconds: `*/X * * * * *`
  - Minutes: `*/X * * * *`
  - Hours: `0 */X * * *`
  - Days: `0 0 */X * *`

- **📈 Real-time Monitoring** - Track everything:
  - Total scheduled emails
  - Emails sent count
  - Average interval statistics
  - Detailed activity logs

### 🎨 **Premium UI/UX**

- **🌈 Neon Gradient Theme** - Stunning visual design:
  - Cyan (#00f5ff) → Blue (#0066ff) → Violet (#8b00ff)
  - Glassmorphism effects with backdrop blur
  - Animated floating gradient orbs
  - Smooth transitions and micro-animations

- **✨ Interactive Elements**:
  - Neon glow effects on hover
  - Animated buttons with ripple effects
  - Custom styled select dropdowns
  - Toast notifications for feedback
  - Real-time activity log updates

- **📱 Fully Responsive** - Works perfectly on:
  - Desktop computers
  - Tablets
  - Mobile devices

- **⌨️ Keyboard Shortcuts**:
  - `Ctrl/Cmd + Enter` - Submit email form
  - `Ctrl/Cmd + K` - Clear activity logs

### 🔧 **Technical Features**

- **🚀 Node.js Backend** - Fast and efficient:
  - Express.js web framework
  - RESTful API design
  - Async/await for better performance

- **📧 Gmail Integration** - Reliable email delivery:
  - Nodemailer with Gmail SMTP
  - App Password authentication
  - Secure email sending

- **🗄️ PostgreSQL Database** - Robust data storage:
  - Connection pooling for performance
  - Automatic schema initialization
  - JSONB for flexible attachment storage
  - Indexed queries for speed

- **🔒 Security**:
  - Environment variables for sensitive data
  - Input validation
  - File type restrictions
  - Size limit enforcement

---

## 🏗️ Project Structure

```
Email_System/
├── backend/
│   ├── server.js              # Main Express server with email scheduling
│   ├── database.js            # PostgreSQL connection and queries
│   ├── schema.sql             # Database schema
│   ├── package.json           # Backend dependencies
│   ├── .env                   # Environment variables (not in git)
│   ├── uploads/               # Temporary file storage
│   └── DATABASE_SETUP.md      # Database setup guide
│
├── frontend/
│   ├── index.html             # Main HTML structure
│   ├── style.css              # Premium neon-themed styles
│   ├── script.js              # Frontend logic & API integration
│   └── QUICK_START.md         # Frontend guide
│
├── README.md                  # This file
└── POSTGRESQL_SETUP_COMPLETE.md
```

---

## 🚀 Installation

### **Prerequisites**

Before you begin, ensure you have:

- ✅ **Node.js** (v14 or higher) - [Download](https://nodejs.org/)
- ✅ **PostgreSQL** (v13 or higher) - [Download](https://www.postgresql.org/download/)
- ✅ **Gmail Account** with App Password - [Setup Guide](https://support.google.com/accounts/answer/185833)

### **Step 1: Clone or Download**

```bash
cd Email_System
```

### **Step 2: Install Backend Dependencies**

```bash
cd backend
npm install
```

**Dependencies installed:**
- `express` - Web framework
- `nodemailer` - Email sending
- `node-cron` - Task scheduling
- `pg` - PostgreSQL client
- `multer` - File upload handling
- `dotenv` - Environment configuration

### **Step 3: Configure Environment Variables**

Edit `backend/.env` file:

```env
# Server Configuration
PORT=3000

# Email Configuration (Gmail)
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password

# Database Configuration (PostgreSQL)
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=your-postgres-password
DB_NAME=sendEmail
DB_PORT=5432
```

> **📝 Note**: To get a Gmail App Password:
> 1. Go to [Google Account Settings](https://myaccount.google.com/)
> 2. Enable 2-Factor Authentication
> 3. Generate an App Password for "Mail"
> 4. Use that 16-character password in `.env`

### **Step 4: Setup Database**

The database will be created automatically when you start the server!

**Manual setup (optional):**
```sql
CREATE DATABASE sendEmail;
```

### **Step 5: Start the Server**

```bash
cd backend
npm start
```

**Expected output:**
```
🚀 Starting Email Scheduler Server...
✅ Database initialized successfully
✅ Server running on http://localhost:3000
📭 No active email schedules to recover.
```

### **Step 6: Open Frontend**

Simply open `frontend/index.html` in your browser, or use a local server:

```bash
cd frontend

# Using Python
python -m http.server 8080

# Or using Node.js
npx http-server -p 8080
```

Then visit: `http://localhost:8080`

---

## 📖 Usage

### **Scheduling Your First Email**

1. **Fill in the Email Form:**
   - **Recipient Email**: Enter the recipient's email address
   - **Subject**: Email subject line
   - **Message**: Email body content
   - **Attachments** (Optional): Drag & drop or browse files
   - **Send Count**: Number of times to send (1-100)
   - **Time Interval**: Interval value (e.g., 10)
   - **Time Unit**: Select unit (Seconds/Minutes/Hours/Days)

2. **Click "Schedule Email"** or press `Ctrl+Enter`

3. **Monitor Activity:**
   - View real-time stats in Activity Monitor
   - Check Activity Log for detailed status
   - See success/error notifications

### **Example Scenarios**

#### Quick Test (10 seconds interval)
```
Send Count: 3
Time Interval: 10
Time Unit: Seconds
```
→ Sends 3 emails, 10 seconds apart

#### Daily Newsletter (24 hours interval)
```
Send Count: 7
Time Interval: 24
Time Unit: Hours
```
→ Sends 7 emails, once per day

#### Weekly Update (7 days interval)
```
Send Count: 4
Time Interval: 7
Time Unit: Days
```
→ Sends 4 emails, once per week

### **Job Recovery After Restart**

1. Schedule an email (e.g., 5 times, 1 minute interval)
2. Wait for 2 emails to send
3. Stop the server (Ctrl+C)
4. Restart the server
5. ✅ Remaining 3 emails continue automatically!

---

## 🔌 API Documentation

### **POST `/send-email`**

Schedule emails to be sent automatically.

**Request Body:**

```json
{
  "to": "recipient@example.com",
  "subject": "Email Subject",
  "message": "Email message content",
  "sendCount": 5,
  "timeInterval": 2,
  "timeUnit": "minutes",
  "attachments": []
}
```

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `to` | string | ✅ Yes | Recipient email address |
| `subject` | string | ✅ Yes | Email subject |
| `message` | string | ✅ Yes | Email body content |
| `sendCount` | integer | ❌ No | Number of emails to send (default: 3) |
| `timeInterval` | integer | ❌ No | Time between emails (default: 10) |
| `timeUnit` | string | ❌ No | Time unit: `seconds`, `minutes`, `hours`, `days` (default: `seconds`) |
| `attachments` | array | ❌ No | Array of uploaded file metadata |

**Success Response:**

```json
{
  "success": true,
  "message": "Email scheduled successfully! ✔",
  "emailId": 1,
  "configuration": {
    "recipient": "recipient@example.com",
    "frequency": "5 times",
    "interval": "2 minutes",
    "attachments": "0 file(s)",
    "cronExpression": "*/2 * * * *"
  }
}
```

**Error Response:**

```json
{
  "error": "to, subject and message are required"
}
```

### **POST `/upload-files`**

Upload files to be attached to emails.

**Request:** `multipart/form-data` with files

**Response:**

```json
{
  "success": true,
  "message": "2 file(s) uploaded successfully",
  "files": [
    {
      "originalName": "document.pdf",
      "filename": "1234567890-document.pdf",
      "path": "/path/to/uploads/1234567890-document.pdf",
      "size": 102400,
      "mimetype": "application/pdf"
    }
  ]
}
```

---

## 🎨 Design Features

### **Color Palette**

| Color | Hex Code | Usage |
|-------|----------|-------|
| **Neon Cyan** | `#00f5ff` | Primary accent, borders, icons |
| **Neon Blue** | `#0066ff` | Secondary accent, buttons |
| **Neon Violet** | `#8b00ff` | Tertiary accent, highlights |
| **Background** | `#0a0a0f` | Deep dark base |
| **Cards** | `rgba(18, 18, 26, 0.8)` | Translucent glassmorphism |
| **Success** | `#00ff88` | Success messages |
| **Error** | `#ff0055` | Error messages |

### **Typography**

- **Headings**: [Orbitron](https://fonts.google.com/specimen/Orbitron) - Futuristic, tech-inspired
- **Body**: [Inter](https://fonts.google.com/specimen/Inter) - Clean, modern, readable

### **Effects**

- ✨ Glassmorphism cards with backdrop blur
- 🌟 Neon glow shadows on interactive elements
- 🌊 Animated floating gradient orbs
- 💫 Smooth transitions (0.3s ease)
- 🎯 Hover effects with glowing borders
- 🔄 Button ripple animations

---

## 🗄️ Database Schema

### **Table: `scheduled_emails`**

```sql
CREATE TABLE scheduled_emails (
    id SERIAL PRIMARY KEY,
    recipient VARCHAR(255) NOT NULL,
    subject VARCHAR(500) NOT NULL,
    message TEXT NOT NULL,
    sendCount INTEGER NOT NULL,
    currentCount INTEGER DEFAULT 0,
    timeInterval INTEGER NOT NULL,
    timeUnit VARCHAR(20) NOT NULL,
    attachments JSONB,
    status VARCHAR(20) DEFAULT 'active',
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    lastSentAt TIMESTAMP NULL,
    completedAt TIMESTAMP NULL
);
```

**Indexes:**
- `idx_status` on `status` column
- `idx_created` on `createdAt` column

---

## 🛠️ Technologies Used

### **Backend**

| Technology | Version | Purpose |
|------------|---------|---------|
| **Node.js** | v14+ | Runtime environment |
| **Express** | ^4.18.2 | Web framework |
| **Nodemailer** | ^6.9.7 | Email sending |
| **node-cron** | ^3.0.3 | Task scheduling |
| **PostgreSQL** | v13+ | Database |
| **pg** | ^8.11.3 | PostgreSQL client |
| **Multer** | ^1.4.5 | File upload handling |
| **dotenv** | ^16.3.1 | Environment configuration |

### **Frontend**

| Technology | Purpose |
|------------|---------|
| **HTML5** | Semantic markup |
| **CSS3** | Advanced styling with gradients, animations |
| **Vanilla JavaScript** | No frameworks, pure JS |
| **Google Fonts** | Orbitron & Inter fonts |
| **LocalStorage API** | Data persistence |

---

## 🔒 Security Best Practices

- ✅ Never commit `.env` file to version control
- ✅ Use Gmail App Passwords, not your actual password
- ✅ Validate and sanitize all user inputs
- ✅ File type restrictions for uploads
- ✅ File size limits enforced (10MB per file, 25MB total)
- ✅ CORS configured (restrict in production)
- ✅ Database connection pooling for security

---

## 🐛 Troubleshooting

### **Backend won't start?**

**Issue**: Port 3000 already in use  
**Solution**: 
```bash
# Find process using port 3000
netstat -ano | findstr :3000

# Kill the process (replace PID)
taskkill /PID <process_id> /F
```

**Issue**: Database connection error  
**Solution**: 
- Check if PostgreSQL is running
- Verify credentials in `.env`
- Ensure database `sendEmail` exists

### **Emails not sending?**

**Issue**: Authentication failed  
**Solution**:
- Verify Gmail App Password is correct
- Check if 2FA is enabled on Google account
- Ensure internet connection is stable

**Issue**: Emails going to spam  
**Solution**:
- Use a verified sender email
- Avoid spam trigger words in subject/message
- Send to recipients who expect your emails

### **Frontend not connecting?**

**Issue**: CORS errors  
**Solution**:
- Ensure backend is running on port 3000
- Check browser console for errors
- Verify `API_URL` in `script.js` matches backend URL

---

## 📊 Performance

- **Email Sending**: Up to 100 emails per schedule
- **Concurrent Jobs**: Unlimited simultaneous schedules
- **Database**: Connection pooling for optimal performance
- **File Uploads**: Chunked upload for large files
- **Frontend**: Optimized with debouncing and throttling

---

## 📝 Scripts

```bash
# Start server
npm start

# Start with auto-reload (development)
npm run dev
```

---

## 🤝 Contributing

Contributions are welcome! Feel free to:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---


## 📄 Screenshots

<img width="1893" height="883" alt="image" src="https://github.com/user-attachments/assets/82d2104a-6ef0-4296-bac5-b487428b5107" />

---
<img width="1890" height="873" alt="image" src="https://github.com/user-attachments/assets/5052d160-fa88-49d7-9d33-fa17f00310d6" />


---
<img width="1894" height="880" alt="image" src="https://github.com/user-attachments/assets/0e923536-f109-4153-ae22-b0738c84c556" />


---

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

---

## 👨‍💻 Author

Built with Muhammad Asad ♥ using Node.js, PostgreSQL & Neon Design

---

## 🎯 Future Enhancements

- [ ] Email templates support
- [ ] HTML email formatting
- [ ] Email scheduling calendar view
- [ ] Multiple recipient support
- [ ] Email analytics dashboard
- [ ] Export/Import schedules
- [ ] Dark/Light theme toggle
- [ ] Multi-language support

---

<div align="center">

**⭐ If you like this project, please give it a star! ⭐**

**Enjoy scheduling emails with style! 🚀✨**

</div>
