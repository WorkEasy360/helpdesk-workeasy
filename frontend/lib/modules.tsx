import {
  BarChart3,
  BookOpen,
  Settings,
  Ticket,
  User,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { PERMISSIONS } from '@digisoft/shared';

/**
 * Every module in the product, declared once. The sidebar, the top-bar search and the
 * module pages all read this list, so a module's name, icon or path cannot drift
 * between the places it appears. See docs/DESIGN-SYSTEM.md.
 *
 * The shape follows the approved mockups: seven top-level rows, each one either a
 * destination or an expandable section. Live chat, Activities, Accounts and Community
 * are not top-level rows any more — they are children of the module they belong to, so
 * the sidebar stays at seven rows without anything becoming unreachable.
 *
 * `permission` is presentation only — it decides whether a row is shown. The API
 * enforces the same permission on every request; this list is never the authority.
 */

/** A page inside a module, shown as a child row when the module is expanded. */
export interface AppModuleChild {
  label: string;
  path: string;
  permission?: string;
}

export interface AppModule {
  /** Stable key, also the search match target. */
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  permission?: string;
  /** One line explaining what the module is for. Used by search and empty states. */
  summary: string;
  /**
   * The module's primary action. `path` is where the action is taken — for the
   * modules whose "new" action is a dialog, that is the module page itself.
   */
  primaryAction?: { label: string; path: string };
  /** What the module can do — shown in search results and on overview screens. */
  features: string[];
  /**
   * A path prefix the module owns beyond its own landing page. Settings lands on
   * `/settings/organization` but owns every `/settings/*` page, so without this
   * `/settings/channels` would light up nothing at all.
   */
  subtree?: string;
  /** Rendered as an expandable group in the sidebar. */
  children?: AppModuleChild[];
  /** Pinned to the bottom of the sidebar, below a rule. */
  pinned?: boolean;
}

export const MODULES: AppModule[] = [
  {
    key: 'tickets',
    label: 'Tickets',
    path: '/tickets',
    icon: Ticket,
    permission: PERMISSIONS.TICKET_READ,
    summary: 'Every request, from first reply to resolution.',
    primaryAction: { label: 'New ticket', path: '/tickets' },
    features: [
      'Queues and views',
      'Conversations and internal notes',
      'Attachments',
      'Merge and history',
      'Live chat',
      'Activities',
    ],
    children: [
      { label: 'All tickets', path: '/tickets', permission: PERMISSIONS.TICKET_READ },
      { label: 'Overview', path: '/dashboard', permission: PERMISSIONS.TICKET_READ },
      { label: 'Live chat', path: '/chat', permission: PERMISSIONS.CHAT_HANDLE },
      { label: 'Activities', path: '/activities', permission: PERMISSIONS.ACTIVITY_READ },
    ],
  },
  {
    key: 'customers',
    label: 'Customers',
    path: '/customers',
    icon: User,
    permission: PERMISSIONS.CONTACT_READ,
    summary: 'The people who raise requests, and everything they have asked.',
    primaryAction: { label: 'New contact', path: '/customers' },
    features: ['Contact details', 'Ticket history', 'Linked account', 'Companies'],
    children: [
      { label: 'Contacts', path: '/customers', permission: PERMISSIONS.CONTACT_READ },
      { label: 'Accounts', path: '/accounts', permission: PERMISSIONS.ACCOUNT_READ },
    ],
  },
  {
    key: 'knowledge-base',
    label: 'Knowledge Base',
    path: '/knowledge-base',
    icon: BookOpen,
    permission: PERMISSIONS.KB_READ,
    summary: 'Articles that answer a question before it becomes a ticket.',
    primaryAction: { label: 'New article', path: '/knowledge-base/new' },
    features: [
      'Categories',
      'Drafts and publishing',
      'Grounds the assistant’s replies',
      'Community',
    ],
    children: [
      { label: 'Articles', path: '/knowledge-base', permission: PERMISSIONS.KB_READ },
      { label: 'Community', path: '/community', permission: PERMISSIONS.COMMUNITY_MODERATE },
    ],
  },
  {
    key: 'team',
    label: 'Team',
    path: '/team/agents',
    icon: Users,
    permission: PERMISSIONS.USER_READ,
    summary: 'The agents who answer, the teams they sit in and what each role may do.',
    primaryAction: { label: 'Invite agent', path: '/team/agents' },
    features: ['Agents and invitations', 'Teams', 'Roles and permissions', 'Departments'],
    children: [
      { label: 'Agents', path: '/team/agents', permission: PERMISSIONS.USER_READ },
      { label: 'Teams', path: '/team/teams', permission: PERMISSIONS.TEAM_READ },
      { label: 'Roles', path: '/team/roles', permission: PERMISSIONS.ROLE_READ },
      { label: 'Departments', path: '/team/departments', permission: PERMISSIONS.DEPARTMENT_READ },
    ],
  },
  {
    key: 'automation',
    label: 'Automation',
    path: '/automation/rules',
    icon: Zap,
    permission: PERMISSIONS.OPERATIONS_READ,
    summary:
      'Rules that route, escalate, time and govern tickets without an agent lifting a finger.',
    features: ['Workflow rules', 'Escalations', 'Assignment', 'SLA policies', 'Blueprints'],
    children: [
      { label: 'Workflow rules', path: '/automation/rules', permission: PERMISSIONS.OPERATIONS_READ },
      { label: 'Escalations', path: '/automation/escalations', permission: PERMISSIONS.OPERATIONS_READ },
      { label: 'Assignment', path: '/automation/assignment', permission: PERMISSIONS.OPERATIONS_READ },
      { label: 'SLA policies', path: '/automation/sla', permission: PERMISSIONS.OPERATIONS_READ },
      { label: 'Blueprints', path: '/automation/blueprints', permission: PERMISSIONS.OPERATIONS_READ },
    ],
  },
  {
    key: 'reports',
    label: 'Reports',
    path: '/reports',
    icon: BarChart3,
    permission: PERMISSIONS.REPORT_READ,
    summary: 'Tickets, agents, SLA and satisfaction — on screen or exported.',
    features: ['Ticket and agent reports', 'SLA and CSAT', 'Saved reports', 'CSV exports'],
    children: [
      { label: 'Tickets', path: '/reports', permission: PERMISSIONS.REPORT_READ },
      { label: 'Agents', path: '/reports?tab=agents', permission: PERMISSIONS.REPORT_READ },
      { label: 'SLA', path: '/reports?tab=sla', permission: PERMISSIONS.REPORT_READ },
      { label: 'Satisfaction', path: '/reports?tab=csat', permission: PERMISSIONS.REPORT_READ },
      { label: 'Exports', path: '/reports?tab=exports', permission: PERMISSIONS.REPORT_READ },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    path: '/settings/organization',
    subtree: '/settings',
    icon: Settings,
    permission: PERMISSIONS.ORGANIZATION_READ,
    summary: 'This organization, and how every channel is wired up.',
    features: [
      'Organization and hours',
      'Ticket fields',
      'Help center and web forms',
      'Channels, webhooks and API keys',
    ],
    pinned: true,
  },
];

/** The pages search can jump to that are not modules in their own right. */
export interface AppDestination {
  label: string;
  path: string;
  /** The module this page belongs under, for the "Tickets › …" prefix in results. */
  moduleKey: string;
  permission?: string;
  keywords?: string[];
}

export const DESTINATIONS: AppDestination[] = [
  { label: 'Live chat', path: '/chat', moduleKey: 'tickets', permission: PERMISSIONS.CHAT_HANDLE, keywords: ['conversation', 'visitor'] },
  { label: 'Activities', path: '/activities', moduleKey: 'tickets', permission: PERMISSIONS.ACTIVITY_READ, keywords: ['calls', 'tasks'] },

  { label: 'Accounts', path: '/accounts', moduleKey: 'customers', permission: PERMISSIONS.ACCOUNT_READ, keywords: ['companies', 'organisations'] },

  { label: 'Community', path: '/community', moduleKey: 'knowledge-base', permission: PERMISSIONS.COMMUNITY_MODERATE, keywords: ['forum', 'topics'] },

  { label: 'Agents', path: '/team/agents', moduleKey: 'team', permission: PERMISSIONS.USER_READ, keywords: ['users', 'staff', 'invite'] },
  { label: 'Teams', path: '/team/teams', moduleKey: 'team', permission: PERMISSIONS.TEAM_READ },
  { label: 'Roles', path: '/team/roles', moduleKey: 'team', permission: PERMISSIONS.ROLE_READ, keywords: ['permissions'] },
  { label: 'Departments', path: '/team/departments', moduleKey: 'team', permission: PERMISSIONS.DEPARTMENT_READ },

  { label: 'Workflow rules', path: '/automation/rules', moduleKey: 'automation', permission: PERMISSIONS.OPERATIONS_READ },
  { label: 'Escalations', path: '/automation/escalations', moduleKey: 'automation', permission: PERMISSIONS.OPERATIONS_READ },
  { label: 'Assignment', path: '/automation/assignment', moduleKey: 'automation', permission: PERMISSIONS.OPERATIONS_READ },
  { label: 'SLA policies', path: '/automation/sla', moduleKey: 'automation', permission: PERMISSIONS.OPERATIONS_READ, keywords: ['service level'] },
  { label: 'Blueprints', path: '/automation/blueprints', moduleKey: 'automation', permission: PERMISSIONS.OPERATIONS_READ },

  { label: 'Your profile', path: '/settings/profile', moduleKey: 'settings', keywords: ['account', 'password'] },
  { label: 'Organization', path: '/settings/organization', moduleKey: 'settings', permission: PERMISSIONS.ORGANIZATION_READ },
  { label: 'Ticket fields', path: '/settings/ticket-fields', moduleKey: 'settings', permission: PERMISSIONS.TICKET_READ, keywords: ['statuses', 'priorities', 'tags'] },
  { label: 'Help center', path: '/settings/help-center', moduleKey: 'settings', permission: PERMISSIONS.PORTAL_READ, keywords: ['portal', 'branding'] },
  { label: 'Web forms', path: '/settings/web-forms', moduleKey: 'settings', permission: PERMISSIONS.PORTAL_READ },
  { label: 'Channels', path: '/settings/channels', moduleKey: 'settings', permission: PERMISSIONS.CHANNEL_READ, keywords: ['email', 'whatsapp', 'telegram', 'instagram', 'messenger', 'telephony'] },
  { label: 'Webhooks', path: '/settings/webhooks', moduleKey: 'settings', permission: PERMISSIONS.WEBHOOK_READ },
  { label: 'API keys', path: '/settings/api-keys', moduleKey: 'settings', permission: PERMISSIONS.APIKEY_MANAGE },
  { label: 'Assistant', path: '/settings/ai', moduleKey: 'settings', permission: PERMISSIONS.AI_USE, keywords: ['ai'] },
  { label: 'Satisfaction surveys', path: '/settings/csat', moduleKey: 'settings', permission: PERMISSIONS.REPORT_MANAGE, keywords: ['csat'] },
];

/** A path with its query string removed, for comparing against a module path. */
function basePath(path: string): string {
  return path.split('?')[0] ?? path;
}

/** The query of a declared path, as key/value pairs. Empty when it carries none. */
function queryOf(path: string): [string, string][] {
  const query = path.split('?')[1];
  return query ? [...new URLSearchParams(query).entries()] : [];
}

/**
 * Which child of a module is the page being looked at, or `null`.
 *
 * Children may differ only by query string — Reports lists `/reports`,
 * `/reports?tab=agents` and so on, all of which share a base path. Comparing on the
 * base alone lights up every one of them at once, so where siblings disagree on a
 * query key the current value has to agree too. A child with no query wins only when
 * the page carries none of the keys its siblings use.
 */
export function activeChild(
  pathname: string,
  search: string,
  children: AppModuleChild[],
): AppModuleChild | null {
  const current = new URLSearchParams(search);
  const candidates = children.filter((child) => isUnder(pathname, basePath(child.path)));
  if (candidates.length === 0) return null;

  // Deepest base path first, so `/tickets/x` beats `/tickets`.
  const deepest = Math.max(...candidates.map((child) => basePath(child.path).length));
  const sameDepth = candidates.filter((child) => basePath(child.path).length === deepest);
  if (sameDepth.length === 1) return sameDepth[0] ?? null;

  const keys = new Set(sameDepth.flatMap((child) => queryOf(child.path).map(([key]) => key)));
  const matches = (child: AppModuleChild) => {
    const own = new Map(queryOf(child.path));
    return [...keys].every((key) => (own.get(key) ?? null) === current.get(key));
  };
  return sameDepth.find(matches) ?? null;
}

/**
 * True when `pathname` is inside `modulePath` — the same page, or one below it.
 *
 * Matching is on whole path segments. A `startsWith` on the raw string would make
 * `/team` light up for `/teams`, and `/reports` for `/reports-archive`.
 */
export function isUnder(pathname: string, modulePath: string): boolean {
  const base = basePath(modulePath);
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * The module a path belongs to. A module owns its own subtree plus every path in its
 * `children`, which is how `/chat` lights up Tickets and `/accounts` lights up
 * Customers. Longest match wins, so `/automation/sla` beats `/automation`.
 */
export function moduleForPath(pathname: string): AppModule | undefined {
  // Not named `module`: Next forbids binding that identifier, since it shadows the
  // CommonJS global (@next/next/no-assign-module-variable).
  let best: { found: AppModule; length: number } | undefined;
  for (const entry of MODULES) {
    const candidates = [
      entry.path,
      ...(entry.subtree ? [entry.subtree] : []),
      ...(entry.children ?? []).map((child) => child.path),
    ];
    for (const candidate of candidates) {
      const base = basePath(candidate);
      if (!isUnder(pathname, base)) continue;
      if (!best || base.length > best.length) best = { found: entry, length: base.length };
    }
  }
  return best?.found;
}

export interface SearchHit {
  label: string;
  path: string;
  /** "Tickets", or "Settings › Roles". */
  context: string;
  icon: LucideIcon;
  summary?: string;
}

/**
 * Everything the role can open, filtered by a query. Modules rank above the pages
 * inside them, and a prefix match ranks above a match in the middle of a word.
 */
export function searchDestinations(
  query: string,
  can: (permission: string) => boolean,
  limit = 8,
): SearchHit[] {
  const q = query.trim().toLowerCase();
  const allowed = (permission?: string) => !permission || can(permission);

  const moduleHits: (SearchHit & { score: number })[] = MODULES.filter((m) =>
    allowed(m.permission),
  ).flatMap((module) => {
    const score = rank(q, [module.label, module.key, ...module.features]);
    if (score === null) return [];
    return [
      {
        label: module.label,
        path: module.path,
        context: 'Module',
        icon: module.icon,
        summary: module.summary,
        score: score - 10, // modules first
      },
    ];
  });

  const byKey = new Map(MODULES.map((module) => [module.key, module]));
  const pageHits: (SearchHit & { score: number })[] = DESTINATIONS.filter((d) =>
    allowed(d.permission),
  ).flatMap((destination) => {
    const parent = byKey.get(destination.moduleKey);
    if (parent && !allowed(parent.permission)) return [];
    const score = rank(q, [destination.label, ...(destination.keywords ?? [])]);
    if (score === null) return [];
    return [
      {
        label: destination.label,
        path: destination.path,
        context: parent ? parent.label : 'Page',
        icon: parent?.icon ?? Settings,
        score,
      },
    ];
  });

  return [...moduleHits, ...pageHits]
    .sort((a, b) => a.score - b.score || a.label.localeCompare(b.label))
    .slice(0, limit)
    .map((hit): SearchHit => ({
      label: hit.label,
      path: hit.path,
      context: hit.context,
      icon: hit.icon,
      summary: hit.summary,
    }));
}

/** Lower is better; `null` means no match. An empty query matches everything. */
function rank(query: string, haystack: string[]): number | null {
  if (query === '') return 0;
  let best: number | null = null;
  for (const candidate of haystack) {
    const index = candidate.toLowerCase().indexOf(query);
    if (index === -1) continue;
    const score = index === 0 ? 0 : 1 + index;
    if (best === null || score < best) best = score;
  }
  return best;
}
