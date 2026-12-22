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
- Admin home-screen support is manifest-only, starts at /admin, and retains authentication; do not introduce offline caches or service workers for installation-only requests.
