-- PostgreSQL Schema for Email Scheduler
-- Create database if it doesn't exist (run this as postgres superuser)
-- CREATE DATABASE sendEmail;

-- Connect to the database
\c sendEmail;

-- Create scheduled_emails table
CREATE TABLE IF NOT EXISTS scheduled_emails (
    id SERIAL PRIMARY KEY,
    recipient VARCHAR(255) NOT NULL,
    subject VARCHAR(500) NOT NULL,
    message TEXT NOT NULL,
    sendCount INTEGER NOT NULL,
    currentCount INTEGER DEFAULT 0,
    timeInterval INTEGER NOT NULL,
    timeUnit VARCHAR(20) NOT NULL DEFAULT 'seconds' CHECK (timeUnit IN ('seconds', 'minutes', 'hours', 'days')),
    attachments JSONB,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed')),
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    lastSentAt TIMESTAMP NULL,
    completedAt TIMESTAMP NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_status ON scheduled_emails(status);
CREATE INDEX IF NOT EXISTS idx_created ON scheduled_emails(createdAt);

-- Grant permissions (if needed)
-- GRANT ALL PRIVILEGES ON TABLE scheduled_emails TO postgres;
-- GRANT USAGE, SELECT ON SEQUENCE scheduled_emails_id_seq TO postgres;
