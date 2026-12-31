# Development

You need Node.js 24 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:5173. The app shows the sample recipes in `test-data/design`; set
`RECIPES_DIR` to use your own. The API runs on port 3000; set `PORT` to use another one. An
interactive description of the API is at http://localhost:5173/api/docs.

[`architecture.md`](architecture.md) describes how the app is built, and
[`releasing.md`](releasing.md) how to publish a new version.

## Checks

To run the checks:

```sh
npm test
npm run typecheck
npx playwright install --only-shell chromium   # once
npm run test:e2e
```

To check a built Docker image, optionally for another platform:

```sh
docker build --platform linux/arm/v7 -t chefs-notes:test .
npm run test:image -- chefs-notes:test linux/arm/v7
```
