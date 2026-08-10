import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils/cn';

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 dark:ring-offset-slate-950 dark:focus-visible:ring-slate-300',
  {
    variants: {
      variant: {
        default:
          'bg-slate-900 text-slate-50 hover:bg-slate-900/90 dark:bg-slate-50 dark:text-slate-900 dark:hover:bg-slate-50/90',
        destructive:
          'bg-red-500 text-slate-50 hover:bg-red-500/90 dark:bg-red-900 dark:text-slate-50 dark:hover:bg-red-900/90',
        outline:
          'border border-slate-200 bg-white hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800 dark:hover:text-slate-50',
        secondary:
          'bg-slate-100 text-slate-900 hover:bg-slate-100/80 dark:bg-slate-800 dark:text-slate-50 dark:hover:bg-slate-800/80',
        ghost:
          'hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-50',
        link: 'text-slate-900 underline-offset-4 hover:underline dark:text-slate-50',
        /**
         * Card-catalog theme (see app/orders): a primary action styled like
         * a rubber date stamp. `transition` (not the base's `transition-colors`,
         * which only covers colour properties and would otherwise win the
         * `transition-property` conflict and drop this rule) is what makes the
         * press-and-tilt on `active` ease instead of snapping — a pure-CSS
         * stand-in for a stamp impression, no animation library needed. Ring
         * stays `brass` (≈5.8:1 against `ink`, its actual surrounding surface
         * via `ring-offset-ink` — passes the 3:1 non-text contrast minimum).
         */
        stamp:
          'border border-brass/40 bg-forest text-parchment shadow-sm transition hover:bg-forest-light focus-visible:ring-brass focus-visible:ring-offset-ink active:scale-[0.97] active:rotate-[-0.5deg]',
        /** Card-catalog theme: a quiet outline for use on the dark `ink` chrome. */
        quiet:
          'border border-parchment/25 bg-transparent text-parchment hover:bg-parchment/10 focus-visible:ring-brass focus-visible:ring-offset-ink',
        /**
         * Card-catalog theme: a small ink-stamp icon button for use on the
         * light `parchment` rows. Deliberately has no `dark:` classes —
         * every other variant above inverts on `prefers-color-scheme`
         * (inherited from shadcn's default light/dark setup), which fought
         * with this theme's own always-on colours and left the icon dark
         * on a dark button in a browser set to dark mode. Fixed colours
         * only, so it can't lose contrast to an OS setting.
         *
         * Ring is `forest`, not `brass`: brass against this button's actual
         * surrounding surface (`parchment`, via `ring-offset-parchment`) is
         * only ≈2.55:1 — below the 3:1 WCAG non-text contrast minimum. Forest
         * clears it at ≈7.9:1.
         */
        stampIcon:
          'border border-brass/30 bg-ink text-parchment hover:bg-maroon focus-visible:ring-forest focus-visible:ring-offset-parchment',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
