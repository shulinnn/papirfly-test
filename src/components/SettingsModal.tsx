import {
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { TileImageKey, TileLayout, TileSettings, TileSettingsRow } from '../api/tileSettings'
import { cx } from '../utils/classNames'
import { clamp, createTileSettingsRow, getVisibleTileLimit, removeItemById, reorderItems } from '../utils/tileUtils'
import './SettingsModal.scss'

type SettingsModalProps = {
  settings: TileSettings
  onLiveTextChange?: (text: TileSettings['text']) => void
  onLiveSettingsChange?: (settings: TileSettings) => void
  onUpdate: (settings: TileSettings) => void | Promise<void>
  onClose: () => void
}

type TileRowChange = {
  title?: string
  link?: string
  imageKey?: TileImageKey
  imageSrc?: string
  backgroundColor?: string
}

type RowDragState = {
  rowId: string
  pointerId: number
  startIndex: number
  targetIndex: number
  offsetX: number
  offsetY: number
  x: number
  y: number
  width: number
  height: number
}

type DisplayOption = {
  value: TileLayout
  label: string
}

const displayOptions: DisplayOption[] = [
  { value: 'thirds', label: '33/33/33' },
  { value: 'mosaic', label: '25/25/50' },
]

export function SettingsModal({ settings, onLiveTextChange, onLiveSettingsChange, onUpdate, onClose }: SettingsModalProps) {
  const [draftSettings, setDraftSettings] = useState<TileSettings>(settings)
  const [isClosing, setIsClosing] = useState(false)
  const draftSettingsRef = useRef<TileSettings>(settings)
  const closeCallbackRef = useRef<(() => void) | null>(null)

  function changeDraftSettings(getNextSettings: (currentSettings: TileSettings) => TileSettings) {
    const nextSettings = getNextSettings(draftSettingsRef.current)

    draftSettingsRef.current = nextSettings
    setDraftSettings(nextSettings)
  }

  function updateText(field: keyof TileSettings['text'], value: string) {
    changeDraftSettings((currentSettings) => {
      const nextSettings = {
        ...currentSettings,
        text: {
          ...currentSettings.text,
          [field]: value,
        },
      }

      onLiveTextChange?.(nextSettings.text)
      return nextSettings
    })
  }

  function updateOther(changes: Partial<TileSettings['other']>) {
    changeDraftSettings((currentSettings) => {
      const nextSettings = {
        ...currentSettings,
        other: {
          ...currentSettings.other,
          ...changes,
        },
      }

      onLiveSettingsChange?.(nextSettings)
      return nextSettings
    })
  }

  function updateTile(rowId: string, changes: TileRowChange) {
    changeDraftSettings((currentSettings) => {
      const nextSettings = {
        ...currentSettings,
        tiles: currentSettings.tiles.map((tile) => (tile.id === rowId ? { ...tile, ...changes } : tile)),
      }

      onLiveSettingsChange?.(nextSettings)
      return nextSettings
    })
  }

  function updateTiles(getTiles: (tiles: TileSettingsRow[]) => TileSettingsRow[]) {
    changeDraftSettings((currentSettings) => ({
      ...currentSettings,
      tiles: getTiles(currentSettings.tiles),
    }))
  }

  function addTile() {
    changeDraftSettings((currentSettings) => {
      const newTile = createTileSettingsRow(currentSettings.tiles)
      const insertIndex = !currentSettings.other.loadAll
        ? getVisibleTileLimit(currentSettings.other.tilesVisible)
        : currentSettings.tiles.length

      return {
        ...currentSettings,
        tiles: [
          ...currentSettings.tiles.slice(0, insertIndex),
          newTile,
          ...currentSettings.tiles.slice(insertIndex),
        ],
      }
    })
  }

  function closeAfterAnimation(callback: () => void) {
    if (isClosing) {
      return
    }

    setIsClosing(true)
    closeCallbackRef.current = callback
  }

  function finishClosing(event: AnimationEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !isClosing) {
      return
    }

    closeCallbackRef.current?.()
    closeCallbackRef.current = null
  }

  function updateSettings() {
    closeAfterAnimation(() => {
      void onUpdate(draftSettingsRef.current)
    })
  }

  return (
    <div
      className={cx('settings-modal', isClosing && 'closing')}
      onAnimationEnd={finishClosing}
      onClick={() => closeAfterAnimation(onClose)}
    >
      <div className="dialog" onClick={(event) => event.stopPropagation()}>
        <CloseButton onClick={() => closeAfterAnimation(onClose)} />
        <SettingsSidebar
          settings={draftSettings}
          onDisplayChange={(display) => {
            changeDraftSettings((currentSettings) => ({
              ...currentSettings,
              display,
            }))
          }}
          onTextChange={updateText}
          onOtherChange={updateOther}
          onUpdate={updateSettings}
        />
        <SettingsContent
          rows={draftSettings.tiles}
          onRowsChange={updateTiles}
          onRowChange={updateTile}
          onRowDelete={(rowId) => updateTiles((tiles) => removeItemById(tiles, rowId))}
          onRowAdd={addTile}
        />
      </div>
    </div>
  )
}

