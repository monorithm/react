# @monorithm/react

The React package of the Monorithm Experience Language. It gives the components of the language on Base UI, styled with the tokens of the language through Tailwind 4.

The package has the components of the language. New components come with each version. A test examines each clause of the contract of each component.

| Group | Components |
| --- | --- |
| Actions | `Button`, `IconButton`, `Chip` and `ChipGroup`, `SegmentedControl`, `ActionBar` |
| Forms | `Form` and `FormSection`, `TextField`, `MoneyField`, `PhoneField`, `AddressField`, `Select`, `Combobox`, `MultiCombobox`, `LocalePicker`, `DatePicker`, `DateRangePicker`, `Checkbox`, `RadioGroup` and `Radio`, `OptionGroup`, `Switch`, `Slider`, `Stepper`, `CodeEntry`, `Composer` |
| Status and data | `ProgressBar`, `Meter`, `Spinner`, `Skeleton`, `Alert`, `AlertStack`, `Avatar`, `AvatarGroup`, `AvatarButton`, `IdentityLine`, `Card` and its parts, `Badge`, `EmptyState`, `List` and `ListRow`, `KeyValueList`, `Timeline`, `DeadlineNotice`, `Accordion`, `DataTable` |
| Navigation | `Tabs`, `TabBar`, `Breadcrumb`, `Steps`, `Pagination`, `AppBar`, `Sidebar`, `NavigationRail`, `AppShell` |
| Overlays | `Menu`, `CommandMenu`, `Popover`, `Tooltip`, `Dialog`, `BottomSheet`, `NotificationList`, `ToastProvider` and `useToast` |
| Text | `Text`, `Heading`, `TextLink` |
| Moments | `FeedbackProvider`, `MomentProvider`, `useMoment` |
| Screen readers | `AnnouncerProvider` and `useAnnounce`: a status message for a screen reader |

Some parts have their own entry point, thus an app loads only the parts that it uses:

| Entry point | Contents |
| --- | --- |
| `@monorithm/react/icons` | The icons of the language, for example `IconClose`. An icon has the size of the text and its color. The prop `title` gives an accessible name |
| `@monorithm/react/charts` | `Chart`: lines, areas, bars, and stacked bars, with a table of the same values. `ChartShare`: the parts of one total. `ChartSparkline`: a small line with no axis |
| `@monorithm/react/rich-text` | `Prose` shows a rich text. The functions `parseProse`, `cleanProse`, `writeProse`, and `proseLength` read, clean, and write one |
| `@monorithm/react/rich-text-editor` | `RichTextEditor`, on Lexical |
| `@monorithm/react/media` | `ImageFrame`, `Gallery`, `VideoPlayer`, `FeedVideo` and `VideoFeed`, `AudioPlayer`, `AudioRecorder`, `FileUpload`, `DocumentRow` and `DocumentList`, `DocumentViewer` |
| `@monorithm/react/preroute` | No components. An app with a router imports it one time, before the router starts: see step 7 below |

The editor is the only part that needs Lexical. Install these packages if you use it: `lexical`, `@lexical/code`, `@lexical/history`, `@lexical/list`, `@lexical/markdown`, `@lexical/rich-text`, and `@lexical/selection`.

## Use the package

The package is on GitHub Packages, not on npm. GitHub Packages asks for a token, also for a public package.

1. On GitHub, make a personal access token (classic) with the scope `read:packages`. Put it in the environment variable `GITHUB_TOKEN`. Do not put the token in a file.
2. Tell your package manager where the scope `@monorithm` is. For npm and pnpm, add these lines to `.npmrc`:

```ini
@monorithm:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

For Yarn 4, add these lines to `.yarnrc.yml`:

```yaml
npmScopes:
  monorithm:
    npmRegistryServer: "https://npm.pkg.github.com"
    npmAuthToken: "${GITHUB_TOKEN}"
