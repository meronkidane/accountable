// The deal form (DEAL-3): the main contact comes from the organization's contacts, the stage fills in
// its probability, and the lost reason appears only for Lost.
import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { useDebounced } from '../../app/GlobalSearch';
import { Button } from '../../ui/Button';
import { DialogActions } from '../../ui/Dialog';
import { ComboBox, NumberField, RadioGroup, Select, TextField } from '../../ui/fields';
import { addDays } from '../../lib/useToday';
import { useOrganizationContacts } from '../contacts/api';
import { applyServerErrors } from '../formErrors';
import { useOrganizationOptions } from '../organizations/api';
import { LOST_REASONS, STAGE, STAGES, type LostReason, type StageKey } from '../stages';
import { createDeal, updateDeal, type DealSaved } from './api';

interface Ref {
  id: number;
  name: string;
}

export interface DealFormValues {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: StageKey;
  value: number | null;
  probability: number | null;
  close_date: string;
  lost_reason: LostReason | null;
}

const schema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(200, 'Name must be 200 characters or fewer.'),
    organization_id: z.number().nullable(),
    contact_id: z.number().nullable(),
    stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
    value: z.number().nullable(),
    probability: z.number().nullable(),
    close_date: z.string(),
    lost_reason: z.enum(['price', 'timing', 'competitor', 'no_decision', 'other']).nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.organization_id === null) ctx.addIssue({ code: 'custom', path: ['organization_id'], message: 'Choose an organization.' });
    if (v.contact_id === null) ctx.addIssue({ code: 'custom', path: ['contact_id'], message: 'Choose a main contact.' });
    if (v.value === null) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Enter a value.' });
    else if (v.value < 0 || v.value > 100_000_000 || !Number.isInteger(v.value))
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Value must be between $0 and $100,000,000.' });
    if (v.probability !== null && (v.probability < 0 || v.probability > 100))
      ctx.addIssue({ code: 'custom', path: ['probability'], message: 'Probability must be between 0% and 100%.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.close_date))
      ctx.addIssue({ code: 'custom', path: ['close_date'], message: 'Enter a close date.' });
    if (v.stage === 'lost' && !v.lost_reason)
      ctx.addIssue({ code: 'custom', path: ['lost_reason'], message: 'Choose why the deal was lost.' });
  });

const FIELDS = ['name', 'organization_id', 'contact_id', 'stage', 'value', 'probability', 'close_date', 'lost_reason'] as const;

