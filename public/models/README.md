# Drop-in creature models

Put a `.glb` file here named after the creature and the game uses it instead of the generated model:

kindlet.glb, bonfang.glb, brinny.glb, brinemaw.glb, mossop.glb, mosshorn.glb, pipwing.glb, galecrest.glb, lanterlo.glb,
tidecap.glb, bulwhelk.glb, sedgit.glb, rushstilt.glb, whiffet.glb, billowyrm.glb, flintling.glb, flintmail.glb, glimbuoy.glb,
huffkin.glb, huffurnace.glb, beckling.glb, cataroar.glb, cairnip.glb, cairngrove.glb, swivane.glb, vanemast.glb, crooklume.glb

- One file per creature. Any missing file falls back to the generated model, so you can replace them one at a time.
- Face the model toward +z (the glTF default), standing on y = 0. The game scales it to about 1.6 units tall and centres it.
- Idle, attack, hit, faint and evolution animations are applied by the game to the whole model; animation clips inside the file are ignored.
- Use a licence that allows this (CC0 or similarly permissive) and record it in `public/LICENSES.md`.
- The list of files is found when the dev server starts or the site is built, so restart `npm run dev` after adding one.
