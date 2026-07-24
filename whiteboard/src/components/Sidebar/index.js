import React, { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { API_BASE_URL, clearStoredAuth, getAuthHeaders } from "../../utils/api";
import boardContext from "../../store/board-context";
import "./index.min.css";

const getCanvasFallbackLabel = (canvas, index, total) => {
  const createdAt = canvas.createdAt ? new Date(canvas.createdAt) : null;
  const dateLabel = createdAt
    ? createdAt.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : "New";

  return `Canvas ${total - index} - ${dateLabel}`;
};

const Sidebar = () => {
  const [canvases, setCanvases] = useState([]);
  const [message, setMessage] = useState("");
  const [editingCanvasId, setEditingCanvasId] = useState("");
  const [editingTitle, setEditingTitle] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    canvasId,
    canvasStatus,
    elements,
    setCanvasId,
    isUserLoggedIn,
    setUserLoginStatus,
  } = useContext(boardContext);

  const showMessage = (nextMessage) => {
    setMessage(nextMessage);
    window.setTimeout(() => setMessage(""), 5000);
  };

  const expireSession = useCallback(() => {
    clearStoredAuth();
    setCanvases([]);
    setCanvasId("");
    setUserLoginStatus(false);
    navigate("/login");
  }, [navigate, setCanvasId, setUserLoginStatus]);

  const ensureAuthorized = useCallback(
    (response) => {
      if (response.status !== 401) return;

      expireSession();
      throw new Error("Session expired. Please login again.");
    },
    [expireSession]
  );

  const selectCanvas = useCallback(
    (nextCanvasId) => {
      setCanvasId(nextCanvasId);
      navigate(`/${nextCanvasId}`);
    },
    [navigate, setCanvasId]
  );

  const fetchCanvases = useCallback(async () => {
    if (!isUserLoggedIn) {
      setCanvases([]);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/canvas/list`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();

      ensureAuthorized(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch canvases");
      }

      setCanvases(data);

      if (!id && !canvasId && data.length > 0) {
        selectCanvas(data[0]._id);
      }
    } catch (error) {
      showMessage(error.message);
    }
  }, [canvasId, ensureAuthorized, id, isUserLoggedIn, selectCanvas]);

  useEffect(() => {
    if (id) {
      setCanvasId(id);
    }
  }, [id, setCanvasId]);

  useEffect(() => {
    fetchCanvases();
  }, [fetchCanvases]);

  const handleCreateCanvas = async () => {
    try {
      setIsBusy(true);

      const response = await fetch(`${API_BASE_URL}/canvas/create`, {
        method: "POST",
        headers: getAuthHeaders(),
      });
      const data = await response.json();

      ensureAuthorized(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to create canvas");
      }

      await fetchCanvases();
      selectCanvas(data.canvasId);
      showMessage("Canvas created");
    } catch (error) {
      showMessage(error.message);
    } finally {
      setIsBusy(false);
    }
  };

  const startRename = (canvas) => {
    setEditingCanvasId(canvas._id);
    setEditingTitle(canvas.title || "Untitled Canvas");
  };

  const cancelRename = () => {
    setEditingCanvasId("");
    setEditingTitle("");
  };

  const handleRenameCanvas = async (renamedCanvasId) => {
    const title = editingTitle.trim();

    if (!title) {
      showMessage("Canvas name cannot be empty.");
      return;
    }

    try {
      setIsBusy(true);

      const response = await fetch(
        `${API_BASE_URL}/canvas/rename/${renamedCanvasId}`,
        {
          method: "PUT",
          headers: getAuthHeaders(),
          body: JSON.stringify({ title }),
        }
      );
      const data = await response.json();

      ensureAuthorized(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to rename canvas");
      }

      setCanvases((currentCanvases) =>
        currentCanvases.map((canvas) =>
          canvas._id === renamedCanvasId ? { ...canvas, title } : canvas
        )
      );
      cancelRename();
      showMessage("Canvas renamed");
    } catch (error) {
      showMessage(error.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteCanvas = async (deletedCanvasId) => {
    const shouldDelete = window.confirm("Delete this canvas?");
    if (!shouldDelete) return;

    try {
      setIsBusy(true);

      const response = await fetch(
        `${API_BASE_URL}/canvas/delete/${deletedCanvasId}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );
      const data = await response.json();

      ensureAuthorized(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete canvas");
      }

      const remainingCanvases = canvases.filter(
        (canvas) => canvas._id !== deletedCanvasId
      );
      setCanvases(remainingCanvases);

      if (canvasId === deletedCanvasId) {
        if (remainingCanvases.length > 0) {
          selectCanvas(remainingCanvases[0]._id);
        } else {
          setCanvasId("");
          navigate("/");
        }
      }

      showMessage("Canvas deleted");
    } catch (error) {
      showMessage(error.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleLogout = () => {
    clearStoredAuth();
    setCanvases([]);
    setCanvasId("");
    setUserLoginStatus(false);
    navigate("/login");
  };

  if (!isUserLoggedIn) {
    return (
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="sidebar-logo" />
            <div>
              <h2>CanvaSync</h2>
              <p>Login to create and save boards.</p>
            </div>
          </div>
        </div>
        <button className="auth-button login-button" onClick={() => navigate("/login")}>
          Login
        </button>
      </aside>
    );
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <span className="sidebar-logo" />
          <div>
            <h2>CanvaSync</h2>
            <p>Canvases</p>
          </div>
        </div>
        <span>{canvasStatus || "Ready"}</span>
      </div>

      <button
        className="create-button"
        onClick={handleCreateCanvas}
        disabled={isBusy}
      >
        + New Canvas
      </button>

      <ul className="canvas-list">
        {canvases.map((canvas, index) => (
          <li
            key={canvas._id}
            className={`canvas-item ${
              canvas._id === canvasId ? "selected" : ""
            }`}
          >
            {editingCanvasId === canvas._id ? (
              <div className="rename-form">
                <input
                  value={editingTitle}
                  maxLength={80}
                  onChange={(event) => setEditingTitle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleRenameCanvas(canvas._id);
                    }
                    if (event.key === "Escape") {
                      cancelRename();
                    }
                  }}
                  autoFocus
                />
                <div className="rename-actions">
                  <button
                    type="button"
                    onClick={() => handleRenameCanvas(canvas._id)}
                    disabled={isBusy}
                  >
                    Save
                  </button>
                  <button type="button" onClick={cancelRename}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  className="canvas-name"
                  type="button"
                  onClick={() => selectCanvas(canvas._id)}
                >
                  <span>
                    {canvas.title ||
                      getCanvasFallbackLabel(canvas, index, canvases.length)}
                  </span>
                  <small>
                    {canvas._id === canvasId
                      ? elements.length
                      : canvas.elements?.length || 0}{" "}
                    elements
                  </small>
                </button>
                <div className="canvas-actions">
                  <button
                    className="rename-button"
                    type="button"
                    onClick={() => startRename(canvas)}
                    disabled={isBusy}
                  >
                    Rename
                  </button>
                  <button
                    className="delete-button"
                    type="button"
                    onClick={() => handleDeleteCanvas(canvas._id)}
                    disabled={isBusy}
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      {canvases.length === 0 && (
        <p className="empty-state">No canvases yet. Create one to start saving.</p>
      )}

      {message && <p className="sidebar-message">{message}</p>}

      <button className="auth-button profile-button" onClick={() => navigate("/profile")}>
        Profile
      </button>
      <button className="auth-button library-button" onClick={() => navigate("/canvases")}>
        All Canvases
      </button>
      <button className="auth-button logout-button" onClick={handleLogout}>
        Logout
      </button>
    </aside>
  );
};

export default Sidebar;
