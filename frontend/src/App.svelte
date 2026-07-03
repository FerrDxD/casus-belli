<script lang="ts">
  import { gs } from './lib/gameState.svelte.js';
  import Home from './routes/Home.svelte';
  import CreateGame from './routes/CreateGame.svelte';
  import Game from './routes/Game.svelte';
  import Finished from './routes/Finished.svelte';
  import Campaign from './routes/Campaign.svelte';
</script>

<svelte:head>
  <title>Casus Belli — Argument Warfare</title>
  <meta name="description" content="Game debat turn-based di mana kualitas argumenmu menentukan kekuatan pasukan di medan perang. Lawan AI atau pemain lain." />
</svelte:head>

{#if gs.phase === 'home'}
  <Home />
{:else if gs.phase === 'create'}
  <CreateGame />
{:else if gs.phase === 'campaign'}
  <Campaign />
{:else if gs.phase === 'game'}
  <Game />
{:else if gs.phase === 'finished'}
  <Finished />
{/if}
