import React, {
  useCallback,
  useReducer,
  useRef,
  useState,
  useEffect,
} from "react";

import {
  API_BASE_URL,
  TOKEN_KEY,
  clearStoredAuth,
  getAuthHeaders,
} from "../utils/api";
import { BOARD_ACTIONS, TOOL_ACTION_TYPES, TOOL_ITEMS } from "../constants";
import {
  createElement,
  getResizeHandleAtPoint,
  getSvgPathFromStroke,
  isPointInsideElement,
  isPointNearElement,
  moveElement,
  resizeElement,
} from "../utils/element";
import { createCanvasSocket } from "../utils/socket";
import boardContext from "./board-context";
import getStroke from "perfect-freehand";
import {
  generateDiagramElements,
  generateDiagramElementsFromSpec,
  generateStickyNoteElement,
} from "../utils/aiDiagram";

const initialBoardState = {
  activeToolItem: TOOL_ITEMS.BRUSH,
  toolActionType: TOOL_ACTION_TYPES.NONE,
  elements: [],
  history: [[]],
  index: 0,
  selectedElementId: null,
  selectionDrag: null,
  viewport: {
    x: 0,
    y: 0,
    zoom: 1,
  },
};

const findSelectableElement = (elements, clientX, clientY) => {
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];

    if (
      isPointInsideElement(element, clientX, clientY) ||
      isPointNearElement(element, clientX, clientY)
    ) {
      return element;
    }
  }

  return null;
};

const replaceElement = (elements, elementId, nextElement) =>
  elements.map((element) => (element.id === elementId ? nextElement : element));

const screenToWorld = ({ clientX, clientY }, viewport) => ({
  x: viewport.x + clientX / viewport.zoom,
  y: viewport.y + clientY / viewport.zoom,
});

const pushHistory = (state, elements) => {
  const newHistory = state.history.slice(0, state.index + 1);
  newHistory.push(elements);

  return {
    history: newHistory,
    index: state.index + 1,
  };
};

