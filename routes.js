function tradeRoute(address) {
  try {
    const url = new URL(address);
    if (!["https://www.pathofexile.com", "https://pathofexile.com"].includes(url.origin)) return null;
    const parts = url.pathname.replace(/\/$/, "").split("/").slice(1);
    const [site, mode] = parts;
    if (!["trade", "trade2"].includes(site) || !["search", "exchange"].includes(mode)) return null;
    const live = parts.at(-1) === "live" && parts.length >= 5;
    if (live) parts.pop();
    const segments = parts.slice(2);
    const realms = ["pc", "xbox", "sony", "poe1", "poe2"];
    if (realms.includes(segments[0])) segments.shift();
    if (segments.length === 1 && mode === "search" && url.searchParams.has("q")) {
      const payload = JSON.parse(url.searchParams.get("q"));
      if (!payload?.query || typeof payload.query !== "object" || Array.isArray(payload.query)) return null;
      const normalized = new URL(url.pathname,url.origin);
      normalized.searchParams.set("q",JSON.stringify(payload));
      return {key:normalized.pathname + normalized.search,url:normalized.href,live:false,
        league:decodeURIComponent(segments[0]),game:site === "trade2" ? "PoE 2" : "PoE 1",kind:"Search",id:""};
    }
    if (segments.length !== 2) return null;
    const [leaguePart, id] = segments;
    if (!leaguePart || !/^[a-z0-9_-]+$/i.test(id)) return null;
    const league = decodeURIComponent(leaguePart);
    const key = "/" + parts.join("/");
    return { key, url: url.origin + key, live, league, id,
      game: site === "trade2" ? "PoE 2" : "PoE 1",
      kind: mode === "exchange" ? "Exchange" : "Search" };
  } catch {
    return null;
  }
}

async function bookmarkDestination(route) {
  const url = new URL(route.url);
  if (!url.searchParams.has("q")) return route.url;
  const payload = JSON.parse(url.searchParams.get("q"));
  // The share path encodes only the filters. Keep query URLs with extra settings intact.
  if (Object.keys(payload).some(key => key !== "query" && key !== "sort") ||
      ("sort" in payload && JSON.stringify(payload.sort) !== '{"price":"asc"}')) return route.url;

  const stream = new Blob([JSON.stringify(payload.query)]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const encoded = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""))
    .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  return url.origin + url.pathname.replace(/\/$/,"") + "/" + encoded;
}
