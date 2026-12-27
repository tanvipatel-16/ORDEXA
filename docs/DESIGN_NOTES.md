# ORDEXA design notes

Source: Tanvi's design PDF (`ORDEXA.pdf`, Canva) — matched screen by screen, plus Monthly added at her request in the same style.

- Palette: warm cream `#F5F1EA`, sidebar `#EFE9DF`, white cards, sage `#5F8A72`, black pill buttons `#1E2422`, priority dots red `#E05B4B` / orange `#E8A13C` / green `#5F9A72`.
- Type: Inter-style sans, bold tight headings, muted grey-green secondary text.
- Cards: 22px radius, soft shadow. Sidebar active item = white pill with sage dot.
- Character: rounded-square face, dot eyes, pink cheeks, small oval mouth; SVG so expressions change with daily progress (0% Calm/Welcoming → 100% Celebrating).
- Tick: sage fill + tick draws itself (~350ms) + strikethrough sweep + progress update; untick undoes. Reduced-motion respected.
- Phone: bottom nav Home / Today / Weekly / Notes / More (sheet: Monthly, Yearly, Calendar, Characters, Settings, Log out). Weekly columns scroll sideways; everything else stacks. No horizontal page overflow.
- Appearance: Light / Warm (default, design) / Dark functional themes via CSS variables.
