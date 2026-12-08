'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { searchDestinations, type SearchHit } from '@/lib/modules';
import { useAuthStore } from '@/stores/auth.store';
import { cn } from '@/lib/utils';

/**
 * The top bar's search. It jumps to any module or page the role can open — never to a
 * page the API would refuse. Press `/` or Ctrl+K (⌘K) anywhere to focus it.
 *
 * A combobox with a listbox popup, per WAI-ARIA: Up/Down move the active option,
 * Enter opens it, Escape closes the list.
 */
export function CommandSearch() {
  const router = useRouter();
  const can = useAuthStore((state) => state.can);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // The approved mockups show search as an icon in the top bar, not a field, so
  // the field itself only exists once the icon has been pressed.
  const [expanded, setExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const hits = useMemo<SearchHit[]>(() => searchDestinations(query, can), [query, can]);

  // `/` and Ctrl+K focus the field — unless the person is already typing somewhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable === true;
      const shortcut = (event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing);
      if (!shortcut) return;
      event.preventDefault();
      setExpanded(true);
      setOpen(true);
      // The field may not be mounted yet on the first press.
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
        // Keep the field open while it still holds a query, so a stray click does not
        // throw away what was typed.
        if (query === '') setExpanded(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [expanded, query]);

  useEffect(() => setActiveIndex(0), [query]);

  const go = (hit: SearchHit | undefined) => {
    if (!hit) return;
    setOpen(false);
    setExpanded(false);
    setQuery('');
    inputRef.current?.blur();
    router.push(hit.path);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      setExpanded(false);
      setQuery('');
      triggerRef.current?.focus();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      go(hits[activeIndex]);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open) {
      setOpen(true);
      return;
    }
    if (hits.length === 0) return;
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    setActiveIndex((index) => (index + delta + hits.length) % hits.length);
  };

  const activeId = hits[activeIndex] ? `${listId}-${activeIndex}` : undefined;

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        className="c-icon-round"
        aria-label="Search modules and pages"
        aria-expanded={expanded}
        onClick={() => {
          const next = !expanded;
          setExpanded(next);
          setOpen(next);
          if (next) requestAnimationFrame(() => inputRef.current?.focus());
        }}
      >
        <Search className="h-4 w-4" aria-hidden />
      </button>

      {expanded ? (
      <div className="c-search absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-surface shadow-lg">
        <Search aria-hidden />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          className="c-input"
          placeholder="Search modules and pages…"
          aria-label="Search modules and pages"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open ? activeId : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {/* The hint is decorative — the shortcut is announced by the field's label. */}
        <kbd
          className="pointer-events-none absolute right-2 hidden rounded-sm border border-border bg-surface-muted px-1.5 py-0.5 text-xs text-secondary sm:block"
          aria-hidden
        >
          /
        </kbd>
      </div>
      ) : null}

      {expanded && open ? (
        <div className="c-menu absolute right-0 top-full z-50 mt-14 w-80 max-w-[calc(100vw-2rem)]">
          {hits.length === 0 ? (
            <p className="c-menu-label">Nothing matches “{query}”.</p>
          ) : (
            <ul id={listId} role="listbox" aria-label="Search results">
              {hits.map((hit, index) => {
                const Icon = hit.icon;
                return (
                  <li key={`${hit.path}-${hit.label}`}>
                    <button
                      type="button"
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      className={cn('c-menu-item', index === activeIndex && 'bg-surface-muted text-foreground')}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => go(hit)}
                    >
                      <Icon aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-foreground">{hit.label}</span>
                        <span className="block truncate text-xs text-secondary">
                          {hit.summary ?? hit.context}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
