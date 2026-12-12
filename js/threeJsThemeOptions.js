// Lightweight theme controls. Keep these out of the Three.js renderer bundle so
// the options dialog never has to parse the graphics engine just to show them.
export const THREEJS_THEME_OPTIONS = Object.freeze({
  nebula: [],
  warp: [],
  horizon: [],
  soundsystem: [
    {
      id: 'stack',
      name: 'Stack',
      values: [
        { id: 'classic', name: 'Classic' },
        { id: 'mb', name: 'Mais Baixo' }
      ]
    },
    {
      id: 'mode',
      name: 'Mode',
      when: { stack: ['mb'] },
      values: [
        { id: 'standing', name: 'Standing' },
        { id: 'dancing', name: 'Dancing' }
      ]
    },
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'app', name: 'MCO' },
        { id: 'black-white', name: 'Black & White' },
        { id: 'natural', name: 'Natural' },
        { id: 'original', name: 'Original' }
      ]
    },
    {
      id: 'background',
      name: 'Background',
      values: [
        { id: 'urban', name: 'Urban' },
        { id: 'field', name: 'Field' }
      ]
    }
  ],
  smoke: [
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'shifting', name: 'Shifting' },
        { id: 'amber', name: 'Amber' },
        { id: 'violet', name: 'Violet' },
        { id: 'ghost', name: 'Ghost' }
      ]
    }
  ],
  kaleidoscope: [
    {
      id: 'mirrors',
      name: 'Mirrors',
      values: [
        { id: '8', name: '8' },
        { id: '6', name: '6' },
        { id: '12', name: '12' }
      ]
    },
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'vivid', name: 'Vivid' },
        { id: 'soft', name: 'Soft' }
      ]
    }
  ],
  paint: [
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'yellow', name: 'Yellow' },
        { id: 'shifting', name: 'Shifting' },
        { id: 'mixed', name: 'Mixed' }
      ]
    }
  ],
  liquid: [
    {
      id: 'style',
      name: 'Style',
      values: [
        { id: '3d', name: '3D' },
        { id: 'lores', name: 'Lo-Res' }
      ]
    },
    {
      id: 'palette',
      name: 'Palette',
      values: [
        { id: 'shifting', name: 'Shifting' },
        { id: 'mercury', name: 'Mercury' },
        { id: 'gameboy', name: 'Game Boy' },
        { id: 'amber', name: 'Amber' },
        { id: 'cga', name: 'CGA' }
      ]
    }
  ],
  origins: [
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'dream', name: 'Dream' },
        { id: 'candy', name: 'Candy' },
        { id: 'noir', name: 'Noir' },
        { id: 'shifting', name: 'Shifting' }
      ]
    }
  ],
  sponge: [
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'reactor', name: 'Reactor' },
        { id: 'bone', name: 'Bone' },
        { id: 'acid', name: 'Acid' },
        { id: 'shifting', name: 'Shifting' }
      ]
    }
  ],
  crystal: [
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'amethyst', name: 'Amethyst' },
        { id: 'ember', name: 'Ember' },
        { id: 'glacier', name: 'Glacier' },
        { id: 'shifting', name: 'Shifting' }
      ]
    }
  ],
  tangle: [
    {
      id: 'colours',
      name: 'Colours',
      values: [
        { id: 'neon', name: 'Neon' },
        { id: 'gold', name: 'Gold' },
        { id: 'ice', name: 'Ice' },
        { id: 'shifting', name: 'Shifting' }
      ]
    }
  ],
  ocean: [
    {
      id: 'sky',
      name: 'Sky',
      values: [
        { id: 'sunset', name: 'Sunset' },
        { id: 'morning', name: 'Morning' },
        { id: 'day', name: 'Day' },
        { id: 'fog', name: 'Fog' },
        { id: 'nighttime', name: 'Night' },
        { id: 'cycle', name: 'Day cycle' }
      ]
    },
    {
      id: 'film',
      name: 'Film',
      values: [
        { id: 'colour', name: 'Colour' },
        { id: 'sepia', name: 'Sepia' },
        { id: 'mono', name: 'Black & white' }
      ]
    }
  ]
});
