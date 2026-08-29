import type { DataContext } from "./types";

export interface ExcelsiorPluginSnapshot {
    generatedAt: string;
    rangeDays: number;
    source: "live";
    profile: {
        name: string;
        coachName: string;
        goalWeight: number | null;
        proteinTarget: number;
    };
    today: {
        date: string;
        calories: number;
        protein: number;
        hydrationOz: number;
        mood: number | null;
        energy: number | null;
    };
    body: {
        currentWeight: number | null;
        currentBodyFat: number | null;
        weightDelta: number | null;
        trend: Array<{
            date: string;
            weight: number;
            bodyFat: number | null;
        }>;
    };
    training: {
        latest: PluginLift | null;
        recent: PluginLift[];
    };
    recovery: {
        recentWellness: Array<{
            date: string;
            mood: number | null;
            energy: number | null;
            notes: string;
        }>;
    };
}

interface PluginLift {
    date: string;
    exercise: string;
    weight: number;
    sets: number;
    reps: number;
    notes: string;
}

const numeric = (value: unknown): number | null => {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
};

const byNewest = <T extends { date: string }>(items: T[]) =>
    [...items].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

const localDate = (date: Date, timeZone: string) =>
    new Intl.DateTimeFormat("en-US", {
        timeZone,
        month: "numeric",
        day: "numeric",
        year: "numeric",
    }).format(date);

const sameLocalDate = (value: string, target: string, timeZone: string) => {
    if (value === target) return true;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return false;
    return localDate(parsed, timeZone) === target;
};

export function buildExcelsiorPluginSnapshot(
    data: DataContext,
    rangeDays: number,
    now = new Date(),
    timeZone = "America/Denver",
): ExcelsiorPluginSnapshot {
    const today = localDate(now, timeZone);
    const profile = data.userProfile || {};

    const todaysNutrition = data.nutrition.filter(item =>
        sameLocalDate(item.date, today, timeZone),
    );
    const todaysHydration = data.hydrationLogs.filter(item =>
        sameLocalDate(item.date, today, timeZone),
    );

    const sortedWellness = byNewest(data.wellnessLogs);
    const todaysWellness = sortedWellness.find(item =>
        sameLocalDate(item.date, today, timeZone),
    );

    const sortedWeights = byNewest(data.weighIns)
        .map(item => ({
            date: item.date,
            weight: numeric(item.weight),
            bodyFat: numeric(item.bodyFat),
        }))
        .filter((item): item is { date: string; weight: number; bodyFat: number | null } =>
            item.weight !== null,
        );

    const trend = sortedWeights
        .slice(0, 14)
        .reverse();
    const currentWeight = sortedWeights[0]?.weight ?? null;
    const weightDelta =
        sortedWeights.length > 1 && currentWeight !== null
            ? Number((currentWeight - sortedWeights[Math.min(13, sortedWeights.length - 1)].weight).toFixed(2))
            : null;

    const recentLifts: PluginLift[] = byNewest(data.lifts)
        .slice(0, 30)
        .map(item => ({
            date: item.date,
            exercise: item.exercise,
            weight: numeric(item.weight) ?? 0,
            sets: numeric(item.sets) ?? 0,
            reps: numeric(item.reps) ?? 0,
            notes: item.notes || "",
        }));

    return {
        generatedAt: now.toISOString(),
        rangeDays,
        source: "live",
        profile: {
            name: String(profile.name || "Athlete"),
            coachName: String(profile.customCoachName || "Clara"),
            goalWeight: numeric(profile.goalWeight),
            proteinTarget: numeric(profile.proteinOverride) ?? numeric(profile.goalWeight) ?? 180,
        },
        today: {
            date: today,
            calories: todaysNutrition.reduce((sum, item) => sum + (numeric(item.calories) ?? 0), 0),
            protein: todaysNutrition.reduce((sum, item) => sum + (numeric(item.protein) ?? 0), 0),
            hydrationOz: todaysHydration.reduce((sum, item) => sum + (numeric(item.amount) ?? 0), 0),
            mood: numeric(todaysWellness?.mood),
            energy: numeric(todaysWellness?.energy),
        },
        body: {
            currentWeight,
            currentBodyFat: sortedWeights[0]?.bodyFat ?? null,
            weightDelta,
            trend,
        },
        training: {
            latest: recentLifts[0] ?? null,
            recent: recentLifts,
        },
        recovery: {
            recentWellness: sortedWellness.slice(0, 14).map(item => ({
                date: item.date,
                mood: numeric(item.mood),
                energy: numeric(item.energy),
                notes: item.notes || "",
            })),
        },
    };
}
