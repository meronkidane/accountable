import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { Search as SearchIcon } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { api } from "../lib/api";

type Found = { id: number; name: string };
type FoundWithOrganization = Found & { organization_name: string | null };

export type SearchReply = {
  organizations: Found[];
  contacts: FoundWithOrganization[];
  deals: FoundWithOrganization[];
};

/** A reply, with the text it was asked for, so what's shown always matches the reply. */
type Results = SearchReply & { text: string };

export const PAUSE_MS = 150;

const GROUPS = [
  { key: "organizations", heading: "Organizations", address: "/organizations" },
  { key: "contacts", heading: "Contacts", address: "/contacts" },
  { key: "deals", heading: "Deals", address: "/deals" },
] as const;

type GroupKey = (typeof GROUPS)[number]["key"];

const itemValue = (key: GroupKey, id: number) => `${key}-${id}`;

/** The first result in a reply, which is highlighted whenever a new reply arrives. */
function firstValue(results: Results | undefined) {
  const group = GROUPS.find(({ key }) => (results?.[key].length ?? 0) > 0);
  return group && results ? itemValue(group.key, results[group.key][0].id) : "";
}

function usePaused(value: string, delay: number) {
  const [paused, setPaused] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setPaused(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return paused;
}

/** The text is the query key, so a reply for older text lands under its own key and never shows for newer text. */
function useSearch(text: string) {
  return useQuery({
    queryKey: ["search", text],
    queryFn: async ({ signal }): Promise<Results> => ({
      text,
      ...(await api<SearchReply>(`/search?q=${encodeURIComponent(text)}`, { signal })),
    }),
    enabled: text !== "",
    placeholderData: keepPreviousData,
  });
}

/** The name with the first part that matches the text in bold. */
export function Highlighted({ name, text }: { name: string; text: string }) {
  const lowered = name.toLowerCase();
  // Lowercasing a few letters changes their length, and then positions in the two strings don't line up.
  const start = lowered.length === name.length ? lowered.indexOf(text.toLowerCase()) : -1;
  if (start < 0 || text === "") return <>{name}</>;
  const end = start + text.length;
  return (
    <>
      {name.slice(0, start)}
      <strong className="font-semibold">{name.slice(start, end)}</strong>
      {name.slice(end)}
    </>
  );
}

function ResultsList({ results, onChoose }: { results: Results; onChoose: (address: string) => void }) {
  const groups = GROUPS.filter(({ key }) => results[key].length > 0);
  if (groups.length === 0) {
    return <p className="px-2.5 py-2 text-muted">No matches for "{results.text}"</p>;
  }
  return groups.map(({ key, heading, address }) => (
    <Command.Group
      key={key}
      heading={heading}
      className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted"
    >
      {results[key].map((found) => (
        <Command.Item
          key={found.id}
          value={itemValue(key, found.id)}
          onSelect={() => onChoose(`${address}/${found.id}`)}
          className="flex cursor-pointer items-baseline gap-2 rounded-md px-2.5 py-1.5 data-[selected=true]:bg-page"
        >
          <span className="min-w-0 truncate">
            <Highlighted name={found.name} text={results.text} />
          </span>
          {"organization_name" in found && found.organization_name && (
            <span className="ml-auto flex-none truncate text-[13px] text-muted">{found.organization_name}</span>
          )}
        </Command.Item>
      ))}
    </Command.Group>
  ));
}

/** The top bar's search box (N9 to N11). */
export function Search() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const asked = usePaused(text.trim(), PAUSE_MS);
  const search = useSearch(asked);

  const typed = text.trim() !== "";
  const showing = open && typed && (search.data !== undefined || search.isError);
  const input = useRef<HTMLInputElement>(null);

  // Each new reply starts with its own first result highlighted, never one chosen in an older reply.
  const [highlighted, setHighlighted] = useState("");
  const [highlightedIn, setHighlightedIn] = useState<Results | undefined>();
  if (search.data !== highlightedIn) {
    setHighlightedIn(search.data);
    setHighlighted(firstValue(search.data));
  }
  const listId = useRef<string | null>(null);

  // cmdk always marks its box as expanded, pointing at a list that isn't there while the results are
  // closed. Its own values never change, so React never puts them back after this corrects them.
  useLayoutEffect(() => {
    const box = input.current;
    if (!box) return;
    listId.current ??= box.getAttribute("aria-controls");
    box.setAttribute("aria-expanded", String(showing));
    if (showing && listId.current) box.setAttribute("aria-controls", listId.current);
    else box.removeAttribute("aria-controls");
  }, [showing]);

  function type(value: string) {
    setText(value);
    setOpen(true);
  }

  function choose(address: string) {
    setOpen(false);
    setText("");
    navigate(address);
  }

  return (
    <Command
      shouldFilter={false}
      label="Search"
      value={highlighted}
      onValueChange={setHighlighted}
      className="relative"
    >
      <Popover.Root open={showing} onOpenChange={setOpen}>
        <Popover.Anchor asChild>
          <div className="relative w-[240px]">
            <SearchIcon size={16} aria-hidden="true" className="absolute top-[11px] left-3 text-muted" />
            <Command.Input
              ref={input}
              value={text}
              onValueChange={type}
              onFocus={() => setOpen(true)}
              placeholder="Search"
              aria-label="Search"
              className="input pl-9"
            />
          </div>
        </Popover.Anchor>
        <Popover.Content
          align="start"
          sideOffset={6}
          // Typing stays in the box while the results are open.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (event.target instanceof Element && event.target.closest("[cmdk-root]")) event.preventDefault();
          }}
          // As tall as the window allows, so all three groups usually show without scrolling.
          className="z-50 max-h-[calc(var(--radix-popover-content-available-height)-12px)] w-[360px] overflow-y-auto rounded-card bg-panel p-1.5 shadow-popover"
        >
          <Command.List>
            {search.isError ? (
              <p className="px-2.5 py-2 text-muted">Couldn't search. Try typing again.</p>
            ) : (
              search.data && <ResultsList results={search.data} onChoose={choose} />
            )}
          </Command.List>
        </Popover.Content>
      </Popover.Root>
    </Command>
  );
}
