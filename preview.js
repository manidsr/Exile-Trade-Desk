// Look up display names only when a preview contains stat filters.
const statCatalogs = new Map();
function statCatalog(game) {
  const api = game === "PoE 2" ? "trade2" : "trade";
  if (!statCatalogs.has(api)) {
    const catalog = fetch("/api/" + api + "/data/stats").then(async response => {
      if (!response.ok) throw new Error("Stat names unavailable");
      const labels = new Map();
      for (const group of (await response.json()).result) {
        for (const entry of group.entries) labels.set(entry.id, entry.text);
      }
      return labels;
    }).catch(() => new Map());
    statCatalogs.set(api, catalog);
  }
  return statCatalogs.get(api);
}

function previewValue(value) {
  if (typeof value !== "object" || !value) return String(value ?? "");
  return [value.min != null && "≥ " + value.min, value.max != null && "≤ " + value.max,
    value.option != null && String(value.option)].filter(Boolean).join(" ");
}

function summarizeFilters(query, labels) {
  const lines = [];
  const label = key => key.replace(/_/g," ").replace(/^./,c => c.toUpperCase());
  for (const key of ["name","type","term","status"]) {
    const value = query[key];
    if (value) lines.push(label(key) + " · " + (value.discriminator ? value.option + " (" + value.discriminator + ")" : previewValue(value)));
  }
  for (const group of Object.values(query.filters || {})) {
    if (!group || group.disabled) continue;
    for (const [key,value] of Object.entries(group.filters || {})) {
      lines.push(label(key) + " · " + previewValue(value));
    }
  }
  for (const group of query.stats || []) {
    if (!group || group.disabled) continue;
    const filters = (group.filters || []).filter(stat => stat?.id && !stat.disabled);
    if (!filters.length) continue;
    const names = {and:"All of",count:"Count",not:"Exclude",if:"If",pseudo:"Pseudo",weight:"Weighted sum"};
    lines.push((names[group.type] || label(group.type || "Stats")) +
      (group.value ? " " + previewValue(group.value) : "") + " (" + filters.length + ")");
    for (const stat of filters) {
      lines.push("  " + (labels.get(stat.id) || stat.id) + " " + previewValue(stat.value));
    }
  }
  return lines.length > 12 ? [...lines.slice(0,12),"… +" + (lines.length-12) + " more lines"] : lines;
}

function attachFilterPreview(link, info) {
  let timer;
  const tip = () => link.getRootNode().querySelector?.("#filter-preview");
  function hide() {
    clearTimeout(timer);
    if (link.hasAttribute("aria-describedby")) {
      link.removeAttribute("aria-describedby");
      const box = tip();
      if (box) box.hidden = true;
    }
  }
  async function show() {
    const box = tip();
    if (!box || !link.isConnected) return;
    const active = () => link.isConnected && link.hasAttribute("aria-describedby") && !box.hidden;
    link.getRootNode().querySelector('[aria-describedby="filter-preview"]')?.removeAttribute("aria-describedby");
    link.setAttribute("aria-describedby",box.id);
    box.hidden = false;
    function paint(lines) {
      if (!active()) return;
      box.textContent = [info.game + " · " + info.league,...lines].join("\n");
      const rect = link.getBoundingClientRect();
      box.style.top = Math.max(4,rect.bottom + box.offsetHeight + 5 <= innerHeight ? rect.bottom + 5 : rect.top - box.offsetHeight - 5) + "px";
    }
    paint(["Reading filters…"]);
    try {
      const q = new URL(info.url).searchParams.get("q");
      const query = q ? JSON.parse(q).query : info.kind === "Search" && info.id.startsWith("H4sI") ? await inflateQuery(info.id) : null;
      if (!query) { paint(["This link contains no filter details."]); return; }
      const lines = summarizeFilters(query,new Map());
      paint(lines.length ? lines : ["No active filters to preview."]);
      if (active() && query.stats?.some(group => !group.disabled && group.filters?.some(s => !s.disabled && s.id))) {
        paint(summarizeFilters(query,await statCatalog(info.game)));
      }
    } catch { paint(["Filter details unavailable."]); }
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(show,250); }
  link.onpointerenter = link.onfocus = schedule;
  link.onpointerleave = link.onblur = hide;
  link.onkeydown = event => {
    if (event.key === "Escape" && link.hasAttribute("aria-describedby")) { hide(); event.stopPropagation(); }
  };
}
