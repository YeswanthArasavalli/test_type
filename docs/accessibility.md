# Accessibility statement

**Last reviewed:** 2026-12-25  
**Applies to:** TestType — Typing Exam Simulator version 1.0.0

## Our commitment

We want candidates with different abilities, devices, and input methods to be able to practise and review their typing results. The interface targets the **Web Content Accessibility Guidelines (WCAG) 2.2, Level AA** standard. This is a target and an ongoing effort, not a certification of complete conformance.

## What is implemented

- **Keyboard access:** a skip link moves focus to main content; navigation, practice controls, dialogs, filters, and examination setup are operable by keyboard. Focus indicators are visible, and modal dialogs trap focus, close with Escape, and return focus to their trigger.
- **Screen-reader semantics:** landmarks, headings, form labels, button names, status messages, table headers, and native dialog semantics are used. Decorative icons are hidden from assistive technology.
- **Readable text and contrast:** candidate-facing text uses a readable minimum size, and interface colors were adjusted to meet WCAG AA contrast (4.5:1 for normal text, 3:1 for large text). The app can be zoomed with browser zoom.
- **Target sizes:** buttons, checkboxes, and primary controls use at least a 24 × 24 CSS pixel target where the interface permits.
- **Flexible layouts:** pages are checked from 320 pixels to desktop widths without horizontal page overflow. Mobile navigation is keyboard operable and reports its expanded state.
- **Motion and timing:** typing metrics update from user input. Dialog and menu interactions do not rely on drag or pointer-only gestures. Timed sessions expose pause/resume controls where configured.
- **Passage reference:** long passages and examination references are scrollable, focusable regions with accessible names, so keyboard and screen-reader users can read beyond the visible area.
- **Plain-language results:** mistake reports use readable labels and explanations instead of taxonomy codes, and indicators are not conveyed by color alone.
- **Offline and fonts:** fonts are self-hosted and work without third-party requests, reducing failures on restricted networks.

## How accessibility is tested

- **Automated checks:** Playwright runs `@axe-core/playwright` with WCAG 2.0, 2.1, and 2.2 A/AA tags against Dashboard, Typing Practice, Timed Tests, Exam Simulation, Passage Library, Analytics, Training Plan, Custom Passages, AI Passage Lab, Practice History, Settings, active practice, examination setup, and the passage preview dialog. The suite fails on any reported violation.
- **Interaction tests:** automated browser tests cover the skip link, focusable passage reference, keyboard focus containment and Escape handling in dialogs, focus restoration, empty-dashboard guidance, and the delete-all-data confirmation path.
- **Manual checks:** contributors are asked to check new UI with keyboard-only navigation, browser zoom, and a screen reader where available before opening a pull request.

## Known limitations and areas for improvement

- Automated axe checks catch many common issues but cannot verify everything, such as the quality of alternative text, reading order, or the experience of a specific screen reader. A formal audit with assistive-technology users has **not** been completed.
- The typing surface is intentionally text-based and time-sensitive. People who cannot use a physical keyboard may need alternative input or additional time allowances; the app does not currently offer a full switch-access or speech-input mode beyond standard operating-system input.
- Mobile layouts support review and practice, but a virtual keyboard does not reproduce a physical examination keyboard.
- The optional AI Passage Lab depends on the user's chosen external provider, network connectivity, and the provider's browser CORS support; its availability is not guaranteed.
- Very large custom passages and long timed runs rely on scrollable regions; performance and usability with extremely long text have been tested at 120,000 characters at the scoring layer, not exhaustively with every screen reader.
- Browser-specific behavior varies. Chromium-based desktop browsers are the primary target; Firefox has a production-preview smoke check; Safari has not been verified.

## Feedback

If you encounter an accessibility barrier, please open an issue using the bug report template and describe:

- the page or task;
- your assistive technology, browser, and operating system;
- what you expected and what happened;
- whether keyboard-only or zoom was involved.

Do not include real candidate data, examination records, or credentials. For security-sensitive issues, use the process in [SECURITY.md](../SECURITY.md).
