import './Tile.scss'
import type { TileLayout, TileVariant } from '../api/tileSettings'
import { getTileClassName, getTileHref } from '../utils/tileUtils'

type TileProps = {
  tileId: string
  title: string
  link: string
  imageSrc: string
  backgroundColor: string
  layout: TileLayout
  position: number
  variant?: TileVariant
}

export function Tile({ tileId, title, link, imageSrc, backgroundColor, layout, position, variant }: TileProps) {
  return (
    <a
      className={getTileClassName(layout, position, variant)}
      href={getTileHref(link)}
      aria-label={title}
      data-tile-id={tileId}
      style={{ backgroundColor }}
    >
      <div className="tile-inner">
        {imageSrc && <img src={imageSrc} className="tile-image" alt={title} />}
        <div className="tile-overlay">
          <span className="tile-title">{title}</span>
        </div>
      </div>
    </a>
  )
}
