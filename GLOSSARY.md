# Chef's Notes

A read-only app for browsing and cooking from a personal collection of recipes written in Cooklang.

## Language

**Recipe**:
One dish or preparation, written as a single `.cook` file.
_Avoid_: Document, note (a Note is something else in Cooklang)

**Recipe directory**:
The one directory that holds the whole collection.
_Avoid_: Library, root folder, recipe folder

**Folder**:
A directory inside the Recipe directory that holds at least one Recipe, directly or in any folder below it.
_Avoid_: Category, collection

**Empty folder**:
A directory with no Recipe in it or anywhere below it, even if it holds other files. It is not part of the collection.

**Faulty recipe**:
A Recipe whose file can't be read reliably enough to cook from. It stays in the collection and shows its error in place of its content.
_Avoid_: Broken file, invalid recipe

**Recipe reference**:
An ingredient of one Recipe that is itself another Recipe in the collection.
_Avoid_: Sub-recipe, linked recipe

**Ingredient list**:
The ingredients of a Recipe, grouped by section, with equal ones added up.
_Avoid_: Shopping list

### Servings

**Written servings**:
The number of servings that a Recipe's file gives. It may give none.

**Chosen servings**:
The number of servings someone wants to cook, kept per Recipe in the browser. For a Recipe without Written servings, it is how many times to make it.

**Scaled recipe**:
A Recipe with its amounts adjusted to the Chosen servings. It is still called that when they equal the Written servings and nothing changes.
_Avoid_: Adjusted recipe, converted recipe

### Photos

**Recipe photo**:
The picture of the finished Recipe, stored beside it under the same name.
_Avoid_: Cover, hero image

**Step photo**:
A picture belonging to one step of a Recipe, numbered by that step's position in the whole Recipe.

**Folder photo**:
The picture that represents a Folder, stored inside it under the name `folder`.

### Sync

**Sync**:
Bringing the Recipe directory and the Git server to the same state, started by a person.
_Avoid_: Pull, push, update

**Git server**:
Where the shared copy of the Recipe directory's repository is kept.
_Avoid_: Remote, origin

**Waiting changes**:
Differences between the Recipe directory and the Git server that the next Sync would exchange.

**Conflict**:
Changes to the same file on both sides that can't be combined. It stops the Sync.
