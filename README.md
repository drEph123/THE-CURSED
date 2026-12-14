# The Cursed

A story-driven, top-down action game for phones, held upright.

Amara was born with the power to control plants. After the Shadow Raiders burn her village, she has to carry her
parents' cursed sword to the witch Nyokabi in the city of Ngome. Her best friend Zuri goes with her, and on the way
they meet the hunter Jabari.

It is plain HTML, CSS and JavaScript, so there is **no build step**.

## Chapter 1: levels

| # | Level | What happens | Unlocks |
|---|---|---|---|
| 1 | Night of Ashes | The village burns. Reach home; your parents give you the sword. Escape. | Cursed Sword |
| 2 | The Whispering Forest | Zuri joins. Wolves and raider scouts. Amara's power awakens. | Zuri, ROOTS |
| 3 | The River Crossing | Fight across guarded bridges and beat the bridge captain. | Gun |
| 4 | The Bandit Road | Drive the jeep, run raiders over, meet Jabari, break the blockade. | Jabari |
| 5 | Gates of Ngome | Fight through to the city gate and defeat the Warden (boss). | — |

## Project layout

```
index.html       <- the page
css/style.css    <- layout (portrait frame, rotate-your-phone screen)
js/levels.js     <- STORY, DIALOGUE, CHARACTERS AND LEVEL MAPS (edit this to change the story)
js/game.js       <- the game engine (numbers to tweak are in CONFIG at the top)
icons/           <- app icons
manifest.json    <- lets players "Add to Home Screen" like an app
_headers         <- Cloudflare caching rules
wrangler.jsonc   <- Cloudflare config
.assetsignore    <- files Cloudflare should not publish
```

## Put it on GitHub

1. Unzip, then open the `the-cursed` folder.
2. On GitHub: **Add file → Upload files**, select **everything inside** the folder (`index.html`, `css`, `js`, `icons`, and the rest) and drag it in.
3. Commit. The repository's main page must show `index.html` and `wrangler.jsonc` directly, not inside another folder.

## Connect it to Cloudflare

**Workers (Workers & Pages → Create → Import a repository):**
- Build command: *empty*
- Deploy command: `npx wrangler deploy`
- **The `"name"` in `wrangler.jsonc` must be exactly the same as your Worker's name in Cloudflare.**
  If you named it something else, edit `wrangler.jsonc` on GitHub (pencil icon) and change `"the-cursed"` to your name.

**Pages (the older "Pages" tab → Connect to Git):**
- Framework preset: **None**
- Build command: *empty*
- Build output directory: *empty* (or `/`)

Every change you commit on GitHub is deployed automatically within about a minute.

## Controls

| Phone | Keyboard | What it does |
|---|---|---|
| Drag on the left half | WASD / arrows | Move or drive |
| SLASH / THROW / FIRE | Space | Attack (it aims for you) |
| SWITCH button | Q | Change weapon |
| ROOTS button | R | Vines hold nearby enemies still and hurt them |
| ENTER / EXIT | E | Get in or out of a vehicle |
| Pause button (top right) | P / Esc | Pause, restart the level, main menu |

Progress is saved on the device, so finished levels stay unlocked.
