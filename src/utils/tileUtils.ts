import type { TileLayout, TileSettingsRow, TileVariant } from '../api/tileSettings'

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

export function getVisibleTileLimit(value: string) {
  if (value.trim() === '') {
    return 0
  }

  const parsedValue = Number(value)

  if (!Number.isFinite(parsedValue)) {
    return 0
  }

  return Math.max(0, Math.trunc(parsedValue))
}

export function reorderItems<T>(items: T[], fromIndex: number, toIndex: number) {
  if (fromIndex === toIndex) {
    return items
  }

  const nextItems = [...items]
  const [movedItem] = nextItems.splice(fromIndex, 1)
  nextItems.splice(toIndex, 0, movedItem)

  return nextItems
}

export function removeItemById<T extends { id: string }>(items: T[], id: string) {
  return items.filter((item) => item.id !== id)
}

export function createTileSettingsRow(existingRows: TileSettingsRow[]): TileSettingsRow {
  const nextNumber = existingRows.length + 1
  const baseId = `new-tile-${nextNumber}`
  let id = baseId
  let suffix = 2

  while (existingRows.some((row) => row.id === id)) {
    id = `${baseId}-${suffix}`
    suffix += 1
  }

  return {
    id,
    title: `New tile ${nextNumber}`,
    link: 'Enter URL',
    imageKey: existingRows[0]?.imageKey ?? 'styles',
    imageSrc: existingRows[0]?.imageSrc ?? '',
    backgroundColor: existingRows[0]?.backgroundColor ?? '#4e83ff',
  }
}

export function getTileHref(link: string) {
  const trimmedLink = link.trim()

  if (!trimmedLink || trimmedLink === 'Enter URL') {
    return '#'
  }

  if (/^https?:\/\//i.test(trimmedLink)) {
    return trimmedLink
  }

  return `https://${trimmedLink}`
}

export function getTileClassName(layout: TileLayout, position: number, variant?: TileVariant) {
  const classes = ['tile', layout]

  if (variant === 'highlight') {
    classes.push('highlight')
  }

  if (layout === 'mosaic' && isWideMosaicTile(position)) {
    classes.push('large')
  }

  return classes.join(' ')
}

function isWideMosaicTile(position: number) {
  const groupPosition = position % 6
  return groupPosition === 2 || groupPosition === 3
}
