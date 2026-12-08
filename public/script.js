// ==========================================
// NEON EMAIL SCHEDULER - JAVASCRIPT
// ==========================================

// Configuration
const API_URL = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';

// State Management
let stats = {
    totalScheduled: 0,
    emailsSent: 0,
    totalInterval: 0
};
let knownSchedules = new Map();
let pollTimer = null;

// DOM Elements
const emailForm = document.getElementById('emailForm');
const scheduleBtn = document.getElementById('scheduleBtn');
const clearLogsBtn = document.getElementById('clearLogs');
const logContainer = document.getElementById('logContainer');
const toast = document.getElementById('toast');

// File upload elements
const fileInput = document.getElementById('fileInput');
const fileUploadZone = document.getElementById('fileUploadZone');
const filePreviewContainer = document.getElementById('filePreviewContainer');
const filePreviewList = document.getElementById('filePreviewList');
const clearAllFilesBtn = document.getElementById('clearAllFiles');

// File state
let selectedFiles = [];
let uploadedFiles = [];

// Stat Elements
const totalScheduledEl = document.getElementById('totalScheduled');
const emailsSentEl = document.getElementById('emailsSent');
const avgIntervalEl = document.getElementById('avgInterval');

// ==========================================
// INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    loadStatsFromStorage();
    loadLogsFromStorage();
    setupEventListeners();
    checkServerHealth();
    fetchSchedulesAndSync();
    console.log('🚀 Email Scheduler initialized');
});

// ==========================================
// EVENT LISTENERS
// ==========================================
function setupEventListeners() {
    emailForm.addEventListener('submit', handleFormSubmit);
    clearLogsBtn.addEventListener('click', clearLogs);

    // File upload listeners
    fileUploadZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFileSelect);
    clearAllFilesBtn.addEventListener('click', clearAllFiles);

    // Drag and drop listeners
    fileUploadZone.addEventListener('dragover', handleDragOver);
    fileUploadZone.addEventListener('dragleave', handleDragLeave);
    fileUploadZone.addEventListener('drop', handleFileDrop);
}

// ==========================================
// FORM SUBMISSION
// ==========================================
async function handleFormSubmit(e) {
    e.preventDefault();

    // Get form data
    const formData = new FormData(emailForm);
    const data = {
        to: formData.get('to'),
        subject: formData.get('subject'),
        message: formData.get('message'),
        sendCount: parseInt(formData.get('sendCount')),
        timeInterval: parseInt(formData.get('timeInterval')),
        timeUnit: formData.get('timeUnit') || 'seconds'
    };

    // Validate
    if (!validateForm(data)) {
        return;
    }

    // Disable button
    setButtonLoading(true);

    try {
        // Upload files first if any are selected
        if (selectedFiles.length > 0) {
            const uploadSuccess = await uploadFiles();
            if (!uploadSuccess) {
                setButtonLoading(false);
                return;
            }
            // Add uploaded files to data
            data.attachments = uploadedFiles;
        } else {
            data.attachments = [];
        }

        // Send request to backend
        const response = await fetch(`${API_URL}/api/send-email`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok && result.success) {
            // Success
            const attachmentMsg = data.attachments.length > 0
                ? ` with ${data.attachments.length} attachment(s)`
                : '';
            showToast('success', 'Email Scheduled!', `${data.sendCount} emails will be sent to ${data.to}${attachmentMsg}`);

            // Add log entry
            const timeDisplay = formatTimeInterval(data.timeInterval, data.timeUnit);
            addLog('success', `Scheduled ${data.sendCount} emails to ${data.to} with ${timeDisplay} interval${attachmentMsg}`, new Date());

            // Reset form and files
            emailForm.reset();
            clearAllFiles();

            // Refresh real database status and start polling while active
            await fetchSchedulesAndSync();
        } else {
            // Error from backend
            showToast('error', 'Scheduling Failed', result.error || 'Something went wrong');
            addLog('error', `Failed to schedule: ${result.error || 'Unknown error'}`, new Date());
        }
    } catch (error) {
        console.error('Error:', error);
        showToast('error', 'Connection Error', 'Could not connect to the server. Make sure the backend is running.');
        addLog('error', `Connection error: ${error.message}`, new Date());
    } finally {
        setButtonLoading(false);
    }
}

// ==========================================
// FORM VALIDATION
// ==========================================
function validateForm(data) {
    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.to)) {
        showToast('error', 'Invalid Email', 'Please enter a valid email address');
        return false;
    }

    // Subject validation
    if (data.subject.trim().length < 3) {
        showToast('error', 'Invalid Subject', 'Subject must be at least 3 characters');
        return false;
    }

    // Message validation
    if (data.message.trim().length < 10) {
        showToast('error', 'Invalid Message', 'Message must be at least 10 characters');
        return false;
    }

    // Send count validation
    if (data.sendCount < 1 || data.sendCount > 100) {
        showToast('error', 'Invalid Send Count', 'Send count must be between 1 and 100');
        return false;
    }

    // Time interval validation
    if (data.timeInterval < 1) {
        showToast('error', 'Invalid Interval', 'Time interval must be at least 1 second');
        return false;
    }

    return true;
}

