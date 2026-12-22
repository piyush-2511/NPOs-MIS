'use client';

import { useTranslations } from 'next-intl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { FormSetup } from '../queries';
import { FormPanel } from './FormPanel';
import { TypesPanel } from './TypesPanel';

/** The set-up of one kind of record. Works for any of them: pass another `entity` for donors, staff and so on. */
export function FormParameters({ entity, setup }: { entity: string; setup: FormSetup }) {
  const t = useTranslations('admin.params');
  return (
    <Tabs defaultValue="form">
      <TabsList>
        <TabsTrigger value="form">{t('tabForm')}</TabsTrigger>
        <TabsTrigger value="types">{t('tabTypes')}</TabsTrigger>
      </TabsList>
      <TabsContent value="form"><FormPanel entity={entity} setup={setup} /></TabsContent>
      <TabsContent value="types"><TypesPanel entity={entity} types={setup.types} /></TabsContent>
    </Tabs>
  );
}
