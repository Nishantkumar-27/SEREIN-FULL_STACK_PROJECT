# SEREIN — Your Photo Archive

SEREIN is a responsive React + Vite photo gallery and memory journal. It uses an editorial, vibrant-but-classy visual theme with a plum sidebar, warm paper surfaces, coral accents, and photo-first layouts. It does not use astronomical imagery.

## Run locally

1. Install Node.js LTS.
2. Open this project folder in VS Code.
3. Open Terminal and run:

   ```bash
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite (normally `http://localhost:5173`).

Build for production with `npm run build`.

## Photo gallery features

- Multi-photo upload through the file picker or drag and drop.
- Responsive photo grid with lazy-loaded thumbnails.
- Search by title, caption, location, album, and tags.
- Sort by newest, oldest, name, recently viewed, or fading fastest.
- Interactive Photos, Albums, Favourites, Memories, and Care Studio sections.
- Create albums and assign photos to albums from the photo detail editor.
- Mark favourites, select multiple photos, bulk-favourite, and bulk-delete.
- Photo viewer with previous/next navigation, keyboard arrows, slideshow, zoom, rotation, fullscreen, and download.
- Edit title, date, mood, location, album, and caption from the viewer.
- Add standalone memory notes or attach a saved photograph to a memory.
- Daily memory prompt and a dedicated memory journal.
- Visual photo ageing, configurable time scale and fade rate, projector warmth, original comparison, and one-click restoration.
- JSON archive export and import.

## Storage and privacy

Photos and records are stored locally in IndexedDB in the current browser profile. A localStorage fallback is used if IndexedDB is not available. No images are uploaded to an application server. Export a JSON backup before clearing browser site data.

The first launch includes a small set of demo photos so the gallery does not open as an empty page. You can delete them and replace them with your own images.
