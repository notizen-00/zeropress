---
name: Kampus
description: A public university portal with an institutional reading voice and CMS-owned identity.
colors:
  primary: "#163e35"
  secondary: "#825b13"
  background: "#ffffff"
  foreground: "#192e29"
  muted: "#f2f5f2"
  border: "#ced9d1"
  kampus-gold: "#dec481"
typography:
  display:
    fontFamily: "Georgia, serif"
    fontSize: "clamp(2.5rem, 5vw, 64px)"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Georgia, serif"
    fontSize: "clamp(1.75rem, 3vw, 36px)"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Georgia, serif"
    fontSize: "24px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "16px"
    lineHeight: 1.65
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
  metadata:
    fontFamily: "system-ui, sans-serif"
    fontSize: "13px"
    lineHeight: 1.65
rounded:
  small: "4px"
  medium: "12px"
  large: "16px"
  navigation: "24px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.background}"
    rounded: "{rounded.small}"
    padding: "12px 22px"
    typography: "{typography.body}"
  admission-link:
    backgroundColor: "{colors.kampus-gold}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.small}"
    padding: "12px 20px"
  search-input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.small}"
    padding: "{spacing.sm}"
    typography: "{typography.body}"
  navigation-link:
    textColor: "{colors.foreground}"
    rounded: "{rounded.navigation}"
    padding: "12px 16px"
    typography: "{typography.label}"
  navigation-link-hover:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.primary}"
  announcement-panel:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.small}"
    padding: "32px"
  program-item:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    padding: "24px 0"
  institution-field:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.background}"
    rounded: "{rounded.small}"
    padding: "56px"
---

# Design System: Kampus

## Overview

**Creative North Star: "A university information desk"**

Kampus gives a university a clear public reading surface. White provides the main canvas, deep green establishes the institution, and gold marks useful actions and boundaries. Georgia headings recall university publications; a system sans voice keeps navigation and everyday information familiar.

The visual identity belongs to the institution using the theme. The CMS supplies its name, logo, tagline, menus, photographs, contact information, and published records. Media remains optional: an empty slot collapses rather than introducing an invented campus image. The selected light appearance supports daytime reading on phones and office screens.

**Key Characteristics:**

- Institutional green fields on a white canvas.
- Georgia headings paired with system sans reading and navigation.
- Restrained gold actions and rules.
- Editorial hierarchy with varied columns, lists, and panels.
- CMS-owned identity and optional media.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 1. This record describes the default forest variation in `kampus-theme.ts`, its CSS, and the shared renderer and navigation. It does not redefine the administration interface. The ocean and maroon variations replace the primary color through theme configuration.

## Colors

The palette combines a dark botanical anchor with warm gold accents and pale green neutrals. Frontmatter contains the normative default values; sidecar tonal ramps are derived preview samples, not additional theme colors.

### Primary

- **Institutional Green** (`primary`): the institution field, footer, primary actions, links, and input caret. White is the foreground on the green fields.

### Secondary

- **Text Gold** (`secondary`): small metadata, field borders, admissions borders, and focus outlines on light surfaces. This darker gold carries reading and control roles.
- **Campus Gold** (`kampus-gold`): admission action fills, service and program rules, footer separators, selection, and focus outlines inside the dark fields. Pair filled gold actions with the dark foreground.

### Neutral

- **White** (`background`): the main reading canvas and default card surface.
- **Forest Ink** (`foreground`): body copy, navigation, and text on Campus Gold.
- **Pale Green** (`muted`): the utility bar, announcements, research field, and navigation hover surfaces.
- **Sage Rule** (`border`): masthead, article, list, and container boundaries.

### Named Rules

**The Two Golds Rule.** Text Gold carries small text and control outlines on light surfaces. Campus Gold carries fills and rules; its dark-field focus role follows the institution field and footer.

## Typography

**Display Font:** Georgia, serif.

**Body Font:** system-ui, sans-serif.

**Character:** The serif establishes institutional authority without a downloaded display font. Sans navigation, notice titles, and event titles distinguish practical information from editorial headings.

### Hierarchy

- **Display:** the frontmatter display role serves page and institution headings. The institution heading is limited to 19 characters per line; page titles use 20. On phones the institution heading uses `clamp(2.25rem, 9vw, 3rem)`.
- **Headline:** the fluid headline role serves section headings. It scales from 28px to the configured 36px ceiling.
- **Title:** the configured third-level heading is 24px. Editorial titles vary with hierarchy: the leading news title is 30px, supporting news 22px, programs 26px, and research/archive entries 28px. These are established component sizes rather than interchangeable heading levels.
- **Body:** the reading role uses the frontmatter body size and paragraph leading. Article and introduction copy is capped at 72ch; the institution tagline at 55ch. Its large-screen tagline is 18px and returns to the body size on phones.
- **Label:** navigation uses the label role with normal casing. Notice and event titles are sans, 18px, weight 600, with 1.5 leading. Utility links and metadata use 13px; metadata has tabular numerals.
- **Identity:** the masthead site title is serif, 24px, weight 400, with 1.2 leading; it becomes 20px on phones. The footer site title is 30px.

### Named Rules

**The Reading Voices Rule.** Georgia carries institutional and editorial headings. System sans carries controls, labels, notices, events, and body reading.

## Layout

The configured content width is 1240px and the wide width is 1360px. The main campus container uses the wide width, with 32px inline padding and 48px block padding on larger screens. Masthead and footer align to that wide container. Standard reading content narrows to 72ch, while directory, report, and full-width templates retain the available width.