function SettingsSidebar({
  settings,
  onDisplayChange,
  onTextChange,
  onOtherChange,
  onUpdate,
}: {
  settings: TileSettings
  onDisplayChange: (display: TileLayout) => void
  onTextChange: (field: keyof TileSettings['text'], value: string) => void
  onOtherChange: (changes: Partial<TileSettings['other']>) => void
  onUpdate: () => void
}) {
  return (
    <aside className="sidebar">
      <BrandHeader />
      <div className="tab">General</div>

      <DisplayField value={settings.display} onChange={onDisplayChange} />
      <Divider />
      <TextSection value={settings.text} onChange={onTextChange} />
      <Divider variant="after-text" />
      <OtherSection value={settings.other} onChange={onOtherChange} />

      <div className="sidebar-footer">
        <Divider variant="after-other" />
        <ModalButton className="update-button" variant="primary" onClick={onUpdate}>
          Update
        </ModalButton>
      </div>
    </aside>
  )
}

function BrandHeader() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <span />
        <span />
        <span />
        <span />
      </span>
      Tiles
    </div>
  )
}

function DisplayField({ value, onChange }: { value: TileLayout; onChange: (value: TileLayout) => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const selectedOption = displayOptions.find((option) => option.value === value) ?? displayOptions[0]

  return (
    <div className="field">
      <span id="tile-display-label">Display</span>
      <div>
        <button
          type="button"
          className="select"
          aria-labelledby="tile-display-label"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((currentValue) => !currentValue)}
        >
          <TileLayoutIcon />
          <span>{selectedOption.label}</span>
          <ChevronIcon className="select-arrow" isOpen={isOpen} />
        </button>
        {isOpen && (
          <div className="select-menu" role="listbox" aria-labelledby="tile-display-label">
            {displayOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                className={cx('select-option', option.value === value && 'selected')}
                role="option"
                aria-selected={option.value === value}
                onClick={() => {
                  onChange(option.value)
                  setIsOpen(false)
                }}
              >
                <TileLayoutIcon />
                <span>{option.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function TextSection({
  value,
  onChange,
}: {
  value: TileSettings['text']
  onChange: (field: keyof TileSettings['text'], value: string) => void
}) {
  return (
    <Section className="text-section" title="Text">
      <SettingsInput label="Title" value={value.title} onChange={(nextValue) => onChange('title', nextValue)} />
      <SettingsInput label="Subtitle" value={value.subtitle} onChange={(nextValue) => onChange('subtitle', nextValue)} />
    </Section>
  )
}

function OtherSection({
  value,
  onChange,
}: {
  value: TileSettings['other']
  onChange: (changes: Partial<TileSettings['other']>) => void
}) {
  return (
    <Section className="other-section" title="Other">
      <div className={cx('other-card', value.loadAll && 'disabled')}>
        <div className="other-row">
          <span>Load all</span>
          <Toggle isOn={value.loadAll} onClick={() => onChange({ loadAll: !value.loadAll })} />
        </div>
        {!value.loadAll && (
          <div className="other-row">
            <span>Tiles visible</span>
            <input
              className="input count-input"
              value={value.tilesVisible}
              aria-label="Tiles visible"
              inputMode="numeric"
              min={0}
              type="number"
              onChange={(event) => onChange({ tilesVisible: event.target.value })}
            />
          </div>
        )}
      </div>
    </Section>
  )
}

function SettingsInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-row">
      <span>{label}</span>
      <input className="input text-input" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function SettingsContent({
  rows,
  onRowsChange,
  onRowChange,
  onRowDelete,
  onRowAdd,
}: {
  rows: TileSettingsRow[]
  onRowsChange: (getRows: (rows: TileSettingsRow[]) => TileSettingsRow[]) => void
  onRowChange: (rowId: string, changes: TileRowChange) => void
  onRowDelete: (rowId: string) => void
  onRowAdd: () => void
}) {
  return (
    <main className="content">
      <div className="content-header">
        <p>Tiles</p>
        <ModalButton className="add-button" variant="compact" onClick={onRowAdd}>
          <span>+</span>
          Add
        </ModalButton>
      </div>
      <TilesTable rows={rows} onRowsChange={onRowsChange} onRowChange={onRowChange} onRowDelete={onRowDelete} />
    </main>
  )
}

function TilesTable({
  rows,
  onRowsChange,
  onRowChange,
  onRowDelete,
}: {
  rows: TileSettingsRow[]
  onRowsChange: (getRows: (rows: TileSettingsRow[]) => TileSettingsRow[]) => void
  onRowChange: (rowId: string, changes: TileRowChange) => void
  onRowDelete: (rowId: string) => void
}) {
  const [dragState, setDragState] = useState<RowDragState | null>(null)
  const [openPickerRowId, setOpenPickerRowId] = useState<string | null>(null)
  const tableBodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!openPickerRowId) {
      return
    }

    function closePickerOnOutsideClick(event: globalThis.PointerEvent) {
      if (event.target instanceof Element && event.target.closest('.bg-picker')) {
        return
      }

      setOpenPickerRowId(null)
    }

    document.addEventListener('pointerdown', closePickerOnOutsideClick)

    return () => {
      document.removeEventListener('pointerdown', closePickerOnOutsideClick)
    }
  }, [openPickerRowId])

  function startDrag(event: PointerEvent<HTMLSpanElement>, row: TileSettingsRow, index: number) {
    const rowElement = event.currentTarget.closest('.table-row')

    if (!(rowElement instanceof HTMLElement)) {
      return
    }

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)

    const rowRect = rowElement.getBoundingClientRect()

    setDragState({
      rowId: row.id,
      pointerId: event.pointerId,
      startIndex: index,
      targetIndex: index,
      offsetX: event.clientX - rowRect.left,
      offsetY: event.clientY - rowRect.top,
      x: rowRect.left,
      y: rowRect.top,
      width: rowRect.width,
      height: rowRect.height,
    })
  }

  useEffect(() => {
    if (!dragState) {
      return
    }

    function moveDrag(event: globalThis.PointerEvent) {
      if (event.cancelable) {
        event.preventDefault()
      }

      setDragState((currentDragState) => {
        if (!currentDragState) {
          return currentDragState
        }

        const bodyRect = tableBodyRef.current?.getBoundingClientRect()
        const targetIndex = bodyRect
          ? clamp(Math.floor((event.clientY - bodyRect.top) / currentDragState.height), 0, rows.length - 1)
          : currentDragState.targetIndex

        return {
          ...currentDragState,
          targetIndex,
          x: event.clientX - currentDragState.offsetX,
          y: event.clientY - currentDragState.offsetY,
        }
      })
    }

    function stopDrag(event?: globalThis.PointerEvent) {
      if (event?.cancelable) {
        event.preventDefault()
      }

      const activeDragState = dragState

      if (!activeDragState) {
        return
      }

      onRowsChange((currentRows) => (
        activeDragState.startIndex === activeDragState.targetIndex
          ? currentRows
          : reorderItems(currentRows, activeDragState.startIndex, activeDragState.targetIndex)
      ))
      setDragState(null)
    }

    window.addEventListener('pointermove', moveDrag)
    window.addEventListener('pointerup', stopDrag)
    window.addEventListener('pointercancel', stopDrag)

    return () => {
      window.removeEventListener('pointermove', moveDrag)
      window.removeEventListener('pointerup', stopDrag)
      window.removeEventListener('pointercancel', stopDrag)
    }
  }, [dragState, onRowsChange, rows.length])

  const previewRow = dragState ? rows.find((row) => row.id === dragState.rowId) : undefined

  return (
    <>
      <div className="tiles-table">
        <div className="table-head">
          <span>
            <DragHandleIcon />
          </span>
          <span>Bg</span>
          <span>Text</span>
          <span>Link</span>
          <span />
          <span />
        </div>
        <div className={cx('table-body', dragState && 'dragging')} ref={tableBodyRef}>
          {rows.map((row, index) => (
            <TileTableRow
              key={row.id}
              row={row}
              isPlaceholder={dragState?.rowId === row.id}
              style={getDragShiftStyle(dragState, index)}
              onDragStart={(event) => startDrag(event, row, index)}
              onChange={onRowChange}
              onDelete={onRowDelete}
              isPickerOpen={openPickerRowId === row.id}
              onPickerToggle={() => setOpenPickerRowId((currentRowId) => (currentRowId === row.id ? null : row.id))}
              onPickerClose={() => setOpenPickerRowId(null)}
            />
          ))}
        </div>
      </div>
      {dragState && previewRow && createPortal(
        <TileTableRow row={previewRow} isPreview style={getDragPreviewStyle(dragState)} onChange={onRowChange} onDelete={onRowDelete} />,
        document.querySelector('.settings-modal') ?? document.body,
      )}
    </>
  )
}

function TileTableRow({
  row,
  isPlaceholder = false,
  isPreview = false,
  style,
  onDragStart,
  onChange,
  onDelete,
  isPickerOpen = false,
  onPickerToggle,
  onPickerClose,
}: {
  row: TileSettingsRow
  isPlaceholder?: boolean
  isPreview?: boolean
  style?: CSSProperties
  onDragStart?: (event: PointerEvent<HTMLSpanElement>) => void
  onChange: (rowId: string, changes: TileRowChange) => void
  onDelete: (rowId: string) => void
  isPickerOpen?: boolean
  onPickerToggle?: () => void
  onPickerClose?: () => void
}) {
  return (
    <div className={cx('table-row', isPlaceholder && 'placeholder', isPreview && 'drag-preview')} style={style} aria-hidden={isPreview || undefined}>
      <span
        className="drag-control"
        role={isPreview ? undefined : 'button'}
        tabIndex={isPreview ? undefined : 0}
        aria-label={isPreview ? undefined : `Move ${row.title}`}
        onPointerDown={isPreview ? undefined : onDragStart}
      >
        <DragHandleIcon />
      </span>
      <BgPicker
        row={row}
        isOpen={isPickerOpen}
        isDisabled={isPreview}
        onToggle={onPickerToggle}
        onClose={onPickerClose}
        onChange={(changes) => onChange(row.id, changes)}
      />
      <TableTextInput label={`${row.title} text`} value={row.title} isReadOnly={isPreview} onChange={(value) => onChange(row.id, { title: value })} />
      <TableTextInput label={`${row.title} link`} value={row.link} isReadOnly={isPreview} onChange={(value) => onChange(row.id, { link: value })} />
      <IconButton label={`Delete ${row.title}`} onClick={isPreview ? undefined : () => onDelete(row.id)}>
        <TrashIcon />
      </IconButton>
      <IconButton label={`More options for ${row.title}`}>
        <MoreIcon />
      </IconButton>
    </div>
  )
}

function BgPicker({
  row,
  isOpen,
  isDisabled,
  onToggle,
  onClose,
  onChange,
}: {
  row: TileSettingsRow
  isOpen: boolean
  isDisabled: boolean
  onToggle?: () => void
  onClose?: () => void
  onChange: (changes: TileRowChange) => void
}) {
  async function handleImageChange(file: File | undefined) {
    if (!file) {
      return
    }

    const imageSrc = await readLocalImage(file)
    onChange({ imageSrc, imageKey: undefined })
    onClose?.()
  }

  return (
    <div className="bg-picker">
      <button
        className="bg-button"
        type="button"
        aria-label={`Choose background for ${row.title}`}
        aria-expanded={isOpen}
        disabled={isDisabled}
        onClick={onToggle}
      >
        <span
          className="bg-preview"
          style={{
            backgroundColor: row.backgroundColor,
            backgroundImage: row.imageSrc ? `url(${row.imageSrc})` : undefined,
          }}
        />
        <ChevronIcon />
      </button>
      {isOpen && !isDisabled && (
        <div className="bg-menu">
          <label className="bg-field">
            <span>Color</span>
            <input
              className="color-input"
              type="color"
              value={row.backgroundColor}
              onChange={(event) => {
                onChange({
                  backgroundColor: event.target.value,
                  imageSrc: '',
                  imageKey: undefined,
                })
              }}
            />
          </label>
          <label className="file-input-label">
            <span>Choose image</span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                void handleImageChange(event.target.files?.[0])
              }}
            />
          </label>
        </div>
      )}
    </div>
  )
}

