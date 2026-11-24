// The last app screen the user was on before settings or the profile, so feedback sent from
// settings says which screen it is about (#91). Kept in memory only.
let last: string | null = null;

const OWN = new Set(['/settings', '/profile']);

export function rememberScreen(pathname: string) {
  if (!OWN.has(pathname)) last = pathname;
}

export function lastScreen() {
  return last;
}
