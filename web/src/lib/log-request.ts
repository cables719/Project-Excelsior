import { Lift, LogType } from './types';

export const WORKOUT_OUTBOX_KEY = 'excelsior_pending_workout_v1';

export interface PendingWorkout {
    requestId: string;
    entries: Lift[];
    createdAt: string;
}

const LOG_TYPES: ReadonlySet<string> = new Set([
    'weigh-in',
    'lift',
    'cardio',
    'nutrition',
    'eagles-peak',
    'climbing',
    'hydration',
    'wellness',
]);

export type ApiLogType = LogType | 'hydration' | 'wellness';

export function isApiLogType(value: unknown): value is ApiLogType {
    return typeof value === 'string' && LOG_TYPES.has(value);
}

export function createLogRequest(entry: unknown, fallbackType: LogType) {
    const entryType =
        entry && typeof entry === 'object' && 'type' in entry
            ? (entry as { type?: unknown }).type
            : undefined;

    return {
        type: isApiLogType(entryType) ? entryType : fallbackType,
        data: entry,
    };
}

export function createWorkoutLogRequest(entries: Lift[], requestId: string) {
    return {
        type: 'lift' as const,
        data: entries,
        requestId,
    };
}

export function createPendingWorkout(
    entries: Lift[],
    requestId: string,
    createdAt = new Date().toISOString(),
): PendingWorkout {
    return { requestId, entries, createdAt };
}

export function parsePendingWorkout(raw: string | null): PendingWorkout | null {
    if (!raw) return null;

    try {
        const value = JSON.parse(raw) as Partial<PendingWorkout>;
        if (
            typeof value.requestId !== 'string' || !value.requestId.trim() ||
            typeof value.createdAt !== 'string' || !value.createdAt.trim() ||
            !Array.isArray(value.entries) || value.entries.length === 0 ||
            !value.entries.every(entry => entry && typeof entry === 'object')
        ) {
            return null;
        }

        return value as PendingWorkout;
    } catch {
        return null;
    }
}
