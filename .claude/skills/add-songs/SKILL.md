---
name: add-songs
description: Add one or many songs to the site, with their license and credits. Use when someone has a tab from Mertz, a score to arrange, or a whole Mertz library to bring in, and for songs that only the user may have.
---

# Add songs

There is no index to edit. A build makes it from the folders in `songs/`.

## Before anything else

- Check that the source, owner and site aren't blocked in `sources.json` or `withdrawn.json`.
- Check the license on the score's own page. If it isn't in `src/library/licenses.ts`, the song can't be public. It can go to `private/`, where only `npm run dev` shows it.

## One song

1. Arrange it with [Mertz](https://github.com/baweaver/mertz): `mertz score.mid -o main.json`. To offer downloads, also write `main.mid` and `main.musicxml`. A `.musicxml` has to be zipped as `.mxl` first.
2. Make `songs/<composer>-<title>-<opus>/` and put the files there. Easier or fuller versions are called `easy.json` and `full.json`.
   Leave the `mertz` line in each tab as it is. It says which version made it, and the page shows it.
3. Write `song.json`. The README has an example. `owner` names who made the score and who made the tab, and is never left out: take the name from the score's own page. A German piece keeps its German `title` and has its English name in `translation`. `tuning` lists the strings, and a Creative Commons score needs `source.page`.
4. Add the composer to `composers.json` if they are new, and the source to `sources.json`.

A hard piece is welcome. The site shows its grade, and visitors can filter by it.

## Everything from a Mertz library

```bash
npm run import -- path/to/library
```

It sorts the songs into `songs/` and `private/` by their license, and leaves out what was withdrawn. A free song that should stay private goes on a line of its own in `private/keep-private.txt`. If the import stops because it doesn't know whose score a song is from, add its owner, page and license to `credits.json`.

## Check it

```bash
npm run check && npm run build
```

The build stops and names every song whose license or credit is missing. Look at the new song with `npm run dev`: play it, and read its credit under the tab. Commit, and push only when the user says so.
