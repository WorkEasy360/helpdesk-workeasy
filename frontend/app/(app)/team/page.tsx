import { redirect } from 'next/navigation';

/** Team has no landing of its own; it opens on the agent list. */
export default function TeamPage(): never {
  redirect('/team/agents');
}
