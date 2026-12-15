# The Cursed

A story-driven cartoon action game for phones, held upright.

Nimue can control plants. After the Blackcoats burn her village of Thornbury, she carries her parents' cursed sword
to the witch Morwenna in the city of Ravensgate, and from there, chased by demons called the Hollow, across the sea
to the Isle of Avalon. Her best friend Poppy goes with her, and on the road they meet the hunter Callum.
The full story of Season 1 is in the book *The Cursed*.

Plain HTML, CSS and JavaScript, so there is **no build step**.

## Season 1

### Chapter 1: The Road to Ravensgate (top-down action, 5 episodes)

| # | Episode | What happens | Unlocks |
|---|---|---|---|
| 1 | Night of Ashes | Thornbury burns. Reach home; Mum and Dad give her the sword. Chased out of the village. | Cursed Sword |
| 2 | Wychwood Forest | Poppy joins. Wind, Blackcoat scouts, her power awakens, then a wolf pack chase. | Poppy, ROOTS |
| 3 | The Twin Rivers | Fight across guarded bridges, beat the bridge captain, escape Blackcoat cars. | Pistol |
| 4 | The Highwaymen's Road | Drive the Land Rover, escape Blackcoat cars, meet Callum, break the blockade. | Callum |
| 5 | The Gates of Ravensgate | Fight to the gate and defeat the Warden (boss). | — |

### Chapter 2: The Hollow Hunt (3D chase, NEW)

| Stage | What happens |
|---|---|
| 1. Ravensgate | Run from the Hollow through the burning streets: swipe left/right, swipe up to jump, down to slide. Fire, carts, beams, pits. |
| 2. The Road West | Drive the lorry down the motorway, dodge wrecks, tap to shoot Hollow riders (auto-fire if on). |
| 3. Saltmarsh Harbour | Fight the Blackcoats on the quay with the sword (it tires her) or pistol, then board the Grey Gull. |

Chapters 3 to 5 (The Grey Sea, The Isle of Avalon, War for Avalon) are written in the book and come in the next updates.

## Features

- **Camera**: straight down from above, like Ninja Assassin; you see her head, arms, feet and weapon
- **Coins (£)**: dropped by enemies and cars, scattered around each episode, plus an episode bonus (bigger on Hard)
- **Character shop**: Knight of Avalon (+30 health), Sherwood Ranger (faster), Shadow Assassin (sword tires her less), The Duchess (more coins), Highland Warrior (stronger sword)

- **Profile**: name, skin, hair and outfit colours, difficulty (Easy / Normal / Hard), auto-fire on/off
- **How to play**: a picture guide the first time you play (also in the menu and the pause screen), plus a hands-on first lesson in Episode 1 and a swipe lesson in Chapter 2
- **Controls anywhere**: drag anywhere to move, tap anywhere to attack, pick weapons from the bar at the bottom
- **Automatic weapons**: whatever she holds attacks nearby enemies by itself (Settings → Automatic weapons)
- **Sword limit**: the cursed sword is the strongest weapon, but she can hold it in a fight for about 5 seconds; then she switches weapon until her strength is back, and picks the sword up again
- **Pause**: resume, restart the episode, restart the whole game, sound on/off, how to play, settings
- **Wind**: gusts push people about, bend the trees and blow knives and arrows off course
- **Enemy cars**: Blackcoat cars chase, ram and shoot; destroy them by ramming, shooting or the sword
- **Install as an app**: a popup offers to install the game about 5 seconds after it opens (Android/Chrome); on iPhone it explains "Share → Add to Home Screen"
- **Google save**: players can sign in with Google so their progress follows them to any device (needs a one-time setup, see below)

## Files

```
index.html            <- the page (profile/settings panel, install popup)
css/style.css         <- layout
js/config.js          <- YOUR SETTINGS: Google Client ID
js/levels.js          <- STORY, DIALOGUE, CHARACTERS AND CHAPTER 1 MAPS, Chapter 2 story pages
js/game.js            <- Chapter 1 engine, menus, shop, settings
js/runner.js          <- Chapter 2 (3D chase)
js/cloud.js           <- Google sign-in and cloud save
js/install.js         <- "install the app" popup
vendor/               <- three.js 3D engine (MIT licence)
models/hero.glb       <- 3D character used for Nimue, Poppy and Callum
models/blackcoat.glb  <- 3D Blackcoat soldier
sw.js                 <- offline support (needed to install)
privacy.html          <- privacy policy (needed by Google Play and the App Store)
manifest.json, icons/ <- app name and icons
capacitor.config.json <- for building the App Store / Play Store apps
wrangler.jsonc, _headers, .assetsignore <- Cloudflare
```

## Seeing your updates

Every new version changes the `?v=` numbers in `index.html` and the `VERSION` in `sw.js`, so phones fetch the new
files. If an old version still shows: close the game fully and open it again (installed apps update on the second launch).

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

## Publishing to Google Play and the App Store

The game is a Progressive Web App, so it can be packaged for both stores without rewriting it.

**Before you start:** put your contact email in `privacy.html`, and use your own domain if you have one.

**Google Play (easiest route: PWABuilder)**
1. Go to **pwabuilder.com**, enter your game's address (for example `https://the-cursed.yourname.workers.dev`).
2. Click **Package for stores → Android**. Package ID: `uk.co.thecursed.game` (or your own). Download the zip.
3. Upload the `.aab` file to the **Google Play Console** (one-time $25 developer fee).
4. Copy the `assetlinks.json` file from the download into a folder called `.well-known` in this project, commit,
   so the app opens full screen without a browser bar.
5. Privacy policy URL for the store listing: `https://<your address>/privacy.html`.

**Apple App Store**
- PWABuilder → **iOS** creates an Xcode project. Or use **Capacitor** (`capacitor.config.json` is included):
  `npm i @capacitor/core @capacitor/cli @capacitor/ios`, copy the game files into a `www` folder, `npx cap add ios`, `npx cap open ios`.
- Building for iPhone needs a Mac with Xcode and an Apple Developer account ($99 a year).

**3D characters for the store version:** `models/hero.glb` and `models/blackcoat.glb` come from the three.js examples
(originally Mixamo characters). Before you publish, download your own characters and animations free from
**mixamo.com** (Adobe account), export them as `.glb`, and replace these two files with the same names. That way you
hold the licence for them yourself. Any character with "Idle" and "Run" animations works.
