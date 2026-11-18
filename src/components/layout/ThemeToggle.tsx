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
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: 32, height: 32,
        backgroundColor: 'var(--fill)',
        border: '1px solid var(--line)',
        borderRadius: 6,
        color: 'var(--ink-soft)',
        cursor: 'pointer',
        flexShrink: 0,
        transition: 'background-color 120ms, color 120ms',
      }}
      onMouseEnter={e => {
        const el = e.currentTarget as HTMLButtonElement
        el.style.backgroundColor = 'var(--fill-hover)'
        el.style.color = 'var(--ink)'
      }}
      onMouseLeave={e => {
        const el = e.currentTarget as HTMLButtonElement
        el.style.backgroundColor = 'var(--fill)'
        el.style.color = 'var(--ink-soft)'
      }}
    >
      {dark ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  )
}
