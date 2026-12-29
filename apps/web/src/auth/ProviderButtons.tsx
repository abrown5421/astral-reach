// Provider sign-in buttons (AR-0031): one per provider the API has set up, so a server without a
// client shows none. Each is a full page load to the API, which redirects to the provider and
// later back to `returnTo` (or to the age gate and Terms for a new player).
import type { SignInProvider } from '@astral-reach/sim';
import { ButtonLink } from '../ui';
import { useProvidersQuery } from './auth-api';
import styles from './AuthForm.module.css';

const PROVIDERS: readonly { readonly id: SignInProvider; readonly label: string }[] = [
  { id: 'google', label: 'Google' },
  { id: 'discord', label: 'Discord' },
];

/** The API address that starts a provider's sign-in. */
export function providerStartPath(provider: SignInProvider, returnTo: string): string {
  return `/api/auth/${provider}/start?return=${encodeURIComponent(returnTo)}`;
}

export function ProviderButtons({ returnTo }: { readonly returnTo: string }) {
  const { data } = useProvidersQuery(undefined);
  const enabled = PROVIDERS.filter((provider) => data?.[provider.id] === true);
  if (enabled.length === 0) return null;
  return (
    <div className={styles.providers}>
      <p className={styles.divider}>
        <span>or</span>
      </p>
      {enabled.map((provider) => (
        <ButtonLink
          key={provider.id}
          to={providerStartPath(provider.id, returnTo)}
          reloadDocument
          variant="secondary"
          className={styles.provider}
        >
          Continue with {provider.label}
        </ButtonLink>
      ))}
    </div>
  );
}
