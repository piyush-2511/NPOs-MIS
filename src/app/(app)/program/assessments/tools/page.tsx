import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/patterns/EmptyState';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { programOptions } from '@/features/programs/queries';
import { listTools } from '@/features/assessments/queries';
import { ToolEditor } from '@/features/assessments/components/ToolEditor';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('assessments.tools') };
}

export default async function ToolsPage() {
  await requireUser('/program/assessments/tools');
  const active = await requirePermission('program.assessments.tools');
  const orgId = active.organization.id;
  const [tools, programs, t] = await Promise.all([listTools(orgId, true), programOptions(orgId, true), getTranslations('program')]);
  const opts = programs.map((p) => ({ id: p.id, name: p.name }));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{t('assessments.title')}</p>
          <h1 className="text-2xl font-bold">{t('assessments.tools')}</h1>
          <p className="text-muted-foreground">{t('assessments.toolsIntro')}</p>
        </div>
        <ToolEditor programs={opts} trigger={<Button><PlusIcon aria-hidden /> {t('assessments.newTool')}</Button>} />
      </div>
      {tools.length === 0 ? (
        <EmptyState title={t('assessments.noToolsTitle')} body={t('assessments.noToolsBody')} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {tools.map((tool) => (
            <li key={tool.id} className="flex flex-col gap-1 rounded-xl bg-card p-5 shadow-sm">
              <div className="flex items-start gap-2">
                <h2 className="flex-1 font-semibold">{tool.name}</h2>
                <ToolEditor tool={tool} programs={opts} trigger={<Button size="icon" variant="ghost" aria-label={t('assessments.editTool')}><PencilIcon aria-hidden /></Button>} />
              </div>
              <p className="text-sm text-muted-foreground">{t('assessments.toolLine', { n: tool.questions.length, max: tool.maxScore, v: tool.version })}</p>
              {!tool.active && <p className="text-xs text-muted-foreground">{t('assessments.notInUse')}</p>}
              {tool.description && <p className="text-sm">{tool.description}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
