"use client";

/* eslint-disable @next/next/no-img-element -- 48px listing thumbnail in the item strip */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button, buttonStyles } from "@/components/ui/Button";
import { WhoBoughtItSheet } from "@/components/listing/WhoBoughtItSheet";
import { DEAL_COPY as DEAL } from "@/constants/listings";
import { Icon } from "@/components/ui/Icon";
import { CHAT_CONFIG, CHAT_COPY as T } from "@/constants/chat";
import { usePolling } from "@/hooks/usePolling";
import { useChatRoomRealtime, usePollTiming } from "@/hooks/useRealtime";
import { cn } from "@/lib/cn";
import { formatListingPrice } from "@/lib/format";
import { deleteMessage, editMessage, makeOffer, pollRoomAction, respondToOffer, sendMessage } from "@/lib/chat/actions";
import type { ChatMessage, RoomPoll } from "@/lib/chat/types";
import { setListingStatus } from "@/lib/listings/actions";
import { ChatMoreMenu } from "@/components/safety/SafetyActions";
import { ReportSheet } from "@/components/safety/ReportSheet";
import { ResponsiveDialog } from "@/components/ui/Dialog";
import { ChatDetailsPane, type ChatPerson } from "./ChatDetailsPane";
import { MessageMenu, type MenuAction } from "./MessageMenu";
import { TextMessage } from "./TextMessage";
import { TypingBubble } from "./TypingBubble";
import { REPORT_COPY as SAFETY } from "@/constants/reports";
import { OfferCard } from "./OfferCard";
import { OfferSheet } from "./OfferSheet";

// Figma M3 / M8 (mobile, full screen) and D3 / D8 thread (desktop).
// Header (back · avatar 36 · name Label/M + sub Body/S · more) · item strip (48 thumb, title Body/S, price Price/M,
// Offer / Reserve button) · messages (padding 24/16, gap 8; out = action bubble, in = card + border, padding 10/14) ·
// composer (padding 12/16/28/16: input pill 44 + send 44 action circle).
//
// Polling (chat v1): only messages after the newest seq we have; paused when the tab is hidden;
// backs off 3s → 6s → … → 30s while idle; sending resets it. Messages appear instantly (optimistic) and are
// confirmed or marked "Not sent. Tap to retry." (same clientId, so a retry can't duplicate).
// Each poll also asks for messages changed since the previous one (serverTime): edits, deletes, offer replies.
//
// Message menu (M9 / D9): my text → Edit (first CHAT_CONFIG.editMinutes) · Copy text · Delete for everyone;
// their text → Copy text · Report. Editing (M10): "Edit message" bar above the composer, input with brand border,
// check button saves. Desktop xl+: details pane on the right (D9).

export type RoomViewProps = {
  /** I blocked the other person (for the menu's Block / Unblock label). */
  iBlockedOther: boolean;
  /** M23: I'm suspended → no composer / offers, this text instead (null = not suspended). */
  suspendedNote: string | null;
  roomId: string;
  meId: string;
  isSeller: boolean;
  other: ChatPerson;
  listing: { id: string; title: string; price: number; thumbUrl: string | null; negotiable: boolean; sellerName: string; available: boolean };
  initial: RoomPoll;
};

type Pending = { clientId: string; body: string; status: "sending" | "failed"; createdAt: string };

/** "At the bottom" for auto-scroll: within about two bubbles of it. */
const NEAR_BOTTOM_PX = 120;

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });

