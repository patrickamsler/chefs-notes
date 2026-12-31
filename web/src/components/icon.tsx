/** `name` is one of the Material Symbols listed in docs/design/README.md. */
export function Icon({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="icon">
      {name}
    </span>
  );
}
