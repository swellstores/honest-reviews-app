// Removes the metadata blocks that can hold a photo's location, camera and author from an imported photo's bytes:
// JPEG APP1 (Exif, XMP) and APP13 (IPTC), PNG eXIf and text chunks, WebP EXIF and XMP chunks. The image data is
// untouched. Bytes that don't parse as their type come back unchanged; GIF has no such blocks.

const PNG_DROP = new Set(["eXIf", "tEXt", "zTXt", "iTXt"]);

export function stripPhotoMetadata(bytes: Uint8Array, type: string): Uint8Array {
  try {
    if (type === "image/jpeg") return stripJpeg(bytes);
    if (type === "image/png") return stripPng(bytes);
    if (type === "image/webp") return stripWebp(bytes);
  } catch {
    // Malformed: keep the photo as it came
  }
  return bytes;
}

function stripJpeg(b: Uint8Array): Uint8Array {
  if (b[0] !== 0xff || b[1] !== 0xd8) return b;
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return b;
    const marker = b[i + 1];
    // Start of scan: the rest is image data
    if (marker === 0xda) break;
    const length = (b[i + 2] << 8) | b[i + 3];
    if (length < 2 || i + 2 + length > b.length) return b;
    if (marker !== 0xe1 && marker !== 0xed) parts.push(b.subarray(i, i + 2 + length));
    i += 2 + length;
  }
  parts.push(b.subarray(i));
  return concat(parts);
}

function stripPng(b: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const length = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    const name = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    const end = i + 12 + length;
    if (end > b.length) return b;
    if (!PNG_DROP.has(name)) parts.push(b.subarray(i, end));
    i = end;
    if (name === "IEND") break;
  }
  return concat(parts);
}

function stripWebp(b: Uint8Array): Uint8Array {
  const tag = (at: number) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);
  if (tag(0) !== "RIFF" || tag(8) !== "WEBP") return b;
  const parts: Uint8Array[] = [];
  let i = 12;
  while (i + 8 <= b.length) {
    const name = tag(i);
    const length = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
    const end = i + 8 + length + (length & 1);
    if (end > b.length) return b;
    if (name === "VP8X") {
      // Clear the "has EXIF" and "has XMP" flags of the extended header
      const chunk = b.slice(i, end);
      chunk[8] &= ~0x0c;
      parts.push(chunk);
    } else if (name !== "EXIF" && name !== "XMP ") {
      parts.push(b.subarray(i, end));
    }
    i = end;
  }
  const body = concat(parts);
  const out = new Uint8Array(12 + body.length);
  out.set(b.subarray(0, 12));
  out.set(body, 12);
  const size = out.length - 8;
  out[4] = size & 0xff;
  out[5] = (size >> 8) & 0xff;
  out[6] = (size >> 16) & 0xff;
  out[7] = (size >> 24) & 0xff;
  return out;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
