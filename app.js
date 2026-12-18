/* ==========================================================
   VOCAB DECK - Application Logic (100% Offline / LocalStorage)
   ========================================================== */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    INITIALIZED: 'vocab_app_initialized',
    DECKS: 'vocab_app_decks',
    RATINGS: 'vocab_app_ratings',
    STUDIED: 'vocab_app_studied',
    PROGRESS: 'vocab_app_progress',
    SETTINGS: 'vocab_app_settings'
  };

  const SECTION_SIZE = 100;

  // ---------- 永続データ状態 ----------
  const store = {
    decks: [],
    ratings: {},   // { [deckId]: { [wordId]: 0..3 } }
    studied: {},   // { [deckId]: { [wordId]: true } }
    progress: {},  // { [deckId]: { [courseKey]: index } }
    settings: {
      random: false,
      resume: true
    }
  };

  // ---------- 画面・セッション状態 ----------
  const state = {
    currentView: 'decks',
    selectedDeckId: null,
    deleteTargetDeckId: null,
    renameTargetDeckId: null,
    editJsonTargetDeckId: null,
    editJsonFindIndex: -1,
    isEditingDecks: false,
    importMode: 'file', // 'file' | 'text'
    importFileWords: null,
    importFileName: '',
    collapsedGroups: {
      section: false,
      star: false,
      practice: false
    },
    session: null
    /* session shape:
       {
         deckId,
         courseKey,        // 'sec_0' | 'star_1' ...
         courseLabel,      // '1~100' | '★' ...
         isRandom,
         baseOffset,       // セクション開始の0-basedインデックス (例: 0, 100, 200)
         queue: [word...], // 出題単語配列
         currentIndex: 0,
         step: 1           // 1: 問題, 2: 解答解説, 3: 苦手度モーダル
       }
    */
  };

  // ---------- DOM 参照 ----------
  const $ = (id) => document.getElementById(id);

  const views = {
    decks: $('view-decks'),
    course: $('view-course'),
    study: $('view-study'),
    import: $('view-import')
  };

  // DECKS
  const deckListEl = $('deck-list');
  const deckEmptyEl = $('deck-empty');
  const btnToggleDeckEdit = $('btn-toggle-deck-edit');
  const btnGoImport = $('btn-go-import');
  const btnRestoreSample = $('btn-restore-sample');

  // COURSE
  const btnCourseBack = $('btn-course-back');
  const courseDeckNameEl = $('course-deck-name');
  const toggleRandomEl = $('toggle-random');
  const toggleResumeEl = $('toggle-resume');
  const wrapToggleRandom = $('wrap-toggle-random');
  const wrapToggleResume = $('wrap-toggle-resume');
  const sectionListEl = $('section-list');
  const starCourseListEl = $('star-course-list');
  const practiceCourseListEl = $('practice-course-list');
  const groupSectionEl = $('group-section');
  const groupStarEl = $('group-star');
  const groupPracticeEl = $('group-practice');
  const btnToggleSectionGroup = $('btn-toggle-section-group');
  const btnToggleStarGroup = $('btn-toggle-star-group');
  const btnTogglePracticeGroup = $('btn-toggle-practice-group');

  // STUDY
  const btnStudyClose = $('btn-study-close');
  const studyProgressFill = $('study-progress-fill');
  const studyCounterEl = $('study-counter');
  const studyBodyEl = document.querySelector('#view-study .study-body');
  const studyCardScrollEl = document.querySelector('#study-question-card .study-card-scroll');
  const studyCardContentEl = document.querySelector('#study-question-card .study-card-content');
  const studySentenceEl = $('study-sentence');
  const studyMeaningEl = $('study-meaning');
  const studyCardStarsEl = $('study-card-stars');
  const studyEtymologyCard = $('study-etymology-card');
  const studyEtymologyHead = $('study-etymology-head');
  const studyEtymologyWord = $('study-etymology-word');
  const studyEtymologyPhonetic = $('study-etymology-phonetic');
  const studyEtymologyText = $('study-etymology-text');
  const btnPrevWord = $('btn-prev-word');
  const prevWordLabel = $('prev-word-label');
  const studyActionsStep1 = $('study-actions-step1');
  const studyActionsStep2 = $('study-actions-step2');
  const btnStep1Next = $('btn-step1-next');
  const btnOpenRating = $('btn-open-rating');
  const btnStep2Next = $('btn-step2-next');

  // STUDY Modals
  const modalRating = $('modal-rating');
  const ratingBackdrop = $('rating-backdrop');
  const ratingStarBtns = Array.from(document.querySelectorAll('.rating-star-btn'));
  const btnStep3Next = $('btn-step3-next');

  const modalEtymology = $('modal-etymology');
  const etymologyBackdrop = $('etymology-backdrop');
  const btnCloseEtymology = $('btn-close-etymology');
  const etymologyModalWord = $('etymology-modal-word');
  const etymologyModalPhonetic = $('etymology-modal-phonetic');
  const etymologyModalMeaning = $('etymology-modal-meaning');
  const etymologyModalSentence = $('etymology-modal-sentence');
  const etymologyModalBody = $('etymology-modal-body');

  const modalComplete = $('modal-complete');
  const completeModalTitle = $('complete-modal-title');
  const completeModalCourse = $('complete-modal-course');
  const completeModalDesc = $('complete-modal-desc');
  const btnCompleteRetry = $('btn-complete-retry');
  const btnCompleteBack = $('btn-complete-back');

  // IMPORT
  const btnImportBack = $('btn-import-back');
  const btnJsonHelp = $('btn-json-help');
  const inputDeckName = $('input-deck-name');
  const tabFile = $('tab-file');
  const tabText = $('tab-text');
  const panelFile = $('panel-file');
  const panelText = $('panel-text');
  const inputJsonFile = $('input-json-file');
  const btnDropzone = $('btn-dropzone');
  const fileStatusTitle = $('file-status-title');
  const fileStatusSub = $('file-status-sub');
  const fileActionChip = $('file-action-chip');
  const inputJsonText = $('input-json-text');
  const textParseStatus = $('text-parse-status');
  const btnClearText = $('btn-clear-text');
  const importErrorEl = $('import-error');
  const btnImportSubmit = $('btn-import-submit');

  // Common Modals & Toast
  const modalJsonHelp = $('modal-json-help');
  const jsonHelpBackdrop = $('json-help-backdrop');
  const btnCloseJsonHelp = $('btn-close-json-help');
  const sampleJsonCode = $('sample-json-code');
  const btnCopySampleJson = $('btn-copy-sample-json');

  const modalRename = $('modal-rename');
  const renameBackdrop = $('rename-backdrop');
  const inputRenameDeck = $('input-rename-deck');
  const btnRenameCancel = $('btn-rename-cancel');
  const btnRenameConfirm = $('btn-rename-confirm');

  const modalEditJson = $('modal-edit-json');
  const editJsonBackdrop = $('edit-json-backdrop');
  const editJsonDeckName = $('edit-json-deck-name');
  const btnCloseEditJson = $('btn-close-edit-json');
  const inputJsonFind = $('input-json-find');
  const jsonFindCount = $('json-find-count');
  const btnFindPrev = $('btn-find-prev');
  const btnFindNext = $('btn-find-next');
  const inputJsonReplace = $('input-json-replace');
  const btnReplaceOne = $('btn-replace-one');
  const btnReplaceAll = $('btn-replace-all');
  const inputEditJsonText = $('input-edit-json-text');
  const editJsonStatus = $('edit-json-status');
  const btnFormatEditJson = $('btn-format-edit-json');
  const editJsonError = $('edit-json-error');
  const btnEditJsonCancel = $('btn-edit-json-cancel');
  const btnEditJsonSave = $('btn-edit-json-save');

  const modalDelete = $('modal-delete');
  const deleteBackdrop = $('delete-backdrop');
  const deleteModalDesc = $('delete-modal-desc');
  const btnDeleteCancel = $('btn-delete-cancel');
  const btnDeleteConfirm = $('btn-delete-confirm');

  const toastEl = $('toast');
  let toastTimer = null;

  // ==========================================================
  // 1. Storage 永続化
  // ==========================================================
  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      showToast('保存に失敗しました（ストレージ容量を確認してください）');
    }
  }

  function loadStore() {
    const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED) === 'true';
    store.decks = safeReadJSON(STORAGE_KEYS.DECKS, []);
    store.ratings = safeReadJSON(STORAGE_KEYS.RATINGS, {});
    store.studied = safeReadJSON(STORAGE_KEYS.STUDIED, {});
    store.progress = safeReadJSON(STORAGE_KEYS.PROGRESS, {});
    const savedSettings = safeReadJSON(STORAGE_KEYS.SETTINGS, null);
    if (savedSettings && typeof savedSettings === 'object') {
      store.settings.random = Boolean(savedSettings.random);
      store.settings.resume = store.settings.random ? false : Boolean(savedSettings.resume);
    }

    if (!initialized) {
      if (window.SAMPLE_DECK && store.decks.length === 0) {
        store.decks = [deepClone(window.SAMPLE_DECK)];
        saveDecks();
      }
      try {
        localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
      } catch (_) {
        // ignore
      }
    } else if (window.SAMPLE_DECK) {
      // 既存の初期サンプルデッキの名前・発音記号(phonetic)を自動補完
      const existingSample = store.decks.find((d) => d.id === window.SAMPLE_DECK.id);
      if (existingSample && Array.isArray(existingSample.words)) {
        const phoneticMap = new Map(window.SAMPLE_DECK.words.map((w) => [String(w.id), w.phonetic || '']));
        let updated = false;
        if (existingSample.name === '金フレ サンプル') {
          existingSample.name = window.SAMPLE_DECK.name;
          updated = true;
        }
        existingSample.words.forEach((w) => {
          if (!w.phonetic && phoneticMap.has(String(w.id))) {
            w.phonetic = phoneticMap.get(String(w.id));
            updated = true;
          }
        });
        if (updated) saveDecks();
      }
    }
  }

  function saveDecks() {
    safeWriteJSON(STORAGE_KEYS.DECKS, store.decks);
  }

  function saveRatings() {
    safeWriteJSON(STORAGE_KEYS.RATINGS, store.ratings);
  }

  function saveStudied() {
    safeWriteJSON(STORAGE_KEYS.STUDIED, store.studied);
  }

  function isWordStudied(deckId, wordId) {
    const deckMap = store.studied[deckId];
    return Boolean(deckMap && deckMap[String(wordId)]);
  }

  function markWordStudied(deckId, wordId) {
    if (!store.studied[deckId]) {
      store.studied[deckId] = {};
    }
    if (!store.studied[deckId][String(wordId)]) {
      store.studied[deckId][String(wordId)] = true;
      saveStudied();
    }
  }

  function saveProgress() {
    safeWriteJSON(STORAGE_KEYS.PROGRESS, store.progress);
  }

  function saveSettings() {
    safeWriteJSON(STORAGE_KEYS.SETTINGS, store.settings);
  }

  function getDeckById(deckId) {
    return store.decks.find((d) => d.id === deckId) || null;
  }

  function getWordRating(deckId, wordId) {
    const deckMap = store.ratings[deckId];
    if (!deckMap) return 0;
    const val = Number(deckMap[String(wordId)] || 0);
    return val >= 1 && val <= 3 ? val : 0;
  }

  function setWordRating(deckId, wordId, rating) {
    if (!store.ratings[deckId]) {
      store.ratings[deckId] = {};
    }
    if (rating === 0) {
      delete store.ratings[deckId][String(wordId)];
    } else {
      store.ratings[deckId][String(wordId)] = rating;
    }
    saveRatings();
  }

  function getCourseProgress(deckId, courseKey) {
    const deckProg = store.progress[deckId];
    if (!deckProg) return 0;
    const idx = Number(deckProg[courseKey] || 0);
    return Number.isInteger(idx) && idx > 0 ? idx : 0;
  }

  function setCourseProgress(deckId, courseKey, index) {
    if (!store.progress[deckId]) {
      store.progress[deckId] = {};
    }
    if (index > 0) {
      store.progress[deckId][courseKey] = index;
    } else {
      delete store.progress[deckId][courseKey];
    }
    saveProgress();
  }

  // ==========================================================
  // 2. ユーティリティ
  // ==========================================================
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2200);
  }

  function applyHighlightsToText(escapedText, highlights) {
    // 1. インライン記法 ==text== をハイライト化
    let html = escapedText.replace(/==(.+?)==/g, '<span class="question-highlight">$1</span>');

    // 2. highlights 配列（または文字列）が指定されている場合、タグ外のテキストに適用
    const list = Array.isArray(highlights)
      ? highlights
      : typeof highlights === 'string' && highlights.trim()
        ? [highlights]
        : [];

    list
      .map((h) => String(h || '').trim())
      .filter(Boolean)
      .forEach((phrase) => {
        const escapedPhrase = escapeRegExp(escapeHTML(phrase));
        const regex = new RegExp(`(${escapedPhrase})`, 'gi');
        // HTMLタグ内を誤置換しないよう、タグとテキストを分割してテキスト部のみ置換
        html = html
          .split(/(<[^>]+>)/g)
          .map((part) => (part.startsWith('<') ? part : part.replace(regex, '<span class="question-highlight">$1</span>')))
          .join('');
      });

    return html;
  }

  function formatQuestionHTML(question, highlights) {
    const safe = escapeHTML(question);
    const highlighted = applyHighlightsToText(safe, highlights);
    return highlighted
      .split(/(<[^>]+>)/g)
      .map((part) => {
        if (part.startsWith('<')) return part;
        return part.replace(/([A-Za-z]*)_{3,}([A-Za-z]*)/g, (_, prefix, suffix) => {
          const classes = ['blank-line'];
          if (prefix) classes.push('has-prefix');
          if (suffix) classes.push('has-suffix');
          const blankHtml = `<span class="${classes.join(' ')}" aria-label="空欄">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>`;
          if (prefix || suffix) {
            return `<span class="blank-word">${prefix}${blankHtml}${suffix}</span>`;
          }
          return blankHtml;
        });
      })
      .join('');
  }

  function formatSentenceHTML(sentence, answer) {
    let html = applyHighlightsToText(escapeHTML(sentence), null);
    const trimmed = String(answer || '').trim();
    if (!trimmed) return html;

    const pattern = new RegExp(`(${escapeRegExp(escapeHTML(trimmed))})`, 'i');
    let replaced = false;
    html = html
      .split(/(<[^>]+>)/g)
      .map((part) => {
        if (replaced || part.startsWith('<')) return part;
        if (pattern.test(part)) {
          replaced = true;
          return part.replace(pattern, '<span class="answer-highlight">$1</span>');
        }
        return part;
      })
      .join('');
    return html;
  }

  function formatEtymologyHTML(text) {
    const raw = String(text || '').trim();
    if (!raw) {
      return '<span style="color: var(--text-muted);">解説は登録されていません。</span>';
    }
    const safe = escapeHTML(raw);
    return safe.replace(/【([^】]+)】/g, '<span class="etymology-tag">$1</span>');
  }

  // ==========================================================
  // 3. 画面遷移（方向付きトランジション対応）
  // ==========================================================
  function switchView(name, direction = 'forward') {
    state.currentView = name;
    Object.keys(views).forEach((key) => {
      const el = views[key];
      const isTarget = key === name;
      el.classList.remove('view-enter-forward', 'view-enter-back');
      el.classList.toggle('view-active', isTarget);
      if (isTarget && direction !== 'none') {
        void el.offsetWidth;
        el.classList.add(direction === 'back' ? 'view-enter-back' : 'view-enter-forward');
      }
    });

    if (name === 'decks') {
      renderDecks();
    } else if (name === 'course') {
      renderCourse();
    } else if (name === 'import') {
      resetImportForm();
    }
  }

  function triggerCardSwap(direction) {
    if (!studyCardContentEl) return;
    studyCardContentEl.classList.remove('card-swap-next', 'card-swap-prev');
    void studyCardContentEl.offsetWidth;
    studyCardContentEl.classList.add(direction === 'prev' ? 'card-swap-prev' : 'card-swap-next');
  }

  // ==========================================================
  // 4. ① DECKS 画面（表示・編集モード・並び替え・名前変更・削除）
  // ==========================================================
  function syncDeckEditModeUI() {
    const hasDecks = store.decks.length > 0;
    if (!hasDecks && state.isEditingDecks) {
      state.isEditingDecks = false;
    }
    btnToggleDeckEdit.classList.toggle('hidden', !hasDecks);
    btnToggleDeckEdit.classList.toggle('is-editing', state.isEditingDecks);
    btnToggleDeckEdit.textContent = state.isEditingDecks ? '完了' : '編集';
  }

  function moveDeck(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= store.decks.length) return;
    const tmp = store.decks[index];
    store.decks[index] = store.decks[target];
    store.decks[target] = tmp;
    saveDecks();
    renderDecks();
  }

  function openRenameModal(deckId) {
    const deck = getDeckById(deckId);
    if (!deck) return;
    state.renameTargetDeckId = deckId;
    inputRenameDeck.value = deck.name;
    modalRename.classList.remove('hidden');
    setTimeout(() => {
      inputRenameDeck.focus();
      inputRenameDeck.select();
    }, 30);
  }

  function closeRenameModal() {
    state.renameTargetDeckId = null;
    modalRename.classList.add('hidden');
  }

  function confirmRenameDeck() {
    const deck = getDeckById(state.renameTargetDeckId);
    if (!deck) return;
    const nextName = inputRenameDeck.value.trim();
    if (!nextName) {
      showToast('単語帳の名前を入力してください');
      inputRenameDeck.focus();
      return;
    }
    deck.name = nextName;
    saveDecks();
    closeRenameModal();
    renderDecks();
    showToast('名前を変更しました');
  }

  // ---------- JSON編集＆検索置換モーダル ----------
  function findAllMatchesInEditor(query) {
    if (!query) return [];
    const text = inputEditJsonText.value;
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const positions = [];
    let pos = 0;
    while (pos <= lowerText.length) {
      const idx = lowerText.indexOf(lowerQuery, pos);
      if (idx === -1) break;
      positions.push(idx);
      pos = idx + lowerQuery.length;
    }
    return positions;
  }

  function updateEditJsonFindStatus() {
    const query = inputJsonFind.value;
    const matches = findAllMatchesInEditor(query);
    if (!query) {
      jsonFindCount.textContent = '0件';
      state.editJsonFindIndex = -1;
      return matches;
    }
    if (matches.length === 0) {
      jsonFindCount.textContent = '0件';
      state.editJsonFindIndex = -1;
    } else {
      const displayIdx = state.editJsonFindIndex >= 0 && state.editJsonFindIndex < matches.length
        ? `${state.editJsonFindIndex + 1}/${matches.length}`
        : `${matches.length}件`;
      jsonFindCount.textContent = displayIdx;
    }
    return matches;
  }

  function jumpToEditorMatch(delta) {
    const query = inputJsonFind.value;
    if (!query) {
      inputJsonFind.focus();
      return;
    }
    const matches = findAllMatchesInEditor(query);
    if (matches.length === 0) {
      jsonFindCount.textContent = '0件';
      showToast('一致するテキストが見つかりません');
      return;
    }
    if (state.editJsonFindIndex === -1) {
      state.editJsonFindIndex = delta >= 0 ? 0 : matches.length - 1;
    } else {
      state.editJsonFindIndex = (state.editJsonFindIndex + delta + matches.length) % matches.length;
    }
    const start = matches[state.editJsonFindIndex];
    const end = start + query.length;
    inputEditJsonText.focus();
    if (typeof inputEditJsonText.setSelectionRange === 'function') {
      inputEditJsonText.setSelectionRange(start, end);
    }
    // 該当行付近へスクロール
    const beforeLines = inputEditJsonText.value.slice(0, start).split('\n').length;
    const totalLines = Math.max(1, inputEditJsonText.value.split('\n').length);
    if (inputEditJsonText.scrollHeight) {
      inputEditJsonText.scrollTop = Math.max(
        0,
        ((beforeLines - 3) / totalLines) * inputEditJsonText.scrollHeight
      );
    }
    updateEditJsonFindStatus();
  }

  function replaceOneInEditor() {
    const query = inputJsonFind.value;
    if (!query) {
      inputJsonFind.focus();
      return;
    }
    const replacement = inputJsonReplace.value;
    const text = inputEditJsonText.value;
    const selStart = inputEditJsonText.selectionStart ?? 0;
    const selEnd = inputEditJsonText.selectionEnd ?? 0;
    const selected = text.slice(selStart, selEnd);

    if (selected.toLowerCase() === query.toLowerCase() && selEnd > selStart) {
      inputEditJsonText.value = text.slice(0, selStart) + replacement + text.slice(selEnd);
      const nextCursor = selStart + replacement.length;
      if (typeof inputEditJsonText.setSelectionRange === 'function') {
        inputEditJsonText.setSelectionRange(nextCursor, nextCursor);
      }
      updateEditJsonPreview();
      state.editJsonFindIndex = -1;
      const remaining = updateEditJsonFindStatus();
      if (remaining.length > 0) {
        jumpToEditorMatch(1);
      }
      showToast('1件置換しました');
      return;
    }

    // 選択されていなければ最初の一致を選択して置換
    const matches = findAllMatchesInEditor(query);
    if (matches.length === 0) {
      showToast('一致するテキストが見つかりません');
      return;
    }
    const targetIdx = state.editJsonFindIndex >= 0 && state.editJsonFindIndex < matches.length
      ? matches[state.editJsonFindIndex]
      : matches[0];
    inputEditJsonText.value =
      text.slice(0, targetIdx) + replacement + text.slice(targetIdx + query.length);
    updateEditJsonPreview();
    state.editJsonFindIndex = -1;
    updateEditJsonFindStatus();
    showToast('1件置換しました');
  }

  function replaceAllInEditor() {
    const query = inputJsonFind.value;
    if (!query) {
      inputJsonFind.focus();
      return;
    }
    const replacement = inputJsonReplace.value;
    const matches = findAllMatchesInEditor(query);
    if (matches.length === 0) {
      showToast('一致するテキストが見つかりません');
      return;
    }
    const regex = new RegExp(escapeRegExp(query), 'gi');
    inputEditJsonText.value = inputEditJsonText.value.replace(regex, () => replacement);
    state.editJsonFindIndex = -1;
    updateEditJsonPreview();
    updateEditJsonFindStatus();
    showToast(`${matches.length}件すべて置換しました`);
  }

  function updateEditJsonPreview() {
    editJsonError.textContent = '';
    editJsonError.classList.add('hidden');
    const raw = inputEditJsonText.value.trim();
    if (!raw) {
      editJsonStatus.textContent = 'JSONを入力してください';
      editJsonStatus.className = 'parse-status is-invalid';
      return;
    }
    const result = parseAndValidateVocabJSON(raw);
    if (result.ok) {
      editJsonStatus.textContent = `✓ ${result.words.length} 語`;
      editJsonStatus.className = 'parse-status is-valid';
    } else {
      editJsonStatus.textContent = '形式を確認してください';
      editJsonStatus.className = 'parse-status is-invalid';
    }
  }

  function openEditJsonModal(deckId) {
    const deck = getDeckById(deckId);
    if (!deck) return;
    state.editJsonTargetDeckId = deckId;
    state.editJsonFindIndex = -1;
    editJsonDeckName.textContent = deck.name;
    inputJsonFind.value = '';
    inputJsonReplace.value = '';
    inputEditJsonText.value = JSON.stringify(deck.words, null, 2);
    inputEditJsonText.scrollTop = 0;
    updateEditJsonPreview();
    updateEditJsonFindStatus();
    modalEditJson.classList.remove('hidden');
  }

  function closeEditJsonModal() {
    state.editJsonTargetDeckId = null;
    state.editJsonFindIndex = -1;
    modalEditJson.classList.add('hidden');
  }

  function formatEditJsonText() {
    try {
      const parsed = JSON.parse(inputEditJsonText.value);
      inputEditJsonText.value = JSON.stringify(parsed, null, 2);
      updateEditJsonPreview();
      updateEditJsonFindStatus();
      showToast('JSONを整形しました');
    } catch (_) {
      editJsonError.textContent = 'JSONの構文に誤りがあるため整形できません。';
      editJsonError.classList.remove('hidden');
    }
  }

  function saveEditJsonDeck() {
    const deck = getDeckById(state.editJsonTargetDeckId);
    if (!deck) return;
    const raw = inputEditJsonText.value.trim();
    const result = parseAndValidateVocabJSON(raw);
    if (!result.ok) {
      editJsonError.textContent = result.error;
      editJsonError.classList.remove('hidden');
      return;
    }
    deck.words = result.words;
    saveDecks();
    closeEditJsonModal();
    renderDecks();
    showToast(`「${deck.name}」（${result.words.length}語）を保存しました`);
  }

  function renderDecks() {
    deckListEl.innerHTML = '';
    syncDeckEditModeUI();

    if (store.decks.length === 0) {
      deckEmptyEl.classList.remove('hidden');
      return;
    }
    deckEmptyEl.classList.add('hidden');

    store.decks.forEach((deck, index) => {
      const card = document.createElement('div');
      card.className = 'list-pill-card deck-card-row';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');

      const titleSpan = document.createElement('span');
      titleSpan.className = 'pill-card-title';
      titleSpan.textContent = deck.name;
      card.appendChild(titleSpan);

      if (state.isEditingDecks) {
        const controls = document.createElement('div');
        controls.className = 'deck-card-controls';

        // 上へ
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'deck-ctrl-btn';
        upBtn.disabled = index === 0;
        upBtn.setAttribute('aria-label', `${deck.name} を上へ移動`);
        upBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>`;
        upBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          moveDeck(index, -1);
        });

        // 下へ
        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'deck-ctrl-btn';
        downBtn.disabled = index === store.decks.length - 1;
        downBtn.setAttribute('aria-label', `${deck.name} を下へ移動`);
        downBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
        downBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          moveDeck(index, 1);
        });

        // 名前変更
        const renameBtn = document.createElement('button');
        renameBtn.type = 'button';
        renameBtn.className = 'deck-ctrl-btn';
        renameBtn.setAttribute('aria-label', `${deck.name} の名前を変更`);
        renameBtn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`;
        renameBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openRenameModal(deck.id);
        });

        // JSON編集
        const jsonBtn = document.createElement('button');
        jsonBtn.type = 'button';
        jsonBtn.className = 'deck-ctrl-btn';
        jsonBtn.setAttribute('aria-label', `${deck.name} のJSONを編集`);
        jsonBtn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`;
        jsonBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openEditJsonModal(deck.id);
        });

        // 削除
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'deck-ctrl-btn is-danger';
        delBtn.setAttribute('aria-label', `${deck.name} を削除`);
        delBtn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>`;
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openDeleteModal(deck.id);
        });

        controls.appendChild(upBtn);
        controls.appendChild(downBtn);
        controls.appendChild(renameBtn);
        controls.appendChild(jsonBtn);
        controls.appendChild(delBtn);
        card.appendChild(controls);

        card.addEventListener('click', () => {
          openRenameModal(deck.id);
        });
      } else {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'deck-delete-btn';
        delBtn.setAttribute('aria-label', `${deck.name} を削除`);
        delBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
          </svg>
        `;

        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openDeleteModal(deck.id);
        });

        // 長押しでの削除にも対応
        let pressTimer = null;
        let longPressed = false;
        let startX = 0;
        let startY = 0;

        const startPress = (x, y) => {
          longPressed = false;
          startX = x;
          startY = y;
          pressTimer = setTimeout(() => {
            longPressed = true;
            openDeleteModal(deck.id);
          }, 550);
        };

        const cancelPress = () => {
          if (pressTimer) {
            clearTimeout(pressTimer);
            pressTimer = null;
          }
        };

        card.addEventListener('touchstart', (e) => {
          if (e.target.closest('.deck-delete-btn')) return;
          const t = e.touches[0];
          startPress(t.clientX, t.clientY);
        }, { passive: true });

        card.addEventListener('touchmove', (e) => {
          if (!pressTimer) return;
          const t = e.touches[0];
          if (Math.hypot(t.clientX - startX, t.clientY - startY) > 10) {
            cancelPress();
          }
        }, { passive: true });

        card.addEventListener('touchend', cancelPress);
        card.addEventListener('touchcancel', cancelPress);

        card.addEventListener('mousedown', (e) => {
          if (e.button !== 0 || e.target.closest('.deck-delete-btn')) return;
          startPress(e.clientX, e.clientY);
        });
        card.addEventListener('mouseup', cancelPress);
        card.addEventListener('mouseleave', cancelPress);

        card.addEventListener('click', () => {
          if (longPressed) {
            longPressed = false;
            return;
          }
          state.selectedDeckId = deck.id;
          switchView('course');
        });

        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            state.selectedDeckId = deck.id;
            switchView('course');
          }
        });

        card.appendChild(delBtn);
      }

      deckListEl.appendChild(card);
    });
  }

  function openDeleteModal(deckId) {
    const deck = getDeckById(deckId);
    if (!deck) return;
    state.deleteTargetDeckId = deckId;
    deleteModalDesc.textContent = `「${deck.name}」（${deck.words.length}語）を削除しますか？\n苦手度や停止位置も削除されます。`;
    modalDelete.classList.remove('hidden');
  }

  function closeDeleteModal() {
    state.deleteTargetDeckId = null;
    modalDelete.classList.add('hidden');
  }

  function confirmDeleteDeck() {
    const deckId = state.deleteTargetDeckId;
    if (!deckId) return;
    store.decks = store.decks.filter((d) => d.id !== deckId);
    delete store.ratings[deckId];
    delete store.studied[deckId];
    delete store.progress[deckId];
    saveDecks();
    saveRatings();
    saveStudied();
    saveProgress();
    closeDeleteModal();
    renderDecks();
    showToast('単語帳を削除しました');
  }

  // ==========================================================
  // 5. ② COURSE 画面
  // ==========================================================
  function syncModeTogglesUI() {
    const isRandom = store.settings.random;
    const isResume = store.settings.resume;

    toggleRandomEl.checked = isRandom;
    toggleResumeEl.checked = isResume;
    toggleResumeEl.disabled = false;

    wrapToggleRandom.classList.toggle('is-active', isRandom);
    wrapToggleResume.classList.toggle('is-active', isResume);
    wrapToggleResume.classList.remove('is-disabled');
  }

  function syncCourseGroupsUI() {
    const secCollapsed = Boolean(state.collapsedGroups.section);
    const starCollapsed = Boolean(state.collapsedGroups.star);
    const practiceCollapsed = Boolean(state.collapsedGroups.practice);
    groupSectionEl.classList.toggle('is-collapsed', secCollapsed);
    btnToggleSectionGroup.setAttribute('aria-expanded', String(!secCollapsed));
    groupStarEl.classList.toggle('is-collapsed', starCollapsed);
    btnToggleStarGroup.setAttribute('aria-expanded', String(!starCollapsed));
    groupPracticeEl.classList.toggle('is-collapsed', practiceCollapsed);
    btnTogglePracticeGroup.setAttribute('aria-expanded', String(!practiceCollapsed));
  }

  function toggleCourseGroup(key) {
    state.collapsedGroups[key] = !state.collapsedGroups[key];
    syncCourseGroupsUI();
  }

  function renderCourse() {
    const deck = getDeckById(state.selectedDeckId);
    if (!deck) {
      switchView('decks');
      return;
    }

    courseDeckNameEl.textContent = deck.name;
    syncModeTogglesUI();
    syncCourseGroupsUI();

    const words = deck.words || [];
    const total = words.length;
    const isResumeOn = !store.settings.random && store.settings.resume;

    // --- ▼ セクション（100語単位で自動分割） ---
    sectionListEl.innerHTML = '';
    const sectionCount = Math.max(1, Math.ceil(total / SECTION_SIZE));

    for (let i = 0; i < sectionCount; i++) {
      const startIdx = i * SECTION_SIZE;
      const endIdx = Math.min((i + 1) * SECTION_SIZE, total);
      const sectionWords = words.slice(startIdx, endIdx);
      const label = total === 0 ? '0語' : `${startIdx + 1}~${endIdx}`;
      const courseKey = `sec_${i}`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'list-pill-card';
      if (sectionWords.length === 0) {
        btn.classList.add('is-empty-course');
      }

      const titleSpan = document.createElement('span');
      titleSpan.className = 'pill-card-title';
      titleSpan.textContent = label;
      btn.appendChild(titleSpan);

      // 「前回の続きから」ON時のみ右端に前回の停止位置を表示
      if (isResumeOn && sectionWords.length > 0) {
        const savedIdx = getCourseProgress(deck.id, courseKey);
        if (savedIdx > 0 && savedIdx < sectionWords.length) {
          const metaSpan = document.createElement('span');
          metaSpan.className = 'pill-card-meta pill-card-meta-resume';
          metaSpan.textContent = `No.${startIdx + savedIdx + 1}〜`;
          btn.appendChild(metaSpan);
        }
      }

      btn.addEventListener('click', () => {
        if (sectionWords.length === 0) {
          showToast('このセクションに単語がありません');
          return;
        }
        startStudySession({
          deckId: deck.id,
          courseKey,
          courseLabel: label,
          words: sectionWords,
          baseOffset: startIdx
        });
      });

      sectionListEl.appendChild(btn);
    }

    // --- ▼ 苦手度（★ / ★★ / ★★★） ---
    starCourseListEl.innerHTML = '';
    [1, 2, 3].forEach((level) => {
      const matched = words.filter((w) => getWordRating(deck.id, w.id) === level);
      const courseKey = `star_${level}`;
      const starsStr = '★'.repeat(level);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'list-pill-card';
      if (matched.length === 0) {
        btn.classList.add('is-empty-course');
      }

      const titleSpan = document.createElement('span');
      titleSpan.className = 'pill-card-title star-label';
      titleSpan.textContent = starsStr;
      btn.appendChild(titleSpan);

      const rightWrap = document.createElement('span');
      rightWrap.className = 'pill-card-meta';

      if (isResumeOn && matched.length > 0) {
        const savedIdx = getCourseProgress(deck.id, courseKey);
        if (savedIdx > 0 && savedIdx < matched.length) {
          rightWrap.innerHTML = `<span class="pill-card-meta-resume" style="margin-right:6px;">No.${savedIdx + 1}〜</span>${matched.length}語`;
        } else {
          rightWrap.textContent = `${matched.length}語`;
        }
      } else {
        rightWrap.textContent = `${matched.length}語`;
      }

      btn.appendChild(rightWrap);

      btn.addEventListener('click', () => {
        if (matched.length === 0) {
          showToast(`${starsStr} の単語はまだありません`);
          return;
        }
        startStudySession({
          deckId: deck.id,
          courseKey,
          courseLabel: starsStr,
          words: matched,
          baseOffset: 0
        });
      });

      starCourseListEl.appendChild(btn);
    });

    // --- ▼ 演習（全範囲 / 未演習範囲 / 苦手範囲 / 得意範囲） ---
    practiceCourseListEl.innerHTML = '';

    // 1. 全範囲
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'list-pill-card';
    if (total === 0) allBtn.classList.add('is-empty-course');

    const allTitle = document.createElement('span');
    allTitle.className = 'pill-card-title';
    allTitle.textContent = '全範囲';
    allBtn.appendChild(allTitle);

    const allMeta = document.createElement('span');
    allMeta.className = 'pill-card-meta';
    const savedAllIdx = getCourseProgress(deck.id, 'all_scope');
    if (isResumeOn && total > 0 && savedAllIdx > 0 && savedAllIdx < total) {
      allMeta.innerHTML = `<span class="pill-card-meta-resume" style="margin-right:6px;">No.${savedAllIdx + 1}〜</span>${total}語`;
    } else {
      allMeta.textContent = `${total}語`;
    }
    allBtn.appendChild(allMeta);

    allBtn.addEventListener('click', () => {
      if (total === 0) {
        showToast('この単語帳に単語がありません');
        return;
      }
      startStudySession({
        deckId: deck.id,
        courseKey: 'all_scope',
        courseLabel: '全範囲',
        words,
        baseOffset: 0
      });
    });
    practiceCourseListEl.appendChild(allBtn);

    // 2. 未演習範囲（まだ演習しておらず苦手度も未設定の単語）
    const unstudiedWords = words.filter((w) => !isWordStudied(deck.id, w.id) && getWordRating(deck.id, w.id) === 0);
    const unstudiedBtn = document.createElement('button');
    unstudiedBtn.type = 'button';
    unstudiedBtn.className = 'list-pill-card';
    if (unstudiedWords.length === 0) unstudiedBtn.classList.add('is-empty-course');

    const unstudiedTitle = document.createElement('span');
    unstudiedTitle.className = 'pill-card-title';
    unstudiedTitle.textContent = '未演習範囲';
    unstudiedBtn.appendChild(unstudiedTitle);

    const unstudiedMeta = document.createElement('span');
    unstudiedMeta.className = 'pill-card-meta';
    const savedUnstudiedIdx = getCourseProgress(deck.id, 'all_unstudied');
    if (isResumeOn && unstudiedWords.length > 0 && savedUnstudiedIdx > 0 && savedUnstudiedIdx < unstudiedWords.length) {
      unstudiedMeta.innerHTML = `<span class="pill-card-meta-resume" style="margin-right:6px;">No.${savedUnstudiedIdx + 1}〜</span>${unstudiedWords.length}語`;
    } else {
      unstudiedMeta.textContent = `${unstudiedWords.length}語`;
    }
    unstudiedBtn.appendChild(unstudiedMeta);

    unstudiedBtn.addEventListener('click', () => {
      if (unstudiedWords.length === 0) {
        showToast('未演習の単語はありません');
        return;
      }
      startStudySession({
        deckId: deck.id,
        courseKey: 'all_unstudied',
        courseLabel: '未演習範囲',
        words: unstudiedWords,
        baseOffset: 0
      });
    });
    practiceCourseListEl.appendChild(unstudiedBtn);

    // 3. 苦手範囲（★1〜3のすべての単語）
    const weakWords = words.filter((w) => getWordRating(deck.id, w.id) >= 1);
    const weakBtn = document.createElement('button');
    weakBtn.type = 'button';
    weakBtn.className = 'list-pill-card';
    if (weakWords.length === 0) weakBtn.classList.add('is-empty-course');

    const weakTitle = document.createElement('span');
    weakTitle.className = 'pill-card-title';
    weakTitle.textContent = '苦手範囲';
    weakBtn.appendChild(weakTitle);

    const weakMeta = document.createElement('span');
    weakMeta.className = 'pill-card-meta';
    const savedWeakIdx = getCourseProgress(deck.id, 'all_weak');
    if (isResumeOn && weakWords.length > 0 && savedWeakIdx > 0 && savedWeakIdx < weakWords.length) {
      weakMeta.innerHTML = `<span class="pill-card-meta-resume" style="margin-right:6px;">No.${savedWeakIdx + 1}〜</span>${weakWords.length}語`;
    } else {
      weakMeta.textContent = `${weakWords.length}語`;
    }
    weakBtn.appendChild(weakMeta);

    weakBtn.addEventListener('click', () => {
      if (weakWords.length === 0) {
        showToast('苦手な単語はまだありません');
        return;
      }
      startStudySession({
        deckId: deck.id,
        courseKey: 'all_weak',
        courseLabel: '苦手範囲',
        words: weakWords,
        baseOffset: 0
      });
    });
    practiceCourseListEl.appendChild(weakBtn);

    // 4. 得意範囲（演習済み かつ 苦手度0 の単語）
    const masteredWords = words.filter((w) => isWordStudied(deck.id, w.id) && getWordRating(deck.id, w.id) === 0);
    const masteredBtn = document.createElement('button');
    masteredBtn.type = 'button';
    masteredBtn.className = 'list-pill-card';
    if (masteredWords.length === 0) masteredBtn.classList.add('is-empty-course');

    const masteredTitle = document.createElement('span');
    masteredTitle.className = 'pill-card-title';
    masteredTitle.textContent = '得意範囲';
    masteredBtn.appendChild(masteredTitle);

    const masteredMeta = document.createElement('span');
    masteredMeta.className = 'pill-card-meta';
    const savedMasteredIdx = getCourseProgress(deck.id, 'all_mastered');
    if (isResumeOn && masteredWords.length > 0 && savedMasteredIdx > 0 && savedMasteredIdx < masteredWords.length) {
      masteredMeta.innerHTML = `<span class="pill-card-meta-resume" style="margin-right:6px;">No.${savedMasteredIdx + 1}〜</span>${masteredWords.length}語`;
    } else {
      masteredMeta.textContent = `${masteredWords.length}語`;
    }
    masteredBtn.appendChild(masteredMeta);

    masteredBtn.addEventListener('click', () => {
      if (masteredWords.length === 0) {
        showToast('得意な単語はまだありません');
        return;
      }
      startStudySession({
        deckId: deck.id,
        courseKey: 'all_mastered',
        courseLabel: '得意範囲',
        words: masteredWords,
        baseOffset: 0
      });
    });
    practiceCourseListEl.appendChild(masteredBtn);
  }

  // ==========================================================
  // 6. ③ STUDY 画面（3ステップ演習）
  // ==========================================================
  function startStudySession({ deckId, courseKey, courseLabel, words, baseOffset }) {
    const isRandom = store.settings.random;
    const isResume = !isRandom && store.settings.resume;

    const queue = isRandom ? shuffleArray(words) : words.slice();
    let startIndex = 0;

    if (isResume) {
      const savedIdx = getCourseProgress(deckId, courseKey);
      if (savedIdx > 0 && savedIdx < queue.length) {
        startIndex = savedIdx;
      }
    }

    state.session = {
      deckId,
      courseKey,
      courseLabel,
      isRandom,
      baseOffset,
      sourceWords: words.slice(),
      queue,
      currentIndex: startIndex,
      step: 1,
      completed: false
    };

    hideAllStudyModals();
    switchView('study');
    renderStudy();
  }

  function hideAllStudyModals() {
    modalRating.classList.add('hidden');
    modalEtymology.classList.add('hidden');
    modalComplete.classList.add('hidden');
  }

  function updateCardStarsUI(rating) {
    const stars = studyCardStarsEl.querySelectorAll('.mini-star');
    stars.forEach((svg, idx) => {
      svg.classList.toggle('is-filled', idx < rating);
    });
  }

  function updateRatingModalStarsUI(rating) {
    ratingStarBtns.forEach((btn) => {
      const starVal = Number(btn.dataset.star);
      btn.classList.toggle('is-active', starVal <= rating);
    });
  }

  function renderStudy() {
    const s = state.session;
    if (!s || s.queue.length === 0) return;

    const word = s.queue[s.currentIndex];
    const total = s.queue.length;
    const currentNum = s.currentIndex + 1;
    const rating = getWordRating(s.deckId, word.id);

    // 進捗バー & カウンター
    const pct = Math.min(100, Math.max(2, (currentNum / total) * 100));
    studyProgressFill.style.width = `${pct}%`;
    studyCounterEl.textContent = `${currentNum}/${total}`;

    // カード右下の苦手度インジケーター
    updateCardStarsUI(rating);
    if (studyCardScrollEl) {
      studyCardScrollEl.scrollTop = 0;
    }

    // 直前の単語ボタン（1問目は非表示だがレイアウト維持）
    if (s.currentIndex > 0) {
      const prevWord = s.queue[s.currentIndex - 1];
      prevWordLabel.textContent = prevWord.answer || 'Previous word';
      btnPrevWord.classList.remove('is-invisible');
    } else {
      btnPrevWord.classList.add('is-invisible');
    }

    if (s.step === 1) {
      // ステップ1：穴埋め問題出題
      studyBodyEl.classList.add('is-step1');
      studySentenceEl.innerHTML = formatQuestionHTML(word.question, word.highlights);
      if (word.question_ja) {
        studyMeaningEl.innerHTML = formatQuestionHTML(word.question_ja, word.highlights);
        studyMeaningEl.classList.remove('hidden');
      } else {
        studyMeaningEl.classList.add('hidden');
        studyMeaningEl.textContent = '';
      }
      studyEtymologyCard.classList.add('hidden');

      studyActionsStep1.classList.remove('hidden');
      studyActionsStep2.classList.add('hidden');
      modalRating.classList.add('hidden');
    } else {
      // ステップ2（またはステップ3の背景）：正解＋日本語訳＋語源解説
      studyBodyEl.classList.remove('is-step1');
      studySentenceEl.innerHTML = formatSentenceHTML(word.sentence, word.answer);
      studyMeaningEl.textContent = word.meaning || '';
      studyMeaningEl.classList.remove('hidden');

      // 解説カード上部の単語＋発音記号
      if (word.phonetic) {
        studyEtymologyWord.textContent = word.answer || '';
        studyEtymologyPhonetic.textContent = word.phonetic;
        studyEtymologyHead.classList.remove('hidden');
      } else {
        studyEtymologyHead.classList.add('hidden');
      }

      studyEtymologyText.innerHTML = formatEtymologyHTML(word.etymology);
      studyEtymologyText.scrollTop = 0;
      studyEtymologyCard.classList.remove('hidden');

      studyActionsStep1.classList.add('hidden');
      studyActionsStep2.classList.remove('hidden');

      if (s.step === 3) {
        updateRatingModalStarsUI(rating);
        modalRating.classList.remove('hidden');
      } else {
        modalRating.classList.add('hidden');
      }
    }
  }

  function persistCurrentSessionPosition() {
    const s = state.session;
    if (!s || s.isRandom || s.completed) return;
    setCourseProgress(s.deckId, s.courseKey, s.currentIndex);
  }

  function goToStep2() {
    const s = state.session;
    if (!s) return;
    const word = s.queue[s.currentIndex];
    if (word) {
      markWordStudied(s.deckId, word.id);
    }
    s.step = 2;
    renderStudy();
  }

  function goToNextWord() {
    const s = state.session;
    if (!s) return;

    modalRating.classList.add('hidden');

    if (s.currentIndex + 1 >= s.queue.length) {
      // セッション完了：停止位置をリセットし、戻る際に上書きされないよう完了フラグを立てる
      s.completed = true;
      if (!s.isRandom) {
        setCourseProgress(s.deckId, s.courseKey, 0);
      }
      if (completeModalCourse) {
        completeModalCourse.textContent = s.courseLabel;
      }
      if (completeModalTitle) {
        completeModalTitle.textContent = `${s.queue.length}/${s.queue.length}`;
      }
      completeModalDesc.textContent = 'この範囲の学習を終えました。';
      modalComplete.classList.remove('hidden');
      return;
    }

    s.currentIndex += 1;
    s.step = 1;
    persistCurrentSessionPosition();
    renderStudy();
    triggerCardSwap('next');
  }

  function goToPrevWord() {
    const s = state.session;
    if (!s || s.currentIndex <= 0) return;

    s.currentIndex -= 1;
    s.step = 1;
    persistCurrentSessionPosition();
    renderStudy();
    triggerCardSwap('prev');
  }

  function openRatingModal() {
    const s = state.session;
    if (!s) return;
    s.step = 3;
    const word = s.queue[s.currentIndex];
    const rating = getWordRating(s.deckId, word.id);
    updateRatingModalStarsUI(rating);
    modalRating.classList.remove('hidden');
  }

  function closeRatingModalToStep2() {
    const s = state.session;
    if (!s) return;
    s.step = 2;
    modalRating.classList.add('hidden');
  }

  function handleStarTap(starValue) {
    const s = state.session;
    if (!s) return;
    const word = s.queue[s.currentIndex];
    const current = getWordRating(s.deckId, word.id);
    // 同じ星を再タップで ★0 解除
    const nextRating = current === starValue ? 0 : starValue;

    setWordRating(s.deckId, word.id, nextRating);
    updateRatingModalStarsUI(nextRating);
    updateCardStarsUI(nextRating);
  }

  function openEtymologyModal() {
    const s = state.session;
    if (!s) return;
    const word = s.queue[s.currentIndex];
    etymologyModalWord.textContent = word.answer || '';
    etymologyModalPhonetic.textContent = word.phonetic || '';
    etymologyModalPhonetic.classList.toggle('hidden', !word.phonetic);
    etymologyModalMeaning.textContent = word.meaning || '';
    etymologyModalSentence.innerHTML = formatSentenceHTML(word.sentence, word.answer);
    etymologyModalBody.innerHTML = formatEtymologyHTML(word.etymology);
    modalEtymology.classList.remove('hidden');
  }

  function closeEtymologyModal() {
    modalEtymology.classList.add('hidden');
  }

  function exitStudyToCourse() {
    persistCurrentSessionPosition();
    hideAllStudyModals();
    state.session = null;
    switchView('course', 'back');
  }

  // ==========================================================
  // 7. ④ IMPORT 画面
  // ==========================================================
  function resetImportForm() {
    inputDeckName.value = '';
    inputJsonFile.value = '';
    inputJsonText.value = '';
    state.importFileWords = null;
    state.importFileName = '';
    btnDropzone.classList.remove('is-loaded', 'is-dragover');
    fileStatusTitle.textContent = 'JSONファイルを選択';
    fileStatusSub.textContent = '.json ファイルをタップまたはドロップ';
    if (fileActionChip) fileActionChip.textContent = 'ファイルを選ぶ';
    textParseStatus.textContent = 'JSON配列をペースト';
    textParseStatus.className = 'parse-status';
    hideImportError();
    setImportTab('file');
  }

  function setImportTab(mode) {
    state.importMode = mode;
    const isFile = mode === 'file';
    tabFile.classList.toggle('import-tab-active', isFile);
    tabFile.setAttribute('aria-selected', String(isFile));
    tabText.classList.toggle('import-tab-active', !isFile);
    tabText.setAttribute('aria-selected', String(!isFile));

    panelFile.classList.toggle('hidden', !isFile);
    panelText.classList.toggle('hidden', isFile);
    hideImportError();
  }

  function showImportError(msg) {
    importErrorEl.textContent = msg;
    importErrorEl.classList.remove('hidden');
  }

  function hideImportError() {
    importErrorEl.textContent = '';
    importErrorEl.classList.add('hidden');
  }

  function parseAndValidateVocabJSON(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      return { ok: false, error: 'JSONの構文に誤りがあります。カッコやカンマを確認してください。' };
    }

    if (!Array.isArray(parsed)) {
      return { ok: false, error: 'JSONのルートは配列（[ ... ]）である必要があります。' };
    }
    if (parsed.length === 0) {
      return { ok: false, error: '単語データが1件も含まれていません。' };
    }

    const normalized = [];
    const seenIds = new Set();

    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const num = i + 1;

      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return { ok: false, error: `${num}番目のデータがオブジェクト形式ではありません。` };
      }

      const question = String(item.question ?? '').trim();
      const questionJa = String(item.question_ja ?? '').trim();
      const answer = String(item.answer ?? '').trim();
      const phonetic = String(item.phonetic ?? '').trim();
      const sentence = String(item.sentence ?? '').trim();
      const meaning = String(item.meaning ?? '').trim();
      const etymology = String(item.etymology ?? '').trim();
      const highlights = Array.isArray(item.highlights)
        ? item.highlights.map((h) => String(h ?? '').trim()).filter(Boolean)
        : typeof item.highlights === 'string' && item.highlights.trim()
          ? [item.highlights.trim()]
          : [];

      if (!question || !answer || !sentence || !meaning) {
        return {
          ok: false,
          error: `${num}番目のデータに必須項目（question / answer / sentence / meaning）が不足しています。`
        };
      }

      let id = item.id !== undefined && item.id !== null && String(item.id).trim() !== ''
        ? item.id
        : num;
      if (seenIds.has(String(id))) {
        id = `${id}_${num}`;
      }
      seenIds.add(String(id));

      const wordObj = {
        id,
        question,
        answer,
        phonetic,
        sentence,
        meaning,
        etymology
      };
      if (questionJa) {
        wordObj.question_ja = questionJa;
      }
      if (highlights.length > 0) {
        wordObj.highlights = highlights;
      }
      normalized.push(wordObj);
    }

    return { ok: true, words: normalized };
  }

  function handleFileSelected(file) {
    if (!file) return;
    hideImportError();

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const result = parseAndValidateVocabJSON(text);
      if (!result.ok) {
        state.importFileWords = null;
        state.importFileName = '';
        btnDropzone.classList.remove('is-loaded');
        fileStatusTitle.textContent = '読み込みエラー';
        fileStatusSub.textContent = '別の .json ファイルを選択してください';
        if (fileActionChip) fileActionChip.textContent = 'もう一度選ぶ';
        showImportError(result.error);
        return;
      }

      state.importFileWords = result.words;
      state.importFileName = file.name;
      btnDropzone.classList.add('is-loaded');
      fileStatusTitle.textContent = file.name;
      fileStatusSub.textContent = `✓ ${result.words.length} 語を読み込みました`;
      if (fileActionChip) fileActionChip.textContent = '別のファイルに変更';

      // デッキ名が未入力ならファイル名から自動入力
      if (!inputDeckName.value.trim()) {
        inputDeckName.value = file.name.replace(/\.json$/i, '').slice(0, 60);
      }
    };
    reader.onerror = () => {
      showImportError('ファイルの読み込みに失敗しました。');
    };
    reader.readAsText(file, 'UTF-8');
  }

  function updateTextParsePreview() {
    const raw = inputJsonText.value.trim();
    hideImportError();
    if (!raw) {
      textParseStatus.textContent = 'JSON配列をペースト';
      textParseStatus.className = 'parse-status';
      return;
    }
    const result = parseAndValidateVocabJSON(raw);
    if (result.ok) {
      textParseStatus.textContent = `✓ ${result.words.length} 語を認識しました`;
      textParseStatus.className = 'parse-status is-valid';
    } else {
      textParseStatus.textContent = '形式を確認してください';
      textParseStatus.className = 'parse-status is-invalid';
    }
  }

  function handleImportSubmit() {
    hideImportError();
    const deckName = inputDeckName.value.trim();
    if (!deckName) {
      showImportError('単語帳の名前を入力してください。');
      inputDeckName.focus();
      return;
    }

    let words = null;

    if (state.importMode === 'file') {
      if (!state.importFileWords) {
        showImportError('JSONファイルを選択してください。');
        return;
      }
      words = state.importFileWords;
    } else {
      const raw = inputJsonText.value.trim();
      if (!raw) {
        showImportError('JSONテキストを貼り付けてください。');
        inputJsonText.focus();
        return;
      }
      const result = parseAndValidateVocabJSON(raw);
      if (!result.ok) {
        showImportError(result.error);
        return;
      }
      words = result.words;
    }

    const newDeck = {
      id: `deck_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: deckName,
      createdAt: Date.now(),
      words
    };

    store.decks.push(newDeck);
    saveDecks();
    showToast(`「${deckName}」（${words.length}語）を追加しました`);
    switchView('decks', 'back');
  }

  function copySampleJsonToClipboard() {
    const text = window.SAMPLE_IMPORT_JSON || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast('サンプルJSONをコピーしました'))
        .catch(() => fallbackCopyText(text));
    } else {
      fallbackCopyText(text);
    }
  }

  function fallbackCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('サンプルJSONをコピーしました');
    } catch (_) {
      showToast('コピーに失敗しました');
    }
    document.body.removeChild(ta);
  }

  // ==========================================================
  // 8. イベント登録
  // ==========================================================
  function bindEvents() {
    // DECKS
    btnToggleDeckEdit.addEventListener('click', () => {
      state.isEditingDecks = !state.isEditingDecks;
      renderDecks();
    });
    btnGoImport.addEventListener('click', () => {
      state.isEditingDecks = false;
      switchView('import');
    });
    btnRestoreSample.addEventListener('click', () => {
      if (window.SAMPLE_DECK) {
        store.decks.push(deepClone(window.SAMPLE_DECK));
        saveDecks();
        renderDecks();
        showToast('サンプル単語帳を追加しました');
      }
    });

    // COURSE
    btnCourseBack.addEventListener('click', () => switchView('decks', 'back'));

    btnToggleSectionGroup.addEventListener('click', () => toggleCourseGroup('section'));
    btnToggleStarGroup.addEventListener('click', () => toggleCourseGroup('star'));
    btnTogglePracticeGroup.addEventListener('click', () => toggleCourseGroup('practice'));

    toggleRandomEl.addEventListener('change', () => {
      store.settings.random = toggleRandomEl.checked;
      if (store.settings.random) {
        store.settings.resume = false;
      }
      saveSettings();
      renderCourse();
    });

    toggleResumeEl.addEventListener('change', () => {
      store.settings.resume = toggleResumeEl.checked;
      if (store.settings.resume) {
        store.settings.random = false;
      }
      saveSettings();
      renderCourse();
    });

    // STUDY
    btnStudyClose.addEventListener('click', exitStudyToCourse);
    btnStep1Next.addEventListener('click', goToStep2);
    btnStep2Next.addEventListener('click', goToNextWord);
    btnOpenRating.addEventListener('click', openRatingModal);
    btnPrevWord.addEventListener('click', goToPrevWord);

    // カード右下の星タップでも苦手度モーダルを開ける（ステップ2時）
    studyCardStarsEl.addEventListener('click', () => {
      if (state.session && state.session.step === 2) {
        openRatingModal();
      }
    });

    // ステップ3 苦手度モーダル
    ratingBackdrop.addEventListener('click', closeRatingModalToStep2);
    ratingStarBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        handleStarTap(Number(btn.dataset.star));
      });
    });
    btnStep3Next.addEventListener('click', goToNextWord);

    // 解説カード全体のクリック／タップで全画面拡大（スクロール操作時の誤発火を防止）
    let etymTouchStartX = 0;
    let etymTouchStartY = 0;
    let etymMoved = false;

    studyEtymologyCard.addEventListener('touchstart', (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      etymTouchStartX = t.clientX;
      etymTouchStartY = t.clientY;
      etymMoved = false;
    }, { passive: true });

    studyEtymologyCard.addEventListener('touchmove', (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      if (Math.hypot(t.clientX - etymTouchStartX, t.clientY - etymTouchStartY) > 10) {
        etymMoved = true;
      }
    }, { passive: true });

    studyEtymologyCard.addEventListener('click', () => {
      if (etymMoved) {
        etymMoved = false;
        return;
      }
      if (state.session && state.session.step === 2) {
        openEtymologyModal();
      }
    });

    studyEtymologyCard.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (state.session && state.session.step === 2) {
          openEtymologyModal();
        }
      }
    });

    btnCloseEtymology.addEventListener('click', closeEtymologyModal);
    etymologyBackdrop.addEventListener('click', closeEtymologyModal);

    // 学習完了モーダル
    btnCompleteRetry.addEventListener('click', () => {
      const s = state.session;
      if (!s) return;
      let retryWords = s.sourceWords;
      if (s.courseKey.startsWith('star_') || s.courseKey === 'all_unstudied' || s.courseKey === 'all_weak' || s.courseKey === 'all_mastered') {
        const deck = getDeckById(s.deckId);
        if (s.courseKey === 'all_unstudied') {
          retryWords = deck
            ? deck.words.filter((w) => !isWordStudied(deck.id, w.id) && getWordRating(deck.id, w.id) === 0)
            : [];
        } else if (s.courseKey === 'all_weak') {
          retryWords = deck
            ? deck.words.filter((w) => getWordRating(deck.id, w.id) >= 1)
            : [];
        } else if (s.courseKey === 'all_mastered') {
          retryWords = deck
            ? deck.words.filter((w) => isWordStudied(deck.id, w.id) && getWordRating(deck.id, w.id) === 0)
            : [];
        } else {
          const level = Number(s.courseKey.replace('star_', ''));
          retryWords = deck
            ? deck.words.filter((w) => getWordRating(deck.id, w.id) === level)
            : [];
        }
        if (retryWords.length === 0) {
          showToast(`${s.courseLabel} の単語はなくなりました`);
          exitStudyToCourse();
          return;
        }
      }
      startStudySession({
        deckId: s.deckId,
        courseKey: s.courseKey,
        courseLabel: s.courseLabel,
        words: retryWords,
        baseOffset: s.baseOffset
      });
    });
    btnCompleteBack.addEventListener('click', exitStudyToCourse);

    // IMPORT
    btnImportBack.addEventListener('click', () => switchView('decks', 'back'));
    tabFile.addEventListener('click', () => setImportTab('file'));
    tabText.addEventListener('click', () => setImportTab('text'));

    btnDropzone.addEventListener('click', () => inputJsonFile.click());
    inputJsonFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      handleFileSelected(file);
      e.target.value = '';
    });

    // ドラッグ＆ドロップ対応
    btnDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      btnDropzone.classList.add('is-dragover');
    });
    btnDropzone.addEventListener('dragleave', () => {
      btnDropzone.classList.remove('is-dragover');
    });
    btnDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      btnDropzone.classList.remove('is-dragover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFileSelected(file);
    });

    inputJsonText.addEventListener('input', updateTextParsePreview);
    btnClearText.addEventListener('click', () => {
      inputJsonText.value = '';
      updateTextParsePreview();
      inputJsonText.focus();
    });

    btnImportSubmit.addEventListener('click', handleImportSubmit);

    // JSON ヘルプモーダル
    sampleJsonCode.textContent = window.SAMPLE_IMPORT_JSON || '';
    btnJsonHelp.addEventListener('click', () => modalJsonHelp.classList.remove('hidden'));
    btnCloseJsonHelp.addEventListener('click', () => modalJsonHelp.classList.add('hidden'));
    jsonHelpBackdrop.addEventListener('click', () => modalJsonHelp.classList.add('hidden'));
    btnCopySampleJson.addEventListener('click', copySampleJsonToClipboard);

    // デッキ名変更モーダル
    btnRenameCancel.addEventListener('click', closeRenameModal);
    renameBackdrop.addEventListener('click', closeRenameModal);
    btnRenameConfirm.addEventListener('click', confirmRenameDeck);
    inputRenameDeck.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirmRenameDeck();
      }
    });

    // JSON編集＆検索置換モーダル
    btnCloseEditJson.addEventListener('click', closeEditJsonModal);
    btnEditJsonCancel.addEventListener('click', closeEditJsonModal);
    editJsonBackdrop.addEventListener('click', closeEditJsonModal);
    btnEditJsonSave.addEventListener('click', saveEditJsonDeck);
    btnFormatEditJson.addEventListener('click', formatEditJsonText);
    inputEditJsonText.addEventListener('input', () => {
      updateEditJsonPreview();
      updateEditJsonFindStatus();
    });
    inputJsonFind.addEventListener('input', () => {
      state.editJsonFindIndex = -1;
      updateEditJsonFindStatus();
    });
    inputJsonFind.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        jumpToEditorMatch(e.shiftKey ? -1 : 1);
      }
    });
    btnFindPrev.addEventListener('click', () => jumpToEditorMatch(-1));
    btnFindNext.addEventListener('click', () => jumpToEditorMatch(1));
    btnReplaceOne.addEventListener('click', replaceOneInEditor);
    btnReplaceAll.addEventListener('click', replaceAllInEditor);

    // デッキ削除モーダル
    btnDeleteCancel.addEventListener('click', closeDeleteModal);
    deleteBackdrop.addEventListener('click', closeDeleteModal);
    btnDeleteConfirm.addEventListener('click', confirmDeleteDeck);
  }

  // ==========================================================
  // 9. PWA Service Worker 登録
  // ==========================================================
  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
          // ローカルfile://等では無視
        });
      });
    }
  }

  // ==========================================================
  // 初期化
  // ==========================================================
  function init() {
    loadStore();
    bindEvents();
    renderDecks();
    registerServiceWorker();
  }

  init();
})();
