export const PREFERENCES_KEY = 'ash-preferences-v1';
// Volumes are kept as slider steps from 0 to 10. Older saves have neither.
const volumeStep = (value, usual) => Number.isInteger(value) && value >= 0 && value <= 10 ? value : usual;
function normalizePreferences(value) {
  return {
    motion: value?.motion === 'reduced' ? 'reduced' : 'system', damageNumbers: value?.damageNumbers !== false, haptics: value?.haptics !== false,
    music: volumeStep(value?.music, 6), effects: volumeStep(value?.effects, 10)
  };
}
export function loadPreferences(storage) {
  try { return normalizePreferences(JSON.parse(storage?.getItem(PREFERENCES_KEY) ?? 'null')); }
  catch { return normalizePreferences(null); }
}
export function savePreferences(storage, preferences) {
  try { storage.setItem(PREFERENCES_KEY, JSON.stringify(normalizePreferences(preferences))); return true; }
  catch { return false; }
}
export const reduceMotion = (preferences, systemReduced) => preferences.motion === 'reduced' || systemReduced;
