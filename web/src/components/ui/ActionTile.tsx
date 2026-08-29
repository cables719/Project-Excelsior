import type { ButtonHTMLAttributes, ElementType } from 'react';
import { Plus } from 'lucide-react';

type ActionTileTone = 'amber' | 'emerald' | 'sky' | 'violet';

type ActionTileProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  description?: string;
  icon: ElementType;
  title: string;
  tone?: ActionTileTone;
};

const toneClasses: Record<ActionTileTone, { icon: string; iconWrap: string; hover: string }> = {
  amber: { icon: 'text-amber-400', iconWrap: 'bg-amber-400/10', hover: 'hover:border-amber-400/30' },
  emerald: { icon: 'text-emerald-300', iconWrap: 'bg-emerald-300/10', hover: 'hover:border-emerald-300/30' },
  sky: { icon: 'text-sky-300', iconWrap: 'bg-sky-300/10', hover: 'hover:border-sky-300/30' },
  violet: { icon: 'text-violet-300', iconWrap: 'bg-violet-300/10', hover: 'hover:border-violet-300/30' },
};

export function ActionTile({ className = '', description, icon: Icon, title, tone = 'emerald', type = 'button', ...props }: ActionTileProps) {
  const palette = toneClasses[tone];
  return (
    <button
      type={type}
      {...props}
      className={`group flex min-h-[74px] w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 text-left transition-colors hover:bg-white/[0.055] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/50 disabled:cursor-not-allowed disabled:opacity-45 ${palette.hover} ${className}`}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${palette.iconWrap}`}><Icon size={19} className={palette.icon} /></span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-zinc-100">{title}</span>
          {description ? <span className="mt-0.5 block truncate text-[10px] text-zinc-500">{description}</span> : null}
        </span>
      </span>
      <Plus size={18} className="shrink-0 text-zinc-600 transition-colors group-hover:text-zinc-300" />
    </button>
  );
}
