import { Command } from "cmdk";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useMemo, useState } from "react";

export type PickerOption = { id: number; name: string; hint?: string | null };

type Props = {
  id?: string;
  label: string;
  /** What this picker chooses, for "Add organization" and "Search organizations". */
  noun: string;
  value: number | null;
  options: PickerOption[];
  /** Shown when nothing is chosen. A blank link reads "None". */
  placeholder?: string;
  invalid?: boolean;
  onChange: (id: number) => void;
  onAdd?: (name: string) => void;
};

const VISIBLE = 50;

export function RecordPicker({ id, label, noun, value, options, placeholder, invalid, onChange, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const contentId = useId();

  const matches = useMemo(() => {
    const wanted = search.trim().toLowerCase();
    const found = wanted ? options.filter((option) => option.name.toLowerCase().includes(wanted)) : options;
    return found.slice(0, VISIBLE);
  }, [options, search]);

  const selected = options.find((option) => option.id === value);

  function choose(chosen: number) {
    onChange(chosen);
    setOpen(false);
    setSearch("");
  }

  function add() {
    setOpen(false);
    onAdd?.(search.trim());
    setSearch("");
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={open ? contentId : undefined}
          aria-invalid={invalid}
          className="input flex items-center justify-between gap-2 text-left"
        >
          <span className={`truncate ${selected ? "" : "text-muted"}`}>
            {selected?.name ?? placeholder ?? "Choose"}
          </span>
          <ChevronsUpDown size={15} aria-hidden="true" className="flex-none text-muted" />
        </button>
      </Popover.Trigger>
      {/*
       * Kept inside the dialog: portaled out of it, the list can't be scrolled with a wheel.
       * In the compact layout it opens over the whole screen, with its search box at the top.
       */}
      <Popover.Content
        id={contentId}
        align="start"
        sideOffset={4}
        data-full-screen-compact
        className="z-50 bg-panel max-md:flex max-md:h-dvh max-md:w-screen max-md:flex-col max-md:px-3 max-md:pt-[max(12px,env(safe-area-inset-top))] max-md:pb-[env(safe-area-inset-bottom)] md:w-[var(--radix-popover-trigger-width)] md:rounded-card md:p-1.5 md:shadow-popover"
      >
        <Command shouldFilter={false} label={label} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-none items-center gap-2">
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder={`Search ${noun}s`}
              className="input h-9 min-w-0 flex-1"
            />
            <button type="button" className="btn btn-secondary md:hidden" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <Command.List className="mt-1 overflow-y-auto max-md:min-h-0 max-md:flex-1 md:max-h-[220px]">
            {matches.map((option) => (
              <Command.Item
                key={option.id}
                value={String(option.id)}
                onSelect={() => choose(option.id)}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 data-[selected=true]:bg-page touch:min-h-12"
              >
                <span className="min-w-0 truncate">
                  {option.name}
                  {option.hint && <span className="ml-2 text-[13px] text-muted">{option.hint}</span>}
                </span>
                {option.id === value && <Check size={15} aria-hidden="true" className="flex-none" />}
              </Command.Item>
            ))}
            {matches.length === 0 && (
              <>
                <p className="px-2.5 py-1.5 text-[13px] text-muted">No {noun}s match.</p>
                {onAdd && (
                  <Command.Item
                    value="add"
                    onSelect={add}
                    className="flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 font-semibold data-[selected=true]:bg-page touch:min-h-12"
                  >
                    <Plus size={15} aria-hidden="true" />
                    {search.trim() ? `Add "${search.trim()}"` : `Add ${noun}`}
                  </Command.Item>
                )}
              </>
            )}
          </Command.List>
        </Command>
      </Popover.Content>
    </Popover.Root>
  );
}
