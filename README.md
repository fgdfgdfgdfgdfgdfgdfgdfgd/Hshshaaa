# Pitch Duel Online

Your HaxBall-inspired game with real online multiplayer. One Node.js server (Express + WebSockets) serves the game **and** runs the matches.

**What was added:** "Play online" on the main menu, room codes, a lobby with Red/Blue team selection, and an authoritative server. Everything else (AI, practice, stats, settings, arenas, touch controls, look and feel) is unchanged.

## How it works

- The **server** (`server.js`) runs the physics for every online match: movement, ball, kicks, goals, score, timer. It sends the state to everyone 30 times a second.
- Each **browser** only sends its keys (move + kick) and draws what the server says. Nobody can cheat by editing their client.
- The host creates a room, shares the 4-letter code, picks arena and duration, and starts the match. Up to 4 players per team.

```
server.js              Express + WebSocket server + match physics
render.yaml            Render deployment config
package.json
public/index.html      Your game page (plus the online and lobby screens)
public/game.js         Your original game code (+ a few small online hooks)
public/multiplayer.js  Browser side of multiplayer (lobby + network)
```

> The physics numbers in `server.js` are copied from `public/game.js`. If you change how the ball or players move, change both.

## Windows: run it locally

1. Install **Node.js LTS** from https://nodejs.org (accept the defaults). Restart your computer if `node` is not found afterwards.
2. Open the project folder in File Explorer, click the address bar, type `cmd`, press Enter.
3. Install dependencies (once):
   ```
   npm install
   ```
4. Start the game:
   ```
   npm start
   ```
5. Open http://localhost:3000 in your browser.

## Windows: test multiplayer

**On one PC:** open http://localhost:3000 in two browser windows (or one normal and one Incognito window). In window 1 choose **Play online → Create room**. Copy the 4-letter code. In window 2 choose **Play online**, type the code, press **Join room**. Pick teams, then press **Kick off** in window 1 (the host).

**Friends on the same Wi-Fi:** in the Command Prompt run `ipconfig` and find your *IPv4 Address* (for example `192.168.1.20`). Friends open `http://192.168.1.20:3000`. If Windows asks, allow Node.js through the firewall (Private networks).

**Friends over the internet:** deploy to Render (below) and share the link.

Controls: WASD or arrows to move, Space to kick. Touch devices get the joystick and kick button.

## Deploy to Render (free)

1. Install **Git for Windows** from https://git-scm.com and make a free account at https://github.com.
2. Create an empty repository on GitHub (for example `pitch-duel`).
3. In the project folder's Command Prompt:
   ```
   git init
   git add .
   git commit -m "Pitch Duel online"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/pitch-duel.git
   git push -u origin main
   ```
4. Make a free account at https://render.com and connect your GitHub.
5. Click **New +** → **Blueprint**, pick your repository, and apply. Render reads `render.yaml` automatically.
   (Manual alternative: **New + → Web Service**, Build Command `npm install`, Start Command `npm start`.)
6. When the deploy finishes, open your `https://pitch-duel.onrender.com` style link. HTTPS and WSS work automatically: the game connects with `wss://` on https pages.
7. Send the link to friends. One of you creates a room, the others join with the code.

Notes for the free plan:
- The service **sleeps after ~15 minutes without visitors**. The first visit afterwards takes about a minute to wake up.
- Rooms live in memory, so a restart or redeploy ends all rooms.
- To update the game later: `git add .`, `git commit -m "update"`, `git push`. Render redeploys itself.

## Good to know

- Online matches are not counted in your local Statistics, and there is no pause online.
- Controls feel as responsive as your connection: the server decides everything, so a high ping means a slight delay. There is deliberately no client-side prediction, to keep the code simple.
- If a player leaves mid-match, the match carries on without them. When the match ends the host presses **Back to lobby** for another round.
