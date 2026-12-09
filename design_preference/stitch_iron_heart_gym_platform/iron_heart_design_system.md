---
name: "IRON HEART Athletic System"
description: "A high-contrast, charcoal-and-crimson athletic design system with bold condensed typography and royal indigo-violet accents for IRON HEART Gym."
---

## Overview

IRON HEART is a performance-driven strength and conditioning club built for serious lifters and everyday athletes. The visual language pairs deep matte charcoal surfaces with warm off-white typography, decisive deep-red primary actions, and royal indigo-violet accents for membership tiers, and live capacity indicators. The aesthetic is disciplined, athletic, and high-contrast—using crisp tonal surface layering, tabular numerals for pricing and schedules, and unmistakable keyboard focus states across public and member screens.

## Colors

The palette is dark-first by design: matte charcoal surfaces eliminate glare in low-light gym environments while keeping warm white copy legible. Deep crimson (`primary`) is reserved strictly for primary calls to action and critical status alerts. Royal indigo (`secondary`) and deep violet (`tertiary`) distinguish membership tiers, active bookings, and operational metrics. Semantic status tokens (`success`, `warning`, `error`) communicate booking confirmations, pending checkouts, expired memberships, and full capacity states—always paired with an icon and explicit label.

```yaml
colors:
  primary: "#B91C1C"
  on-primary: "#FFFFFF"
  primary-container: "#7F1D1D"
  on-primary-container: "#FEE2E2"
  secondary: "#4B41E1"
  on-secondary: "#FFFFFF"
  secondary-container: "#2E268A"
  on-secondary-container: "#E2DFFF"
  tertiary: "#732EE4"
  on-tertiary: "#FFFFFF"
  tertiary-container: "#43188A"
  on-tertiary-container: "#EADDFF"
  background: "#121317"
  on-background: "#F5F2EB"
  surface: "#121317"
  surface-dim: "#0D0E12"
  surface-bright: "#2A2C34"
  surface-container-lowest: "#0D0E12"
  surface-container-low: "#1A1B20"
  surface-container: "#212329"
  surface-container-high: "#2B2D35"
  surface-container-highest: "#363842"
  on-surface: "#F5F2EB"
  on-surface-variant: "#C7C2B8"
  outline: "#5E606B"
  outline-variant: "#33353F"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#14532D"
  on-success-container: "#DCFCE7"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#451A03"
  on-warning-container: "#FEF3C7"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#450A0A"
  on-error-container: "#FEE2E2"
  focus-ring: "#8582FF"
  scrim: "#000000"
```

## Typography

**Barlow Condensed** drives all display and section headings with tight, athletic proportions and uppercase discipline where appropriate. **Commissioner** handles all interface copy, tables, and form controls with high legibility at small mobile sizes. **Source Code Pro** is used for OTP verification codes, member IDs, and tabular timestamps.

```yaml
typography:
  display-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 64px
    fontWeight: 800
    lineHeight: 68px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 36px
    letterSpacing: -0.25px
  display-md:
    fontFamily: "Barlow Condensed"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.25px
  display-md-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: 0px
  headline-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Barlow Condensed"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: 0.25px
  headline-sm:
    fontFamily: "Barlow Condensed"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0.25px
  title-lg:
    fontFamily: "Commissioner"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.25px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.5px
```

## Layout & Spacing

The public landing page uses a 12-column grid within a `1280px` max-width container (`24px` page margins on desktop, `16px` on mobile). The mobile-first member portal uses a single-column `390px` layout with `16px` horizontal padding and a persistent bottom navigation bar (`64px` height). All spacing follows a strict `4px` base step.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on tonal surface stepping (`surface` -> `surface-container-low` -> `surface-container` -> `surface-container-high`) paired with crisp `1px` `outline-variant` borders rather than heavy drop shadows. Overlays and modals use `scrim` at 75% opacity. Every interactive control—buttons, links, inputs, tabs, and table rows—must display a `2px` solid `focus-ring` outline with a `2px` offset on `:focus-visible` so keyboard navigation is always unmistakable.

## Shapes

Corners are purposeful and architectural: tight `4px` (`sm`) on data badges and inputs, `8px` (`DEFAULT`) on buttons and compact cards, `12px` (`md`) on feature panels and modals, and `9999px` (`full`) reserved for status pills and avatars.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and immediate. Button and focus state transitions settle in `120ms`, while drawers and modals decelerate over `220ms`. Only `transform`, `opacity`, `background-color`, `border-color`, and `box-shadow` animate, honoring `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is direct, athletic, and free of hype. Use title case for condensed display headings and sentence case for body copy, form labels, and table headers. Buttons name concrete outcomes ("Join IRON HEART", "Book 6:00 AM Slot", "Renew Membership", "Publish Announcement"). Currency is always formatted in Indian Rupees with comma grouping (`₹799`, `₹2,899`, `₹4,299`, `₹5,999`). Time slots use 12-hour format with AM/PM (`06:00 AM – 07:00 AM`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
