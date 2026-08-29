import React from 'react';
import { Mountain, Plus } from 'lucide-react';
import { ClimbingLog, LogType } from '@/lib/types';

interface ClimbingEntry {
    grade: string;
    count: number;
    attempts?: number;
}

interface ClimbingTabProps {
    climbingLogs: ClimbingLog[];
    onOpenLogModal: (type: LogType) => void;
}

function parseEntries(log: ClimbingLog): ClimbingEntry[] {
    try {
        const parsed = JSON.parse(log.entries || '[]');
        return Array.isArray(parsed)
            ? parsed.filter(entry => entry?.grade && (Number(entry?.count) > 0 || Number(entry?.attempts) > 0))
                .map(entry => ({
                    grade: entry.grade,
                    count: Number(entry.count) || 0,
                    attempts: Number(entry.attempts) || 0,
                }))
            : [];
    } catch {
        return [];
    }
}

export function ClimbingTab({ climbingLogs, onOpenLogModal }: ClimbingTabProps) {
    const stats = React.useMemo(() => {
        const recent = [...climbingLogs]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, 12);
        const total = recent.reduce((sum, log) => sum + (Number(log.total) || 0), 0);
        const byGrade = new Map<string, { sends: number; attempts: number }>();
        let attempts = 0;

        recent.forEach(log => {
            parseEntries(log).forEach(entry => {
                const bucket = byGrade.get(entry.grade) || { sends: 0, attempts: 0 };
                bucket.sends += Number(entry.count) || 0;
                bucket.attempts += Number(entry.attempts) || 0;
                attempts += Number(entry.attempts) || 0;
                byGrade.set(entry.grade, bucket);
            });
        });

        const distribution = Array.from(byGrade.entries()).map(([grade, counts]) => ({ grade, ...counts }));
        const maxCount = Math.max(1, ...distribution.map(item => item.sends + item.attempts));
        const latest = recent[0];

        return { recent, total, attempts, distribution, maxCount, latest };
    }, [climbingLogs]);

    return (
        <div className="space-y-5">
            <button
                onClick={() => onOpenLogModal('climbing')}
                className="w-full rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-4 transition-all hover:border-cyan-500/40 hover:bg-cyan-500/10"
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-500/10">
                            <Mountain size={20} className="text-cyan-300" />
                        </div>
                        <div className="text-left">
                            <h3 className="text-sm font-bold text-white">Log Climbing</h3>
                            <p className="text-[10px] text-zinc-500">Bouldering or wall session</p>
                        </div>
                    </div>
                    <Plus size={20} className="text-zinc-500" />
                </div>
            </button>

            <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Sends</div>
                    <div className="mt-1 text-2xl font-black text-white">{stats.total}</div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Failed Attempts</div>
                    <div className="mt-1 text-2xl font-black text-rose-300">{stats.attempts}</div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Last Hardest</div>
                    <div className="mt-1 text-2xl font-black text-cyan-300">{stats.latest?.hardest || '--'}</div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Sessions</div>
                    <div className="mt-1 text-2xl font-black text-white">{stats.recent.length}</div>
                </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/30 p-5">
                <div className="mb-4 text-xs font-bold uppercase tracking-widest text-zinc-500">Grade Distribution</div>
                {stats.distribution.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-600">No climbing sessions logged yet</div>
                ) : (
                    <div className="space-y-3">
                        {stats.distribution.map(item => (
                            <div key={item.grade} className="grid grid-cols-[56px_1fr_72px] items-center gap-3">
                                <div className="text-xs font-black text-zinc-300">{item.grade}</div>
                                <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                                    <div
                                        className="h-full rounded-full bg-cyan-400"
                                        style={{ width: `${Math.max(0, (item.sends / stats.maxCount) * 100)}%` }}
                                    />
                                    <div
                                        className="-mt-2 h-full rounded-full bg-rose-400/80"
                                        style={{ marginLeft: `${(item.sends / stats.maxCount) * 100}%`, width: `${Math.max(0, (item.attempts / stats.maxCount) * 100)}%` }}
                                    />
                                </div>
                                <div className="text-right font-mono text-xs text-zinc-500">
                                    <span className="text-cyan-300">{item.sends}</span>
                                    <span className="mx-1 text-zinc-700">/</span>
                                    <span className="text-rose-300">{item.attempts}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
