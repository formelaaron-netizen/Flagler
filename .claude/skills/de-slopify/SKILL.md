---
name: de-slopify
description: Audit and fix web or app designs that look AI-generated ("AI slop"). Use when the user asks to de-slopify, make a design look less AI-made, review a landing page for generic AI tells, or restyle a page that feels like a template. Counts the tells, sorts each as fix, keep on purpose, or false alarm, then fixes the ones that arrived with the template.
---

# De-slopify

Goal: not to remove every common pattern, but to make each one a decision. A sign the owner chose for a reason stays. A sign that arrived with the template and was never noticed goes.

Sources behind this skill (partial access): the free part of "How to Stop Your Website From Looking Like AI Slop" (Build to Launch, Jenny Ouyang, 2026) and search extracts from "How to de-slopify your designs" (uxdesign.cc, blocked 403, cheatsheet not read). The rest is general design practice. Treat the numbers below as the author's counts on 120 public AI-built pages, not as proven facts.

## Workflow

1. **Name the page's family and its one job** before touching anything.
   - Landing page: one offer, one person or place, one action. Stranger has about five seconds.
   - Content site: the text is the product, little or no motion.
   - Directory: items are the visuals, quiet frame.
   - Dashboard: the user's own things in a list, not a wall of charts.
   - Interactive tool: input and result are the product.
   - Learning app: small steps, visible progress, colors with fixed meaning.
   A centered headline suits a landing page and is odd on a dashboard.
2. **Count the tells** (list below). Write them down with where they occur.
3. **Sort each tell:** fix (came with the template), keep on purpose (a reason exists), false alarm.
4. **Fix** the first group with a real design decision, not a swap to the next fashionable look (cream and serif is where people land after leaving purple; changing only the colour moves a page between "flavours" and leaves the structure).
5. **Re-check** at desktop and phone width. Re-count the tells.

## The tells (author's frequency on 120 AI-built pages)

1. Feature cards with an icon on top in a grid of 3 or 4 (63% of landing pages).
2. One icon set and nothing else, usually Lucide (63%).
3. Default component-library colours with only the main button changed (61%).
4. No font chosen, or Inter (60%).
5. One word of the headline in the accent colour (52%).
6. Headline centered over everything (51%).
7. Small label or pill badge above the headline (51%).
8. Every section fading up on scroll (51%).
9. "AI" icons: lightning bolt, sparkles, brain (47%).
10. Small uppercase labels with wide letter spacing (42%).

Colour: purple main button 13%, orange/coral/red 23%.

Four flavours: purple-gradient SaaS; dark glass with glow; bento grid of uneven icon cards; cream paper with a serif headline, an italic orange word and pill buttons.

Motion habits to question: cards fading up one by one (grid empty on arrival), every card lifting on hover even when not clickable, numbers counting up from 0, headline typing itself, glowing blob behind inputs, slow slide-ins. On a slow phone the text you came for arrives last.

Structure tells from other sources: every section the same height, padding and heading size; same three-part rhythm of heading, paragraph, cards; stock-looking imagery with no real people or places; generic copy ("Wielka przygoda, która…" style superlatives).

## Fix patterns that work

- Replace icon-top cards with plain text rows, numbered lists, a table, or real content (photo, drawing, quote). Cards only where items are really separate objects.
- Choose one typeface pair on purpose and one accent colour with a meaning. Build the palette from the brand's real assets (illustrations, packaging), not from a "warm and friendly" mood.
- Vary section rhythm: one section dense, one with a single large image, one plain text. Change widths and alignment between sections.
- Left-align body copy. Center only where the page family calls for it.
- Remove the label above the headline unless it is the only place the audience is named.
- Motion: one earned moment (hero or demo), nothing else. No fade-up on every block. Respect reduced motion.
- Flat surfaces, few shadows, consistent radius with a reason, real photographs over rendered ones; mark renders honestly.
- Copy: concrete nouns, numbers and names over superlatives. No em dashes (house rule for this user's Polish copy).
- Hierarchy: one primary action per screen (house rule: one CTA only).

## Output format for the user (Polish, concise)

Table: tell | where | verdict (fix / keep / false alarm) | change. Then the order of fixes. Ask before restyling more than the agreed pages.

## Project notes (Wyprawa UTULI)

- Palette in use: paper #FAF8F3, sea tint #E4EDEB, ink #1B2A35, sea #427B83, one orange accent #C2561C. Heading font Young Serif, body Source Sans 3.
- Source of truth for canvas pages: `*.dc.html` in the artifact; static site built by a script into `utuli-web/`. Inline styles get re-serialised by the canvas viewer, so CSS attribute selectors must not depend on exact spacing (match `repeat(5`, not `repeat(5,minmax(...`) and colours should be changed in the markup, not via attribute selectors on hex values.
