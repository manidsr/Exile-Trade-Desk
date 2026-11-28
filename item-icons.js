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

// Raw gem and flask artwork can contain three horizontal cells.
// Generated CDN images have already been composed by the game renderer.
function createItemThumbnail(url) {
  const image = document.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.draggable = false;
  image.onerror = () => image.remove();
  image.onload = () => {
    const rawFlask = url.includes("/image/Art/2DItems/Flasks/");
    const rawGem = url.includes("/image/Art/2DItems/Gems/");
    const ratio = image.naturalWidth / image.naturalHeight;
    const strip = (rawFlask && Math.abs(ratio - 1.5) < 0.01) ||
      (rawGem && Math.abs(ratio - 3) < 0.01);
    if (!strip) return;
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth / 3;
    canvas.height = image.naturalHeight;
    canvas.setAttribute("aria-hidden","true");
    const context = canvas.getContext("2d");
    if (!context) { image.remove(); return; }
    // Empty bottle, contents or gem, then the foreground frame or ornament.
    for (const cell of [1,2,0]) {
      context.drawImage(image,cell * canvas.width,0,canvas.width,canvas.height,
        0,0,canvas.width,canvas.height);
    }
    image.replaceWith(canvas);
  };
  image.src = url;
  return image;
}
