import { createContext, useContext } from 'react'

const AuthContext = createContext(null)

const DEV_USER = { id: 1, username: 'admin', role: 'wizard' }

export function AuthProvider({ children }) {
  return (
    <AuthContext.Provider value={{ user: DEV_USER, login: () => {}, logout: () => {} }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
