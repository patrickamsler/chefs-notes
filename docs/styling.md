# Styling

Each component's styles are a CSS Module next to it: `app-bar.tsx`, `app-bar.module.scss`.
`web/src/styles` holds the shared global styles. They started as a copy of `docs/design/styles` and
are the ones to change.

## Class names

`docs/design/reference-html` uses global names such as `app-bar__logo`. In a module:

- A block keeps its name, in camel case: `app-bar` is `styles.appBar`.
- Elements and modifiers drop the block, also in camel case: `app-bar__logo` is `styles.logo`,
  `app-bar__recipe-title` is `styles.recipeTitle`, `file-error__line--bad` is `styles.bad`,
  added to `styles.line`.
- If two blocks in one module need the same name, the smaller block keeps its name as a prefix,
  such as `styles.stepperButton`.
- `button`, `icon-button`, `icon`, `card`, `tag` and `tag-list` are global and stay as they are:
  `` className={`card ${styles.recipeCard}`} ``. A module reaches them with `:global(.icon)`.
- A module never uses the class names of another module. To look different inside another
  component, a component takes a prop and has a variant in its own module.

## Icons

`web/src/icon-names.ts` lists all icons. After a change there, `npm run icons` makes the icon font
again. It needs HarfBuzz (`brew install harfbuzz`).
