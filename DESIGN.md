# Kavach parent interface design

Next entry-flow specification: the [guided onboarding plan](docs/USER_FLOWS.md#guided-onboarding-plan--8-december-2026),
requested on 8 December 2026, puts introduction, role selection and guided setup
before the main shell. It supersedes this baseline's initial empty-Home/setup
checklist composition for new users. The current shared client implements that walkthrough; browser evidence and
remaining Android device checks are recorded in docs/VERIFICATION.md.

Status: implemented in the browser for review, 26 November 2026. Android's bundled web assets match the browser sources and the debug APK compiles. Native window appearance and physical-device behavior remain unverified.

Android direction: future native screens will use **Kotlin with Jetpack Compose** under decision D-13. This is a documentation decision; Kotlin implementation is deferred. The current shared-asset/WebView build is the prototype reference. Browser and future native Android screens must use the same visual specification through separate implementations.

The [reference research and visual revision](#reference-research-and-visual-revision) below informed the current browser refresh: a featured Home summary, Poppins headings, illustrated Guides and connected setup steps.

## Purpose and direction

A parent should be able to find what needs review, understand a summary and choose a useful next step without learning the underlying technology. The design uses a light neutral canvas, dark slate text, a deep teal featured summary and readable lists. Poppins headings and original illustrations give setup and educational content a more distinct character. Consistent navigation and clear status language carry more weight than decorative dashboard elements.

Keep the Kavach name and shield mark. Use a practical application shell with generous spacing, white review surfaces and modest corner rounding. Give Home one strong focal point. Use pale mint for setup, lavender and sand for guide topics, and original SVG illustrations for pairing and conversation. Apply gentle elevation to featured and actionable guide content. Keep status colours meaningful and avoid oversized promotional headings, glass effects, floating card stacks and animated metrics.

The design supports the teen experience, synthetic demo and parent accounts. Account entry and empty-family states reuse the same tokens, type and illustrations. The design introduces no new monitoring capabilities, remote device telemetry or profile photos.

Account entry uses a mint illustrated panel beside a focused form on desktop; on mobile the brand precedes the form in one column. Keep account creation, sign-in and recovery before the five-destination shell. New accounts show a connection action and setup checklist without example counts. Show a recovery code once, require an explicit saved-code action, and keep passwords and codes out of persistent browser storage. Account/session controls live in Settings. Android's teen session flow retains the shared shell; parent account sign-in is also supported in the existing Android bridge; device acceptance remains pending.

## Parent tasks

| Task | Entry point | Expected outcome |
| --- | --- | --- |
| See what needs attention | Home | Read the review count and open a recent summary |
| Understand a possible concern | Activity | Read its meaning, suggested action and uncertainty |
| Record a review | Summary detail | Mark as reviewed and be able to undo |
| Check participation and sharing | Agreement | See each person's approval, current settings and pause controls |
| Learn how to respond | Guides | Open a short, practical guide or try a synthetic example |
| Connect devices or manage data | Settings | Find pairing, Android setup, export, deletion and disconnect |

These are usability hypotheses for a later parent walkthrough, not findings from completed user research.

## Navigation

Use five primary destinations with the same labels and order on every screen size:

| Label | Existing route ID | Contents |
| --- | --- | --- |
| Home | `overview` | Family status, summaries to review and setup progress |
| Activity | `activity` | Review list, reviewed items and category filters |
| Agreement | `agreement` | Sharing settings, separate approvals and participation controls |
| Guides | `learn` | Parent guides and the entry to “Try a safety check” |
| Settings | `settings` | Connections, Android setup, data controls and pilot information |

“Try a safety check” keeps its existing `lab` route as a secondary destination within Guides. Mark Guides active on that screen and include a visible “Back to Guides” control. Preserve direct access from demo explanations when helpful. In live parent sessions, explain that checks run from the teen's session; do not present an enabled submission action that the API will reject.

On desktop, use a 240px left sidebar with icon-and-label navigation. Show the Activity review count only when it is nonzero; include the count in the accessible name. Put the current role and demo/connected state in a compact sidebar footer. Settings remains the fifth destination, not a detached item with a different mobile position.

Below 768px, use a bottom navigation bar with all five labels visible. Each item has an icon, a label and an active indicator. At larger text sizes allow the bar to grow; do not shrink or truncate its labels. Include bottom safe-area padding and leave enough content space for the bar's rendered height.

The top bar contains the Kavach mark on mobile and the current section on desktop. Connected sessions have no family-space or role-space badges in the top bar. Show a clearly labelled Parent/Teen preview switch only in demo mode. Live roles remain available in the sidebar and contextual setup/settings content. Omit the duplicate notification bell that currently opens the same Activity list.

Navigation moves focus to the main heading. Summary dialogs return focus to the originating row; if that row disappears after filtering, return to the list heading. Android Back closes an open dialog first, returns from the example check to Guides, then returns from a primary destination to Home. Browser history support, if added, must follow the same route hierarchy without intercepting normal browser exit.

## Layout and hierarchy

| Viewport | Layout | Content spacing |
| --- | --- | --- |
| 320–767px | One column, bottom navigation, compact top bar | 16px page padding, 16px section gaps, 20px panel padding |
| 768–1199px | Sidebar and one main column | 24px page padding and section gaps |
| 1200px and wider | Sidebar; Home may use a main list and supporting column | 40px page padding, 24px gaps, maximum content width 1120px |

At wide sizes, divide Home into `minmax(0, 2fr) minmax(280px, 1fr)`. Put the status panel above both columns. Use one column for Activity; keep agreement and settings content in clearly named sections. Switch to one column whenever text enlargement makes the supporting column cramped.

Use one H1 per screen with one short explanatory sentence. Remove repeated eyebrow headings, decorative breadcrumbs on top-level screens and dates without a task-related purpose. Default body text is 16px; supporting text stays readable at 14px. Reading text should usually fit within 65 characters per line.

### Home composition

Display content in this order, which is also its DOM and mobile reading order:

1. Page heading: “Your family at a glance”.
2. One deep teal panel describing the current state, loaded review count and next useful action.
3. “To review” with a count, up to three pending summaries and “View all activity”.
4. Setup checklist while setup remains incomplete or requires a check on the teen's phone.
5. Compact family information: pairing, agreement approvals and Android status provenance.
6. One practical parent guide and the last successful update time.

On wide screens, items 3–4 occupy the main column and items 5–6 the supporting column. Show the loaded review count in the featured panel and beside the list heading. Keep reviewed totals and check counts in Activity where they help explain the list.

The API returns at most the latest 100 retained summaries. Scope list counts to the loaded records. Show “Latest 100 summaries · retained for 7 days” when the response reaches that limit; do not imply a complete seven-day total or invent pagination.

## Visual tokens

Use semantic custom properties so browser and bundled Android content share one system. The shared token set is defined in `web/style.css`.

```css
:root {
  --color-canvas: #F5F7FA;
  --color-surface: #FFFFFF;
  --color-text: #172B3A;
  --color-text-muted: #526170;
  --color-border: #DEE4EB;
  --color-control-border: #7D8B99;

  --color-accent: #0F625B;
  --color-accent-hover: #0B4D47;
  --color-accent-soft: #E9F3F1;
  --color-focus: #2563EB;

  --color-success: #21643C;
  --color-success-soft: #EDF7F0;
  --color-warning: #8A4B0F;
  --color-warning-soft: #FFF5E7;
  --color-danger: #A33036;
  --color-danger-soft: #FFF1F2;
  --color-info: #245D9C;
  --color-info-soft: #EEF5FD;
  --color-neutral-soft: #EEF1F5;
  --color-feature: #123F3C;
  --color-feature-text: #FFFFFF;
  --color-feature-muted: #DDEDE9;
  --color-feature-divider: #527C75;
  --color-setup-surface: #DBEFE9;
  --color-guide-lavender: #EEEAFB;
  --color-guide-sand: #FFF2D6;
  --color-art-mint: #BEDFD4;
  --color-art-violet: #6753A1;
  --color-art-lavender: #DDD5F2;
  --color-art-ochre: #92601D;
  --color-art-sand: #F3DCA8;

  --font-sans: system-ui, -apple-system, BlinkMacSystemFont,
    "Segoe UI", sans-serif;
  --font-heading: "Poppins", var(--font-sans);

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  --radius-control: 8px;
  --radius-panel: 12px;
  --radius-badge: 6px;
  --radius-feature: 16px;
  --shadow-feature: 0 6px 20px rgb(23 43 58 / 8%);
  --shadow-overlay: 0 16px 48px rgb(23 43 58 / 16%);
  --duration-feedback: 140ms;
}
```

Use the accent for primary actions and active navigation. Review panels use a one-pixel neutral border. The featured panel and hovered/focused guide tiles use the gentle feature shadow. Input boundaries and essential control outlines use `--color-control-border`; the lighter panel border is insufficient for identifying an interactive control by itself. Dialogs use the stronger overlay shadow. On the deep teal panel, the focus outline is white for contrast.

Success means a specific confirmed fact, such as “Both approved” or “Reviewed”. Warning means an action or additional context is needed. Danger is for destructive actions and blocking failures. Category icons use neutral colours; a classifier category does not establish urgency or severity. Every status includes text, and any colour treatment must also have a non-colour cue.

The specified muted text has approximately 6.36:1 contrast on white; the accent and white pair has 7.20:1. Status text on its corresponding soft background exceeds 6:1. These palette calculations do not replace checking rendered controls, focus states and text over every actual background.

### Typography

| Role | Size / line height | Weight |
| --- | --- | --- |
| Desktop page heading | 32px / approximately 42px | 600 |
| Mobile page heading | 28px / approximately 36px | 600 |
| Featured review count | 40px / 48px | 700 |
| Section heading | 20px / 28px | 600 |
| Summary title and body | 16px / 24px | 600 for titles, 400 for body |
| Buttons and form labels | 16px / 24px | 600 |
| Navigation and supporting text | 14px / 20px | 500 for navigation, 400 for support |
| Mobile navigation labels | 12px / 16px | 500 |

Use rem units for text and relative line heights. Do not use uppercase paragraphs, tightly tracked small labels, text below 12px or light font weights. Pairing codes may use a system monospace font and tabular numerals; leave them selectable and readable by assistive technology. Poppins Semibold and Bold are served locally as `web/poppins-semibold.ttf` and `web/poppins-bold.ttf`. Their [SIL Open Font License](web/OFL-Poppins.txt) is bundled alongside them. Body text uses the system stack; no font CDN is required.

## Components and interaction

| Component | Specification |
| --- | --- |
| Primary button | Teal fill, white text, 48px minimum height, 16px horizontal padding, one per task group |
| Secondary button | White surface, visible control border, accent text; same size as primary |
| Destructive action | Specific verb and object; use danger fill only in the final confirmation |
| Text link | Underlined within prose; standalone action has a 44px minimum target |
| Navigation item | 48px minimum height; selected background plus leading bar/indicator and `aria-current` |
| Status badge | Short label, 14px text, soft fill; no automatic animation; no pill shape on every label |
| Panel | Named section, 12px radius, neutral border, 24px padding on desktop and 20px on mobile |
| Summary row | Full-width button, neutral icon, title, short summary, labelled status and timestamp; divider between rows |
| Input/select | Persistent label, 48px minimum height, 16px text, control border, helper/error text linked to the field |
| Switch | Explicit sharing label and consequence; keyboard operable, exposed checked state, 44px minimum target |
| Dialog | Up to 640px wide, scrollable content, visible heading and Close button; bounded by the visible viewport |

Keep 8–12px between related controls. Use 20–24px between form fields. Let rows and buttons grow to fit wrapped labels. Retain visible hover, pressed, focus, disabled and pending states. Hover and pressed styles must preserve contrast; focus uses a 3px blue outline with a 3px offset. Avoid scale effects and layout movement.

Each panel has a clear reading order: title, explanation when needed, content, actions. Use section spacing instead of nesting cards inside cards. Do not make a whole card clickable when it contains other interactive controls.

### Activity and summary detail

Start Activity with three review filters: “To review”, “Reviewed” and “All activity”. Default to “To review” when opening the primary destination; retain the selection when closing a detail. Put the category selector below these controls with an explicit “All categories” option. Use a labelled native select on small screens to avoid the current wall of filter chips. Review state and category filters combine without changing the underlying event categories.

An uncertain result appears in “To review” and carries a separate “Needs context” label. Keep status and confidence distinct. Put signal strength and engine information under “About this check”; never turn confidence into a percentage, progress meter or threat score.

Summary detail presents the concern title, generic meaning, suggested next step, parent review action, privacy explanation and optional technical details in that order. Preserve both “Mark as reviewed” and “Move back to review”. Wait for a successful server response before showing a saved review. On failure, keep the previous state and show an inline retry message.

### Agreement and settings

Agreement groups sharing choices before the two separate approval rows. Explain the effect of a policy change beside the settings: “Changing a sharing setting requires approval from both of you again.” Keep pause and withdraw available without hiding them in a menu. Use “Resume checks” only when the family is paused; explain missing approvals if resuming will not yet permit checks.

Place participation controls on Agreement and link to them from Settings. Preserve their existing server behaviour. Confirmation for deletion describes exactly what is deleted, whose sessions are revoked and when an offline Android queue will observe that change. Use “Delete summaries” or “Delete family” on the final button; give the cancel action an equally readable label.

Settings uses four named sections: “Connect devices”, “Android setup”, “Your data” and “About Kavach”. Put the native pilot server address and analysis engine under a development-details disclosure. Keep the teen/parent setup order and one-time code instructions visible. Never hide permission explanations behind technical details.

### Feedback and motion

Show short inline progress text for the active task and prevent duplicate submissions. Keep unrelated navigation available. Reserve space for initial loading content without flashing invented counts. Use a polite status announcement for successful saves; persistent failures stay beside the relevant action. Toasts supplement visible saved state and never carry the only error explanation.

Use the 140ms token for colour and opacity feedback. Respect `prefers-reduced-motion` by removing transitions and animations. Avoid entrance sequences, animated counters, pulsing alerts, parallax and automatic carousel content.

## Status and content language

The status panel uses facts already available to the client. Connection errors must remain visible even if a family is also paused or waiting for approval; preserve those facts in supporting rows rather than replacing them with an “active” badge.

| Condition | Suggested heading or label | Useful action |
| --- | --- | --- |
| Synthetic demo | “You're viewing an example family” | “Set up your family” |
| Not paired | “Connect your family” | “Connect devices” |
| Missing current approvals | “Review your family agreement” | “Review agreement” |
| Both approvals current, unpaused | “Your agreement is approved” | “Review summaries” if any, otherwise “View agreement” |
| Checks paused | “Safety checks are paused” | “View agreement” |
| Latest refresh failed | “We couldn't update your information” | “Try again”, beside the last successful update time |
| Parent cannot observe Android permissions | “Check the teen's phone” | “View Android setup” |
| Native service enabled on this teen device | “Service enabled on this phone” | “View Android setup”; explain that permissions and supported screens still limit capture |
| No summaries received | “No summaries yet” | Show relevant setup guidance |
| No pending concerns among loaded records | “No summaries to review” | “View all activity” |
| Filter returns no records | “No matching summaries” | “Clear filters” |
| Authenticated session rejected | “Reconnect this device” | Explain the session issue; require explicit action before entering demo |

Demo screens also say “Example activity only. No device is being monitored.” A connection failure must not silently switch a live family into demo mode. A successful refresh verifies server data, not monitoring on a remote phone. Show an unknown state when a fact is unavailable.

Use sentence case, direct verbs and specific objects. Say “Possible hurtful messages”, “Personal information request” and “Needs context”. Keep the existing generic category vocabulary and fixed advice. Avoid “Your child is safe”, “Threat eliminated”, “All apps protected”, “Live protection” and “Resolve concern”. The interface cannot establish those claims.

“Reviewed” records a reading action. Say “Summary marked as reviewed”, with “Move back to review” available in detail. Do not equate zero pending summaries with zero risk. Keep the explanation of cloud handling where people choose to enable it, and the private-content boundary where parents read a summary.

## Accessibility and responsive acceptance

These are project acceptance targets, not a claim of audited conformance. Recorded browser checks are in [docs/VERIFICATION.md](docs/VERIFICATION.md).

- Text contrast reaches at least 4.5:1; essential control boundaries and focus indicators reach at least 3:1 against adjacent colours. Check every enabled state, not just the default palette.
- All interactive targets are at least 44 by 44 CSS pixels; primary buttons, fields and navigation are at least 48px tall. Include the full target area around icon buttons and switches.
- At 320, 390, 768, 1024 and 1440 CSS pixels, content has no unintended horizontal scrolling, clipped action labels or fixed elements covering the final control.
- At 200% text enlargement, headings, badges, navigation and actions wrap without losing meaning. At desktop 400% browser zoom, the layout reflows to its narrow form.
- The skip link works, the active destination is announced, form labels persist and keyboard focus follows the task. Visible focus survives save/refresh rendering and is never hidden behind fixed navigation.
- Dialogs contain keyboard focus, make the background inert, support Escape and Android Back, and restore focus. Long content remains scrollable with the mobile keyboard open.
- Errors have readable text associated with the relevant field or action. Use `role="alert"` for blocking failures and polite announcements for saved state; do not announce the entire dashboard on every poll.
- Inline SVG decoration is hidden from assistive technology. Icons used as controls have meaningful accessible names. Category, review and connection states remain understandable without colour.
- Poppins font files and their licence are bundled locally. SVG illustrations are inline. The Node static allowlist and native WebView allowlist explicitly include the fonts; no third-party asset request is required.

## Browser and existing WebView implementation sequence

1. Add semantic tokens and the readable type scale in `web/style.css`. Apply them to the existing controls and check contrast and text wrapping.
2. Update the shell in `web/app.js`: five consistent primary destinations, demo-only preview switch, Guides ownership of `lab`, and matching Back/focus behaviour. Update navigation checks with these changes.
3. Recompose Home around the review list and factual status. Preserve setup steps and explicitly unknown Android status.
4. Implement the Activity filter combination, summary-detail states, Agreement grouping and Settings disclosures. Keep API categories, authorisation and consent semantics intact.
5. Verify keyboard use, errors, empty states, paused/stale information, separate approvals and review/undo. Inspect both roles and both demo/live modes across the acceptance widths.
6. Sync web assets, build with the installed compatible Gradle 8, then use the device checklist. Update screenshots and the verification record with observed results.

Changes to app colours also need the HTML theme colour, web manifest colours and Android window/WebView colours checked together. If new assets become necessary, coordinate the native allowlist and sync process explicitly.

For the later parent walkthrough, ask participants to find a pending summary, explain its limits, mark and undo a review, find sharing approval and locate pause. Record completion, wrong turns and unclear wording before claiming that the redesign is easier to use.

## Reference research and visual revision

Research date: 26 November 2026. Firecrawl retrieved official pages, branding profiles, image references and screenshots from five related products. Desktop captures are 1440px wide. The full-page captures use a 1000px viewport height; the focused Bark app capture uses 1600px. Sources and extracted profiles are saved in [sources.json](docs/design-references/sources.json).

The evidence is public marketing pages and the product previews they display. It does not establish the complete design of signed-in dashboards, mobile layouts or motion behaviour. The observations below come from inspected screenshot regions and extracted branding; recommendations for Kavach are design judgments, not measured usability results.

### What makes the references distinctive

| Reference | Observed visual practice | Application to Kavach |
| --- | --- | --- |
| [Qustodio](https://www.qustodio.com/en/) · [capture](docs/design-references/qustodio.png) | Its green identity sits alongside a strong violet action colour. The hero combines typography, pale organic shapes and a product preview. Preview screens give the status banner much more contrast than the list below. | Make the current family state a distinct featured component. Use a strong brand surface, then quieter white summary rows. Keep any illustrations clear of the review controls. |
| [Google Family Link](https://families.google/familylink/) · [capture](docs/design-references/family-link.png) | Large family photography alternates with white space and phone previews. Enlarged white control panels sit in front of softer surrounding UI, creating clear depth and focus. | Give the summary detail and current task a clear foreground. Use a human visual touch in setup and Guides while keeping the everyday review flow compact. |
| [Bark](https://www.bark.us/) and [Android app page](https://www.bark.us/bark-app-android/) · [homepage capture](docs/design-references/bark.png) · [app capture](docs/design-references/bark-app.png) | Bold headings use a saturated blue accent. The app preview has an immediately visible review banner above individual family cards. A large photograph gives the homepage a human subject. | Give the review count a stronger typographic role and pair it with one explicit review action. A parent should identify the next task before reading supporting panels. |
| [Canopy](https://canopy.us/) · [capture](docs/design-references/canopy.png) | Deep purple type contrasts with pale lavender and cyan surfaces. A family cutout and a raised product preview share an asymmetrical composition. Rounded controls soften the strong colour. | Introduce a deliberate relationship between dark brand colour, pale supporting backgrounds and white content. Use a compact illustration in an educational or setup panel. |
| [FamilyWall](https://www.familywall.com/en/index.html) · [capture](docs/design-references/familywall.png) | Strong rounded headings, illustrated avatars and colourful product previews make the page recognisable. Feature tiles have different pastel surfaces, with small white interface examples inside them. | Differentiate Guides and setup from the review list through illustration, topic colour and composition. Retain the same navigation labels and interaction patterns. |

### Extracted values and their limits

These are values reported by Firecrawl's branding extraction for the captured pages, not manually verified values for every component. They are references rather than replacement Kavach tokens.

| Site | Reported fonts | Reported colour roles |
| --- | --- | --- |
| Qustodio | Poppins | Green `#35A777`; violet secondary/action colour `#5C5CFF` |
| Family Link | Google Sans headings; Google Sans Text body | Blue `#1A73E8`; dark text `#202124` |
| Bark homepage | Moderat headings; Helvetica Neue body | Blue `#1942D8`; dark text `#1A1A24` |
| Bark app page | Moderat headings; Inter body | Blue `#1942D8`; dark text `#1E1E1E` |
| Canopy | Poppins | Violet `#635DE5`; deep purple secondary `#211D52` |
| FamilyWall | Poppins headings; Inter body | Blue `#4784EC`; dark text `#19171C` |

The branded heading faces are one reason the references feel more individual than Kavach's earlier system-font-only treatment. Their marketing headings are often much larger than an application needs. Preserve Kavach's readable 16px body text and compact navigation. Bark's extracted 12px body field is not a suitable application type target. Google Sans and Moderat are observations, not supplied font assets or permission to redistribute them.

### Issue addressed by the refresh

The initial browser revision gave the status panel, review list, family information and Guides similar white surfaces, thin borders and modest headings. Its hierarchy depended on placement. The visual refresh gives the main task more emphasis through a deep teal summary, distinct headings and varied setup/guide surfaces. The five destinations and review/consent behaviour remain consistent.

### Consolidated design practices

1. **Give the main task a focal point.** Combine family state, the loaded review count and one next action in a compact featured panel. Make the count visibly larger than supporting metadata. Qustodio's contrasting status treatment and Bark's review banner demonstrate this hierarchy.
2. **Build a relationship between surfaces.** Use a deep brand surface for the featured panel, white for review content and pale tints for educational or setup sections. Canopy and FamilyWall show how contrast between regions creates interest without filling every element with saturated colour.
3. **Introduce a more recognisable heading style.** Use locally bundled Poppins 600/700 alongside system body text. The original font files and licence are included with the browser and Android assets. Page headings and the featured count use Poppins; forms and long summaries retain system text.
4. **Use human imagery where it helps explain the task.** The references use photography, illustrations or avatars to connect the interface to family life. For Kavach, small original SVG illustrations of conversation, pairing and shared agreement fit setup and Guides. They should not imply real family profiles or add personal data.
5. **Use elevation to express foreground.** Family Link's promoted control panels and the raised previews in the other references separate the current subject from its background. Allow one gentle elevation level for the featured panel or an actionable guide tile, while ordinary list rows use spacing and dividers.
6. **Vary component composition.** Present setup as connected steps, concerns as readable rows and Guides as illustrated topic tiles. Repeating the same bordered panel for every purpose makes the whole interface look administrative.
7. **Keep the actionable content close.** The references often put a concrete product example beside the claim or feature description. Kavach can put a short suggested next step inside summary detail and a clear continuation control beside setup progress. Preserve concise labels and factual status language.

### Applied Kavach treatment

The browser now uses these treatments. Navigation, roles, sharing boundaries, uncertainty labels and accessibility targets continue to apply.

| Element | Applied treatment | Constraint |
| --- | --- | --- |
| Home featured panel | Deep teal surface; white heading; a prominent loaded review count; one high-contrast action | Keep demo, paused and connection states explicit. A teal brand surface must not imply that monitoring is active. |
| Review list | White surface, generous row spacing, clear titles and compact status labels | Readability remains the priority; retain neutral category icons and a separate “Needs context” label. |
| Setup | Pale mint grouping, connected steps and a small pairing illustration | Show only confirmed steps as complete. Remote Android permissions remain unknown. |
| Guides | Pale lavender or warm sand topic tiles with larger original duotone illustrations | Topic colours are educational decoration, not risk scores. |
| Family information | A quieter grouped section with clear dividers | Supporting facts remain readable and do not compete with the next action. |
| Heading and count | Locally bundled Poppins; 32px desktop / 28px mobile page headings and 40px review count | These are Kavach values, not measurements from the references. Check wrapping at 320px and 200% text. |
| Hover and save feedback | Brief border/background change; gentle guide-tile elevation; clear inline saved state | Kavach uses 140ms feedback and reduced-motion support. This timing is a product choice, not a measurement from the references. |

Additional tokens used by the refresh:

```css
/* Also defined in web/style.css and the main token block above. */
--color-feature: #123F3C;
--color-feature-text: #FFFFFF;
--color-setup-surface: #DBEFE9;
--color-guide-lavender: #EEEAFB;
--color-guide-sand: #FFF2D6;
--shadow-feature: 0 6px 20px rgb(23 43 58 / 8%);
--radius-feature: 16px;
```

Use the existing dark text on the pale surfaces. Keep warning, error and approval colours tied to their established meanings. The implemented treatment uses solid backgrounds; broad gradients and floating overlapping content are unnecessary for the review workflow.

### Image references

These source assets illustrate the observed techniques. They are research references, not assets installed in Kavach.

| Asset | Observed role |
| --- | --- |
| [Qustodio hero composition](https://www.qustodio.com/wp-content/themes/Divi-child/assets/src/img/blocks/sections/homepage-hero/hero-image--en.png?ver=4.51.0) | Product UI mixed with human cutouts and supporting shapes |
| [Family Link app preview](https://www.gstatic.com/marketing-cms/assets/images/9d/26/ed0561504aadab03c9d5c99a063d/scene1bg1.webp) | Grouped rounded controls inside a phone presentation |
| [Bark Android app image](https://d12jofbmgge65s.cloudfront.net/wp-content/uploads/2026/05/bark-app-android-800x800-1.webp) | Parent-facing product presentation; see the inspected app-page capture for context |
| [Canopy hero image](https://canopy.us/wp-content/uploads/2026/01/New-Hero-Desktop-Image-3-1398x1536.png) | Human cutout with a raised filtering preview |
| [FamilyWall dashboard preview](https://www.familywall.com/static-Family/v2/img/demo/dash.webp?v=jane2) | Colour-coded content within a white application frame |

### Scope and verification

Transfer hierarchy, colour relationships and human tone. The reference sites also contain promotional claims, review counts, location tools and monitoring features that are outside Kavach's current product scope. They do not justify adding new capabilities or making stronger safety claims.

The treatment covers Home, connected setup steps, all three Guides and conversation panels. Browser checks verify the locally loaded fonts, responsive screens, target sizes, enlarged text, modal keyboard behaviour, review persistence and live paired flows. Captures are in `docs/screenshots/`; observed results are recorded in [docs/VERIFICATION.md](docs/VERIFICATION.md). Shared assets are synced to Android, with explicit font paths in the native allowlist. Native chrome and device verification remain separate from browser review.

### Exact summary times — 8 December 2026

Activity rows display the full check date, time and viewer timezone. Summary
detail repeats it under Checked at using a semantic `time` element. Missing or
invalid values display Time unavailable. About this check explains that the
recorded time is summary creation and that offline uploads can arrive later
than screen activity. Preserve wrapping at 320px and enlarged text.

### Android system bars and camera cutouts — 8 December 2026

The existing Android client reserves native system-bar and display-cutout
insets around its content. Paint the top reserved area solid black and use
light status icons. Content starts below that area; do not cover it with the
web header or dialogs. Reserve the navigation-bar area too and keep dark
navigation icons on the light bottom background. Keyboard bottom insets are
handled by the native container rather than a fixed CSS status-bar height.
This maintains the current Java client; the Compose direction is unchanged.

### Scrolling break reminders — 8 December 2026

Agreement and guided approval include a separate Scrolling break reminders
switch. Explain the ten-minute sustained-scrolling threshold, teen-phone
scope and generic parent sharing beside it. Changing it resets both approvals.
Activity adds Long scrolling session as a category; the summary is Possible
prolonged scrolling, with low confidence/Needs context and a supportive break
suggestion. Do not display an addiction score or app history.
