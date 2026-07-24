export const TOKEN_KEY = "whiteboard_user_token";

const configuredApiUrl =
  process.env.REACT_APP_API_BASE_URL ||
  process.env.REACT_APP_API_URL ||
  "https://canvasync-qbcp.onrender.com";

const configuredSocketUrl =
  process.env.REACT_APP_SOCKET_URL || configuredApiUrl.replace(/\/api\/?$/, "");

export const API_BASE_URL = configuredApiUrl.replace(/\/$/, "").endsWith("/api")
  ? configuredApiUrl.replace(/\/$/, "")
  : `${configuredApiUrl.replace(/\/$/, "")}/api`;
export const API_ROOT = API_BASE_URL.replace(/\/api$/, "");
export const SOCKET_URL = configuredSocketUrl.replace(/\/$/, "");

export const getAuthToken = () => localStorage.getItem(TOKEN_KEY);

export const getAuthHeaders = () => {
  const token = getAuthToken();

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const clearStoredAuth = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("canvas_id");
};

export const updateCanvas = async (canvasId, elements) => {
  try {
    const response = await fetch(`${API_BASE_URL}/canvas/update`, {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify({ canvasId, elements }),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to update canvas");
    }

    return data;
  } catch (error) {
    console.error("Error updating canvas:", error);
    throw error;
  }
};

export const fetchInitialCanvasElements = async (canvasId) => {
  try {
    const response = await fetch(`${API_BASE_URL}/canvas/load/${canvasId}`, {
      headers: getAuthHeaders(),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to fetch initial canvas elements");
    }

    return data.elements;
  } catch (error) {
    console.error("Error fetching initial canvas elements:", error);
    throw error;
  }
};
