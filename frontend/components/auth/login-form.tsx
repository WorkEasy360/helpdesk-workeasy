'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  BookOpen,
  ChevronRight,
  Eye,
  EyeOff,
  LifeBuoy,
  Lock,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react';
import { loginSchema, type LoginInput } from '@digisoft/shared';
import { ApiError } from '@/lib/api-client';
import { safeReturnPath } from '@/lib/utils';
import { ssoErrorMessage, workeasy360StartUrl } from '@/lib/sso';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import { useHydrated } from '@/hooks/use-hydrated';
import { useAuthMethods } from '@/hooks/use-auth-methods';
import { useRegistrationEnabled } from '@/hooks/use-registration-enabled';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/states';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BrandLockup } from '@/components/brand/logo';

/** Where a signed-out visitor's help centre lives, when this deployment has one. */
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$/;

/**
 * The help centre is per organization, and nobody has signed in yet, so the slug has
 * to come from somewhere outside the session: `?org=` on the sign-in URL, or a
 * deployment-wide default. Anything that is not a plausible slug is discarded rather
 * than interpolated into a path.
 */
function portalSlug(fromQuery: string | null): string | null {
  const candidate = (fromQuery ?? process.env.NEXT_PUBLIC_PORTAL_SLUG ?? '').trim().toLowerCase();
  return SLUG_PATTERN.test(candidate) ? candidate : null;
}

/** The address last signed in with on this browser, when "Remember me" was ticked. */
const REMEMBERED_EMAIL_KEY = 'workeasy.remembered-email';

function readRememberedEmail(): string {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
  } catch {
    // Private windows and blocked site data both throw here.
    return '';
  }
}

type OrganizationChoice = { slug: string; name: string };

/** Where a sign-in lands when nothing asked for a particular page. */
const DEFAULT_DESTINATION = '/tickets';

