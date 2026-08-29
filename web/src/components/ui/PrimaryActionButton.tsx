import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ActionButton } from './ActionButton';

type PrimaryActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
};

export function PrimaryActionButton({ children, className = '', icon, type = 'button', ...props }: PrimaryActionButtonProps) {
  return (
    <ActionButton
      type={type}
      {...props}
      variant="primary"
      icon={icon}
      className={className}
    >
      {children}
    </ActionButton>
  );
}
