"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { MeetSpotPicker } from "./MeetSpotPicker";
import { PhotoPicker, type PhotoItem } from "./PhotoPicker";
import { Switch } from "@/components/ui/Switch";
import { CITIES, areaLabel, getCity } from "@/constants/areas";
import { CATEGORIES } from "@/constants/categories";
import { CONDITIONS, type ConditionLevel } from "@/constants/condition";
import { LISTING_AI_COPY as AI } from "@/constants/listing-ai";
import { LISTING_COPY as T, LISTING_LIMITS } from "@/constants/listings";
import { cn } from "@/lib/cn";
import { createListing, updateListing } from "@/lib/listings/actions";
import { suggestListingFromPhotos, type SuggestListingResult } from "@/lib/listings/ai-actions";
import type { ListingSuggestion } from "@/lib/listings/ai-suggestion";
import type { ListingField, ListingFormState } from "@/lib/listings/listing-input";

// Sell form, Figma M4 (mobile) + D4 (desktop). Also the edit form (M28 / D25) when given a listingId.
// Fields (M4/D4): label Label/S ink-strong, gap 8 · field 52 (mobile) / 48 (desktop), radius 8, padding 0/16.
const fieldClass =
  "type-body-m h-[52px] w-full rounded-sm border bg-card px-4 text-ink-strong outline-none transition placeholder:text-muted focus:border-ink-strong lg:h-12";

function Field({ label, htmlFor, error, aside, children }: { label: string; htmlFor?: string; error?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <label htmlFor={htmlFor} className="type-label-s text-ink-strong">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error && <p className="type-body-s text-danger">{error}</p>}
    </div>
  );
}

// Skeleton bar inside an input while the AI assistant is filling that field.
function FieldLoading({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center px-4">
      <Skeleton className={cn("h-3.5", className)} />
    </div>
  );
}

// "Accept price offers" row: plain 44-high row on mobile (M4), bordered card with a hint on desktop (D4).
function SwitchRow({ name, label, hint, checked, onChange, disabled }: { name: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={cn("flex min-h-11 items-center gap-3 lg:rounded-md lg:border lg:border-line lg:bg-card lg:px-4 lg:py-3.5", disabled && "opacity-50")}>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="type-body-m text-ink lg:type-label-m lg:text-ink-strong">{label}</span>
        <span className="type-body-s hidden text-muted lg:block">{hint}</span>
      </span>
      <Switch name={name} label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
    </label>
  );
}

const formatDigits = (value: string) => {
  const digits = value.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
  return digits ? Number(digits).toLocaleString("en-US") : "";
};

type AiFillState =
  | { status: "idle" }
  | { status: "loading"; mode: "empty" | "replace" }
  | { status: "done" }
  | { status: "error"; error?: string };

type ListingFormProps = {
  /** Edit mode: the listing to update. */
  listingId?: string;
  /** Edit mode: current values, same shape as the form fields ("title", "price", "free": "on", …). */
  initial?: Record<string, string>;
  /** Edit mode: photos already on the listing. */
  initialPhotos?: PhotoItem[];
  /** Which Naver features are set up (keys present): map + current location, and place search. */
  maps?: { map: boolean; search: boolean };
  /** AI auto-fill is on (GEMINI_API_KEY set). New listings only; never runs on the edit form. */
  aiEnabled?: boolean;
};

