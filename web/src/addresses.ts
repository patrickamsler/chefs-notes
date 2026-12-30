/** The address of a folder's page. The recipe directory itself is the home page. */
export function folderAddress(path: string): string {
  return path === "" ? "/" : `/folders/${encodePath(path)}`;
}

export function recipeAddress(path: string): string {
  return `/recipes/${encodePath(path)}`;
}

export function photoAddress(path: string): string {
  return `/api/photos/${encodePath(path)}`;
}

export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

/** The path of the folder that holds this folder or recipe. */
export function parentPath(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

/** The last part of a path. */
export function pathName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}
