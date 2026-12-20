export function focusFirstError(form: HTMLFormElement, errors: object) {
  const key = Object.keys(errors)[0];
  if (key) form.querySelector<HTMLInputElement>(`[name="${key}"]`)?.focus();
}
