import { zodResolver } from "@hookform/resolvers/zod";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useAtomValue } from "jotai";
import {
  BookOpenIcon,
  BuildingIcon,
  ExternalLinkIcon,
  KeyRoundIcon,
  SaveIcon,
  ShieldCheckIcon,
  UploadIcon,
  UserCircle2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BarcodeTypesField } from "@/components/barcode-types-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { apiBaseURL, axios } from "@/config/api";
import { catalogMutationKey } from "@/constants/mutationKeys";
import { FIRM_PLACEHOLDERS } from "@/constants/firmFormPlaceholders";
import { firmQueryKey, meQueryKey } from "@/constants/queryKeys";
import { apiErrorMessage } from "@/lib/api-error";
import { showFirmSavedToast } from "@/lib/firm-saved-toast";
import { firmSettingsPayload } from "@/lib/firm-settings-payload";
import { sessionAtom } from "@/state/atoms/session";
import { store } from "@/state/store";
import { editFirmSchema } from "@/validations/zod-schemas";
import type { Firm } from "@/types/firm";

// ─── Types ────────────────────────────────────────────────────────────────────

type User = {
  id: number;
  firmId: number;
  name: string;
  email: string;
  role: "admin" | "superadmin";
  createdAt: string;
  updatedAt: string | null;
};


// ─── Schemas ──────────────────────────────────────────────────────────────────

const userSchema = z
  .object({
    name: z.string().min(1, { message: "Ad Soyad boş olamaz" }),
    email: z.email({ message: "Lütfen geçerli bir e-posta giriniz" }),
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(8, { message: "Yeni şifre en az 8 karakter olmalıdır" })
      .optional()
      .or(z.literal("")),
    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) return false;
      return true;
    },
    {
      message: "Mevcut şifrenizi girmeniz gerekiyor",
      path: ["currentPassword"],
    },
  )
  .refine(
    (data) => {
      if (data.newPassword && data.newPassword !== data.confirmPassword)
        return false;
      return true;
    },
    { message: "Şifreler eşleşmiyor", path: ["confirmPassword"] },
  );

type UserFormValues = z.infer<typeof userSchema>;
type FirmFormValues = z.infer<typeof editFirmSchema>;

// ─── Query Options ─────────────────────────────────────────────────────────────

const meQueryOptions = (firmCode: string) =>
  queryOptions({
    queryKey: [meQueryKey],
    queryFn: async () =>
      (
        await axios.get<{ message: string; user: User }>("/admin/me", {
          params: { firmCode },
        })
      ).data,
    retry: false,
  });

const firmQueryOptions = (firmCode: string) =>
  queryOptions({
    queryKey: [firmQueryKey],
    queryFn: async () =>
      (
        await axios.get<{ message: string; firm: Firm }>("/admin/firm", {
          params: { firmCode },
        })
      ).data,
    retry: false,
  });

// ─── Route ─────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/settings")({
  loader: async ({ context }) => {
    const { firmCode } = store.get(sessionAtom)!;
    await Promise.all([
      context.queryClient.prefetchQuery(meQueryOptions(firmCode)),
      context.queryClient.prefetchQuery(firmQueryOptions(firmCode)),
    ]);
  },
  pendingComponent: () => <Spinner className="size-6" />,
  component: ProfileRouteComponent,
});

// ─── Component ─────────────────────────────────────────────────────────────────

