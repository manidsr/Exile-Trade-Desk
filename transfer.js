// Stable sorting retains the pre-0.8 bookmarks-then-folders order for older data.
function entryRank(entry) {
  return Number.isSafeInteger(entry.rank) ? entry.rank : Number.MAX_SAFE_INTEGER;
}
function orderedContents(desk, parent) {
  return [...desk.saved.filter(item => item.folder === parent),
    ...desk.folders.filter(folder => (folder.parent || null) === parent)]
    .sort((a,b) => entryRank(a) - entryRank(b));
}
// Native exports contain one folder tree. Better Trading v3 contains compressed queries.
function exportTree(desk, id) {
  const folder = desk.folders.find(f => f.name === id);
  if (!folder) throw new Error("Folder no longer exists.");
  const contents = orderedContents(desk,id);
  return {
    name: folder.label || folder.name, title: folder.title || "",
    bookmarks: contents.flatMap((item,rank) => item.key ? [{name:item.name,url:item.url,...(item.icon && {icon:item.icon}),archived:!!item.archived,rank}] : []),
    children: contents.flatMap((item,rank) => item.key ? [] : [{...exportTree(desk,item.name),rank}])
  };
}
function unpack64(text) {
  return Uint8Array.from(atob(text.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
}
async function inflateQuery(text) {
  const stream = new Blob([unpack64(text)]).stream().pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 65536) { await reader.cancel(); throw new Error("Search query is too large."); }
    chunks.push(value);
  }
  const query = JSON.parse(await new Blob(chunks).text());
  if (!query || typeof query !== "object" || Array.isArray(query)) throw new Error("Invalid search query.");
  return query;
}
async function decodeFolder(code, league) {
  if (!code || code.length > 5000000) throw new Error("Paste a folder code under 5 MB.");
  if (!code.startsWith("3:")) {
    const data = JSON.parse(code);
    if (data.format !== "exile-trade-desk/1") throw new Error("Unrecognized folder format.");
    return data.folder;
  }
  if (!league?.trim() || /[/\\?#]/.test(league) || /^\.{1,2}$/.test(league.trim())) throw new Error("Enter a valid PoE 1 league.");
  const data = JSON.parse(new TextDecoder().decode(unpack64(code.slice(2))));
  if (!Array.isArray(data.trs) || data.trs.length > 3000) throw new Error("Invalid Better Trading folder.");
  const bookmarks = [];
  let total = 0;
  for (const trade of data.trs) {
    const match = /^1:search:([A-Za-z0-9_+/=-]+)$/.exec(trade.loc);
    if (!match) throw new Error("Unsupported Better Trading entry: " + trade.tit);
    const query = await inflateQuery(match[1]);
    const url = new URL("https://www.pathofexile.com/trade/search/" + encodeURIComponent(league.trim()));
    url.searchParams.set("q",JSON.stringify({query,sort:{price:"asc"}}));
    total += url.href.length;
    if (total > 5000000) throw new Error("Expanded folder exceeds 5 MB.");
    bookmarks.push({name:trade.tit,url:url.href});
  }
  return {name:data.tit,title:"",bookmarks,children:[]};
}
function insertTree(desk, tree) {
  let count = 0;
  function add(node,parent,depth) {
    if (++count > 10000 || depth > 100 || !node || typeof node.name !== "string" || !node.name.trim() ||
        !Array.isArray(node.bookmarks) || !Array.isArray(node.children)) throw new Error("Invalid folder tree.");
    const id = crypto.randomUUID();
    let label = node.name.trim();
    if (!parent) {
      const names = new Set(desk.folders.filter(f => !f.parent).map(f => (f.label || f.name).toLowerCase()));
      for (let n = 2; names.has(label.toLowerCase()); n++) label = node.name.trim() + " (" + n + ")";
    }
    desk.folders.push({name:id,label,rank:parent ? entryRank(node) : undefined,title:typeof node.title === "string" ? node.title : "",parent});
    for (const item of node.bookmarks) {
      const info = tradeRoute(item.url);
      if (!info || typeof item.name !== "string" || !item.name.trim()) throw new Error("Invalid bookmark in " + label);
      const icon = tradeItemIcon(item.icon);
      desk.saved.push({...(icon && {icon:icon.url}),key:crypto.randomUUID(),folder:id,name:item.name,url:info.url,archived:!!item.archived,rank:entryRank(item)});
    }
    for (const child of node.children) add(child,id,depth+1);
  }
  add(tree,null,0);
}

function folderSearchCounts(folders, byFolder) {
  const counts = new Map();
  const parents = new Map(folders.map(folder => [folder.name,folder.parent]));
  for (const [folder, items] of byFolder) {
    for (let id = folder; id; id = parents.get(id)) counts.set(id,(counts.get(id) || 0) + items.length);
  }
  return counts;
}
