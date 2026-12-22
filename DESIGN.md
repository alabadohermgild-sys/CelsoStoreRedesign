# Design system: the neighborhood shelf

**Idea:** a sari-sari storefront. Deep-green awning, yellow price tags, goods standing on a shelf.

## Color
| Token | Value | Use |
|---|---|---|
| forest | `#103b28` | Header, footer, selected state |
| leaf | `#1b6b41` | Primary actions |
| sun | `#f7b718` | Price tags, basket, focus ring |
| mint | `#e3efe7` | Product wells, quiet fills |
| page / card | `#f3f6f3` / `#ffffff` | Surfaces |
| ink / muted | `#14201a` / `#4b5a51` | Text |

## Type
Bricolage Grotesque for headings and prices, Hanken Grotesk for everything else. Both self-hosted.

## Signature pieces
- Scalloped awning under the header.
- Price tag with a notched left edge (`.price`).
- Original pack illustrations per kind of goods (`Art.js`); an uploaded photo replaces them.

## Rules
Touch targets at least 44px. Text contrast at least 4.5:1. Overlays use `Dialog` (native `<dialog>`). Motion is short and off under reduced-motion.
