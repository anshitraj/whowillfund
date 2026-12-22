/** Accept share links to individual videos. Never fetch the URL or change sharing permissions. */
export function isPitchVideoUrl(value: string): boolean {
  if (value.length > 2048 || /\s/.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const { hostname, pathname, searchParams } = url;
  const id = /^[\w-]+$/;
  switch (hostname) {
    case "drive.google.com":
      return (
        /^\/file\/(?:u\/\d+\/)?d\/[\w-]+(?:\/(?:view|preview|edit))?\/?$/.test(pathname) ||
        (pathname === "/open" && id.test(searchParams.get("id") ?? ""))
      );
    case "youtube.com":
    case "www.youtube.com":
    case "m.youtube.com":
      return (
        (pathname === "/watch" && id.test(searchParams.get("v") ?? "")) ||
        /^\/(?:shorts|live|embed)\/[\w-]+\/?$/.test(pathname)
      );
    case "youtu.be":
      return /^\/[\w-]+\/?$/.test(pathname);
    case "loom.com":
    case "www.loom.com":
      return /^\/(?:share|embed)\/[\w-]+\/?$/.test(pathname);
    default:
      return false;
  }
}