const boardReducer = (state, action) => {
  switch (action.type) {
    case BOARD_ACTIONS.CHANGE_TOOL:
      return {
        ...state,
        activeToolItem: action.payload.tool,
        toolActionType: TOOL_ACTION_TYPES.NONE,
      };

    case BOARD_ACTIONS.CHANGE_ACTION_TYPE:
      return {
        ...state,
        toolActionType: action.payload.actionType,
      };

    case BOARD_ACTIONS.DRAW_DOWN: {
      const { clientX, clientY, stroke, fill, size } = action.payload;
      const newElement = createElement(
        state.elements.length,
        clientX,
        clientY,
        clientX,
        clientY,
        { type: state.activeToolItem, stroke, fill, size }
      );

      return {
        ...state,
        toolActionType:
          state.activeToolItem === TOOL_ITEMS.TEXT
            ? TOOL_ACTION_TYPES.WRITING
            : TOOL_ACTION_TYPES.DRAWING,
        elements: [...state.elements, newElement],
      };
    }

    case BOARD_ACTIONS.DRAW_MOVE: {
      const { clientX, clientY } = action.payload;
      const newElements = [...state.elements];
      const index = state.elements.length - 1;
      const element = newElements[index];

      if (!element) return state;

      switch (element.type) {
        case TOOL_ITEMS.LINE:
        case TOOL_ITEMS.RECTANGLE:
        case TOOL_ITEMS.CIRCLE:
        case TOOL_ITEMS.ARROW: {
          const { x1, y1, stroke, fill, size } = element;
          newElements[index] = createElement(index, x1, y1, clientX, clientY, {
            type: state.activeToolItem,
            stroke,
            fill,
            size,
          });

          return {
            ...state,
            elements: newElements,
          };
        }

        case TOOL_ITEMS.BRUSH:
          newElements[index] = {
            ...element,
            points: [...element.points, { x: clientX, y: clientY }],
          };
          newElements[index].path = new Path2D(
            getSvgPathFromStroke(
              getStroke(newElements[index].points, { size: element.size || 3 })
            )
          );

          return {
            ...state,
            elements: newElements,
          };

        default:
          throw new Error("Type not recognized");
      }
    }

    case BOARD_ACTIONS.DRAW_UP: {
      const newHistory = state.history.slice(0, state.index + 1);
      newHistory.push([...state.elements]);

      return {
        ...state,
        history: newHistory,
        index: state.index + 1,
      };
    }

    case BOARD_ACTIONS.ERASE: {
      const { clientX, clientY } = action.payload;
      const newElements = state.elements.filter((element) => {
        return !isPointNearElement(element, clientX, clientY);
      });

      return {
        ...state,
        elements: newElements,
        ...pushHistory(state, newElements),
      };
    }

    case BOARD_ACTIONS.CHANGE_TEXT: {
      const index = state.elements.length - 1;
      const newElements = [...state.elements];

      if (!newElements[index]) return state;

      newElements[index] = {
        ...newElements[index],
        text: action.payload.text,
      };

      return {
        ...state,
        toolActionType: TOOL_ACTION_TYPES.NONE,
        elements: newElements,
        ...pushHistory(state, newElements),
      };
    }

    case BOARD_ACTIONS.SET_ELEMENTS: {
      const elements = action.payload.elements;

      return {
        ...state,
        elements,
        history: [elements],
        index: 0,
        toolActionType: TOOL_ACTION_TYPES.NONE,
        selectedElementId: null,
        selectionDrag: null,
      };
    }

    case BOARD_ACTIONS.UNDO:
      if (state.index <= 0) return state;

      return {
        ...state,
        elements: state.history[state.index - 1],
        index: state.index - 1,
      };

    case BOARD_ACTIONS.REDO:
      if (state.index >= state.history.length - 1) return state;

      return {
        ...state,
        elements: state.history[state.index + 1],
        index: state.index + 1,
      };

    case BOARD_ACTIONS.SELECT_ELEMENT:
      return {
        ...state,
        selectedElementId: action.payload.elementId,
        toolActionType: TOOL_ACTION_TYPES.NONE,
        selectionDrag: null,
      };

    case BOARD_ACTIONS.START_SELECTION_ACTION:
      return {
        ...state,
        selectedElementId: action.payload.elementId,
        selectionDrag: action.payload.selectionDrag,
        toolActionType: action.payload.selectionDrag.handle
          ? TOOL_ACTION_TYPES.RESIZING
          : TOOL_ACTION_TYPES.MOVING,
      };

    case BOARD_ACTIONS.MOVE_SELECTED_ELEMENT: {
      if (!state.selectionDrag || state.selectedElementId === null) return state;

      const { clientX, clientY } = action.payload;
      const deltaX = clientX - state.selectionDrag.lastX;
      const deltaY = clientY - state.selectionDrag.lastY;
      const selectedElement = state.elements.find(
        (element) => element.id === state.selectedElementId
      );

      if (!selectedElement) return state;

      return {
        ...state,
        elements: replaceElement(
          state.elements,
          state.selectedElementId,
          moveElement(selectedElement, deltaX, deltaY)
        ),
        selectionDrag: {
          ...state.selectionDrag,
          lastX: clientX,
          lastY: clientY,
        },
      };
    }

    case BOARD_ACTIONS.RESIZE_SELECTED_ELEMENT: {
      if (!state.selectionDrag?.handle || state.selectedElementId === null) return state;

      const selectedElement = state.elements.find(
        (element) => element.id === state.selectedElementId
      );

      if (!selectedElement) return state;

      return {
        ...state,
        elements: replaceElement(
          state.elements,
          state.selectedElementId,
          resizeElement(
            selectedElement,
            state.selectionDrag.handle,
            action.payload.clientX,
            action.payload.clientY
          )
        ),
      };
    }

    case BOARD_ACTIONS.END_SELECTION_ACTION:
      if (
        state.toolActionType !== TOOL_ACTION_TYPES.MOVING &&
        state.toolActionType !== TOOL_ACTION_TYPES.RESIZING
      ) {
        return {
          ...state,
          selectionDrag: null,
          toolActionType: TOOL_ACTION_TYPES.NONE,
        };
      }

      return {
        ...state,
        ...pushHistory(state, state.elements),
        selectionDrag: null,
        toolActionType: TOOL_ACTION_TYPES.NONE,
      };

    case BOARD_ACTIONS.DELETE_SELECTED_ELEMENT: {
      if (state.selectedElementId === null) return state;

      const nextElements = state.elements.filter(
        (element) => element.id !== state.selectedElementId
      );

      return {
        ...state,
        elements: nextElements,
        selectedElementId: null,
        selectionDrag: null,
        toolActionType: TOOL_ACTION_TYPES.NONE,
        ...pushHistory(state, nextElements),
      };
    }

    case BOARD_ACTIONS.PAN_VIEWPORT: {
      const { deltaX, deltaY } = action.payload;

      return {
        ...state,
        viewport: {
          ...state.viewport,
          x: state.viewport.x - deltaX / state.viewport.zoom,
          y: state.viewport.y - deltaY / state.viewport.zoom,
        },
      };
    }

    case BOARD_ACTIONS.ZOOM_VIEWPORT: {
      const { clientX, clientY, zoom } = action.payload;
      const nextZoom = Math.min(Math.max(zoom, 0.15), 5);
      const worldX = state.viewport.x + clientX / state.viewport.zoom;
      const worldY = state.viewport.y + clientY / state.viewport.zoom;

      return {
        ...state,
        viewport: {
          x: worldX - clientX / nextZoom,
          y: worldY - clientY / nextZoom,
          zoom: nextZoom,
        },
      };
    }

    case BOARD_ACTIONS.ADD_ELEMENTS: {
      const nextElements = [...state.elements, ...action.payload.elements];

      return {
        ...state,
        elements: nextElements,
        ...pushHistory(state, nextElements),
      };
    }

    case BOARD_ACTIONS.MOVE_ELEMENT: {
      const { id, deltaX, deltaY } = action.payload;

      return {
        ...state,
        elements: state.elements.map((element) =>
          element.id === id ? moveElement(element, deltaX, deltaY) : element
        ),
      };
    }

    case BOARD_ACTIONS.UPDATE_ELEMENT_TEXT: {
      const { id, text } = action.payload;
      const nextElements = state.elements.map((element) =>
        element.id === id ? { ...element, text } : element
      );

      return {
        ...state,
        elements: nextElements,
        ...pushHistory(state, nextElements),
      };
    }

    default:
      return state;
  }
};

