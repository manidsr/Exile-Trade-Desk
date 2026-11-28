function createTradeSidebar(root) {
  const css = new CSSStyleSheet();
  css.replaceSync(`
    :host{all:initial;position:fixed;right:0;top:0;z-index:2147483000;color-scheme:dark}
    *{box-sizing:border-box}[hidden]{display:none!important}
    .desk{font:13px/1.45 Inter,"Segoe UI",system-ui,sans-serif;color:#ecebe7;text-align:left}
    #panel{width:min(320px,100vw);height:100vh;height:100dvh;background:#151719;border-left:1px solid #35383b;
      display:flex;flex-direction:column;box-shadow:-4px 0 16px #0003;overflow:auto}
    header{display:flex;align-items:center;gap:10px;padding:18px 16px 14px}
    .mark{width:29px;height:32px;display:grid;place-items:center;color:#dfbc83;background:#312c24;border:1px solid #514332;border-radius:7px}
    .mark svg{width:15px;height:20px}.brand{flex:1;min-width:0}
    h2{font-family:inherit;font-size:16px;font-weight:650;line-height:1.15;margin:0}
    #context{color:#a4a7a8;font-size:11px;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    button,input,select{font:inherit;color:inherit}button{cursor:pointer;background:transparent;border:0;border-radius:6px;padding:5px 8px}button:disabled{opacity:.45;cursor:default}
    button:hover:enabled,.row:hover{background:#2c2e30}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #e0b982;outline-offset:-2px}
    .tools,.actions{display:flex;gap:6px}.tools{padding:0 14px 14px;border-bottom:1px solid #303235}
    .tools button{flex:1}.primary,.secondary{font-size:12px;font-weight:600;border:1px solid transparent;min-height:32px}
    .primary{background:#e4c395;color:#211b12;border-color:#d3ae79}.primary:hover:enabled{background:#efce9e}
    .secondary{background:#212427;border-color:#3a3d41}.icon,.more{color:#b6b8ba;min-width:28px;font-weight:650}
    #hide{font-size:18px}.searchbox{display:flex;align-items:center;margin:12px 14px 2px;background:#101214;border:1px solid #34373b;border-radius:6px;padding-left:9px}
    .searchbox svg{width:14px;height:14px;color:#979b9d}.searchbox input{border:0;background:transparent;margin:0}
    input,select{width:100%;min-width:0;background:#121416;padding:7px 8px;border:1px solid #414449;border-radius:5px}
    #scroll{min-height:80px;overflow:auto;flex:1;scrollbar-width:thin;scrollbar-color:#4b4d4e transparent;padding:12px 14px}
    .group{border:1px solid #34373a;border-radius:8px;overflow:hidden;margin-bottom:8px;background:#1a1c1f}
    .group .group{margin:5px 3px 5px 7px}.group .group .group .group{margin-left:2px}#folder-location:not(:empty){margin:0 0 8px;color:#d3bc96}.folder{display:flex;align-items:center;background:#232629;padding:0 4px}.fold{display:flex;text-align:left;align-items:center;gap:8px;flex:1;min-width:0;padding:8px}
    .folder-grip{cursor:grab;color:#959999;font:16px/1 system-ui;padding:5px 1px 5px 3px;user-select:none}.folder-grip:active{cursor:grabbing}.folder-icon{color:#dfba82;width:15px;height:15px;flex:none}.folder-name,.subtitle{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .labels{flex:1;min-width:0}.folder-name{font-size:13px;font-weight:600}.subtitle{font-size:11px;font-weight:400;color:#aeb0af;margin-top:2px}
    .count{font-variant-numeric:tabular-nums;color:#aaaeb0;font-size:11px}.chev{font-size:12px;color:#afb0ad}
    .row{display:flex;align-items:center;padding:0 4px 0 14px;border-top:1px solid #2b2d30;min-height:31px}
    .search-icon{display:inline-block;position:relative;width:22px;height:22px;margin-right:6px;vertical-align:middle;color:#bcab91}
    .search-icon::before{content:"";position:absolute;top:3px;left:3px;width:10px;height:10px;border:2px solid;border-radius:50%}
    .search-icon::after{content:"";position:absolute;top:16px;left:14px;width:7px;height:2px;background:currentColor;transform:rotate(45deg)}
    .row a img,.row a canvas{width:22px;height:22px;object-fit:contain;vertical-align:middle;margin-right:6px}
    .row.current{box-shadow:inset 2px 0 #d7b682}
    .row a{color:#e0e1dd;text-decoration:none;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;padding:6px 0}
    .more{font-size:14px;letter-spacing:1px;padding:2px 5px}
    .menu{position:fixed;z-index:2;display:grid;width:170px;max-height:calc(100dvh - 8px);overflow:auto;padding:4px;background:#26292d;border:1px solid #484b4f;border-radius:8px;box-shadow:0 7px 24px #0008}
    .menu button{text-align:left;font-size:12px;line-height:1.35;padding:7px 10px}.menu button:hover:enabled{background:#393c40}
    .menu button[title="Delete"],.menu button[title="Confirm delete"]{color:#f2aba1;border-top:1px solid #424347}
    .more[aria-expanded=true]{background:#393c40;color:#eed0a4}
    [draggable=true]{cursor:grab}[data-drop=inside]{background:#423a2f;outline:1px solid #d7b682;outline-offset:-1px}
    [data-drop=before]{box-shadow:inset 0 2px #e6bf86!important}[data-drop=after]{box-shadow:inset 0 -2px #e6bf86!important}
    .empty,.placeholder{color:#a7aaac;font-size:12px}.empty{margin:10px 1px}.placeholder{margin:0;padding:8px 12px;border-top:1px solid #303236}
    form{background:#202326;border:1px solid #404246;margin:12px 14px 0;padding:12px;border-radius:8px}
    label{display:block;margin-bottom:9px;font-size:12px;font-weight:550}label input,label select{display:block;margin-top:4px;font-weight:400}
    label small{color:#a7aaac;font-weight:400}
    #filter-preview{position:fixed;right:12px;width:min(294px,calc(100vw - 24px));max-height:85vh;overflow:hidden;pointer-events:none;z-index:2;white-space:pre-wrap;overflow-wrap:anywhere;padding:9px 12px;border:1px solid #655b49;border-radius:6px;background:#202225;color:#eee;font-size:12px;box-shadow:0 4px 16px #0007}
    #note:not(:empty){margin:9px 15px 0;color:#dec49c;font-size:12px}
    footer{border-top:1px solid #303235;padding:6px 10px}footer button{font-size:11px;color:#bec1c1}
    #toggle{margin-top:80px;background:#202326;border:1px solid #56504a;border-right:0;border-radius:7px 0 0 7px;color:#e5c699}
  `);
  root.adoptedStyleSheets = [css];
  root.innerHTML = `<div class="desk"><section id="panel" aria-label="Exile Trade Desk">
    <header><span class="mark" aria-hidden="true"><svg viewBox="0 0 18 23" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 2h12v18l-6-4-6 4z"/><path d="M6 7h6"/></svg></span>
      <div class="brand"><h2>Trade Desk</h2><div id="context">Path of Exile</div></div>
      <button id="import" class="secondary" title="Import folder code">Import</button><button id="hide" class="icon" title="Collapse sidebar" aria-label="Collapse sidebar">›</button></header>
    <div class="tools"><button class="secondary" id="new">＋ New folder</button><button class="primary" id="add">Save search</button></div>
    <form id="folder-form" hidden><div id="folder-location"></div><label>Folder name<input id="folder-name" required maxlength="60" placeholder="Kinetic Blast"></label>
      <label>Title <small>(optional)</small><input id="folder-title" maxlength="90" placeholder="Endgame upgrades"></label>
      <div class="actions"><button class="primary" id="folder-submit" type="submit">Create folder</button><button class="secondary cancel" type="button">Cancel</button></div></form>
    <form id="bookmark-form" hidden><label>Bookmark title<input id="name" required maxlength="90" placeholder="Warlock Boots"></label>
      <label>Item icon <small id="icon-kind">(optional)</small><input id="item-icon" maxlength="4096" placeholder="PoE CDN image URL"></label>
      <label>Folder<select id="folder"></select></label><div class="actions"><button class="primary" type="submit">Save</button><button class="secondary cancel" type="button">Cancel</button></div></form>
    <form hidden id="transfer"><label><span id="transfer-label">Folder code</span><textarea id="code" rows="4" style="box-sizing:border-box;width:100%;resize:vertical;background:#121416;color:inherit;border:1px solid #414449;border-radius:5px"></textarea></label>
    <label id="league-label" hidden>PoE 1 league<input id="league" maxlength="100"></label><div class="actions"><button type="submit" class="primary" id="transfer-submit">Import</button><button type="button" class="secondary cancel">Close</button></div></form><div id="note" role="status"></div>
    <div class="searchbox" hidden><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.4 10.4 3.6 3.6"/></svg><input id="filter" type="search" aria-label="Find folders or bookmarks" placeholder="Find folder or bookmark"></div>
    <div hidden id="filter-preview" role="tooltip"></div>
    <div id="scroll"><div id="list"></div></div><footer hidden><button id="archive">Show archived bookmarks</button></footer></section>
    <button id="toggle" hidden aria-label="Open Trade Desk">‹ Trade Desk</button></div>`;
}
