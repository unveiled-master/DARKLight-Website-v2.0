# Downloads Page Monochrome Styling Design

**Date:** 2026-12-02  
**Target:** Website UI across `pages/`, `components/`, `constants.tsx`, and global Tailwind configuration in `index.html`

## Goal

Give the full website UI a fully monochrome black theme with depth from several dark shades. Preserve existing content, layout, interactions, and responsive behavior.

## Visual direction

- Use near-black (`gray-950`) for the page background and deepest surfaces.
- Use charcoal (`gray-900` and `gray-800`) to distinguish cards, navigation, tables, borders, and hover states.
- Use white for primary text and neutral gray for secondary text and metadata.
- Remove colored accents, including teal, board-tier colors, and capability colors in diagrams. Use neutral monochrome treatments for badges, buttons, icons, focus states, and decorative graphics.
- Set the global Tailwind `brand` palette to neutral gray values so shared brand utilities remain monochrome.
- Recolor generated 3D hardware accents to grayscale. Keep photographic and other supplied media artwork as authored.

## Implementation

Continue using the Tailwind CDN and utility classes across the site. Move the downloads table presentation from its CSS module into Tailwind classes, then remove the module import and obsolete stylesheet. Keep data, navigation, filtering, board selection, and modal behavior unchanged.

## Acceptance criteria

- Pages and shared components use multiple distinguishable shades of black and charcoal rather than a flat black background.
- No colored accent remains in the website UI, including board and pinout-specific accents.
- Text and controls remain legible, and existing responsive layouts and interactions are preserved.
