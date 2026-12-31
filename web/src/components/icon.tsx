import type { IconName } from "../icon-names.ts";

export function Icon({ name }: { name: IconName }) {
  return (
    <span aria-hidden="true" className="icon">
      {name}
    </span>
  );
}
