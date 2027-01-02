import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './context/AuthContext.tsx'

// App holds the routes. This kind of router is only needed for useBlocker, which asks before
// unsaved changes are lost.
const router = createBrowserRouter([{ path: '*', element: <App /> }])

// AuthProvider wraps the router so auth state is available on every route.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
)
