import type { ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'btn-primary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  success: 'btn-success',
  subtle: 'btn-subtle',
} as const;

export type NeonButtonVariant = keyof typeof variants;

interface NeonButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: NeonButtonVariant;
}

export function NeonButton({ variant = 'primary', className = '', ...props }: NeonButtonProps) {
  return <button className={`btn ${variants[variant]} ${className}`} {...props} />;
}
