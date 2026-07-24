import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaPlus,
  FaSearch,
  FaShareAlt,
  FaTrash,
} from "react-icons/fa";

import { API_BASE_URL, clearStoredAuth, getAuthHeaders } from "../../utils/api";
import styles from "./index.module.css";

const getCanvasTitle = (canvas, index, total) =>
  canvas.title || `Canvas ${total - index}`;

const getCanvasDate = (canvas) => {
  if (!canvas.createdAt) return "No date";

  return new Date(canvas.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const Canvases = () => {
  const [canvases, setCanvases] = useState([]);
  const [query, setQuery] = useState("");
  const [shareEmails, setShareEmails] = useState({});
  const [message, setMessage] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const navigate = useNavigate();

  const showMessage = (nextMessage) => {
    setMessage(nextMessage);
    window.setTimeout(() => setMessage(""), 5000);
  };

  const expireSession = useCallback(() => {
    clearStoredAuth();
    navigate("/login");
  }, [navigate]);

  const ensureAuthorized = useCallback(
    (response) => {
      if (response.status !== 401) return;

      expireSession();
      throw new Error("Session expired. Please login again.");
    },
    [expireSession]
  );

  const loadCanvases = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/canvas/list`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();

      ensureAuthorized(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to load canvases");
      }

      setCanvases(data || []);
    } catch (error) {
      showMessage(error.message);
    }
  }, [ensureAuthorized]);

  useEffect(() => {
    loadCanvases();
  }, [loadCanvases]);

  const filteredCanvases = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) return canvases;

    return canvases.filter((canvas, index) => {
      const title = getCanvasTitle(canvas, index, canvases.length);
      const searchable = [
        title,
        canvas.ownerEmail,
        canvas.role,
        ...(canvas.sharedWith || []).map((user) => user.email),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(normalizedQuery);
    });
  }, [canvases, query]);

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

      navigate(`/${data.canvasId}`);
    } catch (error) {
      showMessage(error.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleShareEmailChange = (canvasId, email) => {
    setShareEmails((currentEmails) => ({
      ...currentEmails,
      [canvasId]: email,
    }));
  };

  const handleShareCanvas = async (canvasId) => {
    const email = String(shareEmails[canvasId] || "").trim();

    if (!email) {
      showMessage("Enter an email address to share this canvas.");
      return;
    }

    try {
      setIsBusy(true);

      const response = await fetch(`${API_BASE_URL}/canvas/share/${canvasId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      ensureAuthorized(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to share canvas");
      }

      setShareEmails((currentEmails) => ({ ...currentEmails, [canvasId]: "" }));
      await loadCanvases();
      showMessage(data.message || "Canvas shared");
    } catch (error) {
      showMessage(error.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteCanvas = async (canvasId) => {
    if (!window.confirm("Delete this canvas?")) return;

    try {
      setIsBusy(true);

      const response = await fetch(`${API_BASE_URL}/canvas/delete/${canvasId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      const data = await response.json();

      ensureAuthorized(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete canvas");
      }

      setCanvases((currentCanvases) =>
        currentCanvases.filter((canvas) => canvas._id !== canvasId)
      );
      showMessage("Canvas deleted");
    } catch (error) {
      showMessage(error.message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <main className={styles.page}>
      <section className={styles.shell}>
        <header className={styles.header}>
          <div>
            <p>CanvaSync</p>
            <h1>All canvases</h1>
          </div>
          <div className={styles.headerActions}>
            <Link to="/" className={styles.secondaryAction}>
              Board
            </Link>
            <button
              className={styles.primaryAction}
              type="button"
              onClick={handleCreateCanvas}
              disabled={isBusy}
            >
              <FaPlus aria-hidden="true" />
              New
            </button>
          </div>
        </header>

        <div className={styles.searchRow}>
          <FaSearch aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, owner, shared user, or role"
            type="search"
          />
        </div>

        {message && <p className={styles.message}>{message}</p>}

        <div className={styles.canvasGrid}>
          {filteredCanvases.map((canvas, index) => {
            const isOwner = canvas.role === "owner";
            const sharedCount = canvas.sharedWith?.length || 0;

            return (
              <article className={styles.canvasCard} key={canvas._id}>
                <div className={styles.cardTop}>
                  <span className={isOwner ? styles.ownerBadge : styles.sharedBadge}>
                    {isOwner ? "Owner" : "Shared"}
                  </span>
                  <span>{getCanvasDate(canvas)}</span>
                </div>

                <h2>{getCanvasTitle(canvas, index, canvases.length)}</h2>
                <p>
                  {canvas.elements?.length || 0} elements
                  {canvas.ownerEmail ? ` - Owner: ${canvas.ownerEmail}` : ""}
                </p>

                <div className={styles.shareMeta}>
                  <span>{sharedCount} shared user{sharedCount === 1 ? "" : "s"}</span>
                  {sharedCount > 0 && (
                    <small>
                      {canvas.sharedWith
                        .map((user) => user.email)
                        .filter(Boolean)
                        .slice(0, 2)
                        .join(", ")}
                      {sharedCount > 2 ? "..." : ""}
                    </small>
                  )}
                </div>

                <div className={styles.shareRow}>
                  <input
                    type="email"
                    placeholder="Email to share"
                    value={shareEmails[canvas._id] || ""}
                    onChange={(event) =>
                      handleShareEmailChange(canvas._id, event.target.value)
                    }
                    disabled={!isOwner || isBusy}
                  />
                  <button
                    type="button"
                    title={isOwner ? "Share canvas" : "Only the owner can share"}
                    onClick={() => handleShareCanvas(canvas._id)}
                    disabled={!isOwner || isBusy}
                  >
                    <FaShareAlt aria-hidden="true" />
                  </button>
                </div>

                <div className={styles.cardActions}>
                  <button
                    className={styles.openButton}
                    type="button"
                    onClick={() => navigate(`/${canvas._id}`)}
                  >
                    <FaArrowRight aria-hidden="true" />
                    Open
                  </button>
                  <button
                    className={styles.deleteButton}
                    type="button"
                    title={isOwner ? "Delete canvas" : "Only the owner can delete"}
                    onClick={() => handleDeleteCanvas(canvas._id)}
                    disabled={!isOwner || isBusy}
                  >
                    <FaTrash aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {filteredCanvases.length === 0 && (
          <div className={styles.emptyState}>
            <h2>No canvases found</h2>
            <p>Create a new canvas or adjust your search.</p>
          </div>
        )}
      </section>
    </main>
  );
};

export default Canvases;
