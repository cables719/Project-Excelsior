import { expect, test, describe } from 'vitest';
import { applyWorkoutIntensity, changeWorkoutRepScheme, predictNextWorkout, WorkoutSet } from './gzclp-engine';
import { Lift } from './types';

describe('GZCLP Engine', () => {
    test('allows only the defined T1 and T2 rep schemes without changing the rest of the prescription', () => {
        const t1: WorkoutSet = {
            exercise: 'Squat',
            targetWeight: 295,
            targetSets: 5,
            targetReps: 3,
            tier: 'T1',
            restSeconds: 180,
            noteTag: 'Low Gear',
        };
        const t2: WorkoutSet = {
            exercise: 'Bench',
            targetWeight: 205,
            targetSets: 3,
            targetReps: 10,
            tier: 'T2',
            restSeconds: 120,
        };

        expect(changeWorkoutRepScheme(t1, { sets: 10, reps: 1 })).toMatchObject({
            targetWeight: 295,
            targetSets: 10,
            targetReps: 1,
            noteTag: 'Low Gear',
        });
        expect(changeWorkoutRepScheme(t2, { sets: 3, reps: 6 })).toMatchObject({
            targetWeight: 205,
            targetSets: 3,
            targetReps: 6,
        });
        expect(changeWorkoutRepScheme(t1, { sets: 4, reps: 4 })).toBe(t1);
    });

    test('predicts Day B when last T1 is Squat', () => {
        const history: Lift[] = [
            { date: '2025-02-01', exercise: 'Squat', sets: '5', reps: '3', weight: '200', notes: '' }
        ];
        const plan = predictNextWorkout(history);
        expect(plan.dayName).toContain('Day B');
        expect(plan.sets.length).toBeGreaterThan(0);
        expect(plan.sets[0].exercise).toBe('OHP');
    });

    test('increments weight on success for T1', () => {
        const history: Lift[] = [
            { date: '2025-02-01', exercise: 'Squat', sets: '5', reps: '3', weight: '200', notes: 'felt good' }
        ];
        // If last T1 was Squat, the next Squat will be on Day C (T2) or Day A (T1).
        // Let's force Day A by making last T1 Deadlift.
        const historyDayA: Lift[] = [
            { date: '2025-02-01', exercise: 'Deadlift', sets: '5', reps: '3', weight: '300', notes: '' },
            { date: '2025-01-28', exercise: 'Squat', sets: '5', reps: '3', weight: '200', notes: '' } // T1 Squat earlier
        ];
        const plan = predictNextWorkout(historyDayA);

        // Next day is A, T1 is Squat. Should be 205 lbs because it increments by 5
        const squatSet = plan.sets.find(s => s.exercise === 'Squat');
        expect(squatSet).toBeDefined();
        expect(squatSet?.targetWeight).toBe(205);
        expect(squatSet?.targetSets).toBe(5);
        expect(squatSet?.targetReps).toBe(3);
    });

    test('progresses stages on failure for T1', () => {
        const historyDayA: Lift[] = [
            { date: '2025-02-01', exercise: 'Deadlift', sets: '5', reps: '3', weight: '300', notes: '' },
            { date: '2025-01-28', exercise: 'Squat', sets: '5', reps: '3', weight: '200', notes: 'Fail (completed 2/3 on set 5)' }
        ];
        const plan = predictNextWorkout(historyDayA);

        // Next day is A, T1 is Squat. Failed 5x3, so it should move to 6x2 (stage index 1).
        // Weight stays the same.
        const squatSet = plan.sets.find(s => s.exercise === 'Squat');
        expect(squatSet?.targetWeight).toBe(200); // Does not increment
        expect(squatSet?.targetSets).toBe(6);
        expect(squatSet?.targetReps).toBe(2);
    });

    test('uses the most recent working lift when a newer session lowers the weight', () => {
        const history: Lift[] = [
            { date: '2025-02-12', exercise: 'Deadlift', sets: '5', reps: '3', weight: '300', notes: '' }, // Triggers Day A
            { date: '2025-02-10', exercise: 'Squat', sets: '5', reps: '3', weight: '185', notes: 'Actual: 3/3/3/3/3' },
            { date: '2025-02-03', exercise: 'Squat', sets: '5', reps: '3', weight: '225', notes: 'Actual: 3/3/3/3/3' }
        ];

        const plan = predictNextWorkout(history);
        const squatSet = plan.sets.find(s => s.exercise === 'Squat');

        expect(squatSet).toMatchObject({
            targetWeight: 190,
            targetSets: 5,
            targetReps: 3,
        });
    });

    test('pullups inherit the target sets and reps of their tier', () => {
        const history: Lift[] = [
            { date: '2025-02-01', exercise: 'Deadlift', sets: '5', reps: '3', weight: '300', notes: '' }, // Triggers Day A
            { date: '2025-01-28', exercise: 'Pullups', sets: '3', reps: '10', weight: '30', notes: 'Fail' }
        ];
        const plan = predictNextWorkout(history);

        // Day A is T1 Pullup Day. Because last Pullups failed at 10 reps (which indicates T2 stage maybe? but Pullups have independent progression).
        // Wait, Pullup progression looks at Pullup history REPS to find stage!
        // If last Pullups was 10 reps, that matches T2 stage 0 or T1 stage 0? Actually T2 3x10.
        // But if Pullups is assigned to T1 today, it uses T1_PROGRESSION.
        // It's a bit of a quirk of the engine. But it should have T1 progression sets/reps.
        const pullupSet = plan.sets.find(s => s.exercise === 'Pullups');
        expect(pullupSet).toBeDefined();
        expect(pullupSet?.tier).toBe('T1');
        // Let's just check it doesn't default to 3x10 if it's in a T1 slot and history was random.
        // Actually, T1 stage 0 is 5x3. Since history reps was 10, findIndex for T1_PROGRESSION returns -1, so it defaults to stage 0 (5x3).
        expect(pullupSet?.targetSets).toBe(5);
        expect(pullupSet?.targetReps).toBe(3);
        // Weight should be max history weight (30).
        expect(pullupSet?.targetWeight).toBe(30);
    });

    test('pullups repeat the most recent tier-specific weight instead of the largest weight', () => {
        const history: Lift[] = [
            { date: '2025-02-12', exercise: 'Deadlift', sets: '5', reps: '3', weight: '300', notes: '' }, // Triggers Day A
            { date: '2025-02-10', exercise: 'Pullups', sets: '5', reps: '3', weight: '25', notes: 'Actual: 3/3/3/3/3' },
            { date: '2025-02-03', exercise: 'Pullups', sets: '5', reps: '3', weight: '40', notes: 'Actual: 3/3/3/3/3' }
        ];

        const plan = predictNextWorkout(history);
        const pullupSet = plan.sets.find(s => s.exercise === 'Pullups');

        expect(pullupSet?.targetWeight).toBe(25);
    });

    test('deload converts planned sets to standard reps at 60 percent of latest working weight', () => {
        const history: Lift[] = [
            { date: '2025-02-10', exercise: 'Squat', sets: '6', reps: '2', weight: '250', notes: '' },
            { date: '2025-02-09', exercise: 'Bench', sets: '3', reps: '8', weight: '180', notes: '' }
        ];
        const sets: WorkoutSet[] = [
            { exercise: 'Squat', targetWeight: 255, targetSets: 6, targetReps: 2, tier: 'T1', restSeconds: 180 },
            { exercise: 'Bench', targetWeight: 185, targetSets: 3, targetReps: 8, tier: 'T2', restSeconds: 120 }
        ];

        const deload = applyWorkoutIntensity(history, sets, 'deload');

        expect(deload[0]).toMatchObject({ targetWeight: 150, targetSets: 5, targetReps: 3, noteTag: 'Deload' });
        expect(deload[1]).toMatchObject({ targetWeight: 110, targetSets: 3, targetReps: 10, noteTag: 'Deload' });
    });

    test('low gear uses 85 percent and tags the active workout logs', () => {
        const history: Lift[] = [
            { date: '2025-02-10', exercise: 'Deadlift', sets: '5', reps: '3', weight: '300', notes: '' }
        ];
        const sets: WorkoutSet[] = [
            { exercise: 'Deadlift', targetWeight: 305, targetSets: 5, targetReps: 3, tier: 'T1', restSeconds: 180 }
        ];

        const lowGear = applyWorkoutIntensity(history, sets, 'low-gear');

        expect(lowGear[0]).toMatchObject({ targetWeight: 255, targetSets: 5, targetReps: 3, noteTag: 'Low Gear' });
    });

    test('low gear logs do not drive the next working-weight prediction', () => {
        const history: Lift[] = [
            { date: '2025-02-12', exercise: 'Deadlift', sets: '5', reps: '3', weight: '300', notes: '' }, // Triggers Day A
            { date: '2025-02-10', exercise: 'Squat', sets: '5', reps: '3', weight: '175', notes: 'Low Gear | Actual: 3/3/3/3/3' },
            { date: '2025-02-03', exercise: 'Squat', sets: '5', reps: '3', weight: '200', notes: '' }
        ];

        const plan = predictNextWorkout(history);
        const squatSet = plan.sets.find(s => s.exercise === 'Squat');

        expect(squatSet?.targetWeight).toBe(205);
        expect(squatSet?.targetSets).toBe(5);
        expect(squatSet?.targetReps).toBe(3);
    });

    test('deload and low gear both use the latest true working weight as their base', () => {
        const history: Lift[] = [
            { date: '2025-02-10', exercise: 'Bench', sets: '3', reps: '10', weight: '135', notes: 'Low Gear | Actual: 10/10/10' },
            { date: '2025-02-03', exercise: 'Bench', sets: '3', reps: '10', weight: '185', notes: '' }
        ];
        const sets: WorkoutSet[] = [
            { exercise: 'Bench', targetWeight: 190, targetSets: 3, targetReps: 10, tier: 'T2', restSeconds: 120 }
        ];

        expect(applyWorkoutIntensity(history, sets, 'low-gear')[0].targetWeight).toBe(155);
        expect(applyWorkoutIntensity(history, sets, 'deload')[0].targetWeight).toBe(110);
    });
});
