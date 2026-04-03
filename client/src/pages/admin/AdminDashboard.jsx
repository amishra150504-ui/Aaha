import React from "react";
import { useAdmin } from "./AdminContext.js";

function AdminDashboard() {
  const { products, categories, analytics } = useAdmin();

  return (
    <div className="grid-2">
      <div className="card hero-card">
        <h3>Quick Snapshot</h3>
        <p className="muted">Key numbers for the current month.</p>
        <div className="stat-row">
          <div>
            <div className="stat-label">Total Sales</div>
            <div className="stat-value">Rs {analytics?.totals?.totalSales || 0}</div>
          </div>
          <div>
            <div className="stat-label">Orders</div>
            <div className="stat-value">{analytics?.totals?.totalOrders || 0}</div>
          </div>
        </div>
      </div>
      <div className="card">
        <h3>Inventory Health</h3>
        <p className="muted">Categories and products tracked.</p>
        <div className="stat-row">
          <div>
            <div className="stat-label">Categories</div>
            <div className="stat-value">{categories.length}</div>
          </div>
          <div>
            <div className="stat-label">Products</div>
            <div className="stat-value">{products.length}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;
