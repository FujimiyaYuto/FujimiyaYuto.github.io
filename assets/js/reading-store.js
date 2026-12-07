// Storage may be disabled or full in a private browsing session.
window.readingStore = {
  get(key) {
    try { return JSON.parse(localStorage.getItem('fujimiya.reader.' + key)) || {}; }
    catch { return {}; }
  },
  set(key, value) {
    try { localStorage.setItem('fujimiya.reader.' + key, JSON.stringify(value)); }
    catch { /* The current session can continue reading. */ }
  }
};
