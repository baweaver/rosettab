---
name: index-a-tab-site
description: Survey a website or collection of tabs or scores and record what could be published here, under which license, and whom to ask. Use when someone names a site to look at, asks what else could be added, or wants the list of possible sources brought up to date.
---

# Index a tab site

The result is a list of what could go on the site. Nothing is copied yet.

1. **See whether it is blocked.** Look for the site in `withdrawn.json` and for `"permission": "withdrawn"` in `sources.json`. If it is there, stop and say so.
2. **Find the site's own terms.** Read its license, terms or about page, and its `robots.txt`. If it turns automated visitors away, don't work around that: ask the user to look instead.
3. **Judge each piece twice.** The composition and the score or tab have separate rights. A tab of a public domain piece can still belong to whoever wrote the tab.
   - The composition is in the public domain in the United States if it was published more than 95 years ago, counted to the end of the year.
   - The score or tab needs a license in `src/library/licenses.ts`, or its author's permission in writing.
   - Take the license from the piece's own page. A collection's page can be wrong about single pieces.
4. **Give each piece a status** in `private/could-be-public.csv`, which Git ignores: `ready`, `needs permission`, `needs a free score` or `not possible`. If the license couldn't be checked, write `unverified`. Fill in `source_id`, so that everything from one place can be found together.
5. **Add the site to `sources.json`** with its name, address, license, the people behind it, a page to contact them and `"permission": "not asked"`. Link the contact page, and don't copy anybody's private address or phone number.
6. **Report** how many pieces have each status, and what couldn't be checked.

Don't name copyrighted songs that can't be published in any file of this repository. Count them.

Next: [ask for permission](../ask-for-permission/SKILL.md), then [add songs](../add-songs/SKILL.md).
