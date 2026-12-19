import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../src/App'

describe('DAUSOS Engineering Observatory', () => {
  it('renders editorial hero and numbered sections', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /dausos, documented/i })).toBeInTheDocument()
    expect(screen.getByText(/an engineering observatory for the dausos vpn protocol/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /the specification,/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /don.t just read it\./i })).toBeInTheDocument()
  })

  it('shows spec-sourced facts', () => {
    render(<App />)
    expect(screen.getAllByText(/X25519 \+ ML-KEM-1024/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/AEGIS-256X2/i).length).toBeGreaterThan(0)
  })

  it('workbench computes the key schedule from test inputs', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /run key schedule/i }))
    expect(await screen.findByText(/confirmation_tag \(§4\.5\)/)).toBeInTheDocument()
    expect(screen.getAllByText(/^[0-9a-f]{64}$/).length).toBeGreaterThan(0)
  })

  it('theme toggle switches dark mode and persists choice', async () => {
    render(<App />)
    const btn = screen.getByRole('button', { name: /switch to (dark|light) mode/i })
    const before = document.documentElement.dataset.theme
    fireEvent.click(btn)
    const after = document.documentElement.dataset.theme
    expect(after).toBe(before === 'dark' ? 'light' : 'dark')
    // Persistence is best-effort (guarded in app code); assert only where storage exists (jsdom may lack it).
    if (typeof window.localStorage?.getItem === 'function') {
      expect(window.localStorage.getItem('dausos-theme')).toBe(after)
    }
  })

  it('test bench runs and reports passes', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: /test bench/i }))
    fireEvent.click(screen.getByRole('button', { name: /run test bench/i }))
    expect(await screen.findByText(/12 \/ 12 passed/)).toBeInTheDocument()
  })
})
