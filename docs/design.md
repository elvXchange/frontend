# ELVXCHANGE workspace design

## Staff workspace

Authenticated Admin, Auction Manager, Accounts and Backend Operations pages use
`src/styles/staff-workspace.css`, scoped to `.staff-workspace` in the application
shell. The wrapper includes dialogs, so their presentation follows the staff
workspace without changing buyer or public screens. Keep every staff selector
inside this scope; do not change global theme rules to style a staff page.

The current `elvxchange_live_auctions_workspace.html` supplies the staff reference:
a 60px forest header, 1440px maximum content width, 32px desktop / 16px mobile
gutters, 22–24px headings, white 12px panels, thin dividers and compact pill tabs.
Reuse the existing local Inter and JetBrains Mono fonts. Preserve mobile card
layouts for auction and user lists, and scroll wide vehicle/operations tables
within their panels. Controls keep 44px touch targets on phones.

Apply the appearance to existing components and controls. Bid history,
participants and terms remain tabs. Preserve existing metric labels and
calculations: closed vehicles with bids do not imply sales, and highest bids
total is not total sale value. The prototype's sample records and extra controls
are not application features. Role permissions, navigation, requests, validation,
attachments and confirmation behavior remain owned by the existing components.

## Buyer workspace

The buyer Live Auctions page is the first implementation. Use the HTML reference in this directory for visual comparisons and the tokens in `src/styles/buyer-live.css` when adopting this design on another page.

## Palette

| Role                                | Token              | Colour            |
| ----------------------------------- | ------------------ | ----------------- |
| Navigation and primary actions      | forest             | #0E3B2E           |
| Primary hover                       | forest-hover       | #144D3D           |
| Active controls and countdowns      | emerald            | #1F8E61           |
| Wordmark X and live dot             | bright             | #28B479           |
| Selected badge fill and border      | sage / sage-border | #EDF4F0 / #D2E3DA |
| Page and toolbar                    | canvas / subbar    | #F7F9F8 / #F4F7F5 |
| Panel and row dividers              | line               | #E2EAE6           |
| Row hover                           | hover              | #F4F8F6           |
| Titles and values                   | ink                | #0F241D           |
| Secondary text and decorative hints | muted / subtle     | #5C7269 / #7D9189 |

## Type and layout

Use locally served Inter with system sans-serif fallback. Use JetBrains Mono with monospace fallback for clocks and countdowns. Use tabular digits for changing values. Page titles use 30px semibold on desktop and 26px on mobile. Body and data use 13�14px. Use 11px tracked uppercase for column labels and 12px for secondary values.

Center the workspace within 1400px, with 32px desktop gutters and 16px on phones. Follow the 64px forest navigation with a 40px breadcrumb and connection strip. Group tasks in white panels with 1px hairlines and 8�10px corners. Use 16�24px internal spacing. Keep filters together above results, allow wrapping, and scroll wide tables within the panel.

## Controls and states

Use forest for entry actions, sage pills for selection and status, and visible labels alongside icons. Group mutually exclusive views in a segmented switch. Use native button, select and disclosure semantics, visible keyboard focus and text status alongside colour. Show actual socket status, loading, filtered empty, and request failure states. Keep countdowns readable without motion and respect reduced-motion preferences for any new animation.

Tables place event identity first and action last. Cards group the same data into identity, location, inventory and closing time above a full-width entry action. Both presentations share data and navigation.

## Live auction detail

Use the same forest navigation, breadcrumb and locally served type as the live list. Group the auction identity, copyable ID, countdown and metadata above the participation limits on a white panel with a 3px green top edge. Use tabular numerals for prices and monospace for countdowns.

Keep vehicle status tabs above quick filters. Present image, vehicle identity, timing, price, bid status and action in that order. On narrow screens, wrap filters and scroll the table inside its panel. Use a right-edge dialog for inspection and quick bids, and centered dialogs for terms, gallery and final confirmation. Give each dialog a keyboard-accessible close control.
