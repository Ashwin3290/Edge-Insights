import {
    formatFileSize,
    formatElapsed,
    formatResponseTime,
    formatFullTimestamp,
    formatISTTimestamp,
    safeFormatTimestamp,
    safeCopyToClipboard,
    formatTimestamp,
} from '../../utils/chatUtils';

jest.mock('antd', () => ({
    message: {
        success: jest.fn(),
        error: jest.fn(),
    },
}));

// ─── formatFileSize ────────────────────────────────────────────────────────────

describe('formatFileSize', () => {
    it('returns empty string for 0', () => {
        expect(formatFileSize(0)).toBe('');
    });

    it('returns empty string for null', () => {
        expect(formatFileSize(null)).toBe('');
    });

    it('returns empty string for undefined', () => {
        expect(formatFileSize(undefined)).toBe('');
    });

    it('returns empty string for negative numbers', () => {
        expect(formatFileSize(-1024)).toBe('');
    });

    it('returns empty string for NaN', () => {
        expect(formatFileSize(NaN)).toBe('');
    });

    it('formats 512 bytes as KB', () => {
        expect(formatFileSize(512)).toBe('0.5 KB');
    });

    it('formats exactly 1 KB', () => {
        expect(formatFileSize(1024)).toBe('1.0 KB');
    });

    it('formats bytes just under 1 MB as KB', () => {
        expect(formatFileSize(1024 * 1023)).toBe('1023.0 KB');
    });

    it('formats exactly 1 MB', () => {
        expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
    });

    it('formats 2.5 MB correctly', () => {
        expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.5 MB');
    });
});

// ─── formatElapsed ────────────────────────────────────────────────────────────

describe('formatElapsed', () => {
    it('shows decimal seconds for values under 1000ms', () => {
        expect(formatElapsed(500)).toBe('0.5s');
    });

    it('shows 0.1s for 100ms', () => {
        expect(formatElapsed(100)).toBe('0.1s');
    });

    it('shows decimal seconds for exactly 1000ms', () => {
        expect(formatElapsed(1000)).toBe('1.0s');
    });

    it('shows decimal seconds for values in the seconds range', () => {
        expect(formatElapsed(5500)).toBe('5.5s');
    });

    it('shows minutes and seconds for 60 seconds', () => {
        expect(formatElapsed(60000)).toBe('1m 0s');
    });

    it('shows minutes and seconds for 90 seconds', () => {
        expect(formatElapsed(90000)).toBe('1m 30s');
    });

    it('shows minutes and seconds for 125 seconds', () => {
        expect(formatElapsed(125000)).toBe('2m 5s');
    });
});

// ─── formatResponseTime ───────────────────────────────────────────────────────

describe('formatResponseTime', () => {
    it('returns empty string for 0', () => {
        expect(formatResponseTime(0)).toBe('');
    });

    it('returns empty string for null', () => {
        expect(formatResponseTime(null)).toBe('');
    });

    it('returns empty string for negative values', () => {
        expect(formatResponseTime(-100)).toBe('');
    });

    it('formats 1000ms as "1 sec"', () => {
        expect(formatResponseTime(1000)).toBe('1 sec');
    });

    it('formats 1500ms as "1.5 sec"', () => {
        expect(formatResponseTime(1500)).toBe('1.5 sec');
    });

    it('formats 250ms as "0.25 sec"', () => {
        expect(formatResponseTime(250)).toBe('0.25 sec');
    });

    it('removes trailing zeros from the result', () => {
        expect(formatResponseTime(1000)).toBe('1 sec');
    });
});

// ─── formatFullTimestamp ──────────────────────────────────────────────────────

describe('formatFullTimestamp', () => {
    it('returns empty string for null', () => {
        expect(formatFullTimestamp(null)).toBe('');
    });

    it('returns empty string for undefined', () => {
        expect(formatFullTimestamp(undefined)).toBe('');
    });

    it('returns original value for invalid date string', () => {
        expect(formatFullTimestamp('not-a-date')).toBe('not-a-date');
    });

    it('returns formatted IST timestamp for valid UTC string', () => {
        const result = formatFullTimestamp('2024-01-15 00:00:00');
        expect(result).toMatch(/2024-01-15/);
        expect(result).toMatch(/\d{2}:\d{2}:\d{2}/);
    });

    it('handles ISO string with timezone offset', () => {
        const result = formatFullTimestamp('2024-06-01T10:00:00+00:00');
        expect(result).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    });

    it('handles string with microseconds', () => {
        const result = formatFullTimestamp('2024-03-20 08:30:45.123456+05:30');
        expect(result).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    });
});

