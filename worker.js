importScripts("routes.js","item-icons.js","transfer.js");

let pending = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab || sender.id !== chrome.runtime.id) return;
  const viewKey = "sidebar:" + sender.tab.id;
  if (message.type === "readView" || message.type === "prepareOpen") {
    const prepare = async () => {
      if (message.type === "readView") return (await chrome.storage.session.get(viewKey))[viewKey] || {};
      const route = tradeRoute(message.url);
      if (!route) throw new Error("Invalid trade search.");
      const destination = await bookmarkDestination(route);
      await chrome.storage.session.set({[viewKey]: {...message.view, sourceUrl:route.url, destination, bookmarkKey:message.bookmarkKey}});
      return destination;
    };
    prepare().then(state => reply({state}), error => reply({error:error.message}));
    return true;
  }
  // Serialize read/modify/write operations, including requests from different tabs.
  pending = pending.then(() => update(message, sender.tab.windowId)).then(
    state => reply({ state }),
    error => reply({ error: error.message })
  ).catch(() => {});
  return true;
});

chrome.tabs.onRemoved.addListener(tabId => chrome.storage.session.remove("sidebar:" + tabId));

async function update(message, windowId) {
  const { desk = { saved: [], history: [] } } = await chrome.storage.local.get("desk");
  // Earlier releases stored folder names only on bookmarks.
  if (!desk.folders) {
    const names = [...new Set(desk.saved.map(item => item.folder))];
    desk.folders = names.map(name => ({ name, title: "" }));
    await chrome.storage.local.set({ desk });
  }
  if (message.type === "import") {
    insertTree(desk,await decodeFolder(message.code.trim(),message.league));
    await chrome.storage.local.set({desk});
    return desk;
  }
  if (message.type === "read") return desk;
  if (message.type === "drop") {
    const folderDrag = message.kind === "folder";
    const entries = folderDrag ? desk.folders : desk.saved;
    const key = folderDrag ? "name" : "key";
    const source = entries.find(entry => entry[key] === message.source);
    if (!source) throw new Error("The dragged entry no longer exists.");
    const targetFolder = message.targetKind === "folder";
    const target = targetFolder ? desk.folders.find(f => f.name === message.target)
      : desk.saved.find(item => item.key === message.target);
    if (!target || target === source) return desk;
    const inside = message.position === "inside";
    if (inside && (folderDrag || !targetFolder)) throw new Error("Choose a destination folder.");
    const parent = targetFolder ? (inside ? target.name : target.parent || null) : target.folder;
    if (folderDrag && (source.parent || null) !== parent) throw new Error("Choose a row under the same parent.");
    if (!folderDrag && !targetFolder && !!source.archived !== !!target.archived) throw new Error("The target bookmark changed.");
    const ordered = orderedContents(desk,parent).filter(entry => entry !== source);
    const index = inside ? ordered.length : ordered.indexOf(target) + Number(message.position === "after");
    if (!folderDrag) source.folder = parent;
    ordered.splice(index,0,source);
    ordered.forEach((entry,rank) => { entry.rank = rank; });
    await chrome.storage.local.set({ desk });
    return desk;
  }
  if (message.type === "folder") {
    const name = String(message.name || "").trim().slice(0, 60);
    const title = String(message.title || "").trim().slice(0, 90);
    const original = desk.folders.find(folder => folder.name === message.original);
    if (message.original && !original) throw new Error("This folder has been renamed. Open it again to edit.");
    if (!name) throw new Error("Enter a folder name.");
    const parent = original ? original.parent : message.parent;
    if (parent && !desk.folders.some(f => f.name === parent)) throw new Error("Parent folder no longer exists.");
    if (desk.folders.some(f => f !== original && (f.parent || null) === (parent || null) && (f.label || f.name).toLowerCase() === name.toLowerCase())) {
      throw new Error("A folder with that name already exists.");
    }
    if (original) Object.assign(original, { label: name, title });
    else desk.folders.push({ name: crypto.randomUUID(), label: name, parent: parent || null, title });
    await chrome.storage.local.set({ desk });
    return desk;
  }
  if (message.type === "openFolder") {
    const ids = new Set([message.folder]);
    for (const id of ids) {
      for (const folder of desk.folders) if (folder.parent === id) ids.add(folder.name);
    }
    const urls = new Set();
    for (const item of desk.saved) {
      const route = tradeRoute(item.url);
      if (route && ids.has(item.folder) && !!item.archived === !!message.archived) urls.add(route.url);
    }
    let opened = 0;
    for (const url of urls) {
      try { await chrome.tabs.create({ url, active: false, windowId }); }
      catch { throw new Error("Opened " + opened + " of " + urls.size + " tabs."); }
      opened++;
    }
    return desk;
  }
  const route = tradeRoute(message.url);
  if (!route) throw new Error("Run a trade search first.");
  const url = route.url;
  const key = message.bookmarkKey || route.key;
  if (message.bookmarkKey && !desk.saved.some(item=>item.key === key && item.url === url)) throw new Error("Bookmark has changed.");
  switch (message.type) {
    case "replace": {
      const item = desk.saved.find(entry => entry.key === message.bookmarkKey && entry.url === url);
      if (!item) throw new Error("Bookmark has changed. Open its menu again.");
      const replacement = tradeRoute(message.currentUrl);
      if (!replacement) throw new Error("Run the updated search on the trade site first.");
      item.url = replacement.url;
      break;
    }
    case "save": {
      const icon = tradeItemIcon(message.icon);
      if (message.icon && !icon) throw new Error("Enter a PoE CDN item image URL.");
      const name = String(message.name || "").trim().slice(0, 90);
      if (!name) throw new Error("Give this search a name.");
      const folder = String(message.folder || "").trim().slice(0, 60) || "General";
      if (!desk.folders.some(entry => entry.name === folder)) {
        if (desk.folders.length) throw new Error("Choose an existing folder.");
        desk.folders.push({ name: folder, title: "" });
      }
      const existing = message.bookmarkKey ? desk.saved.find(item => item.key === key) : desk.saved.find(item => item.url === url);
      if (existing) {
        if (existing.folder !== folder) delete existing.rank;
        Object.assign(existing, { name, folder });
        if (message.icon !== undefined) {
          if (icon) existing.icon = icon.url;
          else delete existing.icon;
        }
      }
      else {
        const first = orderedContents(desk,folder)[0];
        const rank = first ? Math.min(entryRank(first),0) - 1 : 0;
        desk.saved.unshift({ key:crypto.randomUUID(), url, name, folder, rank, ...(icon && {icon:icon.url}) });
      }
      break;
    }
    case "archive": {
      const item = desk.saved.find(item => item.key === key);
      if (item) item.archived = Boolean(message.archived);
      break;
    }
    case "remove":
      desk.saved = desk.saved.filter(item => item.key !== key);
      break;
    default:
      throw new Error("Unknown action.");
  }
  await chrome.storage.local.set({ desk });
  return desk;
}
