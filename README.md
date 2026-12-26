# Gandhi family tree (ગાંધી પરિવાર વૃક્ષ · गांधी परिवार वृक्ष)

An interactive family tree in Gujarati, Hindi and English: https://ninyo97.github.io/gtree/

## Turning on editing for visitors

GitHub Pages can't store anything, so visitors' edits are kept in a free Firebase database. Until it is connected, the public site is view-only.

1. Go to https://console.firebase.google.com and create a project. Google Analytics isn't needed.
2. In the project, open **Realtime Database**, click **Create Database**, pick a location and start in **locked mode**.
3. Open the **Rules** tab, replace everything there with the contents of [`database.rules.json`](database.rules.json), and click **Publish**.
4. On the **Data** tab, copy the database address (it starts with `https://`).
5. Put that address between the quotes after `FAMILY_DB` in [`config.js`](config.js), and commit to `main`.

The address isn't a password, so it is fine for it to be public.

## How editing works

- Anyone can edit without an account. Every edit is added to a list of changes, and visitors can't alter or erase earlier ones. **Recent changes** on the site can undo any of them.
- Undoing or removing a name hides it from the tree, but it stays in the public list of changes. To erase it completely, delete that entry under `changes` in the Firebase console.
- To stop all editing, change `".write"` to `false` in the Firebase rules.
- Once people have started editing, don't add, remove or reorder lines in `tree.js`. The saved edits depend on their positions.

## Trying things out safely

Opening `index.html` on your computer shows the starting tree, and edits there stay in that browser. Only the public site reads or writes the shared database.

## Files

- `tree.js`: the starting tree, read from `gtree.jpeg`. Unclear names are marked with `?`.
- `text.js`: the words on the page in each language.
- `names.js`: suggests spellings of a name in the other languages. It runs in the browser, so names aren't sent anywhere.
- `style.css`: the light and dark colours are at the top (standard Tailwind palette).
- `app.js`: the views and editing. The tree tries many arrangements of each branch and uses the one that best fits the screen. `d3-hierarchy.min.js` is a library (ISC licence) that arranges the bubbles.
