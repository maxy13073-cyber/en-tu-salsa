import { HashRouter, Route, Routes } from 'react-router'
import StoreLayout from './features/store/StoreLayout.jsx'
import HomePage from './features/store/HomePage.jsx'
import CatalogPage from './features/store/CatalogPage.jsx'
import CartPage from './features/store/CartPage.jsx'
import NotFoundPage from './features/store/NotFoundPage.jsx'
import AdminPage from './features/admin/AdminPage.jsx'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        {/* Tienda pública: todas comparten el menú de StoreLayout */}
        <Route element={<StoreLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalogo" element={<CatalogPage />} />
          <Route path="/carrito" element={<CartPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Panel administrador: separado, sin el menú de la tienda */}
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </HashRouter>
  )
}