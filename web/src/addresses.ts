/** The address of a folder's page. The recipe directory itself is the home page. */
export function folderAddress(path: string): string {
  return path === "" ? "/" : `/folders/${encodePath(path)}`;
}

export function recipeAddress(path: string): string {
  return `/recipes/${encodePath(path)}`;
}

export function searchAddress(query: string): string {
  return `/search?q=${encodeURIComponent(query)}`;
}

export function folderApiAddress(path: string): string {
  return path === "" ? "/api/folders" : `/api/folders/${encodePath(path)}`;
}

export function recipeApiAddress(path: string): string {
  return `/api/recipes/${encodePath(path)}`;
}

export function searchApiAddress(query: string): string {
  return `/api/search?q=${encodeURIComponent(query)}`;
}

export function photoAddress(path: string): string {
  return `/api/photos/${encodePath(path)}`;
}

function encodePath(path: string): string {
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