const getStorableElements = (elements) =>
  elements.map(({ path, roughEle, ...element }) => element);

const getDrawableElement = (element) => {
  if (element.type === TOOL_ITEMS.BRUSH) {
    return {
      ...element,
      x1: element.x1 ?? element.points?.[0]?.x ?? 0,
      y1: element.y1 ?? element.points?.[0]?.y ?? 0,
      x2: element.x2 ?? element.points?.[element.points.length - 1]?.x ?? 0,
      y2: element.y2 ?? element.points?.[element.points.length - 1]?.y ?? 0,
      path: new Path2D(
        getSvgPathFromStroke(getStroke(element.points || [], { size: element.size || 3 }))
      ),
    };
  }

  if (element.type === TOOL_ITEMS.TEXT || element.type === TOOL_ITEMS.STICKY_NOTE) {
    return element;
  }

  return createElement(
    element.id,
    element.x1,
    element.y1,
    element.x2,
    element.y2,
    {
      type: element.type,
      stroke: element.stroke,
      fill: element.fill,
      size: element.size,
    }
  );
};

const BoardProvider = ({ children }) => {
  const [boardState, dispatchBoardAction] = useReducer(
    boardReducer,
    initialBoardState
  );
  const [isUserLoggedIn, setUserLoginStatus] = useState(
    Boolean(localStorage.getItem(TOKEN_KEY))
  );
  const [canvasId, setCanvasId] = useState("");
  const [canvasError, setCanvasError] = useState("");
  const [canvasStatus, setCanvasStatus] = useState("");
  const loadedCanvasIdRef = useRef("");
  const saveTimeoutRef = useRef(null);
  const skipNextSaveRef = useRef(false);
  const socketRef = useRef(null);
  const skipNextSocketEmitRef = useRef(false);

  const setElementsHandler = useCallback((elements) => {
    const drawableElements = (elements || []).map(getDrawableElement);
    skipNextSaveRef.current = true;
    skipNextSocketEmitRef.current = true;
    dispatchBoardAction({
      type: BOARD_ACTIONS.SET_ELEMENTS,
      payload: {
        elements: drawableElements,
      },
    });
  }, []);

  useEffect(() => {
    if (isUserLoggedIn && canvasId) return;

    loadedCanvasIdRef.current = "";
    setCanvasError("");
    setCanvasStatus("");
    setElementsHandler([]);
  }, [canvasId, isUserLoggedIn, setElementsHandler]);

  useEffect(() => {
    if (!canvasId || !isUserLoggedIn) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    const socket = createCanvasSocket();
    socketRef.current = socket;

    if (!socket) return;

    const handleConnect = () => {
      socket.emit("joinCanvas", { canvasId });
      setCanvasStatus("Connected");
    };

    const handleLoadCanvas = (elements) => {
      setElementsHandler(elements || []);
      loadedCanvasIdRef.current = canvasId;
      setCanvasStatus("Canvas loaded");
    };

    const handleRemoteUpdate = (elements) => {
      setElementsHandler(elements || []);
      setCanvasStatus("Live update received");
    };

    const handleUnauthorized = (payload) => {
      setCanvasError(payload?.message || "You are not authorized for this canvas.");
      clearStoredAuth();
      setUserLoginStatus(false);
      setCanvasId("");
    };

    const handleSocketError = (payload) => {
      setCanvasError(payload?.message || "Realtime connection failed.");
    };

    socket.on("connect", handleConnect);
    socket.on("loadCanvas", handleLoadCanvas);
    socket.on("receiveDrawingUpdate", handleRemoteUpdate);
    socket.on("unauthorized", handleUnauthorized);
    socket.on("error", handleSocketError);
    socket.on("connect_error", handleSocketError);

    return () => {
      socket.emit("leaveCanvas", { canvasId });
      socket.off("connect", handleConnect);
      socket.off("loadCanvas", handleLoadCanvas);
      socket.off("receiveDrawingUpdate", handleRemoteUpdate);
      socket.off("unauthorized", handleUnauthorized);
      socket.off("error", handleSocketError);
      socket.off("connect_error", handleSocketError);
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [canvasId, isUserLoggedIn, setElementsHandler]);

  useEffect(() => {
    if (!canvasId || !isUserLoggedIn) return;

    let isActive = true;

    const loadCanvas = async () => {
      try {
        loadedCanvasIdRef.current = "";
        setCanvasError("");
        setCanvasStatus("Loading canvas...");

        const response = await fetch(`${API_BASE_URL}/canvas/load/${canvasId}`, {
          headers: getAuthHeaders(),
        });
        const data = await response.json();

        if (response.status === 401) {
          clearStoredAuth();
          setUserLoginStatus(false);
          setCanvasId("");
          throw new Error("Session expired. Please login again.");
        }

        if (!response.ok) {
          throw new Error(data.error || "Failed to load canvas");
        }

        if (!isActive) return;

        setElementsHandler(data.elements || []);
        loadedCanvasIdRef.current = canvasId;
        setCanvasStatus("Canvas loaded");
      } catch (error) {
        if (!isActive) return;
        setCanvasError(error.message);
        setCanvasStatus("");
      }
    };

    loadCanvas();

    return () => {
      isActive = false;
    };
  }, [canvasId, isUserLoggedIn, setElementsHandler]);

  useEffect(() => {
    if (!canvasId || !isUserLoggedIn) return;
    if (loadedCanvasIdRef.current !== canvasId) return;

    if (skipNextSocketEmitRef.current) {
      skipNextSocketEmitRef.current = false;
      return;
    }

    socketRef.current?.emit("drawingUpdate", {
      canvasId,
      elements: getStorableElements(boardState.elements),
    });
  }, [boardState.elements, canvasId, isUserLoggedIn]);

  useEffect(() => {
    if (!canvasId || !isUserLoggedIn) return;
    if (loadedCanvasIdRef.current !== canvasId) return;

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    window.clearTimeout(saveTimeoutRef.current);
    setCanvasStatus("Saving...");

    saveTimeoutRef.current = window.setTimeout(async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/canvas/update`, {
          method: "PUT",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            canvasId,
            elements: getStorableElements(boardState.elements),
          }),
        });
        const data = await response.json();

        if (response.status === 401) {
          clearStoredAuth();
          setUserLoginStatus(false);
          setCanvasId("");
          throw new Error("Session expired. Please login again.");
        }

        if (!response.ok) {
          throw new Error(data.error || "Failed to save canvas");
        }

        setCanvasError("");
        setCanvasStatus("Saved");
      } catch (error) {
        setCanvasError(error.message);
        setCanvasStatus("");
      }
    }, 500);

    return () => window.clearTimeout(saveTimeoutRef.current);
  }, [boardState.elements, canvasId, isUserLoggedIn]);

  const changeToolHandler = (tool) => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.CHANGE_TOOL,
      payload: {
        tool,
      },
    });
  };

  const boardMouseDownHandler = (event, toolboxState) => {
    if (boardState.toolActionType === TOOL_ACTION_TYPES.WRITING) return;

    const { x: clientX, y: clientY } = screenToWorld(event, boardState.viewport);

    if (boardState.activeToolItem === TOOL_ITEMS.ERASER) {
      dispatchBoardAction({
        type: BOARD_ACTIONS.CHANGE_ACTION_TYPE,
        payload: {
          actionType: TOOL_ACTION_TYPES.ERASING,
        },
      });
      return;
    }

    if (boardState.activeToolItem === TOOL_ITEMS.SELECT) {
      const selectedElement = boardState.elements.find(
        (element) => element.id === boardState.selectedElementId
      );
      const resizeHandle = selectedElement
        ? getResizeHandleAtPoint(selectedElement, clientX, clientY)
        : null;
      const targetElement =
        selectedElement && resizeHandle
          ? selectedElement
          : findSelectableElement(boardState.elements, clientX, clientY);

      if (!targetElement) {
        dispatchBoardAction({
          type: BOARD_ACTIONS.SELECT_ELEMENT,
          payload: { elementId: null },
        });
        return;
      }

      dispatchBoardAction({
        type: BOARD_ACTIONS.START_SELECTION_ACTION,
        payload: {
          elementId: targetElement.id,
          selectionDrag: {
            lastX: clientX,
            lastY: clientY,
            handle: resizeHandle,
          },
        },
      });
      return;
    }

    dispatchBoardAction({
      type: BOARD_ACTIONS.DRAW_DOWN,
      payload: {
        clientX,
        clientY,
        stroke: toolboxState[boardState.activeToolItem]?.stroke,
        fill: toolboxState[boardState.activeToolItem]?.fill,
        size: toolboxState[boardState.activeToolItem]?.size,
      },
    });
  };

  const boardMouseMoveHandler = (event) => {
    if (boardState.toolActionType === TOOL_ACTION_TYPES.WRITING) return;

    const { x: clientX, y: clientY } = screenToWorld(event, boardState.viewport);

    if (boardState.toolActionType === TOOL_ACTION_TYPES.DRAWING) {
      dispatchBoardAction({
        type: BOARD_ACTIONS.DRAW_MOVE,
        payload: {
          clientX,
          clientY,
        },
      });
    } else if (boardState.toolActionType === TOOL_ACTION_TYPES.MOVING) {
      dispatchBoardAction({
        type: BOARD_ACTIONS.MOVE_SELECTED_ELEMENT,
        payload: {
          clientX,
          clientY,
        },
      });
    } else if (boardState.toolActionType === TOOL_ACTION_TYPES.RESIZING) {
      dispatchBoardAction({
        type: BOARD_ACTIONS.RESIZE_SELECTED_ELEMENT,
        payload: {
          clientX,
          clientY,
        },
      });
    } else if (boardState.toolActionType === TOOL_ACTION_TYPES.ERASING) {
      dispatchBoardAction({
        type: BOARD_ACTIONS.ERASE,
        payload: {
          clientX,
          clientY,
        },
      });
    }
  };

  const boardMouseUpHandler = () => {
    if (boardState.toolActionType === TOOL_ACTION_TYPES.WRITING) return;

    if (boardState.toolActionType === TOOL_ACTION_TYPES.DRAWING) {
      dispatchBoardAction({
        type: BOARD_ACTIONS.DRAW_UP,
      });
    }

    if (
      boardState.toolActionType === TOOL_ACTION_TYPES.MOVING ||
      boardState.toolActionType === TOOL_ACTION_TYPES.RESIZING
    ) {
      dispatchBoardAction({
        type: BOARD_ACTIONS.END_SELECTION_ACTION,
      });
      return;
    }

    dispatchBoardAction({
      type: BOARD_ACTIONS.CHANGE_ACTION_TYPE,
      payload: {
        actionType: TOOL_ACTION_TYPES.NONE,
      },
    });
  };

  const textAreaBlurHandler = (text) => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.CHANGE_TEXT,
      payload: {
        text,
      },
    });
  };

  const boardUndoHandler = useCallback(() => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.UNDO,
    });
  }, []);

  const boardRedoHandler = useCallback(() => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.REDO,
    });
  }, []);

  const selectToolHandler = useCallback(() => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.CHANGE_TOOL,
      payload: {
        tool: TOOL_ITEMS.SELECT,
      },
    });
  }, []);

  const deleteSelectedElementHandler = useCallback(() => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.DELETE_SELECTED_ELEMENT,
    });
  }, []);

  const nudgeSelectedElementHandler = useCallback((deltaX, deltaY) => {
    const selectedElement = boardState.elements.find(
      (element) => element.id === boardState.selectedElementId
    );

    if (!selectedElement) return;

    dispatchBoardAction({
      type: BOARD_ACTIONS.START_SELECTION_ACTION,
      payload: {
        elementId: selectedElement.id,
        selectionDrag: {
          lastX: 0,
          lastY: 0,
          handle: null,
        },
      },
    });
    dispatchBoardAction({
      type: BOARD_ACTIONS.MOVE_SELECTED_ELEMENT,
      payload: {
        clientX: deltaX,
        clientY: deltaY,
      },
    });
    dispatchBoardAction({
      type: BOARD_ACTIONS.END_SELECTION_ACTION,
    });
  }, [boardState.elements, boardState.selectedElementId]);

  const panViewportHandler = useCallback((deltaX, deltaY) => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.PAN_VIEWPORT,
      payload: { deltaX, deltaY },
    });
  }, []);

  const zoomViewportHandler = useCallback((clientX, clientY, zoom) => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.ZOOM_VIEWPORT,
      payload: { clientX, clientY, zoom },
    });
  }, []);

  const worldToScreenHandler = useCallback(
    (point) => ({
      x: (point.x - boardState.viewport.x) * boardState.viewport.zoom,
      y: (point.y - boardState.viewport.y) * boardState.viewport.zoom,
    }),
    [boardState.viewport]
  );

  const getNextElementId = useCallback(() => {
    const maxId = boardState.elements.reduce(
      (highestId, element) => Math.max(highestId, Number(element.id) || 0),
      -1
    );

    return maxId + 1;
  }, [boardState.elements]);

  const addStickyNoteHandler = useCallback(
    (text = "Sticky note") => {
      const note = generateStickyNoteElement(
        getNextElementId(),
        {
          x: boardState.viewport.x + 180,
          y: boardState.viewport.y + 180,
        },
        text
      );

      dispatchBoardAction({
        type: BOARD_ACTIONS.ADD_ELEMENTS,
        payload: { elements: [note] },
      });
    },
    [boardState.viewport, getNextElementId]
  );

  const generateDiagramHandler = useCallback(
    async (prompt) => {
      const origin = {
        x: boardState.viewport.x + 120,
        y: boardState.viewport.y + 140,
      };
      const startId = getNextElementId();
      let generatedElements = null;

      try {
        const response = await fetch(`${API_BASE_URL}/ai/diagram`, {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ prompt }),
        });
        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          generatedElements = generateDiagramElementsFromSpec(data, startId, origin);
        }
      } catch (error) {
        generatedElements = null;
      }

      if (!generatedElements) {
        generatedElements = generateDiagramElements(prompt, startId, origin);
      }

      dispatchBoardAction({
        type: BOARD_ACTIONS.ADD_ELEMENTS,
        payload: { elements: generatedElements },
      });
    },
    [boardState.viewport, getNextElementId]
  );

  const moveElementByIdHandler = useCallback((elementId, deltaX, deltaY) => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.MOVE_ELEMENT,
      payload: { id: elementId, deltaX, deltaY },
    });
  }, []);

  const updateElementTextHandler = useCallback((elementId, text) => {
    dispatchBoardAction({
      type: BOARD_ACTIONS.UPDATE_ELEMENT_TEXT,
      payload: { id: elementId, text },
    });
  }, []);

  const boardContextValue = {
    activeToolItem: boardState.activeToolItem,
    elements: boardState.elements,
    selectedElementId: boardState.selectedElementId,
    viewport: boardState.viewport,
    canvasId,
    canvasError,
    canvasStatus,
    toolActionType: boardState.toolActionType,
    changeToolHandler,
    setCanvasId,
    setElements: setElementsHandler,
    setHistory: setElementsHandler,
    boardMouseDownHandler,
    boardMouseMoveHandler,
    boardMouseUpHandler,
    textAreaBlurHandler,
    undo: boardUndoHandler,
    redo: boardRedoHandler,
    selectTool: selectToolHandler,
    deleteSelectedElement: deleteSelectedElementHandler,
    nudgeSelectedElement: nudgeSelectedElementHandler,
    panViewport: panViewportHandler,
    zoomViewport: zoomViewportHandler,
    worldToScreen: worldToScreenHandler,
    generateDiagram: generateDiagramHandler,
    addStickyNote: addStickyNoteHandler,
    moveElement: moveElementByIdHandler,
    updateElementText: updateElementTextHandler,
    isUserLoggedIn,
    setUserLoginStatus,
  };

  return (
    <boardContext.Provider value={boardContextValue}>
      {children}
    </boardContext.Provider>
  );
};

export default BoardProvider;
