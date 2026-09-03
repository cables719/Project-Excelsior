import React, { useState, useEffect, useRef } from 'react';
import { X, Check, Plus, Minus, FileText, Gauge, RotateCcw } from 'lucide-react';
import { applyWorkoutIntensity, changeWorkoutRepScheme, REP_SCHEMES, WorkoutPlan, WorkoutSet } from '@/lib/gzclp-engine';
import { Lift, Message } from '@/lib/types';
import { ActionButton } from './ui/ActionButton';
import { PrimaryActionButton } from './ui/PrimaryActionButton';

export interface ActiveWorkoutState {
    exercise: string;
    weight: number;
    targetReps: number;
    currentSet: number;
    totalSets: number;
    tier: string;
    workoutState: 'preview' | 'active' | 'summary';
    dayName: string;
}

interface ActiveWorkoutProps {
    plan: WorkoutPlan | null;
    lifts?: Lift[];
    onClose: () => void;
    onComplete: (loggedLifts: Lift[]) => Promise<void> | void;
    isSaving?: boolean;
    onWorkoutStateChange?: (state: ActiveWorkoutState | null) => void;

    // Chat Props
    messages: Message[];
    input: string;
    setInput: (v: string) => void;
    handleChatSubmit: (e: React.FormEvent) => void;
    isLoading: boolean;
    userAvatar?: string;
    coachAvatar?: string;
    coachName?: string;
}

