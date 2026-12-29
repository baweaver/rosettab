---
name: ask-for-permission
description: Ask the owner of a site, collection or score whether their work may be used here, and record the answer. Use before a new source is published, when someone asks who hasn't been asked yet, or when an owner has answered.
---

# Ask for permission

A free license already allows most of what this site does. We ask anyway, because people should know where their work goes and be able to say no.

1. **List who hasn't been asked.** Those are the entries in `sources.json` with `"permission": "not asked"`.
2. **Draft the message** and show it to the user. Say who is asking, what the site is, which pieces, how they are credited, and that any or all of them can be removed at any time without a reason. There is a letter to start from in `docs/could-be-public.md`.
3. **Let the user send it.** Never send a message, open an issue or fill in a contact form without a clear yes to that exact text and recipient.
4. **Record it** in `sources.json`:

| What happened | `permission` | Also set |
|---|---|---|
| The message was sent | `asked` | `asked_on` |
| They said yes | `granted` | `answered_on`, and any conditions in `notes` |
| They said no, or changed their mind | [Remove their songs](../remove-songs/SKILL.md) | The command sets it |

No answer isn't a yes. If the license doesn't allow the use by itself, the pieces stay out until there is one.
