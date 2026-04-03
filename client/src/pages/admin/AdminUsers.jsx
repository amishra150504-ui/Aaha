import React from "react";
import { useAdmin } from "./AdminContext.js";

function AdminUsers() {
  const { newUser, setNewUser, createUser } = useAdmin();

  return (
    <div className="card">
      <h3>User Management</h3>
      <div className="form-grid">
        <select
          className="input"
          value={newUser.role}
          onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
        >
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>
        <input
          className="input"
          placeholder="Username"
          value={newUser.username}
          onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
        />
        <input
          className="input"
          placeholder="Name"
          value={newUser.name}
          onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
        />
        <input
          className="input"
          placeholder="Password"
          type="password"
          value={newUser.password}
          onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
        />
        <div className="checkbox-grid">
          {Object.entries(newUser.permissions).map(([key, value]) => (
            <label key={key} className="checkbox">
              <input
                type="checkbox"
                checked={value}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    permissions: { ...newUser.permissions, [key]: e.target.checked }
                  })
                }
              />
              {key.replace(/_/g, " ")}
            </label>
          ))}
        </div>
        <button className="button" onClick={createUser}>
          Save User
        </button>
      </div>
    </div>
  );
}

export default AdminUsers;
