import { normalizeExerciseName } from './exercise-aliases';
import type { Lift } from './types';

function parseLiftDate(value: string): Date | null {
    const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const usMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const parts = isoMatch
        ? { year: Number(isoMatch[1]), month: Number(isoMatch[2]), day: Number(isoMatch[3]) }
        : usMatch
            ? { year: Number(usMatch[3]), month: Number(usMatch[1]), day: Number(usMatch[2]) }
            : null;

    if (!parts) return null;
    const parsed = new Date(parts.year, parts.month - 1, parts.day, 12);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getMondayWeekStart(value: string): string {
    const date = parseLiftDate(value);
    if (!date) return '';

    const dayFromMonday = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - dayFromMonday);
    return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

export function createLiftRow(lift: Lift, workoutId?: string): (string | number)[] {
    const normalized = normalizeExerciseName(lift.exercise);
    const volume = Number(lift.sets) * Number(lift.reps) * Number(lift.weight);
    const baseRow: (string | number)[] = [
        lift.date,
        normalized,
        lift.sets,
        lift.reps,
        lift.weight,
        Number.isNaN(volume) ? '' : String(volume),
        lift.notes,
    ];

    if (!workoutId) return baseRow;
    return [...baseRow, getMondayWeekStart(lift.date), workoutId];
}