```

3. Install `@monorithm/react`, `react`, `react-dom`, and `tailwindcss` 4. The fonts of the language are Inter, and JetBrains Mono for code. The package does not contain them: load them in your app, or the fonts of the system apply.

   Set `lang` on the `html` element, and on each part in a different language: it selects the letter spacing, the line height, and the font of the script. Arabic, Hebrew, Chinese, Japanese, and Korean have no italic form: there, `em` and `i` stay upright and have the weight 500. Thus do not use the class `italic` in these languages. In a text with a class for a bold weight, for example `font-semibold`, `em` and `i` keep this weight. If other CSS makes a text bold, give `font-weight: inherit` to its `em` and `i`. If your CSS changes the look of `em` or `i`, give `font-style: inherit` and `font-weight: inherit` to the parts with `lang` in it. An overlay gets the language of the place that opens it. When only the value of a field is in a different language, give `lang` to the field and not to an element around it: to a `TextField`, to an option of a `Select` or of a `Combobox`, or to a format of an `AddressField`. The label and the error then keep the language of the page. For a small language that has no rule, also write the script in the tag, for example `ghe-Deva`. For a script that is not Latin, Cyrillic, or Greek, also load its Noto Sans font, for example Noto Sans Arabic, Noto Sans Hebrew, or Noto Sans JP.
4. In the CSS of the app, import Tailwind, the theme, the tokens, and the geometry of the components. Let Tailwind scan the package:

```css
@import "tailwindcss";
@import "@monorithm/react/theme.css";
@import "@monorithm/react/tokens.css";
@import "@monorithm/react/components.css";
@source "../node_modules/@monorithm/react/dist";
```

5. Give the page the ground, the font, and the text color of the language. `antialiased` keeps the text thin on macOS:

```html
<body class="bg-mono-bg font-mono-text text-mono-body text-mono-fg antialiased">
```

   The text follows the text size that the user sets in the browser, because its sizes are in `rem`. Do not set a font size on the `html` element.

   For a phone, add this element to the `head`. The page then goes to the edges of the screen, and the keyboard makes it smaller. Thus the button at the bottom of a sheet stays above the keyboard:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
```

6. Use a component. Put one `FeedbackProvider` at the root of the app: it plays the haptics and the sounds of the moments. The haptics are on, and the sound is off until you set `sound` to `alerts` or `all`. An app that has its own feedback uses `MomentProvider` in its place:

```tsx
import { Button, FeedbackProvider, Switch } from '@monorithm/react'

<FeedbackProvider sound="alerts" onMoment={(e) => console.log(e.moment, e.variant)}>
  <Switch label="Alerts" help="Get a message for each new order" />
  <Button variant="primary">Save</Button>
</FeedbackProvider>
```

7. If the app has a router, the package must start before it: the Back button closes an open `BottomSheet`, and the router must not get this step. Import `@monorithm/react/preroute` in the first line of the file that starts the app in the browser. With Next.js 15.3 or later, this file is `instrumentation-client.ts`, next to the folder `app`. If your app does not have this file, make it. With React Router or TanStack Router, the file is usually `main.tsx`:

```tsx
import '@monorithm/react/preroute'
import { createBrowserRouter } from 'react-router'
```

   Chrome and the browsers with its engine need this import. If the router starts first there, a guard asks the user one time more when a sheet closes. In Next.js and React Router, a button that closes a sheet then does not open a page that loads for more than 500 ms. `FeedbackProvider` at the root is not always sufficient: with `cacheComponents`, the router of Next.js starts before it.

The build has one file for each module. A module that uses a hook or a handler starts with `'use client'`, thus a server component of React can import the package. The helpers with no state, for example `formatMinor` and `dataTableView`, and the icons also run on the server.

`formatRecentTime` gives the time of an event as a text: "5 minutes ago" or "Yesterday" for less than 7 days, and then the date. A value with only a day, for example `2026-11-15`, gives "Today" and no hours. The browser writes the text in the language, the calendar, and the time zone of the user. The text is correct only at the time `now`, thus a page that stays open makes its texts again each minute:

```tsx
const [now, setNow] = useState(timeOfTheRequest) // the first render has the same text as the server
useEffect(() => {
  const read = () => setNow(Date.now())
  read()
  const timer = setInterval(read, 60_000)
  document.addEventListener('visibilitychange', read) // a timer stops while the device sleeps
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', read)
  }
}, [])

const time = formatRecentTime(event.dateTime, { now, locale, timeZone })
```

The user can select rows of a `DataTable` when the app gives `bulkActions`, or `selectable` when it has no actions. In a wide window, each row has a checkbox. The checkbox in the header selects the page, and Shift with a press selects a range. On a phone, the Select button or a long press on a row starts the selection. After a press on Select, the button shows Done while no row is selected, and Done ends the selection. While rows are selected, Clear selection ends it. The table keeps the selection itself, or the app keeps it:

