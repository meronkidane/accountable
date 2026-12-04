import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../../ui/Button';
import { DialogActions } from '../../ui/Dialog';
import { TextArea, TextField } from '../../ui/fields';
import { applyServerErrors } from '../formErrors';
import { createOrganization, updateOrganization, type Organization } from './api';

export const INDUSTRIES = [
  'Education',
  'Financial services',
  'Healthcare',
  'Hospitality',
  'Logistics',
  'Manufacturing',
  'Professional services',
  'Retail',
];

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(200, 'Name must be 200 characters or fewer.'),
  website: z
    .string()
    .trim()
    .refine((v) => v === '' || /^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(v), 'Enter a website address such as https://example.com.'),
  industry: z.string().trim().max(100, 'Industry must be 100 characters or fewer.'),
  notes: z.string().max(5000, 'Notes must be 5,000 characters or fewer.'),
});
type Values = z.infer<typeof schema>;
const FIELDS = ['name', 'website', 'industry', 'notes'] as const;

export function OrganizationForm({
  organization,
  onSaved,
  onCancel,
}: {
  organization?: Organization;
  onSaved: (org: Organization) => void;
  onCancel: () => void;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  });
  const { register, handleSubmit, formState } = form;
  const [formError, setFormError] = useState<string | null>(null);
  const listId = useId();

  const submit = handleSubmit(async (v) => {
    setFormError(null);
    const body = {
      name: v.name.trim(),
      website: v.website.trim() || null,
      industry: v.industry.trim() || null,
      notes: v.notes.trim() || null,
    };
    try {
      onSaved(organization ? await updateOrganization(organization.id, body) : await createOrganization(body));
    } catch (error) {
      setFormError(applyServerErrors(form, error, FIELDS));
    }
  });

  const e = formState.errors;
  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField label="Name" required className="sm:col-span-2" error={e.name?.message} {...register('name')} />
      <TextField label="Website" inputMode="url" placeholder="https://" error={e.website?.message} {...register('website')} />
      <TextField label="Industry" list={listId} error={e.industry?.message} {...register('industry')} />
      <datalist id={listId}>
        {INDUSTRIES.map((i) => (
          <option key={i} value={i} />
        ))}
      </datalist>
      <TextArea label="Notes" rows={4} className="sm:col-span-2" error={e.notes?.message} {...register('notes')} />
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
            {organization ? 'Save changes' : 'Add organization'}
          </Button>
        </DialogActions>
      </div>
    </form>
  );
}