function TableTextInput({
  label,
  value,
  isReadOnly,
  onChange,
}: {
  label: string
  value: string
  isReadOnly: boolean
  onChange: (value: string) => void
}) {
  return (
    <input
      className="input table-input"
      value={value}
      aria-label={label}
      readOnly={isReadOnly}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function ModalButton({ children, className, variant, onClick }: { children: ReactNode; className?: string; variant: 'compact' | 'primary'; onClick: () => void }) {
  return (
    <button className={cx('modal-button', variant, className)} type="button" onClick={onClick}>
      {children}
    </button>
  )
}

function Section({ title, className, children }: { title: string; className: string; children: ReactNode }) {
  return (
    <div className={className}>
      <p>{title}</p>
      {children}
    </div>
  )
}

function Divider({ variant }: { variant?: 'after-text' | 'after-other' }) {
  return <div className={cx('divider', variant)} />
}

function Toggle({ isOn, onClick }: { isOn: boolean; onClick: () => void }) {
  return (
    <button className={cx('toggle', isOn && 'on')} type="button" aria-pressed={isOn} onClick={onClick}>
      <span />
    </button>
  )
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="Close settings" onClick={onClick} className="close-button">
      <CloseIcon />
    </button>
  )
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M10.3079 11.7055L8.0025 9.40122L5.6921 11.7095C5.30553 12.0968 4.67724 12.0968 4.29067 11.7095C3.90311 11.3231 3.90311 10.6961 4.29067 10.3087L6.60007 7.9995L4.29067 5.69125C3.90311 5.30388 3.90311 4.6769 4.29067 4.29053C4.67724 3.90316 5.30553 3.90316 5.6921 4.29053L8.0025 6.59878L10.3079 4.29452C10.6945 3.90715 11.3218 3.90715 11.7093 4.29452C12.0959 4.68189 12.0959 5.30887 11.7093 5.69525L9.40392 8.0005L11.7093 10.3048C12.0969 10.6911 12.0969 11.3191 11.7093 11.7055C11.3228 12.0919 10.6945 12.0919 10.3079 11.7055Z"
        fill="currentColor"
      />
    </svg>
  )
}

