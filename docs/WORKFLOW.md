# Working with Claude Code on this project

How to feed the build plan to Claude Code, task by task, without the sessions drifting.

---

## 1. File placement

```
CLAUDE.md               ← loaded automatically EVERY session
docs/BUILD_PLAN.md      ← the full plan, read on demand
docs/WORKFLOW.md        ← this file
docs/AUTH.md            ← auth/session/CSRF architecture, written up after Task 4
docs/TRANSACTIONS.md    ← every multi-table write, written up after Task 8
docs/TECH_STACK.md      ← plain-language explanation of every dependency
docs/wireframes/*.html  ← UI reference
docs/db/*.sql           ← schema and seed data
docs/db/*.dbml          ← same schema, dbdiagram.io format
```

The distinction matters: **`CLAUDE.md` loads automatically, `BUILD_PLAN.md` does not.**

So `CLAUDE.md` holds only what must *always* be in context — the stack, the rules, the
backtick-the-`user`-table warning. The plan itself is reference material; Claude reads it
when you point at it.

Keep `CLAUDE.md` short. Everything in it competes for attention with your actual request,
and a bloated one makes every rule weaker.

```bash
git add CLAUDE.md docs/
git commit -m "docs: build plan, workflow, wireframes, schema"
```

---

## 2. One session per task

This is the most important rule. **Never paste the whole BUILD_PLAN.md in.**

Long sessions drift. As context fills up, instructions from the start of the conversation
lose their grip — the rules you set during Task 1 are barely influencing behaviour by Task 6.

After each task:

```
/clear
```

That wipes the conversation but reloads `CLAUDE.md`. The rules survive; the accumulated
noise doesn't.

---

## 3. The four-step task cycle

Same loop for every task.

### Step 1 — Start in plan mode, not in code

Press `Shift+Tab` twice to enter plan mode. Then:

```
Read @docs/BUILD_PLAN.md, Task 1.
Don't write code yet — tell me which files you'll create and what goes in each.
```

This is cheap insurance. If the approach is wrong, you correct it in one sentence instead
of deleting fifteen files.

### Step 2 — Approve and build

```
Good, go ahead.
```

### Step 3 — Verify it yourself

Don't trust the summary. Run `npm run dev`, open the browser, click the thing. A confident
"I've implemented the login flow" and a working login flow are different claims.

### Step 4 — Read the diff, then commit

```bash
git diff
git add . && git commit -m "task 1: express scaffold with CSRF and session config"
```

If anything in the diff is unclear, ask **in the same session**, while the context is still
warm:

```
Explain lines 23-31 of server.js. Why does csurf come after cookie-parser?
```

You have to defend this code. Don't commit what you can't explain.

---

## 4. A full Task 1 session, start to finish

```
> /clear

> Read @docs/BUILD_PLAN.md — the Stack decision section and Task 1.
  I'm in plan mode: don't write code, describe the structure.

[Claude proposes the layout]

> Add a .gitkeep inside storage/ so git tracks the empty directory.
  Rest looks right, go ahead.

[Claude writes the files]

> npm run dev

[you check localhost:3000 in the browser]

> Show me server.js in full and walk me through the middleware ordering.

[you read it, you understand it]

> git add . && git commit -m "task 1: express scaffold"
```

Next task starts fresh, after `/clear`.

---

## 5. When something goes wrong

The key instinct: **don't try to repair a broken task through a long back-and-forth.**

After three or four failed attempts the context is polluted with wrong turns, and each new
attempt is reasoning from that mess. Instead:

```bash
git reset --hard        # back to the last commit
```

Then `/clear` and restart the task with a sharper prompt. This is almost always faster than
untangling.

This is exactly why you commit after every task — those commits are your checkpoints.

---

## 6. Task 8 gets its own treatment

The purchase transaction is the graded centrepiece. Slow down there.

```
Do Task 8, but incrementally.
First write ONLY the transaction skeleton — getConnection, beginTransaction,
commit, rollback, release in finally — with no business logic.
Show me that, then we'll fill it in together.
```

Then, separately, ask it to prove the rollback works:

```
Temporarily make the payment INSERT throw, run the flow, and show me that no
orphaned purchased_policy row was left behind. Then revert the change.
```

That does two jobs: it verifies the code actually rolls back, and it hands you a concrete
demonstration for your defence.

---

## 7. Small habits that pay off

- **Reference files with `@`.** `@docs/wireframes/dashboard_wireframe.html` is far more
  precise than "the dashboard wireframe".
- **Put the task number in the commit message.** Makes it trivial to trace where a given
  change came from later.
- **Stop it the moment it invents CSS.** "You're writing new styles. Use the existing
  classes from @docs/wireframes/." It's a rule in `CLAUDE.md`, but it still needs
  reinforcing sometimes.
- **Ask for explanations while the context is live.** After `/clear`, Claude has no memory
  of why it made a given choice — you'd be asking it to reconstruct, not recall.

---

## 8. Quick reference

| Situation | Action |
|---|---|
| Starting a task | `/clear`, then plan mode, then point at the task |
| Task finished and verified | `git commit` with the task number |
| Task went sideways | `git reset --hard`, `/clear`, retry with a sharper prompt |
| Don't understand the code | Ask in the same session, before `/clear` |
| Claude invents new styling | Point it back at `@docs/wireframes/` |
| Working on Task 8 | Incremental steps, and prove the rollback |