// ─── formatISTTimestamp ───────────────────────────────────────────────────────

describe('formatISTTimestamp', () => {
    it('returns formatted timestamp for valid string', () => {
        const result = formatISTTimestamp('2024-01-15 00:00:00');
        expect(result).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    });

    it('returns original value for invalid date', () => {
        expect(formatISTTimestamp('bad-date')).toBe('bad-date');
    });

    it('handles null by returning current time format', () => {
        const result = formatISTTimestamp(null);
        expect(result).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    });

    it('handles undefined by returning current time format', () => {
        const result = formatISTTimestamp(undefined);
        expect(result).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    });
});

// ─── formatTimestamp ──────────────────────────────────────────────────────────

describe('formatTimestamp', () => {
    it('returns empty string for null', () => {
        expect(formatTimestamp(null)).toBe('');
    });

    it('returns empty string for undefined', () => {
        expect(formatTimestamp(undefined)).toBe('');
    });

    it('returns empty string for invalid date', () => {
        expect(formatTimestamp('not-a-date')).toBe('');
    });

    it('returns "just now" for timestamps under 60 seconds ago', () => {
        const recent = new Date(Date.now() - 30 * 1000).toISOString();
        expect(formatTimestamp(recent)).toBe('just now');
    });

    it('returns "Xm ago" for timestamps between 1–59 minutes ago', () => {
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
        expect(formatTimestamp(fiveMinutesAgo)).toBe('5m ago');
    });

    it('returns "Today at ..." for timestamps earlier today (over 1 hour ago)', () => {
        const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
        const result = formatTimestamp(twoHoursAgo);
        expect(result).toMatch(/Today at/);
    });
});

// ─── safeFormatTimestamp ──────────────────────────────────────────────────────

describe('safeFormatTimestamp', () => {
    it('calls formatter with the provided timestamp', () => {
        const formatter = jest.fn().mockReturnValue('formatted-result');
        const result = safeFormatTimestamp('2024-01-01T00:00:00Z', formatter);
        expect(formatter).toHaveBeenCalledWith('2024-01-01T00:00:00Z');
        expect(result).toBe('formatted-result');
    });

    it('returns the original timestamp when formatter throws', () => {
        const formatter = jest.fn().mockImplementation(() => {
            throw new Error('formatter failed');
        });
        expect(safeFormatTimestamp('ts-value', formatter)).toBe('ts-value');
    });

    it('returns empty string when timestamp is null and formatter throws', () => {
        const formatter = jest.fn().mockImplementation(() => {
            throw new Error('fail');
        });
        expect(safeFormatTimestamp(null, formatter)).toBe('');
    });
});

// ─── safeCopyToClipboard ──────────────────────────────────────────────────────

describe('safeCopyToClipboard', () => {
    const { message } = require('antd');

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('writes to clipboard and shows default success message', async () => {
        Object.assign(navigator, {
            clipboard: { writeText: jest.fn().mockResolvedValue(undefined) },
        });

        await safeCopyToClipboard('hello world');

        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('hello world');
        expect(message.success).toHaveBeenCalledWith('Copied to clipboard');
    });

    it('uses custom success message when provided', async () => {
        Object.assign(navigator, {
            clipboard: { writeText: jest.fn().mockResolvedValue(undefined) },
        });

        await safeCopyToClipboard('text', 'Link copied!');

        expect(message.success).toHaveBeenCalledWith('Link copied!');
    });

    it('shows error message when clipboard write fails', async () => {
        Object.assign(navigator, {
            clipboard: {
                writeText: jest.fn().mockRejectedValue(new Error('Permission denied')),
            },
        });

        await safeCopyToClipboard('text');

        expect(message.error).toHaveBeenCalledWith('Failed to copy to clipboard');
        expect(message.success).not.toHaveBeenCalled();
    });
});
