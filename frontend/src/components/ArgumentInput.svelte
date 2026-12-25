<script lang="ts">
  let {
    argument = $bindable(''),
    disabled = false,
    loading = false,
    onSubmit,
    artilleryCooldown = 0,
  }: {
    argument: string;
    disabled?: boolean;
    loading?: boolean;
    onSubmit: () => void;
    artilleryCooldown?: number;
  } = $props();
 
  const MIN_WORDS = 20;
  const MAX_WORDS = 150;
 
  let wordCount = $derived(
    argument.trim() === '' ? 0 : argument.trim().split(/\s+/).length
  );
 
  let charCount = $derived(argument.length);
 
  let isValid = $derived(wordCount >= MIN_WORDS && wordCount <= MAX_WORDS);
 
  let progressPercent = $derived(
    Math.min(100, (wordCount / MIN_WORDS) * 100)
  );
 
  let wordCountColor = $derived(
    wordCount > MAX_WORDS
      ? 'var(--red)'
      : wordCount >= MIN_WORDS
      ? 'var(--green)'
      : 'rgba(232, 213, 163, 0.5)'
  );
 
  // ── Speech to Text (Web Speech API) ──
  let isListening = $state(false);
  let speechSupported = $state(false);
  let recognition: any = null;
  let interimText = $state('');
  let lastSpeechRound = $state(0); // Track the round when speech was last active
  let isSpeechResetting = $state(false); // Flag to indicate if speech is in a reset state
 
  $effect(() => {
    if (typeof window !== 'undefined') {
      const gameState = (window as any).gs;
      const roundNumber = gameState?.game?.roundNumber ?? 0;
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        // Only initialize speech recognition if we're in an active rotation and not resetting
        if (!lastSpeechRound || lastSpeechRound < roundNumber) {
          speechSupported = true;
          recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'id-ID';
 
          recognition.onresult = (event: any) => {
            let currentInterim = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
              if (event.results[i].isFinal) {
                const finalTxt = event.results[i][0].transcript.trim();
                argument = (argument.trim() ? argument.trim() + ' ' : '') + finalTxt + '. ';
                interimText = '';
              } else {
                currentInterim += event.results[i][0].transcript;
              }
            }
            interimText = currentInterim;
          };
 
          recognition.onerror = (e: any) => {
            console.error('Speech recognition error:', e);
            isListening = false;
            interimText = '';
          };
 
          recognition.onend = () => {
            isListening = false;
            interimText = '';
          };
        }
      }
    }
  });
 
  // Reset speech state when round changes or when explicitly resetting
  $effect(() => {
    if (typeof window === 'undefined') return;

    const roundNumber = (window as any).gs?.game?.roundNumber ?? 0;
    if (lastSpeechRound !== roundNumber) {
      // Round changed - reset speech state
      lastSpeechRound = roundNumber;
      isListening = false;
      interimText = '';
      // Don't immediately reset speechSupported, let it be reinitialized in the next effect run
    }
  });
 
  // Watch for explicit reset (e.g., when game state changes)
  $effect(() => {
    if (isSpeechResetting) {
      isListening = false;
      interimText = '';
      recognition = null;
      speechSupported = false;
    }
  });
 
  function toggleSpeech() {
    if (!recognition) return;
    if (isListening) {
      recognition.stop();
      isListening = false;
      interimText = '';
    } else {
      try {
        // Only start recognition if we're in a valid state
        if (speechSupported && !isSpeechResetting) {
          recognition.start();
          isListening = true;
        }
      } catch (e) {
        console.error('Failed to start speech recognition:', e);
      }
    }
  }
 
  function handleKey(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (isValid && !disabled && !loading) onSubmit();
    }
  }