// ==========================================
// REAL DATABASE SCHEDULE MONITORING
// ==========================================
async function checkServerHealth() {
    const statusText = document.querySelector('.status-text');
    const statusDot = document.querySelector('.status-dot');
    try {
        const res = await fetch(`${API_URL}/api/health`);
        const data = await res.json();
        if (res.ok && data.ok) {
            if (statusText) statusText.textContent = data.emailConfigured ? 'Ready' : 'Check Env';
            if (statusDot) statusDot.style.background = data.emailConfigured ? '#00ff88' : '#ffaa00';
        } else {
            if (statusText) statusText.textContent = 'DB Error';
            if (statusDot) statusDot.style.background = '#ff0055';
        }
    } catch {
        if (statusText) statusText.textContent = 'Offline';
        if (statusDot) statusDot.style.background = '#ff0055';
    }
}

async function fetchSchedulesAndSync() {
    try {
        const response = await fetch(`${API_URL}/api/schedules`);
        if (!response.ok) return;
        const data = await response.json();
        if (!data.success) return;

        stats.totalScheduled = data.stats.totalScheduled;
        stats.emailsSent = data.stats.emailsSent;
        stats.totalInterval = data.stats.avgIntervalSeconds * Math.max(1, data.stats.totalScheduled);
        updateStats();
        saveStatsToStorage();

        let hasActive = false;
        const firstSync = knownSchedules.size === 0;

        for (const item of data.schedules) {
            if (item.status === 'active') {
                hasActive = true;
            }
            const prev = knownSchedules.get(item.id);
            if (!firstSync && prev) {
                if (item.currentCount > prev.currentCount) {
                    addLog('info', `Email ${item.currentCount}/${item.sendCount} sent to ${item.recipient} 📧`, new Date());
                }
                if (item.status === 'completed' && prev.status !== 'completed') {
                    addLog('success', `All ${item.sendCount} emails sent to ${item.recipient}! ✅`, new Date());
                } else if (item.status === 'failed' && prev.status !== 'failed') {
                    addLog('error', `Failed sending to ${item.recipient}: ${item.lastError || 'Unknown error'}`, new Date());
                }
            }
            knownSchedules.set(item.id, {
                currentCount: item.currentCount,
                status: item.status
            });
        }

        if (hasActive && !pollTimer) {
            pollTimer = setInterval(fetchSchedulesAndSync, 5000);
        } else if (!hasActive && pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    } catch (err) {
        console.warn('Could not sync schedules:', err.message);
    }
}

// ==========================================
// STATS MANAGEMENT
// ==========================================
function updateStats() {
    totalScheduledEl.textContent = stats.totalScheduled;
    emailsSentEl.textContent = stats.emailsSent;

    const avgInterval = stats.totalScheduled > 0
        ? Math.round(stats.totalInterval / stats.totalScheduled)
        : 0;

    // Display with appropriate unit
    let displayInterval = avgInterval;
    let displayUnit = 's';

    if (avgInterval >= 86400) {
        displayInterval = Math.round(avgInterval / 86400);
        displayUnit = 'd';
    } else if (avgInterval >= 3600) {
        displayInterval = Math.round(avgInterval / 3600);
        displayUnit = 'h';
    } else if (avgInterval >= 60) {
        displayInterval = Math.round(avgInterval / 60);
        displayUnit = 'm';
    }

    avgIntervalEl.textContent = `${displayInterval}${displayUnit}`;
}

function saveStatsToStorage() {
    localStorage.setItem('emailSchedulerStats', JSON.stringify(stats));
}

function loadStatsFromStorage() {
    const saved = localStorage.getItem('emailSchedulerStats');
    if (saved) {
        stats = JSON.parse(saved);
        updateStats();
    }
}

// ==========================================
// ACTIVITY LOG
// ==========================================
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
}

