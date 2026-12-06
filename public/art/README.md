# Drop-in art

Put PNG files here and the game uses them instead of the drawn art.

## Creatures: `public/art/creatures/`

One file per creature and view, named `<id>-front.png` and `<id>-back.png`:

kindlet, bonfang, brinny, brinemaw, mossop, mosshorn, pipwing, galecrest, lanterlo

- Square with a transparent background. The game shows each sprite at 48x48 screen pixels; draw at 48x48, or at 96x96 or 144x144 for finer detail.
- Front is the creature facing you (the opponent). Back is the creature seen from behind (your own).
- Any file that is missing falls back to the generated art, so you can replace them one at a time.
- The list of files is found automatically when the dev server starts or the site is built, so after adding a file, restart `npm run dev` (or rebuild).
