# Styling

Each component's styles are a CSS Module next to it: `app-bar.tsx`, `app-bar.module.scss`.
`web/src/styles` holds the shared global styles.

## Rules

- Use the colours of `_theme.scss` and the sizes of `_tokens.scss`. Don't add new ones.
- Write styles for mobile first. The `desktop` mixin applies from 760 px.
- Buttons and links are at least 44 px high on mobile. Only times and recipe references inside a
  step text are smaller.
- Check a change in light and dark, on mobile and desktop.

## Class names

In a module:

- A block has its full name, in camel case: `styles.appBar`.
- Elements and modifiers leave out the block, also in camel case: the logo of the app bar is
  `styles.logo`, its recipe title is `styles.recipeTitle`. A bad line of a file error is
  `styles.bad`, added to `styles.line`.
- If two blocks in one module need the same name, the smaller block keeps its name as a prefix,
  such as `styles.stepperButton`.
- `button`, `icon-button`, `icon`, `card`, `tag` and `tag-list` are global:
  `` className={`card ${styles.recipeCard}`} ``. A module reaches them with `:global(.icon)`.
- A module never uses the class names of another module. To look different inside another
  component, a component takes a prop and has a variant in its own module.

## Icons

`web/src/components/shared/icon-names.ts` lists all icons. After a change there, `npm run icons`
makes the icon font again. It needs HarfBuzz (`brew install harfbuzz`).
