// The song browser is embedded in the stage; the play engine and JSZip still
// load only when a player starts a chart or opens a local pack.

import { bindHomeScreen, showHomeNotice, showHomeScreen, showHomeStatus } from './homeScreen.js';
import {
  COMBO_DIGIT_DESIGNS,
  readComboDigitDesign,
  updateComboDigitDesign
} from './comboDigitDesigns.js?v=dropout-combo-digits-20261127-1';
import {
  readPlaySettings,
  updatePlaySettings
} from './playSettings.js?v=diva-arrow-skin-20261212-1';
import {
  getLanguage,
  initializeLanguage,
  translate
} from './i18n.js?v=selection-song-cache-20261212-1';
import { THREEJS_THEME_OPTIONS } from './threeJsThemeOptions.js?v=diva-arrow-skin-20261212-1';

initializeLanguage();

const LANGUAGE_BADGES = Object.freeze({ es: '🇪🇸 ESP', en: '🇬🇧 ENG', ja: '🇯🇵 JPN' });
const languageSelectorDisplay = document.getElementById('language-selector-display');

function updateLanguageSelectorDisplay(language = getLanguage()) {
  if (languageSelectorDisplay) {
    languageSelectorDisplay.textContent = LANGUAGE_BADGES[language] || LANGUAGE_BADGES.es;
  }
}

updateLanguageSelectorDisplay();
window.addEventListener('stepmania-language-change', (event) => {
  updateLanguageSelectorDisplay(event.detail?.language);
});

const dateLocaleForLanguage = (language) =>
  language === 'en' ? 'en-GB' : language === 'ja' ? 'ja-JP' : 'es-ES';

const toolbarClock = document.getElementById('toolbar-clock');
const toolbarClockText = document.getElementById('toolbar-clock-text');
if (toolbarClock && toolbarClockText) {
  let timeFormatter = new Intl.DateTimeFormat(dateLocaleForLanguage(getLanguage()), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });

  const updateToolbarClock = () => {
    const now = new Date();
    toolbarClockText.textContent = timeFormatter.format(now);
    toolbarClock.dateTime = now.toTimeString().slice(0, 5);
    window.setTimeout(
      updateToolbarClock,
      (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 20
    );
  };

  updateToolbarClock();
  window.addEventListener('stepmania-language-change', (event) => {
    timeFormatter = new Intl.DateTimeFormat(dateLocaleForLanguage(event.detail.language), {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    });
  });
}

const UI_BUTTON_SOUND_URL = new URL(
  '../img/ui-button.mp3?v=generic-button-sfx-20261125-1',
  import.meta.url
).href;
const uiButtonAudio = new Audio(UI_BUTTON_SOUND_URL);
uiButtonAudio.preload = 'auto';
uiButtonAudio.volume = 0.3;

document.addEventListener(
  'click',
  (event) => {
    const button = event.composedPath().find((node) => node instanceof HTMLButtonElement);
    if (
      !button ||
      button.disabled ||
      button.id === 'selected-song-play' ||
      button.matches('.song-difficulty-chip')
    ) {
      return;
    }

    uiButtonAudio.pause();
    uiButtonAudio.currentTime = 0;
    const playback = uiButtonAudio.play();
    if (playback && typeof playback.catch === 'function') {
      playback.catch(() => {});
    }
  },
  true
);

