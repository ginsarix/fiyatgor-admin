import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  BARCODE_TYPE_OPTIONS,
  BARCODE_TYPES,
  type BarcodeType,
} from "@/constants/barcodeTypes";

type Props = {
  value: BarcodeType[];
  onChange: (value: BarcodeType[]) => void;
  error?: string;
  idPrefix: string;
};

export function BarcodeTypesField({ value, onChange, error, idPrefix }: Props) {
  const toggle = (types: BarcodeType[], checked: boolean) => {
    onChange(
      BARCODE_TYPES.filter((type) =>
        types.includes(type) ? checked : value.includes(type),
      ),
    );
  };

  return (
    <div>
      <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Barkod Ayarları
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {BARCODE_TYPE_OPTIONS.map(({ label, types }) => {
          const id = `${idPrefix}-${types[0]}`;

          return (
            <div key={id} className="flex items-center gap-2">
              <Checkbox
                id={id}
                checked={types.some((type) => value.includes(type))}
                onCheckedChange={(checked) => toggle(types, checked === true)}
                aria-invalid={!!error}
              />
              <Label htmlFor={id} className="text-sm font-normal">
                {label}
              </Label>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Mobil uygulama yalnızca seçili barkod türlerini okur
      </p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
