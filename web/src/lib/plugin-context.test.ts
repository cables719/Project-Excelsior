import { describe, expect, it } from "vitest";
import { buildExcelsiorPluginSnapshot } from "./plugin-context";
import type { DataContext } from "./types";

const fixture: DataContext = {
    weighIns: [
        { date: "7/25/2026", weight: "194.6", bodyFat: "18", notes: "" },
        { date: "7/20/2026", weight: "195.3", bodyFat: "18.2", notes: "" },
    ],
    lifts: [
        { date: "7/24/2026", exercise: "Back Squat", sets: "5", reps: "3", weight: "285", notes: "Moved well." },
    ],
    cardio: [],
    nutrition: [
        { date: "7/25/2026", time: "08:00", item: "Oats", calories: "450", protein: "35", notes: "" },
        { date: "7/25/2026", time: "12:00", item: "Chicken bowl", calories: "650", protein: "45", notes: "" },
    ],
    eaglesPeakLogs: [],
    climbingLogs: [],
    hydrationLogs: [
        { date: "7/25/2026", time: "09:00", amount: "32", source: "Bottle" },
        { date: "7/25/2026", time: "13:00", amount: "24", source: "Bottle" },
    ],
    wellnessLogs: [
        { date: "7/25/2026", mood: "4", energy: "3", notes: "Short sleep." },
    ],
    userProfile: {
        name: "Cable",
        goalWeight: 185,
        proteinOverride: 180,
        customCoachName: "Clara",
    },
    formattedString: "",
};

describe("buildExcelsiorPluginSnapshot", () => {
    it("creates a compact daily snapshot from Excelsior data", () => {
        const snapshot = buildExcelsiorPluginSnapshot(
            fixture,
            14,
            new Date("2026-07-25T18:00:00Z"),
            "America/Denver",
        );

        expect(snapshot.today).toMatchObject({
            date: "7/25/2026",
            calories: 1100,
            protein: 80,
            hydrationOz: 56,
            mood: 4,
            energy: 3,
        });
        expect(snapshot.body.currentWeight).toBe(194.6);
        expect(snapshot.body.weightDelta).toBe(-0.7);
        expect(snapshot.training.latest?.exercise).toBe("Back Squat");
    });
});
