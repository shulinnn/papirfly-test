import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import iconSettings from './assets/icon-bb-iconset-settings.svg';
import { getTileSettings, postTileSettings, type TileLayout, type TileSettings, type TileSettingsRow } from './api/tileSettings';
import { SettingsModal } from './components/SettingsModal';
import { Tile } from './components/Tile';
import { cx } from './utils/classNames';
import { getVisibleTileLimit } from './utils/tileUtils';
import './App.scss';

function App() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [tileSettings, setTileSettings] = useState<TileSettings | null>(null)
  const [liveText, setLiveText] = useState<TileSettings['text'] | null>(null)
  const tileLayout: TileLayout = tileSettings?.display ?? 'thirds'
  const visibleTiles = useMemo(
    () => getVisibleTiles(tileSettings?.tiles, tileSettings?.other),
    [tileSettings?.other, tileSettings?.tiles],
  )
  const pageText = liveText ?? tileSettings?.text

  useEffect(() => {
    getTileSettings().then((settings) => {
      setTileSettings(settings)
      setLiveText(settings.text)
    })
  }, [])

  useEffect(() => {
    document.body.classList.toggle('is-modal-open', isSettingsOpen)

    return () => {
      document.body.classList.remove('is-modal-open')
    }
  }, [isSettingsOpen])

  return (
    <>
      <section className="app">
        <div className="app-header">
          <span className="eyebrow">{pageText?.title ?? ''}</span>
          <h2 className="title">{pageText?.subtitle ?? ''}</h2>
        </div>
        <TileGrid layout={tileLayout} tiles={visibleTiles} />
        <button
          type="button"
          aria-label="Open settings"
          onClick={() => setIsSettingsOpen(true)}
          className="settings-button"
        >
          <img src={iconSettings} className="settings-icon" alt="" />
        </button>
        {isSettingsOpen && tileSettings && (
          <SettingsModal
            settings={tileSettings}
            onLiveTextChange={(text) => {
              setLiveText(text)
              setTileSettings((currentSettings) => (currentSettings ? { ...currentSettings, text } : currentSettings))
            }}
            onLiveSettingsChange={setTileSettings}
            onUpdate={(nextSettings) => {
              setIsSettingsOpen(false)
              setLiveText(nextSettings.text)
              applySettingsAfterModalCloses(nextSettings, setTileSettings)
              void postTileSettings(nextSettings).catch(() => undefined)
            }}
            onClose={() => setIsSettingsOpen(false)}
          />
        )}
      </section>
    </>
  )
}

function getVisibleTiles(tiles: TileSettingsRow[] | undefined, other: TileSettings['other'] | undefined) {
  if (!tiles || !other) {
    return []
  }

  if (other.loadAll) {
    return tiles
  }

  return tiles.slice(0, getVisibleTileLimit(other.tilesVisible))
}

function applySettingsAfterModalCloses(settings: TileSettings, onApply: (settings: TileSettings) => void) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      onApply(settings)
    })
  })
}

const TileGrid = memo(function TileGrid({ layout, tiles }: { layout: TileLayout; tiles: TileSettingsRow[] }) {
  const gridRef = useRef<HTMLDivElement>(null)
  const previousRectsRef = useRef<Map<string, DOMRect>>(new Map())
  const previousLayoutRef = useRef<TileLayout | null>(null)
  const previousTileIdsRef = useRef<string[]>([])

  useLayoutEffect(() => {
    const gridElement = gridRef.current

    if (!gridElement) {
      return
    }

    const tileElements = Array.from(gridElement.querySelectorAll<HTMLElement>('[data-tile-id]'))
    const nextTileIds = tiles.map((tile) => tile.id)
    const nextRects = new Map(tileElements.map((tileElement) => [tileElement.dataset.tileId ?? '', tileElement.getBoundingClientRect()]))
    const shouldAnimateLayoutShift = previousLayoutRef.current !== null && previousLayoutRef.current !== layout
    const shouldAnimateReorder = hasSameTileIds(previousTileIdsRef.current, nextTileIds) && !hasSameTileOrder(previousTileIdsRef.current, nextTileIds)
    const shouldAnimateTiles = shouldAnimateLayoutShift || shouldAnimateReorder

    if (shouldAnimateTiles) {
      tileElements.forEach((tileElement) => {
        const tileId = tileElement.dataset.tileId
        const previousRect = tileId ? previousRectsRef.current.get(tileId) : undefined
        const nextRect = tileId ? nextRects.get(tileId) : undefined

        if (!previousRect || !nextRect) {
          return
        }

        const deltaX = previousRect.left - nextRect.left
        const deltaY = previousRect.top - nextRect.top
        const scaleX = previousRect.width / nextRect.width
        const scaleY = previousRect.height / nextRect.height
        const hasLayoutShift = deltaX !== 0 || deltaY !== 0 || scaleX !== 1 || scaleY !== 1

        if (!hasLayoutShift) {
          return
        }

        tileElement.animate(
          [
            {
              transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})`,
            },
            {
              transform: 'translate(0, 0) scale(1, 1)',
            },
          ],
          {
            duration: 360,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          },
        )
      })
    }

    previousRectsRef.current = nextRects
    previousLayoutRef.current = layout
    previousTileIdsRef.current = nextTileIds
  }, [layout, tiles])

  return (
    <div className={cx('tiles-grid', layout)} ref={gridRef}>
      {tiles.map((tile, index) => (
        <Tile key={tile.id} tileId={tile.id} layout={layout} position={index} {...tile} />
      ))}
    </div>
  )
})

function hasSameTileIds(previousIds: string[], nextIds: string[]) {
  return previousIds.length === nextIds.length && previousIds.every((id) => nextIds.includes(id))
}

function hasSameTileOrder(previousIds: string[], nextIds: string[]) {
  return previousIds.length === nextIds.length && previousIds.every((id, index) => id === nextIds[index])
}

export default App
