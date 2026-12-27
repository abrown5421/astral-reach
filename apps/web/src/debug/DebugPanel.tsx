// The debug panel (AR-0061; 0051, CLAUDE.md "Dev tools"): where browser walks start. Development
// builds only: App.tsx imports it lazily behind `import.meta.env.DEV`, so production builds don't
// contain it (the web build checks its output, tools/check-web-bundle.mjs).
//
// Open and close it with the backquote key (`) or its corner button. It works on the galaxy in the
// address bar, or one picked from the dev galaxies:
// - Clock: the offset, server time and game date; skip 1 hour, 6 hours, 1 day, or a custom amount
//   of game or real time; reset.
// - Scenarios: list and load, then sign in as one of its Commanders.
// - Sign in as: the galaxy's known dev accounts, or any dev account ID.
// - Raw state: the galaxy state as collapsible JSON.
// - Reset: reload the galaxy from its scenario (or empty from its seed).
// - Dev actions: a form for each registered dev action, built from its schema.
import { DEV_ACTIONS, type ActionDefinition } from '@astral-reach/sim';
import { useEffect, useState, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { matchPath, useLocation, useNavigate } from 'react-router';
import { PATHS } from '../app/paths';
import { asApiError } from '../auth/form-errors';
import type { SessionState } from '../auth/session';
import { viewApi } from '../galaxy/view-api';
import { Button, ConfirmDialog, NumberField, Select, TextField } from '../ui';
import { GameDateDisplay } from '../widgets';
import { ActionForm } from './ActionForm';
import {
  useDevClockQuery,
  useDevGalaxiesQuery,
  useLazyGalaxyStateQuery,
  useLoadScenarioMutation,
  useResetClockMutation,
  useResetGalaxyMutation,
  useScenariosQuery,
  useSkipClockMutation,
  useDevSignIn,
} from './debug-api';
import { knownAccounts, rememberAccounts, useKnownAccounts } from './dev-accounts';
import { JsonTree } from './JsonTree';
import styles from './DebugPanel.module.css';

export const DEBUG_SHORTCUT = '`';

type State = { readonly session: SessionState };

function typingIn(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement)
  );
}

