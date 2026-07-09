import * as React from 'react';
import { cn } from '@/lib/utils';

type DivProps = React.HTMLAttributes<HTMLDivElement>;

export function Accordion({ className, type: _type, collapsible: _collapsible, ...props }: DivProps & { type?: 'single' | 'multiple'; collapsible?: boolean }) {
  // Ignore shadcn-style props (type, collapsible); they are for API parity only
  return <div className={cn('divide-y divide-gray-200 rounded-2xl border border-gray-200', className)} {...props} />;
}

export function AccordionItem({ value: _value, className, ...props }: React.DetailsHTMLAttributes<HTMLDetailsElement> & { value: string }) {
  return <details className={cn('group [&_summary]:list-none', className)} {...props} />;
}

export function AccordionTrigger({ className, children, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <summary
      className={cn(
        'flex w-full items-center justify-between p-4 text-left text-sm font-medium text-gray-900 cursor-pointer select-none',
        'transition-colors hover:bg-gray-50 rounded-2xl'
      , className)}
      {...props}
    >
      <span>{children}</span>
      <svg className="h-5 w-5 text-gray-400 transition-transform group-open:rotate-180" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.25a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z" clipRule="evenodd" />
      </svg>
    </summary>
  );
}

export function AccordionContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('px-4 pb-4 text-sm text-gray-700', className)} {...props}>
      {children}
    </div>
  );
}
