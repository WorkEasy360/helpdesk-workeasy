'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MODULES } from '@/lib/modules';
import { useAuthStore } from '@/stores/auth.store';
import { PageHeader } from '@/components/ui/page';

/**
 * Team is the module the approved mockups put in the sidebar between Knowledge Base
 * and Automation: the agents who answer, the teams they sit in, the roles that decide
 * what they may do, and the departments work is divided by.
 *
 * These four pages used to live under Settings. They moved rather than being copied,
 * and `next.config.mjs` redirects the old `/settings/*` paths here, so existing links
 * and bookmarks still arrive in the right place.
 *
 * The tabs come from the module's own `children` in `lib/modules.tsx`, the same list
 * the sidebar and the top-bar search read.
 */
export default function TeamLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const can = useAuthStore((state) => state.can);
  const team = MODULES.find((module) => module.key === 'team');
  const tabs = (team?.children ?? []).filter((tab) => !tab.permission || can(tab.permission));

  return (
    <>
      <PageHeader title="Team" subtitle={team?.summary} />
      <nav aria-label="Team sections" className="c-tabs">
        {tabs.map((tab) => (
          <Link
            key={tab.path}
            href={tab.path}
            aria-current={pathname === tab.path ? 'page' : undefined}
            className="c-tab"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <div className="grid gap-4">{children}</div>
    </>
  );
}
