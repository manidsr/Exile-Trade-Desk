(() => {
  const host = document.createElement("div");
  host.id = "exile-trade-desk";
  document.documentElement.append(host);
  const root = host.attachShadow({ mode: "open" });
  createTradeSidebar(root);
  const el = selector => root.querySelector(selector);
  let state = { saved: [], folders: [] };
  let selectedFolder = null;
  let parentFolder = null;
  let originalFolder = null;
  let editing = null;
  let route;
  let lastAddress;
  let nativeTitle = document.title;
  let appliedTitle = null;

  function tell(text) { el("#note").textContent = text; }
  async function request(type, values = {}) {
    try {
      const result = await chrome.runtime.sendMessage({ type, ...values });
      if (result.error) throw new Error(result.error);
      return result.state;
    } catch (error) {
      tell(error.message || "Couldn't access saved searches. Refresh this tab and try again.");
      return null;
    }
  }
  let sidebarView = {};
  let pendingScroll = null;
  let currentBookmark;
  function isCurrent(item) { return item === currentBookmark; }
  function renderTitle() {
    if (document.title !== appliedTitle) nativeTitle = document.title;
    currentBookmark = route && (
      (sidebarView.destination === route.url && state.saved.find(entry =>
        entry.key === sidebarView.bookmarkKey && entry.url === sidebarView.sourceUrl)) ||
      state.saved.find(entry => entry.url === route.url));
    const saved = currentBookmark;
    const next = saved && ((route.live ? "● LIVE · " : "") + saved.name + " | " + route.league);
    if (next) {
      if (document.title !== next) document.title = next;
      appliedTitle = next;
    } else if (appliedTitle !== null) {
      if (document.title === appliedTitle) document.title = nativeTitle;
      appliedTitle = null;
    }
  }
  let archive = false;
  const expandedFolders = new Set();
  let viewReady = false;
  function viewSnapshot() {
    return {expanded:[...expandedFolders], selectedFolder, archive,
      filter:el("#filter").value, scroll:el("#scroll").scrollTop};
  }
  function rememberView(extra) {
    if (viewReady) request("saveView",{view:{...viewSnapshot(),...extra}});
  }
  let menu = null;
  let open = true;
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function button(title, action, className = "outline", glyph = title) {
    const node = element("button", className, glyph);
    node.type = "button";
    node.title = title;
    node.setAttribute("aria-label", title);
    node.onclick = action;
    return node;
  }
  function syncDock() {
    document.documentElement.toggleAttribute("data-exile-desk-open", open);
    el("#panel").hidden = !open;
    el("#toggle").hidden = open;
  }
  function toggleDock(value) {
    dismissMenu();
    open = value;
    syncDock();
    chrome.storage.local.set({ deskOpen: open }).catch(() => tell("Could not save sidebar preference."));
    if (open) { render(); el("#hide").focus(); } else el("#toggle").focus();
  }
  async function change(type, values) {
    const next = await request(type, values);
    if (!next) return false;
    state = next;
    menu = null;
    render();
    return true;
  }
  function toggleMenu(id) {
    menu = menu === id ? null : id;
    render();
    if (menu) el(".menu button")?.focus();
  }
  function dismissMenu(restoreFocus = false) {
    const anchor = el('.more[aria-expanded="true"]');
    menu = null;
    el(".menu")?.remove();
    anchor?.setAttribute("aria-expanded","false");
    if (restoreFocus) anchor?.focus();
  }
  function positionMenu() {
    const popup = el(".menu");
    const anchor = el('.more[aria-expanded="true"]');
    if (!popup || !anchor) return;
    const box = anchor.getBoundingClientRect();
    const bounds = el("#scroll").getBoundingClientRect();
    if (box.bottom < bounds.top || box.top > bounds.bottom) { dismissMenu(); return; }
    const below = box.bottom + 4;
    popup.style.left = Math.max(4,box.right - popup.offsetWidth) + "px";
    popup.style.top = Math.max(4, below + popup.offsetHeight <= innerHeight - 4 ? below : box.top - popup.offsetHeight - 4) + "px";
  }
  document.addEventListener("pointerdown",event => {
    if (menu && !event.composedPath().some(node => node.matches?.(".menu,.more"))) dismissMenu();
  },true);
  el("#scroll").addEventListener("scroll",positionMenu);
  window.addEventListener("resize",positionMenu);

  let drag = null;
  let indicated = null;
  function clearIndicator() {
    if (indicated) delete indicated.dataset.drop;
    indicated = null;
  }
  function wireDrag(node,kind,key,parent) {
    node.draggable = true;
    node.ondragstart = event => {
      dismissMenu();
      drag = {kind, source:key, parent};
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain",key);
    };
    node.ondragend = () => { drag = null; clearIndicator(); };
    function position(event) {
      if (!drag || (drag.kind === kind && drag.source === key)) return null;
      if (drag.kind === "bookmark" && kind === "folder") return "inside";
      if (drag.kind === "folder" && drag.parent !== parent) return null;
      const box = node.getBoundingClientRect();
      return event.clientY < box.top + box.height / 2 ? "before" : "after";
    }
    node.ondragover = event => {
      const where = position(event);
      clearIndicator();
      if (!where) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      node.dataset.drop = where;
      indicated = node;
    };
    node.ondragleave = event => { if (!node.contains(event.relatedTarget)) clearIndicator(); };
    node.ondrop = event => {
      const where = position(event);
      if (!where) return;
      event.preventDefault();
      const payload = {...drag,target:key,targetKind:kind,position:where};
      drag = null;
      clearIndicator();
      if (where === "inside") expandedFolders.add(key);
      change("drop",payload);
    };
  }
  function closeForms() {
    el("#transfer").hidden = true;
    el("#folder-form").hidden = true;
    el("#bookmark-form").hidden = true;
    editing = null;
    originalFolder = null;
  }
  function openFolderForm(folder, parent = null) {
    closeForms();
    parentFolder = parent;
    el("#folder-location").textContent = parent ? "Inside " + folderPath(parent) : "";
    originalFolder = folder?.name || null;
    el("#folder-name").value = folder?.label || folder?.name || "";
    el("#folder-title").value = folder?.title || "";
    el("#folder-submit").textContent = folder ? "Save changes" : "Create folder";
    el("#folder-form").hidden = false;
    menu = null;
    tell("");
    render();
    el("#folder-name").focus();
  }
  function insideFolder(id, ancestor) {
    while (id) {
      if (id === ancestor) return true;
      id = state.folders.find(folder => folder.name === id)?.parent;
    }
    return false;
  }
  function folderPath(id) {
    const parts = [];
    let folder = state.folders.find(f => f.name === id);
    while (folder) {
      parts.unshift(folder.label || folder.name);
      folder = folder.parent && state.folders.find(f => f.name === folder.parent);
    }
    return parts.join(" / ") || id;
  }
  function folderOptions(selected) {
    const names = state.folders.map(folder => folder.name);
    if (!names.length) names.push("General");
    const field = el("#folder");
    field.replaceChildren(...names.map(name => new Option(folderPath(name),name)));
    field.value = names.includes(selected) ? selected : names[0];
  }
  function focusBookmarkAction(key) {
    const row = key && el('[data-bookmark-id="' + CSS.escape(key) + '"] .more');
    (row || (el("#add").hidden ? el("#new") : el("#add"))).focus();
  }
  function openBookmarkForm(info) {
    closeForms();
    editing = info;
    const saved = state.saved.find(item => item.key === info.bookmarkKey) || state.saved.find(item => item.url === info.url);
    if (saved) editing = {...info,bookmarkKey:saved.key};
    el("#name").value = saved?.name || "";
    const icon = tradeItemIcon(saved?.icon);
    el("#item-icon").value = icon?.url || "";
    showIconKind();
    folderOptions(saved?.folder || selectedFolder);
    el("#bookmark-form").hidden = false;
    menu = null;
    tell("");
    render();
    el("#name").focus();
  }
  function bookmarkRow(group, item, siblings) {
    const info = tradeRoute(item.url);
    if (!info) return;
    const row = element("div", "row" + (isCurrent(item) ? " current" : ""));
    const link = element("a","",item.name);
    const icon = tradeItemIcon(item.icon) || iconForBookmarkName(item.name,info.game);
    if (icon) {
      link.prepend(createItemThumbnail(icon.url));
    } else {
      const fallback = element("span","search-icon");
      fallback.setAttribute("aria-hidden","true");
      link.prepend(fallback);
    }
    link.href = info.url;
    async function openBookmark(newTab, active = false) {
      const url = await request(newTab ? "openTab" : "prepareOpen",{
        url:info.url, bookmarkKey:item.key, view:viewSnapshot(), active});
      if (!url || newTab) return;
      if (url === location.href) location.reload();
      else location.assign(url);
    }
    link.oncontextmenu = () => rememberView({contextBookmark:item.key});
    link.onclick = event => {
      if (event.button !== 0 || event.altKey || (event.shiftKey && !event.ctrlKey && !event.metaKey)) return;
      event.preventDefault();
      openBookmark(event.ctrlKey || event.metaKey,event.shiftKey);
    };
    link.onauxclick = event => {
      if (event.button !== 1) return;
      event.preventDefault();
      openBookmark(true,event.shiftKey);
    };
    attachFilterPreview(link, info);
    info.bookmarkKey = item.key;
    const id = "bookmark:" + item.key;
    row.append(link, button("Options for " + item.name, () => toggleMenu(id), "more", "···"));
    row.dataset.bookmarkId = item.key;
    link.draggable = false;
    wireDrag(row,"bookmark",item.key,item.folder);
    row.lastChild.setAttribute("aria-expanded",String(menu === id));
    group.append(row);
    if (menu !== id) return;
    const actions = element("div","menu");
    actions.append(button("Open in new tab", () => { dismissMenu(); openBookmark(true); }));
    actions.append(button("Edit bookmark", () => openBookmarkForm(info)));
    const replace = button("Update from current search", async () => {
      const current = tradeRoute(location.href);
      if (!current) { tell("Run the updated search on the trade site first."); return; }
      if (await change("replace",{bookmarkKey:item.key,url:info.url,currentUrl:current.url})) {
        tell("Updated “" + item.name + "” from the current search.");
        focusBookmarkAction(item.key);
      }
    });
    replace.disabled = !route || isCurrent(item);
    actions.append(replace);
    appendMoveOptions(actions,row,"bookmark",item.key);
    actions.append(button(item.archived ? "Restore" : "Archive", () =>
      change("archive", {bookmarkKey:item.key,url:info.url,archived:!item.archived})));
    actions.append(button("Delete", () => actions.replaceChildren(
      button("Confirm delete", () => change("remove",{url:info.url,bookmarkKey:item.key})), button("Cancel", () => toggleMenu(id)))));
    group.append(actions);
  }
  function appendMoveOptions(actions,node,kind,source) {
    for (const direction of [-1,1]) {
      const neighbor = () => direction < 0 ? node.previousElementSibling : node.nextElementSibling;
      const shift = button(direction < 0 ? "Move up" : "Move down", () => {
        const data = neighbor()?.dataset;
        if (!data?.folderId && !data?.bookmarkId) return;
        change("drop",{kind,source,target:data.folderId || data.bookmarkId,
          targetKind:data.folderId ? "folder" : "bookmark",position:direction < 0 ? "before" : "after"});
      });
      // The popup is detached from the list after rendering, once all siblings exist.
      shift.refreshDisabled = () => {
        const data = neighbor()?.dataset;
        shift.disabled = !data?.folderId && !data?.bookmarkId;
      };
      actions.append(shift);
    }
  }
  function folderGroup(folder, items, matched, query, count) {
    const group = element("section","group");
    group.dataset.folderId = folder.name;
    const header = element("div","folder");
    const grip = element("span","folder-grip","⠿");
    grip.title = "Drag to reorder this folder";
    grip.setAttribute("aria-hidden","true");
    const expanded = query !== "" || expandedFolders.has(folder.name);
    const fold = button(folder.label || folder.name, () => {
      selectedFolder = folder.name;
      if (expandedFolders.has(folder.name)) expandedFolders.delete(folder.name); else expandedFolders.add(folder.name);
      render(); rememberView();
    },"fold");
    fold.disabled = Boolean(query);
    fold.setAttribute("aria-expanded", String(expanded));
    const labels = element("span","labels");
    labels.append(element("span","folder-name",folder.label || folder.name));
    if (folder.title) labels.append(element("span","subtitle",folder.title));
    const icon = document.createElementNS("http://www.w3.org/2000/svg","svg");
    icon.setAttribute("class","folder-icon");
    icon.setAttribute("viewBox","0 0 20 20");
    icon.setAttribute("aria-hidden","true");
    icon.innerHTML = '<path d="M2 5a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.5"/>';
    fold.replaceChildren(icon, labels, element("span","count",String(count)), element("span","chev",expanded ? "⌄" : "›"));
    const id = "folder:" + folder.name;
    header.append(grip,fold,button("Options for " + (folder.label || folder.name), () => toggleMenu(id), "more", "···"));
    wireDrag(header,"folder",folder.name,folder.parent || null);
    header.lastChild.setAttribute("aria-expanded",String(menu === id));
    group.append(header);
    if (menu === id) {
      const actions = element("div","menu");
      actions.append(button("New subfolder", () => openFolderForm(null, folder.name)));
      const openAll = button("Open all in new tabs", async () => {
        openAll.disabled = true;
        if (await change("openFolder", {folder:folder.name,archived:archive,view:viewSnapshot()})) tell("Folder links opened in new tabs.");
        openAll.disabled = false;
      });
      openAll.disabled = !state.saved.some(item => !!item.archived === archive && insideFolder(item.folder,folder.name) && tradeRoute(item.url));
      actions.append(openAll);
      actions.append(button("Export folder",()=>transfer(folder)));
      actions.append(button("Edit folder", () => openFolderForm(folder)));
      appendMoveOptions(actions,group,"folder",folder.name);
      actions.append(button("Move folder…", () => {
        const select = element("select");
        select.setAttribute("aria-label","Destination folder");
        if (folder.parent) select.add(new Option("Top level",""));
        for (const entry of state.folders) {
          if (entry.name !== folder.parent && !insideFolder(entry.name,folder.name))
            select.add(new Option(folderPath(entry.name),entry.name));
        }
        const move = button("Move here", () => change("moveFolder",{folder:folder.name,parent:select.value || null}));
        move.disabled = !select.length;
        actions.replaceChildren(select,move,button("Cancel", () => toggleMenu(id)));
        positionMenu();
        select.focus();
      }));
      actions.append(button("Delete folder", () => {
        actions.replaceChildren(element("p","","Delete this folder, all subfolders and their searches, including archived searches?"),
          button("Confirm delete", () => change("deleteFolder",{folder:folder.name})),button("Cancel", () => toggleMenu(id)));
        positionMenu();
      }));
      group.append(actions);
    }
    if (expanded) {
      for (const item of matched) bookmarkRow(group,item,items);
      if (!items.length && !state.folders.some(f=>f.parent === folder.name)) group.append(element("p","placeholder","No saved searches yet."));
    }
    return group;
  }
  function render() {
    el("#filter-preview").hidden = true;
    renderTitle();
    if (!open) return;
    el("#context").textContent = route ? route.game + " · " + route.league : "Path of Exile";
    el("#add").disabled = !route;
    el("#add").title = route ? "Save the current trade search" : "Run a trade search first";
    el("#add").hidden = state.saved.some(isCurrent);
    const hasArchive = state.saved.some(item=>item.archived);
    if (!hasArchive) archive = false;
    el("footer").hidden = !hasArchive;
    el("#archive").textContent = archive ? "Back to folders" : "Show archived bookmarks";
    el(".searchbox").hidden = !state.folders.length;
    const query = el("#filter").value.trim().toLowerCase();
    const byFolder = new Map();
    for (const item of state.saved) {
      if (!!item.archived !== archive) continue;
      if (!byFolder.has(item.folder)) byFolder.set(item.folder,[]);
      byFolder.get(item.folder).push(item);
    }
    const counts = folderSearchCounts(state.folders,byFolder);
    const scroll = el("#scroll");
    const previousScroll = scroll.scrollTop;
    const list = el("#list");
    el(".menu")?.remove();
    list.replaceChildren();
    function build(folder) {
      const items = byFolder.get(folder.name) || [];
      const folderMatch = [folderPath(folder.name),folder.title].join(" ").toLowerCase().includes(query);
      const matched = folderMatch ? items : items.filter(item => {
        const info = tradeRoute(item.url);
        return [item.name,info?.league,info?.game].join(" ").toLowerCase().includes(query);
      });
      const children = state.folders.filter(f => f.parent === folder.name).map(build).filter(Boolean);
      if (!children.length && !matched.length && (!folderMatch || archive)) return null;
      const group = folderGroup(folder,items,matched,query,counts.get(folder.name) || 0);
      if (query || expandedFolders.has(folder.name)) {
        const nodes = new Map([...group.querySelectorAll(":scope > .row"),...children].map(node =>
          [node.dataset.folderId ? "f"+node.dataset.folderId : "b"+node.dataset.bookmarkId,node]));
        for (const entry of orderedContents(state,folder.name)) {
          const node = nodes.get(entry.key ? "b"+entry.key : "f"+entry.name);
          if (node) group.append(node);
        }
      }
      return group;
    }
    list.append(...orderedContents(state,null).map(build).filter(Boolean));
    scroll.scrollTop = pendingScroll ?? previousScroll;
    pendingScroll = null;
    const popup = list.querySelector(".menu");
    if (popup) {
      el("#panel").append(popup);
      for (const option of popup.querySelectorAll("button")) option.refreshDisabled?.();
      positionMenu();
    }
    if (!list.childElementCount)
      list.append(element("p","empty",query ? "No matching folders or bookmarks." : "Create your first folder to organize trade searches."));
  }
  function transfer(folder) {
    dismissMenu(); closeForms(); tell("");
    const field = el("#code");
    field.readOnly = Boolean(folder);
    field.value = folder ? JSON.stringify({format:"exile-trade-desk/1",folder:exportTree(state,folder.name)}) : "";
    el("#transfer-label").textContent = folder ? "Export · " + (folder.label || folder.name) : "Paste folder code";
    el("#transfer-submit").textContent = folder ? "Copy code" : "Import folder";
    el("#league-label").hidden = true;
    const pathLeague = location.pathname.match(/^\/trade\/search\/(?:pc\/)?([^/]+)/);
    el("#league").value = route?.game === "PoE 1" ? route.league : pathLeague ? decodeURIComponent(pathLeague[1]) : "Standard";
    el("#transfer").hidden = false; field.focus(); if (folder) field.select();
  }
  el("#import").onclick = () => transfer(null);
  el("#code").oninput = () => { el("#league-label").hidden = !el("#code").value.trim().startsWith("3:"); };
  el("#transfer").onsubmit = async event => {
    event.preventDefault();
    const code = el("#code");
    if (code.readOnly) {
      code.select();
      try { await navigator.clipboard.writeText(code.value); tell("Folder code copied."); }
      catch { tell("Press Ctrl+C or Command+C to copy the selected code."); }
      return;
    }
    const submit = el("#transfer-submit");
    submit.disabled = true;
    try {
      if (await change("import",{code:code.value,league:el("#league").value})) {
        closeForms(); archive = false; el("#filter").value = ""; render(); rememberView(); tell("Folder imported.");
      }
    } finally { submit.disabled = false; }
  };
  el("#new").onclick = () => openFolderForm(null);
  el("#add").onclick = () => { if (route) openBookmarkForm(route); };
  el("#filter").oninput = () => { render(); rememberView(); };
  let scrollTimer;
  el("#scroll").addEventListener("scroll", () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(rememberView,120);
  });
  el("#archive").onclick = () => { archive = !archive; menu = null; tell(""); render(); rememberView(); };
  el("#hide").onclick = () => toggleDock(false);
  el("#toggle").onclick = () => toggleDock(true);
  for (const cancel of root.querySelectorAll(".cancel")) cancel.onclick = () => {
    const origin = editing;
    closeForms(); tell("");
    if (origin) focusBookmarkAction(origin.bookmarkKey);
    else el("#new").focus();
  };
  el("#folder-form").onsubmit = async event => {
    event.preventDefault();
    const name = el("#folder-name").value.trim();
    const original = originalFolder;
    if (await change("folder",{original,parent:parentFolder,name,title:el("#folder-title").value})) {
      selectedFolder = original || state.folders.find(f => (f.label || f.name) === name && (f.parent || null) === parentFolder)?.name;
      expandedFolders.add(selectedFolder);
      expandedFolders.add(parentFolder);
      closeForms(); archive = false; el("#filter").value = "";
      tell(original ? "Folder updated." : "Folder created.");
      render(); rememberView(); el("#new").focus();
    }
  };
  function showIconKind() {
    const input = el("#item-icon");
    const icon = tradeItemIcon(input.value);
    input.setCustomValidity(input.value.trim() && !icon ? "Enter a PoE CDN item image URL." : "");
    const inferred = editing && iconForBookmarkName(el("#name").value, editing.game);
    el("#icon-kind").textContent = icon?.label || (inferred ? "Auto · " + inferred.label : "Auto · Search");
  }
  el("#item-icon").oninput = showIconKind;
  el("#name").oninput = showIconKind;
  el("#bookmark-form").onsubmit = async event => {
    event.preventDefault();
    if (!editing) return;
    const savedUrl = editing.url;
    const bookmarkKey = editing.bookmarkKey;
    const folder = el("#folder").value;
    if (await change("save",{url:editing.url,bookmarkKey:editing.bookmarkKey,name:el("#name").value,icon:el("#item-icon").value.trim(),folder})) {
      selectedFolder = folder; expandedFolders.add(folder);
      closeForms(); el("#filter").value = "";
      tell("Bookmark saved."); render(); rememberView(); focusBookmarkAction(bookmarkKey || state.saved.find(item => item.url === savedUrl)?.key);
    }
  };
  root.addEventListener("keydown",event => {
    if (event.key !== "Escape") return;
    if (!el("#transfer").hidden || !el("#folder-form").hidden || editing) { closeForms(); tell(""); }
    else if (menu) dismissMenu(true);
    else toggleDock(false);
    event.stopPropagation();
  });
  function receive(next) {
    state = next;
    if (editing) folderOptions(el("#folder").value);
    render();
  }
  let receivedUpdate = false;
  chrome.storage.onChanged.addListener((changes,area) => {
    if (area !== "local") return;
    if (changes.desk?.newValue) { receivedUpdate = true; receive(changes.desk.newValue); }
    if (changes.deskOpen) { open = changes.deskOpen.newValue !== false; syncDock(); render(); }
  });
  function navigate() {
    if (lastAddress === location.href) return;
    lastAddress = location.href;
    const previous = route;
    route = tradeRoute(lastAddress);
    if (route?.key !== previous?.key) { if (editing) closeForms(); menu = null; tell(""); }
    render();
  }
  if (window.navigation) window.navigation.addEventListener("currententrychange",navigate);
  else setInterval(navigate,1000);
  if (document.head) new MutationObserver(renderTitle).observe(document.head,{subtree:true,childList:true,characterData:true});
  chrome.storage.local.get({deskOpen:true}).then(pref=>{open = pref.deskOpen; syncDock(); render();});
  syncDock();
  navigate();
  Promise.all([request("read"),request("readView")]).then(([next,view]) => {
    sidebarView = view || {};
    if (view?.expanded) {
      for (const id of view.expanded) expandedFolders.add(id);
      selectedFolder = view.selectedFolder;
      archive = view.archive;
      el("#filter").value = view.filter;
      pendingScroll = view.scroll;
    }
    state = receivedUpdate || !next ? state : next;
    if (route && (view?.reveal || !view?.expanded)) {
      const clicked = state.saved.find(item => item.key === view?.contextBookmark && item.url === route.url);
      if (clicked && view?.destination !== route.url) {
        sidebarView = {...sidebarView,bookmarkKey:clicked.key,sourceUrl:clicked.url,destination:route.url};
      }
      renderTitle();
      const current = currentBookmark;
      if (current) {
        archive = !!current.archived;
        selectedFolder = current.folder;
        const query = el("#filter").value.trim().toLowerCase();
        const folder = state.folders.find(entry => entry.name === current.folder);
        const searchable = [folderPath(current.folder),folder?.title,current.name,route.league,route.game];
        if (query && !searchable.some(value => value?.toLowerCase().includes(query)))
          el("#filter").value = "";
        for (let id = current.folder; id; id = state.folders.find(folder => folder.name === id)?.parent)
          expandedFolders.add(id);
      }
    }
    receive(state);
    viewReady = true;
    rememberView({bookmarkKey:sidebarView.bookmarkKey || null,sourceUrl:sidebarView.sourceUrl || null,destination:sidebarView.destination || null});
  });
})();
