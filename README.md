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
  "title": "In stiller Nacht",
  "translation": "In the Silent Night",
  "composer": "johannes-brahms",
  "key": "G major",
  "tuning": {
    "name": "Standard",
    "strings": ["E2", "A2", "D3", "G3", "B3", "E4"]
  },
  "owner": {
    "score": ["Klaus Rettinghaus"],
    "arrangement": ["Brandon Weaver"]
  },
  "source": {
    "id": "mutopia",
    "license": "CC BY 4.0",
    "page": "https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1709"
  }
}
```

- `title` is in the language of the piece. If that is German, `translation` has its English name. The site shows both, and a search finds either.
- `tuning` has the strings from the lowest to the highest, and a `capo` if there is one.
- Which version of Mertz made a tab is in the tab itself, as `mertz`. The page shows it, so nothing about it goes into `song.json`.
- `owner` names who made the score and who made the tab. With CC0 and the public domain, that is who gave it away.
- `written_for_guitar` is `true` for music that a composer wrote for guitar, so that the credit doesn't call it an arrangement.
- `source` is where the score came from. Its `license` is the one of the score, and the one of the tab follows from it.

There is no list to update. Every build reads the folders and makes the index, the grades, the credits and a page for each song. If there are other versions, name them `easy.json`, `full.json` or `practice.json`. Put a `main.mid` or `main.mxl` next to a tab to offer it as a download. A new composer goes into [composers.json](composers.json), and a new source into [sources.json](sources.json).

A build stops if a song has a license that doesn't allow a public page, if nobody is named as its owner, or if the tuning isn't the one of the tab.

To bring in everything that Mertz arranged at once, give the folder of a Mertz library. Free songs go to `songs/`, and the rest that only you may have go to `private/`:

```bash
npm run import -- path/to/library
```

Whose score each one is, its page and its license come from [credits.json](credits.json). An import stops if a free song isn't in it.

## Songs that only you may have

Put them in a folder called `private/`, either as song folders like the ones above or as single `.json` tabs from Mertz. `npm run dev` shows them next to the others and marks them. Git ignores the folder, and a build never opens it. To keep them somewhere else, set `ROSETTAB_PRIVATE` to that folder.

## Take songs down

If somebody doesn't want their scores here, one command takes down everything that came from them. It takes a `source` in [sources.json](sources.json), an `owner`, a `site` or a single `piece`:

```bash
npm run withdraw -- source mutopia
```

Add `--dry-run` to see what would go. What was withdrawn stays out of later imports, and a site can be blocked before anything came from it. `sources.json` also has where to reach each source and whether they said yes.

## Skills for Claude Code

[.claude/skills](.claude/skills) has step by step guides, which [Claude Code](https://claude.com/claude-code) picks up by itself and people can read too:

- [Index a tab site](.claude/skills/index-a-tab-site/SKILL.md): what a site has that could be here, and whom to ask
- [Ask for permission](.claude/skills/ask-for-permission/SKILL.md), and record the answer
- [Add songs](.claude/skills/add-songs/SKILL.md)
- [Remove songs](.claude/skills/remove-songs/SKILL.md)
- [Block a source](.claude/skills/block-a-source/SKILL.md), or allow it again

## Licenses

| What | License |
|---|---|
| The code | [MIT](LICENSE) |
| The arrangements | In each `song.json`. If the score is share-alike, its own license, and otherwise [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| The scores | In each `song.json`, with the people who made them |

The [start page](https://baweaver.github.io/rosettab/) explains what that lets you do, and the [credits](https://baweaver.github.io/rosettab/credits/) name everybody.
