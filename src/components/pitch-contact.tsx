import type { Program } from "@/lib/types";

export function PitchContact({ program }: { program: Pick<Program, "type" | "pitch" | "pitchPartners"> }) {
  if (program.type !== "venture") return null;
  const route = program.pitch;
  const people = program.pitchPartners;
  return (
    <div className="my-4 space-y-1 text-sm leading-relaxed wrap-anywhere text-muted">
      {route?.email ? (
        <>
          <p className="font-medium text-fg">Pitch email</p>
          <a className="underline underline-offset-4" href={`mailto:${route.email}`}>{route.email}</a>
          {route.note && <p>{route.note}</p>}
          <a className="inline-block hover:underline" href={route.source} target="_blank" rel="noopener noreferrer">
            View the firm’s instructions ↗
          </a>
        </>
      ) : route ? (
        <p>
          <a className="inline-block text-fg underline underline-offset-4" href={route.source} target="_blank" rel="noopener noreferrer">
            Online application instructions ↗
          </a>
        </p>
      ) : people?.length ? null : (
        <p>No confirmed pitch email. Check the firm’s website for how to reach its investment team.</p>
      )}
      {!!people?.length && (
        <details className="mt-3 border-y border-line py-3">
          <summary className="cursor-pointer font-medium text-fg">
            Direct investor contacts ({people.length})
          </summary>
          <p className="pt-2">Choose one person whose invitation fits your startup. Check before sharing a deck.</p>
          <ul className="divide-y divide-line">
            {people.map((person) => (
              <li key={person.email} className="space-y-1 py-3">
                <p className="font-medium text-fg">{person.name}</p>
                <p>{person.focus}</p>
                <p className="text-xs leading-relaxed">{person.invitation}</p>
                <a href={`mailto:${person.email}`} className="block text-fg underline underline-offset-4">{person.email}</a>
                <a href={person.source} target="_blank" rel="noopener noreferrer" className="inline-block hover:underline">
                  Read the invitation ↗
                </a>
                {person.profile && <a href={person.profile} target="_blank" rel="noopener noreferrer" className="ml-3 inline-block hover:underline">
                  Investor bio ↗
                </a>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
