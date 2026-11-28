// Generated CDN paths include the art path and rendering options in their first segment.
function tradeItemIcon(input) {
  if (typeof input !== "string" || input.length > 4096) return null;
  const source = input.trim().replace(/^src\s*=\s*(["'])(.*?)\1$/i,"$2").replace(/^https\\:/i,"https:");
  try {
    const url = new URL(source);
    if (url.origin !== "https://web.poecdn.com" || url.username || url.password) return null;
    let art;
    let fractured = false;
    const generated = /^\/gen\/image\/([\w=-]+)\/[\da-f]+\/[^/]+\.png$/i.exec(url.pathname);
    if (generated) {
      const data = JSON.parse(atob(generated[1].replace(/-/g,"+").replace(/_/g,"/")));
      const config = Array.isArray(data) && data.find(part => typeof part?.f === "string");
      art = config?.f;
      fractured = config?.fractured === true;
    } else {
      art = decodeURIComponent(url.pathname).replace(/^\/image\/Art\//,"").replace(/\.png$/i,"");
      if (!url.pathname.startsWith("/image/Art/") || !/\.png$/i.test(url.pathname)) return null;
    }
    if (!/^2DItems\/[^/]+\/.+/.test(art || "")) return null;
    const parts = art.split("/");
    const category = parts.at(-2).replace(/([a-z])([A-Z])/g,"$1 $2");
    const label = parts.at(-1) === "WhispersofInfinity" ? "Whispers of Infinity" : category;
    return {url:url.origin + url.pathname, label:label + (fractured ? " · Fractured" : "")};
  } catch { return null; }
}

function resultItemIcon() {
  const images = document.querySelectorAll(".resultset .row img, .results .result img, [data-id].row img");
  for (const image of images) {
    const icon = tradeItemIcon(image.currentSrc || image.src);
    if (icon) return icon;
  }
  return null;
}
