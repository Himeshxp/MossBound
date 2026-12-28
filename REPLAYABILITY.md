# Stompwood replayability implementation guide

## Implementation status

All 16 tasks are implemented. The original task descriptions and prompts below are retained for reference. Use npm.cmd run test:journal for short automated checks. Long playthroughs and economy tuning remain manual.

### Player checks

- **Home → Bosses**. Beat a guardian in a regular run, then practice it. Check that your suspended campaign still resumes. Defeat all four distinct types to unlock Gauntlet. Confirm a loss ends the attempt and a clear saves your best time.
- **Home → Expedition**. Choose three trails and defeat the boss. Continue once, then cash out for 150 bonus coins. On a separate run, risk the bonus and lose. Only the unclaimed bonus should be lost.
- **Home → Mastery**. Switch heroes and compare their XP. Equip a badge at level 5 and verify it on Profile after reloading. The level 30 title is cosmetic.
- **Home → Quests → Weekly**. Claim each reward once. Weekly progress resets on Monday at 00:00 UTC.
- **Campaign → Rank**. Win a full campaign starting on the first map. On that difficulty, start from the beginning again and select a rank. Clear each rank to unlock the next. Normal remains available. Earlier records alone do not prove a complete campaign win.
- **Endless**. Check two reward choices every three stages and a rotating condition beginning on stage 7.

## Pick a task by effort

**Low usage today? Start with B1.** P1 and Q1 are also independent. These three tasks build foundations. For the shortest path to a visible reward, complete M1 and M2.

Estimates include implementation and testing after prerequisites are complete. Actual model usage varies. Scan from the top and choose the first unfinished task whose prerequisite is done. Skip blocked rows. For example, Q4 is small only after Q3 ships. Keep the IDs unchanged when switching chats.

| Rank | Effort | ID | Task | Requires | Main work |
|---|---|---|---|---|---|
| 1 | Very low | B1 | Boss discovery | None | Record defeated guardian types |
| 2 | Low | P1 | Prestige eligibility | None | Recognize complete campaign wins |
| 3 | Low | Q1 | Quest rules | None | Build and test counters without UI |
| 4 | Low | Q4 | Weekly quests | Q3 | Reuse the daily quest system |
| 5 | Medium | M1 | Hero XP | None | Award XP across several gameplay events |
| 6 | Medium | M2 | Mastery rewards | M1 | Add hero pages and cosmetic unlocks |
| 7 | Medium | Q3 | Quest screen | Q2 | Show progress and claim buttons |
| 8 | Medium | B3 | Boss gauntlet | B2 | Chain existing rematches |
| 9 | Medium | X3 | Cash out | X2 | Bank or risk expedition rewards |
| 10 | High | Q2 | Quest tracking | Q1 | Prevent duplicate progress and payouts across saves |
| 11 | High | E2 | Endless conditions | E1 | Combine seeded modifiers with items and enemy movement |
| 12 | High | P2 | Prestige ranks | P1 | Apply optional modifiers and preserve normal play |
| 13 | High | E1 | Endless choices | None | Resume a pending choice across stage transitions |
| 14 | Very high | X2 | Expedition routes | X1 | Generate and balance branching routes |
| 15 | Very high | X1 | Expedition runs | B2 | Build a separate four-stage adventure |
| 16 | Very high | B2 | Boss rematches | B1 | Isolate every exit, restart and save from the campaign |

## Three prompts to copy

Open the Stompwood project in a coding assistant. Use prompt 1 for the smallest task. Use prompt 2 in a fresh chat for each following task, replacing P1 with your chosen ID. Use prompt 3 after each feature or when a test fails. Keep this file in the project so you do not need to paste the code or old conversation.

**1. Start with boss discovery**

> Read REPLAYABILITY.md, especially Shared rules and B1. Implement B1 only in this workspace. Inspect the current files first. Record defeated guardian types, test saving and reloading discovery, and stop before adding a menu or rematch. Summarize changed files, commands, results and the next task ID. Do not implement the whole roadmap.

**2. Build one small part**

> Read REPLAYABILITY.md. My task ID is P1. Follow Shared rules and only the section for this ID. Verify prerequisites in the actual code. If a prerequisite is missing, tell me which ID is needed and stop. Otherwise implement this one task, add focused regression tests, run them, inspect your diff, and report what works, what remains unverified and which ID comes next. Leave unrelated files and my existing changes alone.

**3. Verify or repair a feature**

> Read REPLAYABILITY.md. Review the Quests feature against its listed acceptance checks. Inspect the implementation, run focused tests and try the player flow in a clean browser profile. Also test an old save and a reload. Fix only reproducible problems caused by this feature. Never relax a test to make it pass. Report results, remaining issues and exact steps for anything you could not verify. Stop before adding another feature.

