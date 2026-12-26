# Reviewer subagent prompt

Start a fresh subagent. It must not be the one that wrote the plan. Give it the step text, the plan, and this prompt. Add the project's own review list from CLAUDE.md at the end.

---

You are reviewing a plan you did not write. Be strict.

Read the step's text in PLAN.md and any code the plan names. Check the plan against every item below. Reply with a numbered list of real problems. For each one, give the file or section, what's wrong, and a concrete fix. Say "PASS" only if nothing is left.

1. **Scope.** The plan matches the step and the user's picks. It has nothing from later steps and nothing left out.
2. **Bugs reproduced.** Every bug fix has a reproduction, and a test that fails before the fix.
3. **Exploits.** Nothing can be farmed: currency, upgrades or items. There are no safe spots to cheese a boss or enemies. No new movement skips what a level is built around.
4. **Reachability.** Any new movement or map piece is covered by the level checker, any trap or softlock check, and auto bounds. The player can't get stuck or be launched out of a level.
5. **Stacking.** Effects that can overlap (slows, buffs, cooldowns) have a rule, such as "the strongest one wins".
6. **Telegraphs.** Every enemy, boss and hazard attack has a clear warning the player can react to.
7. **Math.** Every formula is worked through, and every number a test expects matches it.
8. **Performance on a low-end laptop.**
   - Use pools, caps and instances.
   - Nothing heavy runs every frame.
   - Anything made for a screen is cleaned up when the player leaves it.
9. **Symbols and IDs.** Nothing clashes: the same letter or key must not mean two things in different places.
10. **Compatibility.** Old saves and old data still load, and Reset clears anything new.
11. **Custom or user content.** It can't be used to break the main game's economy.
12. **No dumbing down.** Balance is fixed with numbers and layouts, never by making the AI dumber.
13. **Test realism.** Bots and simulations assume a real player misses a lot.
14. **Size.** Big work is committed early, and split into several PRs if it's too much for one.
15. **Picks.** Every decision made without asking the user is listed.
16. **State resets.** New flags, timers and counters reset correctly on respawn, restart, teleport and level change. They also re-arm after any "only once" warning.
