import { describe, expect, it } from 'vitest';
import { createLiftRow, getMondayWeekStart } from './lift-log';

describe('lift log rows', () => {
    it('calculates the Monday week start without UTC date drift', () => {
        expect(getMondayWeekStart('9/2/2026')).toBe('8/31/2026');
        expect(getMondayWeekStart('2026-09-06')).toBe('8/31/2026');
    });

    it('adds the durable workout id without changing the existing lift columns', () => {
        expect(createLiftRow({
            date: '9/2/2026',
            exercise: 'OHP',
            sets: '3',
            reps: '10',
            weight: '65',
            notes: 'Actual: 10/10/10',
        }, 'workout-123')).toEqual([
            '9/2/2026', 'OHP', '3', '10', '65', '1950', 'Actual: 10/10/10', '8/31/2026', 'workout-123',
        ]);
    });
});