/**
 * A one-screen sign-in: email and password only, no organization address up front. The
 * same address can be a distinct account in more than one organization — the server
 * checks the password against every one of them, and only asks which organization to
 * enter when more than one actually matched.
 */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Where an expired session or a deep link was heading before sign-in interrupted it.
  const requestedNext = searchParams.get('next');
  const destination = safeReturnPath(requestedNext, DEFAULT_DESTINATION);
  // Why a Workeasy360 sign-in did not complete (a fixed set of codes; anything else reads as "refused").
  const ssoError = ssoErrorMessage(searchParams.get('sso_error'));
  // A password-era session was refused because sign-in is Workeasy360-only now.
  const signInRequired = searchParams.get('signin') === 'workeasy360';
  const { methods, isLoading: methodsLoading } = useAuthMethods();
  const setSession = useAuthStore((state) => state.setSession);
  const status = useAuthStore((state) => state.status);
  const hydrated = useHydrated();
  const registrationEnabled = useRegistrationEnabled();

  const [organizations, setOrganizations] = useState<OrganizationChoice[] | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [chooseError, setChooseError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);

  const slug = portalSlug(searchParams.get('org'));

  const {
    register,
    handleSubmit,
    getValues,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace(destination);
    }
  }, [status, router, destination]);

  // Pre-fill from the last successful sign-in on this browser. Read in an effect
  // rather than as a default value: localStorage does not exist on the server, and a
  // value read during render would not match the server-rendered markup.
  useEffect(() => {
    const saved = readRememberedEmail();
    if (!saved) return;
    setValue('email', saved);
    setRemember(true);
  }, [setValue]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await authService.login(values);
      try {
        if (remember) window.localStorage.setItem(REMEMBERED_EMAIL_KEY, values.email);
        else window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      } catch {
        // Not being able to remember the address is not a reason to fail the sign-in.
      }
      if (result.status === 'choose_organization') {
        setOrganizations(result.organizations);
        return;
      }
      setSession(result.user, result.accessToken);
      router.replace(destination);
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Unable to sign in. Please try again.';
      setError('root', { message });
    }
  });

  const chooseOrganization = async (slug: string) => {
    setChoosing(true);
    setChooseError(null);
    try {
      const { email, password } = getValues();
      const result = await authService.login({ email, password, organizationSlug: slug });
      if (result.status === 'choose_organization') {
        // Can only happen if the password changed between the two requests.
        throw new ApiError('INVALID_CREDENTIALS', 'Incorrect email address or password', 401);
      }
      setSession(result.user, result.accessToken);
      router.replace(destination);
    } catch (error) {
      setChooseError(
        error instanceof ApiError ? error.message : 'Unable to sign in. Please try again.',
      );
    } finally {
      setChoosing(false);
    }
  };

  if (organizations) {
    return (
      <Card>
        <CardHeader>
          <CardTitle as="h1">Choose an organization</CardTitle>
          <CardDescription>
            Your email address is used to sign in to more than one organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
            {organizations.map((org) => (
              <li key={org.slug}>
                <button
                  type="button"
                  disabled={choosing}
                  onClick={() => chooseOrganization(org.slug)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-base transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                >
                  <span>
                    <span className="block font-medium">{org.name}</span>
                    <span className="block text-xs text-muted-foreground">{org.slug}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>

          {chooseError ? (
            <p
              role="alert"
              className="mt-4 rounded-md bg-error-soft px-3 py-2 text-base text-error-text"
            >
              {chooseError}
            </p>
          ) : null}

          <Button
            type="button"
            variant="outline"
            className="mt-4 w-full"
            onClick={() => {
              setOrganizations(null);
              setChooseError(null);
            }}
          >
            Back
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Never auto-started: Workeasy360 sign-in is a choice the person makes, by clicking.
  const workeasy360Button = methods.workeasy360 ? (
    <Button
      asChild
      variant={methods.password ? 'outline' : 'default'}
      size="lg"
      className="w-full"
    >
      <a href={workeasy360StartUrl({ next: destination === DEFAULT_DESTINATION ? null : destination })}>
        Continue with WorkEasy360 Account
      </a>
    </Button>
  ) : null;

  const tiles =
    slug || registrationEnabled ? (
      <div className="c-auth-tiles mt-3">
        {slug ? (
          <Link href={`/help/${slug}/submit`} className="c-auth-tile" data-tone="green">
            <LifeBuoy aria-hidden />
            <span className="c-auth-tile-title">Raise a Ticket</span>
            <span className="c-auth-tile-text">Get support quickly</span>
          </Link>
        ) : null}
        {slug ? (
          <Link href={`/help/${slug}`} className="c-auth-tile" data-tone="blue">
            <BookOpen aria-hidden />
            <span className="c-auth-tile-title">Help Center</span>
            <span className="c-auth-tile-text">Find answers instantly</span>
          </Link>
        ) : null}
        {registrationEnabled ? (
          <Link href="/register" className="c-auth-tile" data-tone="purple">
            <UserPlus aria-hidden />
            <span className="c-auth-tile-title">Join as Agent</span>
            <span className="c-auth-tile-text">Create your workspace</span>
          </Link>
        ) : null}
      </div>
    ) : null;

  const passwordForm = (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <Field label="Email Address" htmlFor="email" error={errors.email?.message} required>
        <span className="c-field-icon">
          <Mail aria-hidden />
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="Enter your email"
            {...register('email')}
          />
        </span>
      </Field>

      <Field label="Password" htmlFor="password" error={errors.password?.message} required>
        <span className="c-field-icon">
          <Lock aria-hidden />
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden />
            ) : (
              <Eye className="h-4 w-4" aria-hidden />
            )}
          </button>
        </span>
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-base text-body">
          <input
            type="checkbox"
            className="c-check-input"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          {/*
            The login endpoint takes no "remember me" flag, so this cannot lengthen a
            session — it only brings the address back on this browser. The label says
            what it actually does rather than implying a longer sign-in.
          */}
          Remember my email
        </label>
        <Link href="/forgot-password" className="text-base text-link hover:underline">
          Forgot Password?
        </Link>
      </div>

      {errors.root ? (
        <p role="alert" className="rounded-md bg-error-soft px-3 py-2 text-base text-error-text">
          {errors.root.message}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" loading={isSubmitting} disabled={!hydrated}>
        <LogIn className="h-4 w-4" aria-hidden />
        Log In to Helpdesk
      </Button>
    </form>
  );

  return (
    <div className="c-auth-card">
      <div className="mb-5 grid justify-items-center gap-4">
        <BrandLockup align="center" />
        <div className="grid gap-1">
          <h1 className="c-auth-title">Helpdesk Login</h1>
          <p className="c-auth-sub">
            {methods.password
              ? 'Access your support workspace and manage customer requests.'
              : 'Agents sign in with their WorkEasy360 account.'}
          </p>
        </div>
      </div>

      {signInRequired ? (
        <p role="status" className="mb-4 rounded-md bg-muted px-3 py-2 text-base">
          Your Easy Help Desk account now signs in with Workeasy360. Continue with Workeasy360
          below. If your account is not linked to your Workeasy360 account yet, your
          administrator links it for you.
        </p>
      ) : null}
      {ssoError ? (
        <p role="alert" className="mb-4 rounded-md bg-error-soft px-3 py-2 text-base text-error-text">
          {ssoError}
        </p>
      ) : null}

      {methodsLoading ? <LoadingState /> : null}

      {!methodsLoading && !methods.password && !methods.workeasy360 ? (
        <p role="alert" className="rounded-md bg-muted px-3 py-2 text-base">
          Sign-in is not available on this deployment. Contact your administrator.
        </p>
      ) : null}

      {!methodsLoading && methods.password ? (
        <>
          {passwordForm}
          {workeasy360Button || tiles ? (
            <>
              <p className="c-or my-5">OR</p>
              {workeasy360Button}
              {tiles}
            </>
          ) : null}
        </>
      ) : null}

      {!methodsLoading && !methods.password ? (
        <>
          {workeasy360Button}
          {tiles}
        </>
      ) : null}
    </div>
  );
}
