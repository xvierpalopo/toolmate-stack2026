# ToolMate PWA — UI/UX, Onboarding & Motion Handoff (Batch 1 / Session 2)

## Scope & Isolation
- Design System: ToolMate Flat V3 (`#F6F6F6` canvas, `#FFFFFF` cards, `#302421` cocoa text, `#E63E32` primary, `#FEECEB` blush tint, `#E6E1DE` border, `#15803D` / `#F0FDF4` verified green, Plus Jakarta Sans & Inter, `max-w-[430px]` light-only PWA frame).
- Zero new npm dependencies added (`package.json` untouched). All motion uses pure CSS `@keyframes`/transitions, inline SVG, and React Pointer Events, prioritizing GPU properties (`transform`, `opacity`, `stroke-dashoffset`).
- Full reduced-motion parity under both `@media (prefers-reduced-motion: reduce)` and `.reduce-motion-mode`.
- Worktree isolation respected: `components/DemoAppProvider.tsx`, `app/api/`, `lib/`, `supabase/`, `eval/`, `package.json`, `docs/HANDOFF.md`, `design/`, `video-demo/Voice/`, and `app/layout.tsx` were not modified.

## New Components
1. `components/onboardingStorage.ts` — React 19 `useSyncExternalStore` hook for SSR-safe `localStorage` flags and `resetOnboardingAndTour()`.
2. `components/OnboardingModal.tsx` — 2-step first-time welcome flow (Step 1: Grok orbit ring + `HandyMascot` + Runmo 3-slide value carousel + "Start Instant Demo" & "Sign In / Register"; Step 2: Depok pilot area pills `Kukusan`, `Margonda`, `Beji`, `Pondok Cina` + disabled `Greater Jabodetabek · Coming Soon` badge + Runmo 280ms spring UU PDP Address Masking pre-permission card + opt-in `navigator.geolocation.getCurrentPosition` with graceful fallback; always-reachable top-right "Skip").
3. `components/GuidedTourCoachmark.tsx` — 3-step Home guided tour with Revolut spotlight, `#E63E32` SVG `stroke-dashoffset` border sweep, vertical text crossfade, and "Next" / "Done" / "Skip Tour" controls.
4. `components/EscrowLockBadge.tsx` — Flat V3 2D SVG padlock animation (`#lock-shackle` + `#lock-body`) adapted from Aave 3D Lock spec.
5. `components/TriageLoadingCard.tsx` — Uber conveyor 3-shape loader with cycling status copy (`min-h-[40px]`), supporting `full` and `compact` variants.
6. `components/FloatingBottomSheet.tsx` — Plasma Duo floating `rounded-[28px]` bottom sheet with solid scrim (`bg-[#302421]/45`, no blur), spring rise, staggered slots, and crisp exit transition.
7. `components/IssueHighlightGuide.tsx` — LEGO flat 2D SVG label illustration with FLIP `#E63E32` highlight frame synced to rotating hint copy.
8. `components/QuickStatusMorphPills.tsx` — Moods faster pills FLIP morph expand/collapse quick feedback check-in card.
9. `components/SwipeToConfirm.tsx` — CRED Pointer-Events swipe track + accessible direct tap fallback + floating top status pill + `CredConfirmationView` (coin flip, SVG checkmark draw, expanding halo, staggered receipt metadata).

## Modified Files
- `app/globals.css` — Added GPU `@keyframes`, utility classes, `.tm-tactile`, and reduced-motion fallbacks.
- `components/AppShell.tsx` — Mounted `<OnboardingModal />` and `<GuidedTourCoachmark />`.
- `components/FloatingHandyFAB.tsx` — Added `data-tour="handy-fab"` and `.tm-tactile`.
- `components/LocationPickerModal.tsx` — Upgraded sheet container to Plasma Duo floating sheet style.
- `components/HandyQuickChatSheet.tsx` — Upgraded sheet container to Plasma Duo floating sheet style.
- `app/home/page.tsx` — Added `data-tour="scan-cta"`, `data-tour="verified-pros"`, and `.tm-tactile`.
- `app/scan/page.tsx` — Integrated `IssueHighlightGuide`, `TriageLoadingCard` (`full`), and `FloatingBottomSheet`.
- `app/diagnosis/page.tsx` — Added compact `EscrowLockBadge` in On-site Inspection card and `.tm-tactile`.
- `app/technicians/page.tsx` — Upgraded category tabs to Airbnb tactile pills (`#FEECEB`/`#E63E32`), staggered `--i * 45ms` card reveal, and compact `TriageLoadingCard` sync indicator.
- `app/checkout/page.tsx` — Added compact `EscrowLockBadge`, upgraded Step 2 sheet to `FloatingBottomSheet`, and integrated `SwipeToConfirm` + `CredConfirmationView`.
- `app/bookings/complete/page.tsx` — Integrated `SwipeToConfirm` (release payment), `QuickStatusMorphPills`, and `FloatingBottomSheet` (Completion Help).
- `app/profile/page.tsx` — Added "Replay Welcome & Tour" button resetting both `localStorage` flags and routing to `/home`.

