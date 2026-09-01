import React, { useState } from 'react';
import { ArrowRight, Dumbbell, Heart, Map, Sparkles, Loader2, RefreshCw, Database } from 'lucide-react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, ComposedChart, Line, CartesianGrid } from 'recharts';
import { Lift, LogType } from '@/lib/types';
import { processLifts, aggregateDailyBest } from '@/lib/analytics';
import { WilksGauge } from './WilksGauge';
import { normalizeExerciseName } from '@/lib/exercise-aliases';
import { LiftArchiveModal } from './LiftArchiveModal';
import { PrimaryActionButton } from './ui/PrimaryActionButton';
import { ActionButton } from './ui/ActionButton';
import { ActionTile } from './ui/ActionTile';

interface ExerciseTabProps {
    lifts: Lift[];
    currentWeight: string;
    avgWeight?: number;
    preferences?: any;
    onOpenLogModal: (type: LogType) => void;
    onStartWorkout?: () => void;
    onSuggestBlueprint?: (constraints: string) => void;
    suggestedWorkout?: any;
    isSuggestingWorkout?: boolean;
}

export function ExerciseTab({ lifts, currentWeight, avgWeight, preferences, onOpenLogModal, onStartWorkout, onSuggestBlueprint, suggestedWorkout, isSuggestingWorkout }: ExerciseTabProps) {
    const [selectedLift, setSelectedLift] = React.useState<string>('Squat');
    const [liftFilter, setLiftFilter] = React.useState<'all' | 'T1' | 'T2'>('all');
    const [constraints, setConstraints] = useState('');
    const [isArchiveOpen, setIsArchiveOpen] = useState(false);

    const uniqueLifts = React.useMemo(() => {
        // Normalize all exercise names to canonical form, then deduplicate
        const set = new Set(lifts.map(l => normalizeExerciseName(l.exercise)));
        return Array.from(set).sort();
    }, [lifts]);

    // Select first lift on load if needed
    React.useEffect(() => {
        if (!uniqueLifts.includes(selectedLift) && uniqueLifts.length > 0) {
            const likelyPrimary = uniqueLifts.find(l => l.includes('Squat')) || uniqueLifts[0];
            setSelectedLift(likelyPrimary);
        }
    }, [uniqueLifts]); // Run when list changes

    const processedLiftData = React.useMemo(() => {
        const raw = processLifts(lifts, selectedLift);

        let filtered = raw;
        if (liftFilter !== 'all') {
            filtered = raw.filter(d => d.tier === liftFilter);
        }

        return aggregateDailyBest(filtered);
    }, [lifts, selectedLift, liftFilter]);



    return (
        <>
            {/* Lift & Cardio Buttons */}
            <div className="space-y-4 mb-8">
                {preferences?.useCustomBlueprint ? (
                    suggestedWorkout ? (
                        <div className="bg-zinc-900/40 border border-emerald-500/20 rounded-2xl p-5 relative overflow-hidden group shadow-lg">
                            <div className="flex items-center gap-2 mb-3 relative z-10">
                                <Map size={18} className="text-emerald-500" />
                                <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-widest">Today's Mission</h2>
                            </div>
                            <div className="space-y-4 relative z-10">
                                <div className="space-y-3 bg-black/40 p-4 rounded-xl border border-zinc-800">
                                    <div className="flex items-center gap-2 text-white font-bold mb-2">
                                        <Sparkles size={16} className="text-amber-400" />
                                        {suggestedWorkout.title || "Suggested Workout"}
                                    </div>
                                    <p className="text-xs text-zinc-400 leading-relaxed mb-4">{suggestedWorkout.rationale}</p>
                                    
                                    <div className="space-y-2">
                                        {suggestedWorkout.exercises?.map((ex: any, i: number) => (
                                            <div key={i} className="flex justify-between items-center text-sm border-b border-zinc-800/50 pb-2 last:border-0 last:pb-0">
                                                <span className="text-zinc-200 font-medium">{ex.name}</span>
                                                <span className="text-emerald-400 font-mono text-xs bg-emerald-500/10 px-2 py-1 rounded">{ex.reps}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <input 
                                        type="text"
                                        value={constraints}
                                        onChange={(e) => setConstraints(e.target.value)}
                                        placeholder="Add comments & regenerate..."
                                        className="flex-1 bg-black/40 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && onSuggestBlueprint) {
                                                onSuggestBlueprint(constraints);
                                            }
                                        }}
                                    />
                                    <button
                                        onClick={() => onSuggestBlueprint?.(constraints)}
                                        disabled={isSuggestingWorkout}
                                        className="bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 w-10 h-[34px] rounded-lg flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                                        title="Regenerate Workout"
                                    >
                                        {isSuggestingWorkout ? <Loader2 size={16} className="animate-spin text-emerald-400" /> : <RefreshCw size={14} className="text-emerald-400" />}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-zinc-900/40 border border-emerald-500/20 p-4 rounded-2xl flex flex-col gap-4 transition-all">
                            <button
                                onClick={() => onSuggestBlueprint?.(constraints)}
                                disabled={isSuggestingWorkout}
                                className="w-full flex items-center justify-between group transition-all disabled:opacity-50"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        {isSuggestingWorkout ? <Loader2 size={20} className="animate-spin text-emerald-400" /> : <Map size={20} className="text-emerald-400" />}
                                    </div>
                                    <div className="text-left">
                                        <h3 className="text-sm font-bold text-emerald-100">AI Workout Coach</h3>
                                        <p className="text-[10px] text-emerald-400/80">{isSuggestingWorkout ? 'Consulting blueprint...' : 'Generate today’s mission'}</p>
                                    </div>
                                </div>
                                <Sparkles size={20} className="text-emerald-500/50 group-hover:text-emerald-400 transition-colors" />
                            </button>
                            <input 
                                type="text"
                                value={constraints}
                                onChange={(e) => setConstraints(e.target.value)}
                                placeholder="Any special requests? (e.g., 'Sore knees', 'Only 30 mins')"
                                className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500/50 w-full"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && onSuggestBlueprint) {
                                        onSuggestBlueprint(constraints);
                                    }
                                }}
                            />
                        </div>
                    )
                ) : preferences?.enableGZCLP && (
                    <PrimaryActionButton
                        onClick={onStartWorkout}
                        className="w-full sm:w-fit"
                        icon={<ArrowRight size={15} />}
                    >
                        Start workout
                    </PrimaryActionButton>
                )}

                <div className="flex flex-col gap-3 sm:flex-row">
                    <ActionTile
                        onClick={() => onOpenLogModal('lift')}
                        className="flex-1"
                        icon={Dumbbell}
                        title="Log Lift"
                        tone="emerald"
                    />

                    {!preferences?.hideCardio && (
                        <ActionTile
                            onClick={() => onOpenLogModal('cardio')}
                            className="flex-1"
                            icon={Heart}
                            title="Log Cardio"
                            tone="sky"
                        />
                    )}
                </div>

                <div className="mt-4">
                    <ActionButton
                        onClick={() => setIsArchiveOpen(!isArchiveOpen)}
                        variant="quiet"
                        size="sm"
                        className={`w-full border ${isArchiveOpen ? 'border-emerald-300/25 bg-emerald-300/[0.06]' : 'border-white/[0.07]'}`}
                        icon={<Database size={16} className={isArchiveOpen ? 'text-emerald-300' : 'text-emerald-300/60'} />}
                        iconPosition="start"
                    >
                        {isArchiveOpen ? 'Close Iron Vault' : 'Open Iron Vault'}
                    </ActionButton>
                </div>
            </div>

            <div className="relative flex h-72 flex-col rounded-2xl border border-zinc-800/50 bg-zinc-900/40 p-4 animate-in fade-in zoom-in-95 sm:h-64 sm:p-6">
                <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="whitespace-nowrap text-[10px] font-bold uppercase text-zinc-500">Strength Trend (e1RM)</div>

                    {/* Controls */}
                    <div className="flex w-full min-w-0 gap-2 sm:w-auto">
                        <select
                            value={selectedLift}
                            onChange={(e) => setSelectedLift(e.target.value)}
                            disabled={uniqueLifts.length === 0}
                            className="min-w-0 flex-1 rounded border border-zinc-800 bg-black px-2 py-1 text-[10px] text-white focus:border-emerald-500 focus:outline-none disabled:text-zinc-600 sm:max-w-40"
                        >
                            {/* Auto-generate options from data */}
                            {uniqueLifts.length === 0 && <option>No lifts yet</option>}
                            {uniqueLifts.map(l => <option key={l} value={l}>{l}</option>)}
                        </select>

                        <div className="flex shrink-0 rounded border border-zinc-800 bg-black p-0.5">
                            {(['all', 'T1', 'T2'] as const).map(tier => (
                                <button
                                    key={tier}
                                    onClick={() => setLiftFilter(tier)}
                                    className={`px-2 py-0.5 text-[9px] font-bold uppercase rounded transition-colors ${liftFilter === tier ? 'bg-emerald-500 text-black' : 'text-zinc-500 hover:text-zinc-300'}`}
                                >
                                    {tier}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="flex-1 min-h-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                        <ComposedChart data={processedLiftData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                            <CartesianGrid vertical={false} stroke="#27272a" />
                            <XAxis dataKey="date" hide />
                            <YAxis
                                domain={['dataMin - 20', 'auto']}
                                orientation="left"
                                tick={{ fill: '#52525b', fontSize: 10 }}
                                tickLine={false} axisLine={false}
                            />
                            <Tooltip
                                content={({ active, payload, label }) => {
                                    if (active && payload && payload.length) {
                                        const data = payload[0].payload;
                                        return (
                                            <div className="bg-black/90 border border-zinc-800 p-3 rounded-lg shadow-xl backdrop-blur-sm">
                                                <p className="text-xs font-bold text-emerald-400 mb-1">{data.exercise}</p>
                                                <p className="text-[10px] font-bold text-zinc-500 mb-2">{label}</p>

                                                <div className="space-y-1">
                                                    <p className="text-xl font-bold text-white">
                                                        {data.e1rm} <span className="text-xs text-zinc-500 font-normal">e1RM</span>
                                                    </p>
                                                    <p className="text-xs text-zinc-400">
                                                        Actual: <span className="text-white font-mono">{data.weight}x{data.reps}</span>
                                                    </p>
                                                    <div className="flex gap-2 mt-2">
                                                        <span className={`text-[9px] px-1.5 py-0.5 rounded border ${data.tier === 'T1' ? 'border-emerald-500/30 text-emerald-500 bg-emerald-500/10' : 'border-blue-500/30 text-blue-500 bg-blue-500/10'}`}>
                                                            {data.tier}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey="e1rm"
                                stroke="#10b981"
                                strokeWidth={2}
                                dot={{ fill: '#050505', stroke: '#10b981', r: 3, strokeWidth: 2 }}
                                activeDot={{ r: 5, fill: '#10b981' }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
                {processedLiftData.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center text-zinc-600 text-xs">
                        No data for this tier
                    </div>
                )}
            </div>

            {/* Wilks Gauge Row */}
            <div className="h-auto mb-10">
                <WilksGauge currentWeight={avgWeight || parseFloat(currentWeight) || 0} lifts={lifts} />
            </div>

            <LiftArchiveModal isOpen={isArchiveOpen} onClose={() => setIsArchiveOpen(false)} lifts={lifts} />
        </>
    );
}