Spacing uses the frontmatter scale. Repeated campus section breaks are 64px on larger screens and 40px on phones. Panels use 32px, 40px, or 48px padding according to their role; phone panels use 24px. The institution field has 56px padding without media, or a 48px two-column composition when a photo exists. Its optional photo uses a 5:4 crop. No-media content stays in one field without a placeholder image.

Editorial columns express content priority. The newsroom uses a 1.8:1 news/announcements ratio with a 56px gap; within the news list the leading item occupies one column and three rows. Programs use three columns with gold rules. The agenda/admissions pair uses 1.35:1 columns and a 64px gap. Research occupies a pale green field rather than a repeated card grid.

- **Up to 1023px:** enhanced primary navigation becomes a dialog drawer; from 601px to 1023px the newsroom becomes 1.4:1, its news list becomes one column, and programs become two columns.
- **Up to 767px:** the media-bearing institution field and the agenda/admissions pair become one column. The institution photo becomes 16:9 with a 360px height ceiling.
- **Up to 600px:** the main inline padding becomes 16px, all editorial/program columns become one, section spacing tightens, the utility search occupies a full row, and the masthead logo shrinks from a 64px width ceiling to 40px. The institution field uses 32px by 24px padding.

Images fill their available width with an explicit crop: news/programs 4:3, research 16:9, archives 16:10. CMS image content remains responsible for meaningful alternative text.

## Elevation & Depth

The theme uses no shadows. White, pale green, deep green, and thin borders establish depth. The navigation dropdown sits above content with a border and the large radius; the mobile drawer uses a translucent black native dialog backdrop (`#0008`). There are no entrance animations or Kampus motion tokens. Hover and focus changes are immediate; the shared navigation's opt-in Material motion rule is inactive for this theme.

## Shapes

The small radius softens buttons, inputs, the institution field, notice/research panels, and news media. The medium radius defines the enclosing program collection and default data cards. The large radius belongs to navigation dropdowns. Shared navigation links and menu controls retain a distinct rounded 24px shape; they are not the shape of every component. Program items remain square with a gold top rule.

Borders are structural: Sage Rule separates reading rows, while Text Gold outlines fields and admissions. The program and service gold rules identify useful campus pathways without adding an icon to every destination.

## Components

### Buttons

Primary actions use Institutional Green and white, the small radius, 12px by 22px padding, weight 600, and a 48px minimum height. The compact utility search button uses 8px by 16px padding and a 44px minimum height. Hover applies a brightness filter of 0.94; disabled actions use 0.5 opacity and the not-allowed cursor. Focus uses a 3px Text Gold outline with a 4px offset.

The institution admission links use Campus Gold with Forest Ink, 12px by 20px padding, the small radius, weight 600, and a 48px minimum height. Their focus outline uses Campus Gold against the dark field. Breadcrumb actions instead use underlined green text with a transparent background.

### Cards / Containers

Announcements sit in a Pale Green panel with the small radius and 32px padding. Their articles are flat rows with 20px block padding and a bottom rule. Notice/event imagery and excerpts are omitted so dates and titles remain the scan targets.

The program collection has a white background, a Sage Rule outline, the medium radius, and 40px padding. Individual program entries have 24px block padding and a 2px Campus Gold top rule. Research uses a Pale Green field with 48px padding and the small radius. These panel paddings become 24px on phones.

The core data-card primitive remains available: a white surface, Sage Rule border, medium radius, and 24px padding. None of these containers uses a shadow.

### Inputs / Fields

Inputs and selects use white, Forest Ink, a 1px Text Gold border, the small radius, 8px padding, and a 44px minimum height. Their font inherits from the reading voice. The utility search keeps a visible label and a 220px desktop input; on phones the input fills its row. Focus uses the same 3px outline and 4px offset as light-surface actions. There is no Kampus-specific error or disabled field appearance to inherit.

### Navigation

Primary navigation uses native disclosure elements for nested menus. Each branch has a decorative 16px inline SVG chevron with a 1.5px current-color stroke, separated from its label by 8px. The chevron rotates 180 degrees when its disclosure opens; the state change is immediate. This chevron treatment is enabled for non-Material responsive navigation, including Kampus. Links and summaries use the label role, 12px by 16px padding, and a 48px minimum height. Hover uses Pale Green with Institutional Green text. Dropdowns use Pale Green, a Text Gold border, the large radius, 8px padding, and an inline-size constraint based on the viewport.

Enhanced primary navigation opens a native dialog at the responsive boundary. The drawer attaches to the inline end, fills the viewport height, is at most 360px wide, uses white with 24px padding, and presents links as a vertical list. A labeled close button remains inside. The keyboard skip link appears on focus. Utility, service, admission, footer, and social menus remain CMS-assigned locations, with absent menus collapsing.

### Institution Field

The primary field pairs the CMS institution name, tagline, and admissions navigation. A supplied featured image activates the two-column media layout; without one, the green field remains the complete composition. Identity, logo, contact, and imagery are content slots, not theme-owned institutional assets.

## Do's and Don'ts

### Do:

- **Do** keep institution names, logos, photographs, navigation, and contact details owned by the CMS.
- **Do** preserve the two reading voices and the distinction between the two gold roles.
- **Do** use the published record's hierarchy to choose a lead story, flat row, program entry, or muted panel.
- **Do** keep visible labels, keyboard focus, native disclosure behavior, and the responsive dialog navigation.
- **Do** let absent optional media and menus collapse without invented replacements.

### Don't:

- **Don't** import UNEJ identity, photographs, logos, contacts, metrics, or accreditation claims into this general university theme.
- **Don't** turn every information group into an identical card or every control into a pill.
- **Don't** add shadows or entrance motion as the default depth treatment.
- **Don't** treat preview tonal ramps or inactive shared Material motion as shipped Kampus tokens.
