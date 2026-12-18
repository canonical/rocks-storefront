<script lang="ts" module>
  const DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
</script>

<script lang="ts">
  import { DateTime, Link } from "@canonical/svelte-ds-app-launchpad";
  import { SelectInput } from "@canonical/svelte-ds-global-form";
  import { CloseIcon } from "@canonical/svelte-icons";
  import {
    SidePanel,
    type SidePanelMethods,
  } from "$lib/components/ui/SidePanel";
  import { CopyButton } from "$lib/components/ui/CopyButton";
  import { EmptyCell } from "$lib/components/ui/EmptyCell";
  import { Heading } from "$lib/components/ui/Heading";
  import { SmallCaps } from "$lib/components/ui/SmallCaps";
  import { Table } from "$lib/components/ui/Table";
  import { formatFileSize } from "$lib/utils/format";
  import { getChannelRevisions, getRiskDescription } from "$lib/utils/rock";
  import type { RockChannelPanelProps } from "./types.js";
  import "./styles.css";

  const componentCssClassName = "ds rock-channel-panel";

  const { rock, channelTag }: RockChannelPanelProps = $props();

  let panel = $state<SidePanelMethods>();
  let architectureFilter = $state("");

  const revisions = $derived(
    channelTag ? getChannelRevisions(rock, channelTag) : [],
  );

  const description = $derived(getRiskDescription(revisions[0]?.risk ?? ""));
  const architectures = $derived(
    [...new Set(revisions.map((r) => r.architecture).filter(Boolean))].sort(),
  );
  const visibleRevisions = $derived(
    revisions.filter(
      (r) => !architectureFilter || r.architecture === architectureFilter,
    ),
  );

  export const showModal = () => {
    architectureFilter = "";
    panel?.showModal();
  };
</script>

<SidePanel bind:this={panel} class={componentCssClassName}>
  {#snippet children(_commandfor, close)}
    <div class="rock-channel-panel__content">
      <div class="rock-channel-panel__header">
        <Heading level={3}>{channelTag}</Heading>
        <button
          type="button"
          class="rock-channel-panel__close"
          onclick={close}
          aria-label="Close the channel panel"
        >
          <CloseIcon />
        </button>
      </div>

      <div class="rock-channel-panel__intro-group">
        <Heading level={4}>Channel information</Heading>
        <p class="rock-channel-panel__intro">{description}</p>
      </div>

      {#if architectures.length > 1}
        <label class="rock-channel-panel__filter">
          <span>Architecture</span>
          <SelectInput
            class="app-inline-select"
            bind:value={architectureFilter}
            options={[
              { value: "", label: "All" },
              ...architectures.map((value) => ({ value, label: value })),
            ]}
          />
        </label>
      {/if}

      {#if visibleRevisions.length === 0}
        <p class="rock-channel-panel__empty">No revisions available yet.</p>
      {:else}
        <Table>
          <thead>
            <tr>
              <th scope="col"><SmallCaps>Revision</SmallCaps></th>
              <th scope="col"><SmallCaps>Architecture</SmallCaps></th>
              <th scope="col"><SmallCaps>Size</SmallCaps></th>
              <th scope="col"><SmallCaps>SBOM</SmallCaps></th>
              <th scope="col"><SmallCaps>Updated</SmallCaps></th>
              <th scope="col"><SmallCaps>Digest</SmallCaps></th>
            </tr>
          </thead>
          <tbody>
            {#each visibleRevisions as row (`${row.revision}|${row.architecture}`)}
              <tr>
                <td>
                  {#if row.revision != null}{row.revision}{:else}<EmptyCell />{/if}
                </td>
                <td>
                  {#if row.architecture}{row.architecture}{:else}<EmptyCell />{/if}
                </td>
                <td>
                  {#if row.size != null}
                    {formatFileSize(row.size)}
                  {:else}
                    <EmptyCell />
                  {/if}
                </td>
                <td>
                  {#each row.sboms as sbom (sbom.url)}
                    <div>
                      <Link
                        href={sbom.url}
                        download
                        title={sbom.format}
                        aria-label={`Download ${sbom.format} SBOM for ${row.architecture} revision ${row.revision}`}
                      >
                        {row.sboms.length > 1 ? `Download (${sbom.format})` : "Download"}
                      </Link>
                    </div>
                  {:else}
                    <EmptyCell />
                  {/each}
                </td>
                <td>
                  {#if row.updated}
                    <DateTime date={row.updated} formatter={DATE_FORMATTER} />
                  {:else}
                    <EmptyCell />
                  {/if}
                </td>
                <td class="rock-channel-panel__digest-cell">
                  {#if row.digest}
                    {@render digestCell(row.digest, row.revision)}
                  {:else}
                    <EmptyCell />
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </Table>
      {/if}
    </div>
  {/snippet}
</SidePanel>

{#snippet digestCell(digest: string, revision: number | null)}
  <span class="rock-channel-panel__digest">
    <span class="rock-channel-panel__digest-text">{digest}</span>
    <CopyButton
      value={digest}
      label={`Copy the digest for revision ${revision}`}
    />
  </span>
{/snippet}
