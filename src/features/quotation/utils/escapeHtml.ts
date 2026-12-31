const CODES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Text that somebody typed, for use in HTML: "<b>" is then shown as "<b>". Without this, code that
 * is typed in a field, such as the client name, runs in the preview and can read the login.
 */
export const escapeHtml = (text: unknown): string =>
  String(text ?? "").replace(/[&<>"']/g, (sign) => CODES[sign]);
