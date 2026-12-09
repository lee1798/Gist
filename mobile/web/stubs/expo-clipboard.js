export async function setStringAsync(text) {
  try { await navigator.clipboard.writeText(text); } catch (e) {}
  return true;
}