function ProfileRouteComponent() {
  const { firmCode } = useAtomValue(sessionAtom)!;
  const queryClient = useQueryClient();

  const meQuery = useQuery(meQueryOptions(firmCode));
  const firmQuery = useQuery(firmQueryOptions(firmCode));

  const user =
    meQuery.data && "user" in meQuery.data ? meQuery.data.user : null;

  // ── User Form ──
  const {
    register: registerUser,
    handleSubmit: handleUserSubmit,
    formState: { errors: userErrors },
    reset: resetUser,
  } = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: "",
      email: "",
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (user) {
      resetUser({
        name: user.name,
        email: user.email,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }
  }, [user, resetUser]);

  const userMutation = useMutation({
    mutationFn: async (data: UserFormValues) =>
      (
        await axios.patch<{ message: string; user: User }>(
          "/admin/me",
          {
            name: data.name,
            email: data.email,
            ...(data.newPassword
              ? {
                  currentPassword: data.currentPassword,
                  newPassword: data.newPassword,
                }
              : {}),
          },
          { params: { firmCode } },
        )
      ).data,
    onSuccess: ({ user: updatedUser }) => {
      toast("Profil güncellendi", {
        description: "Kullanıcı bilgileriniz başarıyla kaydedildi.",
      });
      resetUser((prev) => ({
        ...prev,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }));
      queryClient.setQueryData([meQueryKey], {
        message: "Kullanıcınız başarıyla getirildi",
        user: updatedUser,
      });
    },
    onError: (error) => toast(error.message),
  });

  // ── Firm Form ──
  const cachedFirm = firmQuery.data?.firm;

  const {
    register: registerFirm,
    control: firmControl,
    handleSubmit: handleFirmSubmit,
    formState: { errors: firmErrors },
    reset: resetFirm,
  } = useForm({
    resolver: zodResolver(editFirmSchema),
    defaultValues: {
      firmCode: cachedFirm?.firmCode ?? "",
      name: cachedFirm?.name ?? "",
      diaUsername: cachedFirm?.diaUsername ?? "",
      diaPassword: cachedFirm?.diaPassword ?? "",
      diaApiKey: cachedFirm?.diaApiKey ?? "",
      diaFirmCode: cachedFirm?.diaFirmCode ?? 0,
      diaPeriodCode: cachedFirm?.diaPeriodCode ?? 0,
      priceField: cachedFirm?.priceField ?? "fiyat1",
      maxProductNameCharacters: cachedFirm?.maxProductNameCharacters ?? null,
      discountsEnabled: cachedFirm?.discountsEnabled ?? false,
      barcodeTypes: cachedFirm?.barcodeTypes,
    },
  });

  useEffect(() => {
    const data = firmQuery.data;
    if (data && "firm" in data) {
      resetFirm({
        firmCode: data.firm.firmCode,
        name: data.firm.name,
        diaUsername: data.firm.diaUsername ?? "",
        diaPassword: data.firm.diaPassword ?? "",
        diaApiKey: data.firm.diaApiKey ?? "",
        diaFirmCode: data.firm.diaFirmCode ?? undefined,
        diaPeriodCode: data.firm.diaPeriodCode ?? undefined,
        priceField: data.firm.priceField,
        maxProductNameCharacters: data.firm.maxProductNameCharacters,
        discountsEnabled: data.firm.discountsEnabled,
        barcodeTypes: data.firm.barcodeTypes,
      });
    }
  }, [firmQuery.data, resetFirm]);

  // ── Catalog ──
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const catalogMutation = useMutation({
    mutationKey: [catalogMutationKey],
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return (
        await axios.post<{ filename: string; message: string }>(
          "/admin/catalog",
          formData,
          { params: { firmCode } },
        )
      ).data;
    },
    onSuccess: () => {
      toast("Katalog yüklendi", {
        description: "Katalog dosyası başarıyla yüklendi.",
      });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    onError: (error) => toast(error.message),
  });

  const firmMutation = useMutation({
    mutationFn: async (data: FirmFormValues) => {
      const payload = firmSettingsPayload(data);
      return (
        await axios.patch<{
          message: string;
          updatedFirm: Firm;
          warning?: string;
        }>(
          "/admin/firm",
          payload,
          { params: { firmCode } },
        )
      ).data;
    },
    onSuccess: ({ updatedFirm, warning }) => {
      showFirmSavedToast({
        title: "Firma güncellendi",
        description: "Firma bilgileriniz başarıyla kaydedildi.",
        warning,
      });
      queryClient.setQueryData([firmQueryKey], {
        message: "Firma başarıyla getirildi",
        firm: updatedFirm,
      });
    },
    onError: (error) => toast(apiErrorMessage(error)),
  });

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 p-5">
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
          <UserCircle2Icon className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {user?.name ?? "Profil"}
          </h1>
          <div className="flex items-center gap-2">
            <p className="text-sm text-muted-foreground">{user?.email}</p>
            {user?.role && (
              <Badge
                variant={user.role === "superadmin" ? "default" : "secondary"}
                className="text-xs"
              >
                <ShieldCheckIcon className="mr-1 h-3 w-3" />
                {user.role === "superadmin" ? "Süper Yönetici" : "Yönetici"}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* ── Kullanıcı Bilgileri ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserCircle2Icon className="h-4 w-4 text-muted-foreground" />
            <div>
              <CardTitle className="text-base">Kullanıcı Bilgileri</CardTitle>
              <CardDescription className="text-xs">
                Adınızı, e-posta adresinizi ve şifrenizi güncelleyin
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <form
          noValidate
          onSubmit={handleUserSubmit((data) => userMutation.mutateAsync(data))}
        >
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field data-invalid={!!userErrors.name}>
                <FieldLabel htmlFor="name">Ad Soyad</FieldLabel>
                <Input
                  id="name"
                  {...registerUser("name")}
                  placeholder="Adınız"
                />
                <FieldDescription>{userErrors.name?.message}</FieldDescription>
              </Field>
              <Field data-invalid={!!userErrors.email}>
                <FieldLabel htmlFor="email">E-posta</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  {...registerUser("email")}
                  placeholder="ornek@mail.com"
                />
                <FieldDescription>{userErrors.email?.message}</FieldDescription>
              </Field>
            </div>

            <Separator />

            <div>
              <div className="mb-3 flex items-center gap-2">
                <KeyRoundIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Şifre Değiştir</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field data-invalid={!!userErrors.currentPassword}>
                  <FieldLabel htmlFor="current-password">
                    Mevcut Şifre
                  </FieldLabel>
                  <Input
                    id="current-password"
                    type="password"
                    {...registerUser("currentPassword")}
                    placeholder="••••••••"
                  />
                  <FieldDescription>
                    {userErrors.currentPassword?.message}
                  </FieldDescription>
                </Field>
                <Field data-invalid={!!userErrors.newPassword}>
                  <FieldLabel htmlFor="new-password">Yeni Şifre</FieldLabel>
                  <Input
                    id="new-password"
                    type="password"
                    {...registerUser("newPassword")}
                    placeholder="••••••••"
                  />
                  <FieldDescription>
                    {userErrors.newPassword?.message}
                  </FieldDescription>
                </Field>
                <Field data-invalid={!!userErrors.confirmPassword}>
                  <FieldLabel htmlFor="confirm-password">
                    Şifre Tekrar
                  </FieldLabel>
                  <Input
                    id="confirm-password"
                    type="password"
                    {...registerUser("confirmPassword")}
                    placeholder="••••••••"
                  />
                  <FieldDescription>
                    {userErrors.confirmPassword?.message}
                  </FieldDescription>
                </Field>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                size="sm"
                className="flex cursor-pointer items-center gap-2"
                disabled={userMutation.isPending}
              >
                {userMutation.isPending ? (
                  <Spinner className="size-4" />
                ) : (
                  <SaveIcon className="h-4 w-4" />
                )}
                {userMutation.isPending ? "Kaydediliyor..." : "Kaydet"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>

      {/* ── Firma Bilgileri ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BuildingIcon className="h-4 w-4 text-muted-foreground" />
            <div>
              <CardTitle className="text-base">Firma Bilgileri</CardTitle>
              <CardDescription className="text-xs">
                DIA entegrasyon ayarlarını yönetin
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <form
          noValidate
          onSubmit={handleFirmSubmit((data) => firmMutation.mutateAsync(data))}
        >
          <CardContent className="space-y-4">
            <Field data-invalid={!!firmErrors.name}>
              <FieldLabel htmlFor="firm-name">Firma Adı</FieldLabel>
              <Input
                id="firm-name"
                {...registerFirm("name")}
                placeholder={FIRM_PLACEHOLDERS.name}
              />
              <FieldDescription>{firmErrors.name?.message}</FieldDescription>
            </Field>

            <Separator />

            <div>
              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                DIA Bağlantı Ayarları
              </p>
              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="dia-server-code">Sunucu Kodu</FieldLabel>
                  <Input
                    id="dia-server-code"
                    value={cachedFirm?.diaServerCode ?? ""}
                    disabled
                    className="text-muted-foreground"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="firm-code-readonly">
                    Firma Kodu (tanımlayıcı)
                  </FieldLabel>
                  <Input
                    id="firm-code-readonly"
                    value={cachedFirm?.firmCode ?? ""}
                    disabled
                    className="text-muted-foreground"
                  />
                </Field>

                <Field data-invalid={!!firmErrors.firmCode}>
                  <FieldLabel htmlFor="firm-code">
                    Yeni Firma Kodu
                  </FieldLabel>
                  <Input
                    id="firm-code"
                    {...registerFirm("firmCode")}
                    placeholder={FIRM_PLACEHOLDERS.firmCode}
                  />
                  <FieldDescription>{firmErrors.firmCode?.message}</FieldDescription>
                </Field>

                <Field data-invalid={!!firmErrors.diaUsername}>
                  <FieldLabel htmlFor="dia-username">
                    DIA Kullanıcı Adı
                  </FieldLabel>
                  <Input
                    id="dia-username"
                    {...registerFirm("diaUsername")}
                    placeholder={FIRM_PLACEHOLDERS.diaUsername}
                  />
                  <FieldDescription>
                    {firmErrors.diaUsername?.message}
                  </FieldDescription>
                </Field>

                <Field data-invalid={!!firmErrors.diaPassword}>
                  <FieldLabel htmlFor="dia-password">DIA Şifresi</FieldLabel>
                  <Input
                    id="dia-password"
                    type="password"
                    {...registerFirm("diaPassword")}
                    placeholder={FIRM_PLACEHOLDERS.diaPassword}
                  />
                  <FieldDescription>
                    {firmErrors.diaPassword?.message}
                  </FieldDescription>
                </Field>

                <Field data-invalid={!!firmErrors.diaApiKey}>
                  <FieldLabel htmlFor="dia-api-key">API Anahtarı</FieldLabel>
                  <Input
                    id="dia-api-key"
                    {...registerFirm("diaApiKey")}
                    placeholder={FIRM_PLACEHOLDERS.diaApiKey}
                  />
                  <FieldDescription>
                    {firmErrors.diaApiKey?.message}
                  </FieldDescription>
                </Field>

                <Field data-invalid={!!firmErrors.diaFirmCode}>
                  <FieldLabel htmlFor="dia-firm-code">Firma Kodu</FieldLabel>
                  <Input
                    id="dia-firm-code"
                    type="number"
                    {...registerFirm("diaFirmCode")}
                    placeholder={FIRM_PLACEHOLDERS.diaFirmCode}
                  />
                  <FieldDescription>
                    {firmErrors.diaFirmCode?.message}
                  </FieldDescription>
                </Field>

                <Field data-invalid={!!firmErrors.diaPeriodCode}>
                  <FieldLabel htmlFor="dia-period-code">Dönem Kodu</FieldLabel>
                  <Input
                    id="dia-period-code"
                    type="number"
                    {...registerFirm("diaPeriodCode")}
                    placeholder={FIRM_PLACEHOLDERS.diaPeriodCode}
                  />
                  <FieldDescription>
                    {firmErrors.diaPeriodCode?.message}
                  </FieldDescription>
                </Field>

                <Field data-invalid={!!firmErrors.priceField}>
                  <FieldLabel htmlFor="price-field">
                    Entegrasyon Fiyat
                  </FieldLabel>
                  <Controller
                    control={firmControl}
                    name="priceField"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger id="price-field">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 10 }, (_, i) => {
                            const v = `fiyat${i + 1}`;
                            return (
                              <SelectItem key={v} value={v}>
                                {v}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldDescription>
                    {firmErrors.priceField?.message}
                  </FieldDescription>
                </Field>

                <Field data-invalid={!!firmErrors.maxProductNameCharacters}>
                  <FieldLabel htmlFor="max-product-name-characters">
                    Ürün Adı Uzunluğu
                  </FieldLabel>
                  <Input
                    id="max-product-name-characters"
                    type="number"
                    {...registerFirm("maxProductNameCharacters", {
                      valueAsNumber: true,
                    })}
                    placeholder={FIRM_PLACEHOLDERS.maxProductNameCharacters}
                  />
                  <FieldDescription>
                    {firmErrors.maxProductNameCharacters?.message}
                  </FieldDescription>
                </Field>
              </div>
            </div>

            <Separator />

            <Controller
              control={firmControl}
              name="barcodeTypes"
              render={({ field }) => (
                <BarcodeTypesField
                  value={field.value ?? []}
                  onChange={field.onChange}
                  error={firmErrors.barcodeTypes?.message}
                  idPrefix="barcode-type"
                />
              )}
            />

            <Separator />

            <div>
              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                İndirim Ayarları
              </p>
              <div className="flex items-start gap-2">
                <Controller
                  control={firmControl}
                  name="discountsEnabled"
                  render={({ field }) => (
                    <Checkbox
                      id="discounts-enabled"
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                      className="mt-0.5"
                    />
                  )}
                />
                <div className="space-y-1">
                  <Label
                    htmlFor="discounts-enabled"
                    className="text-sm font-normal"
                  >
                    DIA kampanya indirimlerini etkinleştir
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Açıldığında her ürün eşleştirmesinde aktif kampanyalar
                    DIA'dan getirilir ve kampanya kapsamındaki ürünlerinize,
                    ayarlanan indirimler uygulanır
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                size="sm"
                className="flex cursor-pointer items-center gap-2"
                disabled={firmMutation.isPending}
              >
                {firmMutation.isPending ? (
                  <Spinner className="size-4" />
                ) : (
                  <SaveIcon className="h-4 w-4" />
                )}
                {firmMutation.isPending ? "Kaydediliyor..." : "Kaydet"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
      {/* ── Katalog ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BookOpenIcon className="h-4 w-4 text-muted-foreground" />
            <div>
              <CardTitle className="text-base">Katalog</CardTitle>
              <CardDescription className="text-xs">
                Ürün kataloğunuzu yükleyin (maks. 50 MB)
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <FieldLabel htmlFor="catalog-file">Katalog Dosyası</FieldLabel>
            <Input
              id="catalog-file"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            />
            <FieldDescription>
              Desteklenen formatlar: resim dosyaları
            </FieldDescription>
          </Field>

          <div className="flex items-center justify-between pt-1">
            <a
              href={`${apiBaseURL}/firms/${cachedFirm?.firmCode}/catalog`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="h-3.5 w-3.5" />
              Mevcut kataloğu görüntüle
            </a>

            <Button
              type="button"
              size="sm"
              className="flex cursor-pointer items-center gap-2"
              disabled={!selectedFile || catalogMutation.isPending}
              onClick={() =>
                selectedFile && catalogMutation.mutate(selectedFile)
              }
            >
              {catalogMutation.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <UploadIcon className="h-4 w-4" />
              )}
              {catalogMutation.isPending ? "Yükleniyor..." : "Yükle"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
