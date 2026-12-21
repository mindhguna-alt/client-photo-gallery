import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { THEMES, applyTheme, customAccentTheme, getSavedTheme, saveTheme } from './theme'

const Ctx = createContext(null)
export const useTheme = () => useContext(Ctx)

export const hasLocalTheme = () => {
  try { return !!localStorage.getItem('gallery-theme-v1') } catch { return false }
}

export const serializeTheme = (t) =>
  t.id === 'custom' ? { id: 'custom', base: t.baseId, hex: t.customHex } : { id: t.id }

export function deserializeTheme(s) {
  if (!s?.id) return null
  if (s.id === 'custom' && s.hex) {
    return customAccentTheme(THEMES.find((t) => t.id === s.base) || THEMES[0], s.hex)
  }
  return THEMES.find((t) => t.id === s.id) || null
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => getSavedTheme())

  useEffect(() => applyTheme(theme), [theme])

  /** เลือกธีมสำเร็จรูป (บันทึกในเครื่องผู้ใช้) */
  const choosePreset = useCallback((id) => {
    const t = THEMES.find((x) => x.id === id)
    if (!t) return
    setTheme(t)
    saveTheme(t)
  }, [])

  /** เปลี่ยนสีเน้น (accent) เอง โดยคงพื้นหลังของธีมปัจจุบัน */
  const chooseAccent = useCallback(
    (hex) => {
      const base = THEMES.find((x) => x.id === (theme.baseId || theme.id)) || THEMES[0]
      const t = customAccentTheme(base, hex)
      setTheme(t)
      saveTheme(t, t.baseId)
    },
    [theme],
  )

  /** ใช้ธีมจากฐานข้อมูล (ไม่เขียนทับสิ่งที่ผู้ใช้เลือกไว้เอง) */
  const applySerialized = useCallback((s) => {
    const t = deserializeTheme(s)
    if (t) setTheme(t)
  }, [])

  const value = useMemo(
    () => ({ theme, choosePreset, chooseAccent, applySerialized }),
    [theme, choosePreset, chooseAccent, applySerialized],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
