// Shared study tools. Keep the PWA and Tauri copies identical.
window.Study = (() => {
  const sections = [
    {id:'history', title:'История чтения', icon:'books', sub:'Последние 50 глав'},
    {id:'dictionary', title:'Библейский словарь', icon:'search', sub:'Люди, места, события и термины'},
    {id:'outline', title:'Подготовка проповеди', icon:'notes', sub:'Стихи, заметки и тезисы'}
  ];
  function visit(data, bookNr, chapterIndex, verseIndex) {
    const list = data.history || [];
    const same = h => h.bookNr === bookNr && h.chapterIndex === chapterIndex;
    if (list.length && same(list[0]) && (verseIndex == null || verseIndex === list[0].verseIndex)) return false;
    data.history = [{ bookNr, chapterIndex, verseIndex: verseIndex ?? 0 }, ...list.filter(h => !same(h))].slice(0,50);
    return true;
  }
  function validate(data) {
    if (data.history != null && (!Array.isArray(data.history) || !data.history.every(h =>
      h && Number.isInteger(h.bookNr) && h.bookNr >= 1 && h.bookNr <= 66 &&
      Number.isInteger(h.chapterIndex) && h.chapterIndex >= 0 && h.chapterIndex < 150 &&
      Number.isInteger(h.verseIndex) && h.verseIndex >= 0 && h.verseIndex < 200))) throw Error('history');
    for (const k of ['draftTitle','draftBody']) if (data[k] != null && typeof data[k] !== 'string') throw Error(k);
    if (data.sermonNotes != null && (!Array.isArray(data.sermonNotes) || !data.sermonNotes.every(n =>
      n && typeof n.title === 'string' && typeof n.userNotes === 'string'))) throw Error('sermons');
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
    const dialog = node('dialog', null, 'study');
    const header = node('header');
    const close = button('×', () => dialog.close());
    close.setAttribute('aria-label','Закрыть');
    header.append(node('h2', sections.find(s => s.id === id).title), close);
    dialog.setAttribute('aria-label',header.firstChild.textContent);
    dialog.dataset.section = id;
    const main = node('div', null, 'study-content');
    dialog.append(header, main);
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    const ref = (b,c,v) => api.book(b) + ' ' + (c+1) + ':' + (v+1);
    const go = (b,c,v) => { dialog.close(); api.go(b,c,v); };
    if (id === 'history') {
      const render = () => {
        main.replaceChildren();
        const history = data.history || [];
        if (!history.length) main.append(node('p','Откройте главу, чтобы вернуться к ней позже.'));
        history.forEach(({bookNr:b, chapterIndex:c, verseIndex:v},i) => {
          main.append(button((i ? '↗  ' : 'Сейчас  ·  ') + ref(b,c,v), () => go(b,c,v)));
        });
        if (history.length > 1) main.prepend(button('Очистить историю', () => {
          if (confirm('Оставить только текущую главу?')) {
            data.history = history.slice(0,1); api.save(); render();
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
      } catch { main.textContent = 'Словарь не загружен. Проверьте подключение.'; return; }
      const search = node('input'), group = node('select'), list = node('div',null,'study-content');
      search.placeholder = 'Найти слово или фразу';
      search.type = 'search';
      group.setAttribute('aria-label','Раздел словаря');
      for (const g of ['Все разделы','Люди','Места','События','Термины']) group.add(new Option(g,g));
      const normalize = s => s.toLowerCase().replaceAll('ё','е').trim();
      const render = () => {
        const frag = document.createDocumentFragment();
        for (const e of entries) {
          if (group.selectedIndex && e.group !== group.value) continue;
          if (!normalize(e.title+' '+e.body).includes(normalize(search.value))) continue;
          const [b,c,v] = e.ref.split(':').map(Number);
          const card = button('', () => go(b,c-1,v-1));
          card.append(node('small', e.group+'  ·  '+ref(b,c-1,v-1)+'  →'), node('strong',e.title),node('span',e.body));
          frag.append(card);
        }
        list.replaceChildren(frag.childNodes.length ? frag : node('p','Совпадений нет'));
      };
      search.oninput = group.onchange = render;
      main.replaceChildren(search,group,list);
      render();
    } else {
      const title = node('input'), body = node('textarea'), input = node('input'), notes = node('select');
      const status = node('small'), saved = node('div',null,'study-content');
      status.setAttribute('role','status');
      title.placeholder = 'Тема проповеди'; title.maxLength = 200;
      body.placeholder = 'Редактируйте план здесь'; body.rows = 8; body.maxLength = 20000;
      title.value = data.draftTitle || ''; body.value = data.draftBody || '';
      input.placeholder = 'Тезис или ссылка, например Ин 3:16';
      notes.add(new Option('Добавить из заметок…',''));
      for (const n of api.notes) notes.add(new Option(n.slice(0,90),n));
      notes.disabled = !api.notes.length;
      const save = async () => {
        data.draftTitle = title.value; data.draftBody = body.value;
        status.textContent = (await api.save()) ? 'Черновик сохранён' : 'Ошибка сохранения. Скопируйте текст.';
      };
      title.oninput = body.oninput = save;
      const append = text => {
        const next = [body.value.trimEnd(),text].filter(Boolean).join('\n\n');
        if (next.length > body.maxLength) { status.textContent = 'Лимит плана — 20 000 символов'; return; }
        body.value = next; body.scrollTop = body.scrollHeight; save(); return true;
      };
      notes.onchange = () => { if (notes.value) append(notes.value); notes.selectedIndex = 0; };
      const row = node('div',null,'study-buttons');
      row.append(button('+ Стих',async () => {
        let text;
        try { text = await api.lookup(input.value.trim()); } catch {}
        if (!text) status.textContent = 'Укажите книгу, главу и стих';
        else if (append(text)) input.value = '';
      }), button('+ Тезис', () => { if (input.value.trim() && append('• '+input.value.trim())) input.value = ''; }));
      function render() {
        saved.replaceChildren(node('strong','Конспекты'));
        for (const note of data.sermonNotes || []) {
          const details = node('details');
          details.append(node('summary',note.title), node('p',note.userNotes),button('Взять за основу',() => {
            if (body.value && !confirm('Заменить черновик?')) return;
            title.value = note.title; body.value = note.userNotes; save(); title.focus();
          }));
          saved.append(details);
        }
      }
      main.append(title,input,row,notes,body,status,button('Сохранить в конспекты',async () => {
        if (!body.value.trim()) { status.textContent = 'Сначала добавьте текст'; return; }
        const note = { id: crypto.randomUUID?.() || String(Date.now()), createdAt: Date.now(), title: title.value.trim() || 'Проповедь', userNotes: body.value };
        data.sermonNotes = [note,...(data.sermonNotes || [])];
        title.value = body.value = ''; await save(); render();
      }),saved);
      render();
    }
  }
  return { sections, open, visit, validate };
})();
