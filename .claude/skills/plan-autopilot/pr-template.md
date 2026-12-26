# PR body template

Use the repo's own PR template if it has one, and fill its headings with these sections.

```markdown
## Step N: <name> (<audit or issue numbers>)

**Merge #A and #B first.** This branch is stacked on them.   ← only if stacked
It marks Step N done in PLAN.md <and items X, Y done in AUDIT.md>.

### Did the bug happen?
- <bug>: yes. <what you saw, with numbers: "180 damage from the counter edge">.
- <bug>: no. <what happened instead>. Not fixed; see below.

### What's new
- <plain-words bullet per change>

### Tests
- <new spec file>: <what each test checks, with expected numbers and the math>
- In the session: build ✓, <fast checks> ✓, smoke ✓, <specs run> ✓
- <bot or benchmark numbers, before → after, including anything that moved the wrong way>

### Review notes (a separate reviewer checked the plan; all fixed)
- <what it caught> → <what changed>

### Picks made without asking (you can change any)
- <decision and the chosen value>

### Try this
- <short action> → <what you should see>

<the repo's or session's required footer>
```
