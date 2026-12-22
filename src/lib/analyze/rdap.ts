import { registrableDomain } from "./domain";

interface RdapEvent {
  eventAction?: string;
  eventDate?: string;
}

/**
 * Looks up the domain's registration date via RDAP (free, no key).
 * rdap.org redirects to the authoritative registry server.
 */
export async function getDomainRegisteredAt(domain: string): Promise<string | null> {
  const name = registrableDomain(domain);
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(name)}`, {
      // The service refuses requests that don't name their client.
      headers: { accept: "application/rdap+json, application/json", "user-agent": "ProgramDirectoryBot/1.0" },
      redirect: "follow",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { events?: RdapEvent[] };
    const reg = data.events?.find((e) => e.eventAction === "registration")?.eventDate;
    return reg ? new Date(reg).toISOString() : null;
  } catch {
    return null;
  }
}
