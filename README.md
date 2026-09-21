# Bullet Bounty Blast

Implement the requested scope now; use internal planning and do not present another implementation plan for user approval.

### User Request
Build a complete, fully functional, production-ready 2D physics puzzle web game called "One-Bullet Bounty" using React, Canvas/Phaser (or Matter.js for physics), Tailwind CSS, and Lucide React icons. The app should be clean, highly responsive, mobile-friendly, and fully interactive in a single responsive layout.

### CORE GAMEPLAY & MECHANICS
1. Single Bullet Rule: The player gets exactly ONE bullet per level.
2. Aiming System:
   - Click/touch and drag back to aim (slingshot style) or tap to direct an aiming vector line.
   - Show a dotted trajectory preview line showing the initial path and at least the first 2 bounce surfaces.
3. Bullet Physics:
   - When released, the bullet fires at high speed.
   - The bullet bounces off rigid geometric walls (rectangles, angled ramps, circular obstacles) with elastic bounce physics (infinite or high ricochet count until all targets die or bullet leaves the screen bounds).
   - Bullet vanishes if it travels for more than 8 seconds without hitting a target.
4. Targets:
   - Place 2-4 target bots/dummy targets per level.
   - When a bullet collides with a target, trigger a quick particle explosion, play a hit sound effect (using Web Audio API synth tones, no external files), and destroy the target.
5. Win/Loss Condition:
   - Win: All targets destroyed -> Trigger victory modal with "Next Level" button and "+100 Coins" reward.
   - Loss: Bullet stops/disappears while targets remain -> Trigger Game Over modal with "Retry" and "Watch Ad to Revive (+1 Extra Bullet)".

### LEVEL DESIGN SYSTEM
- Include 5 distinct, pre-designed levels with increasing complexity:
  - Level 1: Straight ricochet tutorial (1 target behind a wall).
  - Level 2: Double bounce angle setup (2 targets).
  - Level 3: Dynamic moving obstacle/shield moving left-to-right (2 targets).
  - Level 4: Teleporter portals (2 portals linked; bullet enters Portal A and exits Portal B with retained velocity).
  - Level 5: Gravity Well / Black Hole zone that curves the bullet's path mid-air (3 targets).
- Include a Level Select menu screen and a persistent level progress tracker in LocalStorage.

### MONETIZATION & AD UI LAYOUT (Mock Ads)
Integrate non-intrusive Ad UI placements simulating Google H5 Game Ads:
1. Top or Bottom Banner Ad Bar: A fixed bottom banner overlay showing "Ad Space - 320x50 Banner" with a small placeholder brand ad card.
2. Rewarded Ad Trigger Modals:
   - On Game Over: "Watch Ad for Extra Bullet" button with a movie reel icon.
   - On Level Clear: "Watch Ad to Double Coins (2x)" button.
   - In-Game Helper: "Watch Ad for Full Trajectory Laser Guide" button during aim phase.
3. Simulated Ad Player Modal: Clicking any "Watch Ad" button opens a 5-second simulated video overlay modal with a countdown timer, "Ad Playing..." progress bar, and automatic reward payout upon completion.
4. Interstitial Ad Trigger: Automatically popup a full-screen "Ad Break" modal after every 3 level restarts or completions with a 3-second skip button.

### SHOP & COSMETICS SYSTEM
- Earned coins can be spent in an in-game Shop:
  - Bullet Skins: Classic Gold, Laser Beam, Neon Plasma, Fireball.
  - Bullet Trails: Rainbow Trail, Sparkle Dust, Smoke Trail.
- Allow equipping unlocked skins directly updating the canvas rendering color/effects.

### UI & UX DESIGN
- Sleek, modern arcade dark-mode theme (slate/zinc background with vibrant neon accents like cyan, purple, and gold).
- Top HUD: Level Number, Coins counter, Best Score, Reset Level button, Mute Audio toggle, Shop Button.
- Web Audio API integration: Procedurally generated retro sound effects for firing, bouncing, target hit, victory fanfare, and UI clicks (no external MP3/audio assets required).
- Smooth CSS animations for modals and buttons.

Build the game completely so it is instantly playable upon load with no missing components, broken state, or external asset dependencies!

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0d958e16-efd8-4570-b2a2-656845c6be5b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
