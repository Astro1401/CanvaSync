const express = require("express");
const cors = require("cors");
require("dotenv").config();
const { Server } = require("socket.io");
const http = require("http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const connectToDB = require("./config/db");
const { getAllowedOrigins, isAllowedOrigin, jwtSecret, port } = require("./config/env");
const Canvas = require("./models/canvasModel");
const aiRoutes = require("./routes/aiRoutes");
const userRoutes = require("./routes/userRoutes");
const canvasRoutes = require("./routes/canvasRoutes");

const app = express();
const allowedOrigins = getAllowedOrigins();

app.set("trust proxy", 1);

const corsOptions = {
  origin(origin, callback) {
    const normalizedOrigin = origin?.replace(/\/$/, "");

    if (!origin || isAllowedOrigin(normalizedOrigin)) {
      callback(null, true);
      return;
    }

    callback(new Error("Not allowed by CORS"));
  },
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "10mb" }));

app.use("/api/ai", aiRoutes);
app.use("/api/users", userRoutes);
app.use("/api/canvas", canvasRoutes);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin(origin, callback) {
      const normalizedOrigin = origin?.replace(/\/$/, "");

      if (!origin || isAllowedOrigin(normalizedOrigin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST"],
  },
});

const canvasData = {};
const MAX_CANVAS_ELEMENTS = 5000;

const getSocketUserId = (socket) => {
  const authHeader = socket.handshake.headers.authorization;
  const authToken = socket.handshake.auth?.token;

  if (!authToken && (!authHeader || !authHeader.startsWith("Bearer "))) {
    throw new Error("Access Denied: No Token");
  }

  const token = authToken || authHeader.split(" ")[1];
  const decoded = jwt.verify(token, jwtSecret);
  return String(decoded.userId);
};

const canAccessCanvas = (canvas, userId) => {
  if (!canvas) return false;

  const isOwner = String(canvas.owner) === String(userId);
  const isSharedUser = canvas.shared.some(
    (sharedUserId) => sharedUserId.toString() === String(userId)
  );

  return isOwner || isSharedUser;
};

io.on("connection", (socket) => {
  socket.on("joinCanvas", async ({ canvasId }) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(canvasId)) {
        socket.emit("error", { message: "Invalid canvas id." });
        return;
      }

      const userId = getSocketUserId(socket);
      const canvas = await Canvas.findById(canvasId);

      if (!canAccessCanvas(canvas, userId)) {
        socket.emit("unauthorized", {
          message: "You are not authorized to join this canvas.",
        });
        return;
      }

      socket.data.userId = userId;
      socket.data.canvasId = canvasId;
      socket.join(canvasId);
      socket.emit("loadCanvas", canvasData[canvasId] || canvas.elements);
    } catch (error) {
      socket.emit("unauthorized", {
        message: error.message || "An error occurred while joining the canvas.",
      });
    }
  });

  socket.on("drawingUpdate", async ({ canvasId, elements }) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(canvasId)) {
        socket.emit("error", { message: "Invalid canvas id." });
        return;
      }

      if (!Array.isArray(elements) || elements.length > MAX_CANVAS_ELEMENTS) {
        socket.emit("error", { message: "Invalid canvas elements." });
        return;
      }

      const userId = socket.data.userId || getSocketUserId(socket);
      const canvas = await Canvas.findById(canvasId);

      if (!canAccessCanvas(canvas, userId)) {
        socket.emit("unauthorized", {
          message: "You are not authorized to update this canvas.",
        });
        return;
      }

      canvasData[canvasId] = elements;
      socket.to(canvasId).emit("receiveDrawingUpdate", elements);
      await Canvas.findByIdAndUpdate(canvasId, { elements }, { new: true });
    } catch (error) {
      socket.emit("error", {
        message: error.message || "Failed to update canvas.",
      });
    }
  });

  socket.on("leaveCanvas", ({ canvasId }) => {
    socket.leave(canvasId);
    if (socket.data.canvasId === canvasId) {
      socket.data.canvasId = "";
    }
  });
});

const startServer = async () => {
  await connectToDB();
  server.listen(port, () => console.log(`Server running on port ${port}`));
};

startServer();
