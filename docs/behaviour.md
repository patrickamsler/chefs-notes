# How the app behaves

The agreed behaviour. If the code does something else, check whether it is a bug.

## Servings and amounts

- The − and + buttons change the servings one at a time, from 1 to 24. All amounts change with them: in the list, below each step and in cooking mode.
- The list always says how many servings the recipe was written for. After a change, “Reset” goes back to that. Cooking mode then shows both: “6 servings (written for 4)”.
- Without servings in the file, the buttons multiply the recipe instead: ×1 to ×8.
- Amounts from 20 g or 20 ml are rounded to the nearest 5. Other measured amounts, such as tbsp, use ¼, ⅓, ½, ⅔ and ¾, or one decimal place if none of these fits.
- Countable things (eggs, cloves, slices, bunches) are rounded to quarters, never finer and never below ¼: 1 clove for 4 becomes 1¼ for 5.
- Ranges scale at both ends: 2–3 tbsp becomes 4–6 tbsp.
- Units are never converted: 1000 g stays 1000 g.
- Amounts written with = in the file, such as `{=1%pinch}`, never change. The list marks them “fixed”.
- Amounts in words and ingredients without an amount stay as they are.
- Cooking times and timers don’t change with the servings.
- Each recipe keeps its own servings.

## Cooking mode

- “Start cooking” always begins at step 1.
- If the recipe has sections, the section is the heading and steps are counted within it, as on the recipe page. The bar at the top covers the whole recipe, with a wider gap between sections.
- A note in the file appears together with the step before it.
- Closing, or “Finish” on the last step, returns to the recipe page.

## Timers

- Tapping a time in a step starts a timer. This works only in cooking mode.
- A range starts with the shorter time: 8–10 minutes starts at 8:00.
- Several timers can run at once. Tapping the same time again adds another one.
- Timers keep running when you change step, leave cooking mode or open another page.
- Tapping a timer opens cooking mode at its step.
- A finished timer turns red, plays a sound once on whatever page is open, and stays until you remove it.

## Folders and search

- Folders come first, then recipes in alphabetical order. A folder’s count includes its subfolders.
- Search updates as you type and covers all folders. It looks at titles, descriptions, tags and ingredients.
- If an ingredient matches, the card shows the first match. A matching tag is highlighted and always visible.
- Cards show up to three tags, then “+2” for the rest.

## Sync with git

Not built yet, see [#40](https://github.com/patrickamsler/chefs-notes/issues/40).

- The sync button shows only if the recipe folder is a git repository with a git server and the app may write to it. Cooking mode doesn’t have it.
- There is also no button if the recipe folder is only part of a larger repository, or if the repository uses Git LFS or submodules. The server log says why.
- One click does everything: it saves the changes made in the recipe folder as a commit, gets the changes from the git server and sends yours. Files that `.gitignore` excludes are left out.
- Syncing only happens on a click, never by itself.
- A dot on the button means changes are waiting, in the recipe folder or on the git server. The app checks this when it opens and every 5 minutes. The check changes no files and shows no message if it fails.
- While a sync runs, the icon turns and can’t be clicked. A click in another browser at the same moment joins the running sync.
- Afterwards “Recipes synced” shows for 4 seconds, or “Already up to date” if there was nothing to do. The open page shows the new recipes at once. Other browsers follow at their next check, without a message.
- If it fails, “Sync failed” and the reason stay until you close the message or try again. The dot stays too.
- The reasons are: “The git server can’t be reached.”, “The git server didn’t accept the sign-in.”, “The git server didn’t accept the changes.”, “The recipe folder can’t be changed.”, “A merge or rebase in the recipe folder isn’t finished.”, “The recipe folder changed during the sync.” and “Something went wrong. The server log has the details.”
- A failed sync changes no file and sends nothing. The one exception is a file edited in the last moment of a sync: the edit is kept, but the earlier changes may already be sent.
- Changes to different parts of a recipe are combined. If git can’t do that, the sync stops, no file is changed and “Sync stopped” lists the files.
- A recipe open in cooking mode stays as it is until you leave cooking mode. The message waits until then too.
- Messages sit above the timers and never cover them.
- After a reload, a running sync goes on and still shows its result. A message that was already showing is gone.

## Recipe file

- Without a title in the file, the file name is used.
- A web address in “source” becomes a link with the site’s name. Other text is shown as text.
- An ingredient that points to another recipe opens it from the step text. In cooking mode it isn’t a link.

## After a reload

- Servings, timers and the choice of light or dark are kept in this browser.
- A running timer goes on during the reload. If it ended in the meantime, it shows as done. A paused timer stays paused.
- Until someone chooses light or dark, the app follows the system.

## Navigation

- Mobile: pages other than home and search show a back arrow instead of logo and name. It goes to the parent folder.
- Mobile: the search field is the first element of home, folder and search pages and scrolls away. Recipe pages have no search field.
- Desktop: the search field is in the top bar and always visible, except in cooking mode and when the recipe folder can’t be read.
- Opening another page scrolls to the top and clears the search.
- The button at the right of the top bar switches between light and dark.

## Step photos

`Teriyaki Salmon Bowl.2.jpg` belongs to step 2 of the whole recipe, counted across sections, even though the page shows that step as step 1 of its section.

## Notes for building

- Measured units are mg, g, kg, ml, cl, dl, l, tsp, tbsp, cup, oz, fl oz, lb, TL and EL. An amount with any other unit, or without a unit, is countable.
- Quarters are rounded to the nearest one, and a tie goes up: 1.125 becomes 1¼. At the original servings, amounts stay as written in the file.
- Store the servings per recipe path, and timers with their end time (or the time left if paused), in `localStorage`. Don’t store a ticking value.
- Browsers may block sound until the user has tapped something. Starting a timer counts, but after a reload the sound can stay silent until the next tap. The red timer must therefore work without it.
