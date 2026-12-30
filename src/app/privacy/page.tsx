// Real privacy policy authored 2026-07-13 against how the site actually works
// post user-accounts-v1: in-browser-only geolocation, Supabase Auth accounts
// (email + display name), suggest-an-edit submissions (optional name/email +
// /24-truncated IP), and the processors we send data to. Google Analytics 4
// (added Dec 2026) sets first-party analytics cookies; no advertising cookies.
//
// page.test.tsx guards the location copy and the contact email against
// regressing; keep those phrasings if you edit.

import { CONTACT_EMAIL } from "@/lib/photos";

export const dynamic = "force-static";

export const metadata = {
  title: "Privacy — PA Skateparks",
  description:
    "How Pennsylvania Skateparks handles your location, account details, suggested edits, and cookies.",
};

export default function PrivacyPage() {
  return (
    <main id="main" className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold">Privacy</h1>
      <p className="mt-2 text-sm text-neutral-600">Last updated: December 2026</p>

      <p className="mt-6">
        Pennsylvania Skateparks is a directory of skateparks across the state. We keep the amount of
        personal data we collect deliberately small. This page explains exactly what we collect,
        why, and who processes it.
      </p>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Your location</h2>
        <p className="mt-2">
          The homepage offers a “Find parks near me” button. When you tap it, your browser asks
          whether to share your device&rsquo;s location with this site.
        </p>
        <p className="mt-2">
          If you grant permission, your coordinates are used <em>only inside your browser</em>, to
          sort the list of parks by distance. We do not send your location to our servers. We do not
          store it. We do not transmit it anywhere. We do not share it with anyone. If you reload
          the page, the sort resets and we ask again the next time you tap the button.
        </p>
        <p className="mt-2">
          If you deny permission, the filter input above the park list works as a fallback &mdash;
          you can type a city or part of a park name to narrow the list without sharing your
          location.
        </p>
        <p className="mt-2">
          You can revoke browser location permission for this site at any time from your
          browser&rsquo;s site settings.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Accounts</h2>
        <p className="mt-2">
          You can browse the entire site without an account. If you choose to create one, we collect
          your email address, a display name, and, if you tell us, whether you are a parent, a
          skater, or both. Accounts are for people 13 and older. There are no passwords: you sign in
          with a link or code we email you, or with Google. If you use Google, it also shares your
          name and profile picture link with our authentication provider (Supabase), which stores
          them with your account. We don&rsquo;t show them on the site.
        </p>
        <p className="mt-2">Your profile picture is generated from your initials.</p>
        <p className="mt-2">
          We use your email only to operate your account &mdash; signing you in. We do not send
          marketing email, and we do not sell or share your email address. You can delete your
          account at any time by emailing us at the address below; deleting it removes your profile
          and display name.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Photos and notes you add</h2>
        <p className="mt-2">
          Photos and notes you send are private until we approve them. Once we&rsquo;ve approved a
          few of your photos, new photos and notes go on the site right away. They appear publicly
          on the park&rsquo;s page with your display name. We may also show your photos on our
          social media with your display name. We remove hidden details from every photo, including
          where it was taken.
        </p>
        <p className="mt-2">
          You can add your Instagram name to your account. We only show it publicly if you choose to
          link it to your name.
        </p>
        <p className="mt-2">
          You can delete your photos from your account page at any time. Copies may stay in caches
          for a short time. If you delete your account, anything still waiting is deleted. Approved
          photos and notes stay on the site without your name, unless you delete the photos first.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Suggesting an edit</h2>
        <p className="mt-2">
          Each park page has a “Suggest an edit” form so you can help us keep park details accurate.
          The only required field is your suggested change. Your name and email are optional &mdash;
          provide them only if you&rsquo;d like us to be able to follow up.
        </p>
        <p className="mt-2">
          Some park pages also ask quick questions, like whether the park has lights. You can answer
          without giving your name. If you add a name or Instagram handle for credit, we may show it
          on the site. Email us at the address below to have it removed.
        </p>
        <p className="mt-2">
          To reduce spam, when a suggestion is submitted we store a shortened version of your IP
          address (the last portion is discarded, so it cannot identify a specific device). We use
          suggestions to review and update park information.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Cookies &amp; analytics</h2>
        <p className="mt-2">
          We use Google Analytics to count visits and see which pages people find useful. It sets a
          few cookies that tell repeat visits apart, and Google receives basic details such as the
          pages you view, your approximate area, and your browser type. We do not use it to identify
          you, and we do not set advertising cookies. You can opt out with Google&apos;s{" "}
          <a href="https://tools.google.com/dlpage/gaoptout" className="underline">
            browser add-on
          </a>
          .
        </p>
        <p className="mt-2">
          If you sign in, we set a single essential cookie that keeps you logged in as you move
          between pages. It is not used for tracking, and it is not set unless you have an account
          and are signed in.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Who processes your data</h2>
        <p className="mt-2">
          We rely on a few service providers to run the site. They process data on our behalf and
          only for the purposes above:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong>Supabase</strong> &mdash; database and account authentication (stores your
            account details, photos and suggested edits).
          </li>
          <li>
            <strong>Vercel</strong> &mdash; website hosting and delivery.
          </li>
          <li>
            <strong>Resend</strong> &mdash; sends sign-in emails.
          </li>
          <li>
            <strong>Google</strong> &mdash; signs you in, if you choose &ldquo;Continue with
            Google&rdquo;.
          </li>
          <li>
            <strong>Cloudflare</strong> &mdash; checks that you&rsquo;re not a robot when you open
            the sign-in page, or if a new account adds many photos in a day.
          </li>
          <li>
            <strong>Google Analytics</strong> &mdash; anonymous visit statistics (see Cookies &amp;
            analytics above).
          </li>
        </ul>
        <p className="mt-2">We do not sell your personal data.</p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Contact</h2>
        <p className="mt-2">
          Questions about your privacy, or want your account or data deleted? Email us at{" "}
          <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </main>
  );
}
