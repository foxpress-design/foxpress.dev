# Session History

## 2026-12-25 - FoxWord pages at /foxword/

### Summary
Philip asked for the FoxWord iPhone app's App Store pages to live on foxpress.dev. Added a product and support page and a privacy policy, in the app's own look (not the site's terminal theme), as static files with no build step.

### What was done
- `foxword/index.html`: what the app does, how the one-press shortcut works, a support FAQ, and the contact address the site already publishes (`build@foxpress.dev`).
- `foxword/privacy/index.html`: privacy policy, in effect from 2026-12-25. Its claims were checked against the app's code (no network requests, data in the device keychain, an "Erase all my data" button).
- `foxword/site.css`, `foxword/fonts/` (Bricolage Grotesque and Hanken Grotesk, SIL Open Font License), `foxword/licences.txt`, `foxword/shot.jpg` (a simulator capture with a demo game, no real person's game), `foxword/icon.png`.
- The home page was not changed and does not link to these pages yet.
- Later again (2026-12-25, at Philip's "update the foxpress.dev page with the new look"): the logo tiles are the app's bone tiles (grain, outline, thick lower edge) in `site.css`; the phone frame has its own colour (`--bezel`) now that `--tile` is light; the game picture is retaken (`shot.jpg`, the pale board) and a second one shows to visitors in dark mode (`shot-dark.jpg`, the slate board, through `<picture>`). Measured at 320, 390 and 1280 wide in light and dark: no overflow, the right picture loads. Pictures in `~/.claude/reports/2026-12-25-foxword-pages/` (`before-newlook-*`, `after-newlook-*`).
- Later the same day (fefba4a): Philip chose the positioning "The word game that teaches". Title, description, headline, lead and the "Play the computer" card reworded to match (no "a full word game", no "coach for crossword-style word games" as the lead). Headline measured at 320, 390 and 1280 wide: fits. Before and after pictures in `~/.claude/reports/2026-12-25-foxword-pages/` (`before-teaches-*`, `after-teaches-*`).

### Current state
- Live at https://foxpress.dev/foxword/ and https://foxpress.dev/foxword/privacy/ (used as the app's Support, Marketing and Privacy Policy URLs in App Store Connect).
- The page says "Coming soon to the App Store". When the app is live, replace that pill with the App Store link.
- The app's source and the listing text are in `~/Repositories/word-game-coach` (`store/listing.md`).

## 2026-03-13 - Bio Landing Page Creation

### Summary
Created a personal bio landing page for foxpress.dev, hosted on GitHub Pages via a private repo.

### What was done
- Created private GitHub repo `foxpress-design/foxpress.dev`
- Built single-file `index.html` bio page with teebot.dev-inspired aesthetic (JetBrains Mono, #7c7cff purple accent, dark terminal theme, `$ whoami` prompt)
- Sections: hero (name, tagline, links), projects (teebot.dev, convergence.game, subfolder.app), tech stack tags, contact CTA, footer
- Set up GitHub Pages deployment workflow (`.github/workflows/pages.yml`)
- Added CNAME file for `foxpress.dev` custom domain
- Light/dark theme toggle with system preference detection
- Scroll reveal animations via IntersectionObserver

### Changes made during session
- Updated all emails from `philip@foxpress.design` to `build@foxpress.dev`
- Changed tagline from "from idea to production" to "from concept to completion"
- Linked Subfolder card to `subfolder.app`
- Renamed project titles to domain format: `convergence.game`, `subfolder.app`
- Removed client work section and its nav link

### Files modified
- `foxpress.dev/index.html` (main page)
- `foxpress.dev/CNAME` (custom domain)
- `foxpress.dev/.github/workflows/pages.yml` (deployment)

### Current state
- Page is live at https://foxpress-design.github.io/foxpress.dev/
- Custom domain `foxpress.dev` needs DNS configured (A records to 185.199.108-111.153 or CNAME to foxpress-design.github.io)

### Next steps
- Configure DNS for foxpress.dev
- Potentially add more projects or refine copy
