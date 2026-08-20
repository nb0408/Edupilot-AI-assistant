import { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('edupilot_token'))
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('edupilot_user')
    return raw ? JSON.parse(raw) : null
  })

  const loginSuccess = ({ token: newToken, user: newUser }) => {
    localStorage.setItem('edupilot_token', newToken)
    localStorage.setItem('edupilot_user', JSON.stringify(newUser))
    setToken(newToken)
    setUser(newUser)
  }

  const logout = () => {
    localStorage.removeItem('edupilot_token')
    localStorage.removeItem('edupilot_user')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ token, user, loginSuccess, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
