'use server';

import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { action, check, must } from '@/lib/legacy/action';
import { buildExport } from '@/lib/export/build';
import type { ResolvedField } from '@/lib/fields/types';
import { parseListQuery } from '@/lib/views/filters';
import { endTeamSchema, exportProgramsSchema, programSchema, teamMemberSchema } from './schema';
import { PROGRAM_SORTS, listPrograms } from './queries';

const MODULE = 'program';

export const saveProgramAction = action(
  { permission: 'program.manage', module: MODULE, schema: programSchema },
  async (input, ctx) => {
    const values = {
      code: input.code,
      name: input.name,
      coordinator_member_id: input.coordinatorMemberId || null,
      start_date: input.startDate || null,
      end_date: input.endDate || null,
      focus_area: input.focusArea || null,
      sub_focus: input.subFocus || null,
      objectives: input.objectives || null,
      donor_names: input.donorNames || null,
      grant_ref: input.grantRef || null,
      status: input.status,
      milestone_interval: input.milestoneInterval,
      branch_ids: input.branchIds,
      fc_funded: input.fcFunded,
    };
    let id = input.programId;
    if (id) check(await ctx.supabase.from('programs').update(values).eq('id', id).eq('organization_id', ctx.orgId));
    else id = must(await ctx.supabase.from('programs').insert({ organization_id: ctx.orgId, ...values }).select('id').single()).id;
    // The coordinator is always on the team.
    if (input.coordinatorMemberId) {
      const { data: on } = await ctx.supabase
        .from('program_members')
        .select('id')
        .eq('program_id', id)
        .eq('member_id', input.coordinatorMemberId)
        .is('to_date', null)
        .maybeSingle();
      if (!on)
        check(
          await ctx.supabase
            .from('program_members')
            .insert({ organization_id: ctx.orgId, program_id: id, member_id: input.coordinatorMemberId, role: 'coordinator' }),
        );
    }
    revalidatePath('/program/programs');
    revalidatePath(`/program/programs/${id}`);
    return { id };
  },
);

/** Add someone to a program team; optionally also give them the program in their scope (Admin → Users scopes). */
export const addTeamMemberAction = action(
  { permission: 'program.manage', module: MODULE, schema: teamMemberSchema },
  async (input, ctx) => {
    check(
      await ctx.supabase.from('program_members').insert({
        organization_id: ctx.orgId,
        program_id: input.programId,
        member_id: input.memberId,
        role: input.role,
        from_date: input.fromDate,
      }),
    );
    if (input.alsoScope && ctx.can('admin.users.manage')) {
      const { data: scopes } = await ctx.supabase.from('member_scopes').select('scope_type, ref_id').eq('member_id', input.memberId);
      const programs = (scopes ?? []).filter((s) => s.scope_type === 'program').map((s) => s.ref_id);
      const branches = (scopes ?? []).filter((s) => s.scope_type === 'branch').map((s) => s.ref_id);
      if (!programs.includes(input.programId))
        check(await ctx.supabase.rpc('set_member_scopes', { p_member: input.memberId, p_programs: [...programs, input.programId], p_branches: branches }));
    }
    revalidatePath(`/program/programs/${input.programId}`);
    return null;
  },
);

export const endTeamMemberAction = action({ permission: 'program.manage', module: MODULE, schema: endTeamSchema }, async (input, ctx) => {
  const row = must(
    await ctx.supabase
      .from('program_members')
      .update({ to_date: new Date().toISOString().slice(0, 10) })
      .eq('id', input.teamId)
      .eq('organization_id', ctx.orgId)
      .select('program_id')
      .single(),
  );
  revalidatePath(`/program/programs/${row.program_id}`);
  return null;
});

const field = (key: string, label: string, type: ResolvedField['type'] = 'text'): ResolvedField => ({
  key,
  label,
  labels: { en: label, hi: label },
  defaultLabel: label,
  type,
  builtin: true,
  locked: false,
  column: key,
  showInTable: true,
  filterable: false,
  required: false,
  section: 'main',
  sortOrder: 0,
  options: [],
  importable: false,
  unique: false,
});

export const exportProgramsAction = action(
  { permission: 'data.export', module: MODULE, schema: exportProgramsSchema, allowReadOnly: true, audit: (i) => ({ action: 'program.programs_exported', note: i.format }) },
  async (input, ctx) => {
    const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
    const t = await getTranslations('program');
    const q = parseListQuery(new URLSearchParams(input.query), { filters: ['status', 'focus'], sorts: PROGRAM_SORTS });
    const { rows } = await listPrograms(ctx.orgId, { ...q, page: 1, size: 5000 });
    return buildExport({
      title: t('programs.title'),
      baseName: 'programs',
      fields: [
        field('code', t('programs.code')),
        field('name', t('programs.name')),
        field('status', t('programs.status')),
        field('coordinator', t('programs.coordinator')),
        field('start', t('programs.startDate'), 'date'),
        field('end', t('programs.endDate'), 'date'),
        field('people', t('programs.beneficiaries'), 'number'),
      ],
      rows: rows.map((r) => ({
        code: r.code,
        name: r.name,
        status: t(`programStatuses.${r.status}`),
        coordinator: r.coordinator ?? '',
        start: r.startDate,
        end: r.endDate,
        people: r.beneficiaries,
      })),
      locale,
      format: input.format,
      orgName: ctx.org.organization.name,
    });
  },
);
