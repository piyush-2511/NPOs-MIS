import * as React from 'react';
import { cn } from '@/lib/utils';

function Card({ className, ...props }: React.ComponentProps<'section'>) {
  return <section data-slot="card" className={cn('rounded-lg bg-card p-4 sm:p-5 text-card-foreground shadow-sm', className)} {...props} />;
}
function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-header" className={cn('mb-3 flex items-center justify-between gap-3', className)} {...props} />;
}
/** The blue strip on top of a card, as in the app mock. Put it first inside a Card. */
function CardBar({ className, ...props }: React.ComponentProps<'h2'>) {
  return <h2 data-slot="card-bar" className={cn('-mx-4 -mt-4 mb-4 flex min-h-11 items-center justify-between gap-2 rounded-t-lg bg-bar px-4 py-2 text-[15px] font-semibold text-white sm:-mx-5 sm:-mt-5 sm:px-5', className)} {...props} />;
}
function CardTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return <h2 data-slot="card-title" className={cn('text-[17px] font-semibold', className)} {...props} />;
}
function CardDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return <p data-slot="card-description" className={cn('text-sm text-muted-foreground', className)} {...props} />;
}
function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn(className)} {...props} />;
}
function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-footer" className={cn('mt-4 flex items-center gap-2', className)} {...props} />;
}

export { Card, CardBar, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
