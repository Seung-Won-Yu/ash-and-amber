// Sound and presentation choices: one owner for reading, saving and showing them.
import { loadPreferences, savePreferences, reduceMotion } from '../preferences.js';
import { createAudio } from '../sound/audio.js';
import { icon } from './icons.js';
import { markup, when } from './markup.js';

const SOUND_KEY = 'ash-sound';

const volumeControl = (key, name, value) => markup`
  <label class="volume-preference">
    <span>${name}</span>
    <input type="range" min="0" max="10" step="1" value="${value}" data-preference="${key}" style="--level:${value * 10}%" aria-valuetext="${value * 10}%">
    <output>${value * 10}</output>
  </label>`;
const switchControl = (key, name, hint, on) => markup`
  <label>
    <span>${name}<small>${hint}</small></span>
    <input type="checkbox" data-preference="${key}" ${on ? 'checked' : ''}>
  </label>`;
// iPhones offer pages no motor, so the choice appears there only with a controller.
const canShake = () => matchMedia('(pointer: coarse)').matches && 'vibrate' in navigator || [...navigator.getGamepads?.() ?? []].some(pad => pad?.vibrationActuator);

export function preferenceControls(preferences, sound) {
  const motion = (value, name) => `<option value="${value}" ${preferences.motion === value ? 'selected' : ''}>${name}</option>`;
  return markup`
    <div class="play-preferences">
      <p class="preference-intro">설정은 바로 적용되며 이 브라우저에 기억해요.</p>
      <div class="preference-options">
        ${switchControl('sound', '소리', '음악과 효과음 전체', sound)}
        ${volumeControl('music', '음악', preferences.music)}
        ${volumeControl('effects', '효과음', preferences.effects)}
        ${switchControl('damageNumbers', '피해 숫자', '적에게 준 피해량 표시', preferences.damageNumbers)}
        ${when(canShake(), () => switchControl('haptics', '진동', '맞거나 돌파할 때 손에 전해요', preferences.haptics))}
        <label class="motion-preference">
          <span>움직임 표현<small>공격 예고와 실제 판정은 유지</small></span>
          <select data-preference="motion" aria-label="움직임 표현">${motion('system', '기기 설정 따르기')}${motion('reduced', '모션 줄이기')}</select>
        </label>
      </div>
      <p class="preference-note" data-preference-status role="status">
        <span class="keyboard-copy">WASD / 방향키 이동 · Esc / P 계속하기 · 1–3 성장 선택</span>
        <span class="touch-copy">왼쪽 조이스틱 이동 · 무기 아이콘으로 장비 확인</span>
      </p>
    </div>`;
}

export function createSettings({ storage, soundButton, onReduced }) {
  const preferences = loadPreferences(storage), audio = createAudio();
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let sound = true, dialog = null;
  try { sound = storage.getItem(SOUND_KEY) !== 'off'; } catch { /* Private storage can be unavailable. */ }
  const reduced = () => reduceMotion(preferences, systemMotion.matches);
  function applyMotion() {
    document.body.classList.toggle('reduce-motion', reduced());
    if (reduced()) onReduced();
  }
  function showSound() {
    soundButton.innerHTML = icon(sound ? 'sound' : 'mute');
    soundButton.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기');
    soundButton.setAttribute('aria-pressed', String(sound));
  }
  // Browsers only allow sound after a gesture, so this runs from one.
  function wakeSound() {
    if (sound && !audio.unlock()) { sound = false; showSound(); }
  }
  function setVolume(control, key) {
    preferences[key] = Number(control.value);
    control.style.setProperty('--level', `${preferences[key] * 10}%`);
    control.setAttribute('aria-valuetext', `${preferences[key] * 10}%`);
    control.nextElementSibling.textContent = preferences[key] * 10;
    audio.setLevels({ [key]: preferences[key] });
    // A pause is silent, but a level can only be judged by ear.
    wakeSound();
    if (key === 'effects' && sound) audio.play('choose');
  }
  function setSound(enabled) {
    sound = enabled;
    let saved = false;
    try { storage.setItem(SOUND_KEY, sound ? 'on' : 'off'); saved = true; } catch { /* Kept for this window. */ }
    if (sound) wakeSound(); else audio.suspend();
    showSound();
    return saved;
  }
  function bind(root) {
    for (const control of root.querySelectorAll('input[type="range"][data-preference]')) control.oninput = () => setVolume(control, control.dataset.preference);
    for (const control of root.querySelectorAll('[data-preference]')) control.onchange = () => {
      const key = control.dataset.preference;
      let saved;
      if (key === 'sound') { saved = setSound(control.checked); control.checked = sound; }
      else {
        if (control.type !== 'range') preferences[key] = key === 'motion' ? control.value : control.checked;
        saved = savePreferences(storage, preferences); applyMotion();
      }
      root.querySelector('[data-preference-status]').textContent = saved ? '설정을 기억했어요. 다음 판에도 적용돼요.' : '이 창에 적용했어요. 브라우저 저장은 사용할 수 없어요.';
    };
  }
  function open(trigger) {
    if (dialog?.open) return;
    dialog = document.createElement('dialog');
    dialog.className = 'app-settings';
    dialog.setAttribute('aria-labelledby', 'app-settings-title');
    dialog.innerHTML = markup`
      <header>
        <div><h2 id="app-settings-title">게임 설정</h2></div>
        <button class="app-settings-close" aria-label="설정 닫기" autofocus>×</button>
      </header>
      ${preferenceControls(preferences, sound)}`;
    document.body.append(dialog);
    bind(dialog);
    dialog.querySelector('.app-settings-close').onclick = () => dialog.close();
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button,input,select')], first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    dialog.addEventListener('close', () => {
      dialog.remove(); dialog = null;
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
  }
  audio.setLevels({ music: preferences.music, effects: preferences.effects });
  applyMotion(); showSound();
  systemMotion.addEventListener('change', applyMotion);
  return {
    preferences, reduced, audio, wakeSound, bind, open,
    get sound() { return sound; },
    get isOpen() { return !!dialog?.open; },
    toggleSound: () => setSound(!sound)
  };
}
