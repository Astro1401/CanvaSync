const Canvas = require("../models/canvasModel");
const User = require("../models/userModel");
const mongoose = require("mongoose");

const MAX_CANVAS_ELEMENTS = 5000;
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const canAccessCanvas = (canvas, userId) => {
    const isSharedUser = canvas.shared.some(id => id.toString() === userId);
    return canvas.owner.toString() === userId || isSharedUser;
};

// Create a new canvas
exports.createCanvas = async (req, res) => {
    try {
        const userId = req.userId; // Get the authenticated user ID

        const newCanvas = new Canvas({
            owner: userId,
            title: "Untitled Canvas",
            shared: [],
            elements: []
        });

        await newCanvas.save();
        res.status(201).json({ message: "Canvas created successfully", canvasId: newCanvas._id });
    } catch (error) {
        res.status(500).json({ error: "Failed to create canvas", details: error.message });
    }
};

exports.renameCanvas = async (req, res) => {
    try {
        const canvasId = req.params.id;
        const userId = req.userId;
        const title = String(req.body.title || "").trim();

        if (!isValidObjectId(canvasId)) {
            return res.status(400).json({ error: "Invalid canvas id" });
        }

        if (!title) {
            return res.status(400).json({ error: "Canvas title is required" });
        }

        if (title.length > 80) {
            return res.status(400).json({ error: "Canvas title must be 80 characters or less" });
        }

        const canvas = await Canvas.findById(canvasId);
        if (!canvas) {
            return res.status(404).json({ error: "Canvas not found" });
        }

        if (canvas.owner.toString() !== userId) {
            return res.status(403).json({ error: "Only the owner can rename this canvas" });
        }

        canvas.title = title;
        await canvas.save();

        res.json({ message: "Canvas renamed successfully", canvas });
    } catch (error) {
        res.status(500).json({ error: "Failed to rename canvas", details: error.message });
    }
};

// Update an existing canvas (when elements are drawn)
exports.updateCanvas = async (req, res) => {
    try {
        const { canvasId, elements } = req.body;
        const userId = req.userId;

        if (!canvasId || !isValidObjectId(canvasId) || !Array.isArray(elements)) {
            return res.status(400).json({ error: "Canvas id and elements array are required" });
        }

        if (elements.length > MAX_CANVAS_ELEMENTS) {
            return res.status(413).json({ error: `Canvas cannot contain more than ${MAX_CANVAS_ELEMENTS} elements` });
        }

        const canvas = await Canvas.findById(canvasId);
        if (!canvas) {
            return res.status(404).json({ error: "Canvas not found" });
        }

        // Ensure only the owner or shared users can update
        if (!canAccessCanvas(canvas, userId)) {
            return res.status(403).json({ error: "Unauthorized to update this canvas" });
        }

        canvas.elements = elements;
        await canvas.save();

        res.json({ message: "Canvas updated successfully" });
    } catch (error) {
        res.status(500).json({ error: "Failed to update canvas", details: error.message });
    }
};

// Load a canvas
exports.loadCanvas = async (req, res) => {
    try {
        const canvasId = req.params.id;
        const userId = req.userId;

        if (!isValidObjectId(canvasId)) {
            return res.status(400).json({ error: "Invalid canvas id" });
        }

        const canvas = await Canvas.findById(canvasId);
        if (!canvas) {
            return res.status(404).json({ error: "Canvas not found" });
        }

        // Ensure only the owner or shared users can access it
        if (!canAccessCanvas(canvas, userId)) {
            return res.status(403).json({ error: "Unauthorized to access this canvas" });
        }

        res.json(canvas);
    } catch (error) {
        res.status(500).json({ error: "Failed to load canvas", details: error.message });
    }
};


