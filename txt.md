# 📧 Email Scheduler - Neon Edition

A stunning automated email scheduling system with a premium neon-themed frontend featuring cyan, blue, and violet gradients. Schedule and send emails automatically with customizable intervals and counts.

![Version](https://img.shields.io/badge/version-2.0.0-00f5ff)
![Node](https://img.shields.io/badge/node-%3E%3D14.0.0-0066ff)
![License](https://img.shields.io/badge/license-MIT-8b00ff)

## ✨ Features

### Backend
- 🚀 **Automated Email Scheduling**: Send emails at specified intervals
- ⏰ **Flexible Timing**: Configure send count and time intervals
- 📊 **Real-time Monitoring**: Track email delivery status
- 🔄 **Cron-based Scheduling**: Reliable email delivery using node-cron
- 🌐 **CORS Enabled**: Seamless frontend-backend communication
- 📧 **Gmail Integration**: Uses Nodemailer with Gmail SMTP

### Frontend
- 🎨 **Premium Neon Design**: Stunning gradient theme (Cyan → Blue → Violet)
- ✨ **Glassmorphism Effects**: Modern translucent card designs
- 🌊 **Animated Background**: Dynamic floating gradient orbs
- 📱 **Fully Responsive**: Works perfectly on all devices
- 📈 **Real-time Stats**: Track scheduled emails, sent count, and intervals
- 📝 **Activity Log**: Monitor all email scheduling activities
- 🔔 **Toast Notifications**: Beautiful success/error notifications
- ⌨️ **Keyboard Shortcuts**: Ctrl+Enter to submit, Ctrl+K to clear logs
- 💾 **Local Storage**: Persists stats and logs across sessions

## 🏗️ Project Structure

```
Email_System/
├── backend/
│   ├── server.js           # Express server with email scheduling
│   ├── package.json        # Backend dependencies
│   ├── .env               # Environment variables
│   └── node_modules/      # Backend dependencies
│
├── frontend/
│   ├── index.html         # Main HTML structure
│   ├── style.css          # Premium neon-themed styles
│   └── script.js          # Frontend logic & API integration
│
└── Readme.md             # This file
```

## 🚀 Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Gmail account with App Password

### Installation

1. **Clone or navigate to the project directory**
   ```bash
   cd Email_System
   ```

2. **Setup Backend**
   ```bash
   cd backend
   npm install
   ```

3. **Configure Environment Variables**
   
   Edit `backend/.env` file:
   ```env
   PORT=3000
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   ```

   > **Note**: To get a Gmail App Password:
   > 1. Go to Google Account Settings
   > 2. Enable 2-Factor Authentication
   > 3. Generate an App Password for "Mail"
   > 4. Use that 16-character password in `.env`

### Running the Application

1. **Start the Backend Server**
   ```bash
   cd backend
   npm start
   ```
   
   The server will run on `http://localhost:3000`

2. **Open the Frontend**
   
   Simply open `frontend/index.html` in your browser, or use a local server:
   ```bash
   cd frontend
   # Using Python
   python -m http.server 8080
   
   # Or using Node.js http-server
   npx http-server -p 8080
   ```
   
   Then visit `http://localhost:8080`

## 📖 Usage

### Scheduling Emails

1. **Fill in the form:**
   - **Recipient Email**: Enter the recipient's email address
   - **Subject**: Email subject line
   - **Message**: Email body content
   - **Send Count**: Number of times to send the email (1-100)
   - **Interval**: Time between emails in seconds

2. **Click "Schedule Email"** or press `Ctrl+Enter`

3. **Monitor Activity:**
   - View real-time stats in the Activity Monitor
   - Check the Activity Log for detailed email status
   - See success/error notifications via toast messages

### Keyboard Shortcuts

- `Ctrl/Cmd + Enter`: Submit the email form
- `Ctrl/Cmd + K`: Clear activity logs

## 🔌 API Endpoints

### POST `/send-email`

Schedule emails to be sent automatically.

**Request Body:**
```json
{
  "to": "recipient@example.com",
  "subject": "Email Subject",
  "message": "Email message content",
  "sendCount": 3,
  "timeInterval": 10
}
```

**Response:**
```json
{
  "success": true,
  "message": "Email scheduled successfully! ✔",
  "configuration": {
    "recipient": "recipient@example.com",
    "frequency": "3 times (kitni dafa)",
    "interval": "10 seconds (kitni door bad)",
    "totalTime": "20 seconds approx"
  }
}
```

**Error Response:**
```json
{
  "error": "to, subject and message are required"
}
```

## 🎨 Design Features

### Color Palette
- **Neon Cyan**: `#00f5ff` - Primary accent
- **Neon Blue**: `#0066ff` - Secondary accent
- **Neon Violet**: `#8b00ff` - Tertiary accent
- **Background**: `#0a0a0f` - Deep dark base
- **Cards**: `rgba(18, 18, 26, 0.8)` - Translucent glassmorphism

### Typography
- **Headings**: Orbitron (Futuristic, tech-inspired)
- **Body**: Inter (Clean, modern, readable)

### Effects
- ✨ Glassmorphism cards with backdrop blur
- 🌟 Neon glow shadows on interactive elements
- 🌊 Animated floating gradient orbs
- 💫 Smooth transitions and micro-animations
- 🎯 Hover effects with glowing borders

## 🛠️ Technologies Used

### Backend
- **Node.js**: Runtime environment
- **Express**: Web framework
- **Nodemailer**: Email sending
- **node-cron**: Task scheduling
- **dotenv**: Environment configuration

### Frontend
- **HTML5**: Semantic markup
- **CSS3**: Advanced styling with gradients, animations
- **Vanilla JavaScript**: No frameworks, pure JS
- **Google Fonts**: Orbitron & Inter fonts
- **LocalStorage API**: Data persistence

## 📝 Development

### Backend Scripts
```bash
npm start      # Start the server
npm run dev    # Start with nodemon (auto-reload)
```

### Code Structure

**Backend (`server.js`):**
- Express server setup with CORS
- Nodemailer transporter configuration
- Email queue management
- Cron job scheduling
- API endpoint handling

**Frontend (`script.js`):**
- Form validation
- API integration
- Stats tracking
- Activity logging
- Toast notifications
- Local storage management

## 🔒 Security Notes

- Never commit `.env` file to version control
- Use Gmail App Passwords, not your actual password
- CORS is currently set to `*` for development - restrict in production
- Validate and sanitize all user inputs

## 🐛 Troubleshooting

### Backend not starting?
- Check if port 3000 is available
- Verify `.env` file exists with correct credentials
- Run `npm install` to ensure dependencies are installed

### Emails not sending?
- Verify Gmail App Password is correct
- Check if 2FA is enabled on your Google account
- Ensure internet connection is stable
- Check backend console for error messages

### Frontend not connecting?
- Ensure backend is running on port 3000
- Check browser console for CORS errors
- Verify API_URL in `script.js` matches backend URL

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

## 👨‍💻 Author

Built with ♥ using Node.js & Neon Design

---

**Enjoy scheduling emails with style! 🚀✨**