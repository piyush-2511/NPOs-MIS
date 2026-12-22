/** The Hindi name when the screen is in Hindi and the admin has written one, otherwise the usual name. */
export function localName(locale: string, name: string, hindi: string | null | undefined): string {
  return locale === 'hi' && hindi ? hindi : name;
}
