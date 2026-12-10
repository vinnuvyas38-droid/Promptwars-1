# ReliefGrid Accessibility Statement (WCAG 2.1 AA)

ReliefGrid is engineered to meet **WCAG 2.1 Level AA** accessibility standards across both Dark and Light themes, plus a dedicated High-Contrast mode.

## Semantic Structure & Landmarks
- Every view uses semantic `<header>`, `<nav aria-label="...">`, `<main id="main-content">`, and `<section>` landmarks.
- One `<h1>` per page with logical `h1 -> h2 -> h3` heading hierarchy.
- **Skip-to-Content Link**: Keyboard users can press `Tab` on any page to jump directly to `#main-content`.

## Keyboard Navigation & Focus Management
- Visible `:focus-visible` focus rings (`2px solid #22d3ee`) across all interactive controls.
- Dialogs and slide-over drawers (`Drawer`, `CommandPalette`, `LoginModal`) use `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus trapping, and `Esc` to close.
- Interactive cards (`GlassCard`) expose `role="button"`, `tabIndex={0}`, and `Enter`/`Space` keyboard activation.

## Screen Reader Support & Live Regions
- **Live Regions**: Emergency toast notifications, notification bell drawer, Command Center alert ticker, and AI Agent streaming reasoning feed use `aria-live="polite"`.
- **Loaders**: `LoadingScreen` and `Skeleton` use `role="status"` with descriptive `aria-label`s.
- **Map Text Alternative**: `CommandCenterPage` includes a **Map View / Table View** toggle rendering full semantic `<table>` listings of **Active Vehicles**, **Disaster Zones**, and **Active Relief Orders** with `<caption>` and `scope="col"` headers.
- **Icon-Only Buttons**: Every icon-only button has an explicit `aria-label`.
- **Forms**: Inputs are paired with `<label htmlFor>` and error messages are linked via `aria-describedby` and `role="alert"`.

## Visual Contrast, Color Independence & Motion
- **High-Contrast Mode**: Toggleable from the top bar (`Contrast` icon), applying `#000000` canvas, `#ffffff` foreground, and `#38bdf8` borders.
- **Never Color Alone**: Severity and route-risk indicators combine color with explicit text labels (`Low`, `Mod`, `High`, `CRITICAL`) and icons (`CheckCircle2`, `AlertTriangle`, `ShieldAlert`).
- **Reduced Motion**: Respects `@media (prefers-reduced-motion: reduce)` in CSS and wraps Framer Motion in `<MotionConfig reducedMotion="user">`.

## Automated Verification
- Enforced via `eslint-plugin-jsx-a11y` (`jsxA11y.flatConfigs.recommended`) in `client/eslint.config.js` with `--max-warnings=0`.