function TileLayoutIcon() {
  return (
    <span className="select-icon" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </span>
  )
}

function DragHandleIcon() {
  return (
    <span className="drag-handle" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

function ChevronIcon({ className, isOpen = false }: { className?: string; isOpen?: boolean }) {
  return (
    <svg
      className={cx(className, isOpen && 'open')}
      width="8"
      height="5"
      viewBox="0 0 8 5"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M1 1L4 4L7 1" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="16" height="17" viewBox="0 0 16 17" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M10.237 1.987H5.806V1.542L5.834 1.404L5.967 1.242L6.149 1.186H9.882L10.019 1.214L10.181 1.348L10.237 1.529V1.987ZM14.1068 4.7784L13.2848 14.7274C13.2198 15.4974 12.5388 16.1244 11.7668 16.1254H4.2768C3.5038 16.1244 2.8238 15.4974 2.7588 14.7274L1.9358 4.7784H14.1068ZM10.8538 5.9984H10.8298C10.6108 5.9984 10.4258 6.1704 10.4128 6.3924L9.9768 13.7744L9.9758 13.7814V13.8064C9.9758 14.0254 10.1468 14.2094 10.3698 14.2234H10.3938C10.6138 14.2234 10.7988 14.0514 10.8108 13.8284L11.2478 6.4404L11.2488 6.4164C11.2488 6.1964 11.0768 6.0124 10.8538 5.9984ZM8.0218 5.9984C7.7908 5.9984 7.6038 6.1864 7.6028 6.4164V13.8054C7.6038 14.0354 7.7908 14.2234 8.0218 14.2234C8.2518 14.2234 8.4398 14.0354 8.4398 13.8054V6.4164C8.4398 6.1864 8.2518 5.9984 8.0218 5.9984ZM5.2128 5.9984H5.1888C4.9668 6.0124 4.7948 6.1964 4.7948 6.4164V6.4404L5.2318 13.8284C5.2448 14.0514 5.4298 14.2234 5.6498 14.2234H5.6738C5.8958 14.2094 6.0678 14.0254 6.0678 13.8064L6.0668 13.7884L5.6308 6.3924C5.6178 6.1704 5.4328 5.9984 5.2128 5.9984ZM9.895 0C10.21 0 10.507 0.097 10.75 0.262C10.992 0.427 11.186 0.659 11.302 0.934C11.381 1.117 11.424 1.32 11.424 1.529V1.987H14.107C14.623 1.987 15.044 2.408 15.044 2.923C15.044 3.439 14.623 3.86 14.107 3.86H1.936C1.421 3.86 1 3.439 1 2.923C1 2.408 1.421 1.987 1.936 1.987H4.62V1.529C4.62 1.214 4.717 0.918 4.882 0.674C5.047 0.431 5.279 0.238 5.554 0.121C5.737 0.043 5.939 0 6.149 0H9.895Z"
        fill="currentColor"
      />
    </svg>
  )
}

function MoreIcon() {
  return (
    <span className="more-icon" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  return (
    <button className="icon-button" type="button" aria-label={label} onClick={onClick}>
      {children}
    </button>
  )
}

function getDragShiftStyle(dragState: RowDragState | null, index: number): CSSProperties | undefined {
  if (!dragState) {
    return undefined
  }

  if (index === dragState.startIndex) {
    return { opacity: 0 }
  }

  const isMovingDown = dragState.targetIndex > dragState.startIndex
  const shouldShift = isMovingDown
    ? index > dragState.startIndex && index <= dragState.targetIndex
    : index >= dragState.targetIndex && index < dragState.startIndex

  return shouldShift
    ? { transform: `translateY(${(isMovingDown ? -1 : 1) * dragState.height}px)` }
    : undefined
}

function getDragPreviewStyle(dragState: RowDragState): CSSProperties {
  return {
    position: 'fixed',
    top: dragState.y,
    left: dragState.x,
    width: dragState.width,
    height: dragState.height,
    zIndex: 100,
  }
}

function readLocalImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()

    reader.addEventListener('load', () => {
      resolve(String(reader.result))
    })
    reader.addEventListener('error', () => {
      reject(reader.error)
    })
    reader.readAsDataURL(file)
  })
}