</script>
 
  <div class="command-desk">
    <div class="desk-header">
      <div class="header-left">
        <span class="desk-icon">📜</span>
        <span class="desk-title">Gulungan Dekret Argumen</span>
      </div>
 
      <div class="header-right">
        {#if speechSupported}
          <button
            type="button"
            class="btn-speech {isListening ? 'listening' : ''}"
            onclick={toggleSpeech}
            disabled={disabled || loading}
            title="Berpidato dengan mikrofon"
          >
            <span class="mic-ico">{isListening ? '🔴' : '🎙️'}</span>
            <span class="mic-txt">{isListening ? 'Merekam Orasi...' : 'Orasi Suara (Mic)'}</span>
            {#if isListening}
              <span class="pulse-ring"></span>
            {/if}
          </button>
        {/if}
 
        {#if artilleryCooldown > 0}
          <div class="cooldown-badge">
            <span class="cooldown-icon">⏳</span>
            <span>Artileri Siap: <strong>{artilleryCooldown} Giliran</strong></span>
          </div>
        {:else}
          <div class="cooldown-badge ready">
            <span class="cooldown-icon">💣</span>
            <span>Artileri Siap!</span>
          </div>
        {/if}
      </div>
    </div>
 
  <div class="textarea-container">
    <textarea
      id="argument-textarea"
      bind:value={argument}
      placeholder="Tuliskan argumenmu di atas perkamen ini, atau tekan tombol 'Orasi Suara' untuk berpidato langsung...
 151: 
      (Tekan Ctrl + Enter untuk langsung mengirim dekret)"
      rows={5}
      {disabled}
      onkeydown={handleKey}
    ></textarea>
 
    {#if isListening && interimText}
      <div class="interim-overlay">
        <span class="interim-label">🗣️ Mendengar:</span>
        <em class="interim-text">"{interimText}..."</em>
      </div>
    {/if}
 
    <div class="word-badge" style="color: {wordCountColor}">
      <span class="count-val">{wordCount}</span>
      <span class="count-sep">/</span>
      <span class="count-max">{MAX_WORDS}</span>
      <span class="count-lbl">kata</span>
    </div>
  </div>
 
  <!-- Progress Bar (min words) -->
  <div class="progress-footer">
    <div class="progress-bar-wrap">
      <div
        class="progress-fill"
        style="
          width: {progressPercent}%;
          background: {wordCount >= MIN_WORDS ? 'var(--green)' : 'var(--gold-warm)'};
        "
      ></div>
    </div>
    <div class="status-labels">
      {#if wordCount < MIN_WORDS}
        <span class="lbl-warn">⚡ Minimal {MIN_WORDS} kata agar dapat diterima hakim (kurang {MIN_WORDS - wordCount} kata)</span>
      {:else if wordCount > MAX_WORDS}
        <span class="lbl-err">⚠ Terlalu panjang ({wordCount - MAX_WORDS} kata kelebihan)</span>
      {:else}
        <span class="lbl-ok">✓ Panjang argumen memenuhi syarat hukum perang</span>
      {/if}
      <span class="lbl-chars">{charCount} karakter</span>
    </div>
  </div>
 
  <!-- Submit Button -->
  <button
    id="btn-submit-argument"
    class="btn-submit-decree {loading ? 'loading' : ''}"
    onclick={() => { if (isListening) { recognition?.stop(); isListening = false; } onSubmit(); }}
    disabled={!isValid || disabled || loading}
  >
    {#if loading}
      <span class="spinner"></span>
      <span class="btn-lbl">Hakim Royal Sedang Menilai Dekretmu...</span>
    {:else}
      <span class="btn-ico">⚔</span>
      <span class="btn-lbl">Kirim Dekret Argumen & Serang!</span>
      <span class="btn-ico">⚔</span>
      <span class="key-hint">Ctrl+↵</span>
    {/if}
  </button>
</div> 
 
<style>
  .command-desk {
    background: linear-gradient(180deg, rgba(28, 28, 46, 0.95) 0%, rgba(20, 20, 34, 0.98) 100%);
    border: 1px solid rgba(245, 200, 66, 0.25);
    border-radius: var(--radius-lg);
    padding: 1.25rem 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(245, 200, 66, 0.1);
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }
 
  .desk-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
  }
 
  .header-left, .header-right {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
 
  .desk-icon { font-size: 1.2rem; }
 
  .desk-title {
    font-family: var(--font-title);
    font-size: 0.85rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--gold-bright);
    font-weight: 700;
  }
 
  /* ── Speech Button ── */
  .btn-speech {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: rgba(52, 152, 219, 0.12);
    border: 1px solid rgba(52, 152, 219, 0.4);
    border-radius: 100px;
    padding: 4px 12px;
    color: #5dade2;
    font-family: var(--font-title);
    font-size: 0.72rem;
    cursor: pointer;
    transition: all 0.2s var(--ease-out);
    position: relative;
  }
 
  .btn-speech:hover:not(:disabled) {
    background: rgba(52, 152, 219, 0.25);
    border-color: #3498db;
    transform: translateY(-1px);
    box-shadow: 0 0 12px rgba(52, 152, 219, 0.3);
  }
 
  .btn-speech.listening {
    background: rgba(231, 76, 60, 0.2);
    border-color: #e74c3c;
    color: #ff8080;
    box-shadow: 0 0 15px rgba(231, 76, 60, 0.4);
    animation: mic-pulse 1s ease-in-out infinite alternate;
  }
 
  @keyframes mic-pulse {
    from { transform: scale(1); }
    to { transform: scale(1.05); }
  }
 
  .pulse-ring {
    position: absolute;
    inset: -3px;
    border: 2px solid #e74c3c;
    border-radius: 100px;
    opacity: 0;
    animation: ring-expand 1.5s ease-out infinite;
  }
 
  @keyframes ring-expand {
    0% { transform: scale(1); opacity: 0.8; }
    100% { transform: scale(1.3); opacity: 0; }
  }
 
  .cooldown-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.72rem;
    padding: 4px 10px;
    background: rgba(231, 76, 60, 0.12);
    border: 1px solid rgba(231, 76, 60, 0.3);
    border-radius: 100px;
    color: #e07070;
    font-family: var(--font-body);
  }
 
  .cooldown-badge.ready {
    background: rgba(46, 204, 113, 0.12);
    border-color: rgba(46, 204, 113, 0.3);
    color: #2ecc71;
  }
 
  .textarea-container {
    position: relative;
  }
 
  textarea {
    width: 100%;
    background: rgba(10, 10, 20, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: var(--radius-md);
    padding: 1.1rem 1.1rem 2.5rem 1.1rem;
    color: var(--parchment);
    font-family: var(--font-lore);
    font-size: 1.05rem;
    line-height: 1.7;
    resize: vertical;
    outline: none;
  }
 
  textarea:focus {
    border-color: rgba(245, 200, 66, 0.5);
    box-shadow: 0 0 0 3px rgba(245, 200, 66, 0.08), 0 0 25px rgba(245, 200, 66, 0.05);
  }
 
  textarea:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
 
  textarea::placeholder {
    color: rgba(232, 213, 163, 0.25);
    font-style: italic;
  }
 
  .interim-overlay {
    position: absolute;
    top: 0.75rem;
    right: 1rem;
    left: 1rem;
    background: rgba(231, 76, 60, 0.15);
    border: 1px dashed rgba(231, 76, 60, 0.4);
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 0.85rem;
    color: #ffb3b3;
    pointer-events: none;
    display: flex;
    gap: 6px;
    align-items: center;
  }
 
  .interim-label { font-weight: 700; flex-shrink: 0; }
  .interim-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
 
  .word-badge {
    position: absolute;
    bottom: 0.75rem;
    right: 1rem;
    font-family: var(--font-title);
    font-size: 0.75rem;
    font-weight: 700;
    pointer-events: none;
    display: flex;
    align-items: baseline;
    gap: 3px;
    background: rgba(0, 0, 0, 0.6);
    padding: 2px 8px;
    border-radius: 4px;
    border: 1px solid rgba(255, 255, 255, 0.05);
  }
 
  .count-lbl { font-size: 0.65rem; font-weight: 400; opacity: 0.7; }
 
  .progress-footer {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
 
  .progress-bar-wrap {
    width: 100%;
    height: 5px;
    background: rgba(255, 255, 255, 0.06);
    border-radius: 100px;
    overflow: hidden;
  }
 
  .progress-fill {
    height: 100%;
    border-radius: 100px;
    transition: width 0.3s var(--ease-out), background 0.3s;
  }
 
  .status-labels {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.75rem;
  }
 
  .lbl-warn { color: var(--gold-bright); font-style: italic; }
  .lbl-err  { color: var(--red); font-weight: 600; }
  .lbl-ok   { color: var(--green); }
  .lbl-chars { color: rgba(232, 213, 163, 0.4); font-size: 0.7rem; }
 
  .btn-submit-decree {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    width: 100%;
    padding: 1rem 1.5rem;
    background: linear-gradient(135deg, #b8860a 0%, var(--gold-bright) 50%, #d4a017 100%);
    border: none;
    border-radius: var(--radius-md);
    font-family: var(--font-title);
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: #0a0a0f;
    cursor: pointer;
    transition: all 0.25s var(--ease-out);
    box-shadow: 0 4px 20px rgba(245, 200, 66, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.3);
    margin-top: 0.25rem;
    overflow: hidden;
  }
 
  .btn-submit-decree::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255, 255, 255, 0.2) 0%, transparent 60%);
    opacity: 0;
    transition: opacity 0.2s;
  }
 
  .btn-submit-decree:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 8px 30px rgba(245, 200, 66, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.4);
  }
 
  .btn-submit-decree:active:not(:disabled) { transform: translateY(0) scale(0.99); }
 
  .btn-submit-decree:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    background: linear-gradient(135deg, #4a3a10 0%, #685310 100%);
    color: rgba(255, 255, 255, 0.3);
    box-shadow: none;
  }
 
  .btn-submit-decree.loading {
    background: linear-gradient(135deg, #7a5a06 0%, #a8880a 100%);
    color: rgba(255, 255, 255, 0.8);
  }
 
  .btn-ico { font-size: 1.1rem; }
 
  .key-hint {
    position: absolute;
    right: 1.25rem;
    font-size: 0.65rem;
    font-family: var(--font-body);
    font-weight: 500;
    background: rgba(0, 0, 0, 0.25);
    color: rgba(0, 0, 0, 0.8);
    padding: 2px 6px;
    border-radius: 4px;
  }
 
  .spinner {
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255, 255, 255, 0.2);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }
 
  @keyframes spin { to { transform: rotate(360deg); } }
 
  @media (max-width: 600px) {
    .command-desk { padding: 1rem 0.75rem; gap: 0.65rem; }
    .desk-header { flex-direction: column; align-items: flex-start; gap: 0.5rem; }
    .status-labels { flex-direction: column; align-items: flex-start; gap: 4px; }
    .btn-submit-decree { font-size: 0.75rem; padding: 0.75rem; }
    .btn-speech { padding: 0.4rem 0.75rem; font-size: 0.65rem; }
  }
</style>