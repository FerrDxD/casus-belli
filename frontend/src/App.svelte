<script lang="ts">
  import { gs } from './lib/gameState.svelte.js';
  // Home is the landing route and stays in the initial bundle for LCP.
  // Every other route is split into its own chunk and fetched on demand.
  import Home from './routes/Home.svelte';
</script>

<svelte:head>
  <title>Casus Belli — Argument Warfare</title>
  <meta name="description" content="Game debat turn-based di mana kualitas argumenmu menentukan kekuatan pasukan di medan perang. Lawan AI atau pemain lain." />
</svelte:head>

{#snippet routeSkeleton()}
  <div class="route-skeleton" role="status" aria-live="polite" aria-label="Memuat halaman">
    <div class="route-skeleton-panel">
      <span class="route-skeleton-line w-60"></span>
      <span class="route-skeleton-line w-40"></span>
      <span class="route-skeleton-block"></span>
      <span class="route-skeleton-line w-80"></span>
      <span class="route-skeleton-line w-30"></span>
    </div>
  </div>
{/snippet}

{#if gs.phase === 'home'}
  <Home />
{:else if gs.phase === 'create'}
  {#await import('./routes/CreateGame.svelte')}
    {@render routeSkeleton()}
  {:then module}
    <module.default />
  {:catch}
    <div class="route-error" role="alert">Gagal memuat halaman. Muat ulang untuk mencoba lagi.</div>
  {/await}
{:else if gs.phase === 'campaign'}
  {#await import('./routes/Campaign.svelte')}
    {@render routeSkeleton()}
  {:then module}
    <module.default />
  {:catch}
    <div class="route-error" role="alert">Gagal memuat halaman. Muat ulang untuk mencoba lagi.</div>
  {/await}
{:else if gs.phase === 'game'}
  {#await import('./routes/Game.svelte')}
    {@render routeSkeleton()}
  {:then module}
    <module.default />
  {:catch}
    <div class="route-error" role="alert">Gagal memuat halaman. Muat ulang untuk mencoba lagi.</div>
  {/await}
{:else if gs.phase === 'finished'}
  {#await import('./routes/Finished.svelte')}
    {@render routeSkeleton()}
  {:then module}
    <module.default />
  {:catch}
    <div class="route-error" role="alert">Gagal memuat halaman. Muat ulang untuk mencoba lagi.</div>
  {/await}
{/if}

<style>
  .route-skeleton {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 1.5rem;
  }

  .route-skeleton-panel {
    width: min(560px, 100%);
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    padding: 1.5rem;
    border-radius: 20px;
    background: rgba(20, 20, 34, 0.82);
    border: 1px solid rgba(245, 200, 66, 0.18);
  }

  .route-skeleton-line,
  .route-skeleton-block {
    display: block;
    border-radius: 8px;
    background: linear-gradient(90deg, #141422 25%, #1c1c2e 50%, #141422 75%);
    background-size: 200% 100%;
    animation: route-shimmer 1.2s linear infinite;
  }

  .route-skeleton-line { height: 14px; }
  .route-skeleton-block { height: 180px; border-radius: 14px; }
  .w-30 { width: 30%; }
  .w-40 { width: 40%; }
  .w-60 { width: 60%; }
  .w-80 { width: 80%; }

  .route-error {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 1.5rem;
    color: #e8d5a3;
    text-align: center;
  }

  @keyframes route-shimmer {
    to { background-position: -200% 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .route-skeleton-line,
    .route-skeleton-block { animation: none; }
  }
</style>
