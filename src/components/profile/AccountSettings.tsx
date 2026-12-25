"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { ResponsiveDialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { SettingsRow } from "@/components/ui/SettingsRow";
import { getCity } from "@/constants/areas";
import { ACCOUNT_DELETION, DELETE_COPY, PROFILE_COPY as T, PROFILE_LIMITS } from "@/constants/profile";
import { requestAccountDeletion } from "@/lib/account/actions";
import { authClient } from "@/lib/auth-client";
import { disconnectRealtime } from "@/lib/realtime/client";
import { updateArea, updateAvatar, updateDisplayName } from "@/lib/profile/actions";
import { AreaSelects } from "./AreaSelects";
import { AvatarPicker } from "./AvatarPicker";
import { DevicesSection, type Device } from "./DevicesSection";
import { Avatar } from "@/components/ui/Avatar";
import { KakaoVerifiedBadge } from "@/components/ui/Badge";
import { useLinkKakao } from "@/components/account/LinkKakao";
import { LINK_KAKAO_COPY } from "@/constants/auth";
import { REPORT_COPY as SAFETY } from "@/constants/reports";
import { unblockUser } from "@/lib/safety/actions";
import { ThemeSwitch } from "@/components/settings/ThemeSwitch";
import { THEME_COPY } from "@/constants/copy";

// Figma M18 / D17 · Account settings. Body gap 28: photo block · Profile · Account · Preferences · footer actions.
// Sections: H3 title, 8 space, SettingsRows (14/0 padding, bottom border).
// Editing: M19 "Edit display name" sheet on mobile, a modal on desktop (D17 edits inline; modal for now).
// Verification row: "Linked with Kakao ✓ Verified", or "Not linked" + "Link Kakao". Hidden while Kakao login is off.
// TODO(notifications): Notifications switch.
// "Delete account" (Label/M danger) opens a dialog; the button only works after typing DELETE (30-day grace period).

export type AccountSettingsData = {
  name: string;
  email: string;
  emailVerified: boolean;
  /** Kakao link state; "off" = Kakao login isn't set up on this deployment (row hidden). */
  kakao: "linked" | "unlinked" | "off";
  devices: Device[];
  avatarUrl: string | null;
  city: string | null;
  district: string | null;
  blockedUsers: Array<{ id: string; name: string; avatarUrl: string | null }>;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col">
      <h2 className="type-h3 mb-2 text-ink-strong">{title}</h2>
      {children}
    </section>
  );
}

const areaText = (city: string | null, district: string | null) => {
  const c = getCity(city);
  return c ? (district ? `${c.label} · ${district}` : c.label) : T.noArea;
};