export function DebugPanel() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== DEBUG_SHORTCUT || event.ctrlKey || event.metaKey || event.altKey) return;
      if (typingIn(event.target)) return;
      event.preventDefault();
      setOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!open) {
    return (
      <button
        type="button"
        className={styles.toggle}
        onClick={() => setOpen(true)}
        aria-keyshortcuts={DEBUG_SHORTCUT}
      >
        Debug <kbd>`</kbd>
      </button>
    );
  }
  return (
    <aside className={styles.panel} aria-label="Debug panel">
      <header className={styles.header}>
        <h2>Debug panel</h2>
        <Button variant="ghost" onClick={() => setOpen(false)} aria-keyshortcuts={DEBUG_SHORTCUT}>
          Close
        </Button>
      </header>
      <Tools />
    </aside>
  );
}

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <details className={styles.section} open>
      <summary>{title}</summary>
      <div className={styles.sectionBody}>{children}</div>
    </details>
  );
}

function Tools() {
  const signedIn = useSelector((s: State) => s.session.status === 'signed-in');
  const location = useLocation();
  const routeGalaxy = matchPath('/galaxy/:galaxyId/*', location.pathname)?.params.galaxyId ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const galaxyId = routeGalaxy ?? picked;

  return (
    <div className={styles.tools}>
      <Section title="Scenarios">
        <ScenarioTools />
      </Section>
      <Section title="Sign in as">
        <SignInAs galaxyId={galaxyId} />
      </Section>
      {signedIn ? (
        <>
          <Section title="Galaxy">
            <GalaxyPicker routeGalaxy={routeGalaxy} galaxyId={galaxyId} onPick={setPicked} />
          </Section>
          <Section title="Clock">
            <ClockTools galaxyId={galaxyId} />
          </Section>
          {galaxyId !== null && (
            <>
              <Section title="Dev actions">
                <DevActions galaxyId={galaxyId} />
              </Section>
              <Section title="Raw state">
                <StateViewer galaxyId={galaxyId} />
              </Section>
              <Section title="Reset">
                <ResetTool galaxyId={galaxyId} />
              </Section>
            </>
          )}
        </>
      ) : (
        <p className={styles.muted}>
          Sign in (or load a scenario and sign in as one of its Commanders) for the other tools.
        </p>
      )}
    </div>
  );
}

function GalaxyPicker({
  routeGalaxy,
  galaxyId,
  onPick,
}: {
  readonly routeGalaxy: string | null;
  readonly galaxyId: string | null;
  readonly onPick: (id: string) => void;
}) {
  const { data } = useDevGalaxiesQuery(undefined);
  if (routeGalaxy !== null) return <p className={styles.mono}>{routeGalaxy}</p>;
  const galaxies = data?.galaxies ?? [];
  return (
    <Select
      label="Galaxy"
      value={galaxyId ?? ''}
      onChange={onPick}
      options={[
        { value: '', label: galaxies.length === 0 ? 'No galaxies' : 'Pick a galaxy' },
        ...galaxies.map((g) => ({
          value: g.galaxyId,
          label: `${g.galaxyId.slice(0, 15)}… ${g.scenario ?? ''} (${g.commanderCount})`,
        })),
      ]}
    />
  );
}

const PRESETS = [
  { label: '+1 hour', real: { hours: 1 } },
  { label: '+6 hours', real: { hours: 6 } },
  { label: '+1 day', real: { days: 1 } },
] as const;

const UNITS = {
  game: ['years', 'months', 'days', 'hours', 'minutes'],
  real: ['days', 'hours', 'minutes', 'seconds'],
} as const;

function formatOffset(ms: number): string {
  if (ms === 0) return 'none';
  const hours = ms / 3_600_000;
  return hours >= 24 ? `${(hours / 24).toFixed(2)} days` : `${hours.toFixed(2)} hours`;
}

function ClockTools({ galaxyId }: { readonly galaxyId: string | null }) {
  const { data, error } = useDevClockQuery(galaxyId);
  const [skip, skipping] = useSkipClockMutation();
  const [reset, resetting] = useResetClockMutation();
  const [scale, setScale] = useState<'game' | 'real'>('game');
  const [unit, setUnit] = useState<string>('hours');
  const [amount, setAmount] = useState<number | null>(null);
  const failure = error ?? skipping.error ?? resetting.error;

  return (
    <div className={styles.stack}>
      {data !== undefined && (
        <dl className={styles.facts}>
          <dt>Offset</dt>
          <dd>{formatOffset(data.offset)}</dd>
          <dt>Server time</dt>
          <dd>{new Date(data.serverTime).toLocaleString('en-US')}</dd>
          {data.galaxy !== null && (
            <>
              <dt>Game date</dt>
              <dd>
                <GameDateDisplay date={data.galaxy.gameDate} />
              </dd>
            </>
          )}
        </dl>
      )}
      <div className={styles.row}>
        {PRESETS.map((p) => (
          <Button
            key={p.label}
            onClick={() => void skip({ real: p.real })}
            disabled={skipping.isLoading}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <form
        className={styles.row}
        onSubmit={(e) => {
          e.preventDefault();
          if (amount === null || amount <= 0) return;
          void skip(scale === 'game' ? { game: { [unit]: amount } } : { real: { [unit]: amount } });
        }}
      >
        <NumberField label="Amount" value={amount} onChange={setAmount} min={0} />
        <Select
          label="Unit"
          value={unit}
          onChange={setUnit}
          options={UNITS[scale].map((u) => ({ value: u, label: u }))}
        />
        <Select
          label="Time"
          value={scale}
          onChange={(v) => {
            const next = v === 'real' ? 'real' : 'game';
            setScale(next);
            if (!(UNITS[next] as readonly string[]).includes(unit)) setUnit('hours');
          }}
          options={[
            { value: 'game', label: 'game time' },
            { value: 'real', label: 'real time' },
          ]}
        />
        <Button type="submit" disabled={amount === null || amount <= 0} busy={skipping.isLoading}>
          Skip
        </Button>
      </form>
      <Button variant="ghost" onClick={() => void reset(undefined)} busy={resetting.isLoading}>
        Reset the clock
      </Button>
      {failure !== undefined && <p className={styles.error}>{asApiError(failure).message}</p>}
    </div>
  );
}

function ScenarioTools() {
  const { data, error } = useScenariosQuery(undefined);
  const [load, loading] = useLoadScenarioMutation();
  const navigate = useNavigate();
  const [signIn] = useDevSignIn();
  const loaded = loading.data;

  return (
    <div className={styles.stack}>
      {error !== undefined && <p className={styles.error}>{asApiError(error).message}</p>}
      <ul className={styles.list}>
        {(data?.scenarios ?? []).map((s) => (
          <li key={s.name}>
            <Button
              onClick={() =>
                void load(s.name)
                  .unwrap()
                  .then((r) =>
                    rememberAccounts(
                      r.galaxyId,
                      r.commanders.map((c) => ({
                        label: c.label,
                        commanderId: c.commanderId,
                        accountId: c.accountId,
                      })),
                    ),
                  )
                  .catch(() => undefined)
              }
              disabled={s.problem !== null || loading.isLoading}
            >
              Load {s.name}
            </Button>{' '}
            <span className={styles.muted}>{s.problem ?? s.description}</span>
          </li>
        ))}
      </ul>
      {loading.error !== undefined && (
        <p className={styles.error}>{asApiError(loading.error).message}</p>
      )}
      {loaded !== undefined && (
        <div className={styles.stack} role="status">
          <p>
            Loaded {loaded.scenario} into <span className={styles.mono}>{loaded.galaxyId}</span>.
            Sign in as:
          </p>
          <div className={styles.row}>
            {loaded.commanders.map((c) => (
              <Button
                key={c.accountId}
                variant="primary"
                onClick={() =>
                  void signIn(c.accountId)
                    .then(() => navigate(PATHS.galaxy(loaded.galaxyId)))
                    .catch(() => undefined)
                }
              >
                {c.label} ({c.displayName})
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SignInAs({ galaxyId }: { readonly galaxyId: string | null }) {
  const [signIn, { isLoading, error }] = useDevSignIn();
  const [accountId, setAccountId] = useState('');
  const navigate = useNavigate();
  const known = useKnownAccounts(galaxyId);
  const go = (id: string) =>
    void signIn(id)
      .then(() => navigate(galaxyId === null ? PATHS.galaxies : PATHS.galaxy(galaxyId)))
      .catch(() => undefined);

  return (
    <div className={styles.stack}>
      {known.length > 0 && (
        <div className={styles.row}>
          {known.map((a) => (
            <Button key={a.accountId} onClick={() => go(a.accountId)} disabled={isLoading}>
              {a.label} ({a.commanderId})
            </Button>
          ))}
        </div>
      )}
      <form
        className={styles.row}
        onSubmit={(e) => {
          e.preventDefault();
          if (accountId.trim() !== '') go(accountId.trim());
        }}
      >
        <TextField label="Dev account ID" value={accountId} onChange={setAccountId} />
        <Button type="submit" busy={isLoading}>
          Sign in
        </Button>
      </form>
      {error !== undefined && <p className={styles.error}>{asApiError(error).message}</p>}
    </div>
  );
}

function StateViewer({ galaxyId }: { readonly galaxyId: string }) {
  const [fetchState, { data, error, isFetching }] = useLazyGalaxyStateQuery();
  return (
    <div className={styles.stack}>
      <Button onClick={() => void fetchState(galaxyId)} busy={isFetching}>
        {data === undefined ? 'Load the raw state' : 'Reload the raw state'}
      </Button>
      {error !== undefined && <p className={styles.error}>{asApiError(error).message}</p>}
      {data !== undefined && data.galaxyId === galaxyId && (
        <div className={styles.json}>
          <JsonTree name="state" value={data.state} open />
        </div>
      )}
    </div>
  );
}

function ResetTool({ galaxyId }: { readonly galaxyId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [reset, { isLoading, error, data }] = useResetGalaxyMutation();
  return (
    <div className={styles.stack}>
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Reset the galaxy…
      </Button>
      {error !== undefined && <p className={styles.error}>{asApiError(error).message}</p>}
      {data !== undefined && (
        <p role="status">
          Reset{' '}
          {data.scenario === null ? 'to an empty galaxy from its seed' : `from ${data.scenario}`}.
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title="Reset the galaxy?"
        confirmLabel="Reset"
        danger
        busy={isLoading}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          void reset(galaxyId)
            .unwrap()
            .then((r) => {
              const known = knownAccounts(galaxyId);
              rememberAccounts(
                galaxyId,
                r.commanders.flatMap((c) => {
                  if (c.accountId === null) return [];
                  const label =
                    known.find((k) => k.commanderId === c.commanderId)?.label ?? c.commanderId;
                  return [{ label, commanderId: c.commanderId, accountId: c.accountId }];
                }),
              );
            })
            .catch(() => undefined)
            .finally(() => setConfirming(false))
        }
      >
        <p>
          Every change in <span className={styles.mono}>{galaxyId}</span> is undone: it reloads from
          its scenario, or starts empty from its seed.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function DevActions({ galaxyId }: { readonly galaxyId: string }) {
  const commanderId = useSelector(
    (s: Parameters<ReturnType<typeof viewApi.endpoints.commanderView.select>>[0]) =>
      viewApi.endpoints.commanderView.select(galaxyId)(s).data?.view.commanderId ?? null,
  );
  const definitions = Object.values(DEV_ACTIONS.definitions) as ActionDefinition[];
  return (
    <div className={styles.stack}>
      {definitions.map((d) => (
        <ActionForm
          key={`${d.type}-${commanderId ?? ''}`}
          definition={d}
          galaxyId={galaxyId}
          commanderId={commanderId}
        />
      ))}
    </div>
  );
}
