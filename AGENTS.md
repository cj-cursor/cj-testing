## Cursor Cloud specific instructions

The solitaire game lives in the `solitaire/` directory (Vite + React + TypeScript).

- **Dev server**: `npm run dev` (inside `solitaire/`)
- **Lint**: `npm run lint`
- **Type check**: `npx tsc -b --noEmit`
- **Build**: `npm run build`
- All standard commands are in `solitaire/package.json` scripts.
- The project uses `verbatimModuleSyntax` — always use `import type` for type-only imports.