// scheduler.yield() (yieldToMain) can resume before the browser paints, so a
// click that then evaluates the play engine keeps that work on its INP.
function afterPaint() {
  if (typeof window.afterNextPaint === 'function') return window.afterNextPaint();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** @type {Promise<import('./mainPageController.js').MainPageController> | null} */
let playReady = null;

/**
 * Load the play engine once. A failed import is shown on the menu.
 * @returns {Promise<import('./mainPageController.js').MainPageController>}
 */
export function ensurePlay() {
  if (!playReady) {
    playReady = import('./play.js?v=game-bg-artwork-panel-20261212-1')
      .then((mod) => mod.ensurePlay())
      .catch((error) => {
        playReady = null;
        const detail = error instanceof Error ? error.message : 'The game did not load.';
        showHomeNotice(`${detail} Refresh the page and try again.`);
        throw error;
      });
  }
  return playReady;
}

let settingsSheetImport = null;
const settingsButton = document.getElementById('settings-btn');
const settingsSheet = document.getElementById('settings-sheet');
settingsButton?.addEventListener('click', async () => {
  if (!settingsSheet || settingsButton.disabled) return;

  if (!customElements.get('sm-settings-sheet')) {
    settingsButton.disabled = true;
    try {
      settingsSheetImport ||= import('./settings-sheet.js?v=milkdrop-visualizer-20261212-1');
      await settingsSheetImport;
    } catch (error) {
      settingsSheetImport = null;
      console.error('Could not load the key configuration panel:', error);
      showHomeNotice('No se pudo abrir la configuración de teclas. Inténtalo de nuevo.');
      return;
    } finally {
      settingsButton.disabled = false;
    }
  }

  settingsSheet.toggle?.();
});

function bindPlayOptions() {
  const trigger = document.getElementById('play-options-btn');
  const dialog = document.getElementById('play-options-dialog');
  if (!trigger || !dialog) return;

  const modeToggle = dialog.querySelector('#scroll-mode-toggle');
  const scrollDirectionInputs = dialog.querySelectorAll('[name="scroll-direction"]');
  const xModeLabel = dialog.querySelector('#x-mode-label');
  const cModeLabel = dialog.querySelector('#c-mode-label');
  const comboDigitOptions = dialog.querySelector('#combo-digit-design-options');
  const comboDigitTitle = dialog.querySelector('#combo-digit-design-title');
  const comboDigitDescription = dialog.querySelector('#combo-digit-design-description');
  const skinInputs = dialog.querySelectorAll('[name="arrow-skin"]');
  const laneInputs = dialog.querySelectorAll('[name="lane-skin"]');
  const laneSkinTitle = dialog.querySelector('#lane-skin-title');
  const laneSkinDescription = dialog.querySelector('#lane-skin-description');
  const laneSkinBlackLabel = dialog.querySelector('#lane-skin-black-label');
  const laneSkinDirtLabel = dialog.querySelector('#lane-skin-dirt-label');
  const visualizerInputs = dialog.querySelectorAll('[name="music-visualizer"]');
  const visualizerOpacityInput = dialog.querySelector('#music-visualizer-opacity-input');
  const visualizerOpacityOutput = dialog.querySelector('#music-visualizer-opacity-output');
  const visualizerBlendModeInput = dialog.querySelector('#music-visualizer-blend-mode');
  const milkdropPresetInputs = dialog.querySelectorAll('[name="milkdrop-preset"]');
  const milkdropReactionInputs = dialog.querySelectorAll('[name="milkdrop-reaction"]');
  const milkdropReactionLabel = dialog.querySelector('#milkdrop-reaction-label');
  const milkdropReactionMusicLabel = dialog.querySelector('#milkdrop-reaction-music-label');
  const milkdropReactionMixedLabel = dialog.querySelector('#milkdrop-reaction-mixed-label');
  const milkdropReactionArrowsLabel = dialog.querySelector('#milkdrop-reaction-arrows-label');
  const milkdropReactionDescription = dialog.querySelector('#milkdrop-reaction-description');
  const milkdropMixControls = dialog.querySelector('#milkdrop-mix-controls');
  const milkdropMusicInfluenceInput = dialog.querySelector('#milkdrop-music-influence');
  const milkdropMusicInfluenceOutput = dialog.querySelector('#milkdrop-music-influence-output');
  const milkdropArrowInfluenceInput = dialog.querySelector('#milkdrop-arrow-influence');
  const milkdropArrowInfluenceOutput = dialog.querySelector('#milkdrop-arrow-influence-output');
  const milkdropMusicInfluenceLabel = dialog.querySelector('#milkdrop-music-influence-label');
  const milkdropArrowInfluenceLabel = dialog.querySelector('#milkdrop-arrow-influence-label');
  const milkdropPresetCards = dialog.querySelectorAll(
    '[data-milkdrop-preview], [data-threejs-preview]'
  );
  const threeJsThemeOptionsPanel = dialog.querySelector('#threejs-theme-options');
  const threeJsThemeOptionsTitle = dialog.querySelector('#threejs-theme-options-title');
  const threeJsThemeOptionsControls = dialog.querySelector('#threejs-theme-options-controls');
  const milkdropIntensityInput = dialog.querySelector('#milkdrop-intensity');
  const milkdropIntensityOutput = dialog.querySelector('#milkdrop-intensity-output');
  const milkdropScaleInput = dialog.querySelector('#milkdrop-scale');
  const milkdropScaleOutput = dialog.querySelector('#milkdrop-scale-output');
  const milkdropBackgroundDimInput = dialog.querySelector('#milkdrop-background-dim');
  const milkdropBackgroundDimOutput = dialog.querySelector('#milkdrop-background-dim-output');
  const milkdropQualityInput = dialog.querySelector('#milkdrop-quality');
  const milkdropFPSInput = dialog.querySelector('#milkdrop-fps');
  const milkdropReduceFlashesInput = dialog.querySelector('#milkdrop-reduce-flashes');
  const milkdropPreviewStatus = dialog.querySelector('#music-visualizer-status');
  const backgroundImageInput = dialog.querySelector('[name="background-images"]');
  const autoplayInput = dialog.querySelector('[name="autoplay"]');
  const backgroundOpacityInput = dialog.querySelector('#background-opacity-input');
  const backgroundOpacityOutput = dialog.querySelector('#background-opacity-output');
  const highwayOpacityInput = dialog.querySelector('#highway-opacity-input');
  const highwayOpacityOutput = dialog.querySelector('#highway-opacity-output');
  const xSpeed = dialog.querySelector('#x-speed-input');
  const cSpeed = dialog.querySelector('#c-speed-input');
  const xOutput = dialog.querySelector('#x-speed-output');
  const xEffectiveBpmLabel = dialog.querySelector('#x-effective-bpm-label');
  const xEffectiveBpm = dialog.querySelector('#x-effective-bpm');
  const cOutput = dialog.querySelector('#c-speed-output');
  const xControls = dialog.querySelector('[data-speed-controls="xmod"]');
  const cControls = dialog.querySelector('[data-speed-controls="cmod"]');
  const appliedOptions = document.getElementById('selected-play-options-list');
  let comboChoicesRendered = false;
  let milkdropVisualizerImport = null;
  let threeJsOptionsThemeId = '';
  let threeJsOptionsRequest = 0;

  function getMilkdropVisualizer() {
    milkdropVisualizerImport ||= import('./milkdropVisualizer.js?v=diva-arrow-skin-20261212-1');
    return milkdropVisualizerImport;
  }

  async function previewMilkdropPreset(presetId, target) {
    if (milkdropPreviewStatus) {
      milkdropPreviewStatus.hidden = false;
      milkdropPreviewStatus.textContent = 'Cargando vista previa MilkDrop…';
    }
    try {
      const { milkdropVisualizer } = await getMilkdropVisualizer();
      await milkdropVisualizer.preview(presetId, target);
    } catch (error) {
      milkdropVisualizerImport = null;
      if (milkdropPreviewStatus) {
        milkdropPreviewStatus.hidden = false;
        milkdropPreviewStatus.textContent =
          'No se pudo cargar MilkDrop; el fondo normal seguirá disponible.';
      }
      console.warn('No se pudo abrir la vista previa MilkDrop.', error);
    }
  }

  async function previewThreeJsTheme(themeId, target) {
    if (milkdropPreviewStatus) {
      milkdropPreviewStatus.hidden = false;
      milkdropPreviewStatus.textContent = 'Cargando vista previa Three.js…';
    }
    try {
      const { milkdropVisualizer } = await getMilkdropVisualizer();
      await milkdropVisualizer.previewThreeJs(themeId, target);
    } catch (error) {
      milkdropVisualizerImport = null;
      if (milkdropPreviewStatus) {
        milkdropPreviewStatus.hidden = false;
        milkdropPreviewStatus.textContent =
          'No se pudo cargar Three.js; el fondo normal seguirá disponible.';
      }
      console.warn('No se pudo abrir la vista previa Three.js.', error);
    }
  }

  function stopMilkdropPreview() {
    if (milkdropPreviewStatus) milkdropPreviewStatus.hidden = true;
    if (!milkdropVisualizerImport) return;
    milkdropVisualizerImport
      .then(({ milkdropVisualizer }) => milkdropVisualizer.stopPreview())
      .catch(() => {
        milkdropVisualizerImport = null;
      });
  }

  function syncThreeJsThemeOptions(settings, forceRender = false) {
    const preset = settings.milkdropPreset || '';
    const themeId = preset.startsWith('threejs-') ? preset.slice('threejs-'.length) : '';
    if (!themeId || !threeJsThemeOptionsPanel || !threeJsThemeOptionsControls) {
      threeJsOptionsRequest += 1;
      threeJsOptionsThemeId = '';
      if (threeJsThemeOptionsPanel) threeJsThemeOptionsPanel.hidden = true;
      threeJsThemeOptionsControls?.replaceChildren();
      return;
    }

    if (threeJsOptionsThemeId === themeId && !forceRender) {
      const saved = settings.threeJsThemeOptions?.[themeId] || {};
      threeJsThemeOptionsControls.querySelectorAll('[data-threejs-option]').forEach((select) => {
        const defaultValue = select.options[0]?.value || '';
        select.value = saved[select.dataset.threejsOption] || defaultValue;
      });
      updateThreeJsOptionVisibility();
      return;
    }

    threeJsOptionsThemeId = themeId;
    const requestId = ++threeJsOptionsRequest;
    const options = THREEJS_THEME_OPTIONS[themeId] || [];
    const saved = settings.threeJsThemeOptions?.[themeId] || {};
    const fragment = document.createDocumentFragment();
    for (const option of options) {
      if (!Array.isArray(option.values) || option.values.length === 0) continue;
      const label = document.createElement('label');
      label.className = 'threejs-theme-option';
      label.dataset.optionWhen = option.when ? JSON.stringify(option.when) : '';

      const caption = document.createElement('span');
      caption.textContent = translate(option.name);
      const select = document.createElement('select');
      select.dataset.threejsOption = option.id;
      select.setAttribute('aria-label', translate(option.name));
      for (const value of option.values) {
        const item = document.createElement('option');
        item.value = value.id;
        item.textContent = translate(value.name);
        select.appendChild(item);
      }
      select.value = saved[option.id] || option.values[0].id;
      label.append(caption, select);
      fragment.appendChild(label);
    }
    if (requestId !== threeJsOptionsRequest || threeJsOptionsThemeId !== themeId) return;
    threeJsThemeOptionsControls.replaceChildren(fragment);
    const language = getLanguage();
    threeJsThemeOptionsTitle.textContent =
      language === 'en'
        ? 'Design options'
        : language === 'ja'
          ? 'デザイン設定'
          : 'Opciones del diseño';
    threeJsThemeOptionsPanel.hidden = threeJsThemeOptionsControls.childElementCount === 0;
    updateThreeJsOptionVisibility();
  }

  function updateThreeJsOptionVisibility() {
    if (!threeJsThemeOptionsControls) return;
    const selected = Object.fromEntries(
      Array.from(
        threeJsThemeOptionsControls.querySelectorAll('[data-threejs-option]'),
        (select) => [select.dataset.threejsOption, select.value]
      )
    );
    threeJsThemeOptionsControls.querySelectorAll('.threejs-theme-option').forEach((label) => {
      let conditions = {};
      try {
        conditions = JSON.parse(label.dataset.optionWhen || '{}');
      } catch {
        conditions = {};
      }
      label.hidden = !Object.entries(conditions).every(([optionId, values]) =>
        values.includes(selected[optionId])
      );
    });
  }

  milkdropPresetCards.forEach((card) => {
    const presetId = card.dataset.milkdropPreview;
    const themeId = card.dataset.threejsPreview;
    const art = card.querySelector('.milkdrop-preset-art');
    const input = card.querySelector('input[name="milkdrop-preset"]');
    if ((!presetId && !themeId) || !art || !input) return;
    const preview = () => {
      if (!input.checked) return;
      if (themeId) void previewThreeJsTheme(themeId, art);
      else void previewMilkdropPreset(presetId, art);
    };
    card.addEventListener('click', () => {
      preview();
    });
    card.addEventListener('focusin', () => {
      preview();
    });
  });

  function renderComboDigitDesignChoices() {
    if (!comboDigitOptions) return;
    const focusedDesignId = comboDigitOptions.contains(document.activeElement)
      ? document.activeElement.value
      : null;
    comboDigitOptions.replaceChildren(
      ...Object.values(COMBO_DIGIT_DESIGNS).map((design) => {
        const choice = document.createElement('label');
        choice.className = 'play-options-choice';

        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'combo-digit-design';
        input.value = design.id;

        const copy = document.createElement('span');
        copy.className = 'play-options-choice-copy';

        const name = document.createElement('strong');
        name.textContent = design.name[getLanguage()] || design.name.es;
        const description = document.createElement('small');
        description.textContent = design.description[getLanguage()] || design.description.es;
        const preview = document.createElement('span');
        preview.className = 'play-options-combo-preview';
        preview.setAttribute('aria-hidden', 'true');

        for (const digitText of design.previewDigits) {
          const digit = Number(digitText);
          const digitPreview = document.createElement('span');
          digitPreview.className = 'play-options-combo-digit';
          digitPreview.style.backgroundImage = `url("${design.src}")`;
          digitPreview.style.filter = design.previewFilter || 'none';
          const column = digit % design.columns;
          const row = Math.floor(digit / design.columns);
          const xPosition = (column / (design.columns - 1)) * 100;
          const yPosition = (row / (design.rows - 1)) * 100;
          digitPreview.style.backgroundPosition = `${xPosition}% ${yPosition}%`;
          preview.appendChild(digitPreview);
        }

        copy.append(name, description, preview);
        choice.append(input, copy);
        return choice;
      })
    );
    comboChoicesRendered = true;
    if (focusedDesignId) {
      comboDigitOptions
        .querySelector(`[name="combo-digit-design"][value="${focusedDesignId}"]`)
        ?.focus({ preventScroll: true });
    }
  }

  function syncOptions(settings) {
    const isCmod = settings.scrollMode === 'cmod';
    const language = getLanguage();
    if (comboDigitTitle) {
      comboDigitTitle.textContent =
        language === 'en'
          ? 'Combo design'
          : language === 'ja'
            ? 'コンボ数字のデザイン'
            : 'Diseño del combo';
    }
    if (comboDigitDescription) {
      comboDigitDescription.textContent =
        language === 'en'
          ? 'Choose the style of the numbers shown during gameplay.'
          : language === 'ja'
            ? 'プレイ中に表示するコンボ数字のデザインを選択します。'
            : 'Elige el estilo de los números que aparecen durante la partida.';
    }
    if (laneSkinTitle) {
      laneSkinTitle.textContent =
        language === 'en' ? 'Lanes' : language === 'ja' ? 'レーン' : 'Carriles';
    }
    if (laneSkinDescription) {
      laneSkinDescription.textContent =
        language === 'en'
          ? 'Choose the lane block appearance independently from the arrow skin.'
          : language === 'ja'
            ? '矢印スキンとは別に、レーンの見た目を選択します。'
            : 'Elige el aspecto del bloque de carriles, independientemente del skin de flechas.';
    }
    if (laneSkinBlackLabel) {
      laneSkinBlackLabel.textContent =
        language === 'en' ? 'Black' : language === 'ja' ? '黒' : 'Negros';
    }
    if (laneSkinDirtLabel) {
      laneSkinDirtLabel.textContent =
        language === 'en' ? 'Dirt path' : language === 'ja' ? '土の道' : 'Camino de tierra';
    }
    const reaction = ['music', 'mixed', 'arrows'].includes(settings.milkdropReaction)
      ? settings.milkdropReaction
      : 'music';
    if (milkdropReactionInputs.length) {
      milkdropReactionInputs.forEach((input) => {
        input.checked = input.value === reaction;
      });
      const reactionLabel =
        language === 'en'
          ? 'Visualizer reaction'
          : language === 'ja'
            ? 'ビジュアライザーの反応'
            : 'Reacción del visualizador';
      dialog.querySelector('#milkdrop-reaction-switch')?.setAttribute('aria-label', reactionLabel);
      milkdropReactionMusicLabel?.classList.toggle('is-active', reaction === 'music');
      milkdropReactionMixedLabel?.classList.toggle('is-active', reaction === 'mixed');
      milkdropReactionArrowsLabel?.classList.toggle('is-active', reaction === 'arrows');
    }
    if (milkdropMixControls) milkdropMixControls.hidden = reaction !== 'mixed';
    if (milkdropReactionLabel) {
      milkdropReactionLabel.textContent =
        language === 'en'
          ? 'Visualizer reaction'
          : language === 'ja'
            ? 'ビジュアライザーの反応'
            : 'Reacción del visualizador';
    }
    if (milkdropReactionMusicLabel) {
      milkdropReactionMusicLabel.textContent =
        language === 'en' ? 'Music' : language === 'ja' ? '音楽' : 'Música';
    }
    if (milkdropReactionArrowsLabel) {
      milkdropReactionArrowsLabel.textContent =
        language === 'en' ? 'Arrows' : language === 'ja' ? '矢印' : 'Flechas';
    }
    if (milkdropReactionMixedLabel) {
      milkdropReactionMixedLabel.textContent =
        language === 'en' ? 'Mixed' : language === 'ja' ? 'ミックス' : 'Mixto';
    }
    if (milkdropReactionDescription) {
      const reactionDescriptions = {
        es: {
          music: 'El visualizador responde al análisis de la música.',
          mixed:
            'Combina el ritmo de la música con pulsos de las flechas. ' +
            'Ajusta la influencia de cada una.',
          arrows: 'El visualizador responde a pulsos generados por las notas de la canción.'
        },
        en: {
          music: 'The visualizer responds to the music analysis.',
          mixed: 'Combines the music with arrow pulses. Adjust how much each one contributes.',
          arrows: 'The visualizer responds to pulses generated by the chart notes.'
        },
        ja: {
          music: '音楽の解析に合わせてビジュアライザーが反応します。',
          mixed: '音楽と矢印のパルスを組み合わせます。' + 'それぞれの影響を調整できます。',
          arrows: '譜面のノートから生成されるパルスに合わせて反応します。'
        }
      };
      milkdropReactionDescription.textContent =
        reactionDescriptions[language]?.[reaction] || reactionDescriptions.es[reaction];
    }
    if (milkdropMusicInfluenceLabel) {
      milkdropMusicInfluenceLabel.textContent =
        language === 'en'
          ? 'Music influence'
          : language === 'ja'
            ? '音楽の影響'
            : 'Influencia de la música';
    }
    if (milkdropArrowInfluenceLabel) {
      milkdropArrowInfluenceLabel.textContent =
        language === 'en'
          ? 'Arrow influence'
          : language === 'ja'
            ? '矢印の影響'
            : 'Influencia de las flechas';
    }
    if (milkdropMusicInfluenceInput) {
      milkdropMusicInfluenceInput.value = String(settings.milkdropMusicInfluence);
    }
    if (milkdropMusicInfluenceOutput) {
      milkdropMusicInfluenceOutput.textContent = `${settings.milkdropMusicInfluence}%`;
    }
    if (milkdropArrowInfluenceInput) {
      milkdropArrowInfluenceInput.value = String(settings.milkdropArrowInfluence);
    }
    if (milkdropArrowInfluenceOutput) {
      milkdropArrowInfluenceOutput.textContent = `${settings.milkdropArrowInfluence}%`;
    }
    if (modeToggle) {
      modeToggle.checked = isCmod;
      modeToggle.setAttribute('aria-label', isCmod ? 'Activar modo X' : 'Activar modo C');
    }
    const scrollsDown = settings.scrollDirection === 'down';
    scrollDirectionInputs.forEach((input) => {
      input.checked = input.value === (scrollsDown ? 'down' : 'up');
    });
    xModeLabel?.classList.toggle('is-active', !isCmod);
    cModeLabel?.classList.toggle('is-active', isCmod);
    skinInputs.forEach((input) => {
      input.checked = input.value === settings.arrowSkin;
    });
    laneInputs.forEach((input) => {
      input.checked = input.value === settings.laneSkin;
    });
    const comboDesignId = readComboDigitDesign();
    dialog.querySelectorAll('[name="combo-digit-design"]').forEach((input) => {
      input.checked = input.value === comboDesignId;
    });
    visualizerInputs.forEach((input) => {
      input.checked = input.value === settings.musicVisualizer;
    });
    milkdropPresetInputs.forEach((input) => {
      input.checked = input.value === settings.milkdropPreset;
    });
    milkdropPresetCards.forEach((card) => {
      card.classList.toggle(
        'is-selected',
        card.querySelector('input[name="milkdrop-preset"]')?.checked === true
      );
    });
    syncThreeJsThemeOptions(settings);
    if (milkdropIntensityInput) milkdropIntensityInput.value = String(settings.milkdropIntensity);
    if (milkdropIntensityOutput) {
      milkdropIntensityOutput.textContent = `${settings.milkdropIntensity}%`;
    }
    if (milkdropScaleInput) milkdropScaleInput.value = String(settings.milkdropScale);
    if (milkdropScaleOutput) milkdropScaleOutput.textContent = `${settings.milkdropScale}%`;
    if (milkdropBackgroundDimInput) {
      milkdropBackgroundDimInput.value = String(settings.milkdropBackgroundDim);
    }
    if (milkdropBackgroundDimOutput) {
      milkdropBackgroundDimOutput.textContent = `${settings.milkdropBackgroundDim}%`;
    }
    if (milkdropQualityInput) milkdropQualityInput.value = settings.milkdropQuality;
    if (milkdropFPSInput) milkdropFPSInput.value = String(settings.milkdropFPS);
    if (milkdropReduceFlashesInput) {
      milkdropReduceFlashesInput.checked = settings.milkdropReduceFlashes;
    }
    if (visualizerOpacityInput) {
      visualizerOpacityInput.value = String(settings.musicVisualizerOpacity);
    }
    if (visualizerOpacityOutput) {
      visualizerOpacityOutput.textContent = `${settings.musicVisualizerOpacity}%`;
    }
    if (visualizerBlendModeInput) {
      visualizerBlendModeInput.value = settings.musicVisualizerBlendMode;
    }
    if (backgroundImageInput) backgroundImageInput.checked = settings.loadBackgroundImages;
    if (autoplayInput) autoplayInput.checked = settings.autoplay;
    if (backgroundOpacityInput) backgroundOpacityInput.value = String(settings.backgroundOpacity);
    if (highwayOpacityInput) highwayOpacityInput.value = String(settings.highwayOpacity);
    if (backgroundOpacityOutput) {
      backgroundOpacityOutput.textContent = `${settings.backgroundOpacity}%`;
    }
    if (highwayOpacityOutput) {
      highwayOpacityOutput.textContent = `${settings.highwayOpacity}%`;
    }
    if (xSpeed) xSpeed.value = String(settings.scrollSpeed);
    if (cSpeed) cSpeed.value = String(settings.scrollBPM);
    if (xOutput) xOutput.textContent = `x${settings.scrollSpeed.toFixed(1)}`;
    const effectiveBpmLabel =
      getLanguage() === 'en'
        ? 'Resulting BPM'
        : getLanguage() === 'ja'
          ? '換算後のBPM'
          : 'BPM resultante';
    if (xEffectiveBpmLabel) xEffectiveBpmLabel.textContent = effectiveBpmLabel;
    if (xEffectiveBpm) {
      const baseBpm = Number(document.getElementById('selected-song-bpm')?.textContent.trim());
      const result =
        Number.isFinite(baseBpm) && baseBpm > 0
          ? String(Math.round(baseBpm * settings.scrollSpeed))
          : '—';
      xEffectiveBpm.textContent = result;
      xEffectiveBpm.setAttribute('aria-label', `${effectiveBpmLabel}: ${result}`);
    }
    if (cOutput) cOutput.textContent = `C${settings.scrollBPM}`;
    if (xControls) xControls.hidden = settings.scrollMode !== 'xmod';
    if (cControls) cControls.hidden = settings.scrollMode !== 'cmod';
    dialog.querySelectorAll('.play-options-choice').forEach((choice) => {
      choice.classList.toggle('is-selected', Boolean(choice.querySelector('input:checked')));
    });
  }

  window.addEventListener('stepmania-music-visualizer-status', (event) => {
    if (!milkdropPreviewStatus) return;
    milkdropPreviewStatus.textContent = event.detail || '';
    milkdropPreviewStatus.hidden = !event.detail;
  });

  function createOptionCapsule(label, value, imageUrl = '', onActivate = null) {
    const displayLabel = translate(label);
    const displayValue = translate(value);
    const capsule = document.createElement('span');
    capsule.className = imageUrl
      ? 'selected-play-option selected-play-option-arrow'
      : 'selected-play-option selected-play-option-speed';
    capsule.setAttribute('role', 'listitem');
    capsule.setAttribute('aria-label', `${displayLabel}: ${displayValue}`);
    capsule.title = `${displayLabel}: ${displayValue}`;

    if (imageUrl) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'selected-play-option-arrow-button';
      button.setAttribute(
        'aria-label',
        `${displayLabel}: ${displayValue}. ${translate('Cambiar al siguiente skin')}`
      );
      button.title = `${displayLabel}: ${displayValue}. ${translate(
        'Pulsa para cambiar al siguiente skin'
      )}`;
      const frame = document.createElement('span');
      frame.className = 'selected-play-option-arrow-frame';
      frame.setAttribute('aria-hidden', 'true');
      const image = document.createElement('img');
      image.src = imageUrl;
      image.alt = '';
      image.draggable = false;
      if (imageUrl.includes('arrow-skin-diva.png')) {
        frame.classList.add('selected-play-option-arrow-frame--diva');
        image.classList.add('selected-play-option-arrow-image--diva');
      }
      frame.appendChild(image);
      button.appendChild(frame);
      if (onActivate) button.addEventListener('click', onActivate);
      capsule.appendChild(button);
    } else {
      capsule.textContent = value;
    }
    return capsule;
  }

  function syncAppliedOptions(settings) {
    if (!appliedOptions) return;
    const keepArrowFocus =
      appliedOptions.contains(document.activeElement) &&
      document.activeElement.classList.contains('selected-play-option-arrow-button');
    const arrowSkin = ['tomatoes', 'bunny'].includes(settings.arrowSkin)
      ? settings.arrowSkin
      : settings.arrowSkin === 'dropout'
        ? 'dropout'
        : settings.arrowSkin === 'pastel'
          ? 'pastel'
          : settings.arrowSkin === 'diva'
            ? 'diva'
            : 'classic';
    const speedMode = settings.scrollMode === 'cmod' ? 'cmod' : 'xmod';
    const arrowName = {
      classic: 'Clásicas',
      tomatoes: 'Tomates',
      bunny: 'Conejito',
      dropout: 'DROP OUT',
      pastel: 'Pastel',
      diva: 'Diva'
    }[arrowSkin];
    const arrowImage =
      {
        classic: './img/down-note.png?v=down-note-default-20261124-1',
        tomatoes: './img/down-note-tomatoes.png?v=arrow-tomatoes-20261124-1',
        dropout: './img/down-note-dropout.png?v=dropout-arrow-skin-20261127-1',
        pastel: './img/down-note-pastel.png?v=pastel-arrow-skin-20261127-1',
        diva: './img/arrow-skin-diva.png?v=diva-arrow-skin-20261212-1'
      }[arrowSkin] || '';
    const speedValue =
      speedMode === 'cmod' ? `C${settings.scrollBPM}` : `X${settings.scrollSpeed.toFixed(1)}`;

    appliedOptions.replaceChildren(
      createOptionCapsule('Flechas', arrowName, arrowImage, advanceArrowSkin),
      createOptionCapsule('Velocidad', speedValue)
    );
    if (keepArrowFocus) {
      appliedOptions
        .querySelector('.selected-play-option-arrow-button')
        ?.focus({ preventScroll: true });
    }
  }

  function advanceArrowSkin() {
    const skins = Array.from(skinInputs, (input) => input.value);
    if (skins.length < 2) return;
    const currentSkin = readPlaySettings().arrowSkin;
    const currentIndex = skins.indexOf(currentSkin);
    const nextSkin = skins[(currentIndex + 1 + skins.length) % skins.length];
    saveOptions({ arrowSkin: nextSkin });
  }

  function saveOptions(patch) {
    const settings = updatePlaySettings(patch);
    syncOptions(settings);
    window.dispatchEvent(new CustomEvent('stepmania-play-settings-change', { detail: settings }));
  }

  trigger.addEventListener('click', () => {
    renderComboDigitDesignChoices();
    syncOptions(readPlaySettings());
    dialog.showModal();
  });
  dialog.addEventListener('close', stopMilkdropPreview);
  dialog.querySelector('#play-options-close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  window.addEventListener('stepmania-play-settings-change', (event) => {
    syncAppliedOptions(event.detail || readPlaySettings());
  });
  window.addEventListener('stepmania-language-change', () => {
    const settings = readPlaySettings();
    if (comboChoicesRendered) renderComboDigitDesignChoices();
    syncOptions(settings);
    syncThreeJsThemeOptions(settings, true);
    syncAppliedOptions(settings);
  });
  dialog.addEventListener('change', (event) => {
    const input = event.target;
    if (input instanceof HTMLSelectElement && input.matches('[data-threejs-option]')) {
      const settings = readPlaySettings();
      const themeId = threeJsOptionsThemeId;
      if (themeId) {
        const threeJsThemeOptions = {
          ...settings.threeJsThemeOptions,
          [themeId]: {
            ...(settings.threeJsThemeOptions?.[themeId] || {}),
            [input.dataset.threejsOption]: input.value
          }
        };
        saveOptions({ threeJsThemeOptions });
      }
      updateThreeJsOptionVisibility();
      return;
    }
    if (input === visualizerBlendModeInput) {
      saveOptions({ musicVisualizerBlendMode: visualizerBlendModeInput.value });
      return;
    }
    if (input === milkdropQualityInput) {
      saveOptions({ milkdropQuality: milkdropQualityInput.value });
      return;
    }
    if (input instanceof HTMLInputElement && input.name === 'milkdrop-reaction') {
      saveOptions({ milkdropReaction: input.value });
      return;
    }
    if (input === milkdropFPSInput) {
      saveOptions({ milkdropFPS: Number(milkdropFPSInput.value) });
      return;
    }
    if (!(input instanceof HTMLInputElement)) return;
    if (input === modeToggle) saveOptions({ scrollMode: input.checked ? 'cmod' : 'xmod' });
    if (input.name === 'scroll-direction') {
      saveOptions({ scrollDirection: input.value });
    }
    if (input.name === 'arrow-skin') saveOptions({ arrowSkin: input.value });
    if (input.name === 'lane-skin') saveOptions({ laneSkin: input.value });
    if (input.name === 'combo-digit-design') {
      const designId = updateComboDigitDesign(input.value);
      syncOptions(readPlaySettings());
      window.dispatchEvent(
        new CustomEvent('stepmania-combo-digit-design-change', { detail: designId })
      );
    }
    if (input.name === 'music-visualizer') {
      saveOptions({ musicVisualizer: input.value });
    }
    if (input.name === 'milkdrop-preset') {
      saveOptions({ milkdropPreset: input.value });
      const card = input.closest('[data-milkdrop-preview], [data-threejs-preview]');
      const art = card?.querySelector('.milkdrop-preset-art');
      if (card && art && card.dataset.threejsPreview) {
        void previewThreeJsTheme(card.dataset.threejsPreview, art);
        syncThreeJsThemeOptions(readPlaySettings(), true);
      } else if (card && art) {
        void previewMilkdropPreset(input.value, art);
        syncThreeJsThemeOptions(readPlaySettings(), true);
      } else {
        stopMilkdropPreview();
        syncThreeJsThemeOptions(readPlaySettings(), true);
      }
    }
    if (input === milkdropReduceFlashesInput) {
      saveOptions({ milkdropReduceFlashes: input.checked });
    }
    if (input.name === 'background-images') {
      saveOptions({ loadBackgroundImages: input.checked });
    }
    if (input.name === 'autoplay') {
      saveOptions({ autoplay: input.checked });
    }
  });
  xSpeed?.addEventListener('input', () => saveOptions({ scrollSpeed: Number(xSpeed.value) }));
  cSpeed?.addEventListener('input', () => saveOptions({ scrollBPM: Number(cSpeed.value) }));
  const selectedSongBpm = document.getElementById('selected-song-bpm');
  if (selectedSongBpm) {
    new MutationObserver(() => syncOptions(readPlaySettings())).observe(selectedSongBpm, {
      characterData: true,
      childList: true,
      subtree: true
    });
  }
  backgroundOpacityInput?.addEventListener('input', () => {
    const settings = saveOptions({ backgroundOpacity: Number(backgroundOpacityInput.value) });
    if (backgroundOpacityOutput) {
      backgroundOpacityOutput.textContent = `${settings.backgroundOpacity}%`;
    }
  });
  highwayOpacityInput?.addEventListener('input', () => {
    const settings = saveOptions({ highwayOpacity: Number(highwayOpacityInput.value) });
    if (highwayOpacityOutput) {
      highwayOpacityOutput.textContent = `${settings.highwayOpacity}%`;
    }
  });
  visualizerOpacityInput?.addEventListener('input', () => {
    const settings = saveOptions({ musicVisualizerOpacity: Number(visualizerOpacityInput.value) });
    if (visualizerOpacityOutput) {
      visualizerOpacityOutput.textContent = `${settings.musicVisualizerOpacity}%`;
    }
  });
  milkdropIntensityInput?.addEventListener('input', () => {
    const settings = saveOptions({ milkdropIntensity: Number(milkdropIntensityInput.value) });
    if (milkdropIntensityOutput) {
      milkdropIntensityOutput.textContent = `${settings.milkdropIntensity}%`;
    }
  });
  milkdropMusicInfluenceInput?.addEventListener('input', () => {
    const settings = saveOptions({
      milkdropMusicInfluence: Number(milkdropMusicInfluenceInput.value)
    });
    if (milkdropMusicInfluenceOutput) {
      milkdropMusicInfluenceOutput.textContent = `${settings.milkdropMusicInfluence}%`;
    }
  });
  milkdropArrowInfluenceInput?.addEventListener('input', () => {
    const settings = saveOptions({
      milkdropArrowInfluence: Number(milkdropArrowInfluenceInput.value)
    });
    if (milkdropArrowInfluenceOutput) {
      milkdropArrowInfluenceOutput.textContent = `${settings.milkdropArrowInfluence}%`;
    }
  });
  milkdropScaleInput?.addEventListener('input', () => {
    const settings = saveOptions({ milkdropScale: Number(milkdropScaleInput.value) });
    if (milkdropScaleOutput) milkdropScaleOutput.textContent = `${settings.milkdropScale}%`;
  });
  milkdropBackgroundDimInput?.addEventListener('input', () => {
    const settings = saveOptions({
      milkdropBackgroundDim: Number(milkdropBackgroundDimInput.value)
    });
    if (milkdropBackgroundDimOutput) {
      milkdropBackgroundDimOutput.textContent = `${settings.milkdropBackgroundDim}%`;
    }
  });
  syncOptions(readPlaySettings());
  syncAppliedOptions(readPlaySettings());
}

