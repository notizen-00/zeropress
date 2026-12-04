<script lang="ts">
  import { send, session } from '$lib/api.svelte';
  import Icon from './Icon.svelte';
  let { configured, ondone }: { configured: boolean; ondone: () => void } = $props();
  let name = $state(''),
    email = $state(''),
    password = $state(''),
    siteTitle = $state('My Site'),
    samples = $state(true),
    busy = $state(false),
    error = $state(''),
    showPassword = $state(false);
  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = '';
    try {
      const result = await send(configured ? 'auth/login' : 'auth/setup', {
        name,
        email,
        password,
        siteTitle,
        samples,
      });
      session.user = result.user;
      session.csrf = result.csrf;
      ondone();
    } catch (e: any) {
      error = e.message;
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>{configured ? 'Log In' : 'Installation'} ‹ ZeroPress</title></svelte:head>
<div class="auth-page">
  <a href="/" class="auth-logo" aria-label="ZeroPress">ZeroPress</a>
  <p class="auth-caption">Your space to write, refine, and publish.</p>
  <main class="auth-form">
    <h1>{configured ? 'Log In' : 'Set Up Your Site'}</h1>
    {#if error}<div class="form-error" role="alert">{error}</div>{/if}
    <form onsubmit={submit}>
      {#if !configured}<label
          >Your name<input bind:value={name} autocomplete="name" maxlength="100" required /></label
        ><label>Site name<input bind:value={siteTitle} maxlength="100" required /></label>{/if}
      <label
        >Email address<input type="email" bind:value={email} autocomplete="email" required /></label
      ><label
        >Password
        <div class="password-field">
          <input
            type={showPassword ? 'text' : 'password'}
            bind:value={password}
            autocomplete={configured ? 'current-password' : 'new-password'}
            minlength="10"
            maxlength="200"
            required
          /><button
            type="button"
            class="icon-btn"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            onclick={() => (showPassword = !showPassword)}><Icon name="eye" size={20} /></button
          >
        </div></label
      >
      {#if !configured}<label class="check-label"
          ><input type="checkbox" bind:checked={samples} />Include sample content</label
        >{/if}<button class="btn primary auth-submit" disabled={busy}
        >{busy ? 'Please wait…' : configured ? 'Log In' : 'Install ZeroPress'}</button
      >
    </form>
  </main>
  <p class="auth-links">ZeroPress content management</p>
</div>