Replace Quests in prompt 3 with the feature being checked. If you use a different model, give it the last task ID and the last test summary. It should check the files itself.

## Dependencies by feature

| Feature | Tasks in order | What the player gains |
|---|---|---|
| Quests | Q1 → Q2 → Q3 → Q4 | Daily, general and weekly coin rewards |
| Boss Rush | B1 → B2 → B3 | Quick rematches and a boss gauntlet |
| Character Mastery | M1 → M2 | Progress with each hero |
| Endless improvements | E1 → E2 | Choices and changing conditions |
| Expeditions | X1 → X2 → X3 | Short branching adventures |
| Prestige | P1 → P2 | Optional harder campaign replays |

Q1 through Q3 work without weekly quests. You can pause after any complete feature. B2 establishes the separate run handling that X1 needs. Other features can ship independently. Do not show unfinished choices in the game.

## Shared rules

- This is a JavaScript Phaser game. It renders a 576 × 324 canvas. Use the current plain scripts and pixel art helpers. No framework, server, account system or new dependencies are needed.
- Read only the relevant functions first. Use function names because line numbers change. Check git status before editing. Never revert unrelated work or reset real player data.
- New script files must load in index.html before their first use. sim.cjs separately concatenates scripts and splits at function create(). Include new gameplay dependencies there in the correct order. Avoid duplicate top-level names. Keep browser-only drawing out of pure logic.
- game.js owns save initialization, persist(), start(i, resume, carry), step(), hurt(), action(), readPad() and update(). run.js owns earn(), recordKill(), saveRun(), completeStage(), revive(), finish(), progress(), profile() and the shop. Read the actual call sites before adding a hook.
- Store profile progress in new fields under save. Store only current-run data under stats and check both saveRun() and the next-stage save in completeStage(). Use stable IDs, validate missing or invalid new fields and preserve all unrelated fields. No second localStorage key. Never call resetScreen() for migration.
- Money matters. earn(n) increases score, run coins AND wallet. A quest payout changes only save.wallet. Save the claimed flag and wallet together in one persist(). During gameplay keep reward progress and consumed pickup/enemy IDs in the same save snapshot. Avoid per-frame writes. Test from a known wallet because testing builds can grant a starting balance.
- game.js uses mode 0 Easy, 1 Medium, 2 Hard, 3 Hardcore. Endless uses stats.endless and temporarily changes mode. Use runMode() for identity. Map index, stats.slot and stats.depth are different. Preserve seeded routes, existing boss schedules, item balance, weapon prices, movement, trained stats and 40 base Hardcore damage. Do not add a shotgun.
- Use art.js menu(), draw(), button(), panel() and label(), plus run.js backdrop(). Drawing runs every frame. Do not grant rewards, roll choices or write saves inside draw functions. Use existing button callbacks for mouse, touch, keyboard and gamepad. Handle Esc and controller Back through action(). Keep Pause free of the item guide. Use Shop → Gear for item details, purchases and upgrades.
- Open Bosses, Expedition, and Mastery directly from Home. Keep Continue available for suspended runs. Add entries only as their features ship. Use uppercase text supported by the bitmap font. Check focus, paging, return navigation, reduced motion, low graphics and muted audio.
- Test each task with deterministic inputs. Follow sim.cjs for Node assertions and check-items.cjs for Playwright with local Phaser. Use isolated browser storage. Run npm.cmd run test:items and the relevant broader checks, node sim.cjs and node check.cjs. Run the latter separately if the first fails. Earlier runs encountered boss, vault and fullscreen assertions. Reproduce failures on unchanged code before calling them pre-existing. Do not modify unrelated systems to force a pass.
- At handoff list the task ID, changed files, save fields, tests actually run, remaining issues and next ID. Do not mark a task complete based only on reading the code.

## Very low effort

### B1 — Discover bosses

Requires no prior task.

Record actual defeated guardian types from the lethal boss branch in mobs.js. Read guardians and makeBoss() in adventure.js. Use stable keys mapped to boss.type, since harder routes shuffle guardians. Save discovery once per type. Do not infer exact kills from unlocked maps. For legacy profiles without discovery history, allow the first guardian as practice. Test repeated kills, shuffled stages and migration. No new fight yet.

## Low effort

### P1 — Eligibility

Requires no prior task.

Track full campaign wins per difficulty. Require a normal run started at the beginning, all stages cleared and a genuine victory. Exclude late map starts, debug, practice, Endless and expeditions. Do not infer full victories from save.open or high scores. Store highest completed rank per difficulty, with rank 0 meaning a normal full victory. Distinguish missing history from rank 0. Test each exclusion and a resumed full run.

