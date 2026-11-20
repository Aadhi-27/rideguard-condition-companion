<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The pages are imported copies of the RideGuard app: each page keeps its markup and interactions in its own `src/routes/*.tsx` file and its captured styles (including `.dark` theme tokens) in `src/styles/site.css` (home) or `src/styles/pages/<page>.css`, so each copy stays faithful to the source. The source `/condition` screen lives at `/`, and `/condition` redirects there so imported nav links keep working.
- The 3D tab at `/` keeps the existing voice-first layout and diagnostics in `src/lib/scooter/parts.ts`; its source scooter geometry and samplers are retained with their license under `src/lib/scooter/source/` and adapted by `model.ts`, so geometry, picking and staged explosion share one mapping without duplicating health logic. Keep the three.js renderer lazily imported after hydration so SSR never loads it.
- Use the development-only `window.__scooter.inspect()` read-only hook to verify live camera, part mappings, health uniforms, projected part centers and explosion state; it is absent in production to keep diagnostics out of the published app.
