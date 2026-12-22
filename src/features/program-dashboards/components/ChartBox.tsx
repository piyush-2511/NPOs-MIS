import { Card, CardBar } from '@/components/ui/card';

/** A titled card around one chart on a dashboard. */
export function ChartBox({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <Card className={wide ? 'lg:col-span-2' : undefined}>
      <CardBar>{title}</CardBar>
      {children}
    </Card>
  );
}
