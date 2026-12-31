# Releasing

A GitHub Release publishes the Docker image to
[`patrickamsler/chefs-notes`](https://hub.docker.com/r/patrickamsler/chefs-notes). Nothing else
does.

| Git tag | Image tags |
|---|---|
| `v1.0.0` | `1.0.0`, `1.0`, `latest` |
| `v1.1.0-rc.1` (prerelease) | `1.1.0-rc.1` |

`latest` and `1.0` follow the release published last, so versions should only go upwards.

## One-time setup

Repeat this when the token expires.

1. On [Docker Hub](https://app.docker.com/settings/personal-access-tokens), as `patrickamsler`,
   create a personal access token with **Read & Write** permission.
2. Store it as a secret of the GitHub repo. The command asks for the token, so it doesn't end up
   in the shell history:

   ```sh
   gh secret set DOCKERHUB_TOKEN
   ```

The first release creates the Docker Hub repository. Check afterwards that it is public, and fill
in its description by hand.

## Create a release

1. Check that `main` has everything and that its last `Check` run passed.
2. Create the release, with notes generated from the pull requests:

   ```sh
   gh release create v1.0.0 --target main --generate-notes
   ```

   For a prerelease, the tag needs a suffix:

   ```sh
   gh release create v1.1.0-rc.1 --target main --generate-notes --prerelease
   ```

   Or in the browser: **Releases → Draft a new release**, enter the new tag, choose `main`, click
   **Generate release notes**, tick **Set as a pre-release** if it is one, and publish.
3. Follow the `Release` workflow:

   ```sh
   gh run list --workflow release.yml --limit 1
   gh run watch <run id>
   ```

If the workflow fails, nothing was pushed unless the last step had already started. After a
temporary fault or a missing token, run it again with `gh run rerun <run id> --failed`. If the
code or the tag is wrong, fix it and create a release with a new version.

## Check the result

1. The three platforms are listed:

   ```sh
   docker buildx imagetools inspect patrickamsler/chefs-notes:1.0.0
   ```

2. The published image works on this machine. Run this in the repo:

   ```sh
   npm run test:image -- patrickamsler/chefs-notes:1.0.0
   ```

3. On the Pi, update as [`installation.md`](installation.md#update) describes and open the app. CI
   tests 32-bit ARM only under emulation, so this is the one check on real hardware.

## Roll back

Run an earlier exact version in place of the current one:

```sh
docker rm -f chefs-notes
docker run -d --name chefs-notes --restart unless-stopped \
  -p 3000:3000 -v ~/recipes:/recipes:ro patrickamsler/chefs-notes:1.0.0
```

`latest` still points to the faulty version. To correct it for everyone, publish a fixed version
with a higher number.
