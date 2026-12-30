// The HUD (AR-0056, 0045): one frame for the whole game. Panels and map levels are added as the
// civilization grows; nothing is swapped out. It loads the Commander view for the galaxy in the
// route and shows:
// - a top bar: the Commander, the galaxy, the game date and real time (both counting on server
//   time), and the milestone (a placeholder until E11);
// - the panel list ("Panels"), the main area at one Command Depth (AR-0381, 0119), and the event
//   feed, topped by the "while you were away" report when there is one (AR-0098, ./report.ts).
//   A galaxy opens at the Overview (every panel's card and the attention list); a panel opens
//   at its Focus; a panel's Detail views go one depth further. A trail leads back up.
// Panels show by interface stage and unlocks (AR-0057, ./interface.ts); new ones are announced once.
// The view refreshes on a timer, on focus and when a timer ends (AR-0058, ../galaxy/view-refresh.ts);
// a failed refresh keeps the last view on screen and says so in the top bar.
// Keyboard: 1–9 open the panels in order, 0 goes to the Overview, ? lists the shortcuts. The web app never runs the sim to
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
import { AccountMenu } from '../frame/AccountMenu';
import { selectFeed } from '../galaxy/feed';
import { useCommanderViewQuery, type LoadedView } from '../galaxy/view-api';
import { useViewRefresh, type ViewRefresh } from '../galaxy/view-refresh';
import { MilestoneEventModal } from '../milestones/MilestoneEventModal';
import { currentMilestoneName } from '../milestones/MilestonesPanel';
import { Button, Dialog, LoadingState, Notice, Panel, type PanelCues } from '../ui';
import { EventList, GameDateDisplay, TimerDoneContext, type EventItem } from '../widgets';
import { eventText } from './event-text';
import { useHudInterface, type Announcement } from './interface';
import { reportLines, useReport, type Report } from './report';
import {
  panelById,
  STAGES,
  TONE_ORDER,
  type AttentionItem,
  type DetailDefinition,
  type PanelContext,
  type PanelDefinition,
} from './panels';
import styles from './Hud.module.css';

/** The HUD at a Command Depth: the Overview, a panel's Focus, or one of its Detail views. */
export function hudPath(galaxyId: string, panelId?: string, detailId?: string): string {
  const base = PATHS.galaxy(galaxyId);
  if (panelId === undefined) return base;
  return detailId === undefined ? `${base}/${panelId}` : `${base}/${panelId}/${detailId}`;
}

export type CommandDepth = 'overview' | 'focus' | 'detail';

/** How the trail names each depth: its number (one is the broadest) and name. */
const DEPTH_LABELS: Readonly<Record<CommandDepth, string>> = {
  overview: 'Depth 1 · Overview',
  focus: 'Depth 2 · Focus',
  detail: 'Depth 3 · Detail',
};

export function HudPage() {
  const { galaxyId = '', panelId, detailId } = useParams();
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
  return (
    <Hud
      galaxyId={galaxyId}
      panelId={panelId}
      detailId={detailId}
      loaded={data}
      refetch={refetch}
    />
  );
}

