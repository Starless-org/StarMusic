import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { type FriendsAction, type FriendsView, friends } from "../lib/friends";
import type { StringKey } from "../lib/i18n";
import { explain, grantConsent, revokeConsent } from "../lib/spotify";
import { ConsentDialog } from "./ConsentDialog";
import { Toggle } from "./Toggle";

const BUTTON =
  "shrink-0 rounded-pill bg-white/10 px-3 py-1.5 text-[12px] font-semibold transition-colors duration-200 hover:bg-white/16 disabled:opacity-50";

/**
 * Friends, phase 2 of `docs/plans/friends.md`: permission, requests, blocking
 * and deletion. **A plain list on purpose**, and only in development builds: the
 * constellation is phase 3, and it keeps a list like this one beside it.
 */
export function FriendsSection({ t }: { t: Record<StringKey, string> }) {
  const [view, setView] = useState<FriendsView | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [who, setWho] = useState("");

  const run = useCallback(async (work: () => Promise<FriendsView>) => {
    setBusy(true);
    setFailure(null);
    try {
      setView(await work());
      return true;
    } catch (error) {
      setFailure(explain(error));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  const act = (action: FriendsAction) => run(() => friends(action));

  useEffect(() => {
    void run(() => friends({ kind: "overview" }));
  }, [run]);

  const closeDialog = useCallback(() => setAsking(false), []);
  const button = (label: string, action: FriendsAction) => (
    <button type="button" className={BUTTON} disabled={busy} onClick={() => void act(action)}>
      {label}
    </button>
  );

  return (
    <div className="mt-5">
      <h3 className="flex items-center gap-2 px-1 text-[13px] font-semibold">
        {t.friendsTitle}
        {busy && <Loader2 className="size-3.5 animate-spin text-ink-muted" />}
      </h3>
      <p className="mt-0.5 mb-2.5 px-1 text-[12px] text-ink-muted">{t.friendsDevHint}</p>
      <div className="flex flex-col gap-3 rounded-card border border-white/8 bg-white/4 p-4 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <span>{t.consentFriends}</span>
          <Toggle
            label={t.consentFriends}
            checked={view?.enabled ?? false}
            disabled={busy}
            onChange={(on) => {
              if (on) {
                setAsking(true);
                return;
              }
              void run(async () => {
                await revokeConsent("friends");
                return friends({ kind: "overview" });
              });
            }}
          />
        </div>

        {view?.enabled && !view.setUp && !busy && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">{t.friendsSetUpHint}</span>
            {button(t.friendsSetUp, { kind: "set_up" })}
          </div>
        )}

        {view?.enabled && view.setUp && (
          <>
            <p className="select-text break-all text-[12px] text-ink-muted">
              {t.friendsYourLink} https://open.spotify.com/user/{view.username}
            </p>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void act({ kind: "add", who }).then((sent) => {
                  if (sent) setWho("");
                });
              }}
            >
              <input
                value={who}
                onChange={(event) => setWho(event.target.value)}
                placeholder={t.friendsAddPlaceholder}
                aria-label={t.friendsAddPlaceholder}
                className="min-w-0 flex-1 rounded-pill border border-white/14 bg-white/6 px-3.5 py-1.5 text-[13px]"
              />
              <button type="submit" className={BUTTON} disabled={busy || !who.trim()}>
                {t.friendsAdd}
              </button>
              {button(t.friendsRefresh, { kind: "overview" })}
            </form>

            <List title={t.friendsIncoming} items={view.incoming} keyOf={(r) => r.id}>
              {(request) => (
                <>
                  <Name>{request.username}</Name>
                  {button(t.friendsAccept, { kind: "accept", id: request.id })}
                  {button(t.friendsReject, { kind: "reject", id: request.id })}
                  {button(t.friendsBlock, { kind: "block", username: request.username })}
                </>
              )}
            </List>
            <List title={t.friendsList} items={view.friends} keyOf={(f) => f.account}>
              {(friend) => (
                <>
                  <Name note={friend.waiting ? t.friendsWaiting : undefined}>
                    {friend.username}
                  </Name>
                  {button(t.friendsRemove, { kind: "remove", account: friend.account })}
                  {button(t.friendsBlock, { kind: "block", username: friend.username })}
                </>
              )}
            </List>
            <List title={t.friendsOutgoing} items={view.outgoing} keyOf={(name) => name}>
              {(name) => (
                <>
                  <Name>{name}</Name>
                  {button(t.friendsCancel, { kind: "cancel", username: name })}
                </>
              )}
            </List>
            <List title={t.friendsBlocked} items={view.blocked} keyOf={(name) => name}>
              {(name) => (
                <>
                  <Name>{name}</Name>
                  {button(t.friendsUnblock, { kind: "unblock", username: name })}
                </>
              )}
            </List>

            {view.unverified > 0 && (
              <p className="text-[12px] text-ink-muted">
                {t.friendsUnverified} {view.unverified}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {button(t.friendsExport, { kind: "export" })}
              {deleting ? (
                <>
                  <span className="text-[12px] text-warn-ink">{t.friendsDeleteWarning}</span>
                  {button(t.friendsDeleteConfirm, { kind: "delete_account" })}
                  <button type="button" className={BUTTON} onClick={() => setDeleting(false)}>
                    {t.consentNotNow}
                  </button>
                </>
              ) : (
                <button type="button" className={BUTTON} onClick={() => setDeleting(true)}>
                  {t.friendsDelete}
                </button>
              )}
            </div>
            {view.export && (
              <textarea
                readOnly
                value={view.export}
                aria-label={t.friendsExport}
                rows={8}
                className="select-text rounded-[10px] border border-white/14 bg-white/6 p-2 font-mono text-[11px]"
              />
            )}
          </>
        )}

        {failure && (
          <p role="alert" className="text-[12px] text-warn-ink">
            {failure}
          </p>
        )}
      </div>
      <ConsentDialog
        t={t}
        integration={asking ? "friends" : null}
        onClose={closeDialog}
        onAllow={(integration) => {
          setAsking(false);
          // **One yes does it all.** The dialog already said a playlist is
          // published, so asking for a second click would be asking twice.
          void run(async () => {
            await grantConsent(integration);
            // Drawn before setting up: if that fails, the switch stays on and
            // the retry is there.
            setView(await friends({ kind: "overview" }));
            return friends({ kind: "set_up" });
          });
        }}
      />
    </div>
  );
}

function List<T>({
  title,
  items,
  keyOf,
  children,
}: {
  title: string;
  items: T[];
  keyOf: (item: T) => string;
  children: (item: T) => React.ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <h4 className="mb-1 text-[11.5px] font-semibold text-ink-muted">{title}</h4>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={keyOf(item)} className="flex items-center gap-2">
            {children(item)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Name({ children, note }: { children: string; note?: string }) {
  return (
    <span className="min-w-0 flex-1 truncate">
      {children}
      {note && <span className="ml-2 text-[12px] text-ink-muted">{note}</span>}
    </span>
  );
}
