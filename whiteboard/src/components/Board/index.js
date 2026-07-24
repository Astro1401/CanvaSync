import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import rough from "roughjs";
import boardContext from "../../store/board-context";
import { TOOL_ACTION_TYPES, TOOL_ITEMS } from "../../constants";
import toolboxContext from "../../store/toolbox-context";

import classes from "./index.module.css";

import {
  getElementBounds,
  getSvgPathFromStroke,
} from "../../utils/element";
import getStroke from "perfect-freehand";

const drawWrappedText = (context, text, x, y, maxWidth, lineHeight) => {
  const words = String(text || "").split(" ");
  let line = "";
  let offsetY = 0;

  words.forEach((word) => {
    const nextLine = line ? `${line} ${word}` : word;

    if (context.measureText(nextLine).width > maxWidth && line) {
      context.fillText(line, x, y + offsetY);
      line = word;
      offsetY += lineHeight;
    } else {
      line = nextLine;
    }
  });

  if (line) {
    context.fillText(line, x, y + offsetY);
  }
};

function Board() {
  const canvasRef = useRef();
  const textAreaRef = useRef();
  const stickyEditRef = useRef();
  const isPanningRef = useRef(false);
  const isSpacePressedRef = useRef(false);
  const draggingElementIdRef = useRef(null);
  const lastPanPointRef = useRef({ x: 0, y: 0 });
  const lastDragPointRef = useRef({ x: 0, y: 0 });
  const [editingElement, setEditingElement] = useState(null);
  const [editingText, setEditingText] = useState("");

  const {
    elements,
    selectedElementId,
    activeToolItem,
    viewport,
    toolActionType,
    boardMouseDownHandler,
    boardMouseMoveHandler,
    boardMouseUpHandler,
    textAreaBlurHandler,
    undo,
    redo,
    selectTool,
    deleteSelectedElement,
    nudgeSelectedElement,
    panViewport,
    zoomViewport,
    worldToScreen,
    moveElement,
    updateElementText,
  } = useContext(boardContext);
  const { toolboxState } = useContext(toolboxContext);

  useLayoutEffect(() => {
    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      const target = event.target;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (isTyping) return;

      if (event.code === "Space") {
        event.preventDefault();
        isSpacePressedRef.current = true;
      } else if (event.ctrlKey && event.key === "z") {
        event.preventDefault();
        undo();
      } else if (event.ctrlKey && event.key === "y") {
        event.preventDefault();
        redo();
      } else if (event.ctrlKey && event.code === "Space") {
        event.preventDefault();
        selectTool();
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelectedElement();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        nudgeSelectedElement(0, event.shiftKey ? -10 : -1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        nudgeSelectedElement(0, event.shiftKey ? 10 : 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        nudgeSelectedElement(event.shiftKey ? -10 : -1, 0);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        nudgeSelectedElement(event.shiftKey ? 10 : 1, 0);
      }
    }

    function handleKeyUp(event) {
      if (event.code === "Space") {
        isSpacePressedRef.current = false;
        isPanningRef.current = false;
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("keyup", handleKeyUp);
    };
  }, [undo, redo, selectTool, deleteSelectedElement, nudgeSelectedElement]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.setTransform(
      viewport.zoom,
      0,
      0,
      viewport.zoom,
      -viewport.x * viewport.zoom,
      -viewport.y * viewport.zoom
    );

    const roughCanvas = rough.canvas(canvas);

    elements.forEach((element) => {
      context.save();

      switch (element.type) {
        case TOOL_ITEMS.LINE:
        case TOOL_ITEMS.RECTANGLE:
        case TOOL_ITEMS.CIRCLE:
        case TOOL_ITEMS.ARROW:
          roughCanvas.draw(element.roughEle);
          break;
        case TOOL_ITEMS.BRUSH: {
          context.fillStyle = element.stroke;
          const path = new Path2D(
            getSvgPathFromStroke(getStroke(element.points || [], { size: element.size || 3 }))
          );
          context.fill(path);
          break;
        }
        case TOOL_ITEMS.TEXT:
          context.textBaseline = "top";
          context.font = `${element.size}px Caveat`;
          context.fillStyle = element.stroke;
          context.fillText(element.text, element.x1, element.y1);
          break;
        case TOOL_ITEMS.STICKY_NOTE: {
          const width = element.x2 - element.x1;
          const height = element.y2 - element.y1;
          context.fillStyle = element.fill || "#fde68a";
          context.strokeStyle = element.stroke || "#b45309";
          context.lineWidth = element.size || 2;
          context.shadowColor = "rgba(15, 23, 42, 0.14)";
          context.shadowBlur = 18;
          context.shadowOffsetY = 8;
          context.beginPath();
          context.roundRect(element.x1, element.y1, width, height, 14);
          context.fill();
          context.shadowColor = "transparent";
          context.stroke();
          context.fillStyle = "#172033";
          context.font = "24px Caveat";
          context.textBaseline = "top";
          drawWrappedText(
            context,
            element.text,
            Math.min(element.x1, element.x2) + 18,
            Math.min(element.y1, element.y2) + 18,
            Math.abs(width) - 36,
            28
          );
          break;
        }
        default:
          break;
      }

      context.restore();
    });

    const selectedElement = elements.find(
      (element) => element.id === selectedElementId
    );

    if (selectedElement) {
      const { minX, minY, maxX, maxY } = getElementBounds(selectedElement);
      const handleSize = 8;
      const handles = [
        [minX, minY],
        [maxX, minY],
        [minX, maxY],
        [maxX, maxY],
      ];

      context.save();
      context.setLineDash([6, 4]);
      context.strokeStyle = "#2563eb";
      context.lineWidth = 1.5;
      context.strokeRect(minX - 6, minY - 6, maxX - minX + 12, maxY - minY + 12);
      context.setLineDash([]);
      context.fillStyle = "#ffffff";
      context.strokeStyle = "#1d4ed8";
      handles.forEach(([x, y]) => {
        context.fillRect(
          x - handleSize / 2,
          y - handleSize / 2,
          handleSize,
          handleSize
        );
        context.strokeRect(
          x - handleSize / 2,
          y - handleSize / 2,
          handleSize,
          handleSize
        );
      });
      context.restore();
    }

    context.restore();
  }, [elements, selectedElementId, viewport]);


  useEffect(() => {
    const textarea = textAreaRef.current;
    if (toolActionType === TOOL_ACTION_TYPES.WRITING) {
      setTimeout(() => {
        textarea.focus();
      }, 0);
    }
  }, [toolActionType]);

  useEffect(() => {
    if (editingElement) {
      setTimeout(() => stickyEditRef.current?.focus(), 0);
    }
  }, [editingElement]);

  const getWorldPoint = (event) => ({
    x: viewport.x + event.clientX / viewport.zoom,
    y: viewport.y + event.clientY / viewport.zoom,
  });

  const findEditableElementAtPoint = (worldPoint) =>
    [...elements].reverse().find((element) => {
      if (element.type === TOOL_ITEMS.STICKY_NOTE) {
        return (
          worldPoint.x >= Math.min(element.x1, element.x2) &&
          worldPoint.x <= Math.max(element.x1, element.x2) &&
          worldPoint.y >= Math.min(element.y1, element.y2) &&
          worldPoint.y <= Math.max(element.y1, element.y2)
        );
      }

      if (element.type === TOOL_ITEMS.TEXT && element.text) {
        const width = Math.max(String(element.text).length * (element.size || 24) * 0.55, 48);
        const height = (element.size || 24) * 1.4;

        return (
          worldPoint.x >= element.x1 &&
          worldPoint.x <= element.x1 + width &&
          worldPoint.y >= element.y1 &&
          worldPoint.y <= element.y1 + height
        );
      }

      return false;
    });

  const handlePointerDown = (event) => {
    if (editingElement) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);

    if (event.button === 1 || isSpacePressedRef.current) {
      event.preventDefault();
      isPanningRef.current = true;
      lastPanPointRef.current = { x: event.clientX, y: event.clientY };
      return;
    }

    if (![TOOL_ITEMS.TEXT, TOOL_ITEMS.ERASER, TOOL_ITEMS.SELECT].includes(activeToolItem)) {
      const editableElement = findEditableElementAtPoint(getWorldPoint(event));

      if (editableElement) {
        draggingElementIdRef.current = editableElement.id;
        lastDragPointRef.current = getWorldPoint(event);
        return;
      }
    }

    boardMouseDownHandler(event, toolboxState);
  };

  const handlePointerMove = (event) => {
    if (draggingElementIdRef.current !== null) {
      const worldPoint = getWorldPoint(event);
      moveElement(
        draggingElementIdRef.current,
        worldPoint.x - lastDragPointRef.current.x,
        worldPoint.y - lastDragPointRef.current.y
      );
      lastDragPointRef.current = worldPoint;
      return;
    }

    if (isPanningRef.current) {
      panViewport(
        event.clientX - lastPanPointRef.current.x,
        event.clientY - lastPanPointRef.current.y
      );
      lastPanPointRef.current = { x: event.clientX, y: event.clientY };
      return;
    }

    boardMouseMoveHandler(event);
  };

  const handlePointerUp = (event) => {
    event.currentTarget.releasePointerCapture?.(event.pointerId);

    if (draggingElementIdRef.current !== null) {
      draggingElementIdRef.current = null;
      return;
    }

    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }

    boardMouseUpHandler();
  };

  const handleDoubleClick = (event) => {
    const element = findEditableElementAtPoint(getWorldPoint(event));

    if (!element) return;

    event.preventDefault();
    setEditingElement(element);
    setEditingText(element.text || "");
  };

  const finishEditingElement = (shouldSave = true) => {
    if (editingElement && shouldSave) {
      updateElementText(editingElement.id, editingText);
    }

    setEditingElement(null);
    setEditingText("");
  };

  const handleWheel = (event) => {
    event.preventDefault();
    const zoomFactor = event.deltaY < 0 ? 1.1 : 0.9;
    zoomViewport(event.clientX, event.clientY, viewport.zoom * zoomFactor);
  };

  const currentTextElement = elements[elements.length - 1];
  const textScreenPoint = currentTextElement
    ? worldToScreen({ x: currentTextElement.x1, y: currentTextElement.y1 })
    : { x: 0, y: 0 };
  const editingScreenPoint = editingElement
    ? worldToScreen({
        x: Math.min(editingElement.x1, editingElement.x2),
        y: Math.min(editingElement.y1, editingElement.y2),
      })
    : { x: 0, y: 0 };
  const editingWidth = editingElement
    ? Math.max(Math.abs(editingElement.x2 - editingElement.x1) * viewport.zoom, 120)
    : 0;
  const editingHeight = editingElement
    ? Math.max(Math.abs(editingElement.y2 - editingElement.y1) * viewport.zoom, 80)
    : 0;

  return (
    <>
      {toolActionType === TOOL_ACTION_TYPES.WRITING && (
        <textarea
          type="text"
          ref={textAreaRef}
          className={classes.textElementBox}
          style={{
            top: textScreenPoint.y,
            left: textScreenPoint.x,
            fontSize: `${(currentTextElement?.size || 24) * viewport.zoom}px`,
            color: currentTextElement?.stroke,
          }}
          onBlur={(event) => textAreaBlurHandler(event.target.value)}
          placeholder="Type here"
        />
      )}
      {editingElement && (
        <textarea
          ref={stickyEditRef}
          className={classes.stickyEditBox}
          value={editingText}
          style={{
            top: editingScreenPoint.y,
            left: editingScreenPoint.x,
            width: editingWidth,
            height: editingHeight,
            fontSize: `${Math.max(18 * viewport.zoom, 14)}px`,
          }}
          onChange={(event) => setEditingText(event.target.value)}
          onBlur={() => finishEditingElement(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              finishEditingElement(false);
            }

            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              finishEditingElement(true);
            }
          }}
        />
      )}
      <canvas
        ref={canvasRef}
        id="canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onContextMenu={(event) => event.preventDefault()}
      />
    </>
  );
}

export default Board;
