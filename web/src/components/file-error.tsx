import type { FaultyRecipe, FileError as RecipeFileError } from "server";
import { Icon } from "./icon.tsx";
import "./file-error.scss";

export function FileError({ recipe: { title, file, text, error } }: { recipe: FaultyRecipe }) {
  const badLine = "line" in error ? error.line : null;
  return (
    <>
      <h1 className="file-error__title">{title}</h1>
      <div className="file-error">
        <div role="alert" className="file-error__message">
          <Icon name="error" />
          <div>
            <b>This recipe can’t be shown</b>
            <span>{describeError(error)}</span>
          </div>
        </div>
        <div className="file-error__file">
          <span className="file-error__path">{file}</span>
          {text !== null && <FileContent text={text} badLine={badLine} />}
        </div>
      </div>
    </>
  );
}

function FileContent({ text, badLine }: { text: string; badLine: number | null }) {
  const lines = text.replace(/(?:\r\n|\n|\r)$/, "").split(/\r\n|\n|\r/);
  const numberWidth = Math.max(2, String(lines.length).length);
  return (
    <div tabIndex={0} role="region" aria-label="File content" className="file-error__source">
      {lines.map((line, index) => (
        <div
          key={index}
          className={index + 1 === badLine ? "file-error__line file-error__line--bad" : "file-error__line"}
        >
          {`${String(index + 1).padStart(numberWidth)}  ${line}`}
        </div>
      ))}
    </div>
  );
}

function describeError(error: RecipeFileError): string {
  switch (error.kind) {
    case "unclosed-information-block":
      return `The information block starts on line ${error.line} but is never closed. Add a line with --- after line ${error.closeAfterLine}, then save the file.`;
    case "invalid-information-block":
      return `The information block has an error on line ${error.line}: ${error.message.replace(/\.$/, "")}. Correct it, then save the file.`;
    case "not-utf-8":
      return `Line ${error.line} has characters that aren’t valid UTF-8. Save the file with the encoding UTF-8.`;
    case "unreadable":
      return "The file can’t be opened. Check its permissions on the server.";
  }
}
