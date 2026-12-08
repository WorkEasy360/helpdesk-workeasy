'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MODULES, activeChild, isUnder, type AppModule } from '@/lib/modules';
import { useAuthStore } from '@/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import { BrandLockup } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

/**
 * The sidebar from the approved mockups: a deep teal-green column, the WorkEasy360
 * lockup with the Helpdesk badge, then seven rows — Tickets, Customers, Knowledge
 * Base, Team, Automation, Reports, and Settings pinned below a rule.
 *
 * A row with `children` carries a chevron. The row itself still navigates; the chevron
 * is a separate control that only opens and closes the group, so a click on the label
 * never leaves you somewhere you did not ask to go. A group holding the current page
 * starts open.
 *
 * Every row comes from `lib/modules.tsx`, so a module's label, icon and path cannot
 * drift between the sidebar, the search and the module's own page.
 *
 * Below 960px the whole column becomes a drawer.
 */
/** A declared path without its query, for subtree comparisons. */
function basePathOf(path: string): string {
  return path.split('?')[0] ?? path;
}

export function Sidebar() {
  const pathname = usePathname();
  // Reports' children differ only by `?tab=`, so the query is part of "where am I".
  const search = useSearchParams().toString();
  const can = useAuthStore((state) => state.can);
  const sidebarOpen = useUiStore((state) => state.sidebarOpen);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);

  const allowed = (permission?: string) => !permission || can(permission);
  const visible = MODULES.filter((module) => allowed(module.permission)).map((module) => ({
    ...module,
    children: (module.children ?? []).filter((child) => allowed(child.permission)),
  }));
  // A single remaining child is the module's own page, so there is nothing to expand.
  const expandable = (module: AppModule) => (module.children ?? []).length > 1;
  const rows = visible.filter((module) => !module.pinned);
  const pinned = visible.filter((module) => module.pinned);

  const holdsCurrentPage = (module: AppModule) =>
    isUnder(pathname, module.path) ||
    (module.subtree ? isUnder(pathname, module.subtree) : false) ||
    (module.children ?? []).some((child) => isUnder(pathname, basePathOf(child.path)));

  // Which groups the reader has opened or closed by hand. A group not named here
  // follows the page: open when it holds the current one.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (module: AppModule) => toggled[module.key] ?? holdsCurrentPage(module);

  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // Mobile drawer behaviour: Escape closes, focus moves in on open, stays inside while
  // open, and returns to the menu button on close. Above 960px the trigger is hidden,
  // so none of this runs there.
  useEffect(() => {
    if (!sidebarOpen) {
      if (wasOpen.current) {
        wasOpen.current = false;
        const active = document.activeElement;
        if (!active || active === document.body || asideRef.current?.contains(active)) {
          document.getElementById('sidebar-trigger')?.focus();
        }
      }
      return;
    }
    const desktop = window.matchMedia('(min-width: 960px)').matches;
    if (desktop) return;
    wasOpen.current = true;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSidebarOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !asideRef.current) return;
      const focusable = asideRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!asideRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen, setSidebarOpen]);

  const NavRow = ({ module }: { module: AppModule }) => {
    const Icon = module.icon;
    const open = isOpen(module);
    const groupId = `nav-group-${module.key}`;
    // Exactly one child may be current. Where children differ only by query string
    // this picks the right one instead of lighting every sibling.
    const current = activeChild(pathname, search, module.children ?? []);
    // The parent row is only "the page you are on" when no child is, so Tickets does
    // not light up at the same time as Live chat.
    const active = current ? isUnder(pathname, module.path) && current.path === module.path : holdsCurrentPage(module);

    return (
      <div>
        <div className="relative">
          <Link
            href={module.path}
            aria-current={active ? 'page' : undefined}
            onClick={() => setSidebarOpen(false)}
            className={cn('c-nav-item', expandable(module) && 'pr-9')}
          >
            <Icon aria-hidden />
            {module.label}
          </Link>

          {expandable(module) ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={groupId}
              aria-label={`${open ? 'Collapse' : 'Expand'} ${module.label}`}
              onClick={() => setToggled((state) => ({ ...state, [module.key]: !open }))}
              className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-primary-nav-muted transition-colors hover:text-primary-nav"
            >
              <ChevronDown
                aria-hidden
                className={cn('h-4 w-4 transition-transform', open && 'rotate-180')}
              />
            </button>
          ) : null}
        </div>

        {expandable(module) && open ? (
          <div id={groupId} className="mt-0.5 grid gap-0.5 pl-9">
            {(module.children ?? []).map((child) => (
              <Link
                key={child.path}
                href={child.path}
                aria-current={current?.path === child.path ? 'page' : undefined}
                onClick={() => setSidebarOpen(false)}
                className="c-nav-subitem"
              >
                {child.label}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <>
      {sidebarOpen ? (
        <div
          className="c-scrim fixed inset-0 z-30 shell:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      ) : null}

      <aside
        id="app-sidebar"
        ref={asideRef}
        aria-label="Navigation"
        className={cn(
          'c-sidebar c-on-primary c-drawer shell:visible shell:static shell:translate-x-0',
          // Below 960px a closed drawer is also `invisible`, which removes it from the
          // tab order and the accessibility tree instead of leaving it merely off-screen.
          sidebarOpen ? 'visible translate-x-0' : 'invisible -translate-x-full',
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-2 px-4 pb-4 pt-5">
          <Link href="/tickets" aria-label={'Go to tickets'} className="min-w-0 rounded-md">
            <BrandLockup tone="light" />
          </Link>
          <Button
            ref={closeRef}
            variant="ghost"
            size="icon-sm"
            className="shell:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <nav aria-label="Main" className="c-nav flex-1 overflow-y-auto px-2 pb-2">
          {rows.map((module) => (
            <NavRow key={module.key} module={module} />
          ))}
        </nav>

        {pinned.length > 0 ? (
          <div className="c-nav border-t border-primary-active px-2 py-2">
            {pinned.map((module) => (
              <NavRow key={module.key} module={module} />
            ))}
          </div>
        ) : null}

        {/*
          The mockups show a plan card here — "Current Plan / Advanced / Valid till …".
          There is no subscription or billing data in this API, and inventing a plan
          name and an expiry would put a figure on screen that nothing stands behind.
          The slot is left for whenever `OrganizationSummary` grows a real plan.
        */}

        {process.env.NEXT_PUBLIC_APP_VERSION ? (
          <p className="px-4 pb-3 text-xs text-primary-nav-muted">
            Version {process.env.NEXT_PUBLIC_APP_VERSION}
          </p>
        ) : null}
      </aside>
    </>
  );
}