export function DealForm({
  today,
  dealId,
  initial,
  organization,
  contact,
  onSaved,
  onCancel,
}: {
  today: string;
  /** Set when editing */
  dealId?: number;
  initial?: Partial<DealFormValues>;
  organization?: Ref | null;
  contact?: Ref | null;
  onSaved: (result: DealSaved) => void;
  onCancel: () => void;
}) {
  const editing = dealId !== undefined;
  const startStage = initial?.stage ?? 'new';
  const form = useForm<DealFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      organization_id: organization?.id ?? null,
      contact_id: contact?.id ?? null,
      stage: startStage,
      value: null,
      probability: STAGE[startStage].probability,
      close_date: STAGE[startStage].open ? addDays(today, 30) : today,
      lost_reason: null,
      ...initial,
    },
  });
  const { control, register, handleSubmit, setValue, watch, formState } = form;
  const [formError, setFormError] = useState<string | null>(null);
  const stage = watch('stage');
  const organizationId = watch('organization_id');
  const closed = !STAGE[stage].open;

  // Organization: searched on the server as you type.
  const [org, setOrg] = useState<Ref | null>(organization ?? null);
  const [orgText, setOrgText] = useState(organization?.name ?? '');
  const orgQuery = useDebounced(orgText === org?.name ? '' : orgText, 200);
  const orgOptions = useOrganizationOptions(orgQuery);
  const orgItems = useMemo(() => {
    const found = (orgOptions.data?.items ?? []).map((o) => ({ id: String(o.id), name: o.name, detail: o.industry ?? undefined }));
    if (org && !found.some((o) => o.id === String(org.id))) found.unshift({ id: String(org.id), name: org.name, detail: undefined });
    return found;
  }, [orgOptions.data, org]);

  // Main contact: only the organization's contacts.
  const contacts = useOrganizationContacts(organizationId);
  const [contactText, setContactText] = useState(contact?.name ?? '');
  const contactItems = useMemo(() => {
    const all = (contacts.data?.items ?? []).map((c) => ({ id: String(c.id), name: c.name, detail: c.job_title ?? undefined }));
    const selected = all.find((c) => c.id === String(form.getValues('contact_id')));
    if (!contactText || contactText === selected?.name) return all;
    return all.filter((c) => c.name.toLowerCase().includes(contactText.toLowerCase()));
  }, [contacts.data, contactText, form]);
  const noContacts = organizationId !== null && contacts.isSuccess && contacts.data.total === 0;

  useEffect(() => {
    if (closed) setValue('probability', STAGE[stage].probability);
  }, [closed, stage, setValue]);

  const onStage = (next: StageKey) => {
    setValue('stage', next, { shouldDirty: true });
    setValue('probability', STAGE[next].probability);
    // STAGE-4: moving to Won or Lost, from any other stage, makes today the close date.
    if (!STAGE[next].open && next !== stage) setValue('close_date', today);
    if (next !== 'lost') setValue('lost_reason', null);
  };

  const submit = handleSubmit(async (v) => {
    setFormError(null);
    const body = {
      name: v.name.trim(),
      organization_id: v.organization_id!,
      contact_id: v.contact_id!,
      stage: v.stage,
      value: v.value!,
      probability: STAGE[v.stage].open ? (v.probability ?? undefined) : undefined,
      close_date: v.close_date,
      lost_reason: v.stage === 'lost' ? v.lost_reason : null,
    };
    try {
      const result = editing ? await updateDeal(dealId, body) : await createDeal(body);
      onSaved(result);
    } catch (error) {
      setFormError(applyServerErrors(form, error, FIELDS));
    }
  });

  const e = formState.errors;
  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
      <TextField label="Name" required className="sm:col-span-2" error={e.name?.message} {...register('name')} />
      <Controller
        control={control}
        name="organization_id"
        render={({ field }) => (
          <ComboBox
            label="Organization"
            required
            className="sm:col-span-2"
            items={orgItems}
            selectedKey={field.value === null ? null : String(field.value)}
            inputValue={orgText}
            onInputChange={setOrgText}
            inputRef={field.ref}
            error={e.organization_id?.message}
            emptyText="No organizations match"
            onSelectionChange={(key) => {
              const id = key === null ? null : Number(key);
              if (id === field.value) return;
              const picked = orgItems.find((o) => o.id === key);
              setOrg(picked ? { id: Number(picked.id), name: picked.name } : null);
              setOrgText(picked?.name ?? '');
              field.onChange(id);
              // Changing the organization clears the main contact.
              setValue('contact_id', null);
              setContactText('');
            }}
          />
        )}
      />
      <Controller
        control={control}
        name="contact_id"
        render={({ field }) => (
          <ComboBox
            label="Main contact"
            required
            className="sm:col-span-2"
            items={contactItems}
            selectedKey={field.value === null ? null : String(field.value)}
            inputValue={contactText}
            onInputChange={setContactText}
            inputRef={field.ref}
            isDisabled={organizationId === null || noContacts}
            description={organizationId === null ? 'Choose an organization first.' : undefined}
            error={e.contact_id?.message}
            emptyText="No contacts match"
            onSelectionChange={(key) => {
              const picked = contactItems.find((c) => c.id === key);
              setContactText(picked?.name ?? '');
              field.onChange(key === null ? null : Number(key));
            }}
          />
        )}
      />
      {noContacts && org && (
        <p className="flex items-start gap-2 rounded-control bg-cerulean-tint px-4 py-3 text-list sm:col-span-2" role="status">
          <Info aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          <span>
            {org.name} has no contacts yet. Every deal needs a main contact from its organization.{' '}
            <Link to={`/organizations/${org.id}`} onClick={onCancel} className="font-medium text-cerulean-text underline">
              Add a contact on {org.name}'s page
            </Link>
            , then add the deal from there.
          </span>
        </p>
      )}
      <Controller
        control={control}
        name="stage"
        render={({ field }) => (
          <Select
            label="Stage"
            required
            options={STAGES.map((s) => ({ id: s.key, name: s.name }))}
            value={field.value}
            onChange={onStage}
            buttonRef={field.ref}
            error={e.stage?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="value"
        render={({ field }) => (
          <NumberField
            label="Value"
            required
            value={field.value}
            onChange={field.onChange}
            inputRef={field.ref}
            minValue={0}
            formatOptions={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0, minimumFractionDigits: 0 }}
            error={e.value?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="probability"
        render={({ field }) => (
          <NumberField
            label="Probability of close"
            value={field.value === null ? null : field.value / 100}
            onChange={(v) => field.onChange(v === null ? null : Math.round(v * 100))}
            inputRef={field.ref}
            minValue={0}
            maxValue={1}
            isDisabled={closed}
            formatOptions={{ style: 'percent', maximumFractionDigits: 0 }}
            description={closed ? `A ${STAGE[stage].name.toLowerCase()} deal is always ${STAGE[stage].probability}%.` : undefined}
            error={e.probability?.message}
          />
        )}
      />
      <TextField
        type="date"
        label={closed ? 'Close date' : 'Expected close date'}
        required
        error={e.close_date?.message}
        {...register('close_date')}
      />
      {stage === 'lost' && (
        <Controller
          control={control}
          name="lost_reason"
          render={({ field }) => (
            <RadioGroup
              label="Why was it lost?"
              required
              className="sm:col-span-2"
              orientation="horizontal"
              options={LOST_REASONS.map((r) => ({ id: r.key, name: r.name }))}
              value={field.value}
              onChange={field.onChange}
              error={e.lost_reason?.message}
            />
          )}
        />
      )}
      {formError && (
        <p role="alert" className="text-list font-medium text-raspberry-text sm:col-span-2">
          {formError}
        </p>
      )}
      <div className="sm:col-span-2">
        <DialogActions>
          <Button variant="secondary" onPress={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" isDisabled={formState.isSubmitting}>
            {editing ? 'Save changes' : 'Add deal'}
          </Button>
        </DialogActions>
      </div>
    </form>
  );
}
