import { BarChart3, BookOpen, Check, Ticket, Users, Zap } from 'lucide-react';
import { BrandLockup } from '@/components/brand/logo';

/**
 * The marketing half of the sign-in screen, from the approved mockup: the lockup, the
 * headline, what the product does, and a strip of what it covers.
 *
 * It is decoration. Below 1024px `.c-auth-panel` hides it altogether rather than
 * stacking it above the form, so a phone opens straight onto the fields instead of a
 * screen of scrolling. Nothing here is interactive, so nothing is lost by hiding it.
 *
 * The copy is deliberately about the product rather than about any one organization:
 * this screen is served before anybody has signed in, so there is no tenant yet whose
 * name or branding could be shown.
 */
const FEATURES = [
  {
    icon: Ticket,
    title: 'Ticket Management',
    text: 'Create, assign and resolve tickets quickly',
  },
  {
    icon: BookOpen,
    title: 'Knowledge Base',
    text: 'Build help articles and self-help support',
  },
  {
    icon: Users,
    title: 'Team & Queues',
    text: 'Manage agents, queues and access',
  },
  {
    icon: Zap,
    title: 'Automation',
    text: 'Auto-assignment, alerts and SLA tracking',
  },
  {
    icon: BarChart3,
    title: 'Reports',
    text: 'Track performance, response and resolution times',
  },
];

const COVERS = ['Tickets', 'Knowledge Base', 'SLA & Automation', 'Team & Queues', 'Reports'];

export function AuthPanel() {
  return (
    <aside className="c-auth-panel" aria-hidden>
      <div className="flex flex-col gap-6">
        <BrandLockup tone="light" />

        <div className="grid gap-3">
          <h2 className="c-auth-headline">
            WorkEasy <em>Helpdesk</em>
          </h2>
          <p className="c-auth-tagline">Manage • Resolve • Delight Your Customers</p>
          <p className="c-auth-lede">
            A simple and powerful helpdesk to receive, assign and resolve customer support
            requests.
          </p>
        </div>

        <ul className="grid gap-4">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <li key={feature.title} className="c-auth-feature">
                <span className="c-auth-feature-icon">
                  <Icon aria-hidden />
                </span>
                <span>
                  <span className="c-auth-feature-title block">{feature.title}</span>
                  <span className="c-auth-feature-text block">{feature.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <ul className="c-auth-strip">
        {COVERS.map((item) => (
          <li key={item} className="c-auth-strip-item">
            <Check aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </aside>
  );
}
