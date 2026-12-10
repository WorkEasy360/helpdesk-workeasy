import { AuthPanel } from '@/components/auth/auth-panel';

/**
 * The split sign-in screen from the approved mockups: a dark marketing panel on the
 * left, the form on the right. Below 1024px the panel is dropped and the form has the
 * screen to itself — see `.c-auth-split` in app/components.css.
 *
 * Every page under `(auth)` uses this, not only sign-in, so registering or resetting a
 * password lands on the same screen rather than a bare card.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="c-auth-split">
      <AuthPanel />
      <main id="main" className="c-auth-main">
        {children}
      </main>
    </div>
  );
}
