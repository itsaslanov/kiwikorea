import { notFound } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Badge, KakaoVerifiedBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Chip } from "@/components/ui/Chip";
import { Condition } from "@/components/ui/Condition";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { ListingCard } from "@/components/ui/ListingCard";
import { Radio } from "@/components/ui/Radio";
import { Select } from "@/components/ui/Select";
import { SellerRow } from "@/components/ui/SellerRow";
import { SettingsRow } from "@/components/ui/SettingsRow";
import { SocialButton } from "@/components/ui/SocialButton";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Switch } from "@/components/ui/Switch";
import { Tab, Tabs } from "@/components/ui/Tabs";
import { InteractiveDemos } from "./InteractiveDemos";

export const metadata = { title: "UI components" };

// Dev-only showcase of src/components/ui, to compare with Figma 01 Foundations. 404 in production.
const iconNames: IconName[] = [
  "search", "heart", "home", "chat", "plus", "user", "pin", "chevron-left", "chevron-right", "chevron-down",
  "sliders", "bell", "globe", "share", "camera", "send", "shield", "truck", "x", "more", "image", "translate",
  "tag", "clock", "bag", "shield-check", "verified", "star", "shield-filled", "pencil", "copy", "trash",
  "check", "eye", "flag",
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-8">
      <h2 className="type-h2 text-ink-strong">{title}</h2>
      <div className="flex flex-wrap items-start gap-6">{children}</div>
    </section>
  );
}

export default function UiShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-12 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="type-display-xl text-ink-strong">Components · v1</h1>
        <p className="type-body-l text-muted">src/components/ui, matching Figma 01 Foundations.</p>
      </header>

      <Section title="Type scale">
        <div className="flex flex-col gap-3">
          <p className="type-display-xl text-ink">Find it. Sell it. Here.</p>
          <p className="type-display-l text-ink">Second-hand, first class</p>
          <p className="type-h1 text-ink">Electronics near you</p>
          <p className="type-h2 text-ink">Recently added</p>
          <p className="type-h3 text-ink">Seller details</p>
          <p className="type-price-l text-ink-strong">₩180,000</p>
          <p className="type-price-m text-ink-strong">₩45,000</p>
          <p className="type-body-l text-ink">Used for six months. Small scratch on the lid.</p>
          <p className="type-body-m text-ink">Pickup near Hongdae station, or I can ship.</p>
          <p className="type-body-s text-ink">Helper text, field hints, timestamps in chat.</p>
          <p className="type-label-m text-ink">Message seller</p>
          <p className="type-label-s text-ink">Furniture</p>
          <p className="type-meta text-ink">Mapo-gu · 2h · 14 saves</p>
        </div>
      </Section>

      <Section title="Button">
        <Button>Button</Button>
        <Button size="m">Button</Button>
        <Button variant="secondary">Button</Button>
        <Button variant="secondary" size="m">Button</Button>
        <Button variant="tonal">Button</Button>
        <Button variant="tonal" size="m">Button</Button>
        <Button disabled>Disabled</Button>
      </Section>

      <Section title="Chip">
        <Chip>Chip</Chip>
        <Chip selected>Chip</Chip>
      </Section>

      <Section title="ListingCard">
        <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-6">
          {/* States: stats on the meta line appear only above zero; big counts go compact (1.2K). */}
          <ListingCard href="#" title="Wooden desk chair, solid and comfy" price={45000} likes={12} chats={3} views={48} condition="good" meta="Mapo-gu · 2h" />
          <ListingCard href="#" title="Wooden desk chair, solid and comfy" price={45000} likes={12} chats={5} views={210} condition="good" meta="Mapo-gu · 2h" status="reserved" />
          <ListingCard href="#" title="MacBook Air M2, 8GB, barely used" price={980000} likes={31} chats={14} views={1234} condition="new" meta="Seodaemun-gu · 5h" />
          <ListingCard href="#" title="Rice cooker, works but lid is loose" price={15000} likes={0} condition="for_parts" meta="Itaewon · 1d" />
        </div>
      </Section>

      <Section title="Condition">
        <Condition level="new" />
        <Condition level="good" />
        <Condition level="fair" />
        <Condition level="for_parts" />
      </Section>

      <Section title="Input">
        <Input label="Email" name="demo-default" placeholder="you@example.com" className="w-80" />
        <Input label="Email" name="demo-filled" defaultValue="cookie@gmail.com" className="w-80" />
        <Input label="Email" name="demo-error" defaultValue="cookie@" error="Enter a valid email address" className="w-80" />
      </Section>

      <Section title="Form controls">
        <Select label="Area" className="w-[260px]" defaultValue="haeundae">
          <option value="haeundae">Busan · Haeundae-gu</option>
          <option value="mapo">Seoul · Mapo-gu</option>
        </Select>
        <div className="flex flex-col gap-3">
          <Checkbox label="Label" defaultChecked />
          <Checkbox label="Label" />
        </div>
        <div className="flex gap-4">
          <Switch label="Demo on" defaultChecked />
          <Switch label="Demo off" />
        </div>
        <fieldset className="w-[300px]">
          <Radio name="demo-reason" label="Looks like a scam or fake" defaultChecked />
          <Radio name="demo-reason" label="Prohibited item" />
        </fieldset>
      </Section>

      <Section title="Badge">
        <Badge tone="success">Verified</Badge>
        <Badge tone="info">Reserved</Badge>
        <Badge tone="warning">Warned</Badge>
        <Badge tone="danger">Suspended</Badge>
        <Badge tone="neutral">Sold</Badge>
        <KakaoVerifiedBadge />
      </Section>

      <Section title="SocialButton">
        <div className="flex w-[340px] flex-col gap-3">
          <SocialButton provider="kakao" />
          <SocialButton provider="google" />
        </div>
      </Section>

      <Section title="Avatar">
        <Avatar size={32} />
        <Avatar size={48} />
        <Avatar size={72} />
      </Section>

      <Section title="Tabs">
        <Tabs className="w-full">
          <Tab href="#" selected count={4}>
            Listings
          </Tab>
          <Tab href="#" count={23}>
            Reviews
          </Tab>
        </Tabs>
      </Section>

      <Section title="StatusBanner">
        <StatusBanner tone="warning" title="You received a warning" reason="Short reason and what happens next goes here." action={{ label: "Action link", href: "#" }} className="w-[360px]" />
        <StatusBanner tone="suspended" title="Your account is suspended" reason="Short reason and what happens next goes here." action={{ label: "Action link", href: "#" }} className="w-[360px]" />
        <StatusBanner tone="info" title="Link Kakao to start selling" reason="Short reason and what happens next goes here." action={{ label: "Action link", href: "#" }} className="w-[360px]" />
      </Section>

      <Section title="Rows">
        <div className="w-[420px]">
          <SettingsRow label="Email" value="cookie@gmail.com" action={<button type="button">Change</button>} />
          <SettingsRow label="Kakao" value="Linked" badge={<KakaoVerifiedBadge />} href="#" />
        </div>
        <SellerRow href="#" name="Minji K." verified rating={4.9} reviewCount={23} salesCount={18} area="Seoul" className="w-[420px]" />
      </Section>

      <Section title="Code input, BottomSheet, Modal">
        <InteractiveDemos />
      </Section>

      <Section title="Icons">
        {iconNames.map((name) => (
          <span key={name} className="flex w-20 flex-col items-center gap-1 text-ink">
            <Icon name={name} />
            <span className="type-meta text-muted">{name}</span>
          </span>
        ))}
      </Section>
    </main>
  );
}
