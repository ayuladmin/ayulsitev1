/** The opening plays in full once, and quicker for anyone coming back. */
const KEY = 'ayul:seen';

function seen() {
  try {
    const before = localStorage.getItem(KEY) !== null;
    localStorage.setItem(KEY, '1');
    return before;
  } catch {
    return false;
  }
}

const params = new URLSearchParams(location.search);

export const opening = {
  /** 1 = the full three seconds */
  pace: params.has('skip') ? 60 : seen() ? 1.75 : 1,
};
