// The HUD (AR-0056, 0045): one frame for the whole game. Panels and map levels are added as the
// civilization grows; nothing is swapped out. It loads the Commander view for the galaxy in the
// route and shows:
// - a top bar: the Commander, the galaxy, the game date and real time (both counting on server
//   time), and the milestone (a placeholder until E11);
// - the panel list ("Panels"), the selected panel, and the event feed.
// Panels show by interface stage and unlocks (AR-0057, ./interface.ts); new ones are announced once.
// The view refreshes on a timer, on focus and when a timer ends (AR-0058, ../galaxy/view-refresh.ts);
// a failed refresh keeps the last view on screen and says so in the top bar.
// Keyboard: 1–9 open the panels in order, ? lists the shortcuts. The web app never runs the sim to
// change state; it shows views and sends commands (architecture rule 3).
import { gameDateAt, GalaxyInfoPartSchema } from '@astral-reach/sim';
import { useEffect, useState, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router';
import { useProfileQuery } from '../account/profile-api';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { asApiError } from '../auth/form-errors';
import { selectFeed } from '../galaxy/feed';
import { useCommanderViewQuery, type LoadedView } from '../galaxy/view-api';
import { useViewRefresh, type ViewRefresh } from '../galaxy/view-refresh';
import { Button, Dialog, LoadingState, Notice } from '../ui';
import { EventList, GameDateDisplay, TimerDoneContext, type EventItem } from '../widgets';
import { eventText } from './event-text';
import { useHudInterface, type Announcement } from './interface';
import { panelById, STAGES, type PanelDefinition } from './panels';
import styles from './Hud.module.css';

export function hudPath(galaxyId: string, panelId?: string): string {
  return panelId === undefined ? PATHS.galaxy(galaxyId) : `${PATHS.galaxy(galaxyId)}/${panelId}`;
}

export function HudPage() {
  const { galaxyId = '', panelId } = useParams();
  const { data, error, isLoading, refetch } = useCommanderViewQuery(galaxyId);
  if (isLoading) {
    return (
      <Titled title="Galaxy">
        <LoadingState label="Loading your Commander's view…" />
      </Titled>
    );
  }
  // Once a view has loaded, a failed refresh keeps it (the top bar says so).
  if (data === undefined) {
    const e = asApiError(error);
    return (
      <Titled title="Galaxy">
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
      </Titled>
    );
  }
  return <Hud galaxyId={galaxyId} panelId={panelId} loaded={data} refetch={refetch} />;
}

function Titled({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  usePageTitle(title);
  return children;
}

function Hud({
  galaxyId,
  panelId,
  loaded,
  refetch,
}: {
  readonly galaxyId: string;
  readonly panelId: string | undefined;
  readonly loaded: LoadedView;
  readonly refetch: Parameters<typeof useViewRefresh>[0];
}) {
  const navigate = useNavigate();
  const refresh = useViewRefresh(refetch);
  const [helpOpen, setHelpOpen] = useState(false);
  const ui = useHudInterface(galaxyId, loaded);
  const visible = ui.panels;
  const panel = panelById(panelId, visible);
  const locked = panel === undefined && panelById(panelId) !== undefined;
  usePageTitle(`${panel?.name ?? (locked ? 'Locked panel' : 'Panel not found')} · Galaxy`);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || typingIn(event.target)) return;
      if (event.key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      const index = Number(event.key) - 1;
      const target = Number.isInteger(index) && index >= 0 ? visible[index] : undefined;
      if (target !== undefined) {
        event.preventDefault();
        void navigate(hudPath(galaxyId, target.id));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [galaxyId, navigate, visible]);

  return (
    <TimerDoneContext.Provider value={refresh.refreshSoon}>
      <div className={styles.hud}>
        <TopBar
          galaxyId={galaxyId}
          loaded={loaded}
          stageName={STAGES[ui.stage].name}
          refresh={refresh}
          onHelp={() => setHelpOpen(true)}
        />
        <nav className={styles.nav} aria-label="Panels">
          <ul>
            {visible.map((p, i) => (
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
          {locked ? (
            <Notice tone="warning" title="This panel isn't unlocked yet.">
              <p>
                <Link to={hudPath(galaxyId)}>Go to the Bridge</Link>
              </p>
            </Notice>
          ) : panel === undefined ? (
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
        <UnlockNotice announcement={helpOpen ? null : ui.announcement} onClose={ui.acknowledge} />
        <Dialog open={helpOpen} title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}>
          <dl className={styles.shortcuts}>
            {visible.slice(0, 9).map((p, i) => (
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
    </TimerDoneContext.Provider>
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
  stageName,
  refresh,
  onHelp,
}: {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
  readonly stageName: string;
  readonly refresh: ViewRefresh;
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
        <div>
          <dt>Interface stage</dt>
          <dd>{stageName}</dd>
        </div>
        <div>
          <dt>View</dt>
          <dd>
            <ViewStatus loaded={loaded} refresh={refresh} />
          </dd>
        </div>
      </dl>
      <Button variant="ghost" onClick={onHelp} aria-keyshortcuts="?">
        Shortcuts
      </Button>
    </header>
  );
}

const clockTime = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** When the view on screen was computed, and whether a fresh one is on its way or failing. */
function ViewStatus({
  loaded,
  refresh,
}: {
  readonly loaded: LoadedView;
  readonly refresh: ViewRefresh;
}) {
  const asOf = loaded.view.computedAt;
  // Both times read in server time: the retry is due by the browser's clock, so shift it.
  const retryAt = refresh.retryAt === null ? null : refresh.retryAt + (asOf - loaded.receivedAt);
  return (
    <span className={styles.viewStatus} aria-busy={refresh.refreshing}>
      <span>
        As of <time dateTime={new Date(asOf).toISOString()}>{clockTime.format(asOf)}</time>
      </span>
      {refresh.refreshing ? (
        <span className={styles.refreshing}>Refreshing…</span>
      ) : refresh.failing !== null ? (
        <span className={styles.refreshFailed} title={refresh.failing.message}>
          {refresh.failing.status === 429 ? 'Busy' : "Couldn't refresh"}
          {retryAt !== null && `; trying again at ${clockTime.format(retryAt)}`}
        </span>
      ) : null}
    </span>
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
      {/* The heading above already names the feed, so the empty state is plain text. */}
      {items.length === 0 ? (
        <p className={styles.feedEmpty}>Nothing has happened since you arrived.</p>
      ) : (
        <EventList label="Events" events={items} />
      )}
    </aside>
  );
}

/** The one-time notice for a newly reached interface stage or newly unlocked panels. */
function UnlockNotice({
  announcement,
  onClose,
}: {
  readonly announcement: Announcement | null;
  readonly onClose: () => void;
}) {
  const title =
    announcement === null
      ? ''
      : announcement.stage !== null
        ? `${STAGES[announcement.stage].name} stage reached`
        : announcement.panels.length === 1
          ? `New panel: ${(announcement.panels[0] as PanelDefinition).name}`
          : 'New panels';
  return (
    <Dialog open={announcement !== null} title={title} closeLabel="Continue" onClose={onClose}>
      {announcement?.stage != null && <p>{STAGES[announcement.stage].intro}</p>}
      {announcement !== null && announcement.panels.length > 0 && (
        <dl className={styles.unlocks}>
          {announcement.panels.map((p) => (
            <div key={p.id}>
              <dt>{p.name}</dt>
              <dd>{p.intro}</dd>
            </div>
          ))}
        </dl>
      )}
    </Dialog>
  );
}