```tsx
const [selected, setSelected] = useState<readonly string[]>([]) // the keys from rowId

<DataTable
  label="Orders"
  rows={orders}
  rowId={(order) => order.id}
  columns={columns}
  empty={{ title: 'Your orders show here' }}
  selected={selected}
  onSelectedChange={setSelected}
  bulkActions={[{ label: 'Export selected', onSelect: (ids) => exportOrders(ids) }]}
/>
```

On a phone, a bar with the count and the actions stays at the top of the window while rows are selected. In an `AppShell`, it stays below the app bar. When your app has a different bar there, give its height as `topInset`: the bar with the count then stays below it. In a box that scrolls, the bar stays at the top of the box. In a box that only cuts its content, for example a section of an `Accordion`, the bar goes away with the first rows.

The axes of the language: `data-theme` (`dark`, `light`) and `data-density` (`pointer`, `touch`) on an element apply to the elements in it. With no attribute, the system setting applies. `data-motion="reduced"` stops the motion, as the reduced-motion setting of the system does.

Two options of the system need no attribute. With the option for more contrast, the text and the lines get stronger colors. With a contrast theme of Windows, the components use the colors of that theme.

The utility `mono-grid` gives a page the columns of the language: 4 on a phone, 8 from 768 px, and 12 from 1024 px. Give each part its columns with Tailwind, for example `col-span-4 mono-desktop:col-span-3`.

From a window width of 768 px, a `BottomSheet` is next to the content and does not cover it. `AppShell` and the toasts leave its space free. In a page with no `AppShell`, put `pe-[var(--bottom-sheet-side,0px)]` on the element that contains the content.

A photo can move from a card to the page that the card opens. Give the two images the same `transitionName`, then start a view transition. A router with view transitions can also start it:

```tsx
<ImageFrame alt={name} ratio="square" src={small} transitionName={id} />     // on the card
<ImageFrame alt={name} src={large} thumbnail={small} transitionName={id} />  // on the page

if (document.startViewTransition) document.startViewTransition(() => flushSync(() => setOpen(id)))
else setOpen(id)
```

In an `AppShell`, a change of the page is a fade through: the old content goes out, then the new content comes in. The bars do not move. To show it, change the page with `changePage`:

```tsx
import { AppShell, changePage } from '@monorithm/react'

<AppShell
  label="Main"
  groups={groups}
  current={page}
  onSelect={(value, event) => {
    event.preventDefault()
    changePage(() => setPage(value))
  }}
>
  {content}
</AppShell>
```

Load the data of the new page first: the change must be complete when the function returns. The motion does not wait for a promise. `changePage` returns before the page changes, thus a scroll to the top of the new page belongs in the function. A photo with a `transitionName` moves at the same time. In a browser that does not have the motion, the page changes immediately.

`changePage` starts a view transition with the type `mono-page`. A router that has types for its view transitions can also start it, for example with the option `viewTransition: { types: ['mono-page'] }`. React can start it from version 19.3:

```tsx
import { addTransitionType, startTransition, ViewTransition } from 'react'

const openPage = (value: string) =>
  startTransition(() => {
    addTransitionType('mono-page')
    setPage(value)
  })

<ViewTransition default={{ 'mono-page': 'auto', default: 'none' }}>
  <AppShell label="Main" groups={groups} current={page}>
    {content}
  </AppShell>
</ViewTransition>
```

Each other view transition of your app, for example for a card or for the theme, stays as it is: the shell has no effect on it.

The motion shows between the bars, and it covers the parts of your app that are fixed above the content. Give such a part a `view-transition-name`, for example a chat button, and it stays above the motion. A part that also covers a bar, for example a message at the bottom of a phone, must be a popover of the browser (`popover="manual"`). While a dialog, a menu, or a popover is open, the page changes with no motion.

An element in a bar, or around the shell, can have a `view-transition-name` for your other view transitions. It has no effect during this motion. There is one limit when a router starts the change: if an element around the shell has a name, the old content goes away at once. Only `changePage` gives the full motion before the first `AppShell` of your app shows, and in a browser that has no `document.activeViewTransition`.