exports.shareCanvas = async (req, res) => {
    try {
        const email = String(req.body.email || "").trim().toLowerCase();
        const canvasId = req.params.id;
        const userId = req.userId; 

        if (!isValidObjectId(canvasId)) {
            return res.status(400).json({ error: "Invalid canvas id" });
        }

        if (!email) {
            return res.status(400).json({ error: "Email is required" });
        }

        // Find the user by email
        const userToShare = await User.findOne({ email });
        if (!userToShare) {
            return res.status(404).json({ error: "User with this email not found" });
        }

        const canvas = await Canvas.findById(canvasId);
        if (!canvas) {
            return res.status(404).json({ error: "Canvas not found" });
        }

        if (canvas.owner.toString() !== userId) {
            return res.status(403).json({ error: "Only the owner can share this canvas" });
        }

        // Ensure the shared userId is an ObjectId
        const sharedUserId = new mongoose.Types.ObjectId(userToShare._id);

        // Prevent adding the owner to shared list
        if (canvas.owner.toString() === sharedUserId.toString()) {
            return res.status(400).json({ error: "Owner cannot be added to shared list" });
        }

        // Check if the user is already in the shared array
        const alreadyShared = canvas.shared.some(id => id.toString() === sharedUserId.toString());
        if (alreadyShared) {
            return res.status(400).json({ error: "Already shared with user" });
        }

        // Add user to shared list
        canvas.shared.push(sharedUserId);
        await canvas.save();

        res.json({ message: "Canvas shared successfully" });
    } catch (error) {
        res.status(500).json({ error: "Failed to share canvas", details: error.message });
    }
};


// Unshare canvas from a user
exports.unshareCanvas = async (req, res) => {
    try {
        const { userIdToRemove } = req.body;
        const canvasId = req.params.id;
        const userId = req.userId;

        if (!isValidObjectId(canvasId) || !isValidObjectId(userIdToRemove)) {
            return res.status(400).json({ error: "Invalid canvas or user id" });
        }

        const canvas = await Canvas.findById(canvasId);
        if (!canvas) {
            return res.status(404).json({ error: "Canvas not found" });
        }

        if (canvas.owner.toString() !== userId) {
            return res.status(403).json({ error: "Only the owner can unshare this canvas" });
        }

        canvas.shared = canvas.shared.filter(id => id.toString() !== userIdToRemove);
        await canvas.save();

        res.json({ message: "Canvas unshared successfully" });
    } catch (error) {
        res.status(500).json({ error: "Failed to unshare canvas", details: error.message });
    }
};

exports.deleteCanvas = async (req, res) => {
    try {
        const canvasId = req.params.id;
        const userId = req.userId;

        if (!isValidObjectId(canvasId)) {
            return res.status(400).json({ error: "Invalid canvas id" });
        }

        const canvas = await Canvas.findById(canvasId);
        if (!canvas) {
            return res.status(404).json({ error: "Canvas not found" });
        }

        if (canvas.owner.toString() !== userId) {
            return res.status(403).json({ error: "Only the owner can delete this canvas" });
        }

        await Canvas.findByIdAndDelete(canvasId);
        res.json({ message: "Canvas deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: "Failed to delete canvas", details: error.message });
    }
};

exports.getUserCanvases = async (req, res) => {
    try {
        const userId = req.userId;

        const canvases = await Canvas.find({
            $or: [{ owner: userId }, { shared: userId }]
        })
            .populate("owner", "email name")
            .populate("shared", "email name")
            .sort({ createdAt: -1 })
            .lean();

        const formattedCanvases = canvases.map((canvas) => {
            const ownerId = canvas.owner?._id?.toString() || canvas.owner?.toString();
            const sharedWith = (canvas.shared || []).map((user) => ({
                _id: user._id,
                email: user.email,
                name: user.name,
            }));

            return {
                ...canvas,
                owner: ownerId,
                ownerEmail: canvas.owner?.email || "",
                ownerName: canvas.owner?.name || "",
                sharedWith,
                role: ownerId === userId ? "owner" : "shared",
            };
        });

        res.json(formattedCanvases);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch canvases", details: error.message });
    }
};
