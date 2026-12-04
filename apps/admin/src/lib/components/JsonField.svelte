<script lang="ts">
  let {
    value,
    label,
    onchange,
  }: { value: unknown; label: string; onchange: (value: unknown) => void } = $props();
  let text = $state(''),
    last = '';
  $effect(() => {
    const serialized = JSON.stringify(value ?? null, null, 2);
    if (serialized !== last) {
      text = serialized;
      last = serialized;
    }
  });
  function input(event: Event) {
    const target = event.currentTarget as HTMLTextAreaElement;
    text = target.value;
    try {
      const parsed = text.trim() ? JSON.parse(text) : undefined;
      last = JSON.stringify(parsed ?? null, null, 2);
      target.setCustomValidity('');
      onchange(parsed);
    } catch {
      target.setCustomValidity('Enter valid JSON before saving.');
    }
  }
</script>

<textarea aria-label={label} rows="6" value={text} oninput={input} spellcheck="false"
></textarea><span class="field-hint">
  Enter a JSON value. Invalid JSON must be corrected before saving.
</span>

<style>
  textarea {
    font-family: ui-monospace, monospace;
    font-size: 0.875rem !important;
  }
</style>
