const express = require("express");
const {
    registerUser,
    loginUser,
    getUser,
    startGoogleLogin,
    handleGoogleCallback,
} = require("../controllers/userController");
const { authMiddleware } = require("../middlewares/authMiddleware");
const { createRateLimiter } = require("../middlewares/rateLimitMiddleware");

const router = express.Router();
const authRateLimit = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 30,
});

router.post("/register", authRateLimit, registerUser);
router.post("/login", authRateLimit, loginUser);
router.get("/google", authRateLimit, startGoogleLogin);
router.get("/google/callback", handleGoogleCallback);
router.get("/me", authMiddleware, getUser);


module.exports = router;
