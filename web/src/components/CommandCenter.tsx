'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Dumbbell,
  Footprints,
  History,
  Home,
  LineChart,
  LoaderCircle,
  MessageCircle,
  Mountain,
  Plus,
  RefreshCw,
  Scale,
  Send,
  Settings,
  Utensils,
  X,
} from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts';
import { toast, Toaster } from 'react-hot-toast';
import { ActiveWorkout } from './ActiveWorkout';
import { BodyTab } from './BodyTab';
import { ClimbingTab } from './ClimbingTab';
import { EaglesPeakTab } from './EaglesPeakTab';
import { ExerciseTab } from './ExerciseTab';
import { LogModal } from './LogModal';
import { NutritionTab } from './NutritionTab';
import { RecentActivity } from './RecentActivity';
import { SettingsModal } from './SettingsModal';
import { WellnessCard } from './WellnessCard';
import { CustomTooltip } from './ui/Tooltips';
import { ActionButton } from './ui/ActionButton';
import { PrimaryActionButton } from './ui/PrimaryActionButton';
import { aggregateByWeek, calculateMovingAverage, calculateNetCalories, calculateTDEE, insertChartGapMarkers } from '@/lib/analytics';
import { predictNextWorkout } from '@/lib/gzclp-engine';
import {
  createLogRequest,
  createPendingWorkout,
  createWorkoutLogRequest,
  parsePendingWorkout,
  PendingWorkout,
  WORKOUT_OUTBOX_KEY,
} from '@/lib/log-request';
import type { AccountFeatures, DataContext, Lift, LogType, Message } from '@/lib/types';

type AppData = Partial<DataContext> & { accountFeatures?: AccountFeatures };
type SectionKey = 'today' | 'training' | 'body' | 'nutrition' | 'recovery' | 'peak' | 'climbing' | 'history';
type ActivityKey = 'biometrics' | 'exercise' | 'nutrition' | 'wellness' | 'eagles-peak' | 'climbing';
type DashboardRange = '1M' | '3M' | '6M' | 'ALL';

const FALLBACK_FEATURES: AccountFeatures = { eaglesPeak: false, climbing: false, privateModules: false };

function parseLogDate(value: string | Date) {
  if (value instanceof Date) return value;
  const text = String(value).split(' at ')[0].trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12);
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(text);
  if (slash) {
    const year = Number(slash[3]) < 100 ? 2000 + Number(slash[3]) : Number(slash[3]);
    return new Date(year, Number(slash[1]) - 1, Number(slash[2]), 12);
  }
  return new Date(value);
}

function dateKey(value: string | Date) {
  return parseLogDate(value).toLocaleDateString('en-US');
}

function dateTime(value: string | Date) {
  return parseLogDate(value).getTime();
}

