import type { ContactPerson } from "@/lib/types";
import { MailIcon, XIcon } from "./channel-icons";

/** Decorative. Always pair with the channel's name in text. */
export function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="2" y="2" width="20" height="20" rx="3" fill="#0a66c2" />
      <path fill="#fff" d="M5.3 9.6h2.9v9H5.3zM6.75 5.2a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4ZM10 9.6h2.8v1.24c.4-.75 1.4-1.5 2.85-1.5 2.95 0 3.5 1.9 3.5 4.45v4.81h-2.9v-4.3c0-1.05 0-2.35-1.45-2.35s-1.7 1.1-1.7 2.25v4.4H10z" />
    </svg>
  );
}

const day = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function PeopleContacts({ people, heading }: { people: ContactPerson[]; heading: string }) {
  return (
    <section className="my-4 border-t border-line pt-4">
      <h3 className="font-medium">{heading}</h3>
      <ul className="divide-y divide-line">
        {people.map((person) => (
          <li key={person.name} className="space-y-1 py-3">
            <p className="font-medium">{person.name}</p>
            <p className="text-muted">{person.title}{person.focus && `. ${person.focus}`}</p>
            {person.email && (
              <div>
                <a href={"mailto:" + person.email} className="inline-flex items-center gap-2 underline wrap-anywhere">
                  <MailIcon className="size-4 shrink-0" />{person.email}
                </a>
                <p className="text-xs text-muted">
                  {person.checkedAt ? `Work email. Mailbox checked ${day(person.checkedAt)}.` : "Published work email."}
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {person.linkedin && (
                <a href={person.linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline">
                  <LinkedInIcon className="size-4 shrink-0" />LinkedIn
                </a>
              )}
              {person.x && (
                <a href={person.x} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline">
                  <XIcon className="size-3.5 shrink-0" />{"@" + person.x.split("/")[3]}
                </a>
              )}
              <a href={person.emailSource ?? person.source} target="_blank" rel="noopener noreferrer" className="text-xs leading-5 text-muted underline">
                View source ↗
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Contact one person whose focus fits your startup. Keep it short and personal.</p>
    </section>
  );
}
