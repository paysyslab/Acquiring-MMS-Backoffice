import { templateFiles } from './templateFiles'
export function downloadWorkbook(filename: string): boolean {
  try {
    const encoded = templateFiles[filename]
    if (!encoded) return false
    const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0))
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}
export function requestWorkbook(filename: string): string {
  return downloadWorkbook(filename) ? `Excel download requested: ${filename}` : `Unable to download ${filename}. Please try again.`
}