function shortDate(value: string | Date) {
  return parseLogDate(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function compactTime(value: string) {
  const parts = String(value || '').split(':');
  return parts.length === 3 && parts[2] === '00' ? parts.slice(0, 2).join(':') : value;
}

function number(value: string | number | null | undefined) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function Trend({ value }: { value: number }) {
  const down = value < 0;
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return <span className={`inline-flex items-center gap-1 text-xs font-semibold ${down ? 'text-emerald-300' : 'text-amber-300'}`}><Icon size={13} /> {Math.abs(value).toFixed(1)} lb</span>;
}

function MetricCard({ label, value, detail, icon: Icon, accent }: { label: string; value: string; detail: React.ReactNode; icon: React.ElementType; accent: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3 sm:p-4">
      <div className="flex items-start justify-between gap-1.5"><span className="text-[9px] font-bold uppercase leading-[1.35] tracking-[0.08em] text-zinc-500 sm:text-[10px] sm:tracking-[0.16em]">{label}</span><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg sm:h-8 sm:w-8 sm:rounded-xl ${accent}`}><Icon size={14} /></span></div>
      <div className="mt-3 text-xl font-semibold tracking-[-0.035em] text-zinc-50 sm:mt-4 sm:text-2xl">{value}</div>
      <div className="mt-1 min-h-4 text-[10px] text-zinc-500 sm:text-xs">{detail}</div>
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return <div className="mb-6"><h1 className="text-3xl font-semibold tracking-[-0.04em] text-white">{title}</h1><p className="mt-1 text-sm text-zinc-500">{subtitle}</p></div>;
}

function CoachAvatar({ src, size = 'md', name = 'Clara' }: { src?: string; size?: 'sm' | 'md' | 'lg'; name?: string }) {
  const sizeClass = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-[50px] w-[50px]' : 'h-10 w-10';
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-violet-300/20 bg-violet-300/10 ring-2 ring-black/40 ${sizeClass}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src || '/avatars/clara.png'} alt={name} className="h-full w-full scale-[1.14] object-cover" />
    </span>
  );
}

function UserAvatar({ src, name }: { src?: string; name?: string }) {
  return (
    <span className="grid h-[50px] w-[50px] shrink-0 place-items-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.07] text-sm font-bold text-zinc-300 ring-2 ring-black/40">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name || 'You'} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true">{name?.trim()?.[0]?.toUpperCase() || 'Y'}</span>
      )}
    </span>
  );
}

type BodyTrendPoint = {
  date: string;
  shortDate: string;
  weight: number;
  weightAvg: number;
};

function DashboardWeightChart({ data, min, max }: { data: BodyTrendPoint[]; min: number; max: number }) {
  const chartData = insertChartGapMarkers(data, ['weight', 'weightAvg'], 7);
  const gaps = chartData.filter((point) => 'isDataGap' in point && point.isDataGap);

  return (
    <div className="mt-3 h-[230px] w-full">
      {data.length > 1 ? (
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <ComposedChart data={chartData} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="bodyTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#a78bfa" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#27272a" strokeOpacity={0.55} />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#52525b', fontSize: 9 }}
              minTickGap={32}
              tickFormatter={(value) => String(value).startsWith('__data_gap_') ? '' : shortDate(String(value))}
            />
            <YAxis
              domain={[min, max]}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#52525b', fontSize: 9 }}
              width={38}
              tickFormatter={(value) => Number(value).toFixed(0)}
            />
            <Tooltip content={<CustomTooltip unit=" lbs" />} cursor={{ stroke: '#52525b', strokeDasharray: '3 4' }} />
            {gaps.map((gap) => <ReferenceLine key={gap.date} x={gap.date} stroke="#52525b" strokeDasharray="3 4" />)}
            <Area type="monotone" dataKey="weightAvg" stroke="#a78bfa" strokeWidth={2.5} fill="url(#bodyTrendFill)" dot={false} activeDot={{ r: 4, fill: '#c4b5fd', stroke: '#18181b', strokeWidth: 2 }} connectNulls={false} />
            <Scatter dataKey="weight" fill="#c4b5fd" fillOpacity={0.38} line={false} />
          </ComposedChart>
        </ResponsiveContainer>
      ) : <div className="grid h-full place-items-center text-xs text-zinc-600">No weight trend yet.</div>}
    </div>
  );
}

export function CommandCenter({ isDraft = true }: { isDraft?: boolean }) {
  const [data, setData] = useState<AppData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionKey>('today');
  const [historyFilter, setHistoryFilter] = useState<ActivityKey>('exercise');
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachInput, setCoachInput] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachMessages, setCoachMessages] = useState<Message[]>([]);
  const [logType, setLogType] = useState<LogType>('weigh-in');
  const [logOpen, setLogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [pendingWorkout, setPendingWorkout] = useState<PendingWorkout | null>(null);
  const [isWorkoutSaving, setIsWorkoutSaving] = useState(false);
  const workoutSyncInFlightRef = useRef(false);
  const [suggestedWorkout, setSuggestedWorkout] = useState<unknown>(null);
  const [isSuggestingWorkout, setIsSuggestingWorkout] = useState(false);
  const [dashboardRange, setDashboardRange] = useState<DashboardRange>('1M');
  const [coachHistoryOffset, setCoachHistoryOffset] = useState(0);
  const [hasMoreCoachHistory, setHasMoreCoachHistory] = useState(true);
  const [isLoadingCoachHistory, setIsLoadingCoachHistory] = useState(false);
  const [previewAllModules, setPreviewAllModules] = useState(false);

  const loadData = useCallback(async (force = false) => {
    if (force) setIsRefreshing(true); else setIsLoading(true);
    try {
      const response = await fetch(`/api/data${force ? '?refresh=true' : ''}`);
      if (!response.ok) throw new Error('Could not load fitness data.');
      setData(await response.json());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load fitness data.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const syncPendingWorkout = useCallback(async (pending: PendingWorkout, announce = false) => {
    if (workoutSyncInFlightRef.current) return false;

    workoutSyncInFlightRef.current = true;
    setIsWorkoutSaving(true);
    const toastId = announce ? toast.loading('Syncing workout…') : undefined;

    try {
      const response = await fetch('/api/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createWorkoutLogRequest(pending.entries, pending.requestId)),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Workout sync failed.');
      if (result?.saved !== pending.entries.length) throw new Error('Incomplete workout sync.');

      localStorage.removeItem(WORKOUT_OUTBOX_KEY);
      setPendingWorkout(null);
      setWorkoutOpen(false);
      toast.success(announce ? 'Workout saved.' : 'Pending workout synced.', toastId ? { id: toastId } : undefined);
      await loadData(true);
      return true;
    } catch {
      if (announce) {
        toast.error('Workout saved locally. Google Sheets is unavailable; it will retry automatically.', toastId ? { id: toastId } : undefined);
      }
      return false;
    } finally {
      workoutSyncInFlightRef.current = false;
      setIsWorkoutSaving(false);
    }
  }, [loadData]);

  useEffect(() => {
    loadData();
    const savedRange = localStorage.getItem('commandCenter_dashboardRange');
    if (savedRange && ['1M', '3M', '6M', 'ALL'].includes(savedRange)) setDashboardRange(savedRange as DashboardRange);
    const storedWorkout = localStorage.getItem(WORKOUT_OUTBOX_KEY);
    const restoredWorkout = parsePendingWorkout(storedWorkout);
    if (restoredWorkout) setPendingWorkout(restoredWorkout);
    else if (storedWorkout) localStorage.removeItem(WORKOUT_OUTBOX_KEY);
    setPreviewAllModules(new URLSearchParams(window.location.search).get('previewModules') === 'all');
  }, [loadData]);

  useEffect(() => {
    if (!pendingWorkout) return;

    const retry = () => { void syncPendingWorkout(pendingWorkout); };
    retry();
    const interval = window.setInterval(retry, 60_000);
    window.addEventListener('online', retry);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', retry);
    };
  }, [pendingWorkout, syncPendingWorkout]);

  const lifts = useMemo(() => data?.lifts || [], [data?.lifts]);
  const weighIns = useMemo(() => data?.weighIns || [], [data?.weighIns]);
  const cardio = useMemo(() => data?.cardio || [], [data?.cardio]);
  const nutrition = useMemo(() => data?.nutrition || [], [data?.nutrition]);
  const eaglesPeakLogs = useMemo(() => data?.eaglesPeakLogs || [], [data?.eaglesPeakLogs]);
  const climbingLogs = useMemo(() => data?.climbingLogs || [], [data?.climbingLogs]);
  const hydrationLogs = useMemo(() => data?.hydrationLogs || [], [data?.hydrationLogs]);
  const wellnessLogs = useMemo(() => data?.wellnessLogs || [], [data?.wellnessLogs]);
  const profile = data?.userProfile;
  const preferences = profile?.preferences;
  const features = data?.accountFeatures || FALLBACK_FEATURES;
  const showNutrition = previewAllModules || !preferences?.hideNutrition;
  const showRecovery = previewAllModules || !!preferences?.showWellness;
  const showPeak = !!features.eaglesPeak && !!preferences?.showEaglesPeak;
  const showClimbing = !!features.climbing && !!preferences?.showClimbing;
  const plan = useMemo(() => predictNextWorkout(lifts), [lifts]);
  const today = dateKey(new Date());

  const sortedWeights = useMemo(() => [...weighIns].sort((a, b) => dateTime(b.date) - dateTime(a.date)), [weighIns]);
  const currentWeight = number(sortedWeights[0]?.weight);
  const currentBodyFat = number(sortedWeights[0]?.bodyFat);
  const recentCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentLifts = lifts.filter((lift) => dateTime(lift.date) >= recentCutoff);
  const trainingDays = new Set(recentLifts.map((lift) => dateKey(lift.date))).size;
  const weeklyVolume = recentLifts.reduce((sum, lift) => sum + number(lift.sets) * number(lift.reps) * number(lift.weight), 0);
  const recentCardio = cardio.filter((item) => dateTime(item.date) >= recentCutoff);
  const cardioMinutes = recentCardio.reduce((sum, item) => sum + number(item.duration), 0);
  const lastLift = [...lifts].sort((a, b) => dateTime(b.date) - dateTime(a.date))[0];
  const graphData = useMemo(() => {
    const ascending = [...weighIns].filter((entry) => number(entry.weight) > 0).sort((a, b) => dateTime(a.date) - dateTime(b.date));
    const withWeightAverage = calculateMovingAverage(ascending, 'weight', 7);
    const processed = calculateMovingAverage(withWeightAverage, 'bodyFat', 7);
    return processed.map((entry) => {
      const weightAvg = number(entry.weightAvg) || number(entry.weight);
      const bodyFatAvg = number(entry.bodyFatAvg) || null;
      return { date: entry.date, shortDate: shortDate(entry.date), weight: number(entry.weight), bodyFat: number(entry.bodyFat) || null, weightAvg: Number(weightAvg.toFixed(2)), bodyFatAvg: bodyFatAvg ? Number(bodyFatAvg.toFixed(2)) : null };
    });
  }, [weighIns]);

  const dashboardBodyData = useMemo(() => {
    if (dashboardRange === '1M') return graphData.slice(-30);
    if (dashboardRange === '3M') return graphData.slice(-90);
    if (dashboardRange === '6M') return aggregateByWeek(graphData.slice(-180)) as BodyTrendPoint[];
    return aggregateByWeek(graphData) as BodyTrendPoint[];
  }, [dashboardRange, graphData]);
  const dashboardDataIsAggregated = dashboardRange === '6M' || dashboardRange === 'ALL';
  const avgWeight = graphData.at(-1)?.weightAvg || currentWeight;
  const avgBodyFat = graphData.at(-1)?.bodyFatAvg || currentBodyFat;
  const comparisonCutoff = graphData.length ? dateTime(graphData.at(-1)!.date) - 6 * 24 * 60 * 60 * 1000 : 0;
  const comparisonAverage = [...graphData].reverse().find((point) => dateTime(point.date) <= comparisonCutoff)?.weightAvg;
  const weightDelta = avgWeight && comparisonAverage ? avgWeight - comparisonAverage : 0;
  const bodyValues = dashboardBodyData.flatMap((point) => [point.weight, point.weightAvg]).filter((value) => Number.isFinite(value));
  const bodyMin = bodyValues.length ? Math.floor(Math.min(...bodyValues) - 1) : 0;
  const bodyMax = bodyValues.length ? Math.ceil(Math.max(...bodyValues) + 1) : 1;

  const changeDashboardRange = (range: DashboardRange) => {
    setDashboardRange(range);
    localStorage.setItem('commandCenter_dashboardRange', range);
  };

  const todaysFood = nutrition.filter((item) => dateKey(item.date) === today);
  const caloriesIn = todaysFood.reduce((sum, item) => sum + number(item.calories), 0);
  const proteinIn = todaysFood.reduce((sum, item) => sum + number(item.protein), 0);
  const proteinTarget = number(profile?.proteinOverride) || number(profile?.goalWeight) || 180;
  const activityBurn = cardio.filter((item) => dateKey(item.date) === today).reduce((sum, item) => sum + number(item.duration) * 8, 0);
  const tdee = calculateTDEE(profile?.currentWeight as number | undefined, profile?.bmrOverride as number | undefined, profile?.tdeeOverride as number | undefined, profile?.activityLevel as number | undefined);
  const netCalories = calculateNetCalories(tdee, caloriesIn, activityBurn, false);
  const nutritionGraphData = useMemo(() => {
    const daily: Record<string, { calories: number; protein: number; date: string }> = {};
    nutrition.forEach((entry) => {
      const key = dateKey(entry.date);
      daily[key] ||= { calories: 0, protein: 0, date: key };
      daily[key].calories += number(entry.calories);
      daily[key].protein += number(entry.protein);
    });
    return Object.values(daily).sort((a, b) => dateTime(a.date) - dateTime(b.date)).slice(-14).map((entry) => ({ ...entry, shortDate: parseLogDate(entry.date).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }), target: tdee }));
  }, [nutrition, tdee]);

  const latestEntries = useMemo(() => [
    ...weighIns.slice(0, 8).map((entry) => ({ date: entry.date, kind: 'Weight', title: `${entry.weight} lb`, detail: entry.bodyFat ? `${entry.bodyFat}% body fat` : '' })),
    ...lifts.slice(-16).map((entry) => ({ date: entry.date, kind: 'Lift', title: entry.exercise, detail: `${entry.sets} × ${entry.reps} · ${entry.weight} lb` })),
    ...cardio.slice(-8).map((entry) => ({ date: entry.date, kind: 'Cardio', title: entry.activity, detail: `${entry.duration} min${entry.heartRate ? ` · ${entry.heartRate} bpm` : ''}` })),
    ...eaglesPeakLogs.slice(-4).map((entry) => ({ date: entry.date, kind: 'Peak', title: 'Eagles Peak', detail: `${compactTime(entry.ascentTime)} ascent` })),
    ...climbingLogs.slice(-4).map((entry) => ({ date: entry.date, kind: 'Climb', title: entry.discipline, detail: `${entry.total} sends · ${entry.hardest}` })),
  ].filter((entry) => entry.date).sort((a, b) => dateTime(b.date) - dateTime(a.date)).slice(0, 7), [weighIns, lifts, cardio, eaglesPeakLogs, climbingLogs]);

  const navItems = useMemo(() => {
    const items: Array<{ key: SectionKey; label: string; icon: React.ElementType }> = [
      { key: 'today', label: 'Dashboard', icon: Home },
      { key: 'training', label: 'Training', icon: Dumbbell },
      { key: 'body', label: 'Body', icon: LineChart },
    ];
    if (showPeak) items.push({ key: 'peak', label: 'Eagles Peak', icon: Mountain });
    if (showClimbing) items.push({ key: 'climbing', label: 'Climbing', icon: Mountain });
    if (showNutrition) items.push({ key: 'nutrition', label: 'Nutrition', icon: Utensils });
    if (showRecovery) items.push({ key: 'recovery', label: 'Recovery', icon: Activity });
    items.push({ key: 'history', label: 'History', icon: History });
    return items;
  }, [showPeak, showClimbing, showNutrition, showRecovery]);

  useEffect(() => { if (!navItems.some((item) => item.key === activeSection)) setActiveSection('today'); }, [activeSection, navItems]);

  const openLog = (type: LogType) => { setLogType(type); setLogOpen(true); };

  const startWorkout = () => {
    if (pendingWorkout) {
      toast.error('Your previous workout is still waiting to sync. Retry it before starting another.');
      return;
    }
    setWorkoutOpen(true);
  };

  const saveLog = async (entry: unknown) => {
    const response = await fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(createLogRequest(entry, logType)) });
    if (!response.ok) throw new Error('Log could not be saved.');
    setLogOpen(false);
    await loadData(true);
  };

  const completeWorkout = async (entries: Lift[]) => {
    if (entries.length === 0) {
      toast.error('There are no completed sets to save.');
      return;
    }

    const pending = createPendingWorkout(entries, crypto.randomUUID());
    try {
      localStorage.setItem(WORKOUT_OUTBOX_KEY, JSON.stringify(pending));
      setPendingWorkout(pending);
      setWorkoutOpen(false);
    } catch {
      toast.error('This browser could not store the workout safely. Keep this screen open and try again.');
      return;
    }

    await syncPendingWorkout(pending, true);
  };

  const suggestWorkout = async (constraints: string) => {
    if (!profile?.workoutBlueprint) return;
    setIsSuggestingWorkout(true);
    try {
      const response = await fetch('/api/blueprint', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blueprint: profile.workoutBlueprint, constraints, lifts, clientDate: today }) });
      if (!response.ok) throw new Error('Could not generate workout');
      setSuggestedWorkout(await response.json());
    } catch { toast.error('Could not generate the workout.'); }
    finally { setIsSuggestingWorkout(false); }
  };

  const logHydration = async (amount: number) => {
    const now = new Date();
    const response = await fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'hydration', data: { date: today, time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), amount, source: 'Quick Add' } }) });
    if (!response.ok) throw new Error('Could not save hydration');
    await loadData(true);
  };

  const logWellness = async (mood: number, energy: number, notes: string) => {
    const response = await fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'wellness', data: { date: today, mood, energy, notes } }) });
    if (!response.ok) throw new Error('Could not save wellness');
    await loadData(true);
  };

  const askCoach = async () => {
    const text = coachInput.trim();
    if (!text || coachLoading) return;
    const userMessage: Message = { id: crypto.randomUUID(), role: 'user', content: text };
    const nextMessages = [...coachMessages, userMessage];
    setCoachMessages(nextMessages); setCoachInput(''); setCoachLoading(true);
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: nextMessages, clientDate: new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), clientTime: new Date().toLocaleTimeString('en-US'), dataContext: data }) });
      if (!response.ok) throw new Error('Coach unavailable');
      const result = await response.json();
      setCoachMessages((messages) => [...messages, { id: crypto.randomUUID(), role: 'assistant', content: result.role === 'assistant' ? result.content : result.text }]);
    } catch { toast.error('Clara is unavailable right now.'); }
    finally { setCoachLoading(false); }
  };

  const loadCoachHistory = async () => {
    if (isLoadingCoachHistory || !hasMoreCoachHistory) return;
    setIsLoadingCoachHistory(true);
    try {
      const response = await fetch(`/api/history?limit=10&offset=${coachHistoryOffset}`);
      if (!response.ok) throw new Error('Could not load the previous conversation.');
      const previousMessages: Message[] = await response.json();
      if (previousMessages.length < 10) setHasMoreCoachHistory(false);
      if (previousMessages.length > 0) {
        setCoachMessages((messages) => {
          const existingIds = new Set(messages.map((message) => message.id));
          return [...previousMessages.filter((message) => !existingIds.has(message.id)), ...messages];
        });
        setCoachHistoryOffset((offset) => offset + previousMessages.length);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load the previous conversation.');
    } finally {
      setIsLoadingCoachHistory(false);
    }
  };

  const recentActivityProps = { weighIns, lifts, cardio, nutrition, eaglesPeakLogs, climbingLogs, hydrationLogs, wellnessLogs };

  if (isLoading && !data) return <div className="grid h-screen place-items-center bg-[#090a0a] text-zinc-400"><div className="flex items-center gap-3 text-sm"><LoaderCircle className="animate-spin text-emerald-300" size={18} /> Loading data…</div></div>;

  const renderSection = () => {
    if (activeSection === 'training') return <div className="mx-auto max-w-[860px] [&_.h-64]:h-72"><SectionHeader title="Training" subtitle="Progression, strength trends, records, and recent sessions." /><div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-6"><ExerciseTab lifts={lifts} currentWeight={currentWeight ? String(currentWeight) : '--'} avgWeight={avgWeight} preferences={preferences} onOpenLogModal={openLog} onStartWorkout={startWorkout} onSuggestBlueprint={suggestWorkout} suggestedWorkout={suggestedWorkout} isSuggestingWorkout={isSuggestingWorkout} /><RecentActivity activeGraph="exercise" {...recentActivityProps} /></div></div>;

    if (activeSection === 'body') return <div className="mx-auto max-w-[860px] [&_.h-64]:h-72"><SectionHeader title="Body" subtitle="Weight, body fat, rolling averages, and weigh-in history." /><div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-6"><div className="mb-6 grid gap-3 sm:grid-cols-2"><MetricCard label="Weight" value={currentWeight ? `${currentWeight.toFixed(1)} lb` : '—'} detail={`${avgWeight.toFixed(1)} lb 7-day average`} icon={Scale} accent="bg-violet-300/10 text-violet-300" />{!preferences?.hideBodyFat && <MetricCard label="Body fat" value={currentBodyFat ? `${currentBodyFat.toFixed(1)}%` : '—'} detail={`${avgBodyFat.toFixed(1)}% 7-day average`} icon={Activity} accent="bg-emerald-300/10 text-emerald-300" />}</div><BodyTab graphData={graphData} preferences={preferences} onOpenLogModal={openLog} /><RecentActivity activeGraph="biometrics" {...recentActivityProps} /></div></div>;

    if (activeSection === 'peak') return <div className="mx-auto max-w-[860px] [&_.h-64]:h-72"><SectionHeader title="Eagles Peak" subtitle="Ascent pace, round-trip time, and climb history." /><div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-6"><EaglesPeakTab eaglesPeakLogs={eaglesPeakLogs} onOpenLogModal={openLog} /><RecentActivity activeGraph="eagles-peak" {...recentActivityProps} /></div></div>;

    if (activeSection === 'climbing') return <div className="mx-auto max-w-[860px]"><SectionHeader title="Climbing" subtitle="Sessions, sends, attempts, and grade distribution." /><div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-6"><ClimbingTab climbingLogs={climbingLogs} onOpenLogModal={openLog} /><RecentActivity activeGraph="climbing" {...recentActivityProps} /></div></div>;

    if (activeSection === 'nutrition') return <div className="mx-auto max-w-[860px] [&_.h-64]:h-72"><SectionHeader title="Nutrition" subtitle="Meal logging, energy balance, and protein." /><div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-6"><NutritionTab nutritionGraphData={nutritionGraphData} netCalories={netCalories} caloriesIn={caloriesIn} proteinIn={proteinIn} proteinTarget={proteinTarget} onOpenLogModal={openLog} /><RecentActivity activeGraph="nutrition" {...recentActivityProps} /></div></div>;

    if (activeSection === 'recovery') return <div className="mx-auto max-w-[860px]"><SectionHeader title="Recovery" subtitle="Hydration, mood, and recent wellness notes." /><div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-6"><WellnessCard hydrationLogs={hydrationLogs} wellnessLogs={wellnessLogs} onLogHydration={logHydration} onLogWellness={logWellness} hydrationTarget={preferences?.hydrationTarget} /><RecentActivity activeGraph="wellness" {...recentActivityProps} /></div></div>;

    if (activeSection === 'history') {
      const filters: Array<{ key: ActivityKey; label: string }> = [{ key: 'exercise', label: 'Training' }, { key: 'biometrics', label: 'Body' }, ...(showPeak ? [{ key: 'eagles-peak' as ActivityKey, label: 'Peak' }] : []), ...(showClimbing ? [{ key: 'climbing' as ActivityKey, label: 'Climbing' }] : []), ...(showNutrition ? [{ key: 'nutrition' as ActivityKey, label: 'Nutrition' }] : []), ...(showRecovery ? [{ key: 'wellness' as ActivityKey, label: 'Recovery' }] : [])];
      return <div className="mx-auto max-w-[1000px]"><SectionHeader title="History" subtitle="Recent entries from every enabled section." /><div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-6"><div className="flex gap-2 overflow-x-auto pb-2">{filters.map((filter) => <button key={filter.key} onClick={() => setHistoryFilter(filter.key)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${historyFilter === filter.key ? 'bg-zinc-100 text-zinc-950' : 'bg-white/[0.04] text-zinc-500 hover:text-zinc-200'}`}>{filter.label}</button>)}</div><RecentActivity activeGraph={historyFilter} {...recentActivityProps} /></div></div>;
    }

    return <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="text-3xl font-semibold tracking-[-0.04em] text-white">Dashboard</h1><p className="mt-1 text-sm text-zinc-500">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p></div><ActionButton onClick={() => openLog('lift')} variant="secondary" size="sm" icon={<Plus size={15} />} iconPosition="start">Log activity</ActionButton></div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><MetricCard label="Weight" value={currentWeight ? `${currentWeight.toFixed(1)} lb` : '—'} detail={weightDelta ? <span className="flex items-center gap-2"><Trend value={weightDelta} /><span>7-day average change</span></span> : `${avgWeight.toFixed(1)} lb 7-day average`} icon={Scale} accent="bg-violet-300/10 text-violet-300" /><MetricCard label="Training this week" value={`${trainingDays} days`} detail={`${weeklyVolume.toLocaleString()} lb volume`} icon={Dumbbell} accent="bg-emerald-300/10 text-emerald-300" /><MetricCard label="Last lift" value={lastLift ? `${lastLift.weight} lb` : '—'} detail={lastLift ? `${lastLift.exercise} · ${lastLift.sets} × ${lastLift.reps}` : 'No lift logged'} icon={Dumbbell} accent="bg-amber-300/10 text-amber-300" /><MetricCard label="Cardio this week" value={`${Math.round(cardioMinutes)} min`} detail={`${recentCardio.length} sessions`} icon={Footprints} accent="bg-sky-300/10 text-sky-300" /></div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="flex h-full flex-col rounded-3xl border border-white/[0.07] bg-[#101211] p-5 sm:p-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">Next workout</div><h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">{plan.dayName}</h2></div><PrimaryActionButton onClick={startWorkout} icon={<ArrowRight size={15} />}>Start workout</PrimaryActionButton></div><div className="mt-5 overflow-hidden rounded-2xl border border-white/[0.06] bg-black/15">{plan.sets.map((set) => <div key={`${set.exercise}-${set.tier}`} className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-white/[0.055] px-3 py-3.5 last:border-0 sm:grid-cols-[38px_minmax(0,1fr)_auto] sm:gap-3 sm:px-3.5"><span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.05] text-[9px] font-black text-zinc-500">{set.tier}</span><div className="truncate text-sm font-semibold text-zinc-200">{set.exercise}</div><div className="whitespace-nowrap text-[10px] font-medium tabular-nums text-zinc-500 sm:text-xs">{set.targetSets} × {set.targetReps}<span className="mx-1 text-zinc-700 sm:mx-1.5">·</span>{set.targetWeight ? `${set.targetWeight} lb` : 'Bodyweight'}</div></div>)}</div><ActionButton onClick={() => setActiveSection('training')} variant="quiet" size="sm" className="mt-auto self-start" icon={<ArrowRight size={13} />}>Open training</ActionButton></section>

        <section className="h-full rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5 sm:p-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-300/70">Weight trend</div><div className="mt-2 flex items-baseline gap-2"><h2 className="text-2xl font-semibold">{currentWeight ? `${currentWeight.toFixed(1)} lb` : '—'}</h2>{weightDelta !== 0 && <Trend value={weightDelta} />}</div><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-600"><span>{dashboardBodyData.length} {dashboardDataIsAggregated ? 'weekly averages' : 'weigh-ins'}</span><span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-violet-300/50" />{dashboardDataIsAggregated ? 'Weekly' : 'Daily'}</span><span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full bg-violet-400" />7-day average</span></div></div><div className="flex w-fit rounded-xl border border-white/[0.07] bg-black/20 p-1">{(['1M', '3M', '6M', 'ALL'] as const).map((range) => <button key={range} onClick={() => changeDashboardRange(range)} className={`rounded-lg px-2.5 py-1.5 text-[9px] font-bold ${dashboardRange === range ? 'bg-white/[0.09] text-zinc-100' : 'text-zinc-600 hover:text-zinc-300'}`}>{range}</button>)}</div></div><DashboardWeightChart data={dashboardBodyData} min={bodyMin} max={bodyMax} /><ActionButton onClick={() => setActiveSection('body')} variant="quiet" size="sm" className="self-start" icon={<ArrowRight size={13} />}>Open body details</ActionButton></section>
      </div>

      <section className="mt-5 rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5 sm:p-6"><div className="flex items-center justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">Latest entries</div><h2 className="mt-2 text-lg font-semibold">Recent activity</h2></div><ActionButton onClick={() => setActiveSection('history')} variant="quiet" size="sm">View all</ActionButton></div><div className="mt-4 grid gap-x-8 sm:grid-cols-2">{latestEntries.map((entry, index) => <div key={`${entry.kind}-${entry.date}-${index}`} className="flex items-center gap-3 border-t border-white/[0.05] py-3"><span className="w-12 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">{entry.kind}</span><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-zinc-300">{entry.title}</div><div className="truncate text-[10px] text-zinc-600">{entry.detail}</div></div><span className="shrink-0 text-[10px] text-zinc-700">{shortDate(entry.date)}</span></div>)}</div></section>
    </>;
  };

  return (
    <div className="h-screen overflow-y-auto bg-[#090a0a] text-zinc-100 selection:bg-emerald-300/25">
      <Toaster position="top-right" toastOptions={{ style: { background: '#161817', color: '#fff', border: '1px solid #292c2a' } }} />
      <div className="pointer-events-none fixed inset-0 opacity-60 [background:radial-gradient(circle_at_18%_0%,rgba(69,123,99,0.12),transparent_32%),radial-gradient(circle_at_90%_24%,rgba(148,113,61,0.08),transparent_24%)]" />
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} currentProfile={profile} onSave={() => loadData(true)} accountFeatures={features} />
      <LogModal isOpen={logOpen} onClose={() => setLogOpen(false)} type={logType} onSave={saveLog} preferences={preferences} accountFeatures={features} lifts={lifts} />
      {workoutOpen && <ActiveWorkout plan={plan} lifts={lifts} onClose={() => setWorkoutOpen(false)} onComplete={completeWorkout} isSaving={isWorkoutSaving} onWorkoutStateChange={() => undefined} messages={coachMessages} input={coachInput} setInput={setCoachInput} handleChatSubmit={(event) => { event.preventDefault(); askCoach(); }} isLoading={coachLoading} userAvatar={profile?.userAvatar} coachAvatar={profile?.customCoachAvatar} coachName={profile?.customCoachName} />}

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-white/[0.06] bg-[#0b0c0c]/95 px-5 py-6 backdrop-blur-xl lg:flex">
        <button onClick={() => setActiveSection('today')} className="flex items-center gap-3 px-2 text-left"><div className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-sm font-black text-emerald-200">E</div><div><div className="text-sm font-bold tracking-[0.12em]">EXCELSIOR</div><div className={`mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] ${isDraft ? 'text-amber-300/70' : 'text-emerald-300/60'}`}>{isDraft ? 'Concept draft' : 'Command center'}</div></div></button>
        <nav className="mt-10 space-y-1">{navItems.map((item) => <button key={item.key} onClick={() => setActiveSection(item.key)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${activeSection === item.key ? 'bg-white/[0.07] text-white' : 'text-zinc-500 hover:bg-white/[0.035] hover:text-zinc-300'}`}><item.icon size={17} /><span className="font-medium">{item.label}</span>{activeSection === item.key && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-300" />}</button>)}</nav>
        <div className="mt-auto space-y-2">{isDraft && <Link href="/" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-500 hover:bg-white/[0.035] hover:text-zinc-200"><ArrowRight size={17} className="rotate-180" /> Live version</Link>}<button onClick={() => setCoachOpen(true)} className="flex w-full items-center gap-3 rounded-xl border border-violet-300/15 bg-violet-300/[0.06] px-2.5 py-2 text-left text-sm text-violet-100 hover:bg-violet-300/[0.1]"><CoachAvatar src={profile?.customCoachAvatar} size="sm" /><span>{profile?.customCoachName || 'Clara'}</span></button><button onClick={() => setSettingsOpen(true)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-600 hover:bg-white/[0.035] hover:text-zinc-300"><Settings size={17} /> Settings</button></div>
      </aside>

      <div className="relative min-h-full pb-24 lg:ml-[232px] lg:pb-0">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-white/[0.06] bg-[#090a0a]/88 px-5 backdrop-blur-xl sm:px-8 lg:px-10">
          <button onClick={() => setActiveSection('today')} className="flex items-center gap-3 lg:hidden"><span className="grid h-8 w-8 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-xs font-black text-emerald-200">E</span><span className="text-xs font-bold tracking-[0.14em]">EXCELSIOR</span>{isDraft && <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-2 py-1 text-[8px] font-bold uppercase tracking-[0.16em] text-amber-200">Draft</span>}</button>
          <div className="hidden items-center gap-3 text-xs lg:flex">{isDraft && <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-200">Draft direction</span>}<span className="flex items-center gap-2 text-zinc-600"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />Google Sheets</span>{isDraft && <Link href="/" className="text-zinc-500 hover:text-zinc-200">Return to live version</Link>}</div>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => loadData(true)} aria-label="Refresh data" className="grid h-9 w-9 place-items-center rounded-xl text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200"><RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} /></button>
            <button onClick={() => setSettingsOpen(true)} className="flex items-center gap-3 rounded-xl p-1 hover:bg-white/[0.04]">
              <div className="hidden text-right sm:block"><div className="text-xs font-semibold">{profile?.name || 'Profile'}</div></div>
              <div className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl border border-white/[0.08] bg-[#171918] text-xs font-bold text-zinc-300">
                {profile?.userAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.userAvatar} alt="" className="h-full w-full object-cover" />
                ) : (profile?.name?.[0] || 'A')}
              </div>
            </button>
          </div>
        </header>
        {pendingWorkout && (
          <div className="border-b border-amber-300/15 bg-amber-300/[0.07] px-5 py-3 sm:px-8 lg:px-10">
            <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
              <span><strong>Workout saved locally.</strong> Waiting for Google Sheets; automatic retry is active.</span>
              <button
                type="button"
                onClick={() => void syncPendingWorkout(pendingWorkout, true)}
                disabled={isWorkoutSaving}
                className="rounded-lg border border-amber-200/20 bg-amber-100/10 px-3 py-1.5 font-semibold hover:bg-amber-100/15 disabled:cursor-wait disabled:opacity-50"
              >
                {isWorkoutSaving ? 'Syncing…' : 'Retry now'}
              </button>
            </div>
          </div>
        )}
        <div className="sticky top-[68px] z-10 border-b border-white/[0.05] bg-[#090a0a]/92 px-4 py-2 backdrop-blur-xl lg:hidden"><div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">{navItems.map((item) => <button key={item.key} onClick={() => setActiveSection(item.key)} className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold ${activeSection === item.key ? 'bg-zinc-100 text-zinc-950' : 'bg-white/[0.04] text-zinc-500'}`}>{item.label}</button>)}</div></div>
        <main className="mx-auto max-w-[1240px] px-5 py-7 sm:px-8 lg:px-10 lg:py-9">{renderSection()}</main>
      </div>

      <nav className="fixed inset-x-3 bottom-3 z-30 flex h-16 items-center justify-around rounded-2xl border border-white/[0.08] bg-[#111312]/95 px-1 shadow-2xl backdrop-blur-xl sm:px-3 lg:hidden"><button onClick={() => setActiveSection('today')} className={`flex min-w-0 flex-1 flex-col items-center gap-1 text-[8px] font-semibold uppercase leading-none tracking-wide sm:text-[9px] sm:tracking-wider ${activeSection === 'today' ? 'text-white' : 'text-zinc-600'}`}><Home size={18} />Dashboard</button><button onClick={() => setActiveSection('training')} className={`flex min-w-0 flex-1 flex-col items-center gap-1 text-[8px] font-semibold uppercase leading-none tracking-wide sm:text-[9px] sm:tracking-wider ${activeSection === 'training' ? 'text-white' : 'text-zinc-600'}`}><Dumbbell size={18} />Training</button><button onClick={() => openLog('lift')} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-[8px] font-semibold uppercase leading-none tracking-wide text-emerald-300 sm:text-[9px] sm:tracking-wider"><span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-300 text-emerald-950"><Plus size={17} /></span>Log</button><button onClick={() => setActiveSection('body')} className={`flex min-w-0 flex-1 flex-col items-center gap-1 text-[8px] font-semibold uppercase leading-none tracking-wide sm:text-[9px] sm:tracking-wider ${activeSection === 'body' ? 'text-white' : 'text-zinc-600'}`}><LineChart size={18} />Body</button><button onClick={() => setCoachOpen(true)} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-[8px] font-semibold uppercase leading-none tracking-wide text-zinc-600 sm:text-[9px] sm:tracking-wider"><MessageCircle size={18} />Clara</button></nav>

      {coachOpen && <button aria-label="Close Clara" onClick={() => setCoachOpen(false)} className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />}
      <aside className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-[420px] flex-col border-l border-white/[0.08] bg-[#0e100f] shadow-2xl transition-transform duration-300 ${coachOpen ? 'translate-x-0' : 'translate-x-full'}`}><div className="flex h-[68px] items-center gap-3 border-b border-white/[0.07] px-5"><CoachAvatar src={profile?.customCoachAvatar} name={profile?.customCoachName || 'Clara'} /><div><div className="text-sm font-semibold">{profile?.customCoachName || 'Clara'}</div><div className="text-[9px] uppercase tracking-[0.14em] text-zinc-600">Coach</div></div><button onClick={() => setCoachOpen(false)} aria-label="Close Clara" className="ml-auto grid h-9 w-9 place-items-center rounded-xl text-zinc-500 hover:bg-white/[0.05] hover:text-white"><X size={17} /></button></div><div className="flex-1 space-y-5 overflow-y-auto p-5">{hasMoreCoachHistory && <div className="flex justify-center"><button onClick={loadCoachHistory} disabled={isLoadingCoachHistory} className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.035] px-4 py-2 text-xs font-medium text-zinc-400 hover:border-white/[0.14] hover:text-white disabled:opacity-50">{isLoadingCoachHistory ? <LoaderCircle size={14} className="animate-spin" /> : <History size={14} className="text-violet-300" />}{coachMessages.length === 0 ? 'Display previous conversation' : 'Load older messages'}</button></div>}{coachMessages.length === 0 && <div className="py-8 text-center"><div className="text-sm font-medium text-zinc-300">Ask {profile?.customCoachName || 'Clara'}</div><div className="mx-auto mt-1 max-w-[240px] text-xs leading-5 text-zinc-600">Workouts, trends, and recent entries are all available here.</div></div>}{coachMessages.filter((message) => !message.content.startsWith('SYSTEM_EVENT:')).map((message) => <div key={message.id} className={`flex items-end gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>{message.role === 'assistant' && <CoachAvatar src={profile?.customCoachAvatar} name={profile?.customCoachName || 'Clara'} size="lg" /> }<div className={`max-w-[72%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'bg-zinc-100 text-zinc-900' : 'border border-white/[0.07] bg-white/[0.04] text-zinc-300'}`}>{message.content}</div>{message.role === 'user' && <UserAvatar src={profile?.userAvatar} name={profile?.name} />}</div>)}{coachLoading && <div className="flex items-center gap-2 text-xs text-zinc-600"><LoaderCircle size={14} className="animate-spin" /> Thinking…</div>}</div><form onSubmit={(event) => { event.preventDefault(); askCoach(); }} className="border-t border-white/[0.07] p-4"><div className="flex items-end gap-2 rounded-2xl border border-white/[0.08] bg-black/20 p-2 focus-within:border-emerald-300/20"><textarea value={coachInput} onChange={(event) => setCoachInput(event.target.value)} rows={2} placeholder={`Ask ${profile?.customCoachName || 'Clara'}…`} className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1 text-sm text-zinc-200 outline-none placeholder:text-zinc-700" /><button type="submit" disabled={!coachInput.trim() || coachLoading} className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-300 text-emerald-950 disabled:opacity-30"><Send size={15} /></button></div></form></aside>
    </div>
  );
}
