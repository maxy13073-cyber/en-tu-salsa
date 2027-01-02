import { HashRouter, Route, Routes } from 'react-router'
import StoreLayout from './features/store/StoreLayout.jsx'
import HomePage from './features/store/HomePage.jsx'
import CatalogPage from './features/store/CatalogPage.jsx'
import CartPage from './features/store/CartPage.jsx'
import NotFoundPage from './features/store/NotFoundPage.jsx'
import AuthProvider from './features/admin/AuthProvider.jsx'
import ProtectedRoute from './features/admin/ProtectedRoute.jsx'
import LoginPage from './features/admin/LoginPage.jsx'
import ForgotPasswordPage from './features/admin/ForgotPasswordPage.jsx'
import NewPasswordPage from './features/admin/NewPasswordPage.jsx'
import AdminLayout from './features/admin/AdminLayout.jsx'
import SummaryPage from './features/admin/SummaryPage.jsx'
import CategoriesPage from './features/admin/CategoriesPage.jsx'
import ProductsPage from './features/admin/ProductsPage.jsx'
import VariantsPage from './features/admin/VariantsPage.jsx'
import PhotosPage from './features/admin/PhotosPage.jsx'
import StockPage from './features/admin/StockPage.jsx'
import PromosPage from './features/admin/PromosPage.jsx'
import ComingSoonPage from './features/admin/ComingSoonPage.jsx'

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
        <Route path="/admin" element={<AuthProvider />}>
          {/* Se ven sin haber ingresado */}
          <Route path="ingresar" element={<LoginPage />} />
          <Route path="recuperar" element={<ForgotPasswordPage />} />
          <Route path="nueva-clave" element={<NewPasswordPage />} />

          {/* Solo con sesión de administrador. Las pantallas del panel van acá adentro */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route index element={<SummaryPage />} />
              <Route path="stock" element={<StockPage />} />
              <Route path="categorias" element={<CategoriesPage />} />
              <Route path="productos" element={<ProductsPage />} />
              <Route path="productos/:id" element={<VariantsPage />} />
              <Route path="productos/:id/fotos" element={<PhotosPage />} />
              <Route path="promos" element={<PromosPage />} />
              {/* Provisorias: cada una se reemplaza en su tarea */}
              <Route path="local" element={<ComingSoonPage />} />
              <Route path="respaldos" element={<ComingSoonPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </HashRouter>
  )
}
