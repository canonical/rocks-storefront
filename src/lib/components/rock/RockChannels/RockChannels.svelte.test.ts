import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import type { ChannelMapItem, RockInfoResponse } from "$lib/server/api/types";
import RockChannels from "./RockChannels.svelte";

function entry(
  name: string,
  {
    version = "1.0",
    architecture = "amd64",
    releasedAt = "2026-01-01T00:00:00Z",
    revision,
    digest,
  }: {
    version?: string;
    architecture?: string;
    releasedAt?: string;
    revision?: number;
    digest?: string;
  } = {},
): ChannelMapItem {
  return {
    channel: {
      name,
      risk: name.split("/")[1] ?? "stable",
      track: name.split("/")[0],
      platform: { architecture },
      "released-at": releasedAt,
    },
    revision: {
      version,
      ...(revision !== undefined ? { revision } : {}),
      download: {
        "sha-256": digest ?? "deadbeef",
        url: `rocks.pkg.store/rev/rock/package-id/10@sha256:${digest ?? "deadbeef"}`,
      },
    },
  };
}

function makeRock(
  channels: ChannelMapItem[],
  overrides: Partial<RockInfoResponse> = {},
): RockInfoResponse {
  return {
    name: "test-rock",
    "package-id": "pkg-1",
    "default-track": "1.0",
    "channel-map": channels,
    ...overrides,
  };
}

/** The OS cell of the first row, found by header so column order cannot break it. */
function osCell(container: HTMLElement): Element {
  const index = [...container.querySelectorAll("thead th")].findIndex((th) =>
    th.textContent?.trim().startsWith("OS"),
  );

  return container.querySelectorAll("tbody tr:first-child td")[index];
}

function twoVersions() {
  return makeRock([
    entry("2.0-26.04/stable", { releasedAt: "2026-06-01T00:00:00Z" }),
    entry("1.0-26.04/stable", { releasedAt: "2026-01-01T00:00:00Z" }),
  ]);
}

