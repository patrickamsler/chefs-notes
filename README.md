# Chef's Notes

A read-only web app for browsing and cooking from a directory of
[Cooklang](https://cooklang.org) recipes (`.cook` files).

<p>
  <img src="docs/images/recipe-page.png" height="420" alt="A recipe page with its photo, ingredients and steps" />
  <img src="docs/images/cooking-mode.png" height="420" alt="Cooking mode on a phone, with a timer running" />
</p>

It supports these parts of Cooklang:

- **Ingredients and cookware**: listed on the recipe page, with equal ingredients added up.
- **Timers**: tap a time in cooking mode to start one. Several can run at once.
- **Servings**: amounts scale with the servings you choose.
- **Sections and notes**: long recipes stay split into their parts.
- **References to other recipes**: shown as links.
- **Metadata**: title, description, tags, servings, times and source.
- **Photos**: of the recipe and of single steps, stored next to the `.cook` file.

You can browse your folders, search by title, description, tag or ingredient, and follow a recipe
step by step in cooking mode. Menus, shopping lists and pantry files are not supported.

My personal Cooklang recipes are at
[patrickamsler/recipes](https://github.com/patrickamsler/recipes).

## Quick start

You need Node.js 24 or newer.

```sh
git clone https://github.com/patrickamsler/chefs-notes.git
cd chefs-notes
npm install
npm run dev
```

Open http://localhost:5173. The app shows a set of sample recipes.

## Documentation

- [Installation](docs/installation.md): run the app with your own recipes, with or without Docker
- [Development](docs/development.md): settings for the dev mode, and the checks
- [Architecture](docs/architecture.md): how the app is built
- [Releasing](docs/releasing.md): how to publish a new version
