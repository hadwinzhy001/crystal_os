# Shared Product Shell

This folder contains reusable product-site structure. Components here should work for another app that wants the same SaaS/workspace shell without depending on Crystal OS entities.

Keep here:
- App frame and responsive shell layout.
- Top bars, nav items, nav sections, and workspace layout primitives.
- Components that accept labels, icons, actions, panels, and children as props.

Keep outside this folder:
- API calls, route decisions, and auth/session handling.
- Space, Source, Harness, Agent, or other Crystal OS domain logic.
- Product-specific copy beyond generic aria labels passed by callers.

