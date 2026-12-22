// What the resume gates read out of a rendered PDF and out of a font file.

import { PDFDict, PDFDocument, PDFName } from "pdf-lib";

export interface PdfFacts {
  pages: number;
  /** The document information dictionary: Title, Author and the rest. */
  info: Record<string, string>;
  /** The PostScript name of every embedded font, without its subset tag. */
  fonts: string[];
  /** Whether the PDF is tagged. */
  tagged: boolean;
}

const text = (value: unknown): string =>
  String(value).replace(/^[(/]|\)$/g, "");

/** The facts of a PDF that the gates assert. */
export async function inspectPdf(bytes: Uint8Array): Promise<PdfFacts> {
  // updateMetadata would stamp the copy in memory with today's date.
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const { context } = pdf;

  const info: Record<string, string> = {};
  const infoDict = context.lookup(context.trailerInfo.Info);
  if (infoDict instanceof PDFDict) {
    for (const [key, value] of infoDict.entries()) {
      info[text(key)] = text(value);
    }
  }

  const fonts = new Set<string>();
  let tagged = false;
  for (const [, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict)) continue;
    const type = object.get(PDFName.of("Type"))?.toString();
    if (type === "/Font" || type === "/FontDescriptor") {
      const name =
        object.get(PDFName.of("BaseFont")) ??
        object.get(PDFName.of("FontName"));
      // A subset is named ABCDEF+Name.
      if (name !== undefined) fonts.add(text(name).replace(/^[A-Z]{6}\+/, ""));
    }
    if (type === "/Catalog") {
      const mark = object.lookup(PDFName.of("MarkInfo"));
      tagged =
        object.has(PDFName.of("StructTreeRoot")) &&
        mark instanceof PDFDict &&
        mark.get(PDFName.of("Marked"))?.toString() === "true";
    }
  }
  return { pages: pdf.getPageCount(), info, fonts: [...fonts].sort(), tagged };
}

/**
 * The PostScript name of a TrueType or OpenType font file: record 6 of its
 * name table. A PDF names an embedded font by it.
 */
export function postScriptName(font: Uint8Array): string {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const tables = view.getUint16(4);
  for (let table = 0; table < tables; table++) {
    const entry = 12 + table * 16;
    const tag = String.fromCharCode(...font.subarray(entry, entry + 4));
    if (tag !== "name") continue;
    const start = view.getUint32(entry + 8);
    const count = view.getUint16(start + 2);
    const strings = start + view.getUint16(start + 4);
    for (let index = 0; index < count; index++) {
      const record = start + 6 + index * 12;
      const platform = view.getUint16(record);
      if (view.getUint16(record + 6) !== 6) continue;
      const length = view.getUint16(record + 8);
      const offset = strings + view.getUint16(record + 10);
      const raw = font.subarray(offset, offset + length);
      // Windows and Unicode records are UTF-16BE. Macintosh ones are bytes.
      return platform === 1
        ? String.fromCharCode(...raw)
        : new TextDecoder("utf-16be").decode(raw);
    }
  }
  throw new Error("The font file has no PostScript name");
}