export function AccountSettings({ data }: { data: AccountSettingsData }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"name" | "area" | "delete" | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [name, setName] = useState(data.name);
  const [city, setCity] = useState(data.city ?? "");
  const [district, setDistrict] = useState(data.district ?? "");
  const [error, setError] = useState<{ message: string; field?: "city" | "district" }>();
  const [pending, startTransition] = useTransition();
  // Each open() starts a new editor session; a save only applies its result to the session it began in.
  const session = useRef(0);

  const open = (which: "name" | "area" | "delete") => {
    setConfirmText("");
    session.current += 1;
    setName(data.name);
    setCity(data.city ?? "");
    setDistrict(data.district ?? "");
    setError(undefined);
    setDialog(which);
  };

  const save = (fn: () => Promise<{ ok: boolean; error?: string; field?: "city" | "district" }>) => {
    const started = session.current;
    startTransition(async () => {
      const res = await fn();
      if (started !== session.current) return; // the dialog was closed/reopened meanwhile
      if (res.ok) setDialog(null);
      else setError({ message: res.error ?? "", field: res.field });
    });
  };

  const editButton = (which: "name" | "area") => (
    <button type="button" onClick={() => open(which)} className="hover:underline">
      {T.edit}
    </button>
  );

  return (
    <div className="flex flex-col gap-7">
      <AvatarPicker currentUrl={data.avatarUrl} size={76} title={T.changePhoto} onUploaded={async (key) => void (await updateAvatar(key))}>
        <span className="type-h2 truncate text-ink-strong">{data.name}</span>
        {data.kakao === "linked" && <KakaoVerifiedBadge className="self-start" />}
      </AvatarPicker>

      <Section title={T.sectionProfile}>
        <SettingsRow label={T.displayName} value={data.name} action={editButton("name")} />
        <SettingsRow label={T.area} value={areaText(data.city, data.district)} action={editButton("area")} />
      </Section>

      <Section title={T.sectionAccount}>
        <SettingsRow
          label={T.email}
          value={data.email}
          badge={
            data.emailVerified && (
              <span className="type-label-s inline-flex items-center gap-1 rounded-pill bg-brand-soft py-0.5 pr-2 pl-1.5 text-brand">
                <Icon name="check" size={14} />
                {T.verified}
              </span>
            )
          }
        />
        {data.kakao !== "off" && <VerificationRow linked={data.kakao === "linked"} />}
      </Section>

      <DevicesSection devices={data.devices} />

      <Section title={SAFETY.blockedUsers}>
        {data.blockedUsers.length === 0 ? (
          <p className="type-body-s border-b border-line py-3.5 text-muted">{SAFETY.noBlocked}</p>
        ) : (
          data.blockedUsers.map((u) => (
            <div key={u.id} className="flex items-center gap-3 border-b border-line py-3">
              <Avatar size={36} src={u.avatarUrl} />
              <span className="type-body-m flex-1 truncate text-ink-strong">{u.name}</span>
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(async () => void (await unblockUser(u.id)))}
                className="type-label-m text-ink hover:underline disabled:opacity-50"
              >
                {SAFETY.unblockShort}
              </button>
            </div>
          ))
        )}
      </Section>

      <Section title={T.sectionPreferences}>
        {/* Not in Figma: Appearance. Stacked (label, then full-width control) so it fits 390. */}
        <div className="flex flex-col gap-2.5 border-b border-line py-3.5">
          <span className="type-body-s text-muted">{THEME_COPY.appearance}</span>
          <ThemeSwitch />
        </div>
        <SettingsRow label={T.language} value={T.english} action={<span className="type-body-s text-muted">{T.moreSoon}</span>} />
      </Section>

      <div className="flex flex-col gap-4 pt-2">
        <button
          type="button"
          onClick={async () => {
            await authClient.signOut();
            disconnectRealtime(); // stop listening to this account's live updates right away
            router.push("/");
            router.refresh();
          }}
          className="type-label-m self-start text-ink-strong hover:underline"
        >
          {T.logOut}
        </button>
        <button type="button" onClick={() => open("delete")} className="type-label-m self-start text-danger hover:underline">
          {DELETE_COPY.button}
        </button>
      </div>

      <ResponsiveDialog open={dialog === "delete"} onClose={() => setDialog(null)} title={DELETE_COPY.title}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(async () => (await requestAccountDeletion(confirmText)) ?? { ok: true }); // redirects on success
          }}
          className="flex flex-col gap-4"
        >
          <p className="type-body-m text-muted">{DELETE_COPY.explain(ACCOUNT_DELETION.graceDays)}</p>
          <label className="flex flex-col gap-2">
            <span className="type-label-s text-ink-strong">{DELETE_COPY.typeToConfirm(ACCOUNT_DELETION.confirmWord)}</span>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="type-body-m h-[52px] rounded-md border border-line bg-card px-4 text-ink-strong outline-none focus:border-ink-strong"
            />
          </label>
          {error && <p className="type-body-s -mt-2 text-danger">{error.message}</p>}
          <div className="flex gap-3">
            <Button variant="secondary" fullWidth onClick={() => setDialog(null)} disabled={pending}>
              {DELETE_COPY.cancel}
            </Button>
            <Button type="submit" variant="danger" fullWidth disabled={pending || confirmText !== ACCOUNT_DELETION.confirmWord}>
              {pending ? DELETE_COPY.deleting : DELETE_COPY.confirm}
            </Button>
          </div>
        </form>
      </ResponsiveDialog>

      {/* M19: "Edit display name" — input with 14/30 counter, hint, Save */}
      <ResponsiveDialog open={dialog === "name"} onClose={() => setDialog(null)} title={T.editNameTitle}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(() => updateDisplayName(name));
          }}
          className="flex flex-col gap-5"
        >
          <div className="flex h-[52px] items-center gap-2 rounded-md border border-ink-strong bg-card px-4">
            <input
              aria-label={T.displayName}
              value={name}
              maxLength={PROFILE_LIMITS.nameMax}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              className="type-body-m h-full min-w-0 flex-1 bg-transparent text-ink-strong outline-none"
            />
            <span className="type-meta text-muted">
              {name.length}/{PROFILE_LIMITS.nameMax}
            </span>
          </div>
          {error && <p className="type-body-s -mt-3 text-danger">{error.message}</p>}
          <p className="type-body-s text-muted">{T.editNameHint}</p>
          <Button type="submit" fullWidth disabled={pending}>
            {pending ? T.saving : T.save}
          </Button>
        </form>
      </ResponsiveDialog>

      <ResponsiveDialog open={dialog === "area"} onClose={() => setDialog(null)} title={T.editAreaTitle}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(() => updateArea(city, district || null));
          }}
          className="flex flex-col gap-4"
        >
          <AreaSelects
            city={city}
            district={district}
            onChange={(c, d) => {
              setCity(c);
              setDistrict(d);
            }}
            errors={error?.field ? { [error.field]: error.message } : undefined}
          />
          <Button type="submit" fullWidth disabled={pending}>
            {pending ? T.saving : T.save}
          </Button>
        </form>
      </ResponsiveDialog>
    </div>
  );
}

const verifiedChip = (
  <span className="type-label-s inline-flex items-center gap-1 rounded-pill bg-brand-soft py-0.5 pr-2 pl-1.5 text-brand">
    <Icon name="check" size={14} />
    {T.verified}
  </span>
);

// Figma M18 / D17 · Verification row. Linking leaves for Kakao and comes back here.
function VerificationRow({ linked }: { linked: boolean }) {
  const { link, redirecting, error } = useLinkKakao("/me/settings");
  if (linked) return <SettingsRow label={T.verification} value={T.kakaoLinked} badge={verifiedChip} hint={T.kakaoLinkedHint} />;
  return (
    <>
      <SettingsRow
        label={T.verification}
        value={T.kakaoNotLinked}
        hint={T.kakaoNotLinkedHint}
        action={
          <button type="button" onClick={link} disabled={redirecting} className="hover:underline disabled:opacity-50">
            {redirecting ? LINK_KAKAO_COPY.redirecting : T.linkKakao}
          </button>
        }
      />
      {error && (
        <p role="alert" className="type-body-s pt-2 text-danger">
          {error}
        </p>
      )}
    </>
  );
}
