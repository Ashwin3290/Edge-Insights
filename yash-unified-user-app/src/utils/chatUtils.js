
import { message } from 'antd';

/**
 * Safe copy to clipboard with fallback for older browsers
 */
export const safeCopyToClipboard = async (text, customMessage = 'Copied to clipboard') => {
    try {
        await navigator.clipboard.writeText(text);
        message.success(customMessage);
    } catch (err) {
        console.error(err);
        message.error('Failed to copy to clipboard');
    }
};

/**
 * Format file size in KB/MB
 */
export const formatFileSize = (size) => {
    try {
        if (size && !Number.isNaN(size) && size > 0) {
            if (size < 1024 * 1024) {
                const kb = size / 1024;
                return `${kb.toFixed(1)} KB`;
            }
            const mb = size / (1024 * 1024);
            return `${mb.toFixed(1)} MB`;
        }
        return '';
    } catch (error) {
        console.warn('Error formatting file size:', error);
        return '';
    }
};

/**
 * Format elapsed time for live counter
 */
export const formatElapsed = (ms) => {
    if (ms < 1000) return `${(ms / 1000).toFixed(1)}s`;
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes > 0) {
        return `${minutes}m ${remainingSeconds}s`;
    }
    return `${seconds}.${Math.floor((ms % 1000) / 100)}s`;
};

/**
 * Format full timestamp for display
 */
export const formatFullTimestamp = (ts) => {
    if (!ts) return '';
    try {
        // Remove microseconds and timezone, force as UTC
        const cleaned = typeof ts === 'string'
            ? ts.replace(/\.\d+(\+\d{2}:\d{2})?$/, '').replace(' ', 'T')
            : ts;
        const iso = typeof ts === 'string' && !ts.includes('Z') && !ts.includes('+')
            ? cleaned + 'Z'
            : cleaned;
        const date = new Date(iso);

        if (Number.isNaN(date.getTime())) return ts;

        // Convert to IST and format as YYYY-MM-DD HH:mm:ss
        const options = {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        };
        const parts = new Intl.DateTimeFormat('en-GB', options).formatToParts(date);
        const obj = {};
        parts.forEach(({ type, value }) => { obj[type] = value; });
        return `${obj.year}-${obj.month}-${obj.day} ${obj.hour}:${obj.minute}:${obj.second}`;
    } catch (e) {
        console.error(e);
        return ts;
    }
};

/**
 * Format response time in seconds
 */
export const formatResponseTime = (ms) => {
    if (!ms || ms < 0) return '';
    const secs = ms / 1000;
    // Limit to max 8 decimal places, but remove trailing zeros
    return `${secs.toFixed(8).replace(/\.?0{1,20}$/, '')} sec`;
};

/**
 * Format timestamp specifically for IST
 */
export const formatISTTimestamp = (ts) => {
    try {
        let date;
        if (ts) {
            // Remove microseconds and timezone if present in string format
            const cleaned = typeof ts === 'string'
                ? ts.replace(/\.\d+(\+\d{2}:\d{2})?$/, '').replace(' ', 'T')
                : ts;

            date = new Date(cleaned);

            // Force as UTC if it was a plain string without Z
            if (typeof ts === 'string' && !ts.includes('Z') && !ts.includes('+')) {
                date = new Date(cleaned + 'Z');
            }
        } else {
            date = new Date();
        }

        if (Number.isNaN(date.getTime())) return ts;

        // Convert to IST
        const options = {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        };

        const parts = new Intl.DateTimeFormat('en-GB', options).formatToParts(date);
        const obj = {};
        parts.forEach(({ type, value }) => {
            obj[type] = value;
        });
        return `${obj.year}-${obj.month}-${obj.day} ${obj.hour}:${obj.minute}:${obj.second}`;
    } catch (e) {
        console.error(e);
        return ts || '';
    }
};

/**
 * Format timestamp as relative (just now, Xm ago, Today at, Yesterday at, etc.) in IST
 */
export const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    let normalized = timestamp;
    if (typeof timestamp === 'string') {
        const cleaned = timestamp.replace(/\.\d+(\+\d{2}:\d{2})?$/, '').replace(' ', 'T');
        normalized = cleaned.includes('Z') || cleaned.includes('+') ? cleaned : cleaned + 'Z';
    }
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return '';

    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    const timeOptions = { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' };
    const dateTimeOptions = {
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata'
    };

    if (diffInSeconds < 60) return 'just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;

    const istDateStr = date.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
    const istNowStr = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
    if (istDateStr === istNowStr) return `Today at ${date.toLocaleTimeString('en-IN', timeOptions)}`;

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (istDateStr === yesterday.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })) {
        return `Yesterday at ${date.toLocaleTimeString('en-IN', timeOptions)}`;
    }

    if (diffInSeconds < 7 * 24 * 3600) {
        return `${date.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' })} at ${date.toLocaleTimeString('en-IN', timeOptions)}`;
    }

    return date.toLocaleDateString('en-IN', dateTimeOptions);
};

/**
 * Safely call a timestamp formatter, returning empty string on error
 */
export const safeFormatTimestamp = (ts, formatter) => {
    try {
        return formatter(ts);
    } catch (e) {
        console.error(e);
        return ts || '';
    }
};