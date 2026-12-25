import { MeetMapPreview } from "@/components/listing/MeetMapPreview";
import { mapsEnabled } from "@/lib/maps/naver";
import { isKakaoVerified } from "@/lib/account/kakao";
import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ListingDetailSkeleton } from "@/components/loading/skeletons";
import { ListingGallery } from "@/components/listing/ListingGallery";
import { ViewCounter } from "@/components/listing/ViewCounter";
import { ShowMoreText } from "@/components/listing/ShowMoreText";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Condition } from "@/components/ui/Condition";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ListingCard } from "@/components/ui/ListingCard";
import { SellerRow } from "@/components/ui/SellerRow";
import { areaLabel, getCity } from "@/constants/areas";
import { CATEGORIES } from "@/constants/categories";
import { CONDITIONS } from "@/constants/condition";
import { LISTING_COPY as T } from "@/constants/listings";
import { formatListingPrice, formatTimeAgo } from "@/lib/format";
import { getListing, getMoreFromSeller, getSellerSalesCount, type ListingDetail } from "@/lib/listings/detail";
import { getSession } from "@/lib/session";
import { getRatingSummary } from "@/lib/reviews/queries";
import { isBlockedBetween } from "@/lib/safety/blocks";
import { ReportLink } from "@/components/safety/SafetyActions";
import { LEGAL_COPY } from "@/constants/legal/types";
import { prisma } from "@/lib/prisma";
import { SaveButton } from "@/components/ui/SaveButton";
import { avatarUrl, publicUrl, thumbKeyFor } from "@/lib/storage";
import { MakeOfferButton } from "@/components/chat/MakeOfferButton";
import { startChat } from "@/lib/chat/actions";
import { SuspendedChatButton } from "@/components/safety/SuspendedChatButton";
import { formatAdminDay } from "@/lib/admin/format";

// Title, description and preview image for search results and shared links (KakaoTalk, WhatsApp…).
// Missing, hidden or blocked listings get a neutral title + noindex, so nothing leaks into the 404's <head>.
export async function generateMetadata({ params }: PageProps<"/listings/[id]">): Promise<Metadata> {
  const { id } = await params;
  const [listing, session] = await Promise.all([getListing(id), getSession()]);
  const viewerId = session?.user.id;
  const blocked = !!listing && !!viewerId && viewerId !== listing.sellerId && (await isBlockedBetween(viewerId, listing.sellerId));
  if (!listing || listing.hiddenAt || blocked) return { title: T.notFoundTitle, robots: { index: false, follow: false } };

  const price = formatListingPrice(listing.price);
  const description = T.metaDescription(price, CONDITIONS[listing.condition].label, areaLabel(listing.city, listing.district), listing.description);
  const cover = listing.photos[0];
  const url = `/listings/${listing.id}`;
  return {
    title: listing.title,
    description,
    alternates: { canonical: url },
    // openGraph replaces the root layout's (no deep merge), so siteName is repeated here.
    openGraph: { siteName: siteConfig.name, title: listing.title, description, url, images: cover ? [{ url: publicUrl(cover.key), alt: listing.title }] : undefined },
    twitter: { card: cover ? "summary_large_image" : "summary", title: listing.title, description },
  };
}

// Listing detail: Figma M2 (mobile) + D2 (desktop).
export default function ListingPage({ params }: PageProps<"/listings/[id]">) {
  return (
    <Suspense fallback={<ListingDetailSkeleton />}>
      <ListingView params={params} />
    </Suspense>
  );
}

function MetaItem({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-muted">
      <Icon name={icon} size={16} />
      <span className="type-body-s">{children}</span>
    </span>
  );
}

