# Pomodoro App

![Pomodoro screenshot](./public/assets/screenshot.png)

A responsive, accessible Pomodoro timer built with React and TypeScript. Switch between focus sessions and breaks, customize their durations, and personalize the interface with different fonts and accent colors.

This project is a solution to the [Pomodoro app challenge on Frontend Mentor](https://www.frontendmentor.io/challenges/pomodoro-app-KBFnycJ6G).

## Links

- [Live site](https://yehudahason.github.io/Pomodoro-app/)
- [Source code](https://github.com/yehudahason/Pomodoro-app)
- [Frontend Mentor challenge](https://www.frontendmentor.io/challenges/pomodoro-app-KBFnycJ6G)

## Features

- Three timer modes: Pomodoro, short break, and long break.
- Default session durations of 25, 5, and 15 minutes.
- Customizable durations from 1 to 60 minutes.
- Start, pause, resume, reset, and restart controls.
- Circular SVG progress indicator.
- Three font options: Kumbh Sans, Roboto Slab, and Space Mono.
- Three accent colors: red, cyan, and purple.
- Responsive layouts based on the supplied Figma design.
- Settings are applied together; closing the dialog discards unapplied changes.

## Accessibility

The app uses native HTML controls and semantic landmarks to support keyboard and assistive technology navigation.

- Visible keyboard focus indicators and accessible control names.
- Selected timer mode exposed with `aria-pressed`.
- Native radio groups for font and color preferences.
- A native modal dialog with focus containment, Escape dismissal, and focus restoration.
- Polite screen reader announcements for timer state changes, remaining-minute milestones, and the final 30 and 10 seconds without announcing every countdown tick. The exact remaining time is always available in the timer element.
- Associated duration labels, input constraints, and validation messages.
- High contrast mode styles and automated checks that resolve key component color declarations and verify their contrast ratios.

### Keyboard controls

| Key                        | Action                                             |
| -------------------------- | -------------------------------------------------- |
| Tab / Shift + Tab          | Navigate between interactive controls              |
| Enter / Space              | Activate a focused button                          |
| Arrow keys                 | Adjust a number input or select a radio option     |
| Escape                     | Close the settings dialog without applying changes |
| Escape on the timer button | Reset the current timer                            |

Automated tests cover accessible semantics and application-level focus behavior. Native keyboard containment, actual screen reader announcements, and rendered high contrast behavior should also be verified in a real browser.

## Built with

- React 19
- TypeScript
- Vite
- React Router
- CSS custom properties, Flexbox, Grid, and container-relative units
- SVG
- Vitest, React Testing Library, and jsdom

## Timer architecture

The countdown is managed by the `useCountdown` hook. Instead of subtracting one second on every interval callback, it calculates the remaining time from a deadline. This allows the timer to catch up when browser scheduling delays a tick or a background tab is throttled.

Separate React contexts expose timer state (`useTimer`) and preferences/layout state (`useTheme`). Stable callback and context value identities prevent countdown ticks from rerendering preference-only consumers such as the layout and settings dialog. The settings dialog maintains draft values separately until the user selects **Apply**.

## Getting started

### Prerequisites

- Node.js 24 recommended
- npm

### Installation

```bash
git clone https://github.com/yehudahason/Pomodoro-app.git
cd Pomodoro-app
npm ci
```

### Development

```bash
npm run dev
```

Open [http://localhost:5173/Pomodoro-app/](http://localhost:5173/Pomodoro-app/) in your browser.

### Production build

```bash
npm run build
npm run preview
```

The production build is generated in `dist/`.

## Testing

The project includes 52 automated tests across three test files:

| Test suite           | Coverage                                                                                                                     |  Tests |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -----: |
| `pomodoro.test.tsx`  | Timer controls, settings, validation, accessible semantics, focus behavior, context render isolation, contrast selector coverage, and public asset links |     28 |
| `countdown.test.tsx` | Timer accuracy, deadlines, pause/resume, cleanup, and time formatting                                                        |     15 |
| `contrast.test.ts`   | Parsed component color declarations, theme variants, hover states, and contrast ratios |      9 |
| **Total**            |                                                                                                                              | **52** |

Run all tests:

```bash
npm run test:run
```

Watch mode:

```bash
npm test
```

Interactive test interface:

```bash
npm run test:ui
```

## Project structure

```text
public/
├── assets/                  # Icons, images, and project preview
└── 404.html                 # GitHub Pages SPA fallback
src/
├── components/
│   ├── Timer.tsx            # Countdown display and controls
│   ├── SettingModal.tsx     # Accessible settings dialog
│   └── Footer.tsx           # Author attribution
├── pages/                   # Home and fallback routes
├── types/                   # Shared TypeScript types
├── utils/
│   ├── assetUrl.ts          # Deployment-aware public asset paths
│   └── script.ts            # Countdown hook and time formatting
├── __tests__/               # Automated regression tests
├── ThemeProvider.tsx        # Shared app state
├── Layout.tsx               # Page layout and mode controls
├── App.tsx                  # Routing
└── style.css                # Responsive styles and design tokens
```

## Deployment

The project is configured for GitHub Pages using the `/Pomodoro-app/` base path.

To build and publish the application to the repository's `gh-pages` branch:

```bash
npm run deploy
```

In the repository's **Settings → Pages**, configure GitHub Pages to deploy from the root of the `gh-pages` branch.

The supplied premium Figma design files are intentionally excluded from version control. Do not publish them.

## Author

**Yehuda Hason**

- [GitHub](https://github.com/yehudahason)
- [Frontend Mentor](https://www.frontendmentor.io/profile/yehudahason)

## AI collaboration

ChatGPT/Codex was used to review accessibility, refine the layout against Figma measurements, and expand the automated regression tests while preserving the existing application functionality.
