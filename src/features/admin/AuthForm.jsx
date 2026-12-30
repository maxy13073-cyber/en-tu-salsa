import { useState } from 'react'

// Piezas que comparten las pantallas de ingreso, recuperar y contraseña nueva.
// Diseño provisorio: los colores definitivos se definen en F4.1.

export function AuthCard({ titulo, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 p-4 text-stone-800">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow">
        <p className="font-bold text-red-900">En Tu Salsa</p>
        <h1 className="mt-1 mb-4 text-2xl font-bold">{titulo}</h1>
        {children}
      </div>
    </main>
  )
}

const estiloCampo =
  'mt-1 w-full rounded-lg border border-stone-400 p-3 text-base focus:outline-2 focus:outline-red-900'

export function EmailField({ value, onChange }) {
  return (
    <label className="block font-medium">
      Email
      <input
        type="email"
        autoComplete="username"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={estiloCampo}
      />
    </label>
  )
}

export function PasswordField({ label, value, onChange, autoComplete, minLength }) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <label className="block font-medium">
        {label}
        <input
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          required
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={estiloCampo}
        />
      </label>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={visible} onChange={() => setVisible(!visible)} />
        Mostrar contraseña
      </label>
    </div>
  )
}

export function ErrorMessage({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-lg bg-red-100 p-3 text-red-900">
      {children}
    </p>
  )
}

export function SubmitButton({ enviando, children }) {
  return (
    <button
      type="submit"
      disabled={enviando}
      className="w-full rounded-lg bg-red-900 p-3 font-bold text-white hover:bg-red-800 disabled:opacity-60"
    >
      {enviando ? 'Un momento…' : children}
    </button>
  )
}

export function CancelButton({ onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full rounded-lg border border-stone-400 p-3 font-bold hover:bg-stone-100 disabled:opacity-60"
    >
      Cancelar
    </button>
  )
}