function Titled({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  usePageTitle(title);
  return children;
}

function Hud({
  galaxyId,
  panelId,
  detailId,
  loaded,
  refetch,
}: {
  readonly galaxyId: string;
  readonly panelId: string | undefined;
  readonly detailId: string | undefined;
  readonly loaded: LoadedView;
  readonly refetch: Parameters<typeof useViewRefresh>[0];
}) {
  const navigate = useNavigate();
  const refresh = useViewRefresh(refetch);
  const [helpOpen, setHelpOpen] = useState(false);
  const ui = useHudInterface(galaxyId, loaded);
  const report = useReport(galaxyId, loaded);
  const visible = ui.panels;
  const depth: CommandDepth =
    panelId === undefined ? 'overview' : detailId === undefined ? 'focus' : 'detail';
  const panel = panelId === undefined ? undefined : panelById(panelId, visible);
  const locked = panelId !== undefined && panel === undefined && panelById(panelId) !== undefined;
  const detail =
    detailId === undefined ? undefined : panel?.details?.find((d) => d.id === detailId);
  const context: PanelContext = { galaxyId, loaded };
  const here =
    depth === 'overview'
      ? 'Overview'
      : panel === undefined
        ? locked
          ? 'Locked panel'
          : 'Panel not found'
        : depth === 'focus'
          ? panel.name
          : detail === undefined
            ? 'Detail view not found'
            : detail.name;
  usePageTitle(
    `${depth === 'detail' && panel !== undefined ? `${here} · ${panel.name}` : here} · Galaxy`,
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || typingIn(event.target)) return;
      if (event.key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (event.key === '0') {
        event.preventDefault();
        void navigate(hudPath(galaxyId));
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
            <li>
              <Link
                to={hudPath(galaxyId)}
                className={
                  depth === 'overview' ? `${styles.navLink} ${styles.active}` : styles.navLink
                }
                aria-current={depth === 'overview' ? 'page' : undefined}
                aria-keyshortcuts="0"
              >
                <span>Overview</span>
                <kbd className={styles.key} aria-hidden="true">
                  0
                </kbd>
              </Link>
            </li>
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
        <main className={`${styles.main} ${styles[depth]}`} aria-label={here} data-depth={depth}>
          <Trail galaxyId={galaxyId} depth={depth} panel={panel} here={here} />
          {depth === 'overview' ? (
            <Overview panels={visible} context={context} />
          ) : locked ? (
            <Notice tone="warning" title="This panel isn't unlocked yet.">
              <p>
                <Link to={hudPath(galaxyId)}>Go to the Overview</Link>
              </p>
            </Notice>
          ) : panel === undefined ? (
            <Notice tone="warning" title="There's no such panel.">
              <p>
                <Link to={hudPath(galaxyId)}>Go to the Overview</Link>
              </p>
            </Notice>
          ) : depth === 'focus' ? (
            <div className={styles.depthStack}>
              <DetailLinks galaxyId={galaxyId} panel={panel} />
              {panel.render(context)}
            </div>
          ) : detail === undefined ? (
            <Notice tone="warning" title="There's no such detail view.">
              <p>
                <Link to={hudPath(galaxyId, panel.id)}>Go to the {panel.name}</Link>
              </p>
            </Notice>
          ) : (
            <div className={styles.depthStack}>{detail.render(context)}</div>
          )}
        </main>
        <Feed galaxyId={galaxyId} report={report} />
        <UnlockNotice announcement={helpOpen ? null : ui.announcement} onClose={ui.acknowledge} />
        <MilestoneEventModal
          galaxyId={galaxyId}
          loaded={loaded}
          suppressed={helpOpen || ui.announcement !== null}
        />
        <Dialog open={helpOpen} title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}>
          <dl className={styles.shortcuts}>
            <div>
              <dt>
                <kbd>0</kbd>
              </dt>
              <dd>Go to the Overview</dd>
            </div>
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

/** Where the Commander is: Overview › panel › Detail view, each a link back up. */
function Trail({
  galaxyId,
  depth,
  panel,
  here,
}: {
  readonly galaxyId: string;
  readonly depth: CommandDepth;
  readonly panel: PanelDefinition | undefined;
  readonly here: string;
}) {
  const steps: { label: string; to: string | null }[] = [
    { label: 'Overview', to: depth === 'overview' ? null : hudPath(galaxyId) },
  ];
  if (depth === 'detail' && panel !== undefined) {
    steps.push({ label: panel.name, to: hudPath(galaxyId, panel.id) });
  }
  if (depth !== 'overview') steps.push({ label: here, to: null });
  return (
    <nav className={styles.trail} aria-label="Trail">
      <ol>
        {steps.map((step) => (
          <li key={step.label}>
            {step.to === null ? (
              <span aria-current="page">{step.label}</span>
            ) : (
              <Link to={step.to}>{step.label}</Link>
            )}
          </li>
        ))}
      </ol>
      <span className={styles.depthName}>{DEPTH_LABELS[depth]}</span>
    </nav>
  );
}

/** At a panel's Focus: the Detail views it opens. */
function DetailLinks({
  galaxyId,
  panel,
}: {
  readonly galaxyId: string;
  readonly panel: PanelDefinition;
}) {
  const details: readonly DetailDefinition[] = panel.details ?? [];
  if (details.length === 0) return null;
  return (
    <nav className={styles.detailLinks} aria-label="Detail views">
      <ul>
        {details.map((d) => (
          <li key={d.id}>
            <Link to={hudPath(galaxyId, panel.id, d.id)}>{d.name}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The Overview: anything needing attention first, from every panel, then each panel's card with
 * its headline and shortcut. Urgent items surface here even when they're handled deeper (0119).
 */
function Overview({
  panels,
  context,
}: {
  readonly panels: readonly PanelDefinition[];
  readonly context: PanelContext;
}) {
  const cards = panels.map((panel, i) => ({
    panel,
    key: i < 9 ? String(i + 1) : null,
    ...summary(panel, context),
  }));
  const attention = cards
    .flatMap(({ panel, attention: items }) => items.map((item) => ({ panel, item })))
    .sort((a, b) => TONE_ORDER[a.item.tone] - TONE_ORDER[b.item.tone]);
  return (
    <div className={styles.depthStack}>
      <Panel title="Needs attention" variant="framed">
        {attention.length === 0 ? (
          <p className={styles.quiet}>Nothing needs your attention.</p>
        ) : (
          <ul className={styles.attention}>
            {attention.map(({ panel, item }) => (
              <li key={`${panel.id}-${item.id}`} className={styles[item.tone]}>
                <span>{item.text}</span>
                <Link to={hudPath(context.galaxyId, panel.id, item.detail)}>
                  {item.detail === undefined
                    ? `Open the ${panel.name}`
                    : `Open ${panel.details?.find((d) => d.id === item.detail)?.name ?? panel.name}`}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <ul className={styles.cards} aria-label="Panels at a glance">
        {cards.map(({ panel, key, headline }) => (
          <li key={panel.id}>
            <Panel title={panel.name}>
              <p className={styles.headline}>{headline}</p>
              <Link to={hudPath(context.galaxyId, panel.id)} aria-keyshortcuts={key ?? undefined}>
                Open the {panel.name}
              </Link>
              {key !== null && (
                <kbd className={styles.key} aria-hidden="true">
                  {key}
                </kbd>
              )}
            </Panel>
          </li>
        ))}
      </ul>
    </div>
  );
}

function summary(
  panel: PanelDefinition,
  context: PanelContext,
): { headline: ReactNode; attention: readonly AttentionItem[] } {
  const overview = panel.overview?.(context);
  return { headline: overview?.headline ?? panel.intro, attention: overview?.attention ?? [] };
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
          <dd>{currentMilestoneName(loaded)}</dd>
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
      <AccountMenu />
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

function Feed({ galaxyId, report }: { readonly galaxyId: string; readonly report: Report }) {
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
      <AwayReport report={report} />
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

/** What resolved since the last visit (AR-0098): grouped by kind, capped, dismissable. */
function AwayReport({ report }: { readonly report: Report }) {
  if (report.events.length === 0) return null;
  const { lines, more } = reportLines(report.events);
  return (
    <Notice
      tone="info"
      title="While you were away"
      className={styles.report}
      onDismiss={report.dismiss}
    >
      <ul className={styles.reportLines} aria-label="While you were away">
        {lines.map((line) => (
          <li key={line.kind} data-kind={line.kind}>
            {line.text}
            {line.count > 1 && <span className={styles.reportCount}> ×{line.count}</span>}
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className={styles.reportMore}>
          <a href="#hud-feed-title">{more} more in the feed</a>
        </p>
      )}
    </Notice>
  );
}

/** Something new unlocks (0122): the unlock notice opens with its own cue. */
const UNLOCK_CUES: PanelCues = { open: 'progress-unlock', close: 'ui-panel-close' };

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
    <Dialog
      open={announcement !== null}
      title={title}
      closeLabel="Continue"
      cues={UNLOCK_CUES}
      onClose={onClose}
    >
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