async function ListingView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection(); // per request: "2h ago" + who is viewing
  const listing = await getListing(id);
  if (!listing) notFound();

  const now = new Date();
  const session = await getSession();
  const viewerId = session?.user.id;
  // Blocked either way: the listing is hidden for both people (product rule).
  if (viewerId && viewerId !== listing.sellerId && (await isBlockedBetween(viewerId, listing.sellerId))) notFound();
  // Hidden by moderation: only the seller and admins can still open it.
  if (listing.hiddenAt && viewerId !== listing.sellerId && session?.user.role !== "admin") notFound();
  const [salesCount, more, saveCount, chatCount, savedByViewer, sellerRating, sellerVerified] = await Promise.all([
    getSellerSalesCount(listing.sellerId),
    getMoreFromSeller(listing.sellerId, listing.id, now, viewerId),
    prisma.favorite.count({ where: { listingId: listing.id } }),
    // Chats that actually started (a room exists only after someone opens it; count the ones with a message).
    prisma.chatRoom.count({ where: { listingId: listing.id, lastMessageAt: { not: null } } }),
    viewerId ? prisma.favorite.findUnique({ where: { userId_listingId: { userId: viewerId, listingId: listing.id } }, select: { userId: true } }) : null,
    getRatingSummary(listing.sellerId),
    isKakaoVerified(listing.sellerId),
  ]);

  const isOwner = session?.user.id === listing.sellerId;
  // M23: a suspended viewer gets the "You can't chat right now" sheet instead of a chat (and no Make offer).
  const until = session?.user.suspendedUntil ? new Date(session.user.suspendedUntil) : null;
  const suspended = session?.user.status === "suspended" ? { until: until ? formatAdminDay(until) : null } : null;
  const category = CATEGORIES.find((c) => c.slug === listing.category);
  const sellerFirstName = listing.seller.name.split(" ")[0];
  const price = formatListingPrice(listing.price);

  return (
    <>
      {/* D2 breadcrumb: padding 24/120, gap 8, Body/S */}
      <nav aria-label="Breadcrumb" className="page-container hidden items-center gap-2 py-6 lg:flex">
        <Link href="/" className="type-body-s text-muted hover:text-ink">
          Home
        </Link>
        <Icon name="chevron-right" size={16} className="text-muted" />
        <Link href={`/?category=${listing.category}`} className="type-body-s text-ink">
          {category?.label}
        </Link>
      </nav>

      <div className="lg:page-container lg:flex lg:gap-12 lg:pb-16">
        <div className="lg:w-[55%] lg:max-w-[664px] lg:shrink-0">
          <ListingGallery
            photos={listing.photos.map((p) => publicUrl(p.key))}
            title={listing.title}
            saveButton={<SaveButton listingId={listing.id} initialSaved={!!savedByViewer} initialCount={saveCount} variant="round" disabled={isOwner} className="lg:hidden" />}
          />
        </div>

        {/* Body / panel: M2 padding 16/16/32/16, gap 24 */}
        <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-4 pb-8 lg:p-0">
          <SellerRow
            href={`/users/${listing.seller.id}`}
            name={listing.seller.name}
            avatarUrl={avatarUrl(listing.seller.image)}
            verified={sellerVerified}
            rating={sellerRating.average}
            reviewCount={sellerRating.count}
            salesCount={salesCount}
            area={getCity(listing.city)?.label ?? listing.city}
          />

          <Head listing={listing} price={price} categoryLabel={category?.label} now={now} isOwner={isOwner} canOffer={!suspended} />

          <hr className="border-line lg:hidden" />

          <section className="flex flex-col gap-2">
            <h2 className="type-h3 text-ink-strong">{T.about}</h2>
            <ShowMoreText text={listing.description} />
            {/* M2 / D2 "stats": chats · saves · views (views: one per person per day, never the seller's own). */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
              <MetaItem icon="chat">{T.chats(chatCount)}</MetaItem>
              <MetaItem icon="heart">{T.saves(saveCount)}</MetaItem>
              <MetaItem icon="eye">{T.views(listing.viewCount)}</MetaItem>
            </div>
            {/* Counts this visit once it has loaded in the browser (the seller's own visits don't count). */}
            {!isOwner && <ViewCounter listingId={listing.id} />}
          </section>

          {/* D2 actions: Chat (Primary L, fill). Mobile has the fixed action bar instead. */}
          <div className="hidden lg:flex">
            <PrimaryAction listingId={listing.id} isOwner={isOwner} suspended={suspended} className="flex-1" />
            <SaveButton listingId={listing.id} initialSaved={!!savedByViewer} initialCount={saveCount} variant="box" disabled={isOwner} className="ml-3" />
          </div>

          {/* Condition box: surface, radius 12, padding 16, gap 12 (16 desktop) */}
          <div className="flex items-center gap-3 rounded-md bg-surface p-4 lg:gap-4">
            <Icon name="shield-filled" className="text-brand" />
            <div className="flex shrink-0 flex-col gap-0.5">
              <span className="type-body-s text-muted">{T.conditionLabel}</span>
              <Condition level={listing.condition} />
            </div>
            <span className="h-9 w-px shrink-0 bg-line" />
            <p className="type-body-s text-ink lg:type-body-m">{CONDITIONS[listing.condition].description}</p>
          </div>

          {/* Meet box: card, border, radius 12, padding 12, gap 12. Map preview: Naver static map when the seller picked a
              place on the map (and the keys are set), otherwise the brand-soft placeholder. */}
          <div className="flex items-center gap-3 rounded-md border border-line bg-card p-3 lg:gap-4 lg:pl-4">
            <Icon name="pin" className="text-ink" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="type-label-m text-ink-strong">
                {listing.meetSpot ? T.meetNear(listing.meetSpot) : areaLabel(listing.city, listing.district)}
              </span>
              {listing.meetSpot && <span className="type-body-s text-muted">{areaLabel(listing.city, listing.district)}</span>}
            </div>
            {listing.meetSpot && listing.meetLat !== null && listing.meetLng !== null && mapsEnabled() ? (
              <MeetMapPreview lat={listing.meetLat} lng={listing.meetLng} place={listing.meetSpot} />
            ) : (
              <div className="flex h-14 w-[72px] shrink-0 items-center justify-center rounded-sm bg-brand-soft text-brand lg:h-20 lg:w-[120px] lg:rounded-md">
                <Icon name="pin" size={20} filled />
              </div>
            )}
          </div>

          {/* M2 / D2 "report link" (not on your own listing) */}
          {!isOwner && (
            <ReportLink kind="listing" targetId={listing.id} person={{ id: listing.seller.id, name: listing.seller.name }} loggedIn={!!session} />
          )}

          {/* E-Commerce Act Art. 20: shown before the buyer contacts the seller. */}
          <p className="type-meta text-muted">{LEGAL_COPY.notParty}</p>
        </div>
      </div>

      {more.length > 0 && (
        <section className="page-container flex flex-col gap-3 pb-8 lg:gap-6 lg:pb-24">
          <div className="flex items-center justify-between">
            <h2 className="type-h3 text-ink-strong lg:type-h2">{T.moreFrom(sellerFirstName)}</h2>
            <Link href={`/users/${listing.seller.id}`} className="flex items-center gap-0.5 text-ink-strong">
              <span className="type-label-s lg:type-label-m">{T.viewAll}</span>
              <Icon name="chevron-right" size={16} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
            {more.map((l) => (
              <ListingCard key={l.id} href={`/listings/${l.id}`} {...l} />
            ))}
          </div>
        </section>
      )}

      {/* Spacer so the fixed mobile action bar never covers content. */}
      <div className="h-24 lg:hidden" />

      {/* M2 action bar: fixed, card, top border, padding 12/16/28/16, gap 16. */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-line bg-card px-4 pt-3 pb-[max(28px,env(safe-area-inset-bottom))] lg:hidden">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="type-body-s text-muted">{T.priceLabel}</span>
          <span className="type-price-m text-ink-strong">{price}</span>
        </div>
        <PrimaryAction listingId={listing.id} isOwner={isOwner} suspended={suspended} />
      </div>
    </>
  );
}

function Head({ listing, price, categoryLabel, now, isOwner, canOffer }: { listing: ListingDetail; price: string; categoryLabel?: string; now: Date; isOwner: boolean; canOffer: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="type-h2 text-ink-strong lg:type-h1">{listing.title}</h1>
      <div className="flex flex-wrap items-baseline gap-4">
        <span className="type-price-l text-ink-strong">{price}</span>
        {listing.status === "reserved" && <Badge tone="info">Reserved</Badge>}
        {listing.status === "sold" && <Badge tone="neutral">Sold</Badge>}
        {listing.negotiable && !isOwner && canOffer && listing.status === "active" && (
          <MakeOfferButton
            listingId={listing.id}
            listing={{
              title: listing.title,
              price: listing.price,
              thumbUrl: listing.photos[0] ? publicUrl(thumbKeyFor(listing.photos[0].key)) : null,
              sellerName: listing.seller.name,
            }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
        <MetaItem icon="tag">{categoryLabel}</MetaItem>
        <MetaItem icon="pin">{areaLabel(listing.city, listing.district)}</MetaItem>
        <MetaItem icon="clock">{formatTimeAgo(listing.createdAt, now)} ago</MetaItem>
      </div>
    </div>
  );
}

// Buyer: "Chat with seller" (form → startChat: opens or creates the room, works before JS loads). Owner: "Edit listing".
function PrimaryAction({ listingId, isOwner, suspended, className }: { listingId: string; isOwner: boolean; suspended: { until: string | null } | null; className?: string }) {
  if (!isOwner && suspended) return <SuspendedChatButton label={T.chat} until={suspended.until} className={className} />;
  return isOwner ? (
    <Link href={`/listings/${listingId}/edit`} className={buttonStyles({ type: "secondary", className })}>
      {T.edit}
    </Link>
  ) : (
    <form action={startChat.bind(null, listingId)} className={className}>
      <button type="submit" className={buttonStyles({ fullWidth: true })}>
        {T.chat}
      </button>
    </form>
  );
}
