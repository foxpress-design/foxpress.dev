# Session History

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
