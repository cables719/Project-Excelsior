import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ActionButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
type ActionButtonSize = 'sm' | 'md' | 'lg' | 'icon';

type ActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
  iconPosition?: 'start' | 'end';
  size?: ActionButtonSize;
  variant?: ActionButtonVariant;
};

const variantClasses: Record<ActionButtonVariant, string> = {
  primary: 'border-transparent bg-emerald-300 text-emerald-950 hover:bg-emerald-200 active:bg-emerald-400',
  secondary: 'border-white/[0.09] bg-white/[0.045] text-zinc-200 hover:border-white/[0.15] hover:bg-white/[0.075]',
  quiet: 'border-transparent bg-transparent text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
  danger: 'border-red-400/20 bg-red-400/10 text-red-300 hover:border-red-400/35 hover:bg-red-400/15',
};

const sizeClasses: Record<ActionButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3 text-[11px]',
  md: 'h-11 gap-2 px-5 text-xs',
  lg: 'h-13 gap-2.5 px-6 text-sm',
  icon: 'h-9 w-9 p-0',
};

export function ActionButton({
  children,
  className = '',
  icon,
  iconPosition = 'end',
  size = 'md',
  type = 'button',
  variant = 'secondary',
  ...props
}: ActionButtonProps) {
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e100f] disabled:cursor-not-allowed disabled:opacity-45 ${variantClasses[variant]} ${sizeClasses[size]} ${variant === 'primary' ? 'font-black uppercase tracking-[0.08em]' : ''} ${className}`}
    >
      {icon && iconPosition === 'start' ? icon : null}
      {children ? <span>{children}</span> : null}
      {icon && iconPosition === 'end' ? icon : null}
    </button>
  );
}
