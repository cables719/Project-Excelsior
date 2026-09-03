import { describe, expect, it } from 'vitest';
import {
    createLogRequest,
    createPendingWorkout,
    createWorkoutLogRequest,
    isApiLogType,
    parsePendingWorkout,
} from './log-request';

describe('log requests', () => {
    it('uses the type selected inside the log modal', () => {
        const entry = { type: 'cardio', date: '8/30/2026', activity: 'Run' };

        expect(createLogRequest(entry, 'lift')).toEqual({
            type: 'cardio',
            data: entry,
        });
    });

    it('falls back to the type that opened the modal when the entry has no type', () => {
        const entry = { date: '8/30/2026', exercise: 'Squat' };

        expect(createLogRequest(entry, 'lift')).toEqual({
            type: 'lift',
            data: entry,
        });
    });

    it('recognizes every API-supported log type', () => {
        expect(['weigh-in', 'lift', 'cardio', 'nutrition', 'eagles-peak', 'climbing', 'hydration', 'wellness'].every(isApiLogType)).toBe(true);
        expect(isApiLogType('unknown')).toBe(false);
    });

    it('sends a completed workout as one batched lift request', () => {
        const entries = [
            { date: '9/1/2026', exercise: 'Deadlift', sets: '5', reps: '3', weight: '225', notes: '' },
            { date: '9/1/2026', exercise: 'Pullups', sets: '5', reps: '3', weight: '55', notes: '' },
            { date: '9/1/2026', exercise: 'OHP', sets: '3', reps: '10', weight: '65', notes: '' },
        ];

        expect(createWorkoutLogRequest(entries, 'workout-123')).toEqual({
            type: 'lift',
            data: entries,
            requestId: 'workout-123',
        });
    });

    it('round-trips a pending workout for durable browser storage', () => {
        const entries = [
            { date: '9/1/2026', exercise: 'Squat', sets: '5', reps: '3', weight: '225', notes: 'Actual: 3/3/3/3/3' },
        ];
        const pending = createPendingWorkout(entries, 'workout-456', '2026-09-01T12:00:00.000Z');

        expect(parsePendingWorkout(JSON.stringify(pending))).toEqual(pending);
    });

    it('rejects corrupt or incomplete pending workout data', () => {
        expect(parsePendingWorkout('{not-json')).toBeNull();
        expect(parsePendingWorkout(JSON.stringify({ requestId: 'x', entries: [] }))).toBeNull();
    });
});