function addLog(type, message, timestamp) {
    // Remove empty state if exists
    const emptyState = logContainer.querySelector('.log-empty');
    if (emptyState) {
        emptyState.remove();
    }

    // Create log item
    const logItem = document.createElement('div');
    logItem.className = `log-item ${type}`;

    // Icon based on type
    let iconSvg = '';
    if (type === 'success') {
        iconSvg = '<svg class="log-icon" viewBox="0 0 24 24" fill="none" stroke="#00ff88" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
    } else if (type === 'error') {
        iconSvg = '<svg class="log-icon" viewBox="0 0 24 24" fill="none" stroke="#ff0055" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
    } else {
        iconSvg = '<svg class="log-icon" viewBox="0 0 24 24" fill="none" stroke="#0066ff" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    }

    logItem.innerHTML = `
        ${iconSvg}
        <div class="log-content">
            <div class="log-message">${escapeHtml(message)}</div>
            <div class="log-time">${escapeHtml(formatTime(timestamp))}</div>
        </div>
    `;

    // Add to container (prepend for newest first)
    logContainer.insertBefore(logItem, logContainer.firstChild);

    // Save to storage
    saveLogsToStorage();

    // Limit to 50 logs
    const logs = logContainer.querySelectorAll('.log-item');
    if (logs.length > 50) {
        logs[logs.length - 1].remove();
    }
}

function clearLogs() {
    logContainer.innerHTML = `
        <div class="log-empty">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="12" y1="18" x2="12" y2="12"/>
                <line x1="9" y1="15" x2="15" y2="15"/>
            </svg>
            <p>No activity yet</p>
            <span>Schedule an email to see logs here</span>
        </div>
    `;
    localStorage.removeItem('emailSchedulerLogs');
    showToast('info', 'Logs Cleared', 'Activity log has been cleared');
}

function saveLogsToStorage() {
    const logs = [];
    const logItems = logContainer.querySelectorAll('.log-item');

    logItems.forEach(item => {
        const type = item.classList.contains('success') ? 'success'
            : item.classList.contains('error') ? 'error'
                : 'info';
        const message = item.querySelector('.log-message').textContent;
        const time = item.querySelector('.log-time').textContent;

        logs.push({ type, message, time });
    });

    localStorage.setItem('emailSchedulerLogs', JSON.stringify(logs));
}

function loadLogsFromStorage() {
    const saved = localStorage.getItem('emailSchedulerLogs');
    if (saved) {
        const logs = JSON.parse(saved);

        if (logs.length > 0) {
            logContainer.innerHTML = '';
            logs.forEach(log => {
                const logItem = document.createElement('div');
                logItem.className = `log-item ${log.type}`;

                let iconSvg = '';
                if (log.type === 'success') {
                    iconSvg = '<svg class="log-icon" viewBox="0 0 24 24" fill="none" stroke="#00ff88" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
                } else if (log.type === 'error') {
                    iconSvg = '<svg class="log-icon" viewBox="0 0 24 24" fill="none" stroke="#ff0055" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
                } else {
                    iconSvg = '<svg class="log-icon" viewBox="0 0 24 24" fill="none" stroke="#0066ff" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
                }

                logItem.innerHTML = `
                    ${iconSvg}
                    <div class="log-content">
                        <div class="log-message">${escapeHtml(log.message)}</div>
                        <div class="log-time">${escapeHtml(log.time)}</div>
                    </div>
                `;

                logContainer.appendChild(logItem);
            });
        }
    }
}

// ==========================================
// TOAST NOTIFICATIONS
// ==========================================
function showToast(type, title, message) {
    toast.className = `toast ${type}`;
    toast.querySelector('.toast-title').textContent = title;
    toast.querySelector('.toast-message').textContent = message;

    // Show toast
    toast.classList.add('show');

    // Hide after 4 seconds
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}

// ==========================================
// BUTTON LOADING STATE
// ==========================================
function setButtonLoading(loading) {
    if (loading) {
        scheduleBtn.disabled = true;
        scheduleBtn.innerHTML = `
            <span class="btn-text">Scheduling...</span>
            <span class="btn-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" opacity="0.3"/>
                    <path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round">
                        <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/>
                    </path>
                </svg>
            </span>
        `;
    } else {
        scheduleBtn.disabled = false;
        scheduleBtn.innerHTML = `
            <span class="btn-text">Schedule Email</span>
            <span class="btn-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="22" y1="2" x2="11" y2="13"/>
                    <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
            </span>
        `;
    }
}

// ==========================================
// UTILITY FUNCTIONS
// ==========================================
function formatTime(date) {
    const now = new Date();
    const diff = Math.floor((now - date) / 1000); // seconds

    if (diff < 60) {
        return 'Just now';
    } else if (diff < 3600) {
        const mins = Math.floor(diff / 60);
        return `${mins} minute${mins > 1 ? 's' : ''} ago`;
    } else if (diff < 86400) {
        const hours = Math.floor(diff / 3600);
        return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else {
        return date.toLocaleString();
    }
}

// Format time interval with unit
function formatTimeInterval(interval, unit) {
    const unitLabel = interval === 1 ? unit.slice(0, -1) : unit; // Remove 's' for singular
    return `${interval} ${unitLabel}`;
}

// ==========================================
// KEYBOARD SHORTCUTS
// ==========================================
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter to submit form
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!scheduleBtn.disabled) {
            emailForm.dispatchEvent(new Event('submit'));
        }
    }

    // Ctrl/Cmd + K to clear logs
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        clearLogs();
    }
});

