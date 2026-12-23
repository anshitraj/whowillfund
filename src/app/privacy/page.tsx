import type { Metadata } from "next";
import Link from "next/link";
import { CookieSettingsLink } from "@/components/consent";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: `What ${SITE.name} stores, why, and how to change your choices.`,
};

const UPDATED = "2026-12-21";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-12 pb-24">
      <h1 className="font-display text-[32px] font-medium tracking-tight">Privacy policy</h1>
      <p className="mt-2 text-sm text-subtle">Last updated {UPDATED}</p>

      <div className="mt-10 space-y-9 text-[15px] leading-relaxed text-muted [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-medium [&_h2]:text-fg [&_li]:mt-1.5 [&_strong]:font-medium [&_strong]:text-fg [&_ul]:list-disc [&_ul]:pl-5">
        <section>
          <h2>The short version</h2>
          <p>
            You can browse {SITE.name} without an account. Sign in to save drafts and use a paid plan. We don&apos;t show
            ads or sell your data. We never send a pitch or submit an application for you.
          </p>
        </section>

        <section>
          <h2>What we store, and why</h2>
          <ul>
            <li>
              <strong>Domains you check.</strong> When you paste a domain, we fetch that public website and use AI to
              work out its stage and sector. We keep the result so repeat checks are instant.
            </li>
            <li>
              <strong>Idea descriptions.</strong> We send the description to our AI provider to suggest a startup
              profile. We keep the result in your browser. Leave out confidential information.
            </li>
            <li>
              <strong>Your startup profile.</strong> Search details stay in your browser. When you save a pitch profile,
              we store it with your account so you can edit it and reuse it across devices. We check your company website for a logo.
            </li>
            <li>
              <strong>Account.</strong> You can sign in with a code sent to your email. Google sign-in gives us your
              name, email and profile picture. We use Resend to deliver codes, welcome messages and purchase
              confirmations to your email address. A secure cookie keeps you signed in for up to 30 days.
              If you add a passkey, we store its public key, identifier and sign-in counter.
              Your fingerprint, face scan or PIN stays on your device.
            </li>
            <li>
              <strong>Pitch decks.</strong> When you choose a PDF, our AI provider processes it to extract details for your review.
              We save only the profile you approve. We don’t store the PDF.
            </li>
            <li>
              <strong>Application drafts.</strong> We send your company details and the selected program’s requirements
              to our AI provider to generate a draft. We save the profile, draft and status with your account so you can
              reopen and revise them. Include only information you’re comfortable sharing.
            </li>
            <li>
              <strong>Email alerts.</strong> If you opt in on Free or have alerts enabled on a paid plan, we match your saved profile with our listings and email you
              new matches and deadlines through Resend. We record which programs we told you about so we don’t repeat them.
              Turn alerts off from any alert email or your dashboard.
            </li>
            <li>
              <strong>Payments and plans.</strong> Dodo Payments handles one-time purchases and
              subscriptions. We use payment records to confirm your plan and count your applications. We track which programs you’ve drafted for so that revisions stay free. We don’t store your card
              details.
            </li>
            <li>
              <strong>Support.</strong> We save your reply address, topic and message to respond to requests.
              If you ask about a plan launch, we use that address to notify you about the plan.
            </li>
          </ul>
        </section>

        <section>
          <h2>When you copy a prompt or pitch</h2>
          <p>
            Review the text before pasting it into an AI agent, application form or email. It may include company and
            founder details. Once you share it with another service, that service’s privacy policy applies.
          </p>
        </section>

        <section>
          <h2>Contacts we list</h2>
          <p>
            We show paying members professional contacts for funding programs: names, roles, work emails, office phone
            numbers and public LinkedIn or X profiles. They come from official websites, public search results and business
            contact services. We don’t list private phone numbers or home addresses. If you’re listed,{" "}
            <Link className="underline" href="/contact?topic=privacy">ask us to correct or remove your details</Link>.
          </p>
        </section>

        <section>
          <h2>Cookies and similar storage</h2>
          <ul>
            <li>
              <strong>Essential storage.</strong> We use a session cookie for sign-in and save your profile and privacy
              choices in this browser.
            </li>
            <li>
              <strong>Optional analytics.</strong> With your permission, Vercel counts page views and PostHog
              uses a random ID in browser storage to measure searches, result counts, sign-ins, drafts, feedback,
              error counts and purchases.
              If you opt in at checkout, Dodo receives this ID so we can count confirmed purchases for that visit.
              We exclude search terms, form contents, email addresses and draft text from analytics. Session recording is off.
            </li>
          </ul>
          <p className="mt-3">
            Change your choice at any time in{" "}
            <CookieSettingsLink className="text-fg underline underline-offset-4 hover:opacity-80" />.
          </p>
        </section>

        <section>
          <h2>Who processes data for us</h2>
          <ul>
            <li>Vercel (hosting, analytics and AI Gateway when enabled)</li>
            <li>PostHog (optional product analytics in the US)</li>
            <li>Neon (database)</li>
            <li>Google (sign-in)</li>
            <li>Resend (sign-in codes and account emails)</li>
            <li>Google Gemini or Vertex AI (matching and drafting)</li>
            <li>Exa (public website search)</li>
            <li>Dodo Payments (billing)</li>
          </ul>
        </section>

        <section>
          <h2>Your rights</h2>
          <p>
            <Link className="underline" href="/contact?topic=privacy">Ask to see or correct your information</Link> or{" "}
            <Link className="underline" href="/contact?topic=delete">request account deletion</Link>.
            We confirm your identity before changing or deleting account data. Tell us if you also want us to
            remove a support request. We may retain transaction records needed to handle payments and disputes.
            Clear site data in your browser to remove local copies.
          </p>
        </section>

        <p className="border-t border-line pt-6 text-sm">
          Program details on {SITE.name} come from official public sources.{" "}
          <Link href="/" className="text-fg underline underline-offset-4">
            Back to search
          </Link>
        </p>
      </div>
    </div>
  );
}
