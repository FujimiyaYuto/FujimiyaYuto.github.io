const shelf = document.querySelector('#shelf');
if (shelf) {
  const books = [...shelf.children];
  const query = document.querySelector('#query');
  const genre = document.querySelector('#genre');
  const order = document.querySelector('#order');
  const normalize = value => value.normalize('NFKC').trim().toLocaleLowerCase();
  const more = document.querySelector('#more-books');
  const batchSize = 24;
  let limit = batchSize;
  function filterBooks() {
    const needle = normalize(query.value);
    let matches = 0;
    for (const book of books) {
      const matchesQuery = normalize(book.dataset.title).includes(needle);
      const matchesGenre = !genre.value || genre.value === book.dataset.genre;
      if (matchesQuery && matchesGenre) {
        matches += 1;
        book.hidden = matches > limit;
      } else book.hidden = true;
    }
    document.querySelector('#no-books').hidden = matches > 0;
    more.hidden = matches <= limit;
  }
  function resetFilter() {
    limit = batchSize;
    filterBooks();
  }
  query.addEventListener('input', resetFilter);
  genre.addEventListener('change', resetFilter);
  order.addEventListener('change', () => {
    books.sort((a,b) => b.dataset[order.value].localeCompare(a.dataset[order.value]));
    shelf.replaceChildren(...books);
    resetFilter();
  });
  more.addEventListener('click', () => { limit += batchSize; filterBooks(); });
  filterBooks();
}
const chapters = document.querySelector('#chapters');
if (chapters) {
  function showProgress() {
    const record = readingStore.get('work.' + chapters.dataset.work);
    const resume = document.querySelector('#resume');
    if (resume) resume.hidden = true;
    for (const row of chapters.querySelectorAll('.chapter')) {
      const id = row.dataset.id;
      const total = Number(row.dataset.pages);
      row.lastElementChild.textContent = record.read?.includes(id) ? '読了 ✓' : '→';
      if (total && id === record.episode && resume) {
        const page = Math.min(total, Math.max(1, Number(record.page) || 1));
        resume.href = row.href + '?p=' + page + '&offset=' + (Number(record.offset) || 0);
        resume.textContent = '続きから読む（' + page + '頁）';
        resume.hidden = false;
      }
    }
  }
  showProgress();
  window.addEventListener('pageshow', showProgress);
}
