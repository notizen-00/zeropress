<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { api, send } from '$lib/api.svelte';
  let {
    themeId,
    kind,
    documentId,
    blockId,
    revision,
    resumeId,
    beforesend,
    onapply,
    onclose,
  }: {
    themeId: string;
    kind: 'templates' | 'parts' | 'patterns';
    documentId: string;
    blockId?: string;
    revision: number;
    resumeId?: string;
    beforesend: () => Promise<boolean>;
    onapply: (generationId: string) => Promise<void>;
    onclose: () => void;
  } = $props();
  let prompt = $state(''),
    review = $state<any>(null),
    jobId = $state(''),
    result = $state<any>(null),
    busy = $state(false),
    error = $state('');
  async function prepare() {
    busy = true;
    error = '';
    review = null;
    result = null;
    try {
      if (!(await beforesend())) return;
      await tick();
      review = await send('v1/ai/selection', { themeId, kind, documentId, blockId, revision });
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
  async function generate() {
    if (!review || prompt.trim().length < 10) {
      error = 'Describe the change in at least 10 characters.';
      return;
    }
    busy = true;
    error = '';
    result = null;
    try {
      if (revision !== review.target.revision)
        throw new Error('The draft changed. Review the selection again.');
      const job = await send(
        'v1/ai/' +
          (review.target.blockId
            ? 'modify/block'
            : review.target.kind === 'patterns'
              ? 'generate/pattern'
              : 'generate/template'),
        {
          prompt,
          target: {
            ...review.target,
            selectionHash: review.selectionHash,
            destinationId: review.destinationId,
          },
        },
      );
      jobId = job.id;
    } catch (cause: any) {
      error = cause.message;
      busy = false;
    }
  }
  onMount(() => {
    if (resumeId) void resume();
    const timer = setInterval(async () => {
      if (!jobId) return;
      try {
        const jobs = await api<any[]>('ai/generations'),
          job = jobs.find((item) => item.id === jobId);
        if (job?.status === 'completed') {
          result = job;
          jobId = '';
          busy = false;
        } else if (job?.status === 'failed') {
          error = job.error;
          jobId = '';
          busy = false;
        }
      } catch (cause: any) {
        error = cause.message;
        jobId = '';
        busy = false;
      }
    }, 2000);
    return () => clearInterval(timer);
  });
  async function resume() {
    busy = true;
    error = '';
    try {
      const jobs = await api<any[]>('ai/generations'),
        job = jobs.find((job) => job.id === resumeId);
      if (
        !job?.target ||
        job.target.themeId !== themeId ||
        job.target.kind !== kind ||
        job.target.documentId !== documentId ||
        (job.target.blockId || '') !== (blockId || '')
      )
        throw new Error('This proposal belongs to a different selection.');
      if (job.approvedId) throw new Error('This proposal has already been applied.');
      if (job.target.revision !== revision)
        throw new Error('The draft changed. Review the current selection and generate again.');
      review = await send('v1/ai/selection', { themeId, kind, documentId, blockId, revision });
      if (review.selectionHash !== job.target.selectionHash)
        throw new Error('Dataset approvals changed. Review and generate again.');
      prompt = job.prompt;
      if (job.status === 'completed') result = job;
      else if (['queued', 'building'].includes(job.status)) jobId = job.id;
      else throw new Error(job.error || 'This proposal is not available.');
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = !!jobId;
    }
  }
  async function approve() {
    if (!result) return;
    busy = true;
    error = '';
    try {
      if (revision !== review.target.revision || !(await beforesend()))
        throw new Error('The draft changed. Generate again before applying.');
      await onapply(result.id);
      result = null;
      review = null;
    } catch (cause: any) {
      error = cause.message;
    } finally {
      busy = false;
    }
  }
</script>

<section class="panel theme-ai" aria-label="AI inline editing">
  <div class="ai-heading">
    <h3>AI edit</h3>
    <button class="button" onclick={onclose}>Close AI edit</button>
  </div>
  <p>
    Choose a block for a focused edit, or leave the selection empty to replace this document’s
    blocks. Results require approval and stay in draft.
  </p>
  <label
    >Requested change<textarea
      bind:value={prompt}
      rows="3"
      maxlength="10000"
      placeholder="Describe what should change in this selection"
    ></textarea></label
  >
  <button class="button" disabled={busy} onclick={prepare}>Review selection and destination</button>
  {#if review}
    <p>
      Send this selection to <strong
        >{review.destination.provider} · {review.destination.model}</strong
      >
      at <strong>{review.destination.host}</strong>. Only the displayed content, your request, and
      theme tokens/block schemas are included. Private draft text may be sent.
    </p>
    <details open>
      <summary
        >Content to send: {review.target.documentId}{review.target.blockId
          ? ' / ' + review.target.blockId
          : ''}</summary
      >
      <pre>{JSON.stringify(review.selected, null, 2)}</pre>
    </details>
    {#if review.schemas.length}<details open>
        <summary>Approved dataset schemas (no rows)</summary>
        <pre>{JSON.stringify(review.schemas, null, 2)}</pre>
      </details>{/if}
    <button
      class="button primary"
      disabled={busy || prompt.trim().length < 10 || revision !== review.target.revision}
      onclick={generate}>Generate and send selection</button
    >
  {/if}
  {#if busy}<p role="status">{jobId ? 'Generating proposal…' : 'Preparing…'}</p>{/if}
  {#if error}<p class="notice error" role="alert">{error}</p>{/if}
  {#if result}<details open>
      <summary>Proposed blocks</summary>
      <pre>{JSON.stringify(result.result.blocks, null, 2)}</pre>
    </details>
    <button class="button primary" disabled={busy} onclick={approve}>Apply proposal to draft</button
    ><button
      class="button"
      disabled={busy}
      onclick={() => {
        result = null;
      }}>Discard proposal</button
    >{/if}
</section>

<style>
  .theme-ai {
    padding: 16px;
    margin-bottom: 12px;
  }
  .ai-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  h3 {
    margin: 0;
  }
  p,
  summary {
    font-size: 13px;
    line-height: 1.6;
  }
  label {
    display: grid;
    gap: 6px;
    margin: 12px 0;
    font-size: 13px;
  }
  textarea {
    width: 100%;
  }
  pre {
    max-height: 280px;
    overflow: auto;
    font-size: 12px;
    padding: 12px;
    background: var(--bg);
  }
  button {
    margin: 8px 4px 0 0;
  }
</style>
