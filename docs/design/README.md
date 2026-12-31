# Chef’s Notes: design reference

Read-only web app that shows Cooklang recipes (`.cook` files) from a folder on the server. No sign-in, no editing, no shopping list, no sharing. Built with React and Sass.

The name is written “Chef’s Notes” in the app and `chefs-notes` in code.

## What is here

| Path | Use it for |
|---|---|
| `screens/` | Pictures of every screen. How it must look. |
| `styles/` | The design as Sass. Use these files in the app, start with `main.scss`. |
| `reference-html/` | The same screens as HTML, with the class names from `styles/`. Take structure, texts and labels from here. `main.css` is the compiled Sass. |
| `behaviour.md` | Rules the pictures don’t show: scaling, timers, search, and what is kept after a reload. |
| `icons/` | App icon: `favicon.svg` for the browser tab, PNGs for phones and tablets. |
| `../../test-data/design/` | Sample recipe folder with all cases shown in the pictures. The photos are placeholders. |

If they disagree: `behaviour.md` first, then `screens/`, then `reference-html/`.

## Screens

File name: `<screen>--<desktop or mobile>-<light or dark>.png`. Desktop is 1280 px wide. Mobile is 390 px wide, saved at double size (780 px).

| Screen | Shows |
|---|---|
| `01-home` | Home |
| `02-folder` | Folder |
| `03-folder-with-subfolder` | Folder with a subfolder |
| `04-search-ingredient` | Search, found by ingredient |
| `05-search-tag` | Search, found by tag |
| `06-recipe` | Recipe with sections |
| `07-recipe-no-photo` | Recipe without a photo, with a step photo |
| `08-recipe-changed-servings` | Recipe with changed servings (6 instead of 4) |
| `09-recipe-minimal` | Recipe with little information, no sections |
| `10-cooking` | Cooking mode |
| `11-cooking-timers` | Cooking mode with timers |
| `12-timer-recipe-page` | Timer running after leaving cooking mode |
| `13-timer-done-other-page` | Timer finished while on another page |
| `14-no-results` | No search results |
| `15-empty-folder` | Empty folder |
| `16-file-error` | File with an error |
| `17-folder-unreadable` | Recipe folder can’t be read |

Some pictures are very tall because they show the whole page without scrolling. Crop them before reading details, or read the matching HTML file. In the app, the top bar, the timers and the cooking buttons stay in place and only the content scrolls.

## Use the styles

```sh
npm install sass @fontsource-variable/inter material-symbols
```

```js
import '@fontsource-variable/inter';
import 'material-symbols/rounded.css';
import './styles/main.scss';
```

- **Colours** are CSS variables (`--kn-…`) in `_tokens.scss`. Sizes, radii and type styles are Sass variables in the same file. Don’t add new colours or sizes.
- **Light and dark** follow the system. `<html data-theme="light">` or `data-theme="dark"` overrides it.
- **Mobile and desktop** switch at 760 px. The styles are written for mobile first; use the `desktop` mixin.
- **Icons:** `<span className="icon" aria-hidden="true">search</span>`. Used: add, arrow_back, arrow_forward, check, close, dark_mode, draft, error, folder, folder_off, folder_open, group, light_mode, link, menu_book, pause, play_arrow, remove, restaurant, schedule, search, search_off, skillet, sticky_note_2, timer.
- **App icon:** the open book (`menu_book`). Put the files from `icons/` into `public/` and link them:

  ```html
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  ```

  `icon-192.png` and `icon-512.png` are for a web app manifest.
- The full icon font is about 5 MB. The app has a font with only the icons above, made by `npm run icons`, in place of `material-symbols/rounded.css`.
- **Fonts:** on Windows the app uses Segoe UI, elsewhere Inter. The pictures show Inter.

## Suggested components

| Component | Styles |
|---|---|
| `AppBar` (normal and cooking) | `_app-bar.scss` |
| `SearchField` | `_search.scss` |
| `Breadcrumb` | `_breadcrumb.scss` |
| `CardGrid`, `RecipeCard`, `FolderCard` | `_card.scss`, `_tag.scss` |
| `RecipeHeader` | `_recipe-header.scss` |
| `IngredientList`, `ServingsStepper` | `_ingredients.scss` |
| `StepSection`, `Step`, `Note` | `_steps.scss` |
| `CookingMode`, `CookingProgress`, `CookingNav` | `_cooking.scss` |
| `TimerButton`, `TimerTray` | `_timer.scss` |
| `EmptyState` | `_empty-state.scss` |
| `FileError` | `_file-error.scss` |
| `Button`, `IconButton`, `Icon` | `_button.scss`, `_icon.scss` |

`SearchField` sits in the top bar on desktop and in the page on mobile. Render it only once, for example with `matchMedia('(min-width: 760px)')`.

## Rules

- Keep the `aria-label` texts and the heading levels from `reference-html/`.
- The files use `<button>` for navigation because they come from a prototype. In the app, use real links for cards, breadcrumbs and recipe references, with the same class names.
- Buttons and links are at least 44 px high on mobile. Only times and recipe references inside a step text are smaller.
- Compare your result with the picture in light and dark, on desktop and mobile.