// ==========================================
// FILE UPLOAD HANDLERS
// ==========================================
function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    fileUploadZone.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    fileUploadZone.classList.remove('drag-over');
}

function handleFileDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    fileUploadZone.classList.remove('drag-over');

    const files = Array.from(e.dataTransfer.files);
    addFilesToSelection(files);
}

function handleFileSelect(e) {
    const files = Array.from(e.target.files);
    addFilesToSelection(files);
}

function addFilesToSelection(files) {
    // Validate files
    const validFiles = [];
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx', '.csv', '.zip', '.rar'];
    const maxFileSize = 10 * 1024 * 1024; // 10MB
    const maxTotalSize = 25 * 1024 * 1024; // 25MB

    for (const file of files) {
        // Check file extension
        const ext = '.' + file.name.split('.').pop().toLowerCase();
        if (!allowedExtensions.includes(ext)) {
            showToast('error', 'Invalid File Type', `${file.name} is not allowed. Only images, PDFs, and documents are supported.`);
            continue;
        }

        // Check file size
        if (file.size > maxFileSize) {
            showToast('error', 'File Too Large', `${file.name} exceeds 10MB limit`);
            continue;
        }

        validFiles.push(file);
    }

    // Check total size
    const currentTotalSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);
    const newTotalSize = validFiles.reduce((sum, f) => sum + f.size, 0);

    if (currentTotalSize + newTotalSize > maxTotalSize) {
        showToast('error', 'Total Size Exceeded', 'Total file size cannot exceed 25MB');
        return;
    }

    // Add valid files
    selectedFiles = [...selectedFiles, ...validFiles];
    updateFilePreview();
}

function updateFilePreview() {
    if (selectedFiles.length === 0) {
        filePreviewContainer.style.display = 'none';
        return;
    }

    filePreviewContainer.style.display = 'block';
    filePreviewList.innerHTML = '';

    selectedFiles.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-preview-item';

        // Create thumbnail
        const thumbnail = document.createElement('div');
        thumbnail.className = 'file-thumbnail';

        if (file.type.startsWith('image/')) {
            const img = document.createElement('img');
            img.src = URL.createObjectURL(file);
            img.onload = () => URL.revokeObjectURL(img.src);
            thumbnail.appendChild(img);
        } else {
            // Generic file icon
            thumbnail.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                </svg>
            `;
        }

        // File info
        const fileInfo = document.createElement('div');
        fileInfo.className = 'file-info';
        fileInfo.innerHTML = `
            <div class="file-name">${escapeHtml(file.name)}</div>
            <div class="file-size">${formatFileSize(file.size)}</div>
        `;

        // Remove button
        const removeBtn = document.createElement('button');
        removeBtn.className = 'file-remove';
        removeBtn.type = 'button';
        removeBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
        `;
        removeBtn.addEventListener('click', () => removeFile(index));

        fileItem.appendChild(thumbnail);
        fileItem.appendChild(fileInfo);
        fileItem.appendChild(removeBtn);
        filePreviewList.appendChild(fileItem);
    });
}

function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateFilePreview();
}

function clearAllFiles() {
    selectedFiles = [];
    uploadedFiles = [];
    fileInput.value = '';
    updateFilePreview();
}

async function uploadFiles() {
    if (selectedFiles.length === 0) {
        return true;
    }

    try {
        const formData = new FormData();
        selectedFiles.forEach(file => {
            formData.append('files', file);
        });

        const response = await fetch(`${API_URL}/api/upload-files`, {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (response.ok && result.success) {
            uploadedFiles = result.files;
            console.log(`✅ Uploaded ${uploadedFiles.length} file(s)`);
            return true;
        } else {
            showToast('error', 'Upload Failed', result.error || 'Failed to upload files');
            return false;
        }
    } catch (error) {
        console.error('Upload error:', error);
        showToast('error', 'Upload Error', 'Could not upload files to server');
        return false;
    }
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// ==========================================
// CONSOLE BRANDING
// ==========================================
console.log('%c🚀 Email Scheduler - Neon Edition', 'font-size: 20px; font-weight: bold; background: linear-gradient(135deg, #00f5ff, #0066ff, #8b00ff); -webkit-background-clip: text; -webkit-text-fill-color: transparent;');
console.log('%cBackend API: ' + API_URL, 'color: #00f5ff; font-weight: bold;');
console.log('%cKeyboard Shortcuts:', 'color: #0066ff; font-weight: bold;');
console.log('%c  • Ctrl/Cmd + Enter: Submit form', 'color: #8b00ff;');
console.log('%c  • Ctrl/Cmd + K: Clear logs', 'color: #8b00ff;');
