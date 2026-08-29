import { DataContext, Message } from './types';
import { determinePersonalBests, parseLiftPerformance } from './analytics';

export type ClaraContextMode = 'general' | 'workout' | 'nutrition' | 'weekly' | 'live-workout';

export interface ClaraContextPreviewItem {
    label: string;
    value: string;
}

export interface ClaraContextBundle {
    mode: ClaraContextMode;
    contextString: string;
    preview: ClaraContextPreviewItem[];
    estimatedTokens: number;
}

const estimateTokens = (text: string) => Math.ceil(text.length / 4);

const latestUserText = (messages: Pick<Message, 'role' | 'content'>[] = []) => {
    const latest = [...messages].reverse().find(m => m.role === 'user');
    return latest?.content?.toLowerCase() || '';
};

export function inferClaraContextMode(
    messages: Pick<Message, 'role' | 'content'>[] = [],
    systemOverride?: string
): ClaraContextMode {
    const text = latestUserText(messages);

    if (systemOverride?.toLowerCase().includes('live workout')) return 'live-workout';
    if (text.includes('weekly_report_trigger') || text.includes('weekly report')) return 'weekly';
    if (/(food|meal|calorie|calories|protein|nutrition|macro|ate|eating)/.test(text)) return 'nutrition';
    if (/(workout|lift|bench|squat|deadlift|press|set|reps|gym|training|climb|climbing|boulder|bouldering|toprope|lead)/.test(text)) return 'workout';

    return 'general';
}

function line(label: string, value?: string | number | null) {
    if (value === undefined || value === null || value === '') return '';
    return `- ${label}: ${value}\n`;
}

function recentByDate<T extends { date: string }>(items: T[] = [], count: number) {
    return [...items]
        .filter(item => item.date)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, count);
}

function profileBlock(data: DataContext) {
    const profile = data.userProfile;
    if (!profile) return '';

    let output = '[PROFILE]\n';
    output += line('Name', profile.name as string | undefined);
    output += line('Goal weight', profile.goalWeight ? `${profile.goalWeight} lb` : undefined);
    output += line('Goal body fat', profile.goalBodyFat ? `${profile.goalBodyFat}%` : undefined);
    output += line('Protein target', profile.proteinOverride ? `${profile.proteinOverride} g` : undefined);
    output += line('Other goals', profile.otherGoals as string | undefined);
    output += line('Workout blueprint', profile.workoutBlueprint as string | undefined);
    return output + '\n';
}

function bodyBlock(data: DataContext, count = 7) {
    const weighIns = recentByDate(data.weighIns, count);
    if (weighIns.length === 0) return '';

    let output = `[BODY TREND - LAST ${weighIns.length}]\n`;
    weighIns.forEach(w => {
        output += `- ${w.date}: ${w.weight} lb${w.bodyFat ? `, ${w.bodyFat}% BF` : ''}${w.notes ? `, ${w.notes}` : ''}\n`;
    });
    return output + '\n';
}

function liftBlock(data: DataContext, count = 20) {
    const lifts = recentByDate(data.lifts, count);
    if (lifts.length === 0) return '';

    let output = '[LIFTING]\n';
    const bests = determinePersonalBests(data.lifts);
    const bestLines = Object.entries(bests)
        .filter(([, value]) => Boolean(value))
        .slice(0, 6)
        .map(([lift, value]) => `${lift}: ${Math.round(value!.e1rm)} e1RM`);
    if (bestLines.length > 0) output += `PR snapshot: ${bestLines.join(' | ')}\n`;

    const adaptations = lifts
        .slice(0, 8)
        .map(l => {
            const notes = l.notes || '';
            const lowerNotes = notes.toLowerCase();
            const performance = parseLiftPerformance(l);
            const tags = [
                lowerNotes.includes('deload') ? 'deload' : '',
                lowerNotes.includes('low gear') ? 'low gear' : '',
                performance.isFail ? 'failed protocol' : '',
            ].filter(Boolean);
            if (tags.length === 0) return '';

            const actualMatch = notes.match(/actual:\s*([0-9\s,/|-]+)/i);
            const actual = actualMatch ? `, actual ${actualMatch[1].trim()}` : '';
            return `${l.date} ${l.exercise}: ${tags.join(', ')}${actual}`;
        })
        .filter(Boolean);
    if (adaptations.length > 0) output += `Recent workout adaptations: ${adaptations.join(' | ')}\n`;

    output += `Recent sets (${lifts.length}):\n`;
    lifts.forEach(l => {
        output += `- ${l.date}: ${l.exercise} ${l.weight} lb ${l.sets}x${l.reps}${l.notes ? ` (${l.notes})` : ''}\n`;
    });
    return output + '\n';
}

function climbingBlock(data: DataContext, count = 8) {
    const logs = recentByDate(data.climbingLogs, count);
    if (logs.length === 0) return '';

    let output = `[CLIMBING - LAST ${logs.length}]\n`;
    logs.forEach(log => {
        const style = log.discipline === 'Wall' && log.wallStyle ? ` ${log.wallStyle}` : '';
        let attempts = 0;
        try {
            const entries = JSON.parse(log.entries || '[]');
            attempts = Array.isArray(entries)
                ? entries.reduce((sum, entry) => sum + (Number(entry?.attempts) || 0), 0)
                : 0;
        } catch {
            attempts = 0;
        }
        const attemptText = attempts > 0 ? `, ${attempts} failed attempts` : '';
        output += `- ${log.date}: ${log.discipline}${style}, ${log.total || 0} sends${attemptText}, hardest ${log.hardest || 'n/a'}${log.notes ? ` (${log.notes})` : ''}\n`;
    });
    return output + '\n';
}