describe("RockChannels.svelte", () => {
  it("renders the image reference for the latest tag", async () => {
    const { container } = render(RockChannels, {
      rock: makeRock([entry("1.0/stable")]),
    });

    expect(
      container.querySelector(".rock-channels__get .ds.code")?.textContent,
    ).toBe("rocks.pkg.store/ubuntu/test-rock:1.0_stable");
  });

  it("hides the placeholder in empty cells from assistive technology", async () => {
    const { container } = render(RockChannels, {
      rock: makeRock([entry("latest/stable")]),
    });

    const cell = osCell(container);

    expect(cell?.textContent?.trim()).toBe("— Not available");
    expect(cell?.querySelector("[aria-hidden='true']")?.textContent).toBe("—");
    expect(cell?.querySelector(".visually-hidden")?.textContent).toBe(
      "Not available",
    );
  });

  it("shows the empty state when there are no channels", async () => {
    render(RockChannels, { rock: makeRock([]) });

    await expect
      .element(page.getByText("No channels available yet."))
      .toBeVisible();
  });

  it("renders a row per channel with the tag as plain text", async () => {
    render(RockChannels, {
      rock: makeRock([entry("1.0/stable"), entry("1.0/edge")]),
    });

    await expect
      .element(page.getByRole("cell", { name: "1.0/stable" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("cell", { name: "1.0/edge" }))
      .toBeVisible();
  });

  it("starts on the latest version rather than showing them all", async () => {
    render(RockChannels, {
      rock: twoVersions(),
    });

    await expect
      .element(page.getByRole("cell", { name: "2.0-26.04/stable" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("cell", { name: "1.0-26.04/stable" }))
      .not.toBeInTheDocument();
  });

  it("keeps the latest version first even after selecting an older version", async () => {
    render(RockChannels, { rock: twoVersions() });

    const version = page.getByRole("combobox", { name: "Version" });
    const options = version.getByRole("option");
    const labels = () => options.elements().map((o) => o.textContent?.trim());

    expect(labels()).toEqual(["2.0 (latest)", "1.0"]);
    await userEvent.selectOptions(version, "1.0");
    expect(labels()).toEqual(["2.0 (latest)", "1.0"]);
  });

  it("filters rows by the selected version", async () => {
    render(RockChannels, {
      rock: makeRock([entry("1.0-26.04/stable"), entry("2.0-26.04/stable")]),
    });

    await userEvent.selectOptions(
      page.getByRole("combobox", { name: "Version" }),
      "2.0",
    );

    await expect
      .element(page.getByRole("cell", { name: "2.0-26.04/stable" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("cell", { name: "1.0-26.04/stable" }))
      .not.toBeInTheDocument();
  });

  function twoOperatingSystems() {
    return makeRock([
      entry("1.0-26.04/stable", { version: "1.0" }),
      entry("1.0-24.04/stable", { version: "1.0" }),
    ]);
  }

  it("shows every os until one is picked", async () => {
    render(RockChannels, { rock: twoOperatingSystems() });

    await expect
      .element(page.getByRole("cell", { name: "1.0-26.04/stable" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("cell", { name: "1.0-24.04/stable" }))
      .toBeVisible();
  });

  it("filters rows by the selected os", async () => {
    render(RockChannels, { rock: twoOperatingSystems() });

    await userEvent.selectOptions(
      page.getByRole("combobox", { name: "OS" }),
      "26.04",
    );

    await expect
      .element(page.getByRole("cell", { name: "1.0-26.04/stable" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("cell", { name: "1.0-24.04/stable" }))
      .not.toBeInTheDocument();
  });

  it("offers only the operating systems the rock ships", async () => {
    render(RockChannels, { rock: twoOperatingSystems() });

    const select = page.getByRole("combobox", { name: "OS" });
    const options = [...(select.element() as HTMLSelectElement).options].map(
      (o) => o.textContent?.trim(),
    );

    expect(options).toEqual(["All", "24.04", "26.04"]);
  });

  it("opens the channel panel for the tag that was clicked", async () => {
    render(RockChannels, {
      rock: makeRock([
        entry("2.0-26.04/stable", {
          revision: 7,
          digest: "aaaaaaaaaaaaaaaaaaaa",
        }),
        entry("2.0-26.04/edge", {
          releasedAt: "2025-01-01T00:00:00Z",
          revision: 3,
          digest: "bbbbbbbbbbbbbbbbbbbb",
        }),
      ]),
    });

    await userEvent.click(
      page.getByRole("button", { name: "2.0-26.04/stable" }),
    );

    const panel = page.getByRole("dialog");
    await expect.element(panel.getByText("2.0-26.04/stable")).toBeVisible();
    await expect.element(panel.getByText("7")).toBeVisible();
    await expect
      .element(panel.getByText(/Stable channels receive regular updates/))
      .toBeVisible();

    await userEvent.click(
      page.getByRole("button", { name: "Close the channel panel" }),
    );
    await userEvent.click(page.getByRole("button", { name: "2.0-26.04/edge" }));

    await expect.element(panel.getByText("2.0-26.04/edge")).toBeVisible();
    await expect.element(panel.getByText("3")).toBeVisible();
    await expect
      .element(panel.getByText(/Edge channels include experimental updates/))
      .toBeVisible();
  });

  it("filters channel revisions by architecture and restores them with All", async () => {
    render(RockChannels, {
      rock: makeRock([
        entry("2.0/stable", { revision: 7 }),
        entry("2.0/stable", { revision: 8, architecture: "arm64" }),
      ]),
    });

    await userEvent.click(page.getByRole("button", { name: "2.0/stable" }));
    const panel = page.getByRole("dialog");
    const filter = panel.getByRole("combobox", { name: "Architecture" });
    const amd64 = panel.getByRole("row", { name: /amd64/ });
    const arm64 = panel.getByRole("row", { name: /arm64/ });

    await userEvent.selectOptions(filter, "arm64");
    await expect.element(arm64).toBeVisible();
    await expect.element(amd64).not.toBeInTheDocument();

    await userEvent.selectOptions(filter, "");
    await expect.element(amd64).toBeVisible();
    await expect.element(arm64).toBeVisible();
  });

  it("links SBOMs only on the matching architecture row", async () => {
    const url = "https://api.pkg.store/api/v1/sboms/download/7.spdx2.3.json";
    const amd64 = entry("2.0/stable", { revision: 7 });
    render(RockChannels, {
      rock: makeRock([
        {
          ...amd64,
          revision: {
            ...amd64.revision,
            sboms: [{ format: "spdx2.3.json", url }],
          },
        },
        entry("2.0/stable", { revision: 8, architecture: "arm64" }),
      ]),
    });

    await userEvent.click(page.getByRole("button", { name: "2.0/stable" }));
    const panel = page.getByRole("dialog");
    const headers = panel.getByRole("columnheader").elements();
    const index = headers.findIndex((header) => header.textContent === "SBOM");
    expect(headers[index - 1]?.textContent).toBe("Size");
    expect(headers[index + 1]?.textContent).toBe("Updated");
    const link = panel
      .getByRole("row", { name: /amd64/ })
      .getByRole("cell")
      .nth(index)
      .getByRole("link");
    await expect.element(link).toHaveTextContent(/^Download$/);
    await expect.element(link).toHaveAttribute("href", url);
    await expect
      .element(panel.getByRole("row", { name: /arm64/ }).getByRole("link"))
      .not.toBeInTheDocument();
  });

  it("labels each download when a revision has multiple SBOM formats", async () => {
    const sboms = [
      { format: "spdx2.3.json", url: "https://api.pkg.store/7.spdx2.3.json" },
      {
        format: "cyclonedx.json",
        url: "https://api.pkg.store/7.cyclonedx.json",
      },
    ];
    render(RockChannels, {
      rock: makeRock([
        { ...entry("2.0/stable"), revision: { revision: 7, sboms } },
      ]),
    });

    await userEvent.click(page.getByRole("button", { name: "2.0/stable" }));
    const panel = page.getByRole("dialog");
    for (const { format, url } of sboms) {
      const link = panel.getByText(`Download (${format})`, { exact: true });
      await expect.element(link).toHaveAttribute("href", url);
      await expect.element(link).toHaveAttribute("download");
    }
  });

  it("returns to the first page after filtering channels by architecture", async () => {
    const risks = ["stable", "candidate", "beta", "edge"];
    const channels = ["26.04", "24.04", "22.04"].flatMap((base, b) =>
      risks.map((risk, r) =>
        entry(`1.0-${base}/${risk}`, {
          architecture: b === 0 && r === 0 ? "arm64" : "amd64",
          releasedAt: `2026-01-${String(b * 4 + r + 1).padStart(2, "0")}T00:00:00Z`,
        }),
      ),
    );
    render(RockChannels, { rock: makeRock(channels) });

    await expect.element(page.getByText("Page 1 of 2")).toBeVisible();

    await userEvent.click(page.getByRole("button", { name: "Next" }));

    await expect.element(page.getByText("Page 2 of 2")).toBeVisible();

    const filter = page.getByRole("combobox", { name: "Architecture" });
    await userEvent.selectOptions(filter, "arm64");
    await expect
      .element(page.getByRole("cell", { name: "1.0-26.04/stable" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Next" }))
      .not.toBeInTheDocument();

    await userEvent.selectOptions(filter, "");
    await expect.element(page.getByText("Page 1 of 2")).toBeVisible();
  });

  it("does not show pagination when rows fit on one page", async () => {
    render(RockChannels, {
      rock: makeRock([entry("1.0/stable"), entry("1.0/edge")]),
    });

    await expect
      .element(page.getByRole("button", { name: "Next" }))
      .not.toBeInTheDocument();
  });

  it("copies the pull command and reflects the copied state", async () => {
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    render(RockChannels, { rock: makeRock([entry("1.0/stable")]) });

    await userEvent.click(
      page.getByRole("button", { name: "Copy to clipboard" }),
    );

    expect(writeText).toHaveBeenCalledWith(
      "rocks.pkg.store/ubuntu/test-rock:1.0_stable",
    );
    await expect
      .element(page.getByRole("button", { name: "Copied to clipboard" }))
      .toBeVisible();
  });

  it("shows the base read out of the track", async () => {
    const { container } = render(RockChannels, {
      rock: makeRock([entry("9.1-26.04/edge")]),
    });

    expect(osCell(container).textContent?.trim()).toBe("26.04");
  });

  it("opens the command builder from the get-a-rock card", async () => {
    render(RockChannels, { rock: makeRock([entry("1.0/stable")]) });

    await userEvent.click(
      page.getByRole("button", { name: "Build your command" }),
    );

    await expect
      .element(page.getByRole("heading", { name: "Command builder" }))
      .toBeVisible();
  });

  it("closes the command builder again", async () => {
    const { container } = render(RockChannels, {
      rock: makeRock([entry("1.0/stable")]),
    });
    const panel = container.querySelector<HTMLDialogElement>(
      ".ds.rock-command-panel",
    );

    await userEvent.click(
      page.getByRole("button", { name: "Build your command" }),
    );
    expect(panel?.open).toBe(true);

    await userEvent.click(
      page.getByRole("button", { name: "Close the command builder" }),
    );
    expect(panel?.open).toBe(false);
  });

  it("opens the channel details for the command builder's selection", async () => {
    render(RockChannels, {
      rock: makeRock([
        entry("2.0-26.04/stable", {
          version: "2.0",
          releasedAt: "2026-06-01T00:00:00Z",
        }),
        entry("1.0-24.04/stable"),
        entry("1.0-24.04/edge", {
          version: "1.0",
          releasedAt: "2026-01-01T00:00:00Z",
        }),
      ]),
    });

    await userEvent.click(
      page.getByRole("button", { name: "Build your command" }),
    );
    const builder = page.getByRole("dialog");
    await userEvent.selectOptions(
      builder.getByRole("combobox", { name: "Version" }),
      "1.0",
    );
    await userEvent.selectOptions(
      builder.getByRole("combobox", { name: "Risk level" }),
      "edge",
    );
    await userEvent.click(page.getByRole("button", { name: "View details" }));

    await expect
      .element(page.getByRole("heading", { name: "1.0-24.04/edge" }))
      .toBeVisible();
  });

  it("links each channel to the recipe that built it", async () => {
    render(RockChannels, {
      rock: makeRock([entry("9.1-26.04/edge")]),
      rockcraftUrls: {
        "9.1-26.04":
          "https://github.com/canonical/x/blob/9.1-26.04/rockcraft.yaml",
      },
    });

    await expect
      .element(page.getByRole("link", { name: "rockcraft.yaml" }))
      .toHaveAttribute(
        "href",
        "https://github.com/canonical/x/blob/9.1-26.04/rockcraft.yaml",
      );
  });

  it("shows nothing for a channel whose recipe was not found", async () => {
    render(RockChannels, {
      rock: makeRock([entry("9.1-26.04/edge")]),
      rockcraftUrls: {},
    });

    await expect
      .element(page.getByRole("link", { name: "rockcraft.yaml" }))
      .not.toBeInTheDocument();
  });
});
