import React from "react";
import { Routes, Route, Link, Navigate } from "react-router-dom";
import MenuPage from "./pages/MenuPage.jsx";
import ProductDetailsPage from "./pages/ProductDetailsPage.jsx";
import AdminApp from "./pages/admin/AdminApp.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import AdminWhatsApp from "./pages/admin/AdminWhatsApp.jsx";
import AdminCategories from "./pages/admin/AdminCategories.jsx";
import AdminProducts from "./pages/admin/AdminProducts.jsx";
import AdminUsers from "./pages/admin/AdminUsers.jsx";
import AdminAnalytics from "./pages/admin/AdminAnalytics.jsx";
import StaffPage from "./pages/StaffPage.jsx";

function App() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">AAHA</div>
        <nav className="nav">
          <Link to="/menu">Menu</Link>
          <Link to="/admin">Admin</Link>
          <Link to="/staff">Staff</Link>
        </nav>
      </header>

      <main className="page">
        <Routes>
          <Route path="/" element={<Navigate to="/menu" replace />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/menu/product/:id" element={<ProductDetailsPage />} />
          <Route path="/admin" element={<AdminApp />}>
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="whatsapp" element={<AdminWhatsApp />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="analytics" element={<AdminAnalytics />} />
          </Route>
          <Route path="/staff" element={<StaffPage />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
