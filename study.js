// Shared study tools. Keep the PWA and Tauri copies identical.
window.Study = (() => {
  const sections = [
    {id:'history', title:'История чтения', icon:'history', sub:'Последние 50 глав'},
    {id:'dictionary', title:'Библейский словарь', icon:'dictionary', sub:'Люди, места, события и термины'},
    {id:'outline', title:'Подготовка проповеди', icon:'outline', sub:'Стихи, заметки и тезисы'}
  ];
  function visit(data, bookNr, chapterIndex, verseIndex, translationId) {
    if (!Number.isInteger(bookNr) || bookNr<1 || bookNr>66
        || !Number.isInteger(chapterIndex) || chapterIndex<0 || chapterIndex>150
        || verseIndex!=null && (!Number.isInteger(verseIndex) || verseIndex<0 || verseIndex>=200)) return false;
    const list = data.history || [];
    const same = h => h.bookNr === bookNr && h.chapterIndex === chapterIndex && h.translationId===translationId;
    if (list.length && same(list[0]) && (verseIndex == null || verseIndex === list[0].verseIndex)) return false;
    const next={bookNr,chapterIndex,verseIndex:verseIndex ?? 0};
    if (translationId) next.translationId=translationId;
    data.history = [next, ...list.filter(h => !same(h))].slice(0,50);
    return true;
  }
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function button(label, click) {
    const el = node('button', label);
    el.type = 'button';
    el.onclick = click;
    return el;
  }
  let entries;
  async function open(id, api) {
    const data = api.data;
    const tools = api.studyModel;
    const section = sections.find(s => s.id === id);
    if (!section) return;
    const dialog = node('dialog', null, 'study');
    const header = node('header');
    let requestClose = () => dialog.close();
    const close = button('×', () => requestClose());
    close.setAttribute('aria-label','Закрыть');
    header.append(node('h2', section.title), close);
    dialog.setAttribute('aria-label',section.title);
    dialog.dataset.section = id;
    const main = node('div', null, 'study-content');
    const routeStatus = node('small',null,'study-route-status');
    routeStatus.setAttribute('role','status');
    dialog.append(header,routeStatus,main);
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    const ref = (b,c,v) => (api.book(b) || String(b)) + ' ' + (c+1) + ':' + (v+1);
    const go = async (b,c,v,edition,end) => {
      routeStatus.textContent = '';
      const opened = await (api.goPassage ? api.goPassage(b,c,v,edition,end) : api.go(b,c,v));
      if (opened !== false) dialog.close();
      else routeStatus.textContent = 'Отрывок не открыт. Проверьте доступность его перевода.';
    };
    const withEdition = (label, edition) => {
      const badge = api.editionLabel?.(edition);
      return badge ? label + ' · ' + badge : label;
    };
    const field = (tag, id, label) => {
      const field = node(tag);
      field.id = 'study-' + id;
      const title = node('label',label);
      title.htmlFor = field.id;
      const pair = node('div',null,'editor-set');
      pair.append(title,field);
      return [pair,field];
    };
    if (id === 'history') {
      const render = () => {
        main.replaceChildren();
        const history = data.history || [];
        if (!history.length) main.append(node('p','Откройте главу, чтобы вернуться к ней позже.'));
        history.forEach(({bookNr:b, chapterIndex:c, verseIndex:v, translationId},i) => {
          const label = withEdition((i ? '↗  ' : 'Сейчас  ·  ') + ref(b,c,v),translationId);
          main.append(button(label, () => go(b,c,v,translationId)));
        });
        if (history.length > 1) main.prepend(button('Очистить историю', async () => {
          if (confirm('Оставить только текущую главу?')) {
            data.history = history.slice(0,1);
            if (await api.save({clearHistory:true})) render();
          }
        }));
      };
      render();
    } else if (id === 'dictionary') {
      main.append(node('p','Загрузка словаря…'));
      try {
        if (!entries) {
          const response = await fetch(api.url);
          if (!response.ok) throw Error();
          entries = (await response.json()).sort((a,b) => a.title.localeCompare(b.title,'ru'));
        }
      } catch {
        if (dialog.open) main.textContent = 'Словарь не загружен. Проверьте подключение.';
        return;
      }
      if (!dialog.open) return;
      const [searchField,search] = field('input','dictionary-search','Слово или фраза');
      const [groupField,group] = field('select','dictionary-group','Раздел словаря');
      const list = node('div',null,'study-content');
      const status = node('small');
      status.setAttribute('role','status');
      search.placeholder = 'Например, Иисус Навин';
      search.type = 'search';
      group.add(new Option('Все разделы',''));
      for (const g of tools.DICTIONARY_GROUPS) group.add(new Option(g,g));
      const render = () => {
        const matches = tools.searchDictionary(entries,search.value,group.value);
        status.textContent = 'Найдено: ' + matches.length;
        const frag = document.createDocumentFragment();
        for (const entry of matches) {
          const card = node('article',null,'study-dictionary-entry');
          card.append(node('small',entry.group),node('h3',entry.title),node('p',entry.body));
          const links = node('div',null,'study-ref');
          for (const key of [entry.ref,...(entry.related || [])]) {
            const location = tools.dictionaryReference(key);
            if (!location) continue;
            const { bookNr,chapterIndex,verseIndex } = location;
            links.append(button(withEdition(ref(bookNr,chapterIndex,verseIndex),'synodal'),
              () => go(bookNr,chapterIndex,verseIndex,'synodal')));
          }
          card.append(links);
          frag.append(card);
        }
        list.replaceChildren(frag.childNodes.length ? frag : node('p','Совпадений нет'));
      };
      search.oninput = group.onchange = render;
      main.replaceChildren(searchField,groupField,status,list);
      render();
    } else if (id === 'outline') {
      const [pickField,pick] = field('select','draft-picker','Черновики и конспекты');
      const [titleField,title] = field('input','sermon-title','Тема проповеди');
      const [bodyField,body] = field('textarea','sermon-body','Развёрнутые заметки');
      const [passageField,passageInput] = field('input','sermon-passage','Ссылка на место Писания');
      const [pointField,pointInput] = field('input','sermon-point','Новый тезис');
      const [noteField,notes] = field('select','sermon-notes','Добавить из заметок к стихам');
      const intro = node('p','Черновики и конспекты хранятся на этом устройстве. Тезисы и места Писания можно редактировать отдельно.', 'study-intro');
      const status = node('small');
      status.setAttribute('role','status');
      const pointList = node('ol',null,'study-list');
      const passageList = node('ol',null,'study-list');
      title.maxLength = tools.DRAFT_TITLE_LIMIT;
      body.rows = 7; body.maxLength = tools.DRAFT_BODY_LIMIT;
      pointInput.maxLength = tools.POINT_LIMIT;
      passageInput.placeholder = 'Например, Ин 3:16–18';
      notes.add(new Option('Не выбрано',''));
      for (const n of api.notes) notes.add(new Option(n.slice(0,90),n));
      notes.disabled = !api.notes.length;
      let workspace = tools.loadSermonWorkspace(data);
      let selection = 'drafts';
      const id = () => window.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      let editing = workspace.drafts.find(draft => draft.id === workspace.active) || tools.makeSermon(id());
      let timer = 0, version = 0, savedVersion = 0;
      let pending = Promise.resolve(true);
      let switching = false;
      let focusAfterSwitch = null;
      const maybeClone = input => ({ ...input, passages:input.passages.map(p => ({ ...p })),points:[...input.points] });
      editing = maybeClone(editing);

      function renderPick() {
        const draftGroup = node('optgroup'), savedGroup = node('optgroup');
        draftGroup.label = 'Черновики';
        savedGroup.label = 'Конспекты';
        for (const [collection,group] of [['drafts',draftGroup],['saved',savedGroup]]) {
          const list = workspace[collection];
          const visible = collection === selection && !list.some(item => item.id === editing.id) ? [editing,...list] : list;
          for (const item of visible) group.append(new Option(item.title || 'Без названия',collection + ':' + item.id));
        }
        pick.replaceChildren(draftGroup,savedGroup);
        pick.value = selection + ':' + editing.id;
      }

      async function commit(next) {
        data.sermonDrafts = next.drafts;
        data.sermonNotes = next.saved;
        data.activeSermonDraftId = next.active;
        data.draftTitle = '';
        data.draftBody = '';
        if (!await api.save()) { status.textContent = 'Не удалось сохранить. Текст остался в редакторе.'; return false; }
        workspace = next;
        return true;
      }

      function saveCurrent() {
        clearTimeout(timer);
        const snapshot = maybeClone(editing), collection = selection, current = version;
        snapshot.points = snapshot.points.map(point => point.trim()).filter(Boolean);
        const save = async () => {
          if (current <= savedVersion) return true;
          if (!workspace[collection].some(item => item.id === snapshot.id) && workspace[collection].length >= tools.COLLECTION_LIMIT) {
            status.textContent = 'Достигнут предел: ' + tools.COLLECTION_LIMIT + ' записей. Скачайте текст или удалите одну запись.';
            return false;
          }
          if (!await commit(tools.updateSermon(workspace,collection,snapshot))) return false;
          savedVersion = current;
          if (editing.id === snapshot.id) {
            status.textContent = current === version ? 'Сохранено' : 'Есть несохранённые изменения';
            renderPick();
          }
          return true;
        };
        pending = pending.then(save,save);
        return pending;
      }

      function changed() {
        version++;
        status.textContent = 'Изменения не сохранены';
        clearTimeout(timer);
        timer = setTimeout(saveCurrent,450);
      }

      async function exclusive(action, allowFailedSave = false) {
        if (switching) return;
        switching = true;
        const priorFocus = document.activeElement;
        const controls = [...main.querySelectorAll('button, input, select, textarea')];
        const available = controls.filter(control => !control.disabled);
        for (const control of available) control.disabled = true;
        main.setAttribute('aria-busy','true');
        try {
          let saved = await saveCurrent();
          while (saved && savedVersion < version) saved = await saveCurrent();
          if (saved || allowFailedSave) await action(saved);
        } finally {
          switching = false;
          for (const control of available) control.disabled = false;
          main.removeAttribute('aria-busy');
          const target = focusAfterSwitch || priorFocus;
          focusAfterSwitch = null;
          if (dialog.open && target?.isConnected && !target.hidden) target.focus({preventScroll:true});
        }
      }

      function renderLists() {
        pointList.replaceChildren();
        for (const [i,text] of editing.points.entries()) {
          const li = node('li');
          const input = node('input');
          input.value = text;
          input.maxLength = tools.POINT_LIMIT;
          input.setAttribute('aria-label','Тезис ' + (i+1));
          input.oninput = () => { editing.points[i] = input.value; changed(); };
          const remove = button('Убрать тезис', () => { editing.points.splice(i,1); changed(); renderLists(); pointInput.focus(); });
          li.append(input,remove);
          pointList.append(li);
        }
        passageList.replaceChildren();
        for (const [i,passage] of editing.passages.entries()) {
          const li = node('li');
          const refRow = node('div',null,'study-ref');
          if (Number.isInteger(passage.bookNr) && Number.isInteger(passage.chapterIndex) && Number.isInteger(passage.verseIndex)) {
            refRow.append(button(withEdition(passage.ref,passage.translationId),() => exclusive(() =>
              go(passage.bookNr,passage.chapterIndex,passage.verseIndex,passage.translationId,passage.endVerseIndex))));
          } else refRow.append(node('strong',passage.ref));
          li.append(refRow,node('p',passage.text,'study-overflow'),
            button('Убрать ссылку',() => { editing.passages.splice(i,1); changed(); renderLists(); passageInput.focus(); }));
          passageList.append(li);
        }
      }

      function activate(collection, value) {
        clearTimeout(timer);
        selection = collection;
        editing = maybeClone(value);
        savedVersion = version;
        title.value = editing.title;
        body.value = editing.userNotes;
        passageInput.value = pointInput.value = '';
        archive.hidden = selection !== 'drafts';
        clone.hidden = selection !== 'saved';
        renderPick();
        renderLists();
      }

      const addPassage = button('+ Добавить ссылку', async () => {
        const selectedId = editing.id;
        let result;
        try { result = tools.normalizePassage(await api.lookup(passageInput.value.trim())); } catch {}
        if (selectedId !== editing.id) return;
        if (!result) { status.textContent = 'Укажите книгу, главу и стих или диапазон.'; return; }
        if (editing.passages.length >= tools.COLLECTION_LIMIT) { status.textContent = 'В конспекте уже 200 ссылок.'; return; }
        if (editing.passages.some(p => p.ref === result.ref && p.translationId === result.translationId)) {
          status.textContent = 'Эта ссылка уже добавлена.';
          return;
        }
        editing.passages.push(result);
        passageInput.value = '';
        changed();
        renderLists();
        passageInput.focus();
      });
      const addPoint = button('+ Добавить тезис', () => {
        const value = pointInput.value.trim();
        if (!value) return;
        if (editing.points.length >= tools.COLLECTION_LIMIT) { status.textContent = 'В конспекте уже 200 тезисов.'; return; }
        editing.points.push(value);
        pointInput.value = '';
        changed();
        renderLists();
        pointInput.focus();
      });
      const archive = button('Сохранить в конспекты',() => exclusive(async () => {
        if (!tools.hasSermonContent(editing)) { status.textContent = 'Сначала добавьте материал.'; return; }
        if (workspace.saved.length >= tools.COLLECTION_LIMIT) { status.textContent = 'В архиве уже 200 конспектов.'; return; }
        const note = { ...editing,title:editing.title.trim() || 'Проповедь',points:editing.points.map(p => p.trim()).filter(Boolean) };
        if (await commit(tools.archiveSermon(workspace,note))) {
          activate('saved',workspace.saved.find(item => item.id === note.id));
          status.textContent = 'Конспект сохранён';
        }
      }));
      const clone = button('Взять за основу',() => exclusive(async () => {
        const draft = { ...editing,id:id(),createdAt:Date.now(),title:editing.title,points:editing.points.map(p => p.trim()).filter(Boolean) };
        if (workspace.drafts.length >= tools.COLLECTION_LIMIT) { status.textContent = 'Уже 200 черновиков.'; return; }
        if (await commit(tools.updateSermon(workspace,'drafts',draft))) activate('drafts',draft);
      }));
      const create = button('+ Новый черновик',() => exclusive(async () => {
        if (workspace.drafts.length >= tools.COLLECTION_LIMIT) { status.textContent = 'Уже 200 черновиков.'; return; }
        const draft = tools.makeSermon(id());
        if (await commit(tools.updateSermon(workspace,'drafts',draft))) {
          activate('drafts',draft);
          focusAfterSwitch = title;
        }
      }));
      const remove = button('Удалить запись',() => exclusive(async () => {
        if (!confirm('Удалить «' + (editing.title || 'Без названия') + '»?')) return;
        if (await commit(tools.deleteSermon(workspace,selection,editing.id))) {
          activate('drafts',workspace.drafts[0] || tools.makeSermon(id()));
          status.textContent = 'Запись удалена';
        }
      }));
      const exportMarkdown = button('Скачать Markdown',() => {
        const url = URL.createObjectURL(new Blob([tools.sermonMarkdown(editing)], { type:'text/markdown;charset=utf-8' }));
        const a = node('a');
        a.href = url;
        a.download = (editing.title.replace(/[^\p{L}\p{N} ()-]+/gu,'_').trim().slice(0,90) || 'propoved') + '.md';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url),1000);
      });
      title.oninput = () => { editing.title = title.value; changed(); };
      body.oninput = () => { editing.userNotes = body.value; changed(); };
      notes.onchange = () => {
        if (!notes.value) return;
        const next = [body.value.trimEnd(), notes.value].filter(Boolean).join('\n\n');
        if (next.length > body.maxLength) status.textContent = 'Лимит заметок — 20 000 символов.';
        else { body.value = editing.userNotes = next; changed(); }
        notes.selectedIndex = 0;
      };
      pick.onchange = () => {
        const split = pick.value.indexOf(':');
        const collection = pick.value.slice(0,split), key = pick.value.slice(split+1);
        exclusive(async () => {
          const choice = workspace[collection]?.find(item => item.id === key);
          if (!choice) return;
          if (collection === 'drafts' && workspace.active !== key && !await commit({ ...workspace,active:key })) return;
          activate(collection,choice);
        }).finally(renderPick);
      };
      requestClose = () => exclusive(saved => {
        if (saved || confirm('Изменения не сохранены. Закрыть редактор без них?')) dialog.close();
      }, true);
      dialog.addEventListener('cancel',e => { e.preventDefault(); requestClose(); });
      const actions = node('div',null,'study-buttons');
      actions.append(archive,clone,exportMarkdown,remove);
      const points = node('fieldset',null,'editor-set');
      points.append(node('legend','Тезисы'),pointList,pointField,addPoint);
      const passages = node('fieldset',null,'editor-set');
      passages.append(node('legend','Места Писания'),passageList,passageField,addPassage);
      const suggestions = node('div',null,'study-content');
      suggestions.setAttribute('aria-live','polite');
      const analyze = button('Выделить главные мысли',() => {
        const list = tools.suggestPoints(body.value,editing.points);
        suggestions.replaceChildren(node('small',list.length
          ? 'Выберите предложения для плана. Анализ выполнен на устройстве.'
          : 'Добавьте в заметки несколько полных предложений. Уже добавленные тезисы не повторяются.'));
        const draft = editing;
        for (const text of list) {
          const insert = button('+ '+text, () => {
            if (draft!==editing || !body.value.includes(text)) return suggestions.replaceChildren();
            if (editing.points.length >= tools.COLLECTION_LIMIT) { status.textContent='Достигнут лимит тезисов'; return; }
            if (!editing.points.includes(text)) { editing.points.push(text); changed(); renderLists(); }
            insert.remove();
          });
          suggestions.append(insert);
        }
      });
      body.addEventListener('input', () => suggestions.replaceChildren());
      pick.addEventListener('change', () => suggestions.replaceChildren());
      create.addEventListener('click', () => suggestions.replaceChildren());
      main.append(intro,pickField,create,titleField,passages,points,noteField,bodyField,analyze,suggestions,status,actions);
      activate(selection,editing);
    }
  }
  return { sections, open, visit };
})();
