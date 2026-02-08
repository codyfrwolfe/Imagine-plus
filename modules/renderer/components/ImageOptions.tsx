import React, { PureComponent, ChangeEvent } from 'react'
import { SupportedExt, IOptimizeOptions, Empty } from '../../common/types'
import ColorNumber from './ColorNumber'
import Quality from './Quality'
import __ from '../../locales'

import './ImageOptions.less'

interface ImageOptionsProps {
  ext: SupportedExt
  options: IOptimizeOptions
  precision: boolean
  onChange(options: IOptimizeOptions): void
}

const DIMENSION_PRESETS = [
  { label: 'No resize', value: 0 },
  { label: '640px', value: 640 },
  { label: '1024px', value: 1024 },
  { label: '1920px', value: 1920 },
  { label: '2048px', value: 2048 },
  { label: '3840px', value: 3840 },
]

export default class ImageOptions extends PureComponent<ImageOptionsProps, Empty> {
  handleColorChange = (color: number) => {
    this.props.onChange({
      ...this.props.options,
      color,
    })
  }

  handleQualityChange = (quality: number) => {
    this.props.onChange({
      ...this.props.options,
      quality,
    })
  }

  handleMaxDimensionChange = (e: ChangeEvent<HTMLSelectElement>) => {
    this.props.onChange({
      ...this.props.options,
      maxDimension: Number(e.target.value),
    })
  }

  renderResizeSelect() {
    const currentValue = this.props.options.maxDimension || 0

    return (
      <div className="resize-option">
        <label>
          Max:&nbsp;
          <select
            value={currentValue}
            onChange={this.handleMaxDimensionChange}
            className="resize-select"
          >
            {DIMENSION_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </label>
      </div>
    )
  }

  renderPNG() {
    return (
      <div className="image-options">
        <div>{__('colors')}</div>
        <ColorNumber
          value={this.props.options.color || 0}
          onChange={this.handleColorChange}
          nativeStep={this.props.precision ? 0.1 : 1}
        />
        {this.renderResizeSelect()}
      </div>
    )
  }

  renderJPGWebp() {
    return (
      <div className="image-options">
        <div>{__('quality')}</div>
        <Quality
          value={this.props.options.quality || 0}
          onChange={this.handleQualityChange}
          nativeStep={this.props.precision ? 0.1 : 1}
        />
        <span className="percent-symbol">%</span>
        {this.renderResizeSelect()}
      </div>
    )
  }

  render() {
    const { ext } = this.props

    switch (ext) {
      case SupportedExt.png:
        return this.renderPNG()
      case SupportedExt.jpg:
      case SupportedExt.webp:
      default:
        return this.renderJPGWebp()
    }

    return null
  }
}
