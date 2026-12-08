import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
dotenv.config({ path: path.join(__dirname, '.env.local') });
const legacyEnvPath = path.join(__dirname, 'backend', '.env');
if (fs.existsSync(legacyEnvPath)) {
    dotenv.config({ path: legacyEnvPath });
}

let pool = null;
let initPromise = null;

function getConnectionString() {
    return (
        process.env.DATABASE_URL_POOLED ||
        process.env.DATABASE_URL ||
        process.env.POSTGRES_URL ||
        null
    );
}

export function getPool() {
    if (!pool) {
        const connectionString = getConnectionString();
        if (connectionString) {
            pool = new Pool({
                connectionString,
                ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
                    ? false
                    : { rejectUnauthorized: false },
                max: 5,
                idleTimeoutMillis: 30000,
                connectionTimeoutMillis: 10000,
            });
        } else {
            pool = new Pool({
                host: process.env.DB_HOST || 'localhost',
                user: process.env.DB_USER || 'postgres',
                password: process.env.DB_PASSWORD || '',
                database: process.env.DB_NAME || 'sendEmail',
                port: parseInt(process.env.DB_PORT || '5432', 10),
                max: 10,
                idleTimeoutMillis: 30000,
                connectionTimeoutMillis: 5000,
            });
        }
    }
    return pool;
}

function mapEmailRow(row) {
    if (!row) return null;
    return {
        id: row.id,
        recipient: row.recipient,
        subject: row.subject,
        message: row.message,
        sendCount: row.sendcount ?? row.sendCount,
        currentCount: row.currentcount ?? row.currentCount ?? 0,
        timeInterval: row.timeinterval ?? row.timeInterval,
        timeUnit: row.timeunit ?? row.timeUnit,
        attachments: row.attachments || [],
        status: row.status,
        nextSendAt: row.nextsendat ?? row.nextSendAt ?? null,
        lastError: row.lasterror ?? row.lastError ?? null,
        createdAt: row.createdat ?? row.createdAt,
        lastSentAt: row.lastsentat ?? row.lastSentAt ?? null,
        completedAt: row.completedat ?? row.completedAt ?? null,
    };
}

export async function initializeDatabase() {
    if (initPromise) return initPromise;

    initPromise = (async () => {
        const client = await getPool().connect();
        try {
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
                    attachments JSONB DEFAULT '[]'::jsonb,
                    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed')),
                    nextSendAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    lastError TEXT NULL,
                    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    lastSentAt TIMESTAMP NULL,
                    completedAt TIMESTAMP NULL
                );
            `);

            // Safe migrations for pre-existing tables
            await client.query(`ALTER TABLE scheduled_emails ADD COLUMN IF NOT EXISTS nextSendAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`);
            await client.query(`ALTER TABLE scheduled_emails ADD COLUMN IF NOT EXISTS lastError TEXT NULL;`);

            await client.query(`CREATE INDEX IF NOT EXISTS idx_status ON scheduled_emails(status);`);
            await client.query(`CREATE INDEX IF NOT EXISTS idx_created ON scheduled_emails(createdAt);`);
            await client.query(`CREATE INDEX IF NOT EXISTS idx_next_send ON scheduled_emails(status, nextSendAt);`);

            console.log('✅ Database initialized successfully');
        } catch (error) {
            initPromise = null;
            console.error('❌ Database initialization error:', error.message);
            throw error;
        } finally {
            client.release();
        }
    })();

    return initPromise;
}

export async function createScheduledEmail(emailData) {
    await initializeDatabase();
    const { recipient, subject, message, sendCount, timeInterval, timeUnit, attachments, nextSendAt } = emailData;

    const result = await getPool().query(
        `INSERT INTO scheduled_emails
         (recipient, subject, message, sendCount, timeInterval, timeUnit, attachments, nextSendAt)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
            recipient,
            subject,
            message,
            sendCount,
            timeInterval,
            timeUnit,
            JSON.stringify(attachments || []),
            nextSendAt || new Date()
        ]
    );

    console.log(`📝 Email schedule saved to database (ID: ${result.rows[0].id})`);
    return result.rows[0].id;
}

export async function getAllActiveEmails() {
    await initializeDatabase();
    const result = await getPool().query(
        `SELECT * FROM scheduled_emails WHERE status = 'active' ORDER BY createdAt ASC`
    );
    return result.rows.map(mapEmailRow);
}

export async function getDueEmails() {
    await initializeDatabase();
    const result = await getPool().query(
        `SELECT * FROM scheduled_emails
         WHERE status = 'active' AND (nextSendAt IS NULL OR nextSendAt <= NOW())
         ORDER BY nextSendAt ASC NULLS FIRST`
    );
    return result.rows.map(mapEmailRow);
}

export async function getRecentSchedules(limit = 50) {
    await initializeDatabase();
    const result = await getPool().query(
        `SELECT id, recipient, subject, sendCount, currentCount, timeInterval, timeUnit,
                status, nextSendAt, lastError, createdAt, lastSentAt, completedAt,
                COALESCE(jsonb_array_length(attachments), 0) AS attachmentCount
         FROM scheduled_emails
         ORDER BY createdAt DESC
         LIMIT $1`,
        [limit]
    );
    return result.rows.map(row => ({
        ...mapEmailRow(row),
        attachmentCount: parseInt(row.attachmentcount ?? 0, 10)
    }));
}

export async function updateEmailProgress(id, nextSendAt = null) {
    await initializeDatabase();
    await getPool().query(
        `UPDATE scheduled_emails
         SET currentCount = currentCount + 1,
             lastSentAt = CURRENT_TIMESTAMP,
             nextSendAt = COALESCE($2, nextSendAt),
             lastError = NULL
         WHERE id = $1`,
        [id, nextSendAt]
    );
}

export async function completeEmail(id) {
    await initializeDatabase();
    await getPool().query(
        `UPDATE scheduled_emails
         SET status = 'completed',
             completedAt = CURRENT_TIMESTAMP,
             attachments = '[]'::jsonb
         WHERE id = $1`,
        [id]
    );
    console.log(`✅ Email schedule completed (ID: ${id})`);
}

export async function failEmail(id, errorMessage) {
    try {
        await initializeDatabase();
        await getPool().query(
            `UPDATE scheduled_emails
             SET status = 'failed',
                 lastError = $2
             WHERE id = $1`,
            [id, errorMessage]
        );
        console.log(`❌ Email schedule failed (ID: ${id}): ${errorMessage}`);
    } catch (error) {
        console.error('❌ Error marking email as failed:', error.message);
    }
}

export async function deleteEmail(id) {
    await initializeDatabase();
    await getPool().query(`DELETE FROM scheduled_emails WHERE id = $1`, [id]);
    console.log(`🗑️  Email schedule deleted (ID: ${id})`);
}

export async function getEmailById(id) {
    await initializeDatabase();
    const result = await getPool().query(
        `SELECT * FROM scheduled_emails WHERE id = $1`,
        [id]
    );
    if (result.rows.length === 0) return null;
    return mapEmailRow(result.rows[0]);
}

export default getPool;