function songRequested() {
  const params = new URLSearchParams(window.location.search);
  return params.has('zenius') || params.has('local');
}

function openLibrary() {
  showHomeStatus('Opening the song library…');
  void afterPaint()
    .then(() => import('./zenius-browser.js?v=song-start-cache-reuse-20261212-1'))
    .then(({ ZeniusBrowser }) => ZeniusBrowser.showBrowser())
    .catch((error) => {
      const detail = error instanceof Error ? error.message : 'The song library did not load.';
      showHomeNotice(`${detail} Refresh the page and try again.`);
    });
}

bindHomeScreen({
  onBrowse: openLibrary,
  onOpenFile: (file) => {
    showHomeStatus('Opening that pack…');
    void afterPaint()
      .then(() => ensurePlay())
      .then((controller) => controller.loadFromLocalFile(file))
      .catch(() => {});
  },
  onPlayZenius: (zeniusUrl) => {
    showHomeStatus('Loading the game…');
    void afterPaint()
      .then(() => ensurePlay())
      .then((controller) => controller.loadFromZeniusURL(zeniusUrl))
      .catch(() => {});
  }
});

bindPlayOptions();

function returnToMusicSelection() {
  void ensurePlay()
    .then((controller) => controller.handleBackToBrowser())
    .catch(() => {});
}

