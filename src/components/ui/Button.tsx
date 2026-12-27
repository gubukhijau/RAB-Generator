import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#B9F34A] text-[#202124] border border-[#B9F34A] hover:bg-[#A6E334] hover:border-[#A6E334]',
  secondary: 'bg-white text-[#202124] border border-[#E5E7EB] hover:bg-[#F4F5F6]',
  dark: 'bg-[#202124] text-white border border-[#202124] hover:bg-[#32343A]',
  ghost: 'bg-transparent text-[#5F6368] border border-transparent hover:bg-[#F4F5F6] hover:text-[#202124]',
  danger: 'bg-white text-[#DC2626] border border-[#FECACA] hover:bg-[#FEF2F2]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2 text-sm rounded-lg gap-2',
  lg: 'px-5 py-2.5 text-sm rounded-xl gap-2',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
