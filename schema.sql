-- PostgreSQL Schema for Email Scheduler

CREATE TABLE IF NOT EXISTS scheduled_emails (
    id SERIAL PRIMARY KEY,
    recipient VARCHAR(255) NOT NULL,
    subject VARCHAR(500) NOT NULL,
    message TEXT NOT NULL,
    sendCount INTEGER NOT NULL,
    currentCount INTEGER DEFAULT 0,
    timeInterval INTEGER NOT NULL,
    timeUnit VARCHAR(20) NOT NULL DEFAULT 'seconds' CHECK (timeUnit IN ('seconds', 'minutes', 'hours', 'days')),
    attachments JSONB DEFAULT '[]'::jsonb,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed')),
    nextSendAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    lastError TEXT NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    lastSentAt TIMESTAMP NULL,
    completedAt TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS idx_status ON scheduled_emails(status);
CREATE INDEX IF NOT EXISTS idx_created ON scheduled_emails(createdAt);
CREATE INDEX IF NOT EXISTS idx_next_send ON scheduled_emails(status, nextSendAt);
