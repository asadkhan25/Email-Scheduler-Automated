import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';

dotenv.config();

// Create PostgreSQL connection pool
const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sendEmail',
    port: process.env.DB_PORT || 5432,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Initialize database schema
export async function initializeDatabase() {
    try {
        const client = await pool.connect();

        // Create scheduled_emails table
        await client.query(`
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
    `);

        // Create indexes
        await client.query(`
      CREATE INDEX IF NOT EXISTS idx_status ON scheduled_emails(status);
    `);

        await client.query(`
      CREATE INDEX IF NOT EXISTS idx_created ON scheduled_emails(createdAt);
    `);

        client.release();
        console.log('✅ Database initialized successfully');
    } catch (error) {
        console.error('❌ Database initialization error:', error.message);
        throw error;
    }
}

// Create a new scheduled email
export async function createScheduledEmail(emailData) {
    try {
        const { recipient, subject, message, sendCount, timeInterval, timeUnit, attachments } = emailData;

        const result = await pool.query(
            `INSERT INTO scheduled_emails 
       (recipient, subject, message, sendCount, timeInterval, timeUnit, attachments) 
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
            [recipient, subject, message, sendCount, timeInterval, timeUnit, JSON.stringify(attachments || [])]
        );

        console.log(`📝 Email schedule saved to database (ID: ${result.rows[0].id})`);
        return result.rows[0].id;
    } catch (error) {
        console.error('❌ Error creating scheduled email:', error.message);
        throw error;
    }
}

// Get all active scheduled emails
export async function getAllActiveEmails() {
    try {
        const result = await pool.query(
            `SELECT * FROM scheduled_emails WHERE status = 'active' ORDER BY createdAt ASC`
        );

        // Parse JSON attachments
        return result.rows.map(row => ({
            ...row,
            attachments: row.attachments || [],
            sendcount: row.sendcount, // PostgreSQL returns lowercase column names
            currentcount: row.currentcount,
            timeinterval: row.timeinterval,
            timeunit: row.timeunit,
            createdat: row.createdat,
            lastsentat: row.lastsentat,
            completedat: row.completedat
        }));
    } catch (error) {
        console.error('❌ Error fetching active emails:', error.message);
        throw error;
    }
}

// Update email progress (increment sent count)
export async function updateEmailProgress(id) {
    try {
        await pool.query(
            `UPDATE scheduled_emails 
       SET currentCount = currentCount + 1, lastSentAt = CURRENT_TIMESTAMP 
       WHERE id = $1`,
            [id]
        );
    } catch (error) {
        console.error('❌ Error updating email progress:', error.message);
        throw error;
    }
}

// Mark email as completed
export async function completeEmail(id) {
    try {
        await pool.query(
            `UPDATE scheduled_emails 
       SET status = 'completed', completedAt = CURRENT_TIMESTAMP 
       WHERE id = $1`,
            [id]
        );
        console.log(`✅ Email schedule completed (ID: ${id})`);
    } catch (error) {
        console.error('❌ Error completing email:', error.message);
        throw error;
    }
}

// Mark email as failed
export async function failEmail(id, errorMessage) {
    try {
        await pool.query(
            `UPDATE scheduled_emails 
       SET status = 'failed' 
       WHERE id = $1`,
            [id]
        );
        console.log(`❌ Email schedule failed (ID: ${id}): ${errorMessage}`);
    } catch (error) {
        console.error('❌ Error marking email as failed:', error.message);
    }
}

// Delete an email schedule
export async function deleteEmail(id) {
    try {
        await pool.query(`DELETE FROM scheduled_emails WHERE id = $1`, [id]);
        console.log(`🗑️  Email schedule deleted (ID: ${id})`);
    } catch (error) {
        console.error('❌ Error deleting email:', error.message);
        throw error;
    }
}

// Get email by ID
export async function getEmailById(id) {
    try {
        const result = await pool.query(
            `SELECT * FROM scheduled_emails WHERE id = $1`,
            [id]
        );

        if (result.rows.length === 0) return null;

        const row = result.rows[0];
        return {
            id: row.id,
            recipient: row.recipient,
            subject: row.subject,
            message: row.message,
            sendCount: row.sendcount,
            currentCount: row.currentcount,
            timeInterval: row.timeinterval,
            timeUnit: row.timeunit,
            attachments: row.attachments || [],
            status: row.status,
            createdAt: row.createdat,
            lastSentAt: row.lastsentat,
            completedAt: row.completedat
        };
    } catch (error) {
        console.error('❌ Error fetching email by ID:', error.message);
        throw error;
    }
}

export default pool;
