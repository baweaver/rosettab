---
name: block-a-source
description: Blacklist a website, source, editor or piece so that nothing from it is ever added, or allow it again. Use when an owner says no in advance, a site forbids reuse, or a source has proved unreliable about its licenses.
---

# Block a source

This is the same command as for [removing songs](../remove-songs/SKILL.md). It also works for a site that nothing has come from yet:

```bash
npm run withdraw -- site example.com --why "The terms forbid reuse"
```

`site` includes its subdomains, and it looks at a score's own page and at the site it was first typed on. `editor` and `piece` can be blocked in advance too. A `source` has to be in `sources.json`.

`withdrawn.json` is public, so `--why` has to be fair and short, with nothing private in it.

A blocked song is left out of imports, of the site and of development, even if its folder is still there. To allow something again, the owner has to have agreed, or the reason has to be gone:

```bash
npm run withdraw -- site example.com --undo
```

That doesn't bring songs back by itself. [Add them](../add-songs/SKILL.md) again.
