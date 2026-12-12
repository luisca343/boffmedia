// Quick-capture text -> note title + HTML body. First line is the title (max 120),
// the rest becomes escaped <p> elements, an empty rest becomes <p><br></p>.

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function titleAndBody(text: string): { title: string; content: string } {
  const trimmed = text.trim();
  const [first = "", ...rest] = trimmed.split("\n");
  const body = rest.join("\n").trim();
  const paras = body
    ? body
        .split(/\n+/)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("")
    : "<p><br></p>";
  return { title: first.slice(0, 120), content: `<h1>${escapeHtml(first)}</h1>${paras}` };
}
