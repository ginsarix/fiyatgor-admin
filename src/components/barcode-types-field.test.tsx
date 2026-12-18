import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { BarcodeType } from "@/constants/barcodeTypes";
import { editFirmSchema } from "@/validations/zod-schemas";
import { BarcodeTypesField } from "./barcode-types-field";

const setup = (value: BarcodeType[]) => {
  const onChange = vi.fn();
  render(<BarcodeTypesField value={value} onChange={onChange} idPrefix="t" />);
  return onChange;
};

describe("BarcodeTypesField", () => {
  // iOS reports UPC-A as EAN-13, so they can't be chosen separately
  it("turns EAN-13 and UPC-A on together", () => {
    const onChange = setup(["qr"]);

    fireEvent.click(screen.getByLabelText("EAN-13 / UPC-A"));

    expect(onChange).toHaveBeenCalledWith(["ean-13", "upc-a", "qr"]);
  });

  it("turns EAN-13 and UPC-A off together", () => {
    const onChange = setup(["ean-13", "upc-a", "qr"]);

    fireEvent.click(screen.getByLabelText("EAN-13 / UPC-A"));

    expect(onChange).toHaveBeenCalledWith(["qr"]);
  });

  it("shows the validation error", () => {
    render(
      <BarcodeTypesField
        value={[]}
        onChange={() => {}}
        idPrefix="t"
        error="En az bir barkod türü seçilmelidir"
      />,
    );

    expect(
      screen.getByText("En az bir barkod türü seçilmelidir"),
    ).toBeInTheDocument();
  });
});

describe("editFirmSchema barcodeTypes", () => {
  it("rejects an empty selection", () => {
    expect(editFirmSchema.safeParse({ barcodeTypes: [] }).success).toBe(false);
  });

  it("can be left out", () => {
    expect(editFirmSchema.parse({})).not.toHaveProperty("barcodeTypes");
  });
});