window.addEventListener(
  'keydown',
  (event) => {
    if (
      event.key !== 'Escape' ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !document.body.classList.contains('is-playing')
    ) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) window.dispatchEvent(new Event('stepmania-select-music'));
  },
  true
);

document.getElementById('back-to-music-btn')?.addEventListener('click', () => {
  window.dispatchEvent(new Event('stepmania-select-music'));
});
// stepmania.js dispatches this event on `window`; listen on the same target
// so the game-over action reaches the music selector handler.
window.addEventListener('stepmania-select-music', returnToMusicSelection);

const pageFullscreenButton = document.getElementById('page-fullscreen-btn');

function syncPageFullscreenButton() {
  if (!pageFullscreenButton) return;
  const root = document.documentElement;
  const isPageFullscreen =
    document.fullscreenElement === root || document.webkitFullscreenElement === root;
  pageFullscreenButton.setAttribute('aria-pressed', String(isPageFullscreen));
  pageFullscreenButton.setAttribute(
    'aria-label',
    isPageFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
  );
  pageFullscreenButton.title = isPageFullscreen ? 'Exit fullscreen' : 'Enter fullscreen';
  const icon = document.getElementById('page-fullscreen-icon');
  if (icon) icon.textContent = isPageFullscreen ? '×' : '⛶';
}