function nutritionBlock(data: DataContext, count = 21) {
    const logs = recentByDate(data.nutrition, count);
    if (logs.length === 0) return '';

    const byDate = new Map<string, { calories: number; protein: number; items: string[] }>();
    logs.forEach(n => {
        const bucket = byDate.get(n.date) || { calories: 0, protein: 0, items: [] };
        bucket.calories += Number(n.calories) || 0;
        bucket.protein += Number(n.protein) || 0;
        bucket.items.push(n.item);
        byDate.set(n.date, bucket);
    });

    let output = '[NUTRITION]\n';
    byDate.forEach((day, date) => {
        output += `- ${date}: ${Math.round(day.calories)} kcal, ${Math.round(day.protein)}g protein (${day.items.slice(0, 4).join(', ')})\n`;
    });
    return output + '\n';
}

function recoveryBlock(data: DataContext) {
    const hydration = recentByDate(data.hydrationLogs, 8);
    const wellness = recentByDate(data.wellnessLogs, 5);
    if (hydration.length === 0 && wellness.length === 0) return '';

    let output = '[RECOVERY]\n';
    wellness.forEach(w => {
        output += `- ${w.date}: mood ${w.mood}/5, energy ${w.energy || 'n/a'}/5${w.notes ? ` (${w.notes})` : ''}\n`;
    });
    const totalHydration = hydration.reduce((sum, h) => sum + (Number(h.amount) || 0), 0);
    if (hydration.length > 0) output += `Recent hydration logs: ${hydration.length}, ${totalHydration} oz total\n`;
    return output + '\n';
}

function previewFromData(data: DataContext, mode: ClaraContextMode): ClaraContextPreviewItem[] {
    const latestWeight = recentByDate(data.weighIns, 1)[0];
    const latestLift = recentByDate(data.lifts, 1)[0];
    const today = new Date().toLocaleDateString('en-US');
    const todaysNutrition = data.nutrition.filter(n => new Date(n.date).toLocaleDateString('en-US') === today);
    const calories = todaysNutrition.reduce((sum, n) => sum + (Number(n.calories) || 0), 0);
    const protein = todaysNutrition.reduce((sum, n) => sum + (Number(n.protein) || 0), 0);
    const latestWellness = recentByDate(data.wellnessLogs, 1)[0];
    const latestClimb = recentByDate(data.climbingLogs, 1)[0];

    return [
        { label: 'Mode', value: mode.replace('-', ' ') },
        latestWeight ? { label: 'Weight', value: `${latestWeight.weight} lb${latestWeight.bodyFat ? ` / ${latestWeight.bodyFat}%` : ''}` } : null,
        latestLift ? { label: 'Last lift', value: `${latestLift.exercise} ${latestLift.weight} lb ${latestLift.sets}x${latestLift.reps}` } : null,
        latestClimb ? { label: 'Last climb', value: `${latestClimb.total} climbs / ${latestClimb.hardest || 'n/a'}` } : null,
        todaysNutrition.length > 0 ? { label: 'Today food', value: `${Math.round(calories)} kcal / ${Math.round(protein)}g protein` } : null,
        latestWellness ? { label: 'Recovery', value: `Mood ${latestWellness.mood}/5, energy ${latestWellness.energy || 'n/a'}/5` } : null,
    ].filter(Boolean) as ClaraContextPreviewItem[];
}

export function buildClaraContextBundle(data: DataContext, mode: ClaraContextMode = 'general'): ClaraContextBundle {
    const blocks: string[] = [];

    if (mode === 'live-workout') {
        blocks.push(profileBlock(data), liftBlock(data, 8), climbingBlock(data, 4), recoveryBlock(data));
    } else if (mode === 'workout') {
        blocks.push(profileBlock(data), bodyBlock(data, 5), liftBlock(data, 24), climbingBlock(data, 8), recoveryBlock(data));
    } else if (mode === 'nutrition') {
        blocks.push(profileBlock(data), bodyBlock(data, 7), nutritionBlock(data, 35), recoveryBlock(data));
    } else if (mode === 'weekly') {
        blocks.push(profileBlock(data), bodyBlock(data, 14), liftBlock(data, 50), climbingBlock(data, 12), nutritionBlock(data, 70), recoveryBlock(data));
    } else {
        blocks.push(profileBlock(data), bodyBlock(data, 5), liftBlock(data, 10), climbingBlock(data, 4), nutritionBlock(data, 14), recoveryBlock(data));
    }

    const contextString = `=== CLARA CONTEXT (${mode.toUpperCase()}) ===\n\n${blocks.filter(Boolean).join('')}`.trim();

    return {
        mode,
        contextString,
        preview: previewFromData(data, mode),
        estimatedTokens: estimateTokens(contextString),
    };
}
