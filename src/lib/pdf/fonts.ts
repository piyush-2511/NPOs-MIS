import 'server-only';
import { join } from 'node:path';
import { Font } from '@react-pdf/renderer';

/**
 * Embedded IBM Plex Sans Devanagari (Hindi and Latin), SIL OFL (see fonts/OFL.txt). Registered once
 * per process. Files are included in serverless bundles via outputFileTracingIncludes in next.config.ts.
 */
let done = false;
const dir = () => join(process.cwd(), 'src', 'lib', 'pdf', 'fonts');

export function registerPdfFonts() {
  if (done) return;
  Font.register({
    family: 'PlexDeva',
    fonts: [
      { src: join(dir(), 'IBMPlexSansDevanagari-Regular.ttf'), fontWeight: 400 },
      { src: join(dir(), 'IBMPlexSansDevanagari-SemiBold.ttf'), fontWeight: 600 },
    ],
  });
  // Never split words with hyphens (names, Hindi text).
  Font.registerHyphenationCallback((word) => [word]);
  done = true;
}

/**
 * Every document uses the Devanagari face, which also has Latin letters and digits: an English document can still hold
 * a name or a note that was typed in Hindi, and the Latin face would print that as nonsense.
 */
export const PDF_FONT = 'PlexDeva';
