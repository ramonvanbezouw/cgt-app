/**
 * Moves focus to the first element in the page's main area that matches `selector`, after the
 * view has updated. Wizards use it on every step change, so screen readers start at the new step.
 */
export function focusInMain(selector = 'h1'): void {
  const query = selector
    .split(',')
    .map((s) => `main ${s.trim()}`)
    .join(', ');
  setTimeout(() => document.querySelector<HTMLElement>(query)?.focus());
}

/** Lets the browser save `blob` as a file named `name`. */
export function downloadFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
