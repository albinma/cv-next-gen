# Private Material guards

Private Material (see `GLOSSARY.md`) lives in `private/`, which `.gitignore` ignores. The repo is public, so the ignore rule and the two guards below are the only barrier. `docs/SPEC.md` section 7 is the decision.

## The two guards

| Guard | Fails when | Runs |
| --- | --- | --- |
| `checks/private-material/tracked.ts` | any path under `private/` is tracked or staged | the pre-commit hook, and CI as the `private` step of `pnpm verify` |
| `checks/private-material/staged.ts` | a staged file, or its name, holds a value from the contact file | the pre-commit hook only |

`lefthook.yml` runs both on every commit. `pnpm private:check` runs the first by hand.

The second guard is local only. The contact file exists on the owner's machine and nowhere else, so CI cannot run the scan and never tries to.

## The contact file

`private/contact.yaml` holds the Private Contact Details as a flat YAML map of keys to values:

```yaml
email: jane.doe@example.com
phone: "+1 202 555 0143"
```

- **`email` and `phone` are required by `pnpm app render`**, and are the only two keys a Tailored Resume or a Cover Letter shows. This format is decided (`docs/SPEC.md` section 22). Any other key is guarded and never shown.
- **Every value in the file is guarded**, so the file holds only what must stay private. A value that is public, such as the owner's name, would stop every commit that mentions it.
- A nested value, or a value shorter than 4 characters, stops every commit: the scan cannot guard it, and says which key it is.
- A phone number is matched on its last 8 digits, with spaces, dots, dashes or brackets between them, so it is found with or without its country code. Any other value is matched as written, ignoring case and line breaks.
- With no contact file the scan passes. That is the case in every worktree, which is why work that touches Private Material runs in the main checkout.

## Rules for agents

- Never pass `--no-verify` to `git commit`, and never `git add --force` a path under `private/`.
- A guard's output names the file and the key, never the value. Keep it that way: do not print, log or paste a value from the contact file anywhere.
- When a guard fails, fix the staged content. If it looks like a false alarm, stop and ask the owner.
- Tests use fake details only: `example.com` addresses and `555-01xx` numbers.

## Limits

- The scan reads staged files as text. It does not see a value inside a compressed or encoded file such as a PDF or an image.
- It checks the commit being made. It does not read history, and a commit made with `--no-verify` or on a clone without the hooks skips it.
- A value written differently from the contact file (an address abbreviated, an email obfuscated) is not found.
