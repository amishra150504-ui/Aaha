import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("aaha_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

async function apiFetch(path, options = {}) {
  const method = options.method || "GET";
  const data = options.body ? JSON.parse(options.body) : undefined;
  const res = await api.request({
    url: path,
    method,
    data
  });
  return res.data;
}

async function uploadImage(base64Data) {
  const res = await api.post("/api/upload", { data: base64Data });
  return res.data;
}

export { API_URL, apiFetch, uploadImage };