export function ListingForm({ listingId, initial, initialPhotos = [], maps = { map: false, search: false }, aiEnabled = false }: ListingFormProps) {
  const isEdit = !!listingId;
  const [state, action, pending] = useActionState<ListingFormState, FormData>(
    isEdit ? updateListing.bind(null, listingId) : createListing,
    {},
  );
  const v = state.values ?? initial ?? {};
  const err = (f: ListingField) => state.errors?.[f];

  // Controlled bits (they change other parts of the form, or the AI assistant fills them). Seeded from the last submit after an error.
  const [free, setFree] = useState(v.free === "on");
  const [negotiable, setNegotiable] = useState(v.negotiable === "on");
  const [price, setPrice] = useState(v.price ?? "");
  const [condition, setCondition] = useState<ConditionLevel | "">((v.condition as ConditionLevel) ?? "");
  const [title, setTitle] = useState(v.title ?? "");
  const [category, setCategory] = useState(v.category ?? "");
  const [description, setDescription] = useState(v.description ?? "");
  const [city, setCity] = useState(v.city ?? "");
  const [district, setDistrict] = useState(v.district ?? "");
  const districts = getCity(city)?.districts ?? [];
  // Area of the meet-up place picked from search: it decides the listing's area on save (server overwrites, decided).
  // A saved listing with coordinates already has its place's area.
  const [placeArea, setPlaceArea] = useState<{ city: string; district: string | null } | null>(
    v.meetLat && v.meetLng && v.city ? { city: v.city, district: v.district || null } : null,
  );
  const placeAreaDiffers = !!placeArea && (placeArea.city !== city || (placeArea.district ?? "") !== district);
  // Photos live here (outside the keyed <form>) so uploads survive a failed submit.
  const [photos, setPhotos] = useState<PhotoItem[]>(initialPhotos);
  const uploading = photos.some((p) => p.status === "uploading");
  const doneKeys = useMemo(() => photos.flatMap((p) => (p.status === "done" && p.key ? [p.key] : [])), [photos]);

  // AI listing assistant (new listings only): once the first upload batch finishes, the fields fill in by themselves.
  // An explicit "Fill again" click replaces all five fields; the automatic run never overwrites something the seller typed.
  const [ai, setAi] = useState<AiFillState>({ status: "idle" });
  const aiRequest = useRef(0);
  const aiAutoRan = useRef(false);
  // Show loading placeholders inside the five AI fields: empty fields during the automatic run, all five on "Fill again".
  const aiLoading = ai.status === "loading";
  const aiReplace = ai.status === "loading" && ai.mode === "replace";
  const titleLoading = aiLoading && (aiReplace || !title.trim());
  const categoryLoading = aiLoading && (aiReplace || !category);
  const priceLoading = aiLoading && !free && (aiReplace || !price.trim());
  const conditionLoading = aiLoading && (aiReplace || !condition);
  const descriptionLoading = aiLoading && (aiReplace || !description.trim());
  const priceRef = useRef(price);
  useEffect(() => {
    priceRef.current = price;
  }, [price]);
  useEffect(() => {
    return () => {
      aiRequest.current += 1;
    };
  }, []);

  const applySuggestion = useCallback((s: ListingSuggestion, mode: "empty" | "replace") => {
    if (mode === "replace") {
      setTitle(s.title);
      if (s.category) setCategory(s.category);
      setDescription(s.description);
      if (s.condition) setCondition(s.condition);
      if (s.price === 0) {
        setFree(true);
        setPrice("");
      } else {
        setFree(false);
        setPrice(formatDigits(String(s.price)));
      }
      return;
    }
    // Automatic fill: keep what the seller already typed, fill only fields that are still empty.
    setTitle((prev) => (prev.trim() ? prev : s.title));
    if (s.category) setCategory((prev) => prev || s.category || "");
    setDescription((prev) => (prev.trim() ? prev : s.description));
    if (s.condition) setCondition((prev) => prev || s.condition || "");
    setPrice((prev) => (prev.trim() ? prev : s.price > 0 ? formatDigits(String(s.price)) : ""));
    if (s.price === 0 && !priceRef.current.trim()) setFree(true);
  }, []);

  const runAiFill = useCallback(
    async (keys: string[], mode: "empty" | "replace") => {
      if (!aiEnabled || keys.length === 0) return;
      const req = ++aiRequest.current;
      setAi({ status: "loading", mode });
      let res: SuggestListingResult;
      try {
        res = await suggestListingFromPhotos(keys);
      } catch {
        res = { ok: false, error: AI.failed };
      }
      if (req !== aiRequest.current) return;
      if (!res.ok) {
        setAi({ status: "error", error: res.error });
        return;
      }
      applySuggestion(res.suggestion, mode);
      setAi({ status: "done" });
    },
    [aiEnabled, applySuggestion],
  );

  useEffect(() => {
    if (!aiEnabled || isEdit || aiAutoRan.current || uploading || doneKeys.length === 0) return;
    aiAutoRan.current = true;
    void runAiFill(doneKeys, "empty");
  }, [aiEnabled, isEdit, uploading, doneKeys, runAiFill]);

  const postButton = (
    <Button type="submit" fullWidth disabled={pending || uploading}>
      {pending ? (isEdit ? T.saving : T.posting) : uploading ? T.photoUploading : isEdit ? T.save : T.post}
    </Button>
  );

  return (
    // key: remount with the submitted values after a failed submit (React resets forms after actions).
    <form key={JSON.stringify(v)} action={action} noValidate className="flex flex-col lg:flex-row lg:gap-12">
      {isEdit && <input type="hidden" name="revision" value={v.revision ?? ""} />}
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-8 lg:p-0">
        {state.message && <StatusBanner tone="suspended" title={state.message} />}

        <Field label={T.photos} aside={<span className="type-body-s text-muted">{T.photosHint}</span>}>
          <PhotoPicker items={photos} setItems={setPhotos} error={err("photos")} />
          {aiEnabled && !isEdit && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2" aria-live="polite">
              {ai.status === "loading" ? (
                <span role="status" className="type-body-s flex items-center gap-2 text-ink">
                  <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none" />
                  {AI.analyzing}
                </span>
              ) : ai.status === "error" ? (
                <span role="alert" className="type-body-s text-danger">{ai.error || AI.failed}</span>
              ) : ai.status === "done" ? (
                <span role="status" className="type-body-s flex items-center gap-1.5 text-ink">
                  <Icon name="sparkles" size={16} className="text-brand" />
                  {AI.filled}
                </span>
              ) : (
                <span className="type-body-s flex items-center gap-1.5 text-muted">
                  <Icon name="sparkles" size={16} className="text-brand" />
                  {AI.idle}
                </span>
              )}
              {ai.status !== "loading" && doneKeys.length > 0 && (
                <Button
                  variant="secondary"
                  size="m"
                  onClick={() => void runAiFill(doneKeys, "replace")}
                  disabled={uploading}
                >
                  <Icon name="sparkles" size={16} />
                  {ai.status === "error" ? AI.retry : ai.status === "done" ? AI.refill : AI.fill}
                </Button>
              )}
            </div>
          )}
        </Field>

        <Field label={T.title} htmlFor="title" error={err("title")}>
          <div className="relative">
            <input
              id="title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={LISTING_LIMITS.titleMax}
              placeholder={titleLoading ? "" : T.titlePlaceholder}
              aria-busy={titleLoading || undefined}
              className={cn(fieldClass, err("title") ? "border-danger" : "border-line", titleLoading && "text-transparent caret-transparent")}
            />
            {titleLoading && <FieldLoading className="w-3/5 max-w-[240px]" />}
          </div>
        </Field>

        <div className="flex flex-col gap-6 lg:flex-row lg:gap-4">
          <div className="flex-1">
            <Field label={T.category} htmlFor="category" error={err("category")}>
              <div className="relative">
                <select
                  id="category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-busy={categoryLoading || undefined}
                  className={cn(
                    fieldClass,
                    "appearance-none pr-10",
                    err("category") ? "border-danger" : "border-line",
                    categoryLoading && "text-transparent",
                  )}
                >
                  <option value="" disabled>
                    {T.categoryPlaceholder}
                  </option>
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
                {categoryLoading && <FieldLoading className="w-2/5 max-w-[140px]" />}
                <Icon name="chevron-down" size={20} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink" />
              </div>
            </Field>
          </div>

          <div className="flex-1">
            <Field label={T.price} htmlFor="price" error={err("price")}>
              <div className={cn(fieldClass, "flex items-center gap-2 focus-within:border-ink-strong", err("price") ? "border-danger" : "border-line", free && "opacity-50")}>
                <span className="type-label-m text-muted">₩</span>
                <div className="relative h-full min-w-0 flex-1">
                  <input
                    id="price"
                    name="price"
                    inputMode="numeric"
                    autoComplete="off"
                    value={free ? "" : price}
                    onChange={(e) => setPrice(formatDigits(e.target.value))}
                    disabled={free}
                    placeholder={priceLoading ? "" : free ? "0" : "45,000"}
                    aria-busy={priceLoading || undefined}
                    className={cn(
                      "size-full bg-transparent outline-none placeholder:text-muted",
                      priceLoading && "text-transparent caret-transparent",
                    )}
                  />
                  {priceLoading && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center">
                      <Skeleton className="h-3.5 w-20" />
                    </div>
                  )}
                </div>
              </div>
            </Field>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <SwitchRow name="free" label={T.free} hint={T.freeHint} checked={free} onChange={setFree} />
          <SwitchRow name="negotiable" label={T.negotiable} hint={T.negotiableHint} checked={negotiable && !free} onChange={setNegotiable} disabled={free} />
        </div>

        <Field label={T.condition} error={err("condition")}>
          <input type="hidden" name="condition" value={condition} />
          {conditionLoading ? (
            <div aria-hidden="true" className="flex flex-wrap gap-2">
              <div className="h-9 w-16 animate-pulse rounded-pill bg-surface" />
              <div className="h-9 w-16 animate-pulse rounded-pill bg-surface" />
              <div className="h-9 w-14 animate-pulse rounded-pill bg-surface" />
              <div className="h-9 w-24 animate-pulse rounded-pill bg-surface" />
            </div>
          ) : (
            <div role="radiogroup" aria-label={T.condition} className="flex flex-wrap gap-2">
              {(Object.keys(CONDITIONS) as ConditionLevel[]).map((level) => (
                <Chip key={level} role="radio" aria-checked={condition === level} aria-pressed={undefined} selected={condition === level} onClick={() => setCondition(level)}>
                  {CONDITIONS[level].label}
                </Chip>
              ))}
            </div>
          )}
          {condition && !conditionLoading && <p className="type-body-s text-muted">{CONDITIONS[condition].description}</p>}
        </Field>

        <Field label={T.description} htmlFor="description" error={err("description")}>
          <div className="relative">
            <textarea
              id="description"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={LISTING_LIMITS.descriptionMax}
              placeholder={descriptionLoading ? "" : T.descriptionPlaceholder}
              aria-busy={descriptionLoading || undefined}
              className={cn(
                fieldClass,
                "h-[120px] resize-y py-3.5 lg:h-[140px]",
                err("description") ? "border-danger" : "border-line",
                descriptionLoading && "text-transparent caret-transparent",
              )}
            />
            {descriptionLoading && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 top-[18px] flex flex-col gap-2">
                <Skeleton className="h-3.5 w-11/12" />
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
            )}
          </div>
        </Field>
      </div>

      {/* Side column on desktop (440): meet-up card + post buttons. On mobile it continues the form. */}
      <div className="flex flex-col gap-6 px-4 pb-32 lg:w-[440px] lg:shrink-0 lg:p-0">
        <section className="flex flex-col gap-3 lg:rounded-lg lg:border lg:border-line lg:bg-card lg:p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="type-label-s text-ink-strong lg:type-h3">{T.meetSpot}</h2>
            <span className="type-body-s text-muted">{T.meetSpotHint}</span>
          </div>

          <Field label={T.city} htmlFor="city" error={err("city")}>
            <div className="relative">
              <select
                id="city"
                name="city"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setDistrict("");
                }}
                className={cn(fieldClass, "appearance-none pr-10", err("city") ? "border-danger" : "border-line")}
              >
                <option value="" disabled>
                  Choose…
                </option>
                {CITIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
              <Icon name="chevron-down" size={20} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink" />
            </div>
          </Field>

          {districts.length > 0 && (
            <Field label={T.district} htmlFor="district" error={err("district")}>
              <div className="relative">
                <select
                  id="district"
                  name="district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className={cn(fieldClass, "appearance-none pr-10", err("district") ? "border-danger" : "border-line")}
                >
                  <option value="" disabled>
                    Choose…
                  </option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <Icon name="chevron-down" size={20} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink" />
              </div>
            </Field>
          )}

          <MeetSpotPicker
            initial={{
              meetSpot: v.meetSpot ?? "",
              lat: v.meetLat ? Number(v.meetLat) : null,
              lng: v.meetLng ? Number(v.meetLng) : null,
            }}
            mapOn={maps.map}
            searchOn={maps.search}
            fieldClass={fieldClass}
            error={err("meetSpot")}
            onArea={(c, d) => {
              setCity(c);
              setDistrict(d ?? "");
            }}
            onPlaceArea={setPlaceArea}
          />

          {placeArea && (
            <p role="status" className={cn("type-body-s flex items-center gap-2", placeAreaDiffers ? "text-ink-strong" : "text-muted")}>
              <Icon name="pin" size={16} className="shrink-0" />
              {(placeAreaDiffers ? T.areaPlaceWins : T.areaFromPlace)(areaLabel(placeArea.city, placeArea.district))}
            </p>
          )}

          <p className="type-body-s text-muted">{T.privacy}</p>
        </section>

        <div className="hidden lg:block">{postButton}</div>
      </div>

      {/* Mobile post bar (M4): fixed, card bg, top border, padding 12/16/28/16. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card px-4 pt-3 pb-[max(28px,env(safe-area-inset-bottom))] lg:hidden">
        {postButton}
      </div>
    </form>
  );
}

// Mobile header (M4 / M28): close (x) · title (H3) · optional "Cancel" (Label/S muted), 56 high.
// The title is visual only: the page head below holds the <h1> (screen-reader-only on mobile).
export function ListingFormMobileHeader({ title, closeHref = "/", cancelHref }: { title: string; closeHref?: string; cancelHref?: string }) {
  return (
    <header className="flex h-14 items-center gap-1 pr-4 pl-1 lg:hidden">
      <Link href={closeHref} className="flex size-11 items-center justify-center rounded-full text-ink">
        <Icon name="x" label="Close" />
      </Link>
      <p className="type-h3 flex-1 text-ink-strong" aria-hidden="true">{title}</p>
      {cancelHref && (
        <Link href={cancelHref} className="type-label-s text-muted">
          {T.cancel}
        </Link>
      )}
    </header>
  );
}
