# Change log

Every change made for the 2027 rebuild, newest first. Each one has a code (its commit) you can use to undo it later. Branch merges and updates to this log itself aren't listed.

## How to undo a change

The easy way: ask Claude, e.g. *"undo 365d736"*. Claude will check whether later changes depend on it first.

To do it yourself:

1. In VS Code, open the terminal: **Terminal → New Terminal** (or Ctrl + `).
2. Make sure you're on the working branch: type `git checkout rebuild-2027` and press Enter.
3. Type `git revert --no-edit 365d736` (with the code of the change you want gone) and press Enter. This adds a new change that reverses the old one, so nothing is lost and you can undo the undo the same way.
4. Type `git push` and press Enter. Then bring it into the demo site as usual (`git checkout demo-2026`, `git merge rebuild-2027`, `git push`, `git checkout rebuild-2027`).

If step 3 says **CONFLICT**, a later change touched the same lines. Type `git revert --abort` to cancel and ask Claude instead.

**Database = Yes** means that change also changed the database (new tables or columns). Undoing the code doesn't undo the database part. That's usually harmless (an unused table does nothing), but ask Claude if you want it removed too.

## Changes

### 30 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `844cb7a` | **Trades**: players in IR can be traded **fit or injured** (they join the other team's squad). If accepting would put your team over the limit, a **Make room for the trade** pop-up asks who to drop (your own players, not the ones coming in); they become free agents, locked until the next deadline and shown in Transactions. A trade can be offered to a full team (they drop when accepting); the team offering still can't go over | No |
| `0d5c1fe` | **Trades**: the numbers each side can differ (e.g. **2-for-1**), as long as neither team goes over the squad limit (not counting IR) and both keep the position rules. A player in **IR who is fit again can be traded** (he joins the other team's squad and frees the IR spot); one still injured can't. A fit IR player **no longer stops a team trading** | No |
| `ff6e279` | **IR player fit again**: in the waiver week he turns fit, **waiver claims** are made and processed as usual (before or after his status changed); from the next week, no claims until he's back in the team. **Free-agent adds** (and trades) are blocked as soon as he's fit. The week he turned fit is noted in the team's roster data by the 5-minute job (no new table) | No |
| `97fd8b2` | Fixes from the review: **Pending Claims** (letting go of a drag that started on Cancel no longer cancels the claim; reordering saves one at a time and says if it fails), the **Stakes** card shows new stakes as soon as they're saved, "**2026 Rk**" sorts by that rank, the before-draft note doesn't flash the real page first, no repeat chat banner after reading it in the panel, and pages leave room for the **Messages button** on narrower computer screens | No |
| `a024367` | **League page**: a **Stakes** card under the standings shows the league's rewards and punishments when it has some (who has agreed stays in League Settings) | No |
| `9d9cae9` | **Matchup**: on an earlier round, a player who was moved to IR afterwards showed twice (in the lineup and in IR); now the IR spot is empty for that round. **Dashboard**: bigger team pictures beside the scores | No |
| `8a726a3` | **Team Selection**: nothing changes when a player in IR is fit again: no "is fit again" line, and the IR tile keeps its red edge and "IR" (the rule that he must be activated before adds, claims or trades still applies) | No |
| `19a53b8` | Ethan's 30 Nov list: **Matchup, Team Selection and Transactions** are hidden until the league's draft is done (an old link shows "opens after the draft"). On a computer **Messages** is a round button at the **top right**, where its panel opens from. The **lottery** only opens by itself before it's drawn, not when you come in afterwards. **Draft Room** on a computer: the **page scrolls** instead of each column, "**Team Lists**", no scroll bar under the pick boxes, the Set Up Draft Strategy button above the Watchlist removed, and the Player Pool shows the **season's rank by total points** ("2026 Rk") in place of Games. **Win chance** on the Dashboard and Matchup is **gentler** (15%-85% before anyone scores). Adding a player with an empty spot shows **Add Player** with a + | No |

### 28 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `2af36aa` | Ethan's second list: the Dashboard lineup warning says **benched** for players named on the bench (doubtful is only for unconfirmed fitness). **Matchup** shows "v" before each player's opponent. **Transactions** on a computer: Your Team is **grouped by position**, the filters' **Columns are a drop-down**, and "Your waiver priority" has **See the full order** (with the Shield holder's first pick when the league has it). **Stats Hub**: a **Minimum 80 minutes played** tick box with Per 80 (ticked to start). **Draft Room** pick boxes always show the team (a league without a saved order showed "—"), with a thin bar where each round starts; a **Set Up Draft Strategy** button above the Watchlist on a computer; the lottery shows an **Enter** button in the header and opens by itself **2 minutes** before. **Round recaps** show **your best player**. **Messages** on a computer open as a panel from the right | No |
| `0bcd655` | Layout batch: **Dashboard** on a computer has the league name across the top and **every matchup's scores this round** beside the table (the upcoming round with projections from the waiver deadline). **Win probability bars** are blue on the other side (all sizes). **Matchup** on a computer has the scores in the same row as the teams. **Team Selection**: "Tap a player" line gone, each player's team under his name, the card's 4 buttons fit in one row. **Transactions** on a computer: your team beside the Player Pool and Watchlist. **Pending Claims**: drag the whole line; "wait a few seconds" gone. Stats Hub and Shield tab hint lines gone. **Draft Room** on a computer: Player Pool title, Watchlist has its own search and filters. **Create League** in sections with an optional lottery time; "Leagues can have" line and the Shield tie-breaker option gone. **League Settings** in tabs with far less small print | No |
| `538980c` | Draft lottery: **set in League Settings** (Draft Order Lottery section; set, move, cancel or rerun, saved straight away); the Draft Room card is gone. The Draft Room header says **"Draft Order Lottery at X. Watch the lottery"** instead of First Pick while one is waiting, and the Draft Order pop-up lists every run with Watch. The **Dashboard** shows the lottery time with Watch the lottery (or who picks first with Watch the replay). A **notification about 5 minutes before** (under the Draft starting setting). Teams that join after the lottery go on the end, and the league sees a note saying so | No |
| `00f0530` | Draft lottery screen (Ethan's changes): **team names under each runner** on the line before the start (yours in gold); the **site's background**; removed the "Every team gets a runner" line, Skip to result, "Ran ..." and the "This set the draft order" note | No |
| `1a0b43e` | **Draft lottery**: the commissioner sets a time in the Draft Room's new Draft Lottery card; at that time the server runs a pixel rugby race (every team gets a runner, first to score picks first) and saves the draft order, and everyone in the Draft Room watches it live (it opens by itself 30 seconds before). The result isn't decided until that time. Reruns need a new time too and every run stays listed ("Run 2 (rerun)"); if the order is changed by hand afterwards the league sees a note. Replays any time. Ethan's mock is kept in prototypes/draft-lottery.html | **Yes**: new table `draft_lotteries`, new column `draft_state.order_source` |

### 27 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `02cb82f` | **Code tidy-up** (React rules): all 69 React rule warnings fixed, e.g. values that were set straight after drawing are now worked out while drawing (fewer extra redraws; Mock Draft's history / clock, Team Selection's lineup and captain checks, the player card's other-season stats can no longer show for the wrong player). Remaining lint warnings are the "any" type ones (no effect on how the site works). No changes you'd see | No |
| `7b0d0d7` | **React 19**: React 18.2 → 19.3.1 (Next.js 17 will need it). Checked: type check, production build, all 37 test files, every main page at computer and phone size, a live practice draft, Mock Draft (clock, auto-pick, results, history), Team Selection, Matchup, Trade, Transactions, player card, admin tabs, sign-in page. No changes you'd see. `npm audit`: still 0 | No |
| `7781acc` | **Security updates**: Next.js 16.1.6 → 16.4.6 (fixes its security problems) and the other packages updated by `npm audit fix`; `npm audit` now finds **0 vulnerabilities** (was 15). Checked: type check, full production build, all 37 test files, every main page at computer and phone size. Next.js's new AGENTS.md file turned off (next.config.ts). React stays on 18 (Next 17 will need React 19, later) | No |
| `1faafa6` | Desktop layout: **League** on a computer has the standings with the **latest 3 rounds of results beside them**; the Fixtures and Results tabs show **each round in its own box, in columns**; Power and Shield are wider. **Stats Hub** is much wider (most columns fit without scrolling) with full names. **Fixtures** shows each round in its own box, in columns, and the FDR table across the full width. Phones unchanged | No |
| `08a6cbd` | Desktop layout: **Transactions** on a computer is wider; the Player Pool (and Watchlist tab) shows **up to 5 columns picked in Filters** from its own numbers (Projected, Match Average, Form, Last Fixture, Games, Points or any stat; default Proj, Avg, Form, Pts, Tries; remembered on the device; click a heading to sort). On the Player Pool tab your **Watchlist sits beside the pool**. Phones unchanged | No |
| `aa6efd6` | Desktop layout: **Team Selection** on a computer has the pitch and bench on the left and **your whole squad as a table** on the right: where he is in your team (PR, LF, Sub, IR...), his game this week, expected points (captain doubled), latest score, form, points per game and last season's average; tap a row for his card. Phones unchanged | No |
| `0dcd7da` | Dashboard table: the **shield** holder, the latest round's **crown** (top score) and **wooden spoon** (lowest) next to the team names, as on the League page | No |
| `83a9678` | Draft Room on a computer: **pick up to 5 stat columns** in Filters ("Columns"): Draft Rank, My Rank, Games, Pts, Pts/G or any stat (stats follow Per game / Total / Per 80). Default Draft Rank, Games, Pts, Pts/G, Tries; Reset brings them back; remembered on the device (the Transactions page will use the same). Click a column heading to sort by it. Phones keep the single number | No |
| `fa1556f` | Desktop layout: **Dashboard** in columns on a computer (3 on a wide screen, 2 on a smaller one): your matchup, upcoming fixture and this round's games; then the standings and player of the week; then coach news and best available. **Matchup** is wider, with full names and each player's key stats for the round under his fixture (e.g. "64 min · 1 T · 8 Tkl · 18 m"). Before the draft the Dashboard stays narrow. Phones unchanged | No |
| `c7c14c3` | Desktop Draft Room: the Player Pool's extra numbers are now Games, Pts, Pts/G and **Tries** (instead of minutes per game); the last column still follows the stat picked in Filters | No |
| `9274c7f` | Desktop Draft Room: each Player Pool line also shows last season's **Games, Pts, Pts/G and Min/G** (before the Draft Rank / chosen stat), with a wider pool column. The pick boxes no longer say "On the clock" before the draft starts. Phones unchanged | No |
| `056c772` | Desktop Draft Room (Ethan's changes): **every pick in a row of boxes** under the header like ESPN (round / pick, team, player; the pick on the clock highlighted and kept in view; scroll or use the arrows for earlier and upcoming picks). The middle column shows your **Draft Strategy only if you've set one**, otherwise your **Watchlist**. The **menu is back to the pop-out drawer** (☰) on computers too; the always-on sidebar is gone. Also the plan update for part 1 | No |
| `f62902c` | The "Get notifications" card on the Dashboard only shows in the Home Screen app (not on a computer or in a phone's browser); notifications can still be turned on from the Account page anywhere | No |
| `a0eefc0` | **Desktop layout, part 1** (plan H12): on a computer (screens 1024 px and wider) the menu sits on the left all the time and the ☰ buttons are hidden. **Draft Room** on a computer: the header across the top, then three columns: Player Pool / Watchlist, Draft Strategy (always open, editable during the draft), and a team with the latest picks (the pick order before the draft). Other pages are still the phone column for now. Phones unchanged | No |
| `a48f514` | Plan (REBUILD-PLAN.md): what's left, as of 27 Nov | No |
| `17daa05` | **Admin → Coach**: Delete on each note, plus Delete All (season) Notes; custom info ("Tell the coach something") and shared articles can now be deleted, not just turned off (each asks first). **AI coach**: before Round 1's team lists are read (Wednesday 4:30 pm NZ) notes don't look ahead to Round 1 (no "Next week" part or projection); after-game notes and later weeks as before | No |
| `87b717e` | **AI coach**: knows how much the matchup numbers mean for each position (from 2026: a real pattern for outside backs, centres and props, a weak one for hookers, mostly chance for locks, loose forwards, halfbacks and first fives). It mentions a matchup only when it's relevant, and doesn't base advice on the "mostly chance" ones | No |
| `9d67e48` | Projections: tested using the points each opponent gives up to a player's position (instead of points for / against). On 2026 it was no better (miss 10.46 pts per player either way), so it's switched off; it can be re-tested with 2027's data and jersey numbers (`backtest-projections.ts --matchups`). Projections unchanged | No |
| `135c618` | **AI coach**: the season outlook, the next-week outlook and each update are separate boxes; projected points only show on the next-week box. Attack / defence ranks are gone: the coach now uses the fantasy points each team gives up per position (per 80 minutes; position from the jersey number on the team list when known). **Live match scores** (plan D2): scores come from the official fantasy game every 5 minutes while a game is on, shown with a red LIVE tag, pages refresh every minute; only final scores count for win / draw points. The site no longer adds up team scores from player stats where the official score exists (coach after-game notes, team strength in projections) | Yes (match_results: final) |
| `7abc1c3` | **AI coach**: never says "the commissioner" or where news came from; notes are shorter (2-3 sentences); always says which season a stat is from (e.g. "in 2026"). Player card AI Coach tab: the season outlook in its own box, then a box for each week with his projected points at the time (and what he scored after the game); the "Written by AI" line is gone. Pressing Write Season Outlooks again now writes fresh ones | Yes (coach_notes: projected, scored) |
| `1d8e5d5` | Go-live checklist: AI coach key added in Vercel (this push also rebuilds the test site so it picks the key up) | No |

### 26 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `e6c4ef2` | **Push notifications**: turn them on per phone (Account page, and a one-time card on the Dashboard; iPhones need the site on the Home Screen first). Trade offers, your trades answered, league trades, waiver results, chat, draft starting in 30 minutes, team selection closing in 2 hours (says if a starter isn't playing). Each type on or off on the Account page | Yes (push_subscriptions, push_sent, push_keys) |
| `24ab97d` | Plan (REBUILD-PLAN.md) brought up to date: what's left at the top, everything from 18-26 Nov added | No |
| `92713e7` | **Real match scores**: final scores come from the official fantasy game after each game (the 5-minute background job), shown on Fixtures, player cards, Matchup and Team Selection, and used for team win / draw points. `scripts/import-match-scores.ts` fills in a whole season | No (uses the match_results table that was already there) |
| `c01071c` | Draft Room page split into smaller files (looks and works the same); Moana players show "Moana" instead of "MOA" | No |
| `b8c5626` | iPhone bar behind the clock is navy (it was green with a fade below it) | No |
| `6dda7e7` | No blur at the top of the Home Screen app (solid status bar); strategy / mock draft tops match the other pages; team pictures can't be removed (every team gets a default icon); FDR shadows; 10-starter squad has 4 bench; home/away games mixed so runs are short; Stats Hub names cut off; "Upcoming" games; drag to swap in Team Selection; Isaac and Josh in Admin History | Yes (honours "played" rows, default team icons) |
| `9b85e37` | **Dashboard before the draft**: draft date and time with Enter Draft Room, Draft Preparation (Draft Strategy, Mock Draft); this round's games and Player of the Week if the season has started. Mock Draft moved out of the strategy box in the Draft Room and out of the menu | |
| `0d5f3d5` | Draft Strategy: Filters and a stat column on every list (like the Draft Room), drag players to reorder (press and hold), explanation text removed | |
| `92f8674` | **Draft Strategy redone**: three tabs (Overall Rankings, Targets in Early / Mid / Late Rounds groups, Positional Rankings), each group ranked, players added from an "Add Players" list. Round Plan and Do Not Draft removed. Auto-pick uses your targets for that part of the draft, then your Overall Rankings. Draft room tags your targets. One strategy per league (no more "default") | |

### 25 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `c16b2e5` | **Draft grades removed** (and the AI coach write-ups for them). **Draft Strategy** is no longer its own page: it opens inside the Draft Room (Set Up / Edit Strategy) with back and close buttons; Mock Draft's Edit button opens it there | Yes (removes the draft grades table) |
| `8b0ac60` | Draft grades moved to the bottom of the Teams tab (under each team), written as full sentences; Draft Complete keeps the last-pick banner | |
| `2f95814` | Draft room after the practice draft: pick clock always shows, "On the clock", Draft Complete screen with **draft grades** (A+ to F, written up by the AI coach, posted in chat), First Pick opens the draft order, Teams tab opens on your team and keeps positions together, owner initials on Draft Results, no Mock Draft link during the draft, draft watchlist moves to Transactions at the end. Fixed: a late auto-pick eating the next team's turn, "On the Clock: TBC", empty Teams tab after the draft. Player card switches only change the card; "Fantasy Points"; filters Reset; mock draft computer picks about 5 s | Yes |

### 23 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `c2772d1` | Commissioner button at the bottom of the Transactions tab (reverse moves there; 24 hours, and not once the next round kicks off). League Settings: hand the commissioner job to another member. Dashboard: home team on the left | |
| `48a1f24` | League Settings → Trades & Waivers: flip the waiver order in the finals (on by default) and eliminated teams can't trade (off by default). Commissioner can reverse a trade, waiver claim or free agent move on the Transactions tab. Matchup page: home team always on the left. Finals: the better seed is always at home | Yes |

### 21 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `04bae63` | AI coach articles: paste a link in Admin → Coach and the site reads it and finds the players and teams it mentions (or says why it can’t, so you paste the text); coach notes use the parts about each player. Coach notes box now 1,500 characters | Yes |
| `82e9fe3` | Draft Strategy page (round-by-round plan, position targets, do-not-draft list, your own rankings) and Mock Draft against computer teams (last 5 kept on the device). Auto-pick now uses the strategy after the watchlist; the draft room shows your plan, targets and Plan / Avoid tags | Yes |

### 20 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `962e00a` | Split the Transactions page again (1,912 -> 1,461 lines): header and tabs, player list, player card buttons and watchlist handling moved to components/transactions; unused example data removed. No visible change |  |
| `a86ef5f` | Split the Team of the Week page (1,028 -> 529 lines): top card, field and player tiles, and helpers moved to their own files in app/team-of-the-week. No visible change |  |
| `7dbc863` | Split the Admin page (1,077 -> 101 lines): each tab (Players, Status, Difficulty, Rounds, Scoring, History, Coach) moved to its own file in components/admin. No visible change |  |
| `590787f` | Split the player card (1,163 -> 412 lines): status strip and header, numbers and button bars, round points pop-up and data helpers moved to their own files in components/playerCard. No visible change |  |
| `0d1b1fd` | Split the trade page (1,469 -> 646 lines): top card, player lists, Cancel / Propose buttons and helpers moved to their own files in app/trade/propose. No visible change |  |
| `5e85444` | Split the League page (1,844 -> 838 lines): Standings, Fixtures and Results tabs, Join and Create League pop-ups moved to their own files in app/league. No visible change |  |
| `794ab2a` | Split the Team Selection page (1,959 -> 1,170 lines): header, pitch, subs & IR box, tiles and helpers moved to components/teamSelection. No visible change |  |
| `6bc4c96` | Dashboard: tapping the watchlist eye a second time now removes the player (it used to add him again) |  |
| `f795eff` | Split the Dashboard page (2,397 -> 1,145 lines): header, cards and helpers moved to components/dashboard. No visible change |  |
| `3195ef6` | Split the Matchup page (2,410 -> 1,202 lines): header, scoreboard, lineup rows and helpers moved to components/matchup. No visible change |  |
| `365d736` | Split the Transactions page (3,753 -> 1,927 lines): the Transactions tab, Pending Claims tab, add/drop pop-up, accept-trade pop-up, player row and … |  |
| `e0a5be9` | League Table Updated shows Pending until done; first and last names are required to create an account |  |
| `e65b856` | Ethan's list (20 Nov, 3): dashboard games box (Not started / Live / Complete / Finalised per game, League Table Updated) with player stats now pulled … | Yes |
| `6a20488` | Team profile pop-up: tap a team on the standings, power rankings, dashboard or matchup to see its squad (Trade button on each player, IR listed … |  |
| `ebe3fcf` | Starts and late team changes: keep who started each round (player_round_roles, saved as each game finishes) so the player card counts starts (named … | Yes |
| `032a6e2` | Ethan's list (20 Nov, 2): captain's projection in purple on Team Selection and the matchup; lineup check off Team Selection; dashboard Power Rankings … |  |
| `9a6ca76` | Ethan's list (20 Nov): power rankings tidy-up, preseason dashboard, Shield first holder, FDR rounds | Yes |
| `9206e92` | Standings: cleaner up / down / no change icons |  |

### 19 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `b245a9d` | Power Rankings: preseason rank and 5-round trend | Yes |
| `0b9154e` | Ethan's list (19 Nov, 3): playoff and title chances from a season simulation (Playoff % on the standings; Power Rankings now ranked by title chance) … | Yes |
| `0b06664` | Round recap: best / worst pickups only count players who played that round (injured players picked up early aren't "worst"); the chat card and … |  |
| `52589a1` | Round recap in the league chat: one "Round N recap" card per round (no results text or separate Shield post) that opens a pop-up with the results … |  |
| `6c7e450` | Ethan's list (19 Nov, 2): 10-starter squad as a preset (3 tight five, 2 forward, 2 halves, 3 back, 5 bench, 1 IR); draft date & time labelled on … |  |
| `734413d` | Ethan's list (19 Nov): stat view and 2026/2027 season in Filters (Transactions, draft room) with the column name over the numbers; draft room pool … |  |
| `92f5776` | Custom squads: the commissioner sets the starting slots (positions, or Tight five / Halves / Forward / Back / Any), bench size and IR spots before … | Yes |
| `ff4eb83` | League rewards and punishments: optional text the commissioner sets in League Settings (any time); league mates get an "I agree" pop-up on any page … | Yes |
| `d4f0d44` | Custom scoring: points for a team win and a team draw (each player who played in that game); results from a new match_results table (to be filled … | Yes |
| `5689d74` | Small changes from Ethan's list: name your AI coach on the Account page (shown on player cards and Coach News); no zoom when tapping a text box on … | Yes |
| `b78d4c6` | Demo league: team selection works (league ids starting "demo_" are no longer turned into "league_demo_...", which made /api/rosters refuse) … |  |
| `eb61463` | Expected points shown ESPN-style: matchup scores in the scoreboard font with each projection right under it (team totals and every player); Team … |  |
| `51a300b` | Demo league: team selection works (league ids starting "demo_" are no longer turned into "league_demo_...", which made /api/rosters refuse) … |  |

### 18 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `f9e4b1b` | Design refresh (trial branch): Barlow fonts, lighter text weights, solid white cards on the same gradient, white pop-ups, small teal/amber accents … |  |
| `fc8da42` | GO-LIVE: remove the demo league and branch before launch |  |
| `02cf9e3` | Demo site: on the demo-2026 branch the site shows the 2026 season frozen just after round 8 (clock frozen at Wed 8 Apr 2026 7pm NZ, stats up to round … |  |
| `7a3d479` | Local test database: picture storage on (team pictures, chat pictures) |  |

### 17 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `d8cbc49` | AI assistant coach: Claude-written player notes (season outlook, after each game, team/injury lists, status changes, news) from a fact sheet of … | Yes |

### 16 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `1b14887` | Stats Hub for everyone (every stat in one sortable table; filters, season, rounds, per game/total/per 80, stat groups, owners) and a player … |  |
| `762debb` | Bonus points per league: winning and losing bonus each on/off with its own margin (commissioner, locked at the draft) | Yes |
| `41c312e` | Team icons: boot heel and ankle collar lowered |  |
| `6921b20` | Team icons: boot toe flush with the sole (no overhang), slightly higher |  |
| `2e61168` | Team icons: boot with three stripes, smaller studs and a slimmer toe |  |
| `772c7b5` | Team icons: boot reshaped to Ethan's reference (small low rounded toe, top rising to a raised heel, laces inside the boot, bigger studs) |  |
| `2f59997` | Team icons redrawn side by side with Ethan's references: shaded ball lying flat with two trim bands, low sleek boot (toe left, heel raised, thin … |  |
| `69dd87c` | Team icons redrawn from Ethan's references: white circle, thin outlines; white Shield posts with coloured flags and pads; white ball with coloured … |  |
| `c60e9d4` | Default team pictures: boot, posts, ball or numbered jersey (1-23) in a chosen colour with white details, instead of uploading a photo (Team Details … |  |
| `2b3cdc6` | Shield rewards (commissioner, locked at the draft): first waiver pick in round 1 of each week's claims, ladder points per defence and for taking it … | Yes |
| `2bc2f3e` | Remove taunts entirely (Ethan, 16 Nov): Matchup page button, taunt messages and graphics, admin Taunts tab and pictures, taunts mute setting … | Yes |

### 13 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `013987a` | Taunt graphics: points card then an animated graphic (try: team-colour rays, picture, TRY! slam; cards: SIN BIN! / RED CARD!); players' own pictures … | Yes |
| `06fe625` | Chat: league chat and direct messages (menu message button, unread count, banner), pictures, trade offers in DMs with Review, automated league posts … | Yes |
| `4ce2dd4` | Waivers run automatically at their deadline (5-minute job), not only when someone opens Transactions; waiver logic moved to lib/waivers/process.ts … |  |
| `ede23dd` | Transactions tab: pick an earlier round to see its moves (waivers, free agents, trades between the two lineup deadlines) |  |

### 12 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `1e62486` | Weekly power rankings: League Power tab (season average, last 3 rounds, best possible XV projection; movement since last round) | Yes |
| `4ce5773` | Season recap (pops up once at season end; stories: pickups, draft steals and busts, comebacks, streaks; shield, crowns, league roundup); recaps to … | Yes |
| `25c8e4b` | Shield secured for the season: holder pop-up, recap line for everyone else; weekly recaps can be opened again for any finalised round | Yes |
| `dcc1a1e` | Shield: SHIELD DEFENCE / SHIELD CHALLENGE labels (matchup, dashboard, recap, fixtures); switching it off part-way keeps the holder whatever the … | Yes |
| `9c601c2` | Shield on the pages: League Shield tab, holder icon on the ladder / matchup / dashboard, SHIELD GAME on the matchup and upcoming fixture, weekly … |  |
| `4eb9870` | Shield: league settings (on/off, name ending in Shield; create, settings, restart), loader across seasons, /api/leagues/shield, summary in league … | Yes |
| `11b6832` | The Shield: rules worked out from results (first award, home defences, carries over seasons, handed back / re-awarded) |  |
| `5517fdf` | Questionable (QUES) status: injured players due back next round turn QUES once this round finishes, until the next lists; works like injured for IR. … | Yes |
| `a237e03` | Shield icon: bottom plaques moved up |  |
| `c9978ed` | Shield icon: corner plaques moved in (lower ones more) |  |
| `ada8ae7` | Shield icon: side plaques moved in from the rim |  |
| `94218d5` | Shield icon: post pads flush with the base of the posts |  |
| `5947153` | Shield icon: shorter posts (flags clear of the plate edge), padded post bottoms from 32px |  |
| `2267a1c` | Shield icon: bigger, lower ball; flags on the posts from 32px |  |
| `dc16864` | Shield icon: bigger ball overlapping the posts |  |
| `db4202b` | Shield icon: rugby posts behind a ball in the silver centre, same at every size |  |
| `1c26608` | Shield icon: upright plaques; finer detail on the silver centre from 32px |  |
| `9a00dea` | Shield holder icon (Ethan's pick: option B, oak, oval plaques) |  |
| `43349ba` | Matchup page switches to the upcoming round when the team lists come out (Wednesday 4:30pm NZ), marked UPCOMING until the deadline |  |
| `e5cd2e0` | Expected points on the pages: Matchup (projected totals, win probability bar that moves as real points come in, each player's projection), player … |  |
| `073d523` | Expected points on the server: /api/projections (every player's week, league scoring), ranges, live team outlook and win probability (2026: Brier … |  |
| `f9d298d` | Expected points: better-ranked players start from more minutes until they have starts of their own |  |
| `7365103` | Expected points: kicking order by share of the team's kicks in games he played (an injured first-choice kicker keeps his place); last season's … |  |
| `1445d45` | Expected points: draft rank as the starting estimate; Ethan's start-of-season notes (expected role, goal kicker) on the admin player form | Yes |
| `371b3ac` | Expected points: hookers' lineout errors rise against teams that steal lineouts (checked against Ethan's 2026 set-piece numbers) |  |
| `7f9fedb` | Expected points v2: stat-by-stat trust, position minutes, opponent strength by position, goal-kicking duty, auto-subs in team totals, injured stays 0 |  |
| `0cea9be` | Expected points before team lists: expected lineup from recent team lists, plus the midweek injury list; fair 2026 test |  |
| `dc328b6` | Expected points: projection recipe and a 2026 backtest (11.5 pts average miss per player, projected winner right 71-74%) |  |
| `5c8e70e` | Clean player ids (mckenda01 style): id maker, switch-over script for every stored id, admin uses it for new players |  |

### 11 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `548636f` | Owner name under team name on the ladder; win/loss records and streaks count the regular season only |  |
| `85caaea` | Filters pop-up for the player pools (Transactions and draft room): players, team, position, status, sort, clear; several options per filter |  |
| `932d9cb` | Trade review pop-up: received offers show Review (players, one stat at a time, per game/total/per 80, Accept/Decline inside) |  |
| `e5e31a8` | Per game / Total / Per 80 switch on the player card, player pools and trade screen |  |
| `e76bed3` | Player card: Transactions tab (this league's moves, newest first) and AI Coach placeholder tab |  |
| `49ee5eb` | Join in two steps (code, then team name and picture, pre-filled when rejoining); league restart only in the month before the season starts |  |
| `d75ac3e` | Championship stars and league history: honours recorded at season end, restart a league for the new season, team carried over on rejoin, admin … | Yes |
| `70ebc62` | Weekly recap pop-up on the dashboard: result, best player, biggest dud, crown and spoon, ladder change, next opponent | Yes |
| `162d187` | Crown and spoon move each week (latest round only, no tally); gold championship star drawn on team pictures |  |
| `82e5e0c` | Weekly crown and spoon: worked out from finalised regular-season scores; tally column on the League ladder |  |
| `1383481` | Team pictures: upload and crop on Team Details; shown on ladder, matchup, dashboard and transactions | Yes |
| `bde9bcd` | Account page (password, notifications, switch team, log out); fewer pages and a browse-only Player Pool with no league | Yes |
| `9eb1432` | Plan: Ethan's second list (E1-E8); FDR key under the ratings; no min/m in score breakdowns |  |
| `ad2e7dd` | Plan: IR drops are listed in Transactions |  |
| `37db040` | IR: a player dropped to bring someone back from IR is listed in Transactions | Yes |
| `80fd57f` | IR spot (B3) with the subs on Team Selection; bench status tag says SUB |  |
| `50a7c4a` | Lineups fix themselves after adds, waivers and trades; captain/vice rules; server checks position rules |  |

### 10 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `eb07eed` | Status tags (style B), injury-list fixes, home-screen top, log out on Team Details, menu on empty League page |  |
| `b3ac83d` | Phase 1: home-screen layout, automatic timezones, short positions, stat counts, trade icon, 2026 stats before kickoff |  |
| `ace704c` | Plan: Ethan's 2027 changes and additions with agreed details |  |
| `2edbc39` | Go-live status and launch-day checklist (items 8, 9, 10) |  |
| `937e344` | Go-live guide: db push --remote, region check, Vercel Sydney region |  |
| `1da99a3` | Shared helpers, smaller pages, every page finds its league (item 15) |  |
| `54d2695` | Speed check and leftovers (item 15) |  |

### 5 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `15e34a1` | Go-live prep: safe scripts, guide, Node 22, security fixes (items 8, 10) |  |
| `819abde` | Tidy-up: stop rebuilding pitch/bench/tiles on every refresh (item 7) |  |
| `4f87dd5` | Tidy-up: remove unused tables, empty files and ~1,300 lines of dead code (item 7) | Yes |
| `3feb25c` | Tidy-up: expired trades, display warnings, one trade deadline (items 4b, 4c, 7) |  |
| `cd7a325` | Scoring editor: plain type-in boxes |  |
| `c58183f` | League scoring options on the pages and admin (item 12, part 2) |  |
| `8bf98c0` | League scoring options: Standard / Alternate / Custom engine (item 12, part 1) | Yes |
| `36938b2` | Draft room runs on the server (item 14, part 2) |  |
| `a06b052` | Server draft engine (item 14, part 1) | Yes |
| `74f38d2` | Team lists read once on Wednesday 4:30pm NZT; standard injury wording; three positions | Yes |
| `1df4dd9` | Read the official team lists and injury list into player statuses (item 13) | Yes |
| `ad78275` | Admin page: players, round status, difficulty ratings, finalise again (item 13) |  |
| `ca51763` | Players move into the database (item 13, part 1) | Yes |
| `d31812f` | Season settings across the site (item 6) |  |
| `8a0bf0c` | Tracker: item 5 done; leftovers moved to items 6 and 13 |  |
| `640f497` | Pages read results from the database; Lock scores button removed (item 5) |  |
| `cf22501` | Stats sync: every 5 min while a game is live, hourly until final |  |
| `4fb58fa` | Run the results job every 5 minutes from Supabase's scheduler (item 5) | Yes |
| `712603c` | Automatic results engine (item 5) |  |
| `c1f42a2` | Tracker: carried-forward lineups and re-finalise button agreed |  |
| `bcab508` | Ladder with bonus points, and carried-forward lineups (item 5) |  |
| `9c34f15` | Tracker: item 5 progress, difficulty ratings agreed, new item 13 (admin page) |  |
| `68022d0` | Week scoring engine: auto-subs by minutes, captain rule, tries (item 5) |  |
| `5718654` | Database tables for results, schedule, history and difficulty (item 5) | Yes |
| `d31e61c` | Schedule: 3rd/5th place games, fair byes, round names, mid-season starts |  |
| `438da9a` | Season settings and schedule maker (item 5) |  |
| `3c41be9` | Add the 2027 Super Rugby Pacific draw (from the official PDF) |  |
| `d4c0c39` | Tracker: season rules agreed for results, finals and scoring |  |
| `00aa16e` | Server refuses lineup changes after the deadline (item 5) |  |
| `699e496` | One shared copy of the scoring rules (item 5) |  |
| `6a4800a` | Tracker: item 5 decisions and new item 12 (league scoring options) |  |

### 4 Nov 2026

| Code | What changed | Database |
|---|---|---|
| `c976af3` | Fix hook-order crash risks (item 4) |  |
| `c82e7f0` | Lock down the database and remove unused/risky routes | Yes |
| `fafba22` | Replace username-only sign-in with Supabase Auth (email + password) | Yes |
| `18d6321` | Add Supabase CLI setup and current database schema |  |
