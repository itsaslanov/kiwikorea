import { siteConfig } from "@/config/site";
import { EMAIL_CODE } from "@/constants/auth";
import { MODERATION } from "@/constants/admin";
import { NOTIFICATIONS } from "@/constants/notifications";
import { ACCOUNT_DELETION } from "@/constants/profile";
import { CONTACT, CONTACT_SENTENCE, type LegalDoc } from "./types";

// Keep this in sync with what the code really stores (prisma/schema.prisma), deletes (src/lib/account/deletion.ts)
// and which outside services it uses. Structure follows PIPA Art. 30 (privacy policy contents) and Art. 28-8
// (overseas transfer): items, purposes, retention, destruction, outsourcing, transfers abroad, rights, officer,
// automated decisions, cookies, safety measures, remedies, changes.
const N = siteConfig.name;
const L = siteConfig.legal;

export const PRIVACY: LegalDoc = {
  title: "Privacy Policy",
  intro: `This policy explains what personal information ${N} collects, why, who else handles it, how long we keep it and what you can do about it. It follows the Korean Personal Information Protection Act (PIPA) and its Enforcement Decree.`,
  sections: [
    {
      id: "who",
      title: "1. Who is responsible",
      blocks: [
        `${N} is run by ${L.operator}, who decides how your information is used and is also the privacy officer (개인정보 보호책임자).`,
        { list: [`Privacy officer: ${L.operator}`, `Contact: ${L.contactEmail || "to be added before launch"}`] },
        `${CONTACT_SENTENCE} for anything about your personal information, including requests, questions and complaints.`,
      ],
    },
    {
      id: "collect",
      title: "2. What we collect and how",
      blocks: [
        "When you sign up and set up your account (you type these in):",
        {
          list: [
            `Required: email address, to sign you in (with a ${EMAIL_CODE.length}-digit code, or through Kakao or Google) and to contact you about your account.`,
            "Required: display name and your area (city and district), shown on your profile and listings.",
            "Optional: a profile photo.",
            "The time you accepted the Terms and this policy.",
          ],
        },
        "If you choose to sign in with, or link, a Kakao or Google account (you agree to this on their screen):",
        {
          list: [
            "Kakao (Kakao Corp.): your Kakao account ID (a number), the email address of your Kakao account and your Kakao nickname.",
            "Google (Google LLC): your Google account ID, email address and name.",
            "We use the account ID to sign you in and to show that your account is linked to Kakao (the Verified badge; one Kakao account can belong to only one account here). The nickname or name is only suggested as your display name, which you can change. We don't receive your password, and we don't ask Kakao or Google for your profile photo, phone number, friends, age or gender.",
            "We don't keep the sign-in keys (access tokens) Kakao or Google send us, so we can't read or do anything in your Kakao or Google account.",
          ],
        },
        "When you use the service:",
        {
          list: [
            "Listings: title, description, price, condition, category, photos, area and an optional meet-up spot. If you pick the spot from the map search, we also store that place's map position (a public place such as a station, never your home) and show it on a map on the listing.",
            "If you tap \"Use my current location\", your browser asks for your permission and sends your current position once. We send it to NAVER Cloud only to find your city and district, then discard it: we don't store or log your position.",
            "Chat messages and price offers, items you save, reviews you give and receive, who you marked as the buyer of a sold item, people you block, and reports you send or that are made about you.",
            "Moderation records: warnings, suspensions, bans and hidden content, with the reason.",
            "If you edit or delete a chat message, the other person sees the new text or \"This message was deleted\", but we keep the text as you first sent it, privately, so a report about that message can still be checked. Only our moderators see it, and only when the message is reported.",
            "Notifications we show you in the app (for example a new message, an offer, a review or a price drop on an item you saved). They only point to the message, listing or review; they don't copy its text.",
          ],
        },
        "Automatically, to keep you signed in and protect the service:",
        {
          list: [
            "Your IP address, browser type (user agent) and sign-in times, stored with your login session.",
            "Short-lived counters per account, per IP address and per email address (addresses stored scrambled) that limit how many login codes can be sent and how often you can post, message, upload and report, and that count a listing view only once a day.",
            "Basic server logs of page requests (IP address, page, time), kept by our hosting provider for a short time.",
          ],
        },
        "We don't collect your phone number, resident registration number, ID or real-name verification, exact address, or payment details, we don't store your device location (GPS), and we don't use advertising or analytics trackers. We don't ask for sensitive information (such as health or beliefs); please don't put it in listings or chats.",
      ],
    },
    {
      id: "why",
      title: "3. Why we use it, and on what legal basis",
      blocks: [
        {
          list: [
            "To provide the service you signed up for: sign-in, listings, search by area, chats, offers, saves and reviews. Legal basis: necessary to perform our agreement with you (PIPA Art. 15(1)(4)).",
            "To keep people safe: handle reports, block users, prevent scams, spam and abuse, limit login attempts and enforce the Terms. Legal basis: our and other users' clearly legitimate interest in a safe service (PIPA Art. 15(1)(6)), and our agreement with you.",
            "To answer you when you contact us, and to meet legal obligations, such as lawful requests from authorities (PIPA Art. 15(1)(2)).",
          ],
        },
        "We don't use your information for advertising or marketing, and we don't send marketing emails. We only use it for the purposes above; if that ever changes, we'll ask for your consent first.",
      ],
    },
    {
      id: "public",
      title: "4. What other people can see",
      blocks: [
        "Anyone can see your display name, profile photo, area (city and district), the year you joined, your listings, your number of sales, reviews and ratings about you, and whether your account is linked to Kakao (the Verified badge). Your Kakao or Google account ID, email and nickname are never shown.",
        "The person you chat with sees your messages and offers. Your email address is never shown to other users, and we never show your exact address.",
      ],
    },
    {
      id: "third-parties",
      title: "5. Sharing with third parties",
      blocks: [
        "We don't sell, rent or give your personal information to third parties for their own use.",
        "The only exception is when the law requires it, for example a court order, a warrant or another request made under Korean law. We check that such a request is lawful and share only what it requires.",
      ],
    },
    {
      id: "providers",
      title: "6. Service providers and transfers abroad",
      blocks: [
        "We use these companies to run the service (처리위탁). They may only use your information to do that work for us, under their contracts with us, and must keep it secure:",
        {
          list: [
            "Supabase Pte. Ltd.: database and photo storage. Servers in Tokyo, Japan. All the information in section 2, kept as described in section 7. Contact: privacy@supabase.com.",
            "Vercel Inc.: website hosting and our server code. Servers in Tokyo, Japan, with pages delivered from the location nearest to you. Your IP address and the pages you request, in short-lived server logs. Contact: privacy@vercel.com.",
            "NAVER Cloud Corp.: maps on listings, place search for meet-up spots, and finding your city and district when you tap \"Use my current location\". Servers in Korea. Your search words and, when you use it, your position for that one lookup; when a map is shown, your browser loads it from NAVER, which sees your IP address. Contact: https://www.ncloud.com/support/question.",
            "Plus Five Five, Inc. (Resend): sends login-code emails. Servers in Japan and the United States. Your email address and the code, kept only as long as needed to deliver the email and keep delivery records. Contact: support@resend.com.",
            "Ably Realtime Ltd.: live updates while you're logged in (new messages, \"typing…\", notifications, account notices). Servers in several countries; your browser connects to the nearest one. Your user ID, the IDs of the chats you have open, whether you're typing, and your IP address for the connection. Never the text of your messages: the site loads those from our own servers. Updates are passed on and not stored. Contact: https://ably.com/privacy.",
            "Google LLC (Gemini API): when you use AI auto-fill on the sell form, it analyzes the photos you uploaded to suggest a title, category, price, condition and description. Servers outside Korea. The photos you choose, sent for that one request; we don't attach your name or email to the request. Contact: https://support.google.com/policies/answer/9114977.",
          ],
        },
        "Kakao and Google are not our service providers for signing in: when you choose to sign in or link with them, you sign in on their own site under their own privacy policies, and they send us the items listed in section 2. We don't send them your information for signing in.",
        "These servers are outside Korea, so your information is transferred abroad (국외 이전). How: over encrypted internet connections, each time you use the service (for example when you sign in, post or chat). We rely on PIPA Art. 28-8(1)(3): the transfer is needed to provide the service you signed up for, and we tell you about it in this policy. The providers keep the information only as long as described in section 7, or until our contract with them ends.",
        "You can refuse the transfer by not creating an account, or by deleting it. We can't run the service without these providers, so you then won't be able to use it. AI auto-fill is optional: you can leave it unused and type the listing details yourself.",
        "If we add or change a provider, we'll update this section before the change.",
      ],
    },
    {
      id: "retention",
      title: "7. How long we keep it",
      blocks: [
        {
          list: [
            "Your account information, including a linked Kakao or Google account ID: until you delete your account.",
            `Login codes: they expire after ${EMAIL_CODE.expiresInSeconds / 60} minutes and are stored only in scrambled (hashed) form.`,
            "Sign-in sessions (with IP address and browser type): until you log out or the session expires after 7 days without use.",
            "Limit and view counters: until their window ends, at most a day. A listing keeps only its total number of views, not who viewed it.",
            `Notifications: until you delete your account; ones you've already read are deleted after ${NOTIFICATIONS.keepDays} days.`,
            "The original text of a chat message you edited or deleted: as long as the message exists, and wiped when your account is deleted.",
          ],
        },
        `When you delete your account, it is hidden and you are logged out everywhere straight away. You can restore it by logging in within ${ACCOUNT_DELETION.graceDays} days. After that we permanently delete your name, email address, profile photo, area, your listings' text and photos, your saved items, your notifications and your logins (including any linked Kakao or Google account).`,
        "Some records stay after that, without your name, because other people rely on them: messages you sent in chats (shown as from a deleted user, for as long as the other person's chat exists), reviews you wrote, and reports and moderation records. We keep moderation records to protect other users, for example to stop someone who was banned from coming back, and to handle disputes and lawful requests.",
        "If a law requires us to keep certain records for longer, we keep only those, separately from other data, only for the required time, and we list them here.",
      ],
    },
    {
      id: "destruction",
      title: "8. How we delete it",
      blocks: [
        "When the retention period ends or the purpose is achieved, we delete the information without delay, and at the latest within 5 days.",
        "Information in our database is erased so that it can't be restored, and photo files are deleted from storage. We don't keep paper records. Deleted information isn't kept in backups.",
      ],
    },
    {
      id: "rights",
      title: "9. Your rights and how to use them",
      blocks: [
        "You can ask to see your personal information, to correct or delete it, or to stop processing it, and you can withdraw your consent at any time. Much of this you can do yourself:",
        { list: ["Edit your name, photo and area in Settings.", "Delete listings in My listings.", "Delete your whole account in Settings → Delete account."] },
        `For anything else, ${CONTACT}. A legal representative or someone you authorise can also make the request for you, with proof of the authority. We'll reply within 10 days. If we can't do what you asked, for example because a law requires us to keep the information or because it would harm someone else's rights, we'll explain why and how you can object.`,
      ],
    },
    {
      id: "automated",
      title: "10. Automatic decisions",
      blocks: [
        `One thing happens automatically: a listing reported by ${MODERATION.autoHideReporters} different people is hidden until we review it. Nothing else, such as warnings, suspensions or bans, is decided by a computer alone; a person decides.`,
        `If one of your listings was hidden this way, you can ask us to explain why and to review it by a person: ${CONTACT}.`,
      ],
    },
    {
      id: "cookies",
      title: "11. Cookies",
      blocks: [
        "We use only the cookies that keep you signed in and secure. They're needed for the service to work. We don't use advertising or analytics cookies.",
        "You can block or delete cookies in your browser settings, but then you won't be able to stay signed in.",
      ],
    },
    {
      id: "children",
      title: "12. Children and minors",
      blocks: [
        `${N} is for people aged ${L.minimumAge} and over. We don't knowingly collect information from children under ${L.minimumAge}, because that needs a parent's consent under PIPA. If we learn that a child under ${L.minimumAge} has an account, we delete it.`,
        "If you're under 19, please talk to a parent or guardian before buying or selling.",
      ],
    },
    {
      id: "security",
      title: "13. How we protect it",
      blocks: [
        {
          list: [
            "All connections are encrypted (HTTPS), and data is encrypted where it is stored by our providers.",
            "There are no passwords to steal: sign-in uses one-time codes that expire quickly, with a limited number of tries and limits on how many can be sent.",
            "The database can't be reached directly from the internet by other apps, storage keys stay on our servers, and access to provider accounts is protected.",
            "Only the operator can open the admin area, and every admin action is recorded in an audit log.",
            "We collect as little as we can, and our code is reviewed before it goes live.",
          ],
        },
        "If a leak of personal information happens, we'll tell the affected users and report it to the authorities as PIPA requires.",
      ],
    },
    {
      id: "help",
      title: "14. Where else you can get help",
      blocks: [
        "If you're not happy with our answer, or want advice, you can contact:",
        {
          list: [
            "Personal Information Dispute Mediation Committee: kopico.go.kr, call 1833-6972",
            "Personal Information Infringement Report Center (KISA): privacy.kisa.or.kr, call 118",
            "Supreme Prosecutors' Office, cybercrime: spo.go.kr, call 1301",
            "Korean National Police Agency, cyber bureau: ecrm.police.go.kr, call 182",
          ],
        },
      ],
    },
    {
      id: "changes",
      title: "15. Changes to this policy",
      blocks: [
        "If we change this policy, we'll show a notice on the site at least 7 days before the change takes effect (30 days for important changes, such as new kinds of information or new providers). The date at the top shows when it last changed.",
        `This version takes effect on ${L.lastUpdated}.`,
      ],
    },
  ],
};
