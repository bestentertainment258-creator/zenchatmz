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

- Installing as a PWA is optional: never gate routes on standalone mode. The service worker (vite-plugin-pwa `generateSW`, `/sw.js`) is registered only by `src/lib/sw-register.ts`, which refuses dev, iframes and Lovable preview hosts — why: stale workers in preview break the editor.
- Chat uses a fixed visual-viewport shell with non-shrinking header/composer and one central scroller; track proximity before content changes to preserve history reading when messages arrive.
- New-conversation discovery paginates public profile fields through the authenticated browser client, preserving database visibility rules and never exposing private account fields.
- Google OAuth uses the generated Lovable broker from a user click, returning to the public origin and validating the user before navigation; auth owns identity linking and signup, preventing client-side email lookups or duplicate profile creation.
- Private calls use one app-level CallProvider with participant-scoped private doorbells and polling fallback; keep the LiveKit room mounted when minimized so navigation never interrupts media, and mint room tokens only through authenticated server functions.
- Call presentation stays in CallOverlay/CallMedia with isolated idle and preview-position helpers; keep visual changes independent of signaling and room lifecycle to preserve live calls.

- Message gestures use a single pointer recognizer with movement cancellation, preserving native vertical scrolling and media controls; message actions reuse the existing chat composer and confirmation flow.
- Shared message pins are a separate participant-scoped table; message, attachment, reaction, pin and receipt updates use a data-free private conversation doorbell to prevent cross-chat broadcasts.
- Offline replicas use account-scoped IndexedDB and token-free media Cache Storage, cleared on sign-out; only the three requested sections and chat detail are offline, with root as bootstrap redirect.
- Offline navigation uses the existing session plus a previously validated onboarded profile; all online operations still validate authentication and Cloud permissions.
- Text outbox IDs remain stable across retries and duplicate responses are checked against the authoritative message; replay revalidates the session and never persists bearer tokens.
- Private outbox replay runs on online/resume/open-app retries, not Workbox request queues, because Background Sync serializes bearer credentials and iOS cannot promise closed-app execution.
