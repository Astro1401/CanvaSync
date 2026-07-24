const jwt = require("jsonwebtoken");
const { jwtSecret } = require("../config/env");

exports.authMiddleware = (req, res, next) => {
    const token = req.header("Authorization");
    
    if (!token || !token.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Access Denied: No Token" });
    }

    try {
        const decoded = jwt.verify(token.replace("Bearer ", ""), jwtSecret);
        req.userId = decoded.userId;
        next();
    } catch (error) {
        res.status(401).json({ error: "Invalid Token" });
    }
};
