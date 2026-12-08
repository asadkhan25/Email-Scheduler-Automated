import express from "express";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import cron from "node-cron";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import * as db from "./database.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
dotenv.config({ path: path.join(__dirname, ".env.local") });
const legacyEnvPath = path.join(__dirname, "backend", ".env");
if (fs.existsSync(legacyEnvPath)) {
  dotenv.config({ path: legacyEnvPath });
}

const app = express();
const IS_VERCEL = Boolean(process.env.VERCEL);

// Allowed file extensions
const ALLOWED_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg",
  ".pdf", ".doc", ".docx", ".txt", ".rtf",
  ".xls", ".xlsx", ".csv",
  ".zip", ".rar"
];

// Use memory storage so uploads work on read-only serverless filesystems (Vercel)
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${ext} is not allowed`), false);
    }
  },
  limits: {
    fileSize: IS_VERCEL ? 3.5 * 1024 * 1024 : 10 * 1024 * 1024,
    files: 10
  }
});

// CORS middleware
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json({ limit: "6mb" }));

// Serve static frontend locally (on Vercel, public/ is served automatically by CDN)
const publicDir = path.join(__dirname, "public");
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}

function getTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error("EMAIL_USER and EMAIL_PASS environment variables are required");
  }
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

// Active in-memory cron jobs (used only in local long-running mode)
const activeJobs = new Map();
let isProcessingDue = false;

function computeNextSendAt(fromDate, interval, unit) {
  const base = fromDate.getTime();
  const multipliers = {
    seconds: 1000,
    minutes: 60 * 1000,
    hours: 60 * 60 * 1000,
    days: 24 * 60 * 60 * 1000
  };
  const ms = interval * (multipliers[unit] || 1000);
  return new Date(base + ms);
}

function getCronExpression(interval, unit) {
  switch (unit) {
    case "seconds":
      return `*/${interval} * * * * *`;
    case "minutes":
      return `*/${interval} * * * *`;
    case "hours":
      return `0 */${interval} * * *`;
    case "days":
      return `0 0 */${interval} * *`;
    default:
      return `*/${interval} * * * * *`;
  }
}

function formatTimeDisplay(interval, unit) {
  const unitLabel = interval === 1 ? unit.slice(0, -1) : unit;
  return `${interval} ${unitLabel}`;
}

async function sendEmail(to, subject, message, attachments = []) {
  const transporter = getTransporter();
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to,
    subject,
    text: message
  };

  if (attachments && attachments.length > 0) {
    mailOptions.attachments = attachments
      .map(file => {
        if (file.contentBase64) {
          return {
            filename: file.originalName,
            content: Buffer.from(file.contentBase64, "base64"),
            contentType: file.mimetype
          };
        }
        if (file.path && fs.existsSync(file.path)) {
          return {
            filename: file.originalName,
            path: file.path
          };
        }
        return null;
      })
      .filter(Boolean);
  }

  return await transporter.sendMail(mailOptions);
}

// Process a single scheduled email occurrence
async function processSingleEmailJob(emailRecord) {
  const currentEmail = await db.getEmailById(emailRecord.id);
  if (!currentEmail || currentEmail.status !== "active") {
    return { id: emailRecord.id, status: "skipped" };
  }

  if (currentEmail.currentCount >= currentEmail.sendCount) {
    await db.completeEmail(currentEmail.id);
    return { id: currentEmail.id, status: "completed" };
  }

  try {
    await sendEmail(
      currentEmail.recipient,
      currentEmail.subject,
      currentEmail.message,
      currentEmail.attachments
    );

    const newCount = currentEmail.currentCount + 1;
    const nextSendAt = computeNextSendAt(
      new Date(),
      currentEmail.timeInterval,
      currentEmail.timeUnit
    );

    await db.updateEmailProgress(currentEmail.id, nextSendAt);

    if (newCount >= currentEmail.sendCount) {
      await db.completeEmail(currentEmail.id);
    }

    console.log(
      `📨 Email ${newCount}/${currentEmail.sendCount} sent → ${currentEmail.recipient}`
    );
    return { id: currentEmail.id, status: "sent", count: newCount };
  } catch (err) {
    console.error(`❌ Error sending email for job ${currentEmail.id}:`, err.message);
    await db.failEmail(currentEmail.id, err.message);
    return { id: currentEmail.id, status: "failed", error: err.message };
  }
}

// Process all due emails (called by Vercel Schedule /api/cron)
async function processDueEmails() {
  if (isProcessingDue) {
    return { skipped: true, reason: "already_processing" };
  }
  isProcessingDue = true;
  try {
    const dueEmails = await db.getDueEmails();
    const results = [];
    for (const email of dueEmails) {
      const result = await processSingleEmailJob(email);
      results.push(result);
    }
    return { processed: results.length, results };
  } finally {
    isProcessingDue = false;
  }
}

// Start an in-memory cron job when running as a persistent local server
function startLocalEmailJob(emailId, emailData) {
  if (IS_VERCEL) return null;

  const cronExpression = getCronExpression(emailData.timeInterval, emailData.timeUnit);
  const job = cron.schedule(cronExpression, async () => {
    const result = await processSingleEmailJob({ id: emailId });
    if (result.status === "completed" || result.status === "skipped" || result.status === "failed") {
      job.stop();
      activeJobs.delete(emailId);
    }
  });

  activeJobs.set(emailId, { cronJob: job, emailData });
  return job;
}

async function recoverActiveJobs() {
  if (IS_VERCEL) return;
  try {
    const activeEmails = await db.getAllActiveEmails();
    if (activeEmails.length === 0) {
      console.log("📭 No active email schedules to recover.");
      return;
    }

    console.log(`\n🔄 Recovering ${activeEmails.length} active email schedule(s)...\n`);
    for (const email of activeEmails) {
      const timeDisplay = formatTimeDisplay(email.timeInterval, email.timeUnit);
      console.log(
        `   ✓ Recovered: ${email.recipient} - ${email.currentCount}/${email.sendCount} sent - Interval: ${timeDisplay}`
      );
      startLocalEmailJob(email.id, email);
    }
    console.log("\n✅ All active jobs recovered successfully\n");
  } catch (error) {
    console.error("❌ Error recovering active jobs:", error.message);
  }
}

// Health check
app.get(["/api/health", "/health"], async (req, res) => {
  try {
    await db.initializeDatabase();
    res.json({
      ok: true,
      environment: IS_VERCEL ? "vercel" : "local",
      emailConfigured: Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS)
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// File upload endpoint
const handleUploadFiles = (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    const totalSize = req.files.reduce((sum, file) => sum + file.size, 0);
    const maxTotalSize = IS_VERCEL ? 3.5 * 1024 * 1024 : 25 * 1024 * 1024;

    if (totalSize > maxTotalSize) {
      const limitLabel = IS_VERCEL ? "3.5MB (Vercel serverless payload limit)" : "25MB";
      return res.status(400).json({
        error: `Total file size exceeds ${limitLabel}. Total size: ${(totalSize / (1024 * 1024)).toFixed(2)}MB`
      });
    }

    const filesData = req.files.map(file => ({
      originalName: file.originalname,
      filename: `${Date.now()}-${Math.round(Math.random() * 1e9)}-${file.originalname}`,
      size: file.size,
      mimetype: file.mimetype,
      contentBase64: file.buffer.toString("base64")
    }));

    console.log(`📎 ${req.files.length} file(s) prepared successfully`);
    return res.json({
      success: true,
      message: `${req.files.length} file(s) uploaded successfully`,
      files: filesData
    });
  } catch (error) {
    console.error("❌ File upload error:", error.message);
    return res.status(500).json({ error: error.message });
  }
};

app.post(["/upload-files", "/api/upload-files"], upload.array("files", 10), handleUploadFiles);

// Schedule email endpoint
const handleScheduleEmail = async (req, res) => {
  try {
    const {
      to,
      subject,
      message,
      sendCount = 3,
      timeInterval = 10,
      timeUnit = "seconds",
      attachments = []
    } = req.body;

    if (!to || !subject || !message) {
      return res.status(400).json({ error: "to, subject and message are required" });
    }

    const emailFrequency = parseInt(sendCount, 10);
    const emailInterval = parseInt(timeInterval, 10);

    if (isNaN(emailFrequency) || emailFrequency < 1 || emailFrequency > 100) {
      return res.status(400).json({ error: "Send Count must be between 1 and 100" });
    }

    if (isNaN(emailInterval) || emailInterval < 1) {
      return res.status(400).json({ error: "Time Interval must be a positive number" });
    }

    const validUnits = ["seconds", "minutes", "hours", "days"];
    if (!validUnits.includes(timeUnit)) {
      return res.status(400).json({ error: "Time unit must be one of: seconds, minutes, hours, days" });
    }

    const nextSendAt = computeNextSendAt(new Date(), emailInterval, timeUnit);

    const emailId = await db.createScheduledEmail({
      recipient: to,
      subject,
      message,
      sendCount: emailFrequency,
      timeInterval: emailInterval,
      timeUnit,
      attachments,
      nextSendAt
    });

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

    startLocalEmailJob(emailId, emailData);

    const cronExpression = getCronExpression(emailInterval, timeUnit);
    const timeDisplay = formatTimeDisplay(emailInterval, timeUnit);

    return res.json({
      success: true,
      message: "Email scheduled successfully! ✔",
      emailId,
      mode: IS_VERCEL ? "vercel-scheduled" : "local-cron",
      configuration: {
        recipient: to,
        frequency: `${emailFrequency} times`,
        interval: timeDisplay,
        attachments: `${attachments.length} file(s)`,
        cronExpression,
        nextSendAt: nextSendAt.toISOString()
      }
    });
  } catch (error) {
    console.error("❌ Error scheduling email:", error.message);
    return res.status(500).json({ error: error.message });
  }
};

app.post(["/send-email", "/api/send-email"], handleScheduleEmail);

// Fetch real schedule status & stats from DB
app.get(["/schedules", "/api/schedules"], async (req, res) => {
  try {
    const schedules = await db.getRecentSchedules(50);
    const totalScheduled = schedules.length;
    const emailsSent = schedules.reduce((sum, item) => sum + (item.currentCount || 0), 0);

    const avgIntervalSeconds = totalScheduled > 0
      ? Math.round(
          schedules.reduce((sum, item) => {
            const mult = { seconds: 1, minutes: 60, hours: 3600, days: 86400 }[item.timeUnit] || 1;
            return sum + item.timeInterval * mult;
          }, 0) / totalScheduled
        )
      : 0;

    res.json({
      success: true,
      stats: {
        totalScheduled,
        emailsSent,
        avgIntervalSeconds
      },
      schedules
    });
  } catch (error) {
    console.error("❌ Error fetching schedules:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// Delete / cancel a schedule
app.delete(["/schedules/:id", "/api/schedules/:id"], async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid schedule ID" });
    }
    const existing = activeJobs.get(id);
    if (existing) {
      existing.cronJob.stop();
      activeJobs.delete(id);
    }
    await db.deleteEmail(id);
    res.json({ success: true, message: "Schedule deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Cron / Vercel Schedules endpoint to process due emails
app.get("/api/cron", async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (IS_VERCEL) {
    if (!cronSecret || req.headers.authorization !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  } else if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}` && req.query.secret !== cronSecret) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const summary = await processDueEmails();
    return res.json({ success: true, ...summary });
  } catch (error) {
    console.error("❌ Cron execution error:", error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Manual trigger from UI (sends any emails whose nextSendAt <= NOW)
app.post("/api/schedules/process", async (req, res) => {
  try {
    const summary = await processDueEmails();
    return res.json({ success: true, ...summary });
  } catch (error) {
    console.error("❌ Manual process error:", error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Fallback to index.html for local static serving
app.get("/", (req, res) => {
  const indexPath = path.join(publicDir, "index.html");
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  return res.json({ ok: true, service: "Email Scheduler API" });
});

// Error handler (including Multer file size/type errors)
app.use((err, req, res, next) => {
  console.error("❌ Express error:", err.message);
  res.status(400).json({ error: err.message });
});

// Start HTTP server only when running locally (not in Vercel serverless)
if (!IS_VERCEL) {
  const PORT = process.env.PORT || 3000;
  (async () => {
    try {
      console.log("🚀 Starting Email Scheduler Server...\n");
      await db.initializeDatabase();
      app.listen(PORT, async () => {
        console.log(`✅ Server running on http://localhost:${PORT}\n`);
        await recoverActiveJobs();
      });
    } catch (error) {
      console.error("❌ Failed to start server:", error.message);
      process.exit(1);
    }
  })();
}

export default app;
