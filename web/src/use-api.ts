import { useEffect, useState } from "react";
import type { ErrorResponse } from "server";

export type ApiResult<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "not-found" }
  | { status: "unreadable"; directory: string }
  | { status: "failed" };

/** Loads from the API when the component mounts, and again on `reload`. */
export function useApi<T>(address: string): { result: ApiResult<T>; reload: () => void } {
  const [result, setResult] = useState<ApiResult<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    void load<T>(address).then((loaded) => {
      if (isCurrent) setResult(loaded);
    });
    return () => {
      isCurrent = false;
    };
  }, [address, attempt]);

  return { result, reload: () => setAttempt(attempt + 1) };
}

async function load<T>(address: string): Promise<ApiResult<T>> {
  try {
    const response = await fetch(address);
    if (response.ok) return { status: "ok", data: (await response.json()) as T };
    if (response.status === 404) return { status: "not-found" };
    const body = (await response.json()) as ErrorResponse;
    if (body.error === "unreadable-recipe-directory") return { status: "unreadable", directory: body.directory };
  } catch {
    // The server can't be reached or answers with something else, such as the error page of a proxy.
  }
  return { status: "failed" };
}
