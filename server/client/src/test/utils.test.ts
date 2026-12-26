import { describe, expect, it } from 'vitest';
import { fixRecording, type Recording } from '../models';
import { ensureDate, formatDate, formatDuration, formatPercent } from '../utils';

describe('utils', () => {
    it('ensures strings become Dates and leaves Dates unchanged', () => {
        const date = new Date('2024-01-02T03:04:05Z');
        expect(ensureDate(date)).toBe(date);
        expect(ensureDate(date.toISOString())).toEqual(date);
    });

    it('formats dates, durations, and percentages', () => {
        const from = new Date('2024-01-01T00:00:00Z');
        const to = new Date('2024-01-01T02:03:04Z');

        expect(formatDate(from)).toBeTruthy();
        expect(formatDuration(from, to)).toBeTruthy();
        expect(formatPercent(0.5)).toBe('50.0%');
    });

    it('converts recording start and end values to Dates', () => {
        const recording = {
            start: '2024-01-01T10:00:00Z',
            end: '2024-01-01T11:30:00Z',
        } as Recording;

        fixRecording(recording);

        expect(recording.start).toBeInstanceOf(Date);
        expect(recording.end).toBeInstanceOf(Date);
    });
});
