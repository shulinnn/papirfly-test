import colorsImage from '../assets/colors.png'
import photosImage from '../assets/photos.png'
import printTemplatesImage from '../assets/pTemp.png'
import shopImage from '../assets/shop.png'
import stylesImage from '../assets/styles.png'
import videosImage from '../assets/videos.png'
import rawTileSettings from '../data/tileSettings.json'

export type TileLayout = 'thirds' | 'mosaic'
export type TileVariant = 'highlight'

export type TileImageKey = 'colors' | 'photos' | 'printTemplates' | 'shop' | 'styles' | 'videos'

export type TileSettingsRow = {
  id: string
  title: string
  link: string
  imageKey?: TileImageKey
  imageSrc: string
  backgroundColor: string
  variant?: TileVariant
}

export type TileSettings = {
  display: TileLayout
  text: {
    title: string
    subtitle: string
  }
  other: {
    loadAll: boolean
    tilesVisible: string
  }
  tiles: TileSettingsRow[]
}

type RawTileSettingsRow = Omit<TileSettingsRow, 'backgroundColor' | 'imageSrc'> & {
  backgroundColor?: string
  imageKey: TileImageKey
}

type RawTileSettings = Omit<TileSettings, 'other' | 'tiles'> & {
  other: Omit<TileSettings['other'], 'tilesVisible'> & {
    tilesVisible: number | string
  }
  tiles: RawTileSettingsRow[]
}

const tileImages: Record<TileImageKey, string> = {
  colors: colorsImage,
  photos: photosImage,
  printTemplates: printTemplatesImage,
  shop: shopImage,
  styles: stylesImage,
  videos: videosImage,
}

const postEndpoint = '/api/tile-settings'
const getEndpoint = '/tileSettings.json'

function hydrateSettings(settings: RawTileSettings): TileSettings {
  return {
    ...settings,
    other: {
      ...settings.other,
      tilesVisible: String(settings.other.tilesVisible),
    },
    tiles: settings.tiles.map(({ imageKey, ...tile }) => ({
      ...tile,
      imageKey,
      imageSrc: tileImages[imageKey],
      backgroundColor: tile.backgroundColor ?? '#4e83ff',
    })),
  }
}

let tileSettingsJson: TileSettings = hydrateSettings(rawTileSettings as RawTileSettings)

function cloneSettings(settings: TileSettings): TileSettings {
  return structuredClone(settings)
}

function waitForFakeNetwork() {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 180)
  })
}

export async function getTileSettings() {
  await waitForFakeNetwork()
  const fetchedSettings = await fetchTileSettings()

  if (fetchedSettings) {
    tileSettingsJson = fetchedSettings
  }

  return cloneSettings(tileSettingsJson)
}

export async function postTileSettings(nextSettings: TileSettings) {
  await waitForFakeNetwork()
  await sendTileSettingsPost(nextSettings)
  tileSettingsJson = cloneSettings(nextSettings)
  return cloneSettings(tileSettingsJson)
}

async function sendTileSettingsPost(settings: TileSettings) {
  try {
    await fetch(postEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(settings),
    })
  } catch {
    //
  }
}

async function fetchTileSettings() {
  try {
    const response = await fetch(getEndpoint)

    if (!response.ok) {
      return null
    }

    const settings = await response.json() as RawTileSettings
    return hydrateSettings(settings)
  } catch {
    return null
  }
}
