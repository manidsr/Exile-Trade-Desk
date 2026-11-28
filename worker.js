importScripts("routes.js","item-icons.js","transfer.js");

let pending = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab || sender.id !== chrome.runtime.id) return;
  const viewKey = "sidebar:" + sender.tab.id;
  async function handle() {
    if (message.type === "readView") {
      const openerKey = "sidebar:" + sender.tab.openerTabId;
      const views = await chrome.storage.session.get([viewKey, openerKey]);
      if (views[viewKey]) return views[viewKey];
      const inherited = views[openerKey];
      if (!inherited) return {};
      const view = {...inherited, destination:null, bookmarkKey:null, reveal:true};
      await chrome.storage.session.set({[viewKey]:view});
      return view;
    }
    if (message.type === "saveView") {
      const stored = (await chrome.storage.session.get(viewKey))[viewKey];
      await chrome.storage.session.set({[viewKey]:{...stored,...message.view,reveal:false}});
      return true;
    }
    if (message.type === "prepareOpen" || message.type === "openTab") {
      const route = tradeRoute(message.url);
      if (!route) throw new Error("Invalid trade search.");
      const destination = await bookmarkDestination(route);
      const view = {...message.view, sourceUrl:route.url, destination, bookmarkKey:message.bookmarkKey};
      if (message.type === "openTab") {
        await openSearchTab(sender.tab, destination, view, !!message.active);
      } else {
        await chrome.storage.session.set({[viewKey]:view});
      }
      return destination;
    }
    return update(message, sender.tab);
  }
  // Keep navigation snapshots and desk mutations in message order.
  pending = pending.then(handle).then(
    state => reply({ state }),
    error => reply({ error: error.message })
  ).catch(() => {});
  return true;
});

chrome.tabs.onRemoved.addListener(tabId => chrome.storage.session.remove("sidebar:" + tabId));

async function openSearchTab(source, url, view, active = false) {
  const tab = await chrome.tabs.create({url:"about:blank", windowId:source.windowId, openerTabId:source.id, active});
  try {
    await chrome.storage.session.set({["sidebar:" + tab.id]:{...view,reveal:true}});
    await chrome.tabs.update(tab.id,{url});
  } catch (error) {
    await chrome.tabs.remove(tab.id);
    throw error;
  }
}

function folderTreeIds(desk, root) {
  const ids = new Set([root]);
  for (const id of ids) {
    for (const folder of desk.folders) if (folder.parent === id) ids.add(folder.name);
  }
  return ids;
}

async function update(message, tab) {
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
  if (["deleteFolder","moveFolder","openFolder"].includes(message.type)) {
    const folder = desk.folders.find(entry => entry.name === message.folder);
    if (!folder) throw new Error("Folder no longer exists.");
    const ids = folderTreeIds(desk,folder.name);
    if (message.type === "deleteFolder") {
      desk.saved = desk.saved.filter(item => !ids.has(item.folder));
      desk.folders = desk.folders.filter(entry => !ids.has(entry.name));
    } else if (message.type === "moveFolder") {
      const parent = message.parent;
      if (parent !== null && (!desk.folders.some(entry => entry.name === parent) || ids.has(parent)))
        throw new Error("Choose a destination outside this folder.");
      if (desk.folders.some(entry => entry !== folder && (entry.parent || null) === parent &&
          (entry.label || entry.name).toLowerCase() === (folder.label || folder.name).toLowerCase()))
        throw new Error("A folder with that name already exists there.");
      folder.parent = parent;
      const siblings = orderedContents(desk,parent).filter(entry => entry !== folder);
      siblings.push(folder);
      siblings.forEach((entry,rank) => { entry.rank = rank; });
    } else {
      const urls = new Map();
      for (const item of desk.saved) {
        if (ids.has(item.folder) && !!item.archived === !!message.archived && !urls.has(item.url))
          urls.set(item.url,item);
      }
      let opened = 0;
      for (const item of urls.values()) {
        try {
          const destination = await bookmarkDestination(tradeRoute(item.url));
          await openSearchTab(tab,destination,{...message.view,sourceUrl:item.url,destination,bookmarkKey:item.key});
        } catch { throw new Error("Opened " + opened + " of " + urls.size + " tabs."); }
        opened++;
      }
      return desk;
    }
    await chrome.storage.local.set({desk});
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
