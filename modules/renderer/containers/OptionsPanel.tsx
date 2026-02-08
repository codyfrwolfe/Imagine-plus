// @ts-nocheck

import React, { PureComponent } from 'react'
import { connect } from 'react-redux'
import {
  SupportedExt,
  IOptimizeOptions,
  IDefaultOptions,
  IState,
} from '../../common/types'
import Icon from '../components/Icon'
import ImageOptions from '../components/ImageOptions'
import TargetTypeSelect from '../components/TargetTypeSelect'
import actions from '../store/actionCreaters'
import __ from '../../locales'

import './OptionsPanel.less'
import { imagineAPI } from '../../bridge/web'
import pkg from '../../../package.json'

function storeset(key: string, value: any) {
  imagineAPI?.ipcInvoke('store-set', { key, value })
}

async function storeget(key: string, def: any) {
  const val = await imagineAPI?.ipcInvoke('store-get', { key, def })
  return val ?? def
}

function setTheme(theme: string) {
  document.documentElement.setAttribute('data-theme', theme)
  storeset('theme', theme)
  imagineAPI?.ipcSend('update-titlebar', theme)
}

type TabId = 'formats' | 'preferences' | 'theme'

interface IProps {
  optionsMap: IDefaultOptions
}

interface IDispatchProps {
  onOptionsChange(ext: SupportedExt, options: IOptimizeOptions): void
  onApplyClick(): void
  onClose(): void
}

interface IOwnProps {
  onApplyClick?(): void
}

interface IOptionsPanelState {
  activeTab: TabId
  currentTheme: string
  keepmeta: boolean
  progressive: boolean
  cachepurge: boolean
  pngEffort: number
  webpEffort: number
  avifEffort: number
  defaultOutputFormat: string
  loaded: boolean
}

class OptionsPanel extends PureComponent<IProps & IDispatchProps, IOptionsPanelState> {
  state: IOptionsPanelState = {
    activeTab: 'formats',
    currentTheme: 'dark',
    keepmeta: false,
    progressive: true,
    cachepurge: true,
    pngEffort: 7,
    webpEffort: 4,
    avifEffort: 4,
    defaultOutputFormat: 'auto',
    loaded: false,
  }

  async componentDidMount() {
    const [currentTheme, keepmeta, progressive, cachepurge, pngEffort, webpEffort, avifEffort, defaultOutputFormat] = await Promise.all([
      storeget('theme', 'dark'),
      storeget('keepmeta', false),
      storeget('progressive', true),
      storeget('cachepurge', true),
      storeget('png-effort', 7),
      storeget('webp-effort', 4),
      storeget('avif-effort', 4),
      storeget('defaultOutputFormat', 'auto'),
    ])
    this.setState({ currentTheme, keepmeta, progressive, cachepurge, pngEffort, webpEffort, avifEffort, defaultOutputFormat, loaded: true })
  }

  onOptionsChanges = (() => {
    const createHandler = (ext: SupportedExt) => (options: IOptimizeOptions) => {
      this.props.onOptionsChange(ext, options)
    }
    return {
      png: createHandler(SupportedExt.png),
      jpg: createHandler(SupportedExt.jpg),
      webp: createHandler(SupportedExt.webp),
      avif: createHandler(SupportedExt.avif),
      heic: createHandler(SupportedExt.heic),
      bmp: createHandler(SupportedExt.bmp),
    }
  })()

  onExtChanges = (() => {
    const createHandler = (ext: SupportedExt) => (exportExt: SupportedExt) => {
      const { onOptionsChange, optionsMap } = this.props
      onOptionsChange(ext, { ...optionsMap[ext], exportExt })
    }
    return {
      png: createHandler(SupportedExt.png),
      jpg: createHandler(SupportedExt.jpg),
      webp: createHandler(SupportedExt.webp),
      avif: createHandler(SupportedExt.avif),
      heic: createHandler(SupportedExt.jpg),
      bmp: createHandler(SupportedExt.jpg),
    }
  })()

