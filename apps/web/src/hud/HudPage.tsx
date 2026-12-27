// The HUD (AR-0056, 0045): one frame for the whole game. Panels and map levels are added as the
// civilization grows; nothing is swapped out. It loads the Commander view for the galaxy in the
// route and shows:
// - a top bar: the Commander, the galaxy, the game date and real time (both counting on server
//   time), and the milestone (a placeholder until E11);
// - the panel list ("Panels"), the selected panel, and the event feed.
// Keyboard: 1–9 open the panels in order, ? lists the shortcuts. The web app never runs the sim to
// change state; it shows views and sends commands (architecture rule 3).
import { gameDateAt, GalaxyInfoPartSchema } from '@astral-reach/sim';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router';
import { useProfileQuery } from '../account/profile-api';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { asApiError } from '../auth/form-errors';
import { selectFeed } from '../galaxy/feed';
import { useCommanderViewQuery, type LoadedView } from '../galaxy/view-api';
import { Button, Dialog, LoadingState, Notice } from '../ui';
import { EventList, GameDateDisplay, type EventItem } from '../widgets';
import { eventText } from './event-text';
import { PANELS, panelById } from './panels';
import styles from './Hud.module.css';

export function hudPath(galaxyId: string, panelId?: string): string {
  return panelId === undefined ? PATHS.galaxy(galaxyId) : `${PATHS.galaxy(galaxyId)}/${panelId}`;
}

export function HudPage() {
  const { galaxyId = '', panelId } = useParams();
  const { data, error, isLoading, refetch } = useCommanderViewQuery(galaxyId);
  usePageTitle(`${panelById(panelId)?.name ?? 'Panel not found'} · Galaxy`);

  if (isLoading) return <LoadingState label="Loading your Commander's view…" />;
  if (error !== undefined || data === undefined) {
    const e = asApiError(error);
    return (
      <main className={styles.message}>
        <h1>Galaxy {galaxyId}</h1>
        {e.status === 404 || e.status === 403 ? (
          <Notice tone="warning" title="You have no Commander in this galaxy." />
        ) : (
          <ApiErrorState error={error} onRetry={() => void refetch()} />
        )}
        <p>
          <Link to={PATHS.galaxies}>Back to my galaxies</Link>
        </p>
      </main>
    );
  }
  return <Hud galaxyId={galaxyId} panelId={panelId} loaded={data} />;
}

