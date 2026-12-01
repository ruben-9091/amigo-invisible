const SPANISH_NUMBER = /^[6789]\d{8}$/

/**
 * Normaliza un teléfono español a formato internacional sin '+'.
 * Acepta 612345678, +34 612 34 56 78, 0034..., etc.
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed || !/^[+\d\s().-]+$/.test(trimmed)) return null

  let digits = trimmed.replace(/\D/g, '')

  if (trimmed.startsWith('+')) {
    if (!digits.startsWith('34')) return null
  } else if (digits.startsWith('0034')) {
    digits = digits.slice(2)
  } else if (digits.startsWith('34') && digits.length === 11) {
    // Ya viene con prefijo.
  } else if (digits.length === 9) {
    digits = `34${digits}`
  } else {
    return null
  }

  if (!digits.startsWith('34') || digits.length !== 11) return null

  const local = digits.slice(2)
  if (!SPANISH_NUMBER.test(local)) return null

  return digits
}

export function formatPhone(phone: string): string {
  const local = phone.startsWith('34') ? phone.slice(2) : phone
  if (local.length !== 9) return phone ? `+${phone}` : ''
  return `+34 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}