  handleThemeChange = (theme: string) => {
    setTheme(theme)
    this.setState({ currentTheme: theme })
  }

  handleDefaultOutputFormatChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const format = e.target.value
    storeset('defaultOutputFormat', format)
    this.setState({ defaultOutputFormat: format })

    const { onOptionsChange, optionsMap } = this.props
    const formats: SupportedExt[] = [SupportedExt.png, SupportedExt.jpg, SupportedExt.webp, SupportedExt.avif]

    if (format !== 'auto') {
      const ext = format as SupportedExt
      formats.forEach((srcExt) => {
        onOptionsChange(srcExt, { ...optionsMap[srcExt], exportExt: ext })
      })
    } else {
      formats.forEach((srcExt) => {
        onOptionsChange(srcExt, { ...optionsMap[srcExt], exportExt: srcExt })
      })
    }
  }

  setTab = (tab: TabId) => {
    this.setState({ activeTab: tab })
  }

  renderFormatCard(label: string, ext: SupportedExt, sourceExt: SupportedExt) {
    const { optionsMap } = this.props
    const targetExt = optionsMap[sourceExt]?.exportExt || sourceExt

    return (
      <div className="format-card" key={label}>
        <div className="format-card-header">
          <span className="format-card-title">{label}</span>
          <TargetTypeSelect
            className="format-card-ext"
            onChange={this.onExtChanges[sourceExt]}
            sourceExt={sourceExt}
            targetExt={targetExt}
          />
        </div>
        <div className="format-card-body">
          <ImageOptions
            precision
            ext={ext}
            options={optionsMap[sourceExt]}
            onChange={this.onOptionsChanges[sourceExt]}
          />
        </div>
      </div>
    )
  }

  renderFormatsTab() {
    return (
      <div className="tab-content">
        <div className="format-grid">
          {this.renderFormatCard('PNG', SupportedExt.png, SupportedExt.png)}
          {this.renderFormatCard('JPEG', SupportedExt.jpg, SupportedExt.jpg)}
          {this.renderFormatCard('WebP', SupportedExt.webp, SupportedExt.webp)}
          {this.renderFormatCard('AVIF', SupportedExt.avif, SupportedExt.avif)}
        </div>
      </div>
    )
  }

  renderPreferencesTab() {
    const { loaded } = this.state
    if (!loaded) return <div className="tab-content" />

    return (
      <div className="tab-content">
        <div className="pref-section">
          <h3 className="pref-section-title">Output</h3>
          <label className="pref-row">
            <span className="pref-label">Keep Metadata</span>
            <input type="checkbox" defaultChecked={this.state.keepmeta} onChange={(e) => storeset('keepmeta', e.target.checked)} />
          </label>
          <label className="pref-row">
            <span className="pref-label">Progressive Encoding</span>
            <input type="checkbox" defaultChecked={this.state.progressive} onChange={(e) => storeset('progressive', e.target.checked)} />
          </label>
          <div className="pref-row">
            <span className="pref-label">Default Output Format</span>
            <select
              className="default-format-select"
              value={this.state.defaultOutputFormat}
              onChange={this.handleDefaultOutputFormatChange}
              title="Default Output Format"
            >
              <option value="auto">Same as input</option>
              <option value={SupportedExt.png}>PNG</option>
              <option value={SupportedExt.jpg}>JPG</option>
              <option value={SupportedExt.webp}>WebP</option>
              <option value={SupportedExt.avif}>AVIF</option>
            </select>
          </div>
        </div>

        <div className="pref-section">
          <h3 className="pref-section-title">Application</h3>
          <label className="pref-row">
            <span className="pref-label">Clear Cache on Exit</span>
            <input type="checkbox" defaultChecked={this.state.cachepurge} onChange={(e) => storeset('cachepurge', e.target.checked)} />
          </label>
        </div>

        <div className="pref-section">
          <h3 className="pref-section-title">Compression Effort</h3>
          <p className="pref-hint">Higher effort = smaller files but slower. Lower effort = faster but larger files. Changes apply to new compressions.</p>
          <div className="effort-row">
            <span className="pref-label">PNG <span className="pref-range">(0-10)</span></span>
            <input
              type="number"
              className="effort-input"
              min={0}
              max={10}
              defaultValue={this.state.pngEffort}
              onChange={(e) => storeset('png-effort', Number(e.target.value))}
            />
          </div>
          <div className="effort-row">
            <span className="pref-label">WebP <span className="pref-range">(0-6)</span></span>
            <input
              type="number"
              className="effort-input"
              min={0}
              max={6}
              defaultValue={this.state.webpEffort}
              onChange={(e) => storeset('webp-effort', Number(e.target.value))}
            />
          </div>
          <div className="effort-row">
            <span className="pref-label">AVIF <span className="pref-range">(0-9)</span></span>
            <input
              type="number"
              className="effort-input"
              min={0}
              max={9}
              defaultValue={this.state.avifEffort}
              onChange={(e) => storeset('avif-effort', Number(e.target.value))}
            />
          </div>
        </div>
      </div>
    )
  }

  renderThemeTab() {
    const { currentTheme } = this.state
    const themes: { id: string; label: string }[] = [
      { id: 'dark', label: 'Dark' },
      { id: 'light', label: 'Light' },
      { id: 'obsidian', label: 'Obsidian' },
      { id: 'deep-ocean', label: 'Deep Ocean' },
      { id: 'black', label: 'Black' },
      { id: 'light-gray', label: 'Light Gray' },
    ]

    return (
      <div className="tab-content">
        <div className="theme-grid">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`theme-btn${currentTheme === t.id ? ' -active' : ''}`}
              onClick={() => this.handleThemeChange(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  render() {
    const { onApplyClick, onClose } = this.props
    const { activeTab } = this.state

    return (
      <div className="options-panel">
        {/* Header */}
        <div className="options-header">
          <div className="options-header-logo">
            <Icon name="wolf-run" />
          </div>
          <div className="options-header-text">
            <span className="options-header-title">Imagine++</span>
            <span className="options-header-version" onClick={() => imagineAPI.ipcSend('about', 1)}>
              v{pkg.version}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="options-tabs">
          <button
            type="button"
            className={`options-tab${activeTab === 'formats' ? ' -active' : ''}`}
            onClick={() => this.setTab('formats')}
          >
            Formats
          </button>
          <button
            type="button"
            className={`options-tab${activeTab === 'preferences' ? ' -active' : ''}`}
            onClick={() => this.setTab('preferences')}
          >
            Preferences
          </button>
          <button
            type="button"
            className={`options-tab${activeTab === 'theme' ? ' -active' : ''}`}
            onClick={() => this.setTab('theme')}
          >
            Theme
          </button>
        </div>

        {/* Tab content */}
        <div className="options-body">
          {activeTab === 'formats' && this.renderFormatsTab()}
          {activeTab === 'preferences' && this.renderPreferencesTab()}
          {activeTab === 'theme' && this.renderThemeTab()}
        </div>

        {/* Footer */}
        <footer className="options-footer">
          <button type="button" className="options-footer-btn" onClick={onApplyClick}>
            <Icon name="doneall" />
            {__('apply_now')}
          </button>
          <div className="blank" />
          <button type="button" className="options-footer-btn" onClick={onClose}>
            <Icon name="close" />
          </button>
        </footer>
      </div>
    )
  }
}

export default connect<IProps, IDispatchProps, IOwnProps, IState>(
  (state) => ({
    optionsMap: state.globals.defaultOptions,
  }),
  (dispatch, ownProps) => ({
    onOptionsChange(ext: SupportedExt, options: IOptimizeOptions) {
      dispatch(actions.defaultOptions({ ext, options }))
    },
    onApplyClick() {
      dispatch(actions.optionsApply())
      ownProps.onApplyClick?.()
    },
    onClose() {
      dispatch(actions.optionsVisible(false))
    },
  }),
)(OptionsPanel)
