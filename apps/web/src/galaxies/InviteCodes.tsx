// Invite codes in the HUD (AR-0099; 0009, 0096 Y6): a Detail view of the Bridge where the
// Commander creates codes for friends, copies them and revokes them, while the galaxy enrolls.
// Only the code's creator sees it. Once the galaxy closes, codes stop working and none can be made.
import { useState } from 'react';
import { ApiErrorState } from '../app/ErrorView';
import { asApiError } from '../auth/form-errors';
import { Button, ConfirmDialog, LoadingState, Notice, Panel, useToast } from '../ui';
import {
  useCreateInviteMutation,
  useInvitesQuery,
  useRevokeInviteMutation,
} from './expeditions-api';
import styles from './Galaxies.module.css';

const created = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

/** Copies text to the clipboard; false where the browser won't. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function InviteCodes({ galaxyId }: { readonly galaxyId: string }) {
  const toast = useToast();
  const { data, error, isLoading, refetch } = useInvitesQuery(galaxyId);
  const [create, creating] = useCreateInviteMutation();
  const [revoke, revoking] = useRevokeInviteMutation();
  const [revokingCode, setRevokingCode] = useState<string | null>(null);

  async function add() {
    const result = await create(galaxyId);
    if ('error' in result) {
      toast({ tone: 'danger', title: asApiError(result.error).message });
      void refetch();
      return;
    }
    toast({ tone: 'success', title: `New invite code ${result.data.invite.code}.` });
  }

  async function copy(code: string) {
    toast(
      (await copyText(code))
        ? { tone: 'success', title: `Copied ${code}.` }
        : { tone: 'warning', title: `Your browser won't copy it here. The code is ${code}.` },
    );
  }

  async function confirmRevoke() {
    if (revokingCode === null) return;
    const code = revokingCode;
    const result = await revoke({ galaxyId, code });
    setRevokingCode(null);
    toast(
      'error' in result
        ? { tone: 'danger', title: asApiError(result.error).message }
        : { tone: 'success', title: `Revoked ${code}. It no longer works.` },
    );
  }

  return (
    <Panel title="Invite codes">
      {isLoading ? (
        <LoadingState label="Loading your invite codes…" />
      ) : error !== undefined ? (
        <ApiErrorState error={error} onRetry={() => void refetch()} />
      ) : data === undefined ? null : data.status === 'closed' ? (
        <Notice tone="info" title="This galaxy is closed to new Commanders.">
          <p>Invite codes no longer work here, and no new ones can be made.</p>
        </Notice>
      ) : (
        <>
          <p>
            Share a code so a friend&apos;s expedition wakes in this galaxy. A code works until the
            galaxy closes or you revoke it. You hold {data.invites.length} of {data.cap}.
          </p>
          {data.invites.length > 0 && (
            <ul className={styles.codeList} aria-label="Your invite codes">
              {data.invites.map((invite) => (
                <li key={invite.code}>
                  <span className={styles.code}>{invite.code}</span>
                  <span className={styles.muted}>made {created.format(invite.createdAt)}</span>
                  <Button aria-label={`Copy ${invite.code}`} onClick={() => void copy(invite.code)}>
                    Copy
                  </Button>
                  <Button
                    variant="danger"
                    aria-label={`Revoke ${invite.code}`}
                    onClick={() => setRevokingCode(invite.code)}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Button
            variant="primary"
            busy={creating.isLoading}
            busyLabel="Making a code…"
            disabled={data.invites.length >= data.cap}
            onClick={() => void add()}
          >
            Create a code
          </Button>
          {data.invites.length >= data.cap && (
            <p className={styles.muted}>Revoke a code to make another.</p>
          )}
        </>
      )}
      <ConfirmDialog
        open={revokingCode !== null}
        title="Revoke this invite code?"
        confirmLabel="Revoke"
        danger
        busy={revoking.isLoading}
        onConfirm={() => void confirmRevoke()}
        onCancel={() => setRevokingCode(null)}
      >
        <p>
          <span className={styles.code}>{revokingCode}</span> will stop working at once, for anyone
          you shared it with.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}
