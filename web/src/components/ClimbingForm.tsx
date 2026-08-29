import React from 'react';
import { ClimbingLog } from '@/lib/types';

type ClimbingDiscipline = 'Bouldering' | 'Wall';
type WallStyle = 'Toprope' | 'Lead';

interface ClimbingEntry {
    grade: string;
    count: number;
    attempts?: number;
}

interface ClimbingFormProps {
    date: string;
    onSubmit: (data: Omit<ClimbingLog, 'date'>) => Promise<void>;
    isSubmitting: boolean;
}

const BOULDER_GRADES = ['V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
const WALL_GRADES = [
    '5.8',
    '5.9',
    '5.10-', '5.10', '5.10+',
    '5.11-', '5.11', '5.11+',
    '5.12-', '5.12', '5.12+',
];

function hardestGrade(entries: ClimbingEntry[], grades: string[]) {
    const active = entries.filter(entry => entry.count > 0);
    if (active.length === 0) return '';
    return active.sort((a, b) => grades.indexOf(b.grade) - grades.indexOf(a.grade))[0].grade;
}

export function ClimbingForm({ onSubmit, isSubmitting }: ClimbingFormProps) {
    const [discipline, setDiscipline] = React.useState<ClimbingDiscipline>('Wall');
    const [wallStyle, setWallStyle] = React.useState<WallStyle>('Toprope');
    const [counts, setCounts] = React.useState<Record<string, number>>({});
    const [attempts, setAttempts] = React.useState<Record<string, number>>({});
    const [notes, setNotes] = React.useState('');

    const grades = discipline === 'Bouldering' ? BOULDER_GRADES : WALL_GRADES;
    const total = grades.reduce((sum, grade) => sum + (counts[grade] || 0), 0);
    const totalAttempts = grades.reduce((sum, grade) => sum + (attempts[grade] || 0), 0);
    const entries = grades
        .map(grade => ({ grade, count: counts[grade] || 0, attempts: attempts[grade] || 0 }))
        .filter(entry => entry.count > 0 || entry.attempts > 0);
    const hardest = hardestGrade(entries, grades);

    const adjustGrade = (grade: string, delta: number) => {
        setCounts(prev => ({
            ...prev,
            [grade]: Math.max(0, (prev[grade] || 0) + delta),
        }));
    };

    const adjustAttempt = (grade: string, delta: number) => {
        setAttempts(prev => ({
            ...prev,
            [grade]: Math.max(0, (prev[grade] || 0) + delta),
        }));
    };

    const resetCounts = () => {
        setCounts({});
        setAttempts({});
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (total + totalAttempts === 0) return;

        await onSubmit({
            discipline,
            wallStyle: discipline === 'Wall' ? wallStyle : '',
            entries: JSON.stringify(entries),
            total: String(total),
            hardest,
            notes,
        });

        resetCounts();
        setNotes('');
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-950/80 p-1 border border-zinc-800">
                {(['Wall', 'Bouldering'] as ClimbingDiscipline[]).map(option => (
                    <button
                        key={option}
                        type="button"
                        onClick={() => {
                            setDiscipline(option);
                            resetCounts();
                        }}
                        className={`rounded-lg py-2 text-xs font-black uppercase tracking-wider transition-all ${discipline === option ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30' : 'text-zinc-500 border border-transparent hover:text-zinc-300'}`}
                    >
                        {option}
                    </button>
                ))}
            </div>

            {discipline === 'Wall' && (
                <div className="grid grid-cols-2 gap-2">
                    {(['Toprope', 'Lead'] as WallStyle[]).map(option => (
                        <button
                            key={option}
                            type="button"
                            onClick={() => setWallStyle(option)}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all ${wallStyle === option ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300' : 'border-zinc-800 bg-zinc-900/40 text-zinc-500 hover:text-zinc-300'}`}
                        >
                            {option}
                        </button>
                    ))}
                </div>
            )}

            <div className="space-y-2">
                {grades.map(grade => (
                    <div key={grade} className="rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-3">
                        <div className="mb-2 flex items-center justify-between">
                            <div className="text-sm font-black text-white">{grade}</div>
                            <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">
                                Sends {counts[grade] || 0} / Attempts {attempts[grade] || 0}
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="grid grid-cols-[36px_1fr_36px] items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => adjustGrade(grade, -1)}
                                    className="h-9 rounded-lg border border-zinc-800 bg-zinc-900 text-base font-black text-zinc-400 disabled:opacity-30"
                                    disabled={!counts[grade]}
                                >
                                    -
                                </button>
                                <div className="text-center font-mono text-lg font-black text-cyan-300">{counts[grade] || 0}</div>
                                <button
                                    type="button"
                                    onClick={() => adjustGrade(grade, 1)}
                                    className="h-9 rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-base font-black text-cyan-300 hover:bg-cyan-500/20"
                                >
                                    +
                                </button>
                            </div>
                            <div className="grid grid-cols-[36px_1fr_36px] items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => adjustAttempt(grade, -1)}
                                    className="h-9 rounded-lg border border-zinc-800 bg-zinc-900 text-base font-black text-zinc-400 disabled:opacity-30"
                                    disabled={!attempts[grade]}
                                >
                                    -
                                </button>
                                <div className="text-center font-mono text-lg font-black text-rose-300">{attempts[grade] || 0}</div>
                                <button
                                    type="button"
                                    onClick={() => adjustAttempt(grade, 1)}
                                    className="h-9 rounded-lg border border-rose-500/30 bg-rose-500/10 text-base font-black text-rose-300 hover:bg-rose-500/20"
                                >
                                    +
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="min-h-[76px] w-full resize-none rounded-xl border border-zinc-800 bg-[#0a0a0a] px-3 py-3 text-sm text-white outline-none focus:border-cyan-500/50"
                placeholder="Notes: style, project, forearms, fear, victory..."
            />

            <div className="grid grid-cols-4 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 text-center">
                <div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Sends</div>
                    <div className="text-lg font-black text-white">{total}</div>
                </div>
                <div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Attempts</div>
                    <div className="text-lg font-black text-rose-300">{totalAttempts}</div>
                </div>
                <div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Hardest</div>
                    <div className="text-lg font-black text-cyan-300">{hardest || '--'}</div>
                </div>
                <div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Mode</div>
                    <div className="text-sm font-black text-zinc-300">{discipline === 'Wall' ? wallStyle : 'Boulder'}</div>
                </div>
            </div>

            <button
                type="submit"
                disabled={isSubmitting || total + totalAttempts === 0}
                className="sticky bottom-0 z-20 w-full rounded-xl bg-cyan-400 py-3 text-sm font-black uppercase tracking-wider text-black shadow-2xl shadow-black transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {isSubmitting ? 'Saving...' : 'Save Climbing Session'}
            </button>
        </form>
    );
}
