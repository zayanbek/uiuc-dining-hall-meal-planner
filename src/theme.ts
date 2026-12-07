// Light or dark colors. The app starts dark; a viewer who switches to light has that remembered on this device.

import { useEffect, useState } from 'react'
import { loadSavedTheme, saveTheme, startingTheme, type Theme } from './savedSettings.ts'

/** The colors in use and a function that switches to the other ones (and remembers that choice). */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => startingTheme(loadSavedTheme()))

  // index.css switches every color on this attribute.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    saveTheme(next)
  }
  return [theme, toggleTheme]
}
