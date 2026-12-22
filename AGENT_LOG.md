# AGENT_LOG

## Stage 1: whole UI with sample data
- Made frontend/ with Vite (React + TypeScript). Added react-router-dom, tailwindcss and @tailwindcss/vite (approved by Faridat).
- Removed Vite's sample files (App.css, src/assets, public/icons.svg, frontend/README.md) because they are not in the allowed file list.
- Added root .gitignore (approved) so .env files and node_modules are never committed.
- index.css: colours, fonts and a few small shared looks (card, buttons, input).
- sampleData.ts: demo data. Video links, deadlines, official links, practice file, certificate id/date left empty on purpose.
- App.tsx: routes, laptop sidebar, phone tab bar.
- screens/: all 14 screens built to match design/.
- Checked: npm run lint and npm run build pass; screens checked at 390px and 1280px.