export function ActiveWorkout({
    plan, lifts = [], onClose, onComplete, isSaving = false, onWorkoutStateChange,
}: ActiveWorkoutProps) {
    const [state, setState] = useState<'preview' | 'active' | 'summary'>('preview');
    const [sequence, setSequence] = useState<{ exerciseIndex: number; setNumber: number }[]>([]);
    const [currentSequenceIndex, setCurrentSequenceIndex] = useState(0);
    const [activeSets, setActiveSets] = useState<WorkoutSet[]>(() => plan ? JSON.parse(JSON.stringify(plan.sets)) : []);
    const [loggedSet, setLoggedSet] = useState<{ exercise: string; reps: number; targetReps: number } | null>(null);
    const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // Per-exercise user notes
    const [userNotes, setUserNotes] = useState<Record<string, string>>({});
    // Captured execution 
    const [executionLog, setExecutionLog] = useState<{ exercise: string, weight: number, targetReps: number, targetSets: number, actualReps: number[], tier: string, failed: boolean, noteTag?: string }[]>([]);

    const currentSeqItem = sequence[currentSequenceIndex];
    const currentExercise = currentSeqItem ? activeSets[currentSeqItem.exerciseIndex] : null;
    const currentSetRepTrack = currentSeqItem ? currentSeqItem.setNumber : 1;

    useEffect(() => {
        return () => {
            if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
        };
    }, []);

    // Notify parent of workout state changes so Clara can see what we're doing
    useEffect(() => {
        if (!plan) {
            onWorkoutStateChange?.(null);
            return;
        }

        if (onWorkoutStateChange) {
            if (currentExercise && state === 'active') {
                onWorkoutStateChange({
                    exercise: currentExercise.exercise,
                    weight: currentExercise.targetWeight,
                    targetReps: currentExercise.targetReps,
                    currentSet: currentSetRepTrack,
                    totalSets: currentExercise.targetSets,
                    tier: currentExercise.tier,
                    workoutState: state,
                    dayName: plan.dayName
                });
            } else {
                onWorkoutStateChange(state === 'summary' ? null : {
                    exercise: '',
                    weight: 0,
                    targetReps: 0,
                    currentSet: 0,
                    totalSets: 0,
                    tier: '',
                    workoutState: state,
                    dayName: plan.dayName
                });
            }
        }
    }, [state, currentSequenceIndex, currentExercise, currentSetRepTrack, onWorkoutStateChange, plan]);

    if (!plan) return null;

    const handleStart = () => {
        const executionSequence: { exerciseIndex: number; setNumber: number }[] = [];
        let i = 0;
        while (i < activeSets.length) {
            const groupStart = i;
            let groupEnd = i;
            while (groupEnd < activeSets.length - 1 && activeSets[groupEnd + 1].isLinkedToPrevious) {
                groupEnd++;
            }

            const maxSets = Math.max(...activeSets.slice(groupStart, groupEnd + 1).map(s => s.targetSets));
            for (let setNum = 1; setNum <= maxSets; setNum++) {
                for (let j = groupStart; j <= groupEnd; j++) {
                    if (activeSets[j].targetSets >= setNum) { // Still has sets left
                        executionSequence.push({ exerciseIndex: j, setNumber: setNum });
                    }
                }
            }
            i = groupEnd + 1;
        }

        setSequence(executionSequence);
        setCurrentSequenceIndex(0);
        setState('active');
        setExecutionLog([]);
        setLoggedSet(null);
    };

    const handleApplyIntensity = (mode: 'deload' | 'low-gear') => {
        setActiveSets(prev => applyWorkoutIntensity(lifts, prev, mode));
    };

    const handleResetPlan = () => {
        setActiveSets(plan ? JSON.parse(JSON.stringify(plan.sets)) : []);
        setUserNotes({});
    };

    const handleCompleteSet = (repsCompleted: number) => {
        if (!currentExercise || loggedSet) return;
        const failed = repsCompleted < currentExercise.targetReps;
        const hasNextSet = currentSequenceIndex + 1 < sequence.length;

        // Save log attempt
        setExecutionLog(prev => {
            const existingIdx = prev.findIndex(l => l.exercise === currentExercise.exercise);
            if (existingIdx >= 0) {
                const newLog = [...prev];
                const actualReps = [...newLog[existingIdx].actualReps, repsCompleted];
                newLog[existingIdx] = {
                    ...newLog[existingIdx],
                    actualReps,
                    failed: newLog[existingIdx].failed || failed,
                };
                return newLog;
            } else {
                return [...prev, {
                    exercise: currentExercise.exercise,
                    weight: currentExercise.targetWeight,
                    targetReps: currentExercise.targetReps,
                    targetSets: currentExercise.targetSets,
                    actualReps: [repsCompleted],
                    tier: currentExercise.tier,
                    failed: failed,
                    noteTag: currentExercise.noteTag,
                }];
            }
        });

        setLoggedSet({
            exercise: currentExercise.exercise,
            reps: repsCompleted,
            targetReps: currentExercise.targetReps,
        });

        if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
        advanceTimeoutRef.current = setTimeout(() => {
            setLoggedSet(null);
            if (hasNextSet) {
                setCurrentSequenceIndex(prev => prev + 1);
            } else {
                // Done!
                setState('summary');
            }
        }, 550);
    };

    const finishWorkout = () => {
        // Convert to generic Lift[]
        const date = new Date().toLocaleDateString('en-US');
        const finalLogs: Lift[] = executionLog.map(l => {
            const missedPlannedSets = l.actualReps.length < l.targetSets;
            const failed = l.failed || missedPlannedSets;
            const actualText = l.actualReps.length > 0 ? `Actual: ${l.actualReps.join('/')}` : '';
            const failText = failed ? 'Fail' : '';
            const manualNotes = userNotes[l.exercise] || '';
            const combined = [l.noteTag, failText, actualText, manualNotes].filter(Boolean).join(' | ');
            return {
                date: date,
                exercise: l.exercise,
                weight: l.weight.toString(),
                sets: l.targetSets.toString(),
                reps: l.targetReps.toString(),
                notes: combined
            };
        });

        // Log to API
        onComplete(finalLogs);
    };

    return (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 md:p-8">
            <div className="w-full max-w-4xl mx-auto bg-zinc-950 md:border md:border-zinc-800 md:rounded-3xl h-[100dvh] md:h-[90vh] flex flex-col overflow-hidden relative md:shadow-2xl animate-in zoom-in-95">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-xl shrink-0">
                    <div>
                        <h2 className="text-xl font-bold bg-gradient-to-r from-emerald-400 to-emerald-600 bg-clip-text text-transparent">
                            {state === 'preview' ? 'Workout Plan' : state === 'summary' ? 'Workout Complete' : 'Active Workout'}
                        </h2>
                        <p className="text-xs text-zinc-500 font-bold tracking-wider uppercase mt-1">
                            {plan.dayName}
                        </p>
                    </div>
                    {state === 'preview' ? (
                        <button onClick={onClose} className="p-2 bg-zinc-900 rounded-full hover:bg-zinc-800 transition-colors">
                            <X size={20} className="text-zinc-400" />
                        </button>
                    ) : state !== 'summary' ? (
                        <button onClick={() => setState('summary')} className="text-xs text-red-500 font-bold tracking-wider px-3 py-1.5 bg-red-500/10 rounded-full hover:bg-red-500/20">END EARLY</button>
                    ) : null}
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-6 pb-24 md:pb-6">

                    {state === 'preview' && (
                        <div className="space-y-6 max-w-lg mx-auto pb-24">
                            <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex gap-3 text-sm text-emerald-200">
                                <Check size={20} className="shrink-0 text-emerald-500" />
                                <p>Plan generated based on your last GZCLP blocks. Edit targets below if needed before starting.</p>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleApplyIntensity('deload')}
                                    className="rounded-xl border border-sky-500/20 bg-sky-500/10 px-3 py-3 text-left hover:border-sky-500/40 transition-colors"
                                >
                                    <RotateCcw size={16} className="mb-2 text-sky-400" />
                                    <div className="text-[11px] font-black uppercase tracking-wider text-sky-300">Deload</div>
                                    <div className="mt-0.5 text-[10px] leading-tight text-zinc-500">60% standard sets</div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleApplyIntensity('low-gear')}
                                    className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-3 text-left hover:border-amber-500/40 transition-colors"
                                >
                                    <Gauge size={16} className="mb-2 text-amber-400" />
                                    <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">Low Gear</div>
                                    <div className="mt-0.5 text-[10px] leading-tight text-zinc-500">85% standard sets</div>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleResetPlan}
                                    className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-3 text-left hover:border-zinc-700 transition-colors"
                                >
                                    <X size={16} className="mb-2 text-zinc-500" />
                                    <div className="text-[11px] font-black uppercase tracking-wider text-zinc-300">Reset</div>
                                    <div className="mt-0.5 text-[10px] leading-tight text-zinc-500">Original plan</div>
                                </button>
                            </div>

                            <div className="space-y-4">
                                {activeSets.map((set, idx) => (
                                    <React.Fragment key={idx}>
                                        <div className={`bg-zinc-900/50 border ${set.isLinkedToPrevious ? 'border-t-0 rounded-t-none border-t-zinc-800/50' : 'rounded-t-xl'} ${idx < activeSets.length - 1 && activeSets[idx + 1].isLinkedToPrevious ? 'border-b-0 rounded-b-none' : 'rounded-b-xl'} border-zinc-800 p-4 flex flex-col sm:flex-row items-center sm:justify-between gap-4 relative transition-colors`}>
                                            <div className="flex items-center justify-center sm:justify-start gap-3 w-full sm:w-auto">
                                                {/* Reorder Buttons */}
                                                <div className="flex flex-col shrink-0">
                                                    <button
                                                        onClick={() => {
                                                            if (idx === 0) return;
                                                            const newSets = [...activeSets];
                                                            const temp = newSets[idx - 1];
                                                            newSets[idx - 1] = newSets[idx];
                                                            newSets[idx] = temp;
                                                            setActiveSets(newSets);
                                                        }}
                                                        className="text-zinc-600 hover:text-white disabled:opacity-30 disabled:hover:text-zinc-600 p-0.5"
                                                        disabled={idx === 0}
                                                    ><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m18 15-6-6-6 6" /></svg></button>
                                                    <button
                                                        onClick={() => {
                                                            if (idx === activeSets.length - 1) return;
                                                            const newSets = [...activeSets];
                                                            const temp = newSets[idx + 1];
                                                            newSets[idx + 1] = newSets[idx];
                                                            newSets[idx] = temp;
                                                            setActiveSets(newSets);
                                                        }}
                                                        className="text-zinc-600 hover:text-white disabled:opacity-30 disabled:hover:text-zinc-600 p-0.5"
                                                        disabled={idx === activeSets.length - 1}
                                                    ><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg></button>
                                                </div>

                                                <div className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center font-bold text-xs shrink-0
                                                ${set.tier === 'T1' ? 'bg-purple-500/20 text-purple-400' : set.tier === 'T2' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-blue-500/20 text-blue-400'}`}>
                                                    {set.tier}
                                                </div>
                                                <div className="min-w-0 text-left">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="font-bold text-sm md:text-lg truncate">{set.exercise}</h3>
                                                        {set.noteTag && (
                                                            <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-sky-300">
                                                                {set.noteTag}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs md:text-sm text-zinc-400">{set.targetSets} sets x {set.targetReps} reps</p>
                                                    {(set.tier === 'T1' || set.tier === 'T2') && (
                                                        <div className="mt-2 flex flex-wrap gap-1" aria-label={`${set.exercise} rep scheme`}>
                                                            {REP_SCHEMES[set.tier].map(scheme => {
                                                                const selected = set.targetSets === scheme.sets && set.targetReps === scheme.reps;
                                                                return (
                                                                    <button
                                                                        key={`${scheme.sets}x${scheme.reps}`}
                                                                        type="button"
                                                                        aria-pressed={selected}
                                                                        onClick={() => {
                                                                            setActiveSets(prev => prev.map((item, itemIndex) =>
                                                                                itemIndex === idx ? changeWorkoutRepScheme(item, scheme) : item
                                                                            ));
                                                                        }}
                                                                        className={`rounded-md border px-2 py-1 text-[10px] font-black transition-colors ${
                                                                            selected
                                                                                ? set.tier === 'T1'
                                                                                    ? 'border-purple-400/50 bg-purple-500/20 text-purple-200'
                                                                                    : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                                                                : 'border-zinc-800 bg-zinc-950/60 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
                                                                        }`}
                                                                    >
                                                                        {scheme.sets}×{scheme.reps}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-center sm:justify-end w-full sm:w-auto gap-2 shrink-0 border-t border-zinc-800/50 pt-3 mt-1 sm:border-0 sm:pt-0 sm:mt-0">
                                                <button
                                                    onClick={() => {
                                                        const newSets = [...activeSets];
                                                        newSets[idx].targetWeight = Math.max(0, newSets[idx].targetWeight - 5);
                                                        setActiveSets(newSets);
                                                    }}
                                                    className="p-3 bg-zinc-800 rounded hover:bg-zinc-700 text-zinc-400 transition-all active:scale-95">
                                                    <Minus size={16} />
                                                </button>
                                                <div className="w-16 text-center font-bold text-lg">
                                                    {set.targetWeight}<span className="text-xs text-zinc-500">lbs</span>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        const newSets = [...activeSets];
                                                        newSets[idx].targetWeight += 5;
                                                        setActiveSets(newSets);
                                                    }}
                                                    className="p-3 bg-zinc-800 rounded hover:bg-zinc-700 text-zinc-400 transition-all active:scale-95">
                                                    <Plus size={16} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Superset Link Toggle */}
                                        {idx < activeSets.length - 1 && (
                                            <div className="flex justify-center -my-3 relative z-10 w-full">
                                                <button
                                                    onClick={() => {
                                                        const newSets = [...activeSets];
                                                        newSets[idx + 1].isLinkedToPrevious = !newSets[idx + 1].isLinkedToPrevious;
                                                        setActiveSets(newSets);
                                                    }}
                                                    className={`p-1.5 rounded-full border border-zinc-800 transition-colors ${activeSets[idx + 1].isLinkedToPrevious ? 'bg-emerald-500/20 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]' : 'bg-zinc-900 text-zinc-600 hover:text-white'}`}
                                                    title="Link as Superset"
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                                                </button>
                                            </div>
                                        )}
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>
                    )}

                    {state === 'active' && currentExercise && (
                        <div className="flex min-h-full max-w-md mx-auto flex-col items-center justify-start space-y-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:justify-center md:space-y-12 md:pb-0">
                            <div className="text-center space-y-4">
                                <span className="px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-zinc-900 text-zinc-400 border border-zinc-800">
                                    {currentExercise.tier} • Set {currentSetRepTrack} of {currentExercise.targetSets}
                                </span>
                                <h2 className="text-5xl font-black tracking-tight">{currentExercise.exercise}</h2>
                            </div>

                            <div className="text-center">
                                <div className="flex items-end justify-center gap-2">
                                    <span className="text-8xl font-black text-emerald-400">{currentExercise.targetWeight}</span>
                                    <span className="text-2xl font-bold text-emerald-500/50 mb-3">lbs</span>
                                </div>
                                <p className="text-2xl font-medium text-zinc-400 mt-2">Target: {currentExercise.targetReps} Reps</p>
                            </div>

                            {/* Notes Input */}
                            <div className="w-full">
                                <div className="flex items-center gap-2 mb-1">
                                    <FileText size={12} className="text-zinc-600" />
                                    <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider">Notes</span>
                                </div>
                                <input
                                    type="text"
                                    placeholder="Form cues, RPE, sticking points..."
                                    value={userNotes[currentExercise.exercise] || ''}
                                    onChange={e => setUserNotes(prev => ({ ...prev, [currentExercise.exercise]: e.target.value }))}
                                    className="w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-zinc-700 focus:border-emerald-500/50 outline-none transition-colors"
                                />
                            </div>

                            <div className="w-full pt-4 space-y-3">
                                <div className="text-center">
                                    <h3 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Reps Completed</h3>
                                    <p className="mt-1 text-xs text-zinc-600">Tap the reps you actually got.</p>
                                </div>
                                {loggedSet && (
                                    <div
                                        className={`rounded-2xl border px-4 py-3 text-center shadow-2xl animate-in fade-in zoom-in-95 ${
                                            loggedSet.reps >= loggedSet.targetReps
                                                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200 shadow-emerald-950/30'
                                                : 'border-amber-500/30 bg-amber-500/15 text-amber-100 shadow-amber-950/30'
                                        }`}
                                    >
                                        <div className="text-[10px] font-black uppercase tracking-[0.2em] opacity-70">Logged</div>
                                        <div className="mt-1 text-lg font-black">
                                            {loggedSet.exercise}: {loggedSet.reps}/{loggedSet.targetReps} reps
                                        </div>
                                    </div>
                                )}
                                <div className="grid grid-cols-4 gap-2">
                                    {Array.from({ length: currentExercise.targetReps + 1 }, (_, r) => (
                                        <button
                                            key={r}
                                            onClick={() => handleCompleteSet(r)}
                                            disabled={loggedSet !== null}
                                            className={`h-14 rounded-xl border font-black text-xl transition-all active:scale-95 ${
                                                r === currentExercise.targetReps
                                                    ? 'bg-emerald-500 text-black border-emerald-400 shadow-[0_0_30px_-12px_rgba(16,185,129,0.8)] hover:bg-emerald-400'
                                                    : r === 0
                                                        ? 'bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/20'
                                                        : 'bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
                                            } disabled:cursor-not-allowed disabled:opacity-50`}
                                        >
                                            {r}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {state === 'summary' && (
                        <div className="max-w-md mx-auto space-y-4 py-6 text-center h-full flex flex-col justify-center w-full px-4">
                            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-2 shrink-0">
                                <Check size={32} strokeWidth={3} />
                            </div>
                            <h2 className="text-3xl font-black">Workout Complete!</h2>
                            <p className="text-zinc-400 text-sm">Great job. Your logs are ready to save.</p>

                            <div className="text-left bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-3">
                                {executionLog.map((l, i) => (
                                    <div key={i} className="border-b border-zinc-800/50 pb-3 last:border-0 last:pb-0 space-y-2">
                                        <div className="flex justify-between items-center text-sm font-bold">
                                            <span className="text-zinc-300">{l.targetSets}x{l.targetReps} {l.exercise}</span>
                                            <span className={l.failed || l.actualReps.length < l.targetSets ? 'text-red-400' : 'text-emerald-400'}>
                                                {l.weight} lbs {(l.failed || l.actualReps.length < l.targetSets) && '(Fail)'}
                                            </span>
                                        </div>
                                        <div className="text-[11px] font-mono text-zinc-500">
                                            Actual: <span className="text-zinc-300">{l.actualReps.join('/')}</span>
                                        </div>
                                        {l.noteTag && (
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                                                {l.noteTag}
                                            </div>
                                        )}
                                        <input
                                            type="text"
                                            placeholder="Add notes..."
                                            value={userNotes[l.exercise] || ''}
                                            onChange={e => setUserNotes(prev => ({ ...prev, [l.exercise]: e.target.value }))}
                                            className="w-full bg-zinc-800/50 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-300 placeholder:text-zinc-700 focus:border-emerald-500/50 outline-none"
                                        />
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-3 pt-4 shrink-0">
                                <PrimaryActionButton
                                    onClick={finishWorkout}
                                    disabled={isSaving}
                                    className="h-auto w-full py-4 text-sm shadow-lg">
                                    {isSaving ? 'Syncing…' : 'Save to Logbook'}
                                </PrimaryActionButton>
                                <ActionButton
                                    onClick={onClose}
                                    disabled={isSaving}
                                    variant="danger"
                                    size="md"
                                    className="w-full">
                                    Discard & End Workout Without Saving
                                </ActionButton>
                            </div>
                        </div>
                    )}
                </div>

                {/* Sticky Action Footer for Preview */}
                {state === 'preview' && (
                    <div className="absolute bottom-0 left-0 right-0 z-10 flex shrink-0 justify-center border-t border-zinc-800 bg-zinc-950/80 p-6 pb-24 backdrop-blur-xl md:pb-6">
                        <PrimaryActionButton
                            onClick={handleStart}
                            className="h-auto w-full max-w-lg py-4 text-sm shadow-[0_0_40px_-10px_rgba(52,211,153,0.3)]">
                            Start workout
                        </PrimaryActionButton>
                    </div>
                )}
            </div>
        </div>
    );
}
