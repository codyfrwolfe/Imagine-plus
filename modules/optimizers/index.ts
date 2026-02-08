import log from 'electron-log'
import { IOptimizeOptions } from '../common/types'
const sharp = require("sharp");
const bmp = require("sharp-bmp");
import store from '../backend/configStore'

export type IOptimizeMethod = (
  input: string,
  output: string,
  options: IOptimizeOptions,
) => Promise<{ stdout: string; stderr: string }>

const getSharpInput = (input: string) =>
  input.endsWith('.bmp') ? bmp.sharpFromBmp(input) : sharp(input)

/**
 * Optionally chain a resize step if maxDimension is set.
 * Uses fit: 'inside' so the image is downscaled proportionally,
 * and withoutEnlargement prevents upscaling small images.
 */
const applyResize = (pipeline: any, options: IOptimizeOptions) => {
  const { maxDimension } = options
  if (maxDimension && maxDimension > 0) {
    return pipeline.resize(maxDimension, maxDimension, {
      fit: 'inside',
      withoutEnlargement: true,
    })
  }
  return pipeline
}

export const mozjpeg: IOptimizeMethod = (
  input,
  output,
  options,
) => {
  const { quality = 70 } = options

  log.info('Converting to JPEG with quality', quality)

  let pipeline = getSharpInput(input)
  pipeline = applyResize(pipeline, options)
  pipeline = pipeline.jpeg({
    quality,
    mozjpeg: true,
    progressive: store.get("progressive", true),
    optimiseCoding: true,
    trellisQuantisation: true,
    overshootDeringing: true,
    quantisationTable: 3,
  })

  if (store.get("keepmeta", false)) pipeline.keepMetadata();

  return pipeline.toFile(output).catch((e: { message: any }) => {
    throw new Error(`${e.message}`)
  })
}

export const pngquant: IOptimizeMethod = (
  input,
  output,
  options,
) => {
  const { color = 256 } = options

  log.info('Converting to PNG with colors', color)

  let pipeline = getSharpInput(input)
  pipeline = applyResize(pipeline, options)
  pipeline = pipeline.png({
    colors: color,
    progressive: store.get("progressive", true),
    compressionLevel: 9,
    effort: store.get('png-effort', 10) as number,
    palette: true,
  })

  if (store.get("keepmeta", false)) pipeline.keepMetadata();

  return pipeline.toFile(output).catch((e: { message: any }) => {
    throw new Error(`${e.message}`)
  })
}

export const cwebp: IOptimizeMethod = (
  input,
  output,
  options,
) => {
  const { quality = 80 } = options

  log.info('Converting to WebP with quality', quality)

  const webpOptions: Record<string, any> = {
    quality,
    effort: store.get('webp-effort', 6) as number,
    smartSubsample: true,
  }

  if (quality >= 90) {
    webpOptions.nearLossless = true
  }

  let pipeline = getSharpInput(input)
  pipeline = applyResize(pipeline, options)
  pipeline = pipeline.webp(webpOptions)

  if (store.get("keepmeta", false)) pipeline.keepMetadata();

  return pipeline.toFile(output).catch((e: { message: any }) => {
    throw new Error(`${e.message}`)
  })
}

export const cavif: IOptimizeMethod = (
  input,
  output,
  options,
) => {
  const { quality = 50 } = options

  log.info('Converting to AVIF with quality', quality)

  let pipeline = getSharpInput(input)
  pipeline = applyResize(pipeline, options)
  pipeline = pipeline.avif({
    quality,
    effort: store.get('avif-effort', 6) as number,
    chromaSubsampling: '4:2:0',
    bitdepth: 8,
  })

  if (store.get("keepmeta", false)) pipeline.keepMetadata();

  return pipeline.toFile(output).catch((e: { message: any }) => {
    throw new Error(`${e.message}`)
  })
}
