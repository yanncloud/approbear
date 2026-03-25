import {
  forwardRef,
  useEffect,
  useRef,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  autoResize?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, autoResize = false, id, disabled, ...props }, ref) => {
    const internalRef = useRef<HTMLTextAreaElement | null>(null);
    const inputId = id || props.name;

    const setRefs = (node: HTMLTextAreaElement | null) => {
      internalRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLTextAreaElement | null>).current = node;
      }
    };

    useEffect(() => {
      if (!autoResize || !internalRef.current) return;

      const el = internalRef.current;
      const resize = () => {
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
      };

      resize();
      el.addEventListener('input', resize);
      return () => el.removeEventListener('input', resize);
    }, [autoResize]);

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-sm font-medium text-neutral-700"
          >
            {label}
          </label>
        )}
        <textarea
          ref={setRefs}
          id={inputId}
          disabled={disabled}
          rows={props.rows ?? 4}
          className={cn(
            'block w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-neutral-800',
            'placeholder:text-neutral-400',
            'transition-colors',
            'focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
            'disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400',
            autoResize && 'resize-none overflow-hidden',
            error
              ? 'border-error-500 focus:border-error-500 focus:ring-error-500/20'
              : 'border-neutral-300',
            className,
          )}
          {...props}
        />
        {error && <p className="mt-1.5 text-sm text-error-500">{error}</p>}
        {!error && helperText && (
          <p className="mt-1.5 text-sm text-neutral-500">{helperText}</p>
        )}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';
