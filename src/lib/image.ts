import { MAX_GIF_BYTES, MAX_GIF_LENGTH, MAX_PHOTO_LENGTH } from '../constants'

const SIZES = [512, 448, 384, 320, 256]
const QUALITIES = [0.82, 0.72, 0.62, 0.52, 0.42]

function isGif(file: File): boolean {
  return file.type === 'image/gif' || /\.gif$/i.test(file.name)
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('No se pudo leer el archivo.'))
      }
    }
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'))

    reader.readAsDataURL(file)
  })
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No se pudo leer la imagen.'))
    }

    image.src = objectUrl
  })
}

function renderSquare(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  size: number,
  quality: number,
): string {
  canvas.width = size
  canvas.height = size

  const context = canvas.getContext('2d')
  if (!context) throw new Error('No se pudo procesar la imagen.')

  context.fillStyle = '#fff7e8'
  context.fillRect(0, 0, size, size)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'

  const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale

  context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)

  return canvas.toDataURL('image/jpeg', quality)
}

/**
 * Prepara la foto antes de subirla.
 *
 * - JPG/PNG/WebP: recorta en cuadrado, reduce y comprime a JPEG.
 * - GIF: se guarda tal cual para conservar la animación (máximo 600 KB).
 */
export async function compressPhoto(file: File): Promise<string> {
  const gif = isGif(file)

  if (!gif && !file.type.startsWith('image/')) {
    throw new Error('El archivo debe ser una imagen.')
  }

  if (gif) {
    if (file.size > MAX_GIF_BYTES) {
      throw new Error(
        'El GIF es demasiado grande (máximo 600 KB). Prueba con uno más ligero.',
      )
    }

    const dataUrl = await readAsDataUrl(file)

    if (dataUrl.length > MAX_GIF_LENGTH) {
      throw new Error('No se pudo preparar el GIF. Prueba con uno más ligero.')
    }

    return dataUrl
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error('La imagen es demasiado grande (máximo 20 MB).')
  }

  const image = await loadImage(file)
  const canvas = document.createElement('canvas')
  let smallest = ''

  for (const size of SIZES) {
    for (const quality of QUALITIES) {
      const candidate = renderSquare(image, canvas, size, quality)
      if (!smallest || candidate.length < smallest.length) {
        smallest = candidate
      }
      if (candidate.length <= MAX_PHOTO_LENGTH) {
        return candidate
      }
    }
  }

  return smallest
}