### Q1 — Quest rules and save data

Requires no prior task.

Create quests.js with a small catalog and pure functions to normalize quest data, select the current period, apply an event and claim a completed quest. Use save.quests with a version, current daily period, progress by stable quest ID and claimed flags. General quests last forever and pay once. All three dailies are available together. Use a supplied timestamp and UTC calendar date. Reset only daily data at midnight UTC. Ignore backward dates so an older date cannot reopen paid quests. No rewards for missed days. Local clocks cannot prevent all cheating.

| ID | Period | Objective | Coins |
|---|---|---|---:|
| d_coins | Daily | Pick up 40 loose coins | 25 |
| d_kills | Daily | Defeat 12 ordinary or elite enemies | 35 |
| d_clear | Daily | Clear 2 stages | 40 |
| g_first | General | Clear the first stage of any run | 50 |
| g_gems | General | Collect 30 gems | 100 |
| g_boss | General | Defeat 5 bosses | 150 |
| g_clean | General | Clear 3 stages without taking damage | 200 |
| g_veteran | General | Defeat 500 non-boss enemies | 350 |

Cap each counter at its target. A claim must recheck the period, ID, target and claimed flag. Return zero for invalid or duplicate claims. Keep claiming manual. Add a focused Node test file using the project's script-loading pattern. Verify old saves, exact thresholds, repeated claims, a missed day, midnight, backward dates and general progress surviving rollover. Stop before connecting gameplay.

### Q4 — Weekly tab

Requires Q3.

Reuse the same catalog and payment code. Use Monday 00:00 UTC as the weekly boundary, keyed by that Monday's date. Add 15 stage clears for 180 coins, 100 non-boss kills for 150 coins and 3 bosses for 200 coins. Test Sunday to Monday, New Year and a daily reset midweek. Only the appropriate period resets.

## Medium effort

### M1 — Per-hero XP

Requires no prior task.

Use run.js roster and heroes. IDs are sparse, so key save.mastery by hero ID. Each hero starts at level 1. Award 2 XP per non-boss kill, 20 per clear and 30 per boss. Each 100 XP advances one level, capped at 30. Credit the hero who earned the event. Exclude practice and debug. Reuse Q2 hooks if present. No XP from loading, rendering or claiming coins. Test hero switching, cap, save/resume and duplicate boss callbacks.

### M2 — Mastery rewards

Requires M1.

Add HOME → MASTERY with hero paging, level, XP bar and milestones. Start with cosmetic profile badges at levels 5, 10, 15, 20 and 25 and a hero-specific title at 30. Derive unlocks from XP and allow equipping earned rewards. Preserve skins, outfits and training. Verify locked rewards cannot be equipped and no hero stats change. More elaborate skins or trails can be a later art task.

### Q3 — Playable quest screen

Requires Q2.

Add HOME → QUESTS, with DAILY and GENERAL tabs. Show three rows per page with objective, current/target, coin reward and an explicit CLAIM button only when ready. Show CLAIMED after payment. Keep the wallet visible and show time to daily reset. Clamp page and focus when a claim removes a button. Back returns to Home. Opening a row never pays it.

Use Playwright to complete an objective, claim twice rapidly, reload and verify exactly one payment. Check the last page, keyboard selection, touch, controller Back and the menu with a suspended run. Capture a screenshot. This is the first playable release.

### B3 — Gauntlet

Requires B2.

Unlock after all distinct guardians are discovered. Fight each once in catalog order. Carry health and shields, restore 15 HP between fights up to the cap, and end on defeat. No revives. Show opponent number, total elapsed gameplay time and best completed time. Reuse the rematch protections. Test the final fight ends exactly once and no campaign data changes.

### X3 — Cash out or continue

Requires X2.

After winning a boss, bank 75 pending coins per completed leg. Offer CASH OUT or CONTINUE. Continuing risks only the pending bonus. Defeat forfeits that bonus and leaves earned wallet coins untouched. Explain this before selection. Credit the bonus once on cash out, then clear pending state. Track best legs separately. Test two legs, defeat, repeated cash out and quitting. Keep the regular campaign reward path unchanged.

## High effort

### Q2 — Connect quest events and payment

Requires Q1.

Initialize safely after loading save. Add one event per actual gameplay outcome. Reuse these events for later features only when needed.

