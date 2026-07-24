import React, { useContext, useState } from "react";
import classes from "./index.module.css";

import cx from "classnames";
import {
  FaSlash,
  FaRegCircle,
  FaArrowRight,
  FaPaintBrush,
  FaEraser,
  FaUndoAlt,
  FaRedoAlt,
  FaFont,
  FaDownload,
  FaMousePointer,
  FaTimes,
  FaUserPlus,
  FaStickyNote,
} from "react-icons/fa";
import { LuRectangleHorizontal } from "react-icons/lu";
import { TOOL_ITEMS } from "../../constants";
import { API_BASE_URL, clearStoredAuth, getAuthHeaders } from "../../utils/api";
import boardContext from "../../store/board-context";

const Toolbar = () => {
  const {
    activeToolItem,
    canvasId,
    changeToolHandler,
    isUserLoggedIn,
    setCanvasId,
    setUserLoginStatus,
    undo,
    redo,
    addStickyNote,
  } =
    useContext(boardContext);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareEmail, setShareEmail] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [isSharing, setIsSharing] = useState(false);

  const handleDownloadClick = () => {
    const canvas = document.getElementById("canvas");
    const context = canvas.getContext("2d");
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);

    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    const data = canvas.toDataURL("image/jpeg", 0.9);
    const anchor = document.createElement("a");
    anchor.href = data;
    anchor.download = "board.jpg";
    anchor.click();

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.putImageData(imageData, 0, 0);
  };

  const selectedCanvasUrl = canvasId
    ? `${window.location.origin}/${canvasId}`
    : window.location.origin;

  const showShareMessage = (message) => {
    setShareMessage(message);
    window.setTimeout(() => setShareMessage(""), 5000);
  };

  const handleShareClick = () => {
    if (!isUserLoggedIn) {
      showShareMessage("Login to share a canvas.");
      setIsShareOpen(true);
      return;
    }

    setIsShareOpen(true);
  };

  const handleCopyLink = async () => {
    if (!canvasId) {
      showShareMessage("Create or select a canvas first.");
      return;
    }

    try {
      await navigator.clipboard.writeText(selectedCanvasUrl);
      showShareMessage("Canvas link copied");
    } catch (error) {
      showShareMessage("Could not copy the link.");
    }
  };

  const handleInviteSubmit = async (event) => {
    event.preventDefault();

    if (!canvasId) {
      showShareMessage("Create or select a canvas first.");
      return;
    }

    const email = shareEmail.trim();

    if (!email) {
      showShareMessage("Enter an email to share with.");
      return;
    }

    try {
      setIsSharing(true);

      const response = await fetch(`${API_BASE_URL}/canvas/share/${canvasId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (response.status === 401) {
        clearStoredAuth();
        setCanvasId("");
        setUserLoginStatus(false);
        throw new Error("Session expired. Please login again.");
      }

      if (!response.ok) {
        throw new Error(data.error || "Failed to share canvas");
      }

      setShareEmail("");
      showShareMessage(data.message || "Canvas shared");
    } catch (error) {
      showShareMessage(error.message);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <>
      <div className={classes.container}>
        <button
          type="button"
          title="Brush"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.BRUSH,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.BRUSH)}
        >
          <FaPaintBrush />
        </button>
        <button
          type="button"
          title="Line"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.LINE,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.LINE)}
        >
          <FaSlash />
        </button>
        <button
          type="button"
          title="Rectangle"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.RECTANGLE,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.RECTANGLE)}
        >
          <LuRectangleHorizontal />
        </button>
        <button
          type="button"
          title="Circle"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.CIRCLE,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.CIRCLE)}
        >
          <FaRegCircle />
        </button>
        <button
          type="button"
          title="Arrow"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.ARROW,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.ARROW)}
        >
          <FaArrowRight />
        </button>
        <button
          type="button"
          title="Eraser"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.ERASER,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.ERASER)}
        >
          <FaEraser />
        </button>
        <button
          type="button"
          title="Select"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.SELECT,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.SELECT)}
        >
          <FaMousePointer />
        </button>
        <button
          type="button"
          title="Text"
          className={cx(classes.toolItem, {
            [classes.active]: activeToolItem === TOOL_ITEMS.TEXT,
          })}
          onClick={() => changeToolHandler(TOOL_ITEMS.TEXT)}
        >
          <FaFont />
        </button>
        <button
          type="button"
          title="Add sticky note"
          className={classes.toolItem}
          onClick={() => addStickyNote("Sticky note")}
        >
          <FaStickyNote />
        </button>
        <button type="button" title="Undo" className={classes.toolItem} onClick={undo}>
          <FaUndoAlt />
        </button>
        <button type="button" title="Redo" className={classes.toolItem} onClick={redo}>
          <FaRedoAlt />
        </button>
        <button
          type="button"
          title="Download"
          className={classes.toolItem}
          onClick={handleDownloadClick}
        >
          <FaDownload />
        </button>
        <button
          type="button"
          title="Share"
          className={cx(classes.toolItem, classes.shareTool)}
          onClick={handleShareClick}
        >
          <FaUserPlus />
        </button>
      </div>

      {isShareOpen && (
        <div className={classes.shareOverlay} onMouseDown={() => setIsShareOpen(false)}>
          <section
            className={classes.shareDialog}
            aria-modal="true"
            role="dialog"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className={classes.shareHeader}>
              <div>
                <p>Collaboration</p>
                <h2>Share canvas</h2>
              </div>
              <button
                type="button"
                title="Close"
                className={classes.closeButton}
                onClick={() => setIsShareOpen(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form className={classes.shareForm} onSubmit={handleInviteSubmit}>
              <label htmlFor="collaborator-email">Invite by email</label>
              <div className={classes.shareInputRow}>
                <input
                  id="collaborator-email"
                  type="email"
                  placeholder="teammate@example.com"
                  value={shareEmail}
                  onChange={(event) => setShareEmail(event.target.value)}
                />
                <button type="submit" disabled={isSharing || !canvasId}>
                  {isSharing ? "Sharing..." : "Share"}
                </button>
              </div>
            </form>

            <div className={classes.linkRow}>
              <input readOnly value={selectedCanvasUrl} />
              <button type="button" onClick={handleCopyLink} disabled={!canvasId}>
                Copy link
              </button>
            </div>

            {shareMessage && <p className={classes.shareMessage}>{shareMessage}</p>}
          </section>
        </div>
      )}
    </>
  );
};

export default Toolbar;
