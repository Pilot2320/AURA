export {}

declare global {
  interface Window {
    __recordedFile?: File
    __recordingSends?: number
  }
}
