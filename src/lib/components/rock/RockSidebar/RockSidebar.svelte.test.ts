import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { makeChannel, makeInfoRock } from "$lib/test-support/rock-fixtures";
import RockSidebar from "./RockSidebar.svelte";

function linkRows(container: HTMLElement) {
  return [
    ...container.querySelectorAll<HTMLAnchorElement>(".rock-sidebar__row a"),
  ];
}

describe("RockSidebar.svelte source code", () => {
  it("labels a known source link key", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { source: ["https://github.com/canonical/x"] } },
      }),
    });

    await expect.element(page.getByText("Rock source")).toBeVisible();
  });

  it("normalizes key casing, spaces, and underscores", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: { "Upstream Source": ["https://example.com/up"] },
        },
      }),
    });

    await expect.element(page.getByText("Upstream source")).toBeVisible();
  });

  it("deduplicates repeated urls across keys", async () => {
    const url = "https://github.com/canonical/x";
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { source: [url], "source-code": [url] } },
      }),
    });

    expect(linkRows(container).filter((a) => a.href === url)).toHaveLength(1);
  });

  it("skips empty url entries", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { source: ["", "https://example.com/x"] } },
      }),
    });

    expect(linkRows(container)).toHaveLength(1);
  });

  it("ignores link keys it does not recognise", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { sponsorship: ["https://example.com/pay"] } },
      }),
    });

    await expect
      .element(page.getByText("Source code", { exact: true }))
      .not.toBeInTheDocument();
  });

  it("omits the section when there are no source links", async () => {
    render(RockSidebar, { rock: makeInfoRock() });

    await expect
      .element(page.getByText("Source code", { exact: true }))
      .not.toBeInTheDocument();
  });

  it("opens source links in a new tab without leaking the opener", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { source: ["https://example.com/x"] } },
      }),
    });

    const link = linkRows(container)[0];

    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });
});

describe("RockSidebar.svelte link safety", () => {
  it("neutralises a javascript: url", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { source: ["javascript:alert(1)"] } },
      }),
    });

    expect(linkRows(container)[0].getAttribute("href")).toBe("#");
  });

  it("neutralises a protocol-relative url", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { source: ["//evil.example.com"] } },
      }),
    });

    expect(linkRows(container)[0].getAttribute("href")).toBe("#");
  });

  it("renders two blocked source urls without colliding", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: { source: ["javascript:alert(1)", "data:text/html,x"] },
        },
      }),
    });

    const hrefs = linkRows(container).map((a) => a.getAttribute("href"));

    expect(hrefs).toEqual(["#", "#"]);
  });

  it("renders two blocked contact urls without colliding", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          contact: "javascript:alert(1)",
          links: { contact: ["data:text/html,x"] },
        },
      }),
    });

    expect(linkRows(container)).toHaveLength(2);
  });

  it("keeps http, https, and mailto urls intact", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: {
            source: ["https://example.com/a"],
            upstream: ["http://example.com/b"],
          },
          contact: "mailto:team@example.com",
        },
      }),
    });

    const hrefs = linkRows(container).map((a) => a.getAttribute("href"));

    expect(hrefs).toContain("https://example.com/a");
    expect(hrefs).toContain("http://example.com/b");
    expect(hrefs).toContain("mailto:team@example.com");
  });
});

describe("RockSidebar.svelte architectures", () => {
  it("lists architectures uppercased and comma separated", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        "channel-map": [
          makeChannel({ architecture: "amd64" }),
          makeChannel({ name: "1.0/edge", architecture: "arm64" }),
        ],
      }),
    });

    await expect.element(page.getByText("AMD64, ARM64")).toBeVisible();
  });

  it("omits the section when there are no architectures", async () => {
    render(RockSidebar, { rock: makeInfoRock() });

    await expect
      .element(page.getByText("Architectures", { exact: true }))
      .not.toBeInTheDocument();
  });
});

describe("RockSidebar.svelte os", () => {
  it("labels the os row and lists the versions", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        "channel-map": [
          makeChannel({ name: "1.0-24.04/stable" }),
          makeChannel({ name: "2.0-26.04/stable" }),
        ],
      }),
    });

    await expect.element(page.getByText("OS", { exact: true })).toBeVisible();
    await expect.element(page.getByText("24.04, 26.04")).toBeVisible();
  });

  it("omits the section when no track names an os", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({ "channel-map": [makeChannel({ name: "edge" })] }),
    });

    await expect
      .element(page.getByText("OS", { exact: true }))
      .not.toBeInTheDocument();
  });
});

describe("RockSidebar.svelte license", () => {
  it("shows a trimmed license", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({ metadata: { license: "  Apache-2.0  " } }),
    });

    await expect.element(page.getByText("Apache-2.0")).toBeVisible();
  });

  it("omits the section for a whitespace-only license", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({ metadata: { license: "   " } }),
    });

    await expect
      .element(page.getByText("License", { exact: true }))
      .not.toBeInTheDocument();
  });
});

