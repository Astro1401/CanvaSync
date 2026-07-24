import { ARROW_LENGTH, TOOL_ITEMS } from "../constants";
import getStroke from "perfect-freehand";

import rough from "roughjs";
import { getArrowHeadsCoordinates, isPointCloseToLine } from "./math";

const gen = rough.generator();

export const createElement = (
  id,
  x1,
  y1,
  x2,
  y2,
  { type, stroke, fill, size }
) => {
  const element = {
    id,
    x1,
    y1,
    x2,
    y2,
    type,
    fill,
    stroke,
    size,
  };
  let options = {
    seed: id + 1, // id can't be zero
    fillStyle: "solid",
  };
  if (stroke) {
    options.stroke = stroke;
  }
  if (fill) {
    options.fill = fill;
  }
  if (size) {
    options.strokeWidth = size;
  }
  switch (type) {
    case TOOL_ITEMS.BRUSH: {
      const brushElement = {
        id,
        x1,
        y1,
        x2,
        y2,
        points: [{ x: x1, y: y1 }],
        path: new Path2D(
          getSvgPathFromStroke(getStroke([{ x: x1, y: y1 }], { size: size || 3 }))
        ),
        type,
        stroke,
        size,
      };
      return brushElement;
    }
    case TOOL_ITEMS.LINE:
      element.roughEle = gen.line(x1, y1, x2, y2, options);
      return element;
    case TOOL_ITEMS.RECTANGLE:
      element.roughEle = gen.rectangle(x1, y1, x2 - x1, y2 - y1, options);
      return element;
    case TOOL_ITEMS.CIRCLE:
      const cx = (x1 + x2) / 2,
        cy = (y1 + y2) / 2;
      const width = x2 - x1,
        height = y2 - y1;
      element.roughEle = gen.ellipse(cx, cy, width, height, options);
      return element;
    case TOOL_ITEMS.ARROW:
      const { x3, y3, x4, y4 } = getArrowHeadsCoordinates(
        x1,
        y1,
        x2,
        y2,
        ARROW_LENGTH
      );
      const points = [
        [x1, y1],
        [x2, y2],
        [x3, y3],
        [x2, y2],
        [x4, y4],
      ];
      element.roughEle = gen.linearPath(points, options);
      return element;
    case TOOL_ITEMS.TEXT:
      element.text = "";
      return element;
    case TOOL_ITEMS.STICKY_NOTE:
      element.text = "Sticky note";
      return element;
    default:
      throw new Error("Type not recognized");
  }
};

export const isPointNearElement = (element, pointX, pointY) => {
  const { x1, y1, x2, y2, type } = element;
  const context = document.getElementById("canvas").getContext("2d");
  switch (type) {
    case TOOL_ITEMS.LINE:
    case TOOL_ITEMS.ARROW:
      return isPointCloseToLine(x1, y1, x2, y2, pointX, pointY);
    case TOOL_ITEMS.RECTANGLE:
    case TOOL_ITEMS.CIRCLE:
      return (
        isPointCloseToLine(x1, y1, x2, y1, pointX, pointY) ||
        isPointCloseToLine(x2, y1, x2, y2, pointX, pointY) ||
        isPointCloseToLine(x2, y2, x1, y2, pointX, pointY) ||
        isPointCloseToLine(x1, y2, x1, y1, pointX, pointY)
      );
    case TOOL_ITEMS.BRUSH:
      return context.isPointInPath(element.path, pointX, pointY);
    case TOOL_ITEMS.TEXT:
      context.save();
      context.font = `${element.size}px Caveat`;
      context.fillStyle = element.stroke;
      const textWidth = context.measureText(element.text).width;
      const textHeight = parseInt(element.size);
      context.restore();
      return (
        isPointCloseToLine(x1, y1, x1 + textWidth, y1, pointX, pointY) ||
        isPointCloseToLine(
          x1 + textWidth,
          y1,
          x1 + textWidth,
          y1 + textHeight,
          pointX,
          pointY
        ) ||
        isPointCloseToLine(
          x1 + textWidth,
          y1 + textHeight,
          x1,
          y1 + textHeight,
          pointX,
          pointY
        ) ||
        isPointCloseToLine(x1, y1 + textHeight, x1, y1, pointX, pointY)
      );
    case TOOL_ITEMS.STICKY_NOTE:
      return isPointInsideElement(element, pointX, pointY);
    default:
      throw new Error("Type not recognized");
  }
};

