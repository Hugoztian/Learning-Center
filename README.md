# Hugo's Learning Center (Books)

Static learning-center site for Hugo Tian's book learning guides. Intended for GitHub Pages at https://hugoztian.github.io/learning-center/

## Files
- `index.html` — Learning Center hub: stats strip, Library / Memory Hooks Review tabs, category filters, search, Video Ready filter, rich book cards. Rendered by `assets/hub.js` from `data/books.json`.
- `books/<slug>/` — one folder per book (Learning Studio page), e.g. `books/thinking-in-systems/`.
  - `books/<slug>/video/status.json` — `{"ready": false, "file": "<slug>.mp4"}`. When `ready` is `true` and the MP4 is present, the book page swaps the placeholder for an HTML5 player, and the hub counts the video as ready (stats, badge, Video Ready filter).
- `data/books.json` — single source of truth for the hub: `categories` and `books`.
- `assets/` — seal (header badge), favicons, `site.css` (base theme), `hub.css` (hub + category colors), `site.js` (theme, chapters, video embed, TOC), `hub.js` (hub).
- `.nojekyll` — serve files as-is on GitHub Pages.

## Categories
Six starter categories (ids used in each book's `categories` array):

| id | label |
|---|---|
| `systems` | Systems & Mental Models |
| `investing` | Investing & Finance |
| `ai` | AI & Technology |
| `strategy` | Strategy & Leadership |
| `history` | History & Philosophy |
| `life` | Life & Craft |

A book can list one or more category ids. Pill colors are defined in `assets/hub.css` (`.cat-<id>`) for light and dark mode. To add a category, add it to `categories` and add matching `.cat-<id>` color rules.

## Adding a new book
1. **Book page:** copy `books/thinking-in-systems/` to `books/<slug>/` and replace the content (hero, memory hooks, chapters, reference cards, recap). Keep the video block with `id="video"` and `id="videoSlot"`, and keep the chapter anchors (`#intro`, `#ch1`, …) so review cards can link to them.
2. **Video folder:** in `books/<slug>/video/`, keep `status.json` with `"ready": false` and `"file": "<slug>.mp4"`.
3. **Catalog entry:** add an object to `books` in `data/books.json`:
   ```json
   {
     "number": 2,
     "slug": "my-book",
     "title": "My Book",
     "subtitle": "Optional Subtitle",
     "author": "Author Name",
     "description": "Two or three sentences: what the book teaches and why it matters.",
     "categories": ["investing", "strategy"],
     "href": "books/my-book/",
     "cover": "books/my-book/cover.jpg",
     "coverStyle": "teal",
     "map": "books/my-book/#knowledge-map",
     "flows": "books/my-book/#interactive-flows",
     "status": "available",
     "chapters": 10,
     "chaptersLabel": "Intro + 9 chapters",
     "guideStatus": "ready",
     "video": { "status": "production", "length": "15–20 min" },
     "hooks": [
       { "n": 1, "label": "Chapter 1 · Title", "hook": "Sticky memory hook.", "anchor": "#ch1" }
     ]
   }
   ```
   - `status`: `"available"` to show the book (`"planned"` hides it).
   - `video.status`: `"production"`, `"ready"`, or omit `video` if there is no video. `video/status.json` overrides this when present.
   - `cover`: path to a cover image (jpg/png/webp), shown as a real image on the card and book hero. Without an image, the CSS cover named in `coverStyle` (teal, gold, ...) is the fallback.
   - `map` / `flows`: optional; add a Knowledge Map button to the card.
   - `hooks`: drives the Memory Hooks Review and is searched by the search box; `anchor` points to the chapter on the book page.
4. Check locally: `python3 -m http.server 8765` in this folder, then open http://localhost:8765/.

## Interactive Knowledge Map and Flows (per book)
All visuals are inline SVG + vanilla JS (`assets/viz.js`, `assets/viz.css`), with no external dependencies. A book page adds hosts that point at its own JSON:
```html
<div data-viz="map" data-src="map.json"></div>        <!-- mind map -->
<div data-viz="flows" data-src="flows.json"></div>    <!-- stock/flow diagram + behavior chart -->
<div data-viz="leverage" data-src="flows.json"></div> <!-- ranked leverage bars -->
```
Include `../../assets/viz.css` in the head and `../../assets/viz.js` before the closing body tag.
- `map.json` (`learning-center-map/1`): `root` + `pillars[]` (id, title, chip, anchor, side left|right, explain, example, `children[]` concept nodes). Hover/tap shows the popover; click jumps to the anchor and opens that chapter.
- `flows.json` (`learning-center-flows/1`): `diagram.common` tips, `modes[]` (balancing, reinforcing, delay, limits; parameters, caption, regions, annotations) and `leverage` (tiers + ranked points). See `books/thinking-in-systems/` for a complete example.
- A new book only needs its own two JSON files plus the hosts above.

## Publishing the learning video
1. Copy the finished MP4 to `books/<slug>/video/<slug>.mp4`.
2. Set `"ready": true` in `books/<slug>/video/status.json`.
The book page then shows the player, and the hub shows "Video Ready".

GitHub Pages: deploy from branch `main`, folder `/ (root)`.

### `dateRead` field
Every book entry in `data/books.json` includes `dateRead` (`"YYYY-MM-DD"`, `"YYYY-MM"`, or `"YYYY"` for older books read in the past). Books sort newest-first by `dateRead` on the hub.
