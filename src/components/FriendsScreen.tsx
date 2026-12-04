import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  type Friend,
  type FriendsAction,
  type FriendsLive,
  type FriendsView,
  friends,
  onFriendsLive,
  QUIET,
} from "../lib/friends";
import type { StringKey } from "../lib/i18n";
import { explain, grantConsent } from "../lib/spotify";
import { ConsentDialog } from "./ConsentDialog";
import { FriendsSky } from "./FriendsSky";

const PILL =
  "shrink-0 rounded-pill bg-white/10 px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors duration-200 hover:bg-white/16 disabled:opacity-50";
const PRIMARY =
  "shrink-0 rounded-pill bg-accent px-4 py-2 text-[13px] font-semibold text-on-accent transition-[filter] duration-200 hover:brightness-110 disabled:opacity-50";
const CARD = "surface-card rounded-card border border-white/8 px-4 py-3";

/**
 * Friends' own place (`docs/plans/friends.md`, phase 3), in development builds
 * only. The sky and its list say the same things; what is rarely needed
 * —sent requests, blocked names, export and deletion— stays in Settings.
 */
export function FriendsScreen({ t }: { t: Record<StringKey, string> }) {
  const [view, setView] = useState<FriendsView | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [asking, setAsking] = useState(false);
  const [asList, setAsList] = useState(false);
  const [adding, setAdding] = useState(false);
  const [sent, setSent] = useState(false);
  const [live, setLive] = useState<FriendsLive>(QUIET);
  const [offline, setOffline] = useState(false);

  const run = useCallback(async (work: () => Promise<FriendsView>) => {
    setBusy(true);
    setFailure(null);
    try {
      const next = await work();
      setView(next);
      setLive(next.live);
      return true;
    } catch (error) {
      setFailure(error);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  const act = (action: FriendsAction) => run(() => friends(action));

  useEffect(() => {
    void run(() => friends({ kind: "overview" }));
  }, [run]);

  useEffect(() => {
    const stop = onFriendsLive(setLive);
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  const closeDialog = useCallback(() => setAsking(false), []);
  const button = (label: string, action: FriendsAction, after?: () => void) => (
    <button
      type="button"
      className={PILL}
      disabled={busy}
      onClick={() => {
        after?.();
        void act(action);
      }}
    >
      {label}
    </button>
  );
  // A service that lost the account says it does not know it; registering again
  // is what fixes that, and asking for the state again is not.
  const retry: FriendsAction = {
    kind:
      failure === "friends_unauthorized" || (view?.enabled && !view.setUp) ? "set_up" : "overview",
  };

  const list = view?.friends ?? [];
  const ready = Boolean(view?.enabled && view.setUp);
  const hidden = Boolean(view?.hidden);
  const listening = list.filter((friend) => live.songs[friend.account]).length;

  // Connecting takes a moment: only a connection that stays down is news.
  const down = ready && !live.connected;
  useEffect(() => {
    if (!down) return setOffline(false);
    const timer = setTimeout(() => setOffline(true), 4000);
    return () => clearTimeout(timer);
  }, [down]);

  const actions = (friend: Friend, close?: () => void) => (
    <>
      {button(friend.pinned ? t.friendsUnpin : t.friendsPin, {
        kind: "pin",
        account: friend.account,
        on: !friend.pinned,
      })}
      {button(t.friendsRemove, { kind: "remove", account: friend.account }, close)}
      {button(t.friendsBlock, { kind: "block", username: friend.username }, close)}
    </>
  );
  const note = (friend: Friend) => {
    if (friend.waiting) return t.friendsWaiting;
    const song = live.songs[friend.account];
    if (!song) return t.friendsNoActivity;
    return [song.title, song.artist].filter(Boolean).join(" · ");
  };

  const addForm = (
    <AddForm
      t={t}
      busy={busy}
      onAdd={async (who) => {
        setSent(false);
        const done = await act({ kind: "add", who });
        if (done) {
          setSent(true);
          setAdding(false);
        }
        return done;
      }}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto flex items-center gap-2.5 text-[30px] leading-tight font-semibold tracking-tight">
          {t.friendsTitle}
          {busy && <Loader2 className="size-4 animate-spin text-ink-muted" />}
        </h1>
        {ready && list.length > 0 && (
          <>
            <span className="tabular text-[13px] text-ink-muted">
              {t.friendsCount} {list.length}
              {listening > 0 && ` · ${t.friendsListeningCount} ${listening}`}
            </span>
            <fieldset aria-label={t.friendsView} className="flex gap-1">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={asList === value}
                  onClick={() => setAsList(value)}
                  className={asList === value ? `${PILL} !bg-ink text-ground` : PILL}
                >
                  {value ? t.friendsListView : t.friendsSky}
                </button>
              ))}
            </fieldset>
            <button
              type="button"
              className={PILL}
              aria-expanded={adding}
              onClick={() => setAdding((open) => !open)}
            >
              {t.friendsAddFriend}
            </button>
          </>
        )}
        {ready && (
          <button
            type="button"
            className={hidden ? `${PILL} !bg-ink text-ground` : PILL}
            aria-pressed={hidden}
            onClick={() => {
              // Shown at once and never disabled: hiding does not wait for the
              // service, and Rust has already applied it if the rest fails.
              setView((now) => now && { ...now, hidden: !hidden });
              void act({ kind: "hide", on: !hidden });
            }}
          >
            {t.friendsHide}
          </button>
        )}
        {ready && button(t.friendsRefresh, { kind: "overview" })}
      </header>

      {failure !== null && (
        <div role="alert" className={`${CARD} flex items-center gap-3 text-[13px] text-warn-ink`}>
          <span className="flex-1">{explain(failure)}</span>
          {button(t.friendsSetUp, retry)}
        </div>
      )}
      {ready && (hidden || offline) && (
        <p role="status" className="text-[12.5px] text-ink-muted">
          {hidden ? t.friendsHiddenNote : t.friendsOffline}
        </p>
      )}
      {sent && (
        <p role="status" className="text-[12.5px] text-ink-muted">
          {t.friendsAskSent}
        </p>
      )}
      {ready && adding && <div className={CARD}>{addForm}</div>}

      {view && view.incoming.length > 0 && (
        <section className={`${CARD} flex max-h-32 shrink-0 flex-col gap-2 overflow-y-auto`}>
          <h2 className="text-[11.5px] font-semibold text-ink-muted">{t.friendsIncoming}</h2>
          {view.incoming.map((request) => (
            <div key={request.id} className="flex items-center gap-2 text-[13px]">
              <span className="min-w-0 flex-1 truncate">{request.username}</span>
              {button(t.friendsAccept, { kind: "accept", id: request.id })}
              {button(t.friendsReject, { kind: "reject", id: request.id })}
              {button(t.friendsBlock, { kind: "block", username: request.username })}
            </div>
          ))}
        </section>
      )}

      {view && !view.enabled && (
        <FriendsSky t={t} friends={[]}>
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => setAsking(true)}>
            {t.friendsEnable}
          </button>
        </FriendsSky>
      )}

      {view?.enabled && !view.setUp && failure === null && !busy && (
        <div className={`${CARD} flex items-center gap-3 text-[13px]`}>
          <span className="flex-1 text-ink-muted">{t.friendsSetUpHint}</span>
          {button(t.friendsSetUp, retry)}
        </div>
      )}

      {ready && list.length === 0 && (
        <FriendsSky t={t} friends={[]}>
          <div className="flex w-full max-w-[420px] flex-col gap-2 text-center">
            <h2 className="text-[16px] font-semibold">{t.friendsEmptyTitle}</h2>
            <p className="text-[13px] text-ink-muted">{t.friendsEmptyBody}</p>
            {addForm}
          </div>
        </FriendsSky>
      )}

      {ready && list.length > 0 && !asList && (
        <FriendsSky
          t={t}
          friends={list}
          songs={live.songs}
          hidden={hidden}
          card={(friend, close) => (
            <>
              <h2 className="truncate text-[15px] font-semibold">{friend.username}</h2>
              <p className="text-[12.5px] text-ink-muted">{note(friend)}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">{actions(friend, close)}</div>
            </>
          )}
        />
      )}

      {ready && list.length > 0 && asList && (
        <ul className={`${CARD} min-h-0 flex-1 divide-y divide-white/8 overflow-y-auto`}>
          {[...list]
            .sort((a, b) => Number(b.pinned) - Number(a.pinned))
            .map((friend) => (
              <li key={friend.account} className="flex flex-wrap items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">
                    {friend.username}
                    {friend.pinned && (
                      <span className="ml-2 text-[12px] font-normal text-ink-muted">
                        {t.friendsPinned}
                      </span>
                    )}
                  </p>
                  <p className="text-[12.5px] text-ink-muted">{note(friend)}</p>
                </div>
                {actions(friend)}
              </li>
            ))}
        </ul>
      )}

      <ConsentDialog
        t={t}
        integration={asking ? "friends" : null}
        onClose={closeDialog}
        onAllow={(integration) => {
          setAsking(false);
          void run(async () => {
            await grantConsent(integration);
            // Drawn before setting up: if that fails, the retry is there.
            setView(await friends({ kind: "overview" }));
            return friends({ kind: "set_up" });
          });
        }}
      />
    </div>
  );
}

function AddForm({
  t,
  busy,
  onAdd,
}: {
  t: Record<StringKey, string>;
  busy: boolean;
  onAdd: (who: string) => Promise<boolean>;
}) {
  const [who, setWho] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void onAdd(who).then((done) => {
          if (done) setWho("");
        });
      }}
    >
      <input
        value={who}
        onChange={(event) => setWho(event.target.value)}
        placeholder={t.friendsAddPlaceholder}
        aria-label={t.friendsAddPlaceholder}
        className="min-w-0 flex-1 rounded-pill border border-white/14 bg-white/6 px-3.5 py-2 text-[13px]"
      />
      <button type="submit" className={PRIMARY} disabled={busy || !who.trim()}>
        {t.friendsAdd}
      </button>
    </form>
  );
}
