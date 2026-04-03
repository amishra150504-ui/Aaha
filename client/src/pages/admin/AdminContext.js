import { createContext, useContext } from "react";

const AdminContext = createContext(null);

function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within AdminContext.Provider");
  return ctx;
}

export { AdminContext, useAdmin };