function Hud({
  galaxyId,
  panelId,
  loaded,
}: {
  readonly galaxyId: string;
  readonly panelId: string | undefined;
  readonly loaded: LoadedView;
}) {
  const navigate = useNavigate();
  const [helpOpen, setHelpOpen] = useState(false);
  const panel = panelById(panelId);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || typingIn(event.target)) return;
      if (event.key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      const index = Number(event.key) - 1;
      const target = Number.isInteger(index) && index >= 0 ? PANELS[index] : undefined;
      if (target !== undefined) {
        event.preventDefault();
        void navigate(hudPath(galaxyId, target.id));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [galaxyId, navigate]);

  return (
    <div className={styles.hud}>
      <TopBar galaxyId={galaxyId} loaded={loaded} onHelp={() => setHelpOpen(true)} />
      <nav className={styles.nav} aria-label="Panels">
        <ul>
          {PANELS.map((p, i) => (
            <li key={p.id}>
              <Link
                to={hudPath(galaxyId, p.id)}
                className={
                  p.id === panel?.id ? `${styles.navLink} ${styles.active}` : styles.navLink
                }
                aria-current={p.id === panel?.id ? 'page' : undefined}
                aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
              >
                <span>{p.name}</span>
                {i < 9 && (
                  <kbd className={styles.key} aria-hidden="true">
                    {i + 1}
                  </kbd>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main className={styles.main} aria-label={panel?.name ?? 'Panel'}>
        {panel === undefined ? (
          <Notice tone="warning" title="There's no such panel.">
            <p>
              <Link to={hudPath(galaxyId)}>Go to the Bridge</Link>
            </p>
          </Notice>
        ) : (
          panel.render({ galaxyId, loaded })
        )}
      </main>
      <Feed galaxyId={galaxyId} />
      <Dialog open={helpOpen} title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}>
        <dl className={styles.shortcuts}>
          {PANELS.slice(0, 9).map((p, i) => (
            <div key={p.id}>
              <dt>
                <kbd>{i + 1}</kbd>
              </dt>
              <dd>Open the {p.name}</dd>
            </div>
          ))}
          <div>
            <dt>
              <kbd>?</kbd>
            </dt>
            <dd>Show these shortcuts</dd>
          </div>
          <div>
            <dt>
              <kbd>Esc</kbd>
            </dt>
            <dd>Close a dialog</dd>
          </div>
        </dl>
      </Dialog>
    </div>
  );
}

/** Shortcuts never fire while the player types. */
function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Server time now: the view's `computedAt` plus the time passed since it arrived. */
function useServerNow(asOf: number, receivedAt: number, clock: () => number = Date.now): number {
  const [now, setNow] = useState(() => asOf + Math.max(0, clock() - receivedAt));
  useEffect(() => {
    const id = setInterval(() => setNow(asOf + Math.max(0, clock() - receivedAt)), 1000);
    return () => clearInterval(id);
  }, [asOf, receivedAt, clock]);
  return now;
}

const realTime = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' });

function TopBar({
  galaxyId,
  loaded,
  onHelp,
}: {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
  readonly onHelp: () => void;
}) {
  const profile = useProfileQuery(undefined);
  const now = useServerNow(loaded.view.computedAt, loaded.receivedAt);
  const galaxy = GalaxyInfoPartSchema.safeParse(loaded.view.parts['galaxy']);
  // The game date moves with server time; between views it's worked out from the galaxy's start.
  const gameDate = galaxy.success ? gameDateAt(galaxy.data.createdAt, now) : loaded.view.gameDate;
  return (
    <header className={styles.top}>
      <Link to={PATHS.galaxies} className={styles.back}>
        My galaxies
      </Link>
      <dl className={styles.status}>
        <div>
          <dt>Commander</dt>
          <dd>{profile.data?.displayName ?? '…'}</dd>
        </div>
        <div>
          <dt>Galaxy</dt>
          <dd title={galaxyId}>{shortId(galaxyId)}</dd>
        </div>
        <div>
          <dt>Game date</dt>
          <dd>
            <GameDateDisplay date={gameDate} />
          </dd>
        </div>
        <div>
          <dt>Real time</dt>
          <dd>
            <time dateTime={new Date(now).toISOString()}>{realTime.format(now)}</time>
          </dd>
        </div>
        <div>
          <dt>Milestone</dt>
          {/* Every Commander starts at milestone 1; E11 tracks the rest. */}
          <dd>Expedition</dd>
        </div>
      </dl>
      <Button variant="ghost" onClick={onHelp} aria-keyshortcuts="?">
        Shortcuts
      </Button>
    </header>
  );
}

/** `galaxy-6fd3310c…` → `6fd3310c`. */
function shortId(galaxyId: string): string {
  return galaxyId.replace(/^galaxy-/, '').slice(0, 8);
}

function Feed({ galaxyId }: { readonly galaxyId: string }) {
  const events = useSelector((state: Parameters<typeof selectFeed>[0]) =>
    selectFeed(state, galaxyId),
  );
  const items: EventItem[] = events.map((event) => ({
    id: event.id,
    kind: event.kind,
    at: event.at,
    gameDate: event.gameDate,
    ...eventText(event),
  }));
  return (
    <aside className={styles.feed} aria-labelledby="hud-feed-title">
      <h2 id="hud-feed-title" className={styles.feedTitle}>
        Events
      </h2>
      <EventList label="Events" events={items} empty="Nothing has happened since you arrived." />
    </aside>
  );
}