pageFullscreenButton?.addEventListener('click', async () => {
  const root = document.documentElement;
  const activeFullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
  try {
    if (activeFullscreenElement) {
      const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFullscreen) await exitFullscreen.call(document);
    } else {
      const requestFullscreen = root.requestFullscreen || root.webkitRequestFullscreen;
      if (requestFullscreen) await requestFullscreen.call(root);
    }
  } catch (error) {
    console.warn('Could not toggle page fullscreen:', error);
  }
});

document.addEventListener('fullscreenchange', syncPageFullscreenButton);
document.addEventListener('webkitfullscreenchange', syncPageFullscreenButton);
syncPageFullscreenButton();

const SONG_DOWNLOAD_STAGE_LABELS = Object.freeze({
  preparing: 'Descargando información de la canción…',
  audio: 'Descargando audio…',
  alternateAudio: 'Descargando otro formato de audio…',
  songPack: 'Descargando paquete de canción…',
  preparingAudio: 'Preparando audio…',
  loadingAudio: 'Cargando audio guardado…',
  saving: 'Guardando canción en la caché…'
});

const SONG_DOWNLOAD_PROGRESS = Object.freeze({
  panel: document.getElementById('selected-song-download-progress'),
  label: document.getElementById('selected-song-download-label'),
  detail: document.getElementById('selected-song-download-detail'),
  track: document.getElementById('selected-song-download-track')
});

