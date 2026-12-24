/// <reference types="vite/client" />
declare module 'virtual:art-files' {
  /** Every file in public/art/, by path. */
  export const files: string[];
  /** The text of each SVG in public/art/icons/, by name. */
  export const icons: Record<string, string>;
}
interface Window {
  /** Set by the single-file build: path of a picture or sound -> data URI. */
  __ART__?: Record<string, string>;
}
