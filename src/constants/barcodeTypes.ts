// in the same order as the API's list
export const BARCODE_TYPES = [
  "ean-13",
  "upc-a",
  "ean-8",
  "upc-e",
  "code-128",
  "qr",
  "code-93",
] as const;

export type BarcodeType = (typeof BARCODE_TYPES)[number];

export const BARCODE_TYPE_OPTIONS: { label: string; types: BarcodeType[] }[] = [
  // iOS reports UPC-A as EAN-13, so one can't be read without the other
  { label: "EAN-13 / UPC-A", types: ["ean-13", "upc-a"] },
  { label: "EAN-8", types: ["ean-8"] },
  { label: "UPC-E", types: ["upc-e"] },
  { label: "Code 128", types: ["code-128"] },
  { label: "QR Kod", types: ["qr"] },
  { label: "Code 93", types: ["code-93"] },
];
