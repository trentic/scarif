# Scarif — Blaster Archives

A hub of Star Wars mini-games built for recording vertical (9:16) content for TikTok, Reels and Shorts. It runs entirely on **GitHub Pages**: there's no server to host or pay for.

**Live site:** `https://trentic.github.io/scarif/` · **Debug mode:** `https://trentic.github.io/scarif/debug/`

| Game | What players do | Needs per entry |
| --- | --- | --- |
| 🔊 **Guess the Blaster** | Hear a blaster sound, pick its name | image + sound |
| 🎯 **Name That Blaster** | See a blaster (clear, or hidden by blur / silhouette / zoom), pick its name | image |
| 🔍 **Zoom Out** | Starts on an extreme close-up and zooms out in 4 steps. Answer early for more points (4 → 1) | image |
| ⚡ **Speed Round** | Name as many blasters as you can before the clock runs out (30 / 60 / 90s) | image |
| 📊 **Higher or Lower** | Is the next blaster's stat (e.g. price) higher or lower? One wrong answer ends the run | image + a stat value |

**Character games** (Jedi & Sith archive):

| Game | What players do | Needs per character |
| --- | --- | --- |
| 🕵️ **Who’s That?** | Name the character from their picture: just 2 answers (A or B), so the picture can be big and everything stays inside the Shorts / TikTok safe zone. The wrong answer is someone from the same group with similar fan power. The lobby has the same **matchup modes** as Who Would Win?: in Jedi vs Sith (and the other versus modes) the two options are one from each side, one-group modes only show that group, and Tough calls makes the wrong answer the closest fan-power match. It has the same Icons only switch, and popular characters come up more often. Uses the **Picture mode** setting (clear, blur, silhouette, zoom) | picture |
| ⚔️ **Who Would Win?** | Two random characters (any side vs any side) — tap who you think wins, then see the fan split. Uses the **Rounds** setting; **All** means unlimited matchups (tap **Finish** or press F to end). Pick a **matchup mode** in the lobby: Anyone, Jedi vs Sith (Sith on red / 1, Jedi on blue / 2), Clones vs Droids (droid on red, clone on blue), Hunters vs Force users (bounty hunter on red vs a Jedi or Sith), Close fights (similar fight strength), or one group only (Jedi, Sith, Hunters, Clones or Droids). The **Icons only** switch above the modes narrows any mode to the most popular characters (e.g. icons-only Jedi vs Sith; the list is in `js/icons.js`, and debug mode's ⭐ Icon box adds or removes anyone). Popular characters (higher fan power, and icons) come up more often than obscure ones. Opinion only; the end screen shows how many picks matched the fan favourite | picture |

Both games draw from one shared **archive**, which you manage in password-protected debug mode.


## Password

Both pages ask for a password once per browser (`js/gate.js`). To change it: `PASSWORD='…' node scripts/set-password.mjs`, then stamp and push. It keeps out people who find the link, but it doesn't hide the files: this repo and everything GitHub Pages serves are public.

## One-time setup

1. **GitHub Pages** serves this `gh-pages` branch: **Settings → Pages → Deploy from a branch → `gh-pages` / (root)**. Everything lives on this one branch, and every commit (including saves from debug mode) goes live in about a minute.
2. **Make a GitHub token for debug mode.** [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new) with:
   - **Repository access:** *Only select repositories* → `trentic/scarif`
   - **Permissions → Repository → Contents:** *Read and write*
3. **Set the debug-mode password.**
   - Open `…/scarif/debug/` (or tap the **SCARIF** logo five times on the hub).
   - Paste the token and choose a password.

   After that, any device only needs the password.

### How the password protects it

The site is public and static, so the lock works like this:

- Your GitHub token is the only thing that can change the archive.
- The token is **encrypted with your password** (PBKDF2-SHA256, 600k rounds → AES-256-GCM).
- The encrypted copy is stored in the repo at `data/vault.json`, which is why any device works with just the password.
- Unlocking decrypts the token into memory only. Reloading the page or pressing **Lock** forgets it.

The encrypted file is publicly downloadable, so someone could try to guess the password offline. **Use a long password** (a phrase of 4+ random words is good; the minimum is 10 characters).

- **Change the password:** use the dashboard. Other devices pick it up after the next publish (about a minute).
- **Forgot it, or the token expired:** use **Set up again** on the unlock screen with a new token.
- **Suspect a leak:** revoke the token on GitHub. That instantly stops anyone from editing.

## Debug mode: adding blasters

Each entry has three parts:

1. **Name**, e.g. `DL-44 Heavy Blaster Pistol`. It becomes an ID (`dl-44-heavy-blaster-pistol`) that code can refer to. The ID stays the same if you rename the entry later.
2. **Image** (required). Upload a file, or paste an image address.
   - A pasted address is **copied into the repo** when the site allows it.
   - Some sites block that. You can then tick *Link to it instead of copying*, or save the image and upload it.
3. **Sound effect** (optional). Adding one unlocks the entry for sound-based games.
   - **Trimming:** after picking a sound, a waveform appears. Drag the handles or type start/end times, and use **Auto-trim silence** to cut the quiet parts before and after the shot.
   - To trim a sound that's already saved, use **Edit → ✂ Trim this sound**.
   - A trimmed clip is saved as a WAV. Untrimmed files are saved unchanged.

As you fill the form, it shows which games the entry will appear in.

Every save is a commit to this repo:

- `data/archive.json` holds the entries.
- `media/` holds the images and sounds.

Pages republishes automatically, and the dashboard shows **Live on the site ✓** when it's done (usually about a minute).

Accepted formats:

- Images: PNG, JPG, GIF, WebP, AVIF (transparent PNGs look best)
- Sounds: MP3, WAV, OGG, FLAC, M4A, WebM
- Maximum size: 10 MB per file

Files are checked by their actual contents, not their extension.

> The repository must be **public** for free GitHub Pages, so uploaded media is publicly visible in the repo. Upload only media you're allowed to share.

## Star Wars Wordle (daily puzzle)

Guess the 5-letter Star Wars word in 6 tries: green = right letter and spot, yellow = in the word but elsewhere, grey = not in it (repeated letters are only marked as often as they appear in the answer). Guesses must be real words: any English 5-letter word or Star Wars word (`data/wordle-guesses.txt`).

- **Daily**: one word per day, the same for everyone, changing at local midnight. Puzzle #1 is the schedule's start date; after 365 days the list repeats. Progress, stats, streaks and the guess chart are kept in the browser, and **Share** copies the emoji grid.
- **Practice**: random words any time (never one of the next 30 daily words); doesn't affect stats.
- **Hint**: after 3 misses the word's category shows (Character, Planet, Ship or vehicle…). Settings → **Wordle hint** turns it off.
- The schedule is `data/wordle.json` (words lightly encoded so the file doesn't spoil answers at a glance). There's no live chat mode.

## Characters (Jedi & Sith)

Debug mode has two tabs: **Blasters** and **Characters**. Characters live in their own archive (`data/characters.json`, pictures in `media/characters/`) with a name, group (Jedi, Sith, Bounty Hunter, Clone Trooper, Combat Droid or Pilot), a **fan power** (1–100, how popular and strong they are within their group) and a picture. It starts with 20 Jedi and 20 Sith; characters appear in games once they have a picture.

**Quick pictures:** hover a character card and press **Ctrl+V** (or click **📋 Paste**). It uses whatever you last copied — an image address (right-click → *Copy image address*) or the image itself (right-click → *Copy image*). You can also drop an image file on a card. If a site blocks copying its images, the address is linked instead.

**Import from Wookieepedia** (Characters and Blasters tabs): click **🌐 Import from Wookieepedia**. Choose categories to read (characters: each marked Jedi or Sith; use **Find** to look up category names) and/or paste names or Wookieepedia links, then **Search Wookieepedia**. Whole categories are read (plus their subcategories, e.g. *Clone troopers → Clone commanders*), and the 300 best-known articles are shown with their main picture and, for characters, a fan power from the article's length (each doubling adds 10 points, so it's the same in every search). Numbered clone troopers get their nickname (*CT-7567 → Rex*), taken from Wookieepedia's redirects. Anything already in your archive is greyed out (redirects count, so *Darth Sidious* matches *Sheev Palpatine*, and a blaster's model code counts, so *DL-44* matches *DL-44 Heavy Blaster Pistol*). Pick what to add, fix names (and sides / fan power), then **Add**. Pictures are copied into the site and saved in batches of 8. Wookieepedia is read from your browser, so nothing needs setting up.

