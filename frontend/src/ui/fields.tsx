// Form fields. Labels sit above, required fields say so in words, and each error is in words
// under its field, linked to it. Text and date fields are native inputs; the rest are React Aria.
import { Check, ChevronDown } from 'lucide-react';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import {
  Button as AriaButton,
  Checkbox as AriaCheckbox,
  ComboBox as AriaComboBox,
  FieldError,
  Group,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  NumberField as AriaNumberField,
  Popover,
  Radio,
  RadioGroup as AriaRadioGroup,
  Select as AriaSelect,
  SelectValue,
  Text,
} from 'react-aria-components';

const control =
  'w-full rounded-control border border-control bg-surface px-3.5 text-body text-ink placeholder:text-ink-muted outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-focus aria-[invalid=true]:border-raspberry-text data-[invalid]:border-raspberry-text disabled:bg-page disabled:text-ink-muted data-[disabled]:bg-page';
const inputHeight = 'h-11';
const labelClass = 'mb-1.5 block text-list font-medium text-ink';
const errorClass = 'mt-1.5 block text-small font-medium text-raspberry-text';
const hintClass = 'mt-1.5 block text-small text-ink-muted';

function LabelText({ label, required }: { label: ReactNode; required?: boolean }) {
  return (
    <>
      {label}
      {required && <span className="font-normal text-ink-muted"> (required)</span>}
    </>
  );
}

interface FieldBits {
  label: ReactNode;
  required?: boolean;
  error?: string;
  description?: ReactNode;
}

type InputProps = FieldBits & Omit<InputHTMLAttributes<HTMLInputElement>, 'required'>;

export const TextField = forwardRef<HTMLInputElement, InputProps>(function TextField(
  { label, required, error, description, className = '', id, ...props },
  ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const describedBy = [error ? errorId : null, description ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className={labelClass}>
        <LabelText label={label} required={required} />
      </label>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        className={`${control} ${inputHeight}`}
        {...props}
      />
      {description && (
        <span id={hintId} className={hintClass}>
          {description}
        </span>
      )}
      {error && (
        <span id={errorId} className={errorClass}>
          {error}
        </span>
      )}
    </div>
  );
});

type AreaProps = FieldBits & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'required'>;

export const TextArea = forwardRef<HTMLTextAreaElement, AreaProps>(function TextArea(
  { label, required, error, description, className = '', id, rows = 3, ...props },
  ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  const errorId = `${fieldId}-error`;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className={labelClass}>
        <LabelText label={label} required={required} />
      </label>
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        aria-describedby={error ? errorId : undefined}
        className={`${control} py-2.5`}
        {...props}
      />
      {description && <span className={hintClass}>{description}</span>}
      {error && (
        <span id={errorId} className={errorClass}>
          {error}
        </span>
      )}
    </div>
  );
});

export interface Option<K extends string = string> {
  id: K;
  name: string;
  detail?: string;
}

const listBox = 'max-h-72 overflow-auto p-1.5 outline-none';
const option =
  'flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-list outline-none data-[focused]:bg-page data-[selected]:font-semibold';
const popover =
  'w-(--trigger-width) rounded-control bg-surface shadow-lifted outline-none transition-opacity duration-150 data-[entering]:opacity-0';

