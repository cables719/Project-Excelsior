import React, { useState, useMemo } from 'react';
import { Scale } from 'lucide-react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, ComposedChart, Line, Scatter, CartesianGrid, ReferenceLine } from 'recharts';
import { CustomTooltip } from './ui/Tooltips';
import { aggregateByWeek, insertChartGapMarkers } from '../lib/analytics';
import { LogType } from '@/lib/types';
import { ActionTile } from './ui/ActionTile';

interface BodyTabProps {
    graphData: any[];
    preferences?: any;
    onOpenLogModal: (type: LogType) => void;
}

export function BodyTab({ graphData, preferences, onOpenLogModal }: BodyTabProps) {
    const [timeRange, setTimeRange] = useState<'1M' | '3M' | '6M' | 'ALL'>('1M');
    const [isChartReady, setIsChartReady] = useState(false);

    // Load saved preference on mount
    React.useEffect(() => {
        setIsChartReady(true);
        const saved = localStorage.getItem('bodyTab_timeRange');
        if (saved && (['1M', '3M', '6M', 'ALL'] as const).includes(saved as any)) {
            setTimeRange(saved as '1M' | '3M' | '6M' | 'ALL');
        }
    }, []);

    // Save preference on change
    const handleTimeRangeChange = (range: '1M' | '3M' | '6M' | 'ALL') => {
        setTimeRange(range);
        localStorage.setItem('bodyTab_timeRange', range);
    };

    const processedData = useMemo(() => {
        if (!graphData || graphData.length === 0) return [];

        switch (timeRange) {
            case '1M':
                return graphData.slice(-30);
            case '3M':
                return graphData.slice(-90);
            case '6M':
                return aggregateByWeek(graphData.slice(-180));
            case 'ALL':
                return aggregateByWeek(graphData);
            default:
                return graphData.slice(-30);
        }
    }, [graphData, timeRange]);

    const chartData = useMemo(
        () => insertChartGapMarkers(
            processedData,
            ['weight', 'bodyFat', 'weightAvg', 'bodyFatAvg'],
            7
        ),
        [processedData]
    );
    const dataGaps = chartData.filter(point => point.isDataGap);
    const isAggregated = timeRange === '6M' || timeRange === 'ALL';

    return (
        <>
            {/* Action Buttons: Weigh-in */}
            <div className="space-y-6 mb-8">
                <ActionTile
                    onClick={() => onOpenLogModal('weigh-in')}
                    description="Log weight & body fat"
                    icon={Scale}
                    title="Log Body Stats"
                    tone="violet"
                />
            </div>

            {/* Time Range Filter */}
            <div className="flex justify-start gap-2 mb-4 bg-zinc-900/50 p-1 rounded-xl w-fit border border-zinc-800/50">
                {(['1M', '3M', '6M', 'ALL'] as const).map(range => (
                    <button
                        key={range}
                        onClick={() => handleTimeRangeChange(range)}
                        className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${timeRange === range
                            ? 'bg-zinc-800 text-white shadow-sm'
                            : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                    >
                        {range}
                    </button>
                ))}
            </div>

            {/* GRAPH 1: Weight */}
            <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-2xl p-6 h-64 relative animate-in fade-in zoom-in-95">
                <div className="absolute top-4 left-6 flex flex-col z-10 bg-zinc-900/80 px-2 py-1 rounded-md backdrop-blur-sm">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase">Weight Trend (Lbs)</span>
                    {isAggregated && <span className="text-[9px] text-zinc-400 italic mt-0.5">Showing Weekly Averages</span>}
                    {dataGaps.length > 0 && <span className="text-[9px] text-zinc-500 italic mt-0.5">Dashed break = 7+ days without data</span>}
                </div>
                {isChartReady && (
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                        <ComposedChart data={chartData} margin={{ top: 20, right: 0, left: -20, bottom: 0 }}>
                            <CartesianGrid vertical={false} stroke="#27272a" />
                            <XAxis dataKey="date" hide />
                            <YAxis domain={['auto', 'auto']} orientation="left" tick={{ fill: '#52525b', fontSize: 10 }} tickLine={false} axisLine={false} />
                            <Tooltip content={<CustomTooltip unit=" lbs" />} />
                            {dataGaps.map(gap => (
                                <ReferenceLine key={gap.date} x={gap.date} stroke="#52525b" strokeDasharray="3 4" />
                            ))}
                            <Line type="monotone" dataKey="weightAvg" stroke="#8b5cf6" strokeWidth={3} dot={false} strokeOpacity={0.8} connectNulls={false} />
                            <Scatter dataKey="weight" fill="#8b5cf6" fillOpacity={0.3} />
                        </ComposedChart>
                    </ResponsiveContainer>
                )}
            </div>

            {/* GRAPH 2: Body Fat */}
            {!preferences?.hideBodyFat && (
                <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-2xl p-6 h-64 relative animate-in fade-in zoom-in-95 mt-4">
                    <div className="absolute top-4 left-6 flex flex-col z-10 bg-zinc-900/80 px-2 py-1 rounded-md backdrop-blur-sm">
                        <span className="text-[10px] font-bold text-zinc-500 uppercase">Body Fat % Trend</span>
                        {isAggregated && <span className="text-[9px] text-zinc-400 italic mt-0.5">Showing Weekly Averages</span>}
                        {dataGaps.length > 0 && <span className="text-[9px] text-zinc-500 italic mt-0.5">Dashed break = 7+ days without data</span>}
                    </div>
                    {isChartReady && (
                        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <ComposedChart data={chartData} margin={{ top: 20, right: 0, left: -20, bottom: 0 }}>
                                <CartesianGrid vertical={false} stroke="#27272a" />
                                <XAxis dataKey="date" hide />
                                <YAxis domain={['auto', 'auto']} orientation="left" tick={{ fill: '#52525b', fontSize: 10 }} tickLine={false} axisLine={false} />
                                <Tooltip content={<CustomTooltip unit="%" />} />
                                {dataGaps.map(gap => (
                                    <ReferenceLine key={gap.date} x={gap.date} stroke="#52525b" strokeDasharray="3 4" />
                                ))}
                                <Line type="monotone" dataKey="bodyFatAvg" stroke="#10b981" strokeWidth={3} dot={false} strokeOpacity={0.8} connectNulls={false} />
                                <Scatter dataKey="bodyFat" fill="#10b981" fillOpacity={0.3} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    )}
                </div>
            )}
        </>
    );
}
