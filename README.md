# Exile Trade Desk 0.12.0

A single bookmark sidebar for Path of Exile 1 and 2 trade searches.

**New folder** works from the trade homepage or a results page. Enter a folder name and optionally a short title to show beneath it. Empty folders stay in the sidebar. Edit the name or title from the folder’s options menu.

Run a trade search, choose **Save search**, enter a bookmark title, and choose a folder. With no folders yet, your first bookmark goes in **General**. Click a bookmark to reopen its search in the same tab. The sidebar restores your expanded folders, filter, archive view, and scroll position. The options menu lets you edit, move, archive, restore, reorder, or delete it. Archived bookmarks are accessible at the bottom of the sidebar.

Bookmarks automatically display a 22-pixel icon when their title contains a recognized item name. For example, “Budget Sorcerer Boots” matches the PoE 1 base and “Crit Wand” matches wand artwork. Existing and imported bookmarks use the same matching. A saved CDN image takes priority. Clear that field to return to automatic matching.

After changing filters, **run the search** on the trade site. Open the original bookmark’s **···** menu and choose **Update from current search** to keep its title, folder, and list position. Hover over a bookmark or focus it with the keyboard to preview its saved filters. Query links and compressed share links contain filters. Ordinary search IDs and exchange links show their game and league only.

Choose **New subfolder** from any folder menu to nest another folder. The bookmark editor shows full folder paths. **Open all in new tabs** opens each distinct search in that folder and its descendants in background tabs. The archive view opens only archived searches.

Use a folder’s **··· → Move up / Move down** to change its position among visible sibling searches and folders, or drag its dotted grip. Moving a folder keeps its bookmarks and subfolders together. Drag a folder header above or below a search or another folder at the same level to reorder it. Drag a saved search onto a folder header to move it there, or to the upper or lower half of another bookmark to place it before or after that bookmark. The gold highlight marks the drop location.

Folder badges count searches throughout the folder tree, including collapsed subfolders. Each tab remembers its own expanded folders and current bookmark. Use **Open in new tab**, Ctrl/Cmd-click, or middle-click to open one saved search. Opening a folder in new tabs reveals the corresponding bookmark in each tab.

Choose **Move folder…** to move the entire folder to another parent or to **Top level**. **Delete folder** asks for confirmation before removing the folder, its subfolders, and all their current and archived bookmarks.

Generic titles such as “Any shield” use equipment-class artwork. Unrecognized titles show a search icon.

## Update an existing installation

Extract the ZIP and copy the files inside exile-trade-desk into the folder you already loaded in Chrome. Open chrome://extensions, click **Reload** on Exile Trade Desk, and refresh your trade tab. Using the same path and Chrome profile retains your data. Existing folder names are carried forward, including folders with archived bookmarks. Earlier pins and history stay in local storage.

## First installation

Extract the ZIP, open chrome://extensions, enable **Developer mode**, click **Load unpacked**, and choose the folder containing manifest.json. Open or refresh the official trade site.

**Folder sharing (0.6)** — Open a folder’s options, choose Export folder and copy its code. Import in the header accepts this code and Better Trading v3 PoE 1 folder codes with compressed search entries. For Better Trading codes, choose the league before importing. A native export includes the complete tree, bookmark ordering and archived entries. Import creates a new top-level folder and adds a number if its name already exists.
"# Exile-Trade-Desk" 

PoE 1 name matching includes unique items, skill and support gems, flasks, and standard, Abyss, cluster, and timeless jewels. Unique names take priority over base types in bookmark titles. The bundled catalogs use RePoE artwork mappings.

Gem and unique flask icons use official composed CDN images when available. Raw flask and gem sprite strips are assembled into one thumbnail.
