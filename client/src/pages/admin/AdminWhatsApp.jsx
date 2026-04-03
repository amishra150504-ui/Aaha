import React from "react";
import { useAdmin } from "./AdminContext.js";

function AdminWhatsApp() {
  const { whatsappNumber, setWhatsappNumber, updateWhatsapp } = useAdmin();

  return (
    <div className="card">
      <h3>WhatsApp Number</h3>
      <p className="muted">Change the order destination number anytime.</p>
      <div className="form-grid">
        <input
          className="input"
          placeholder="e.g. 911234567890"
          value={whatsappNumber}
          onChange={(e) => setWhatsappNumber(e.target.value)}
        />
        <button className="button" onClick={updateWhatsapp}>
          Update Number
        </button>
      </div>
    </div>
  );
}

export default AdminWhatsApp;