export function Select<K extends string>({
  label,
  required,
  error,
  options,
  value,
  onChange,
  isDisabled,
  className = '',
  buttonRef,
  renderOption,
}: FieldBits & {
  options: readonly Option<K>[];
  value: K | null;
  onChange: (value: K) => void;
  isDisabled?: boolean;
  className?: string;
  buttonRef?: React.Ref<HTMLButtonElement>;
  renderOption?: (o: Option<K>) => ReactNode;
}) {
  return (
    <AriaSelect
      className={className}
      selectedKey={value}
      onSelectionChange={(key) => key !== null && onChange(key as K)}
      isDisabled={isDisabled}
      isInvalid={!!error}
      isRequired={required}
      validationBehavior="aria"
    >
      <Label className={labelClass}>
        <LabelText label={label} required={required} />
      </Label>
      <AriaButton
        ref={buttonRef}
        className={`${control} ${inputHeight} flex items-center justify-between gap-2 text-left`}
      >
        <SelectValue className="truncate data-[placeholder]:text-ink-muted" />
        <ChevronDown aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-ink-muted" />
      </AriaButton>
      {error && <Text slot="errorMessage" className={errorClass}>{error}</Text>}
      <Popover className={popover}>
        <ListBox className={listBox} items={options}>
          {(o) => (
            <ListBoxItem id={o.id} textValue={o.name} className={option}>
              {renderOption ? renderOption(o) : o.name}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

export function ComboBox({
  label,
  required,
  error,
  description,
  items,
  selectedKey,
  onSelectionChange,
  inputValue,
  onInputChange,
  isDisabled,
  placeholder,
  emptyText = 'No matches',
  inputRef,
  className = '',
}: FieldBits & {
  items: readonly Option[];
  selectedKey: string | null;
  onSelectionChange: (key: string | null) => void;
  inputValue?: string;
  onInputChange?: (value: string) => void;
  isDisabled?: boolean;
  placeholder?: string;
  emptyText?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  className?: string;
}) {
  return (
    <AriaComboBox
      className={className}
      items={items}
      selectedKey={selectedKey}
      onSelectionChange={(key) => onSelectionChange(key === null ? null : String(key))}
      inputValue={inputValue}
      onInputChange={onInputChange}
      isDisabled={isDisabled}
      isInvalid={!!error}
      isRequired={required}
      validationBehavior="aria"
      menuTrigger="focus"
      allowsEmptyCollection
    >
      <Label className={labelClass}>
        <LabelText label={label} required={required} />
      </Label>
      <Group className="relative">
        <Input ref={inputRef} placeholder={placeholder} className={`${control} ${inputHeight} pr-10`} />
        <AriaButton
          aria-label="Show choices"
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-ink-muted data-[hovered]:bg-page"
        >
          <ChevronDown aria-hidden size={16} strokeWidth={1.75} />
        </AriaButton>
      </Group>
      {description && <Text slot="description" className={hintClass}>{description}</Text>}
      {error && <Text slot="errorMessage" className={errorClass}>{error}</Text>}
      <Popover className={popover}>
        <ListBox
          className={listBox}
          renderEmptyState={() => <p className="px-3 py-2 text-list text-ink-muted">{emptyText}</p>}
        >
          {(o: Option) => (
            <ListBoxItem id={o.id} textValue={o.name} className={option}>
              <span className="flex flex-col">
                <span>{o.name}</span>
                {o.detail && <span className="text-small font-normal text-ink-muted">{o.detail}</span>}
              </span>
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaComboBox>
  );
}

export function NumberField({
  label,
  required,
  error,
  description,
  value,
  onChange,
  isDisabled,
  minValue,
  maxValue,
  formatOptions,
  inputRef,
  className = '',
}: FieldBits & {
  value: number | null;
  onChange: (value: number | null) => void;
  isDisabled?: boolean;
  minValue?: number;
  maxValue?: number;
  formatOptions?: Intl.NumberFormatOptions;
  inputRef?: React.Ref<HTMLInputElement>;
  className?: string;
}) {
  return (
    <AriaNumberField
      className={className}
      value={value ?? NaN}
      onChange={(v) => onChange(Number.isNaN(v) ? null : v)}
      isDisabled={isDisabled}
      minValue={minValue}
      maxValue={maxValue}
      formatOptions={formatOptions}
      isInvalid={!!error}
      isRequired={required}
      validationBehavior="aria"
    >
      <Label className={labelClass}>
        <LabelText label={label} required={required} />
      </Label>
      <Input ref={inputRef} className={`${control} ${inputHeight} num`} />
      {description && <Text slot="description" className={hintClass}>{description}</Text>}
      {error && <Text slot="errorMessage" className={errorClass}>{error}</Text>}
      <FieldError className={errorClass} />
    </AriaNumberField>
  );
}

export function RadioGroup<K extends string>({
  label,
  required,
  error,
  options,
  value,
  onChange,
  orientation = 'vertical',
  className = '',
}: FieldBits & {
  options: readonly Option<K>[];
  value: K | null;
  onChange: (value: K) => void;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
}) {
  return (
    <AriaRadioGroup
      className={className}
      value={value}
      onChange={(v) => onChange(v as K)}
      isInvalid={!!error}
      isRequired={required}
      validationBehavior="aria"
      orientation={orientation}
    >
      <Label className={labelClass}>
        <LabelText label={label} required={required} />
      </Label>
      <div className={`flex gap-x-5 gap-y-1 ${orientation === 'vertical' ? 'flex-col' : 'flex-wrap'}`}>
        {options.map((o) => (
          <Radio key={o.id} value={o.id} className="group flex min-h-8 cursor-pointer items-center gap-2.5 text-body outline-none">
            <span
              aria-hidden
              className="grid size-5 place-items-center rounded-full border-[1.5px] border-control bg-surface group-data-[selected]:border-ink group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-solid group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-focus"
            >
              <span className="size-2.5 rounded-full bg-ink opacity-0 group-data-[selected]:opacity-100" />
            </span>
            {o.name}
          </Radio>
        ))}
      </div>
      {error && <Text slot="errorMessage" className={errorClass}>{error}</Text>}
    </AriaRadioGroup>
  );
}

export function Checkbox({
  isSelected,
  onChange,
  children,
  'aria-label': ariaLabel,
  className = '',
}: {
  isSelected: boolean;
  onChange: (selected: boolean) => void;
  children?: ReactNode;
  'aria-label'?: string;
  className?: string;
}) {
  return (
    <AriaCheckbox
      isSelected={isSelected}
      onChange={onChange}
      aria-label={ariaLabel}
      className={`group flex min-h-6 min-w-6 cursor-pointer items-center gap-2 text-list outline-none ${className}`}
    >
      <span
        aria-hidden
        className="grid size-[1.375rem] shrink-0 place-items-center rounded-[7px] border-[1.5px] border-control bg-surface text-white transition-colors duration-150 group-data-[selected]:border-green-text group-data-[selected]:bg-green-text group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-solid group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-focus"
      >
        <Check size={14} strokeWidth={3} className="opacity-0 group-data-[selected]:opacity-100" />
      </span>
      {children}
    </AriaCheckbox>
  );
}