function dayLabel(iso: string, now: Date) {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86_400_000);
  const name = diff === 0 ? T.today : diff === 1 ? T.yesterday : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${name} ${timeFmt.format(d)}`;
}

/** Merge messages by seq (polls overlap on purpose) and keep them sorted. */
function merge(current: ChatMessage[], incoming: ChatMessage[]) {
  if (incoming.length === 0) return current;
  const bySeq = new Map(current.map((m) => [m.seq, m]));
  for (const m of incoming) bySeq.set(m.seq, m); // newer copy wins (e.g. offer status changed)
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

export function ChatRoomView({ roomId, meId, isSeller, other, listing, initial, iBlockedOther, suspendedNote }: RoomViewProps) {
  const [iBlocked, setIBlocked] = useState(iBlockedOther);
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [pending, setPending] = useState<Pending[]>([]);
  const [otherRead, setOtherRead] = useState(initial.otherLastReadSeq);
  const [listingStatus, setListingStatusState] = useState(initial.listingStatus);
  const [dealDone, setDealDone] = useState(initial.dealDone);
  const [reviewedByMe, setReviewedByMe] = useState(initial.reviewedByMe);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [whoBought, setWhoBought] = useState(false);
  const [text, setText] = useState("");
  const [offerOpen, setOfferOpen] = useState<"offer" | "counter" | null>(null);
  const [actionError, setActionError] = useState<string>();
  const [busy, startTransition] = useTransition();
  const [now, setNow] = useState(() => Date.now());
  const [muted, setMuted] = useState(initial.muted);
  const [editing, setEditing] = useState<{ seq: number; original: string } | null>(null);
  const [menuFor, setMenuFor] = useState<ChatMessage | null>(null);
  const [deleteSeq, setDeleteSeq] = useState<number | null>(null);
  const [reportFor, setReportFor] = useState<ChatMessage | null>(null);
  const [notice, setNotice] = useState<string>();
  const bottom = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const serverTime = useRef(initial.serverTime);

  const lastSeq = messages.at(-1)?.seq ?? 0;
  const lastSeqRef = useRef(lastSeq);
  useEffect(() => {
    lastSeqRef.current = lastSeq;
  }, [lastSeq]);

  // Poll for new messages (+ read receipts, listing status).
  const pollNow = usePolling(
    async () => {
      const res = await pollRoomAction(roomId, lastSeqRef.current, serverTime.current);
      if (!res.ok) return false;
      serverTime.current = res.serverTime;
      const gotNew = res.messages.some((m) => m.seq > lastSeqRef.current);
      setMessages((cur) => merge(cur, res.messages));
      setOtherRead(res.otherLastReadSeq);
      setListingStatusState(res.listingStatus);
      setDealDone(res.dealDone);
      setReviewedByMe(res.reviewedByMe);
      setBlocked(res.blocked);
      setMuted(res.muted);
      setNow(Date.now());
      return gotNew;
    },
    usePollTiming({ baseMs: CHAT_CONFIG.roomPollMs, maxMs: CHAT_CONFIG.maxPollMs }),
  );
  // Live: re-fetch the moment the room changes; typing both ways.
  const { otherTyping, typed, stoppedTyping } = useChatRoomRealtime(roomId, other.id, pollNow);

  // Keep the newest message in view.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length, pending.length]);
  // The typing bubble only follows if I'm already at the bottom: reading older messages, I'm not pulled down.
  useEffect(() => {
    const el = scroller.current;
    if (!otherTyping || !el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX) bottom.current?.scrollIntoView({ block: "end" });
  }, [otherTyping]);

  async function deliver(p: Pending) {
    setPending((list) => list.map((x) => (x.clientId === p.clientId ? { ...x, status: "sending" } : x)));
    const res = await sendMessage(roomId, p.clientId, p.body).catch(() => null);
    if (res?.ok) {
      setMessages((cur) => merge(cur, [res.message]));
      setPending((list) => list.filter((x) => x.clientId !== p.clientId));
      setActionError(undefined);
      pollNow(); // reset back-off: a reply often follows
    } else {
      setPending((list) => list.map((x) => (x.clientId === p.clientId ? { ...x, status: "failed" } : x)));
      if (res) setActionError(res.error); // e.g. sending too fast: say why, the bubble keeps its retry
    }
  }

  const canEdit = (m: ChatMessage) => now - new Date(m.createdAt).getTime() < CHAT_CONFIG.editMinutes * 60_000;

  function startEdit(m: ChatMessage) {
    setEditing({ seq: m.seq, original: m.body });
    setText(m.body);
  }

  function cancelEdit() {
    setEditing(null);
    setText("");
  }

  const saveEdit = (seq: number, body: string) =>
    startTransition(async () => {
      setActionError(undefined);
      const res = await editMessage(roomId, seq, body).catch(() => null);
      if (res?.ok) {
        setMessages((cur) => merge(cur, [res.message]));
        cancelEdit();
      } else setActionError(res?.error ?? T.errors.generic);
    });

  const confirmDelete = (seq: number) =>
    startTransition(async () => {
      setActionError(undefined);
      const res = await deleteMessage(roomId, seq).catch(() => null);
      setDeleteSeq(null);
      if (res?.ok) {
        setMessages((cur) => merge(cur, [res.message]));
        if (editing?.seq === seq) cancelEdit();
      } else setActionError(res?.error ?? T.errors.generic);
    });

  function onMenuAction(m: ChatMessage, a: MenuAction) {
    setMenuFor(null);
    if (a === "edit") startEdit(m);
    else if (a === "delete") setDeleteSeq(m.seq);
    else if (a === "report") setReportFor(m);
    else
      void navigator.clipboard?.writeText(m.body).then(() => {
        setNotice(T.copied);
        setTimeout(() => setNotice(undefined), 2000);
      });
  }

  function onSend(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    if (editing) return saveEdit(editing.seq, body);
    const p: Pending = { clientId: crypto.randomUUID(), body, status: "sending", createdAt: new Date().toISOString() };
    setPending((list) => [...list, p]);
    setText("");
    stoppedTyping();
    void deliver(p);
  }

  const respond = (seq: number, decision: "accepted" | "declined") =>
    startTransition(async () => {
      setActionError(undefined);
      const res = await respondToOffer(roomId, seq, decision).catch(() => null);
      if (res?.ok) setMessages((cur) => merge(cur, [res.message]));
      else setActionError(res?.error ?? T.errors.generic);
    });

  const reserve = () =>
    startTransition(async () => {
      setActionError(undefined);
      const res = await setListingStatus(listing.id, "reserved").catch(() => null);
      if (res?.ok) setListingStatusState("reserved");
      else setActionError(res && !res.ok ? res.error : T.errors.generic);
    });

  async function submitOffer(amount: number, note: string) {
    const res = await makeOffer({ roomId, amount, note, clientId: crypto.randomUUID() });
    if (!res.ok) return res.error;
    setMessages((cur) => merge(cur, [res.message]));
    setOfferOpen(null);
    pollNow();
  }

  // "Read" under my newest message the other person has seen.
  const lastReadMine = useMemo(() => [...messages].reverse().find((m) => m.senderId === meId && m.seq <= otherRead)?.seq, [messages, meId, otherRead]);
  const showDayAt = (i: number) => i === 0 || new Date(messages[i].createdAt).toDateString() !== new Date(messages[i - 1].createdAt).toDateString();

  return (
    <div className="fixed inset-0 z-40 flex bg-bg lg:static lg:z-auto lg:h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header (mobile; on desktop the conversation list sits on the left) */}
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-card pr-2 pl-1">
          <Link href="/chat" className="flex size-11 items-center justify-center text-ink lg:hidden">
            <Icon name="chevron-left" label={T.back} />
          </Link>
          <span className="lg:ml-3">
            <Avatar size={36} src={other.avatarUrl} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="type-label-m truncate text-ink-strong">{other.name}</h1>
            {/* Visible even when the thread is scrolled up and the typing bubble is out of view. */}
            <span className={cn("type-body-s truncate", otherTyping ? "text-brand" : "text-muted")}>{otherTyping ? T.typingShort : other.sub}</span>
            {/* One announcement for screen readers (the bubble and subtitle are visual only). */}
            <span aria-live="polite" className="sr-only">
              {otherTyping ? T.typing(other.name) : ""}
            </span>
          </div>
          <ChatMoreMenu person={{ id: other.id, name: other.name, avatarUrl: other.avatarUrl, sub: other.sub }} blocked={iBlocked} onBlockedChange={(b) => {
            setIBlocked(b);
            pollNow();
          }} />
        </header>

        {/* Item strip */}
        <div className="flex shrink-0 items-center gap-3 border-b border-line bg-card px-4 py-3">
          <Link href={`/listings/${listing.id}`} className="flex min-w-0 flex-1 items-center gap-3">
            {listing.thumbUrl ? <img src={listing.thumbUrl} alt="" className="size-12 shrink-0 rounded-sm object-cover" /> : <span className="size-12 shrink-0 rounded-sm bg-surface" />}
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="type-body-s truncate text-ink">{listing.title}</span>
              <span className="type-price-m text-ink-strong">{formatListingPrice(listing.price)}</span>
            </div>
          </Link>
          {listing.available && isSeller && listingStatus === "active" && (
            <Button variant="secondary" size="m" disabled={busy} onClick={reserve}>
              {T.reserveButton}
            </Button>
          )}
          {listing.available && isSeller && listingStatus === "reserved" && (
            // Reserved for this buyer → "Mark as sold" opens "Who bought it?" with them preselected (M26).
            <Button variant="secondary" size="m" disabled={busy} onClick={() => setWhoBought(true)}>
              {DEAL.markSold}
            </Button>
          )}
          {listingStatus === "sold" && <span className="type-label-m text-muted">{DEAL.sold}</span>}
          {listing.available && !blocked && !suspendedNote && !isSeller && listing.negotiable && listingStatus !== "sold" && (
            <Button variant="secondary" size="m" onClick={() => setOfferOpen("offer")}>
              {T.offerButton}
            </Button>
          )}
        </div>

        {/* M27 "deal done": cond/new-bg, padding 14/16, gap 10 — check + title (Label/M cond/new-ink), Body/S, Leave a review */}
        {dealDone && (
          <div className="flex shrink-0 flex-col gap-2.5 bg-cond-new-bg px-4 py-3.5">
            <div className="flex items-center gap-2 text-cond-new-ink">
              <Icon name="check" size={18} />
              <span className="type-label-m">{isSeller ? DEAL.dealDoneSeller(other.name) : DEAL.dealDoneBuyer(other.name)}</span>
            </div>
            <p className="type-body-s text-ink">{DEAL.howDidItGo}</p>
            {reviewedByMe ? (
              <span className="type-label-s flex items-center gap-1 text-cond-new-ink">
                <Icon name="check" size={14} />
                {DEAL.reviewed}
              </span>
            ) : (
              <Link href={`/reviews/new?listing=${listing.id}`} className={buttonStyles({ size: "m", className: "self-start" })}>
                {DEAL.leaveReview}
              </Link>
            )}
          </div>
        )}

        {/* Messages */}
        <div ref={scroller} className="flex-1 overflow-y-auto">
          <div className="flex flex-col gap-2 px-4 py-6">
            {messages.map((m, i) => {
              const mine = m.senderId === meId;
              return (
                <div key={m.seq} className="flex flex-col gap-1">
                  {showDayAt(i) && <p className="type-meta py-2 text-center text-muted">{dayLabel(m.createdAt, new Date(now))}</p>}
                  {m.kind === "offer" ? (
                    <OfferCard
                      message={m}
                      mine={mine}
                      listingPrice={listing.price}
                      now={now}
                      busy={busy}
                      onRespond={(d) => respond(m.seq, d)}
                      onCounter={() => setOfferOpen("counter")}
                    />
                  ) : (
                    <TextMessage
                      message={m}
                      mine={mine}
                      editing={editing?.seq === m.seq}
                      canEdit={canEdit(m)}
                      onMenu={() => setMenuFor(m)}
                      onEdit={() => startEdit(m)}
                      onDelete={() => setDeleteSeq(m.seq)}
                    />
                  )}
                  {mine && m.seq === lastReadMine && <span className="type-meta self-end text-muted">{T.read}</span>}
                </div>
              );
            })}

            {/* Optimistic: shown at once, confirmed or "Not sent. Tap to retry." */}
            {pending.map((p) => (
              <div key={p.clientId} className="flex flex-col items-end gap-1">
                <div className={cn("type-body-m max-w-[80%] rounded-md bg-action px-3.5 py-2.5 whitespace-pre-wrap break-words text-action-ink", p.status === "sending" && "opacity-60")}>
                  {p.body}
                </div>
                {p.status === "sending" ? (
                  <span className="type-meta text-muted">{T.sending}</span>
                ) : (
                  <button type="button" onClick={() => void deliver(p)} className="type-meta text-danger underline-offset-2 hover:underline">
                    {T.failed}
                  </button>
                )}
              </div>
            ))}
            {/* The other person is writing: a bubble where their message will land. */}
            {otherTyping && <TypingBubble />}
            <div ref={bottom} />
          </div>
        </div>

        {actionError && <p className="type-body-s shrink-0 bg-danger-soft px-4 py-2 text-danger">{actionError}</p>}
        {notice && (
          <p role="status" className="type-body-s shrink-0 bg-surface px-4 py-2 text-center text-ink">
            {notice}
          </p>
        )}

        {/* M10 / D9 "editing bar": brand-soft, padding 10/16, pencil · "Edit message" (Label/S brand) + original (muted) · x */}
        {editing && !suspendedNote && !blocked && listing.available && (
          <div className="flex shrink-0 items-center gap-2.5 bg-brand-soft px-4 py-2.5 lg:px-6">
            <Icon name="pencil" size={18} className="text-brand" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="type-label-s text-brand">{T.editMessage}</span>
              <span className="type-body-s truncate text-muted">{editing.original}</span>
            </div>
            <button type="button" onClick={cancelEdit} className="-m-1.5 rounded-full p-1.5 text-ink hover:bg-card/60">
              <Icon name="x" size={18} label={T.cancelEdit} />
            </button>
          </div>
        )}

        {/* Composer */}
        {suspendedNote ? (
          <p className="type-body-s shrink-0 border-t border-line bg-danger-soft px-4 pt-4 pb-[max(28px,env(safe-area-inset-bottom))] text-center text-danger lg:pb-4">{suspendedNote}</p>
        ) : blocked ? (
          <p className="type-body-s shrink-0 border-t border-line bg-card px-4 pt-4 pb-[max(28px,env(safe-area-inset-bottom))] text-center text-muted lg:pb-4">{SAFETY.chatBlocked}</p>
        ) : listing.available ? (
          <form onSubmit={onSend} className="flex shrink-0 items-center gap-2 border-t border-line bg-card px-4 pt-3 pb-[max(28px,env(safe-area-inset-bottom))] lg:pb-3">
            <input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                // Editing an old message isn't "typing" a new one; an emptied box stops the indicator.
                if (!editing && e.target.value.trim()) typed();
                else stoppedTyping();
              }}
              onBlur={stoppedTyping}
              maxLength={CHAT_CONFIG.messageMax}
              placeholder={T.writeMessage}
              aria-label={T.writeMessage}
              className={cn(
                "type-body-m h-11 min-w-0 flex-1 rounded-pill border bg-bg pr-3 pl-4 text-ink-strong outline-none placeholder:text-muted",
                editing ? "border-brand" : "border-line focus:border-ink-strong",
              )}
            />
            <button type="submit" disabled={!text.trim() || (editing !== null && busy)} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-action text-action-ink disabled:opacity-50">
              <Icon name={editing ? "check" : "send"} size={20} label={editing ? T.save : T.send} />
            </button>
          </form>
        ) : (
          <p className="type-body-s shrink-0 border-t border-line bg-card px-4 py-4 text-center text-muted">{T.listingGone}</p>
        )}

        {isSeller && (
          <WhoBoughtItSheet
            key={String(whoBought)}
            open={whoBought}
            onClose={() => setWhoBought(false)}
            listingId={listing.id}
            preselectBuyerId={other.id}
            onSold={() => {
              setListingStatusState("sold");
              pollNow();
            }}
          />
        )}

        <OfferSheet
          key={offerOpen ?? "closed"}
          open={offerOpen !== null}
          onClose={() => setOfferOpen(null)}
          listing={{ title: listing.title, price: listing.price, thumbUrl: listing.thumbUrl, sellerName: listing.sellerName }}
          recipientName={other.name}
          counter={offerOpen === "counter"}
          onSubmit={submitOffer}
        />

        {menuFor && (
          <MessageMenu
            open
            onClose={() => setMenuFor(null)}
            mine={menuFor.senderId === meId}
            text={menuFor.body}
            actions={
              menuFor.senderId === meId
                ? [...(canEdit(menuFor) && !blocked && !suspendedNote ? (["edit"] as const) : []), "copy", "delete"]
                : ["copy", "report"]
            }
            onAction={(a) => onMenuAction(menuFor, a)}
          />
        )}

        <ResponsiveDialog open={deleteSeq !== null} onClose={() => setDeleteSeq(null)} title={T.deleteConfirm}>
          <div className="flex gap-3">
            <Button variant="secondary" fullWidth disabled={busy} onClick={() => setDeleteSeq(null)}>
              {SAFETY.cancel}
            </Button>
            <Button variant="danger" fullWidth disabled={busy} onClick={() => deleteSeq !== null && confirmDelete(deleteSeq)}>
              {T.delete}
            </Button>
          </div>
        </ResponsiveDialog>

        {reportFor && (
          <ReportSheet open onClose={() => setReportFor(null)} kind="message" targetId={String(reportFor.seq)} person={other} quote={reportFor.body} />
        )}
      </div>

      <ChatDetailsPane
        roomId={roomId}
        person={other}
        muted={muted}
        onMutedChange={setMuted}
        blocked={iBlocked}
        onBlockedChange={(b) => {
          setIBlocked(b);
          pollNow();
        }}
      />
    </div>
  );
}
