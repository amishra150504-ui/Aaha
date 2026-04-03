import React from "react";
import { useAdmin } from "./AdminContext.js";

function AdminAnalytics() {
  const { analytics } = useAdmin();

  return (
    <div className="stack">
      <div className="grid-2">
        <div className="card">
          <h3>Total Sales</h3>
          <div className="stat-value">Rs {analytics?.totals?.totalSales || 0}</div>
          <div className="muted">Monthly</div>
        </div>
        <div className="card">
          <h3>Total Orders</h3>
          <div className="stat-value">{analytics?.totals?.totalOrders || 0}</div>
          <div className="muted">Monthly</div>
        </div>
      </div>

      <div className="card">
        <h3>Product Performance</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Quantity Sold</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            {(analytics?.products || []).map((item) => (
              <tr key={item.product_id || item.name}>
                <td>{item.name}</td>
                <td>{item.quantity}</td>
                <td>Rs {item.revenue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AdminAnalytics;
