# The Cursed

A story-driven cartoon action game for phones, held upright.

The player names the heroine and chooses her look. She can control plants, and after the Blackcoats burn her
village of Thornbury she carries her parents' cursed sword to the witch Morwenna in the city of Ravensgate.
Her best friend Poppy goes with her, and on the road they meet the hunter Callum.

Plain HTML, CSS and JavaScript, so there is **no build step**.

## Series 1: episodes

| # | Episode | What happens | Unlocks |
|---|---|---|---|
| 1 | Night of Ashes | Thornbury burns. Reach home; Mum and Dad give her the sword. Chased out of the village. | Cursed Sword |
| 2 | Wychwood Forest | Poppy joins. Wind, Blackcoat scouts, her power awakens, then a wolf pack chase. | Poppy, ROOTS |
| 3 | The Twin Rivers | Fight across guarded bridges, beat the bridge captain, escape Blackcoat cars. | Pistol |
| 4 | The Highwaymen's Road | Drive the Land Rover, escape Blackcoat cars, meet Callum, break the blockade. | Callum |
| 5 | The Gates of Ravensgate | Fight to the gate and defeat the Warden (boss). | — |

## Features

- **Camera**: straight down from above, like Ninja Assassin; you see her head, arms, feet and weapon
- **Coins (£)**: dropped by enemies and cars, scattered around each episode, plus an episode bonus (bigger on Hard)
- **Character shop**: Knight of Avalon (+30 health), Sherwood Ranger (faster), Shadow Assassin (sword tires her less), The Duchess (more coins), Highland Warrior (stronger sword)

- **Profile**: name, skin, hair and outfit colours, difficulty (Easy / Normal / Hard), auto-fire on/off
- **Controls anywhere**: drag anywhere to move, tap anywhere to attack, pick weapons from the bar at the bottom
- **Auto-fire**: with the knife or pistol selected, she attacks by herself when she turns to face an enemy
- **Sword energy**: the cursed sword is the strongest weapon, but every slash tires her. Empty the yellow bar and she is exhausted for a few seconds
- **Wind**: gusts push people about, bend the trees and blow knives and arrows off course
- **Enemy cars**: Blackcoat cars chase, ram and shoot; destroy them by ramming, shooting or the sword
- **Install as an app**: a popup offers to install the game about 5 seconds after it opens (Android/Chrome); on iPhone it explains "Share → Add to Home Screen"
- **Google save**: players can sign in with Google so their progress follows them to any device (needs a one-time setup, see below)

## Files

```
index.html       <- the page (also holds the profile panel and install popup)
css/style.css    <- layout and the profile/install styles
js/config.js     <- YOUR SETTINGS: put your Google Client ID here
js/levels.js     <- STORY, DIALOGUE, CHARACTERS AND LEVEL MAPS
js/game.js       <- the game engine (numbers to tweak are in CONFIG at the top)
js/cloud.js      <- Google sign-in and cloud save
js/install.js    <- "install the app" popup
sw.js            <- lets the game install and work offline
manifest.json    <- app name and icons
icons/           <- app icons
_headers         <- Cloudflare caching rules
wrangler.jsonc   <- Cloudflare config
.assetsignore    <- files Cloudflare should not publish
```

## Put it on GitHub

1. Unzip, then open the `the-cursed` folder.
2. On GitHub: **Add file → Upload files**, select **everything inside** the folder and drag it in. Commit.
3. The repository's main page must show `index.html` and `wrangler.jsonc` directly, not inside another folder.

To update later, upload the new files over the old ones (same names), and commit.

## Connect it to Cloudflare

**Workers (Workers & Pages → Create → Import a repository):**
- Build command: *empty*
- Deploy command: `npx wrangler deploy`
- The `"name"` in `wrangler.jsonc` must be exactly the same as your Worker's name in Cloudflare.

**Pages (Connect to Git):** Framework preset **None**, Build command *empty*, Build output directory *empty*.

Every change you commit on GitHub is deployed automatically within about a minute.

## Google sign-in (save progress to the player's Google account)

Progress is saved in a private, hidden game folder in each player's own Google Drive. Only this game can see it.
You need a free **Client ID** from Google, once:

1. Go to **console.cloud.google.com** and create a project (for example "The Cursed").
2. **APIs & Services → Library**: search for **Google Drive API** and click **Enable**.
3. **Google Auth Platform → Branding**: app name "The Cursed", your support email. **Audience**: External.
   **Data Access**: add the scope `.../auth/drive.appdata`. When you are ready for the public, click **Publish app**.
4. **Google Auth Platform → Clients → Create client**: type **Web application**.
   Under **Authorised JavaScript origins** add your game's address, e.g. `https://the-cursed.yourname.workers.dev`
   (and later your own domain, e.g. `https://thecursedgame.co.uk`).
5. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
6. On GitHub open `js/config.js`, click the pencil, paste it between the quotes:
   `googleClientId: '1234-abc.apps.googleusercontent.com',` and commit.

The **Sign in with Google** button in *Profile & settings* then works.

## Controls

| Phone | Keyboard | What it does |
|---|---|---|
| Drag anywhere | WASD / arrows | Move or drive |
| Tap anywhere (or hold a second finger) | Space | Attack (aims for you) |
| Weapon bar at the bottom | 1 / 2 / 3, Q | Knife, sword, pistol |
| ROOTS button | R | Vines hold nearby enemies still and hurt them |
| DRIVE / EXIT button | E | Get in or out of a vehicle |
| Pause button (top right) | P / Esc | Pause, restart, settings, main menu |
