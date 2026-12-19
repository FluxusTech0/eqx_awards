import type { ButtonHTMLAttributes } from 'react';
import { BUTTON_CLASS } from './buttonClass';

export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`${BUTTON_CLASS} ${className}`} {...props} />;
}