## Storage Keys & Tour Attributes
- `localStorage` keys:
  - `toolmate_onboarding_done` (`"true"` once completed or skipped)
  - `toolmate_tour_done` (`"true"` once completed or skipped)
- `data-tour` attributes:
  - `data-tour="scan-cta"` on `app/home/page.tsx` (Scan Issue Photo button)
  - `data-tour="verified-pros"` on `app/home/page.tsx` (Services / Verified Local Pros section)
  - `data-tour="handy-fab"` on `components/FloatingHandyFAB.tsx` (Ask Handy floating button)

## Motion Spec Mapping (All 11 Specs)
| # | Motion Spec | Target in ToolMate | Implementation |
|---|---|---|---|
| 1 | Grok Bot Splash Orbit & Micro-Expressions | `components/OnboardingModal.tsx` (Step 1) | 6 flat SVG mini-bots orbiting `120s linear` CW with CCW upright counter-rotation and prime-interval blink/glance keyframes (`3.7s`–`6.4s`). |
| 2 | Runmo Intro Value Prop Carousel | `components/OnboardingModal.tsx` (Step 1) | Native CSS Scroll Snap 3-slide carousel + `IntersectionObserver` + 450ms static ambient tint opacity crossfade + pinned dots & CTA. |
| 3 | Runmo Enable Notifications Nudge | `components/OnboardingModal.tsx` (Step 2) | 280ms delayed spring banner (`tm-nudge-spring`) inside light `#F6F6F6` preview card for UU PDP Address Masking & GPS pre-permission. |
| 4 | Revolut Feature Buttons Coachmark Border Pulse | `components/GuidedTourCoachmark.tsx` (`app/home/page.tsx`) | Dimmed spotlight backdrop + 850ms `#E63E32` SVG `stroke-dashoffset` border sweep + 280ms vertical text crossfade (`tm-tour-text-in`). |
| 5 | Uber Loading Animation | `components/TriageLoadingCard.tsx` (`app/scan/page.tsx`, `app/technicians/page.tsx`) | 3-element `#E63E32`/`#302421` 1600ms conveyor loop + cycling status copy in `min-h-[40px]`; compact inline variant for slot sync. |
| 6 | Plasma Duo Floating Bottom Sheet | `components/FloatingBottomSheet.tsx` (`/checkout`, `/scan`, `/bookings/complete`, `LocationPickerModal`, `HandyQuickChatSheet`) | Solid `#302421/45` scrim (no blur), floating `rounded-[28px]` card, 460ms spring rise, staggered slots, 260ms exit. |
| 7 | Airbnb Tactile Tab Button | `app/technicians/page.tsx` | `active:scale-95` tactile category pills (`#FEECEB`/`#E63E32` active), staggered `--i * 45ms` card reveal, no artificial skeleton delay. |
| 8 | Moods Faster Pills Morph Expand | `components/QuickStatusMorphPills.tsx` (`app/bookings/complete/page.tsx`) | FLIP (`getBoundingClientRect` + `transform`) expand into contextual feedback card, dimmed/shrunk siblings, fast collapse. |
| 9 | LEGO Package Address Highlight | `components/IssueHighlightGuide.tsx` (`app/scan/page.tsx`) | Flat 2D SVG label card + GPU `translate3d`/`scale` `#E63E32` highlight frame gliding every 2400ms synced with rotating textarea placeholder. |
| 10 | Aave 3D Lock (2D Flat Adaptation) | `components/EscrowLockBadge.tsx` (`OnboardingModal` Slide 3, `/diagnosis`, `/checkout`) | Flat 2D SVG padlock (`#lock-shackle` + `#lock-body`) 8000ms CSS keyframe unlock, hold, slam, and squash-rebound. |
| 11 | CRED Swipe to Pay | `components/SwipeToConfirm.tsx` (`app/checkout/page.tsx`, `app/bookings/complete/page.tsx`) | Pointer Events drag track with `scaleX` `#E63E32` fill, elastic snap-back `<90%`, floating top status pill, coin flip, SVG checkmark draw, halo, and tap fallback. |

## Verification
- `npx next typegen && npx tsc --noEmit`: passed (0 errors).
- `npm run lint`: passed (0 errors; only pre-existing `@next/next/no-img-element` warnings on existing `<img>` tags).
- `git status --short`: verified only allowed UI files were created/modified.
