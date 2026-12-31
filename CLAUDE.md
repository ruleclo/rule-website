# RULE — Claude Code Entry Point

Before doing any work on this project, **read the entire `claude/` folder** in order:

1. `claude/00_README.md` — overview & working instructions
2. `claude/01_architecture.md` — folder structure & routes
3. `claude/02_colors_and_design.md` — design system
4. `claude/03_data_models.md` — TypeScript interfaces
5. `claude/04_sample_data.json` — product data examples
6. `claude/05_component_specs.md` — component requirements
7. `claude/06_page_requirements.md` — per-page detail
8. `claude/07_admin.md` — admin panel, product database & media uploads
9. `claude/08_delivery_and_rulify.md` — Upaya delivery pricing & sending orders to Rulify

That folder is the source of truth for this project. Follow it.

## Database rule (from the owner)

- **Run and test on a local database, never the main (live) one.** `.env` / `.env.local` hold live values, so override them with local ones first.
- **Never edit the main database:** no insert, update, delete, migration or seed. Data may be copied one way, main to local, inside a read-only transaction.
- **Test every change locally first.** Ask the owner before anything touches the live system.
