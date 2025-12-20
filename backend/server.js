import express from "express";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import cron from "node-cron";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import * as db from "./database.js";

dotenv.config();

const app = express();

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});

// File filter for allowed types
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg",
    ".pdf", ".doc", ".docx", ".txt", ".rtf",
    ".xls", ".xlsx", ".csv",
    ".zip", ".rar"
  ];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${ext} is not allowed`), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB per file
    files: 10 // Maximum 10 files
  },
});

// CORS middleware to allow frontend requests
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json());

// Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Email Queue - now stores multiple jobs with database IDs
const activeJobs = new Map(); // Map<emailId, { cronJob, emailData }>

// Function to send email with attachments
async function sendEmail(to, subject, message, attachments = []) {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to,
    subject,
    text: message,
  };

  // Add attachments if provided
  if (attachments && attachments.length > 0) {
    mailOptions.attachments = attachments.map(file => ({
      filename: file.originalName,
      path: file.path
    }));
  }

  return await transporter.sendMail(mailOptions);
}

// Function to delete uploaded files
function deleteFiles(files) {
  if (!files || files.length === 0) return;

  files.forEach(file => {
    try {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
        console.log(`🗑️  Deleted file: ${file.originalName}`);
      }
    } catch (err) {
      console.error(`❌ Error deleting file ${file.originalName}:`, err.message);
    }
  });
}

// File upload endpoint
app.post("/upload-files", upload.array("files", 10), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    // Check total size (25MB limit)
    const totalSize = req.files.reduce((sum, file) => sum + file.size, 0);
    const maxTotalSize = 25 * 1024 * 1024; // 25MB

    if (totalSize > maxTotalSize) {
      // Delete uploaded files
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
      return res.status(400).json({
        error: `Total file size exceeds 25MB limit. Total size: ${(totalSize / (1024 * 1024)).toFixed(2)}MB`
      });
    }

    // Return file metadata
    const filesData = req.files.map(file => ({
      originalName: file.originalname,
      filename: file.filename,
      path: file.path,
      size: file.size,
      mimetype: file.mimetype
    }));

    console.log(`📎 ${req.files.length} file(s) uploaded successfully`);

    return res.json({
      success: true,
      message: `${req.files.length} file(s) uploaded successfully`,
      files: filesData
    });
  } catch (error) {
    console.error("❌ File upload error:", error.message);
    return res.status(500).json({ error: error.message });
  }
});

// Helper function to get cron expression based on time unit
function getCronExpression(interval, unit) {
  switch (unit) {
    case 'seconds':
      return `*/${interval} * * * * *`;
    case 'minutes':
      return `*/${interval} * * * *`;
    case 'hours':
      return `0 */${interval} * * *`;
    case 'days':
      return `0 0 */${interval} * *`;
    default:
      return `*/${interval} * * * * *`;
  }
}

// Helper function to format time display
function formatTimeDisplay(interval, unit) {
  const unitLabel = interval === 1 ? unit.slice(0, -1) : unit; // Remove 's' for singular
  return `${interval} ${unitLabel}`;
}

// Function to start a cron job for an email
function startEmailJob(emailId, emailData) {
  const cronExpression = getCronExpression(emailData.timeInterval, emailData.timeUnit);

  const job = cron.schedule(cronExpression, async () => {
    try {
      // Get current email data from database
      const currentEmail = await db.getEmailById(emailId);

      if (!currentEmail || currentEmail.status !== 'active') {
        console.log(`⏹️  Email job ${emailId} is no longer active. Stopping.`);
        job.stop();
        activeJobs.delete(emailId);
        return;
      }

      if (currentEmail.currentCount >= currentEmail.sendCount) {
        console.log(`\n✅ Sent all ${currentEmail.sendCount} emails for job ${emailId}. Stopping.\n`);
        await db.completeEmail(emailId);
        job.stop();
        activeJobs.delete(emailId);

        // Delete attachment files
        if (currentEmail.attachments && currentEmail.attachments.length > 0) {
          console.log(`🗑️  Cleaning up ${currentEmail.attachments.length} attachment file(s)...`);
          deleteFiles(currentEmail.attachments);
        }
        return;
      }

      // Send email
      await sendEmail(currentEmail.recipient, currentEmail.subject, currentEmail.message, currentEmail.attachments);

      // Update progress in database
      await db.updateEmailProgress(emailId);

      const newCount = currentEmail.currentCount + 1;
      const timestamp = new Date().toLocaleString();
      const attachmentMsg = currentEmail.attachments.length > 0
        ? ` (with ${currentEmail.attachments.length} attachment(s))`
        : '';
      console.log(`📨 Email ${newCount}/${currentEmail.sendCount} sent → ${currentEmail.recipient}${attachmentMsg} [${timestamp}]`);

    } catch (err) {
      console.error(`❌ Error sending email for job ${emailId}:`, err.message);
      await db.failEmail(emailId, err.message);
    }
  });

  activeJobs.set(emailId, { cronJob: job, emailData });
  return job;
}

// Recover active jobs on server start
async function recoverActiveJobs() {
  try {
    const activeEmails = await db.getAllActiveEmails();

    if (activeEmails.length === 0) {
      console.log('📭 No active email schedules to recover.');
      return;
    }

    console.log(`\n🔄 Recovering ${activeEmails.length} active email schedule(s)...\n`);

    for (const email of activeEmails) {
      // Handle PostgreSQL lowercase column names
      const emailData = {
        id: email.id,
        recipient: email.recipient,
        subject: email.subject,
        message: email.message,
        sendCount: email.sendcount || email.sendCount,
        currentCount: email.currentcount || email.currentCount,
        timeInterval: email.timeinterval || email.timeInterval,
        timeUnit: email.timeunit || email.timeUnit,
        attachments: email.attachments || [],
        status: email.status
      };

      const timeDisplay = formatTimeDisplay(emailData.timeInterval, emailData.timeUnit);
      console.log(`   ✓ Recovered: ${emailData.recipient} - ${emailData.currentCount}/${emailData.sendCount} sent - Interval: ${timeDisplay}`);
      startEmailJob(emailData.id, emailData);
    }

    console.log('\n✅ All active jobs recovered successfully\n');
  } catch (error) {
    console.error('❌ Error recovering active jobs:', error.message);
  }
}

// POSTMAN route
app.post("/send-email", async (req, res) => {
  try {
    const { to, subject, message, sendCount = 3, timeInterval = 10, timeUnit = 'seconds', attachments = [] } = req.body;

    if (!to || !subject || !message) {
      return res.status(400).json({ error: "to, subject and message are required" });
    }

    // Validate frequency and interval
    const emailFrequency = parseInt(sendCount);
    const emailInterval = parseInt(timeInterval);

    if (isNaN(emailFrequency) || emailFrequency < 1) {
      return res.status(400).json({ error: "Send Count must be a positive number (kitni dafa email bhejni hai)" });
    }

    if (isNaN(emailInterval) || emailInterval < 1) {
      return res.status(400).json({ error: "Time Interval must be a positive number (kitni door bad bhejni hai)" });
    }

    // Validate time unit
    const validUnits = ['seconds', 'minutes', 'hours', 'days'];
    if (!validUnits.includes(timeUnit)) {
      return res.status(400).json({ error: "Time unit must be one of: seconds, minutes, hours, days" });
    }

    // Save to database
    const emailId = await db.createScheduledEmail({
      recipient: to,
      subject,
      message,
      sendCount: emailFrequency,
      timeInterval: emailInterval,
      timeUnit,
      attachments
    });

    // Start cron job
    const emailData = {
      id: emailId,
      recipient: to,
      subject,
      message,
      sendCount: emailFrequency,
      currentCount: 0,
      timeInterval: emailInterval,
      timeUnit,
      attachments
    };

    startEmailJob(emailId, emailData);

    const cronExpression = getCronExpression(emailInterval, timeUnit);
    const timeDisplay = formatTimeDisplay(emailInterval, timeUnit);
    const attachmentInfo = attachments.length > 0
      ? `with ${attachments.length} attachment(s)`
      : 'without attachments';

    console.log(`\n📧 Email Schedule Configuration:`);
    console.log(`   • Database ID: ${emailId}`);
    console.log(`   • Recipient: ${to}`);
    console.log(`   • Frequency: ${emailFrequency} times`);
    console.log(`   • Interval: ${timeDisplay}`);
    console.log(`   • Attachments: ${attachmentInfo}`);
    console.log(`   • Cron expression: ${cronExpression}\n`);

    return res.json({
      success: true,
      message: `Email scheduled successfully! ✔`,
      emailId,
      configuration: {
        recipient: to,
        frequency: `${emailFrequency} times`,
        interval: timeDisplay,
        attachments: `${attachments.length} file(s)`,
        cronExpression
      }
    });
  } catch (error) {
    console.error('❌ Error scheduling email:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;

// Initialize database and start server
(async () => {
  try {
    console.log('🚀 Starting Email Scheduler Server...\n');

    // Initialize database
    await db.initializeDatabase();

    // Start server
    app.listen(PORT, async () => {
      console.log(`✅ Server running on http://localhost:${PORT}\n`);

      // Recover active jobs after server starts
      await recoverActiveJobs();
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
})();
