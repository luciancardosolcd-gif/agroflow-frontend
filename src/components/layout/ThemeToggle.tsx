'use client'
import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

export default function ThemeToggle() {
  const [dark, setDark] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setDark(document.documentElement.classList.contains('dark'))
  }, [])

  const toggle = () => {
    const html = document.documentElement
    if (dark) {
      html.classList.remove('dark')
      localStorage.setItem('agroflow-theme', 'light')
    } else {
      html.classList.add('dark')
      localStorage.setItem('agroflow-theme', 'dark')
    }
    setDark(!dark)
  }

  if (!mounted) return <div style={{ width: 32, height: 32 }} />

  return (
    <button
      onClick={toggle}
      title={dark ? 'Modo claro' : 'Modo escuro'}
      className="btn-icon"
    >
      {dark ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  )
}