export const getElementBounds = (element) => {
  if (element.type === TOOL_ITEMS.BRUSH) {
    const points = element.points || [];

    if (!points.length) {
      return { minX: element.x1 || 0, minY: element.y1 || 0, maxX: element.x1 || 0, maxY: element.y1 || 0 };
    }

    return {
      minX: Math.min(...points.map((point) => point.x)),
      minY: Math.min(...points.map((point) => point.y)),
      maxX: Math.max(...points.map((point) => point.x)),
      maxY: Math.max(...points.map((point) => point.y)),
    };
  }

  if (element.type === TOOL_ITEMS.TEXT) {
    const context = document.getElementById("canvas")?.getContext("2d");
    const fontSize = parseInt(element.size || 24);
    let textWidth = String(element.text || "").length * fontSize * 0.55;

    if (context) {
      context.save();
      context.font = `${fontSize}px Caveat`;
      textWidth = context.measureText(element.text || "").width;
      context.restore();
    }

    return {
      minX: element.x1,
      minY: element.y1,
      maxX: element.x1 + Math.max(textWidth, fontSize),
      maxY: element.y1 + fontSize,
    };
  }

  if (element.type === TOOL_ITEMS.STICKY_NOTE) {
    return {
      minX: Math.min(element.x1, element.x2),
      minY: Math.min(element.y1, element.y2),
      maxX: Math.max(element.x1, element.x2),
      maxY: Math.max(element.y1, element.y2),
    };
  }

  return {
    minX: Math.min(element.x1, element.x2),
    minY: Math.min(element.y1, element.y2),
    maxX: Math.max(element.x1, element.x2),
    maxY: Math.max(element.y1, element.y2),
  };
};

export const isPointInsideElement = (element, pointX, pointY) => {
  const { minX, minY, maxX, maxY } = getElementBounds(element);
  const padding = 8;

  return (
    pointX >= minX - padding &&
    pointX <= maxX + padding &&
    pointY >= minY - padding &&
    pointY <= maxY + padding
  );
};

export const getResizeHandleAtPoint = (element, pointX, pointY) => {
  const { minX, minY, maxX, maxY } = getElementBounds(element);
  const handles = [
    { name: "nw", x: minX, y: minY },
    { name: "ne", x: maxX, y: minY },
    { name: "sw", x: minX, y: maxY },
    { name: "se", x: maxX, y: maxY },
  ];

  return handles.find(
    (handle) => Math.abs(pointX - handle.x) <= 8 && Math.abs(pointY - handle.y) <= 8
  )?.name;
};

export const moveElement = (element, deltaX, deltaY) => {
  if (element.type === TOOL_ITEMS.BRUSH) {
    const points = (element.points || []).map((point) => ({
      x: point.x + deltaX,
      y: point.y + deltaY,
    }));

    return {
      ...element,
      points,
      path: new Path2D(getSvgPathFromStroke(getStroke(points))),
    };
  }

  return {
    ...element,
    x1: element.x1 + deltaX,
    y1: element.y1 + deltaY,
    x2: element.x2 !== undefined ? element.x2 + deltaX : element.x2,
    y2: element.y2 !== undefined ? element.y2 + deltaY : element.y2,
    roughEle:
      element.type !== TOOL_ITEMS.TEXT && element.type !== TOOL_ITEMS.STICKY_NOTE
        ? createElement(element.id, element.x1 + deltaX, element.y1 + deltaY, element.x2 + deltaX, element.y2 + deltaY, element).roughEle
        : element.roughEle,
  };
};

export const resizeElement = (element, handle, pointX, pointY) => {
  const bounds = getElementBounds(element);
  const nextBounds = { ...bounds };

  if (handle.includes("n")) nextBounds.minY = pointY;
  if (handle.includes("s")) nextBounds.maxY = pointY;
  if (handle.includes("w")) nextBounds.minX = pointX;
  if (handle.includes("e")) nextBounds.maxX = pointX;

  const minWidth = 6;
  const minHeight = 6;
  if (nextBounds.maxX - nextBounds.minX < minWidth) {
    nextBounds.maxX = nextBounds.minX + minWidth;
  }
  if (nextBounds.maxY - nextBounds.minY < minHeight) {
    nextBounds.maxY = nextBounds.minY + minHeight;
  }

  if (element.type === TOOL_ITEMS.BRUSH) {
    const width = bounds.maxX - bounds.minX || 1;
    const height = bounds.maxY - bounds.minY || 1;
    const nextWidth = nextBounds.maxX - nextBounds.minX;
    const nextHeight = nextBounds.maxY - nextBounds.minY;
    const points = (element.points || []).map((point) => ({
      x: nextBounds.minX + ((point.x - bounds.minX) / width) * nextWidth,
      y: nextBounds.minY + ((point.y - bounds.minY) / height) * nextHeight,
    }));

    return {
      ...element,
      points,
      path: new Path2D(getSvgPathFromStroke(getStroke(points))),
    };
  }

  if (element.type === TOOL_ITEMS.TEXT) {
    return {
      ...element,
      x1: nextBounds.minX,
      y1: nextBounds.minY,
      size: Math.max(8, Math.round(nextBounds.maxY - nextBounds.minY)),
    };
  }

  if (element.type === TOOL_ITEMS.STICKY_NOTE) {
    return {
      ...element,
      x1: nextBounds.minX,
      y1: nextBounds.minY,
      x2: nextBounds.maxX,
      y2: nextBounds.maxY,
    };
  }

  return createElement(
    element.id,
    nextBounds.minX,
    nextBounds.minY,
    nextBounds.maxX,
    nextBounds.maxY,
    element
  );
};

export const getSvgPathFromStroke = (stroke) => {
  if (!stroke.length) return "";

  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"]
  );

  d.push("Z");
  return d.join(" ");
};
