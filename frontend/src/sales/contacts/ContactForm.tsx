// The contact form. A new contact is a lead unless another status is chosen (REC-2).
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { useDebounced } from '../../app/GlobalSearch';
import { ApiError, type Blocker } from '../../lib/api/client';
import { Button } from '../../ui/Button';
import { DialogActions } from '../../ui/Dialog';
import { ComboBox, RadioGroup, TextField } from '../../ui/fields';
import { applyServerErrors } from '../formErrors';
import { useOrganizationOptions } from '../organizations/api';
import { STATUSES, type StatusKey } from '../stages';
import { createContact, updateContact, type Contact, type ContactRow } from './api';

interface Ref {
  id: number;
  name: string;
}

export interface ContactFormValues {
  name: string;
  organization_id: number | null;
  status: StatusKey;
  email: string;
  phone: string;
  job_title: string;
}

const schema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(200, 'Name must be 200 characters or fewer.'),
    organization_id: z.number().nullable(),
    status: z.enum(['lead', 'qualified', 'customer']),
    email: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter an email address such as name@example.com.'),
    phone: z.string().trim().max(50, 'Phone must be 50 characters or fewer.'),
    job_title: z.string().trim().max(200, 'Job title must be 200 characters or fewer.'),
  })
  .superRefine((v, ctx) => {
    if (v.organization_id === null) ctx.addIssue({ code: 'custom', path: ['organization_id'], message: 'Choose an organization.' });
  });

const FIELDS = ['name', 'organization_id', 'status', 'email', 'phone', 'job_title'] as const;

export function ContactForm({
  contact,
  organization,
  onSaved,
  onCancel,
}: {
  contact?: ContactRow;
  organization?: Ref | null;
  onSaved: (contact: Contact) => void;
  onCancel: () => void;
}) {
  const startOrg = contact ? contact.organization : (organization ?? null);
  const form = useForm<ContactFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: contact?.name ?? '',
      organization_id: startOrg?.id ?? null,
      status: contact?.status ?? 'lead',
      email: contact?.email ?? '',
      phone: contact?.phone ?? '',
      job_title: contact?.job_title ?? '',
    },
  });
  const { control, register, handleSubmit, formState } = form;
  const [formError, setFormError] = useState<string | null>(null);
  const [blockers, setBlockers] = useState<Blocker[]>([]);

  const [org, setOrg] = useState<Ref | null>(startOrg);
  const [orgText, setOrgText] = useState(startOrg?.name ?? '');
  const orgQuery = useDebounced(orgText === org?.name ? '' : orgText, 200);
  const orgOptions = useOrganizationOptions(orgQuery);
  const orgItems = useMemo(() => {
    const found = (orgOptions.data?.items ?? []).map((o) => ({ id: String(o.id), name: o.name, detail: o.industry ?? undefined }));
    if (org && !found.some((o) => o.id === String(org.id))) found.unshift({ id: String(org.id), name: org.name, detail: undefined });
    return found;
  }, [orgOptions.data, org]);

  const submit = handleSubmit(async (v) => {
    setFormError(null);
    setBlockers([]);
    const body = {
      name: v.name.trim(),
      organization_id: v.organization_id!,
      status: v.status,
      email: v.email.trim() || null,
      phone: v.phone.trim() || null,
      job_title: v.job_title.trim() || null,
    };
    try {
      onSaved(contact ? await updateContact(contact.id, body) : await createContact(body));
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setFormError(error.message);
        setBlockers(error.blockers);
        form.setError('organization_id', { type: 'server', message: 'The organization can\'t change yet.' });
        return;
      }
      setFormError(applyServerErrors(form, error, FIELDS));
    }
  });

  const e = formState.errors;
  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              const picked = orgItems.find((o) => o.id === key);
              setOrg(picked ? { id: Number(picked.id), name: picked.name } : null);
              setOrgText(picked?.name ?? '');
              field.onChange(key === null ? null : Number(key));
            }}
          />
        )}
      />
      <Controller
        control={control}
        name="status"
        render={({ field }) => (
          <RadioGroup
            label="Status"
            className="sm:col-span-2"
            orientation="horizontal"
            options={STATUSES.map((s) => ({ id: s.key, name: s.name }))}
            value={field.value}
            onChange={field.onChange}
            error={e.status?.message}
          />
        )}
      />
      <TextField label="Job title" error={e.job_title?.message} {...register('job_title')} />
      <TextField label="Phone" type="tel" error={e.phone?.message} {...register('phone')} />
      <TextField label="Email" type="email" className="sm:col-span-2" error={e.email?.message} {...register('email')} />
      {formError && (
        <div role="alert" className="rounded-control bg-raspberry-tint px-4 py-3 text-list sm:col-span-2">
          <p className="font-medium">{formError}</p>
          {blockers.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {blockers.map((b) => (
                <li key={`${b.kind}-${b.id}`}>
                  <Link to={`/${b.kind}s/${b.id}`} onClick={onCancel} className="text-cerulean-text underline">
                    {b.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="sm:col-span-2">
        <DialogActions>
          <Button variant="secondary" onPress={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" isDisabled={formState.isSubmitting}>
            {contact ? 'Save changes' : 'Add contact'}
          </Button>
        </DialogActions>
      </div>
    </form>
  );
}
