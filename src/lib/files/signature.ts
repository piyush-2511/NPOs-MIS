const starts = (b: Uint8Array, sign: number[], at = 0) => sign.every((x, i) => b[at + i] === x);

/** Looks at the first bytes, because the name and type of an upload can say anything. */
export function looksLike(mime: string, b: Uint8Array): boolean {
  switch (mime) {
    case 'application/pdf':
      return starts(b, [0x25, 0x50, 0x44, 0x46]);
    case 'image/jpeg':
      return starts(b, [0xff, 0xd8, 0xff]);
    case 'image/png':
      return starts(b, [0x89, 0x50, 0x4e, 0x47]);
    case 'image/webp':
      return starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8);
    default:
      return false;
  }
}
