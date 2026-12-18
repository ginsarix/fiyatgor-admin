import { describe, expect, it } from "vitest";
import { firmSettingsPayload } from "./firm-settings-payload";

describe("firmSettingsPayload", () => {
  it("sends an emptied API key, leaving it out keeps the stored one", () => {
    expect(firmSettingsPayload({ name: "Test", diaApiKey: "" })).toEqual({
      name: "Test",
      diaApiKey: "",
    });
  });

  it("leaves out other empty fields", () => {
    expect(firmSettingsPayload({ diaPassword: "", diaApiKey: "key" })).toEqual({
      diaApiKey: "key",
    });
  });
});
