---
name: remove-songs
description: Take songs off the site, whether one piece, everything by an editor, or everything from a source or website. Use for a takedown request, when somebody withdraws their consent, or when a license turns out to be wrong.
---

# Remove songs

When somebody asks for their work to be removed, do it first and ask questions later. They don't have to give a reason, and it doesn't matter whether the license allows the use.

1. **See what would go:**

```bash
npm run withdraw -- source mutopia --dry-run
```

| To remove | Command |
|---|---|
| All from a source in `sources.json` | `npm run withdraw -- source mutopia` |
| All by one editor | `npm run withdraw -- editor "Name"` |
| All that came from a website | `npm run withdraw -- site example.com` |
| One piece | `npm run withdraw -- piece grieg-arietta-op12-no1` |

2. **Compare it with the request.** If they said “all of them”, look under their name, their site and the source. Check `credits.json` for `typed_from` too: a score can have passed through a second site.
3. **Run it** without `--dry-run`. The songs are deleted, and later imports leave them out.
4. **Check** with `npm run check && npm run build`, commit, and ask the user to push. The site changes once GitHub has built it.
5. **Draft an answer** to the person, with what was removed and when it is gone. The user sends it.

The old files stay in the history on GitHub. If the person wants those gone too, tell the user: the history has to be rewritten and force-pushed, which is theirs to decide.

If only a credit or license is wrong, fix `song.json` and `credits.json` instead.
