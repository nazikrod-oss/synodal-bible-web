import { drawQuoteCard, quoteTextAlternative, tryClipboard, isShareCancellation } from './quote-card.mjs';
import { POSITION_RATIO, makeReaderPosition, speechVoices, chooseSpeechVoice, isSpokenVerse, moveSpeechCursor } from './reading-tools.mjs';

export function createReadingActions({ $, state, TRANSLATIONS, getBible, getBook, readVerseContext,
    formatVerseText, showToast, saveState, makeMiniSvg, renderChapter, scrollToReaderAnchor,
    syncReaderScrollState, captureReaderAnchor }) {
  let ttsActive = false;
  // Quote preview, copy and sharing. No data leaves the page until a share action.
  let quotePreview = null;

  function editionTitle(translationId = state.translationId) {
    return TRANSLATIONS.find(item => item.id === translationId)?.title || '';
  }

  function showCopyFallback(text) {
    const dialog = $('dlg-copy-text');
    const field = $('copy-fallback-text');
    field.value = text;
    if (!dialog.open) dialog.showModal();
    field.focus({ preventScroll: true });
    field.select();
  }

  async function copyReadingText(text, feedbackId = '') {
    const writer = navigator.clipboard?.writeText?.bind(navigator.clipboard);
    if (await tryClipboard(writer, text)) {
      if (feedbackId && $(feedbackId)) $(feedbackId).textContent = 'Скопировано';
      else showToast('Скопировано');
      return true;
    }
    if (feedbackId && $(feedbackId)) $(feedbackId).textContent = 'Автокопирование недоступно';
    showCopyFallback(text);
    return false;
  }

  function shareQuoteCard(text, ref, translationId = state.translationId) {
    const caption = [ref, editionTitle(translationId)].filter(Boolean).join(' · ');
    const dialog = $('dlg-quote-preview');
    const canvas = $('quote-preview-canvas');
    const description = $('quote-preview-plain');
    const status = $('quote-preview-status');
    quotePreview = { text, ref, caption, plain: quoteTextAlternative(text, caption), blob: null };
    const preview = quotePreview;
    description.textContent = quotePreview.plain;
    status.textContent = '';
    $('quote-preview-copy').disabled = false;
    const cs = getComputedStyle(document.documentElement);
    let drawable = false;
    try {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawQuoteCard(ctx, text, caption, {
          backgroundTop: cs.getPropertyValue('--bg-top').trim(),
          backgroundBottom: cs.getPropertyValue('--bg-bottom').trim(),
          text: cs.getPropertyValue('--text-primary').trim(),
          accent: cs.getPropertyValue('--accent').trim(),
        });
        drawable = true;
      }
    } catch { status.textContent = 'Изображение недоступно. Текст можно скопировать полностью.'; }
    canvas.hidden = !drawable;
    $('quote-preview-save').disabled = true;
    $('quote-preview-share').disabled = drawable;
    if (drawable) {
      try {
        canvas.toBlob(blob => {
          if (preview !== quotePreview) return;
          preview.blob = blob;
          $('quote-preview-save').disabled = !blob;
          $('quote-preview-share').disabled = false;
          if (!blob) status.textContent = 'PNG недоступен. Полный текст можно скопировать.';
        }, 'image/png');
      } catch {
        $('quote-preview-share').disabled = false;
        status.textContent = 'PNG недоступен. Полный текст можно скопировать.';
      }
    }
    if (!dialog.open) dialog.showModal();
  }

  function downloadQuoteImage(blob, name) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 12000);
  }

  async function saveQuoteImage(share = false) {
    const preview = quotePreview;
    if (!preview) return;
    const status = $('quote-preview-status');
    const blob = preview.blob;
    if (!blob && share) { await shareText(preview.plain, preview.ref, 'quote-preview-status'); return; }
    if (!blob) {
      status.textContent = 'Не удалось создать PNG. Полный текст доступен для копирования.';
      return;
    }
    const name = 'verse-' + preview.ref.replace(/[^A-Za-zА-Яа-яЁё0-9]+/g, '_').slice(0, 100) + '.png';
    if (share) {
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: preview.caption });
          return;
        } catch (error) {
          if (isShareCancellation(error)) return;
        }
      }
      await shareText(preview.plain, preview.ref, 'quote-preview-status');
      return;
    }
    downloadQuoteImage(blob, name);
    status.textContent = 'Скачивание PNG запущено.';
  }

  // TTS + Mini-Player Bar; cloud voices require an explicit selection.
  let ttsPaused = false;
  let ttsCursor = null;
  let ttsUtterance = null;
  let ttsGeneration = 0;
  // A preference (including one in an imported backup) never grants permission to use a remote voice.
  const allowedNetworkVoices = new Set();

  function consentToNetworkVoice(voice) {
    if (!voice || voice.localService === true || allowedNetworkVoices.has(voice.voiceURI)) return true;
    if (!confirm('Сетевой голос отправляет текст озвучиваемых стихов сервису устройства. Использовать его в этой вкладке?')) return false;
    allowedNetworkVoices.add(voice.voiceURI);
    return true;
  }

  function selectedSpeechVoice() {
    const voices = window.speechSynthesis?.getVoices?.() || [];
    const chosen = chooseSpeechVoice(voices, state.ttsVoiceURI, navigator.onLine);
    if (chosen && chosen.localService !== true && !allowedNetworkVoices.has(chosen.voiceURI)) {
      return chooseSpeechVoice(voices, '', navigator.onLine);
    }
    return chosen;
  }

  function updateSpeechOptions() {
    const select = $('tts-voice-select');
    const status = $('tts-voice-status');
    if (!select || !status) return;
    const voices = speechVoices(window.speechSynthesis?.getVoices?.() || []);
    const options = [new Option('Автоматически: только локальный русский голос', '')];
    for (const voice of voices) {
      const net = voice.localService !== true;
      const option = new Option(voice.name + (net ? ' · сетевой' : ' · локальный'), voice.voiceURI);
      if (net && navigator.onLine === false && voice.voiceURI !== state.ttsVoiceURI) option.disabled = true;
      options.push(option);
    }
    if (state.ttsVoiceURI && !options.some(o => o.value === state.ttsVoiceURI)) {
      const unavailable = new Option('Выбранный голос недоступен', state.ttsVoiceURI);
      unavailable.disabled = true;
      options.push(unavailable);
    }
    select.replaceChildren(...options);
    select.value = state.ttsVoiceURI || '';
    select.disabled = !window.speechSynthesis;
    const voice = chooseSpeechVoice(voices, state.ttsVoiceURI, navigator.onLine);
    status.textContent = !window.speechSynthesis ? 'Этот браузер не поддерживает озвучку.' :
      voice?.localService ? 'Локальный голос: работает без отправки текста сервису озвучки.' :
      voice ? 'Сетевой голос отправляет текст сервису устройства. Приложение просит подтверждение в каждой новой вкладке.' :
      'Нет доступного локального русского голоса. Установите его в настройках устройства или выберите сетевой вручную.';
  }

  function syncTtsButtons() {
    const toggle = $('btn-tts-toggle');
    const pause = $('btn-tts-pause');
    toggle.classList.toggle('is-active', ttsActive);
    toggle.setAttribute('aria-pressed', String(ttsActive));
    toggle.setAttribute('aria-label', ttsActive ? 'Остановить озвучку' : 'Озвучить с видимого стиха');
    pause.replaceChildren(makeMiniSvg(ttsPaused ? 'play' : 'pause'));
    pause.setAttribute('aria-label', ttsPaused ? 'Продолжить озвучку' : 'Приостановить озвучку');
    $('tts-mini-bar').hidden = !ttsActive;
  }

  function stopTts() {
    ++ttsGeneration;
    ttsActive = false;
    ttsPaused = false;
    ttsCursor = null;
    ttsUtterance = null;
    window.speechSynthesis?.cancel();
    syncTtsButtons();
    for (const el of document.querySelectorAll('.verse-item.is-speaking')) el.classList.remove('is-speaking');
  }

  function spokenVerseText(raw, number, chapter, verse) {
    return formatVerseText(raw, getBook(number), chapter, verse);
  }

  function speechStep(from, direction, nextChapter = Boolean(state.ttsAutoNext)) {
    return moveSpeechCursor(getBible(), from, direction, {
      autoNext: nextChapter,
      accept: (raw, number, chapter, verse) => isSpokenVerse(spokenVerseText(raw, number, chapter, verse))
    });
  }

  function speakReadingVerse() {
    if (!ttsActive || ttsPaused || !ttsCursor || ttsCursor.translationId !== state.translationId) return;
    const selection = selectedSpeechVoice();
    if (!selection || typeof window.SpeechSynthesisUtterance !== 'function') {
      stopTts();
      showToast('Нет доступного русского голоса. Откройте настройки озвучки.');
      return;
    }
    const { bookNr, chIdx, vIdx } = ttsCursor;
    const book = getBook(bookNr);
    const raw = book?.chapters?.[chIdx]?.[vIdx];
    if (typeof raw !== 'string') { stopTts(); return; }
    const text = spokenVerseText(raw, bookNr, chIdx, vIdx);
    if (!isSpokenVerse(text)) { moveTts(1); return; }
    const caption = book.name + ' ' + (chIdx + 1) + ':' + (vIdx + 1);
    $('tts-mini-label').textContent = caption;
    $('btn-tts-prev').disabled = !speechStep(ttsCursor, -1);
    $('btn-tts-next').disabled = !speechStep(ttsCursor, 1);
    if (!$('verses-list').querySelector('.chapter-block[data-book-nr="' + bookNr + '"][data-ch-idx="' + chIdx + '"]')) {
      state.bookNr = bookNr;
      state.chapterIdx = chIdx;
      renderChapter(vIdx, null, { resume: true, viewportRatio: POSITION_RATIO });
    }
    for (const el of document.querySelectorAll('.verse-item.is-speaking')) el.classList.remove('is-speaking');
    const row = $('verses-list').querySelector('.chapter-block[data-book-nr="' + bookNr + '"][data-ch-idx="' + chIdx + '"] [data-vidx="' + vIdx + '"]');
    if (row) {
      row.classList.add('is-speaking');
      scrollToReaderAnchor(ttsCursor);
      syncReaderScrollState(false);
    }
    syncTtsButtons();
    const mine = ++ttsGeneration;
    const speaker = window.speechSynthesis;
    speaker.cancel();
    if (speaker.paused) speaker.resume();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = selection.lang;
    utterance.voice = selection;
    utterance.rate = state.ttsRate;
    ttsUtterance = utterance;
    utterance.onend = () => {
      if (mine !== ttsGeneration || !ttsActive) return;
      ttsUtterance = null;
      if (!ttsPaused) moveTts(1);
    };
    utterance.onerror = () => {
      if (mine !== ttsGeneration || !ttsActive) return;
      ttsUtterance = null;
      if (!ttsPaused) { stopTts(); showToast('Не удалось озвучить стих этим голосом.'); }
    };
    try { speaker.speak(utterance); }
    catch { stopTts(); showToast('Озвучка не запустилась.'); }
  }

  function moveTts(direction) {
    if (!ttsActive || !ttsCursor) return;
    const next = speechStep(ttsCursor, direction);
    if (!next) {
      if (direction > 0) stopTts();
      return;
    }
    ttsCursor = next;
    ttsPaused = false;
    speakReadingVerse();
  }

  function toggleTtsPause() {
    if (!ttsActive || !ttsCursor) return;
    ttsPaused = !ttsPaused;
    if (ttsPaused) {
      try { window.speechSynthesis.pause(); } catch { /* Some engines support only restart. */ }
    } else if (ttsUtterance && window.speechSynthesis.paused) {
      try { window.speechSynthesis.resume(); }
      catch { speakReadingVerse(); }
    } else {
      speakReadingVerse();
    }
    syncTtsButtons();
  }

  function startTts(at) {
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
      showToast('Озвучка в этом браузере недоступна.');
      return;
    }
    if (!at || at.translationId !== state.translationId) return;
    const entry = speechStep(at, 0, false);
    if (!entry) {
      showToast('Нет текста для озвучки в выбранном месте.');
      return;
    }
    const candidate = chooseSpeechVoice(window.speechSynthesis.getVoices(), state.ttsVoiceURI, navigator.onLine);
    if (!consentToNetworkVoice(candidate) && !selectedSpeechVoice()) {
      showToast('Сетевой голос не запущен.');
      return;
    }
    ttsCursor = entry;
    ttsActive = true;
    ttsPaused = false;
    speakReadingVerse();
  }

  function toggleTts() {
    if (ttsActive) { stopTts(); return; }
    const from = captureReaderAnchor() || makeReaderPosition(state.translationId, state.bookNr, state.chapterIdx, 0);
    startTts(from);
  }

  async function shareText(text, title = '', feedbackId = '') {
    if (navigator.share) {
      try { await navigator.share(title ? { title, text } : { text }); return true; }
      catch (error) { if (isShareCancellation(error)) return false; }
    }
    return copyReadingText(text, feedbackId);
  }

  function bind() {
    $('btn-tts-toggle').addEventListener('click', toggleTts);
    $('btn-tts-prev').addEventListener('click', () => moveTts(-1));
    $('btn-tts-next').addEventListener('click', () => moveTts(1));
    $('btn-tts-pause').addEventListener('click', toggleTtsPause);
    $('btn-tts-stop').addEventListener('click', stopTts);
    $('btn-verse-listen').addEventListener('click', () => {
      const activeVerseCtx = readVerseContext();
      if (!activeVerseCtx) return;
      const at = makeReaderPosition(activeVerseCtx.edition, activeVerseCtx.book.nr, activeVerseCtx.chIdx, activeVerseCtx.vIdx);
      $('dlg-verse').close();
      startTts(at);
    });
    $('quote-preview-copy').addEventListener('click', () => quotePreview && copyReadingText(quotePreview.plain, 'quote-preview-status'));
    $('quote-preview-save').addEventListener('click', () => saveQuoteImage(false));
    $('quote-preview-share').addEventListener('click', () => saveQuoteImage(true));
    window.speechSynthesis?.addEventListener?.('voiceschanged', updateSpeechOptions);
    window.addEventListener('online', updateSpeechOptions);
    window.addEventListener('offline', () => {
      updateSpeechOptions();
      if (ttsActive && ttsUtterance?.voice?.localService !== true) stopTts();
    });
    $('tts-voice-select').addEventListener('change', async (event) => {
      const wanted = event.target.value;
      const voice = speechVoices(window.speechSynthesis?.getVoices?.() || []).find(item => item.voiceURI === wanted);
      if (!consentToNetworkVoice(voice)) {
        updateSpeechOptions();
        return;
      }
      const previous = state.ttsVoiceURI;
      state.ttsVoiceURI = wanted;
      if (await saveState() === false) state.ttsVoiceURI = previous;
      if (ttsActive) stopTts();
      updateSpeechOptions();
    });
    $('chk-tts-auto-next').addEventListener('change', async (event) => {
      const previous = state.ttsAutoNext;
      state.ttsAutoNext = event.target.checked;
      if (await saveState() === false) {
        state.ttsAutoNext = previous;
        event.target.checked = previous;
      }
    });
  }

  return {
    bind, editionTitle, shareQuoteCard, copyReadingText, shareText, stopTts, updateSpeechOptions,
    isSpeaking: () => ttsActive,
  };
}
