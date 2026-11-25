// CSV in and out, for importing reviews from other apps and exporting them. RFC 4180: quoted fields may hold commas,
// quotes ("") and line breaks. No dependencies, so it runs in the browser (the import preview) and the Worker.

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const needsQuotes = /[",\r\n]/;

export function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
  return (
    rows
      .map((row) =>
        row
          .map((value) => {
            let text = value === null || value === undefined ? "" : String(value);
            // Spreadsheet apps run cells that start with these as formulas
            if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
            return needsQuotes.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
          })
          .join(","),
      )
      .join("\r\n") + "\r\n"
  );
}
