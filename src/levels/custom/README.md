# Zane's Levels

Approved custom levels go here as `.txt` files, in the same format as the
real levels (download one from the Level Builder). Each file here shows up
for everyone in the "Zane's Levels" list in the Level Builder menu.

- They give coins like a main level (enemy and boss drops and the par bonus),
  but don't count toward level progress. Levels you build yourself, and Test
  Play, give no coins.
- `npm run check-levels` checks every file here too, and the deploy runs it
  first, so a broken level stops the deploy and the site keeps its last good
  version.
- The Level Builder's Publish and Unpublish buttons add and remove files here
  (they need a Publisher Key saved in Settings).
