import * as os from 'os'
import * as fs from 'fs-extra'
import * as path from 'path'
import * as crypto from 'crypto'
import fileType from 'file-type'
import log from 'electron-log'
import { IImageFile, SupportedExt, SupportedExtAlias } from './types'

const sharp = require("sharp");

export const tmpdir = path.resolve(os.tmpdir(), 'imagine')
const thumbdir = path.resolve(tmpdir, 'thumbs')

export const isSupportedExt = (type: string): type is SupportedExt => type in SupportedExt

export const cleanTmpdir = () => {
  fs.emptyDirSync(tmpdir)
  fs.ensureDirSync(thumbdir)
}

export function md5(text: string) {
  return crypto.createHash('md5').update(text).digest('hex')
}

export function getSize(filePath: string) {
  return fs.stat(filePath).then((stats) => stats.size)
}

/**
 * Fast dedup key using file size + mtime instead of reading the entire file for MD5.
 * This is much faster for large files while still providing good dedup accuracy.
 */
export async function fastFileId(filePath: string): Promise<string> {
  const stat = await fs.stat(filePath)
  return `${stat.size}_${stat.mtimeMs}`
}

export async function imageType(file: string | Buffer) {
  if (typeof file === 'string') {
    const stream = fs.createReadStream(file)
    const type = await fileType.fromStream(stream)
    stream.close()
    return type
  }
  return fileType.fromBuffer(file)
}

export const getFilePath = (image: Partial<IImageFile>) => path.resolve(tmpdir, `${image.id}.${image.ext}`)

export const getThumbPath = (id: string) => path.resolve(thumbdir, `${id}.thumb.jpg`)

export const getFileUrl = (filePath: string) => `file://${filePath}`

async function generateThumbnail(sourcePath: string, thumbPath: string): Promise<void> {
  try {
    await sharp(sourcePath)
      .resize(520, 520, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 60 })
      .toFile(thumbPath)
  } catch (err) {
    log.warn('Thumbnail generation failed, will use full image', err)
  }
}

export const saveFilesTmp = (files: string[]) => {
  fs.ensureDirSync(thumbdir)

  return Promise.all(files.map(async (file) => {
    const type = await imageType(file)
    const ext = type && type.ext

    if (!ext || !isSupportedExt(ext)) return null

    // Use fast dedup key (path hash + size + mtime) instead of reading entire file for MD5
    const stat = await fs.stat(file)
    const fileId = `${stat.size}_${stat.mtimeMs}`
    const id = md5(file + fileId)
    const size = stat.size

    const descriptor: IImageFile = {
      size,
      id,
      ext,
      originalName: file,
      url: '',
    }

    const dest = getFilePath(descriptor)
    descriptor.url = getFileUrl(dest)

    // Copy file and generate thumbnail in parallel
    const thumbPath = getThumbPath(id)
    await fs.copyFile(file, dest)
    await generateThumbnail(dest, thumbPath)

    try {
      await fs.access(thumbPath)
      descriptor.thumbUrl = getFileUrl(thumbPath)
    } catch {
      // Thumbnail generation failed; thumbUrl stays undefined, full image used as fallback
    }

    return descriptor
  }))
}

/**
 * get a unoccupied file path by an orignial path.
 * example: `/path/to/a.txt` to `/path/to/a(1).txt`
 * @param filePath - original file path
 */
export const unoccupiedFile = (filePath: string, index = 0): Promise<string> => {
  const accessPath = index
    ? filePath.replace(/(\.\w+)?$/, `(${index})$1`)
    : filePath

  return fs.access(accessPath)
    .then(() => unoccupiedFile(filePath, index + 1))
    .catch(() => accessPath)
}

/**
 * walk dir/file list to a flat files list (parallelized)
 */
export const flattenFiles = async (filePaths: string[]): Promise<string[]> => {
  const results = await Promise.all(filePaths.map(async (filePath): Promise<string[]> => {
    try {
      const stat = await fs.stat(filePath)
      if (stat.isFile()) {
        return [filePath]
      } else if (stat.isDirectory()) {
        if (filePath === '.' && process.env.IMAGINE_ENV === 'development') return []
        const dirFileNames = await fs.readdir(filePath)
        const dirFiles = dirFileNames.map((name) => path.resolve(filePath, name))
        return flattenFiles(dirFiles)
      }
    } catch (e) {
      log.error(`Failed to access file ${filePath}`)
    }
    return []
  }))

  return results.flat()
}

/**
 * 'path/to/image.png' + jpg -> 'path/to/image.jpg'
 * @param filename - 'path/to/image.png'
 * @param ext - jpg
 */
export const reext = (filename: string, ext: SupportedExt) => filename.replace(/(?:\.(\w+))?$/i, ($0, $1: string) => {
  const matchedExt = $1.toLowerCase()

  // make sure `x.PNG` not be transformed to `x.png`
  if (matchedExt === ext || SupportedExtAlias[matchedExt] === ext) {
    return $0
  }

  if (matchedExt in SupportedExt) {
    return `.${ext}`
  }
  return `${$0}.${ext}`
})
