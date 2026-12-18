import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axios } from "@/config/api";
import { firmsQueryKey } from "@/constants/queryKeys";
import {
  selectedFirmIdAtom,
  selectedFirmMutationModeAtom,
} from "@/state/atoms/firm";
import { FirmUpdateModal } from "./firm-update-modal";

const openDialog = (firm: Record<string, unknown>) => {
  const queryClient = new QueryClient();
  queryClient.setQueryData([firmsQueryKey], { message: "", firms: [firm] });
  const store = createStore();
  store.set(selectedFirmIdAtom, 1);
  store.set(selectedFirmMutationModeAtom, "update");

  render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <FirmUpdateModal />
      </QueryClientProvider>
    </Provider>,
  );
};

// what GET /superadmin/firms returns
const listedFirm = {
  id: 1,
  firmCode: "00001",
  name: "Test",
  diaServerCode: "diademo",
  diaFirmCode: 34,
  discountsEnabled: false,
};

describe("FirmUpdateModal", () => {
  const patch = vi.spyOn(axios, "patch");

  beforeEach(() => {
    patch.mockReset();
    patch.mockResolvedValue({ data: { updatedFirm: listedFirm } });
  });

  it("doesn't send settings it wasn't given, they would overwrite the stored ones", async () => {
    openDialog(listedFirm);
    fireEvent.change(screen.getByLabelText("Firma Adı"), {
      target: { value: "Yeni ad" },
    });
    fireEvent.click(screen.getByText("Kaydet"));

    await waitFor(() => expect(patch).toHaveBeenCalled());
    const payload = patch.mock.calls[0][1];
    expect(payload).toMatchObject({ name: "Yeni ad" });
    expect(payload).not.toHaveProperty("priceField");
    expect(payload).not.toHaveProperty("maxProductNameCharacters");
    expect(payload).not.toHaveProperty("diaApiKey");
  });

  // after a save the list holds the full firm, with null for anything unset
  it("can save a firm whose DIA credentials aren't set", async () => {
    openDialog({ ...listedFirm, diaUsername: null, diaApiKey: null });
    fireEvent.click(screen.getByText("Kaydet"));

    await waitFor(() => expect(patch).toHaveBeenCalled());
  });
});
