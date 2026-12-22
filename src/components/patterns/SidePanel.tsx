import { cn } from '@/lib/utils';

/** A list with the details of the chosen row beside it. On smaller screens the details go below the list. */
export function ListWithPanel({ children, panel }: { children: React.ReactNode; panel: React.ReactNode }) {
  return (
    <div className={cn('grid items-start gap-3.5', panel && 'xl:grid-cols-[minmax(0,1fr)_370px]')}>
      <div className="min-w-0">{children}</div>
      {panel}
    </div>
  );
}

export function SidePanel({ label, title, children, actions }: { label: string; title: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <aside aria-label={label} className="overflow-hidden rounded-lg bg-card shadow-sm">
      <h2 className="bg-bar px-4 py-3 text-[15px] font-semibold text-white">{title}</h2>
      <div className="flex flex-col gap-4 p-4">{children}</div>
      {actions && <div className="flex flex-wrap gap-2 border-t border-border p-4">{actions}</div>}
    </aside>
  );
}

/** Label and value pairs. Empty values are left out. */
export function Details({ items }: { items: [label: string, value: React.ReactNode][] }) {
  const filled = items.filter(([, v]) => v !== null && v !== undefined && v !== '');
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
      {filled.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="break-words font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
