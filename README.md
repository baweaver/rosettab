# Rosettab

Free classical guitar tabs that play in the browser, slow down and loop: **[baweaver.github.io/rosettab](https://baweaver.github.io/rosettab/)**

The music is in the public domain, and the scores behind the tabs are free or under a Creative Commons license. [Mertz](https://github.com/baweaver/mertz) arranged them for guitar. The site has no server: it is a folder of files, and GitHub Pages builds it again on every push to `main`.

## Run it

You need [Node.js](https://nodejs.org) 22.18 or later.

```bash
npm install
```

```bash
npm run dev
```

That opens the site at http://127.0.0.1:3300. `npm test` runs the tests, and `npm run build` writes the finished site to `dist/`.

## Add a song

Each song has a folder in [songs](songs). To add one, make a folder with two files in it:

- `main.json`, a tab from Mertz: `mertz song.mid -o main.json`
- `song.json`, which says what it is and where the score came from:

```json
{
  "title": "Arietta",
  "composer": "edvard-grieg",
  "opus": "Op. 12 No. 1",
  "key": "D major",
  "source": {
    "id": "dcml-grieg_lyric_pieces",
    "license": "CC BY-NC-SA 4.0",
    "page": "https://github.com/DCMLab/grieg_lyric_pieces/blob/main/MS3/op12n01.mscx"
  }
}
```

There is no list to update. Every build reads the folders and makes the index, the grades, the credits and a page for each song. If there are other versions, name them `easy.json`, `full.json` or `practice.json`. Put a `main.mid` or `main.mxl` next to a tab to offer it as a download. A new composer goes into [composers.json](composers.json), and a new source into [sources.json](sources.json).

A build stops if a song has a license that doesn't allow a public page, or if a Creative Commons score has nobody to credit.

To bring in everything that Mertz arranged at once, give the folder of a Mertz library. Free songs that are at most Grade 8 go to `songs/`, and the rest that only you may have go to `private/`:

```bash
npm run import -- path/to/library
```

The names and pages behind the Creative Commons scores come from [credits.json](credits.json). An import stops if it doesn't know a source.

## Songs that only you may have

Put them in a folder called `private/`, either as song folders like the ones above or as single `.json` tabs from Mertz. `npm run dev` shows them next to the others and marks them. Git ignores the folder, and a build never opens it. To keep them somewhere else, set `ROSETTAB_PRIVATE` to that folder.

## Take songs down

If somebody doesn't want their scores here, one command takes down everything that came from them. It works for a source in `sources.json`, for the name of an editor and for a single song:

```bash
npm run withdraw -- mutopia
```

Add `--dry-run` to see what would go. Later imports leave those songs out too. `sources.json` also has where to reach each source and whether they said yes.

## Licenses

| What | License |
|---|---|
| The code | [MIT](LICENSE) |
| The arrangements | In each `song.json`. If the score is share-alike, its own license, and otherwise [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| The scores | In each `song.json`, with the people who made them |

The [start page](https://baweaver.github.io/rosettab/) explains what that lets you do, and the [credits](https://baweaver.github.io/rosettab/credits/) name everybody.
