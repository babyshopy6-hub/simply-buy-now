<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Public BabiShop pages use the DevSecGroup-inspired dark app-shell visual system with semantic tokens; this keeps all storefront pages visually consistent.
- Existing-image optimization runs sequentially in the browser and writes through the authenticated Supabase client under existing RLS; preserve original files, use unique replacement paths, and compare updated_at before changing references to avoid destructive or concurrent edits.
- Admin is hidden behind a secret entry link (/entree/<key>, see src/lib/admin-gate.core.ts; never import any library there, it runs before TanStack Start): /admin answers 404 without its HttpOnly cookie, and every admin server function checks it on top of the admin role. Never link /admin from public pages; never commit the key itself (only its SHA-256).
- Orders are created only through the place_order database function, which reads prices and shipping fees from the database; do not re-grant INSERT on orders/order_items to anon or authenticated.
- BABI (src/lib/babi.server.ts) notifies the owner on Telegram about new orders, payment proofs, a daily summary and low stock, with buttons that update orders. It reads and writes the shop only through the babi_* database functions (migration 20261222140000_babi_guichets.sql, guarded by the SHA-256 of BABI_SECRET) because the published site has no service_role key. It is rule-based (no LLM), stays silent until its server secrets exist, and must never block or fail a customer's order.
- Admin home-screen support is manifest-only, starts at /admin, and retains authentication; do not introduce offline caches or service workers for installation-only requests.