function formatDownloadedMegabytes(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setSelectedSongDownloadProgress({ stage = 'preparing', received = 0, total = 0 } = {}) {
  const { panel, label, detail, track } = SONG_DOWNLOAD_PROGRESS;
  if (!panel || !label || !detail || !track) return;

  panel.hidden = false;
  document.getElementById('selected-song-content')?.classList.add('is-downloading');
  label.textContent = translate(
    SONG_DOWNLOAD_STAGE_LABELS[stage] || 'Descargando información de la canción…'
  );

  const receivedBytes = Number.isFinite(Number(received)) ? Math.max(0, Number(received)) : 0;
  const totalBytes = Number.isFinite(Number(total)) ? Math.max(0, Number(total)) : 0;
  if (totalBytes > 0) {
    const percent = Math.min(100, Math.round((receivedBytes / totalBytes) * 100));
    const receivedLabel = formatDownloadedMegabytes(receivedBytes);
    const totalLabel = formatDownloadedMegabytes(totalBytes);
    const progressText = `${percent}% · ${receivedLabel} / ${totalLabel}`;
    track.classList.remove('is-indeterminate');
    track.style.setProperty('--download-progress', `${percent}%`);
    track.setAttribute('aria-valuenow', String(percent));
    track.setAttribute('aria-valuetext', progressText);
    detail.textContent = progressText;
  } else {
    track.classList.add('is-indeterminate');
    track.style.removeProperty('--download-progress');
    track.removeAttribute('aria-valuenow');
    track.removeAttribute('aria-valuetext');
    detail.textContent = receivedBytes > 0 ? formatDownloadedMegabytes(receivedBytes) : '';
  }
}

function hideSelectedSongDownloadProgress() {
  const { panel, label, detail, track } = SONG_DOWNLOAD_PROGRESS;
  if (!panel || !label || !detail || !track) return;
  panel.hidden = true;
  document.getElementById('selected-song-content')?.classList.remove('is-downloading');
  label.textContent = '';
  detail.textContent = '';
  track.classList.add('is-indeterminate');
  track.style.removeProperty('--download-progress');
  track.removeAttribute('aria-valuenow');
  track.removeAttribute('aria-valuetext');
}

document.addEventListener('stepmania-selected-song-download-progress', (event) => {
  setSelectedSongDownloadProgress(event.detail || {});
});

document.addEventListener(
  'stepmania-selected-song-download-complete',
  hideSelectedSongDownloadProgress
);

document.addEventListener('stepmania-play-selected-song', (event) => {
  const { zeniusUrl, difficulty, preloadedSong } = event.detail || {};
  if (!zeniusUrl) return;
  const status = document.getElementById('selected-song-status');
  const playButton = document.getElementById('selected-song-play');
  if (status) {
    status.hidden = false;
    status.textContent = 'Preparando la partida…';
  }
  if (playButton) playButton.disabled = true;
  const hasPreloadedSong = Boolean(preloadedSong?.simfileData?.audioBlob);
  if (!hasPreloadedSong) setSelectedSongDownloadProgress({ stage: 'preparing' });
  void afterPaint()
    .then(() => ensurePlay())
    .then(async (controller) => {
      const loaded = await controller.loadFromZeniusURL(zeniusUrl, difficulty, {
        autoStart: true,
        showReadyPanel: false,
        keepSelectionVisible: true,
        preloadedSong,
        onDownloadProgress: hasPreloadedSong ? null : setSelectedSongDownloadProgress
      });
      hideSelectedSongDownloadProgress();
      if (!loaded) {
        if (status) status.textContent = 'No se pudo iniciar la canción. Inténtalo de nuevo.';
        if (playButton) playButton.disabled = false;
      }
    })
    .catch((error) => {
      hideSelectedSongDownloadProgress();
      const detail = error instanceof Error ? error.message : 'No se pudo iniciar la canción.';
      if (status) status.textContent = detail;
      if (playButton) playButton.disabled = false;
    });
});

showHomeScreen();

if (songRequested()) {
  // Prime the chart before loading the play engine so a Zenius link can start
  // directly without opening the legacy difficulty screen.
  if (new URLSearchParams(window.location.search).has('zenius')) {
    void import('./zeniusEntry.js?v=song-download-progress-20261212-1')
      .then((mod) => mod.primeZeniusChart(undefined, undefined, { showReadyPanel: false }))
      .catch(() => {})
      .then(() => ensurePlay())
      .catch(() => {});
  } else {
    void ensurePlay().catch(() => {});
  }
} else if (document.querySelector('zenius-browser[inline]')) {
  void afterPaint()
    .then(() => import('./zenius-browser.js?v=song-start-cache-reuse-20261212-1'))
    .then(({ ZeniusBrowser }) => ZeniusBrowser.showBrowser())
    .catch((error) => {
      const detail = error instanceof Error ? error.message : 'No se pudo cargar la biblioteca.';
      showHomeNotice(detail);
    });
}