describe("RockSidebar.svelte contacts", () => {
  it("turns a bare email into a mailto link labelled with the address", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({ metadata: { contact: "team@example.com" } }),
    });

    const link = linkRows(container)[0];

    expect(link.getAttribute("href")).toBe("mailto:team@example.com");
    expect(link.textContent?.trim()).toBe("team@example.com");
  });

  it("strips the mailto prefix from the label", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({ metadata: { contact: "mailto:team@example.com" } }),
    });

    expect(linkRows(container)[0].textContent?.trim()).toBe("team@example.com");
  });

  it("labels a url contact with its last path segment", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { contact: "https://github.com/canonical/rocks/issues" },
      }),
    });

    expect(linkRows(container)[0].textContent?.trim()).toBe("issues");
  });

  it("merges the contact field with contact links, deduplicated", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          contact: "team@example.com",
          links: { contact: ["team@example.com", "other@example.com"] },
        },
      }),
    });

    expect(linkRows(container)).toHaveLength(2);
  });

  it("omits the section when there are no contacts", async () => {
    render(RockSidebar, { rock: makeInfoRock() });

    await expect
      .element(page.getByText("Contacts", { exact: true }))
      .not.toBeInTheDocument();
  });
});

describe("RockSidebar.svelte discourse", () => {
  it("always offers the discussion link", async () => {
    render(RockSidebar, { rock: makeInfoRock() });

    await expect
      .element(page.getByRole("link", { name: "Join the discussion" }))
      .toBeVisible();
  });

  it("prefers a published issues link for submitting a bug", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: {
            upstream: ["https://github.com/canonical/valkey-rock"],
            issues: ["https://example.com/file-a-bug"],
          },
        },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .toHaveAttribute("href", "https://example.com/file-a-bug");
  });

  it("accepts an issues address as well as a link", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { issues: ["bugs@example.com"] } },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .toHaveAttribute("href", "mailto:bugs@example.com");
  });

  it("skips a blocked issues link in favour of a later usable one", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: {
            issues: ["javascript:alert(1)", "https://example.com/file-a-bug"],
          },
        },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .toHaveAttribute("href", "https://example.com/file-a-bug");
  });

  it("falls back to the repository when every issues link is blocked", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: {
            issues: ["javascript:alert(1)"],
            upstream: ["https://github.com/canonical/valkey-rock"],
          },
        },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .toHaveAttribute(
        "href",
        "https://github.com/canonical/valkey-rock/issues/new",
      );
  });

  it("falls back to the upstream repository's issues", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: { upstream: ["https://github.com/canonical/valkey-rock"] },
        },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .toHaveAttribute(
        "href",
        "https://github.com/canonical/valkey-rock/issues/new",
      );
  });

  it("offers no bug link when there is nowhere to send one", async () => {
    render(RockSidebar, { rock: makeInfoRock({ metadata: {} }) });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .not.toBeInTheDocument();
  });

  it("renders a handle as text, since there is nowhere to send it", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { contact: ["demo-publisher"] } },
      }),
    });

    await expect.element(page.getByText("demo-publisher")).toBeVisible();
    expect(container.querySelector('a[href="demo-publisher"]')).toBeNull();
  });

  it.each([
    ["mailto:maintainers@example.com", "mailto:maintainers@example.com"],
    ["tel:+441234567890", "tel:+441234567890"],
    ["https://example.com/support", "https://example.com/support"],
  ])("keeps %s as a link", async (value, href) => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({ metadata: { links: { contact: [value] } } }),
    });

    expect(
      [...container.querySelectorAll("a")].map((a) => a.getAttribute("href")),
    ).toContain(href);
  });

  it("does not mistake a chat handle for an email address", async () => {
    const { container } = render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { contact: ["@demo-team:matrix.example.com"] } },
      }),
    });

    expect(
      [...container.querySelectorAll("a")].map((a) => a.getAttribute("href")),
    ).not.toContain("mailto:@demo-team:matrix.example.com");
    await expect
      .element(page.getByText("@demo-team:matrix.example.com"))
      .toBeVisible();
  });

  it("labels a phone number without its scheme", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: { links: { contact: ["tel:+441234567890"] } },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "+441234567890" }))
      .toHaveAttribute("href", "tel:+441234567890");
  });

  it("files bugs against the launchpad project when there is no github repo", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: {
            upstream: [
              "https://launchpad.net/~cloud-images-release-managers/cloud-images/+oci/ubuntu-base/+git/ubuntu-base",
            ],
          },
        },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .toHaveAttribute(
        "href",
        "https://bugs.launchpad.net/cloud-images/+filebug",
      );
  });

  it("offers no bug link for a launchpad repo owned by a person", async () => {
    render(RockSidebar, {
      rock: makeInfoRock({
        metadata: {
          links: { upstream: ["https://launchpad.net/~sd-packages/+git/x"] },
        },
      }),
    });

    await expect
      .element(page.getByRole("link", { name: "Submit a bug" }))
      .not.toBeInTheDocument();
  });
});