- items.js collectLoot() counts a collected type 0 coin as one even with Coin Doubler. Type 1 counts one gem. Ignore item pickups, chests, wallet grants and kill payouts for loose-coin progress.
- mobs.js damageEnemy() already distinguishes a boss using e === boss. Award one kill event in the lethal branch. Include Bomb kills through that same path. Do not also count recordKill() or the boss victory animation.
- game.js hurt() marks stats.stageDamaged only on accepted hits, including shield absorption, spikes and void. Ignore safe frames. Keep it through respawn, revive, vault visits and resume. Reset on a genuinely new stage, including the saved next-stage snapshot. Treat resumed legacy stages with unknown damage history conservatively.
- run.js completeStage() emits one clear before any final-stage return. Use the run's first clear for g_first. Exclude debug launches from quest credit. Do not create separate counters for every screen.
- Add one claim callback that credits only the wallet and persists once. Check rollover on entry, events and claims. Update an open screen at midnight through update(), without writing every frame.

Test a doubled coin, gem, Bomb multi-kill, boss death, ignored hit, shield hit, clean stage, final clear, resume and double-click claim. Confirm payout never changes run score or feeds another quest.

### E2 — Rotating conditions

Requires E1.

Every six stages introduce one visible condition for the next six, selected from a separate seeded stream in levels.js. Start with double loose-coin value or 10 percent faster ordinary patrols. Exclude bosses. Define doubling with Coin Doubler as 3x total, consuming one allowance per physical coin. Keep the quest counter at one. Show the condition and its remaining stages. Test boundaries, reload, seeded routes and no effect outside Endless.

### P2 — Optional ranks

Requires P1.

Offer the next rank from the campaign difficulty screen only after eligibility. Keep normal play available. Start with three cumulative ranks. Rank 1 adds 5 percent ordinary patrol speed, rank 2 reduces Medkit healing by 10 percent relative to the upgraded amount, rank 3 adds another 5 percentage points of patrol speed. Show modifiers before launch and adjusted healing in the relevant in-run feedback. Save the chosen rank in stats. Award a profile badge per cleared rank. No resets of purchases, training, wallet or map progress. Test resume, restart, maximum rank and switching back to a normal run.

### E1 — Choose a boon

Requires no prior task.

Only stats.endless runs qualify. After each third completed stage, pause before progress() launches the next map. Offer two choices, repair 20 HP or restore 15 hero shield, both capped at trained run maxima. Allow Continue when both are full. Persist a pending choice with the next-stage snapshot. On reload reopen the pending choice. On selection save the updated values and clear pending exactly once. Test depth 3 to 4, reload before and after selection, and normal campaign isolation.

## Very high effort

### X2 — Branching choices

Requires X1.

Before each regular stage present two seeded route cards with distinct map names and tradeoffs. Treasure Trail gives 15 bonus wallet coins on clear. Sanctuary restores 15 HP on entry. Monster Den uses the existing tougher mob remix and grants one Rare pickup at a safe spawn. Pair the two routes with distinct eligible bonuses from the six Endless choices. Prefer unseen bonuses before repeating a pair. Use a separate random stream and avoid repeated maps within the expedition. Show the exact benefit before selection. Test rapid clicks, stable choices, safe spawns and no duplicate rewards.

### X1 — Separate short run

Requires B2.

Requires B2's campaign isolation. Add a distinct expedition activity. Start with three existing maps followed by one existing boss arena. Use Medium rules, no revives, no checkpoints and no mid-run resume. Carry HP, shield and run items across stages. Store expedition seed, step and route separately from campaign progress. Reuse the ordinary game loop. Verify all exits leave a suspended campaign intact and the boss ends the expedition exactly once.

### B2 — Single rematch

Requires B1.

Add HOME → BOSSES with practice and discovered opponents. Use adventure.js debugMenu() launch positioning as a reference only. Build a production entry path that explicitly selects the guardian and matching arena, independent of testing. Preserve existing attack patterns. Use a fixed Medium ruleset, equipped hero and weapon, full trained HP and shield, fresh item state and no revives. Start directly in the arena.

Before calling start(), isolate this activity from campaign state. Inspect every write to save.run, save.mode, save.level, save.open, records and scores in start(), saveRun(), beginDefeat(), completeStage() and finish(). Never overwrite a suspended campaign, even during autosave or reload. Route pause, restart, victory, death and quit to the correct activity. End after the victory animation without requiring a map exit. Practice grants no campaign rewards or quest credit. Track best clear time per boss separately. Test victory, defeat, restart, quit and reload with a prior campaign snapshot.

## Release checklist

- A fresh player can find and use the feature without debug controls.
- An existing profile retains wallet, unlocked maps, hero IDs, gear ranks, weapons and suspended run.
- Pausing, reloading, repeated input and returning to the menu do not duplicate rewards.
- The UI fits at game resolution and works with keyboard, mouse, touch and controller.
- The feature has a repeatable test command and an honest record of any remaining failures.