The text of the `AppBar`, the `Sidebar`, the `NavigationRail`, and the `TabBar` stops at 130 % when a user makes the text larger. The content continues to grow.

## How the package gets the language

The language is the dev dependency `@monorithm/design`, at one exact version. Until `@monorithm/design` is on npm, the dependency is a tag of `github.com/monorithm/design`, for example `github:monorithm/design#tag=v0.2.0`. `yarn.lock` keeps the checksum of the package.

| Step | Command | Result |
| --- | --- | --- |
| Change the version | `yarn up "@monorithm/design@github:monorithm/design#tag=v<version>"` | Installs the language of that version |
| Emit | `yarn emit` | Writes `src/tokens/` and `src/icons/` from `ir/<version>/` of the package: the CSS custom properties, the Tailwind theme, the geometry of the contracts, and the typed values |
| Drift check | `yarn check` | Stops with an error if a file of the IR does not match its checksum in the manifest. Also stops if a generated file differs from the output of the emitter |

Do not edit a file in `src/tokens/`. Change the language source in `monorithm/design`, tag a version, then change the version here and emit again.

## The versions

Each merge to `main` can publish a version. The types of its commits give the version ([Conventional Commits](https://www.conventionalcommits.org/)):

| Commit | Version |
| --- | --- |
| `fix: ...` | A patch version, for example 0.1.0 to 0.1.1 |
| `feat: ...` | A minor version, for example 0.1.0 to 0.2.0 |
| `feat!: ...`, or `BREAKING CHANGE:` in the text | A minor version until 1.0.0, then a major version |
| `build`, `ci`, `docs`, `refactor`, `test` | No version |

The changelog is on the page [Releases](https://github.com/monorithm/react/releases), and in `CHANGELOG.md` of the package. The subject of a commit becomes a line of the changelog, thus write it for the user of the package. The name of the component is the scope, for example `fix(combobox): keep a value that is not in the options`.

The version in `package.json` stays 0.0.0. The job Release of the CI sets the version in the package only. Its tools and its rules are in `.github/release/`.

## The layout of the source

| Folder | Contents |
| --- | --- |
| `src/components/` | One folder for each component |
| `src/contexts/` | The contexts from outside one component, and their providers, for example `MomentProvider`. The context of one component stays in its folder |
| `src/icons/` | The icons. The emitter writes `index.ts` and `grid.ts`. Do not edit these two files |
| `src/hooks/` | The hooks that many components use, for example `useMoment` |
| `src/lib/` | The helpers and the types that many components use |
| `src/tokens/` | The generated tokens. Do not edit them |

The file names are in kebab-case. A component folder has these files:

| File | Contents |
| --- | --- |
| `<component>.tsx` | The component |
| `<component>.variants.ts` | The look: the Tailwind classes of the variants, the sizes, and the states |
| `<component>.<part>.tsx` | A part of the component, for example `radio-group.radio.tsx` or `radio-group.context.ts` |
| `<component>.test.tsx` | The tests in jsdom |
| `index.ts` | The exports of the folder |

A relative import starts with `./` or `../`, for example `./button.spinner` or `../button/button.variants`. A path that goes up two folders or more is absolute, for example `@monorithm/react/lib/cx`. The paths of `tsconfig.json` resolve the absolute imports.

## The tests

`yarn test` runs two kinds of tests. `yarn test:unit` and `yarn test:browser` run one kind. After `yarn build`, `yarn test:server` examines the build as a React server sees it. Each test name starts with the id of a clause of the contract, for example `switch/keyboard`.

- In jsdom: the role, the name, the keyboard, the target, the moment, the disabled state, and an axe audit.
- In the Chrome of the computer: the sizes of each density, the right-to-left layout, and the focus ring. Also the colors of each theme, the states, and the motion. These tests compile the real CSS with Tailwind and measure the rendered components.

## The playground

`yarn playground` starts a page for each component, with its variants and its states. The switches at the top change the theme, the density, the direction, and the motion. The bar at the bottom shows the moments.

## The text

All text is in ASD-STE100 Simplified Technical English.

## License

Copyright 2026 Harnicode. The Apache License, Version 2.0 applies to this repository (`LICENSE`). Harnicode is the owner of the name Monorithm, the Monorithm icon, and the related branding (`NOTICE`).
