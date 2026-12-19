import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../src/App'

describe('Protocol Explorer', () => {
  it('renders the main heading and key sections', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /protocol explorer/i })).toBeInTheDocument()
    expect(screen.getByText(/spec-sourced, interactive reference/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /control plane/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /glossary/i })).toBeInTheDocument()
  })

  it('shows spec-sourced facts', () => {
    render(<App />)
    expect(screen.getAllByText(/X25519 \+ ML-KEM-1024/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/AEGIS-256X2 \/ ChaCha20-Poly1305 \/ AES-256-GCM/i).length).toBeGreaterThan(0)
  })
})
