import { TOOL_ITEMS } from "../constants";
import { createElement } from "./element";

const createText = (id, x, y, text, size = 24, stroke = "#172033") => ({
  id,
  x1: x,
  y1: y,
  x2: x,
  y2: y,
  type: TOOL_ITEMS.TEXT,
  stroke,
  fill: null,
  size,
  text,
});

const createSticky = (id, x, y, text = "Sticky note") => ({
  id,
  x1: x,
  y1: y,
  x2: x + 220,
  y2: y + 140,
  type: TOOL_ITEMS.STICKY_NOTE,
  stroke: "#b45309",
  fill: "#fde68a",
  size: 2,
  text,
});

const createNode = (id, x, y, label, fill = "#e0f2fe") => {
  const box = createElement(id, x, y, x + 210, y + 86, {
    type: TOOL_ITEMS.RECTANGLE,
    stroke: "#2563eb",
    fill,
    size: 2,
  });
  const text = createText(id + 1, x + 24, y + 27, label, 24);
  return [box, text];
};

const createArrow = (id, x1, y1, x2, y2) =>
  createElement(id, x1, y1, x2, y2, {
    type: TOOL_ITEMS.ARROW,
    stroke: "#2563eb",
    fill: null,
    size: 2,
  });

const chooseDiagram = (prompt) => {
  const normalized = prompt.toLowerCase();

  if (normalized.includes("url") || normalized.includes("shortener")) {
    return [
      "Client request",
      "Validate URL",
      "Create short code",
      "Store mapping",
      "Redirect lookup",
      "Track analytics",
    ];
  }

  if (normalized.includes("chat") || normalized.includes("message")) {
    return [
      "Open chat",
      "Authenticate",
      "Send message",
      "Realtime delivery",
      "Persist history",
      "Notify recipient",
    ];
  }

  if (
    normalized.includes("food") ||
    normalized.includes("delivery") ||
    normalized.includes("restaurant")
  ) {
    return [
      "Browse restaurants",
      "Add items",
      "Place order",
      "Restaurant accepts",
      "Driver pickup",
      "Deliver order",
    ];
  }

  if (normalized.includes("shop") || normalized.includes("ecommerce")) {
    return [
      "Browse products",
      "Add to cart",
      "Checkout",
      "Payment",
      "Pack order",
      "Deliver order",
    ];
  }

  if (normalized.includes("hospital") || normalized.includes("clinic")) {
    return [
      "Patient arrives",
      "Register",
      "Triage",
      "Doctor consult",
      "Lab or pharmacy",
      "Discharge",
    ];
  }

  return [
    "Start",
    "Choose option",
    "Submit request",
    "Process request",
    "Confirm result",
    "Finish",
  ];
};

export const generateStickyNoteElement = (id, origin, text) =>
  createSticky(id, origin.x, origin.y, text || "Sticky note");

export const generateDiagramElements = (prompt, startId, origin) => {
  const labels = chooseDiagram(prompt);
  const positions = [
    { x: origin.x, y: origin.y },
    { x: origin.x + 310, y: origin.y },
    { x: origin.x + 620, y: origin.y },
    { x: origin.x + 310, y: origin.y + 170 },
    { x: origin.x + 620, y: origin.y + 170 },
    { x: origin.x + 930, y: origin.y + 85 },
  ];
  const elements = [
    createText(startId, origin.x, origin.y - 70, `AI diagram: ${prompt}`, 30, "#0f766e"),
  ];
  let id = startId + 1;

  labels.forEach((label, index) => {
    elements.push(...createNode(id, positions[index].x, positions[index].y, label));
    id += 2;
  });

  [
    [0, 1],
    [1, 2],
    [1, 3],
    [2, 4],
    [3, 4],
    [4, 5],
  ].forEach(([from, to]) => {
    const source = positions[from];
    const target = positions[to];
    elements.push(createArrow(id, source.x + 210, source.y + 43, target.x, target.y + 43));
    id += 1;
  });

  elements.push(
    createSticky(id, origin.x, origin.y + 330, "Review scale, failure paths, and ownership.")
  );

  return elements;
};

export const generateDiagramElementsFromSpec = (diagram, startId, origin) => {
  const fallbackNodes = chooseDiagram(diagram?.title || "workflow").map((label, index) => ({
    id: `node-${index + 1}`,
    label,
  }));
  const nodes =
    Array.isArray(diagram?.nodes) && diagram.nodes.length > 0
      ? diagram.nodes.slice(0, 8)
      : fallbackNodes;
  const columns = Math.min(4, Math.max(2, Math.ceil(nodes.length / 2)));
  const positions = {};
  const elements = [
    createText(startId, origin.x, origin.y - 70, diagram?.title || "AI generated diagram", 30),
  ];
  let id = startId + 1;

  nodes.forEach((node, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const x = origin.x + column * 300;
    const y = origin.y + row * 175;
    positions[node.id] = { x, y };
    elements.push(...createNode(id, x, y, node.label || node.id));
    id += 2;
  });

  (Array.isArray(diagram?.connections) ? diagram.connections : []).forEach(
    (connection) => {
      const source = positions[connection.from];
      const target = positions[connection.to];
      if (!source || !target) return;

      elements.push(createArrow(id, source.x + 210, source.y + 43, target.x, target.y + 43));
      id += 1;

      if (connection.label) {
        elements.push(
          createText(
            id,
            (source.x + target.x) / 2 + 80,
            (source.y + target.y) / 2 + 8,
            connection.label,
            18,
            "#475569"
          )
        );
        id += 1;
      }
    }
  );

  const notes =
    Array.isArray(diagram?.notes) && diagram.notes.length > 0
      ? diagram.notes
      : ["Review reliability, scale, and handoff points."];

  notes.slice(0, 3).forEach((note, index) => {
    elements.push(createSticky(id, origin.x + index * 245, origin.y + 390, note));
    id += 1;
  });

  return elements;
};