**Pictures while importing:** characters already in your archive but without a picture show up in search results tagged *In archive · no picture* and are ticked; **Add** saves their picture along with any new characters.

**Missing character pictures:** **🖼 Find N missing pictures** (Characters tab) looks up every character with no picture on Wookieepedia and shows what it found. For any it can't find, type the right article name (or paste its link) and press **Look up**, then **Save**.

**Blaster sounds:** Wookieepedia has no sounds, so add your own files:
- **🔊 Match sound files** (Blasters tab): drop many sound files at once. Each is matched to a blaster by its file name (`dl-44.mp3`, `E-11 blaster.wav`, `westar35_shot.ogg`…); fix any match, then **Save**.
- Or drop one sound file on a blaster's card to open its Edit form with the sound loaded, ready to trim.
- **🎬 Record from YouTube** (in a blaster's Edit form, and in Match sound files): paste a YouTube link (a `?t=` time in the link sets **Start at**), press **● Record**, and when Chrome asks, share **this tab** with **Share tab audio** on. The video plays from the start time and records until you press **■ Stop** (30 s max). The clip loads into the trimmer as a WAV. Desktop Chrome or Edge only. Only use clips you're allowed to reuse.

### Who Would Win? percentages

Until real voting is set up, the split is a **fan estimate** from the gap in **fight strength**, labelled *Fan estimate* on screen. Fight strength comes from the character's group plus their fan power: each group has a range (`strength` in `js/registry.js`: Jedi and Sith 62–100, Bounty Hunters 35–80, Clone Troopers 15–58, Combat Droids 10–58) and fan power places the character inside it, so even the best-known clone or droid loses to any Jedi or Sith. A character can also have its own **fight strength** (debug mode → Edit → *Fight strength*), which overrides that for special cases: General Grievous is a Sith at 84, so he beats weaker Jedi but loses to the likes of Obi-Wan. It uses a logistic curve, so close fights stay close and big mismatches level off:

| Power gap | 0 | 5 | 10 | 20 | 30+ |
| --- | --- | --- | --- | --- | --- |
| Split | 50/50 | 60/40 | 70/30 | 84/16 | 92/8 |

Plus up to ±3 points of randomness. Tune it with `VOTES.estimate` in [`config.js`](config.js) (`spread` = how gentle the curve is, `jitter`, `min`/`max`).

Games only use entries whose picture actually loads, so a broken linked image never shows up as a blank card. Starting fan powers come from popular power rankings (e.g. [SlashFilm](https://www.slashfilm.com/1984100/most-powerful-sith-star-wars-ranked/), [Collider](https://collider.com/strongest-jedi-star-wars-ranked/), [CCSabers](https://www.ccsabers.com/blogs/ccsabers-blog/who-is-the-most-powerful-jedi-definitive-ranking-2026)) — adjust them any time in debug mode.

To switch to real votes later, set `VOTES.endpoint` in [`config.js`](config.js) to a service that implements `GET /split?a=&b=` → `{ a, b, total }` and `POST /vote { a, b, winner }` (see [`js/votes.js`](js/votes.js)). Once a matchup has enough votes the label changes to *of players picked*.

## Stats (for Higher or Lower)

In debug mode, the **Stats** card lets you create stat types, such as *Price* in *credits*, *Length* in *cm*, or *Year* of first appearance. Every blaster form then gets a number box for each stat type.

- Higher or Lower needs at least **3 blasters with a value for the same stat**.
- With more than one playable stat, the lobby lets you choose one, or pick **Random**.
- Deleting a stat type also removes its values from every blaster.

## How games choose entries (requirements)

Games are defined in [`js/registry.js`](js/registry.js):

```js
{
  id: 'blaster-sounds',
  title: 'Guess the Blaster',
  module: 'sound',                         // js/games/sound.js
  requires: { image: true, sound: true },  // only entries with both
  minEntries: 4,                           // 4 answer choices per round
}
```

Each game gets only the archive entries that meet its `requires`. The hub shows a game as locked until it has `minEntries` of them.

### Adding a new game

1. Add an entry to `GAMES` in `js/registry.js` with its `requires`.
2. Create `js/games/<module>.js` exporting a `renderer` with `mount(promptEl, entry, ctx)`. It returns `{ reveal(), replay?(), destroy() }`.
3. Register the module in the `renderers` map in `js/app.js`.
4. Give it cover art (a world and a sticker) in `js/gameart.js`. Without it, the game gets a plain blaster.

The shared engine (`js/engine.js`) already handles the countdown, answers, timer, scoring, streaks and results screen.

## Blind Rank

Five characters appear one at a time. Tap a slot (or press 1–5) to lock each one in at #1–#5 before you see who's next — no take-backs; a filled slot just shakes. A run takes about 20–30 seconds.

- **Rank by:** Strongest (the archive's fight strength), Most popular (fan popularity), or Your call (no answer key — the ending just shows your ranking).
- **Who:** anyone, icons only, or one group (Jedi, Sith, Hunters, Clones, Droids, Pilots). Picks lean towards popular characters.
- **Ending:** for Strongest / Most popular it shows how many you got exactly right, the archive's real place for each one, and your "biggest regret" (the furthest-off pick).
- **Seed:** type a seed in the lobby to get the same five in the same order again (for a re-take).

## $15 Squad: Survive

Spend $15 on a 5-character squad (Leader, Pilot, Gunner, Bounty Hunter, Droid), then survive 3 rounds of an attack. Each round you choose one of 3 calls, and a spin of the **wheel** decides it: green LIVE, red FAIL, each slice exactly as big as its chance. A full run takes about 35 seconds and fits the 9:16 frame. The bottom-right corner is left clear for a face cam.

- **Data:** characters come from the existing character archive (`data/characters.json`). Only entries with `canon: true` are drafted; Legends and non-canon entries are never drafted. The Wookieepedia importer sets `canon` automatically.
- **Draft, one row per screen:** Leader → Pilot → Gunner → Bounty Hunter → Droid, five big picture cards each (keys 1–5 also pick). The squad slots at the top fill in as you go. Cards show the archive picture, or your own `render` if you set one; set `"useArchiveImages": false` in `tiers.json` to show only renders (initials otherwise).
- **Scenario (lobby):** *Random*, or pick one to record it on purpose.
- **Characters (lobby):** *Any era* drafts anyone canon. *Lore accurate* drafts only characters from the scenario's era (Clone Wars for Order 66, Empire for Vader). If a row has nobody in that era at some price, it borrows an in-era character from another group at that price.
- **Modes (lobby):** *Normal* shows prices. *Blind* hides price and tier until a pick is locked. *Seed*: type any seed (e.g. `TAKE1`) and the same seed gives the same grid and the same spins, so you can re-record a take. Leave it blank for a random run.
- **Budget:** a card is blocked when it would leave less than $1 for each row still empty.

### Power spin (lobby: Game → Power spin)

No play calls. After the draft and the scenario intro, a power check adds up the squad:

- Each member's power = their tier's `power` in `tiers.json` (S 24 · A 16 · B 11 · C 7 · D 3) **plus a fight bonus from −5 to +5** from their Who Would Win? strength. So Yoda (+29) outweighs a weaker Legend like Sana Starros (+27), and C-3PO adds next to nothing.
- The total sets the **odds of surviving**, shown as "N in M". At `powerPar` (60) it's 1 in 2; every `powerSpread` (8) points above or below shifts it along an S-curve, kept between 1 in 20 and 19 in 20. Two Legends plus cheap filler ≈ 5 in 6 to 9 in 10; five $3 Veterans ≈ 1 in 2 to 3 in 5; five rookies = 1 in 20.
- One spin of the wheel (green LIVE, red WIPED, sized by the odds) decides SURVIVED or WIPED. The ending names who carried the squad (the strongest pick) or the weak link (the weakest pick).
- To make one scenario harder or easier, give it its own `"powerPar"` (higher = harder).

### Tiers — `data/squad/tiers.json`

| Tier | Price | Survival bonus |
|---|---|---|
| S | $5 | +30 |
| A | $4 | +18 |
| B | $3 | +8 |
| C | $2 | 0 |
| D | $1 | −10 |

- **How odds are shown:** each choice's chance (scenario `odds` + tier bonus, in %) is snapped to the nearest simple fraction (1 in 20, 1 in 10, 1 in 6, 1 in 5, 1 in 4, 1 in 3, 2 in 5, 1 in 2, 3 in 5, 2 in 3, 3 in 4, 4 in 5, 5 in 6, 9 in 10, 19 in 20). It's shown as e.g. "2 in 5 · ODDS OF SUCCEEDING" and the wheel's green slice is exactly that big, so the shown odds are the real odds.
- **How the wheel stops:** a second hidden roll picks the finish: safe (40%, well inside the slice), almost (30%, stops just short of the other slice) or over (30%, creeps just past the line). It never changes the result or the odds. Tune it in `FINISHES` in `js/games/squad/wheel.js`.
- Edit `tiers` to retune the price and bonus of each tier. `emptySeatPenalty` is subtracted when the squad member a choice needs has died.
- `entries` maps a character id to its tier, e.g. `"captain-rex": { "tier": "A" }`. Add `"render": "images/squad/rex.png"` to show your own picture on that card.
- New characters that are not listed get `defaultTier` (C).
- `eras` on an entry lists the eras it belongs to, e.g. `"rex": { "tier": "S", "eras": ["clone-wars", "empire"] }`. Era names are the keys of the top-level `eras` (`old`, `republic`, `clone-wars`, `empire`, `new-republic`, `first-order`). Characters with no `eras` are left out of lore-accurate drafts. New imports have none until you add them.
- `roles` controls which archive groups fill each row: `groups` (archive groups) plus `include` (extra character ids, e.g. Tech and Din Djarin can fly) minus `exclude`. The Pilot row uses the **Pilot** group (Han, Hera, Wedge, Lando, Chewbacca, Poe…) plus its `include` list.
- **Admin panel:** on the game screen, press **~** (or **`**) to search characters and set their tier. Changes apply at once in your browser. **Save to site** commits them to `tiers.json` using the debug password. You can also download the file instead.

### Adding a scenario

Drop a JSON file into `data/squad/scenarios/`. `scenarios/index.json` is rebuilt by the pre-commit hook or `npm run stamp`. If you add the file through GitHub's web editor, also add its filename to `index.json`. It appears in the lobby's scenario picker, and *Random* can pick it.

```json
{
  "title": "Escape the Death Star",
  "era": "empire",
  "intro": "The tractor beam has you. The Death Star's hangar doors close behind your ship.",
  "exclude": ["darth-vader"],
  "winAt": 2,
  "survived": "You blast clear of the Death Star.",
  "wiped": "Your squad never leaves the battle station.",
  "rounds": [
    {
      "text": "Stormtroopers are sweeping the hangar.",
      "choices": [
        { "label": "Deflect and run", "role": "leader", "odds": 40,
          "win": "{name} cuts a path out.", "lose": "{name} is cut down.",
          "recap": { "win": "Your {price} {name} cut a path out", "lose": "Your {price} {name} lasted {seconds} seconds" } },
        { "label": "Plug into the network", "role": "droid", "odds": 45, "win": "...", "lose": "...", "recap": "..." },
        { "label": "Pay a smuggler", "role": "hunter", "odds": 50, "win": "...", "lose": "...", "recap": "..." }
      ]
    }
  ]
}
```

- Use exactly 3 rounds with 3 choices each.
- `role` is one of `leader`, `pilot`, `gunner`, `hunter`, `droid`. That squad member's tier bonus is added to `odds`. If the spin lands on green, the member lives; if it fails, the member dies.
- `winAt` is the number of rounds you must win to survive.
- `era` (one era name or a list) sets which characters *Lore accurate* mode drafts.
- `exclude` keeps characters out of the draft for that scenario, e.g. Vader in "Vader boards your ship".
- `excludeGroups` keeps whole archive groups out, e.g. `["clone"]` in Order 66, where the clones are the enemy. `allow` lets specific characters back in (Order 66 allows Rex and the Bad Batch, minus Crosshair).
- `roles` changes who fills a row for this scenario only, on top of `tiers.json`: e.g. Order 66 uses `"gunner": { "groups": ["hunter"] }` and a `droid` `include` list of friendly astromechs. Each role takes `groups`, `include` and `exclude`.
- Text placeholders: `{name}` in `win`/`lose`, plus `{price}` and `{seconds}` in `recap`. `recap` can be a single string or `{ "win", "lose" }`.
- Shipped scenarios: [`vader-boards.json`](data/squad/scenarios/vader-boards.json), [`order-66.json`](data/squad/scenarios/order-66.json) and [`death-star.json`](data/squad/scenarios/death-star.json).

## Screen formats (Shorts vs long-form)

**Settings → Screen format**:

- **9:16 Vertical** (default) — a 1080×1920 stage for Shorts / TikTok / Reels, with the safe-zone overlay.
- **4:3 Landscape** — a 1440×1080 stage for long-form videos and streams. Every game has a landscape layout (quiz picture left / answers right, Who Would Win? fighters side by side, Higher or Lower cards side by side).
  - **4:3 position: Left / Center / Right** — on a 16:9 window, Left or Right leaves a quarter of the screen free for your webcam. Press **P** to cycle.
  - **4:3 empty space: Dark / Green screen** — green lets you key out the free area in OBS.

## The look

- `css/look.css` holds the whole look and loads last, on the game pages only. Debug mode doesn't use it.
- `js/worlds.js` draws the nine worlds (Tatooine, Hoth, Kamino…). Each game has one, and in Who Would Win?, Blind Rank and Squad each character stands in a place that fits their side. Who's That? never does this, because the place would give the answer away.
- `js/motion.js` moves the backgrounds. **Settings → Moving backgrounds**: On, Default (moving in 4:3, still in 9:16) or Off.
- `js/photo.js` dresses the fighters' pictures: see-through pictures get a white sticker edge, ordinary photos a white border. `js/stickers.js` and `js/gameart.js` draw the cover art.

## Recording features

- **Fixed 9:16 stage.** The game always renders at 1080×1920, scaled to fit the screen, so recordings look the same on any device.
- **Settings** (gear icon):
  - number of rounds and answer timer
  - **Auto** or **Host** flow (in Host mode you tap Reveal, then Next)
  - picture mode (Clear, or Blur / Silhouette / Zoom to hide it until the reveal)
  - game sound effects on/off
- **Safe-zone overlay.** Shades the areas TikTok, Reels and Shorts cover. Turn it off before recording.
- **Clean recording mode.** Hides on-screen buttons during play.

Keyboard shortcuts:

| Key | Action |
| --- | --- |
| `1`–`4` / `A`–`D` | Answer |
| `↑` / `↓` | Higher / Lower |
| `Space` | Reveal / next (Host mode) |
| `R` | Replay sound |
| `Z` | Toggle safe zones |
| `C` | Toggle clean mode |
| `P` | Move the 4:3 stage left / center / right |
| `Esc` | Back to menu |

## Local preview

```bash
npm start   # http://localhost:8080 — no install needed (Node 20+)
```

Debug mode works on `localhost` too, and it commits to the real repository set in [`config.js`](config.js).

## Updates and caching

Scripts and styles load as `file.js?v=<hash>` using `version.json`, so browsers fetch a file again as soon as it changes. Open tabs check for a new version every 2 minutes (and when you switch back to the tab) and reload on the menu or a lobby, never mid-game. After changing code, run `npm run stamp` to refresh `version.json` (or install the git hook once with `sh scripts/install-hooks.sh`, which does it on every commit).
