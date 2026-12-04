// Logs a note, call or email, with an optional follow-up date (ACT-1). Also edits one.
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../../ui/Button';
import { RadioGroup, TextArea, TextField } from '../../ui/fields';
import { applyServerErrors } from '../formErrors';
import { createActivity, updateActivity, type Activity, type TimelineEntry } from './api';

const TYPES = [
  { id: 'note', name: 'Note' },
  { id: 'call', name: 'Call' },
  { id: 'email', name: 'Email' },
] as const;
type ActivityType = (typeof TYPES)[number]['id'];

const schema = z.object({
  type: z.enum(['note', 'call', 'email']),
  description: z.string().trim().min(1, 'Enter a description.').max(5000, 'Description must be 5,000 characters or fewer.'),
  occurred_at: z.string().min(1, 'Enter when it happened.'),
  follow_up_date: z.string(),
});
type Values = z.infer<typeof schema>;
const FIELDS = ['type', 'description', 'occurred_at', 'follow_up_date'] as const;

const localNow = () => format(new Date(), "yyyy-MM-dd'T'HH:mm");

export function ActivityForm({
  on,
  entry,
  onSaved,
  onCancel,
}: {
  on?: { contact_id?: number; deal_id?: number };
  entry?: TimelineEntry;
  onSaved: (activity: Activity) => void;
  onCancel?: () => void;
}) {
  const editing = !!entry;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: (entry?.type as ActivityType) ?? 'note',
      description: entry?.description ?? '',
      occurred_at: entry ? format(new Date(entry.at), "yyyy-MM-dd'T'HH:mm") : localNow(),
      follow_up_date: entry?.follow_up_date ?? '',
    },
  });
  const { control, register, handleSubmit, watch, formState, reset } = form;
  const [formError, setFormError] = useState<string | null>(null);
  const type = watch('type');

  const submit = handleSubmit(async (v) => {
    setFormError(null);
    const body = {
      type: v.type,
      description: v.description.trim(),
      occurred_at: new Date(v.occurred_at).toISOString(),
      follow_up_date: v.follow_up_date || null,
    };
    try {
      const saved = editing ? await updateActivity(entry.id, body) : await createActivity({ ...body, done: false, ...on });
      if (!editing) reset({ type: v.type, description: '', occurred_at: localNow(), follow_up_date: '' });
      onSaved(saved);
    } catch (error) {
      setFormError(applyServerErrors(form, error, FIELDS));
    }
  });

  const e = formState.errors;
  const label = TYPES.find((t) => t.id === type)!.name.toLowerCase();
  return (
    <form onSubmit={submit} noValidate aria-label={editing ? 'Edit activity' : 'Log an activity'} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <RadioGroup
            label="Type"
            orientation="horizontal"
            className="sm:col-span-2"
            options={TYPES}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <TextArea label="Description" required rows={2} className="sm:col-span-2" error={e.description?.message} {...register('description')} />
      <TextField type="datetime-local" label="When it happened" required error={e.occurred_at?.message} {...register('occurred_at')} />
      <TextField type="date" label="Follow-up date" error={e.follow_up_date?.message} {...register('follow_up_date')} />
      {formError && (
        <p role="alert" className="text-list font-medium text-raspberry-text sm:col-span-2">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
        {onCancel && (
          <Button variant="secondary" onPress={onCancel}>
            Cancel
          </Button>
        )}
        <Button variant="primary" type="submit" isDisabled={formState.isSubmitting}>
          {editing ? 'Save changes' : `Log ${label}`}
        </Button>
      </div>
    </form>
  );
}
