# COURT 01 — Tennis

A responsive 3D tennis game built with Next.js, React and Three.js. Deployable to Vercel.

## Run locally
1. Install Node.js 18.17+.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open http://localhost:3000.

## Deploy to Vercel
1. Push this folder to a GitHub repository.
2. Import the repository at https://vercel.com/new.
3. Keep the default Next.js build settings and deploy.

## Controls
- Player 1: W A S D to move, Space to serve/hit.
- Player 2: Arrow keys to move, Enter to serve/hit.
- On touch devices: use the directional pad and HIT button.
- Choose Solo vs Computer or Local 2 Players from the start screen.

## Notes
This is a playable first build with a real-time Three.js court scene, ball simulation, player movement, local multiplayer, AI movement and tennis-style point/game/set scoring. It is an arcade prototype rather than a rules-certified tennis simulator. The AI and contact model are intentionally lightweight and can be expanded in a subsequent iteration.
