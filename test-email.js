// Test Gmail Connection
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
dotenv.config({ path: path.join(__dirname, ".env.local") });
const legacyEnvPath = path.join(__dirname, "backend", ".env");
if (fs.existsSync(legacyEnvPath)) {
    dotenv.config({ path: legacyEnvPath });
}

console.log("Testing Gmail SMTP Connection...\n");
console.log("Email User:", process.env.EMAIL_USER);
console.log("Email Pass:", process.env.EMAIL_PASS ? "***" + process.env.EMAIL_PASS.slice(-4) : "NOT SET");

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

// Verify connection
transporter.verify(function (error, success) {
    if (error) {
        console.log("\n❌ Gmail Connection FAILED:");
        console.log(error);
        console.log("\n📝 Possible Solutions:");
        console.log("1. Make sure 2-Factor Authentication is enabled on your Gmail");
        console.log("2. Generate a new App Password:");
        console.log("   - Go to: https://myaccount.google.com/apppasswords");
        console.log("   - Select 'Mail' and 'Other (Custom name)'");
        console.log("   - Copy the 16-character password");
        console.log("   - Update .env file with: EMAIL_PASS=xxxx xxxx xxxx xxxx");
        console.log("3. Make sure 'Less secure app access' is OFF (use App Password instead)");
    } else {
        console.log("\n✅ Gmail Connection SUCCESS!");
        console.log("Server is ready to send emails");

        // Try sending a test email
        console.log("\n📧 Sending test email...");
        transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_USER, // Send to yourself
            subject: "Test Email - Neon Scheduler",
            text: "If you receive this, your email system is working perfectly! 🎉",
        }, (err, info) => {
            if (err) {
                console.log("\n❌ Test email FAILED:");
                console.log(err);
            } else {
                console.log("\n✅ Test email SENT successfully!");
                console.log("Message ID:", info.messageId);
                console.log("\nCheck your inbox:", process.env.EMAIL_USER);
            }
            process.exit(0);
        });
    }
});
