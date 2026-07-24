const User = require("../models/userModel");
const jwt = require("jsonwebtoken");
const { isAllowedOrigin, jwtSecret } = require("../config/env");

const isValidEmail = (email) => /^\S+@\S+\.\S+$/.test(email);
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";

const createToken = (userId) => jwt.sign({ userId }, jwtSecret, { expiresIn: "7d" });

const cleanUrlEnvValue = (value) => {
    if (!value) return value;

    return value.trim().replace(/^[A-Z0-9_]+=\/\//, "https://").replace(/^[A-Z0-9_]+=/, "");
};

const getFrontendUrl = (req) => {
    const requestOrigin = cleanUrlEnvValue(req?.get("origin"));

    if (requestOrigin && isAllowedOrigin(requestOrigin)) {
        return requestOrigin.replace(/\/$/, "");
    }

    return (
        cleanUrlEnvValue(process.env.FRONTEND_URL) ||
        cleanUrlEnvValue(process.env.CORS_ORIGIN?.split(",")[0]) ||
        "https://canvasync-cquidrud4-krishnasoni10s-projects.vercel.app"
    ).replace(/\/$/, "");
};

const getGoogleRedirectUri = (req) => {
    return (
        cleanUrlEnvValue(process.env.GOOGLE_CALLBACK_URL) ||
        `${req.protocol}://${req.get("host")}/api/users/google/callback`
    ).replace(/^http:\/\//, "https://");
};

const getGoogleConfig = (req) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = getGoogleRedirectUri(req);

    if (!clientId || !clientSecret) {
        throw new Error("Google OAuth is not configured");
    }

    return { clientId, clientSecret, redirectUri };
};

// Register User
exports.registerUser = async (req, res) => {
    try {
        const { password } = req.body;
        const email = String(req.body.email || "").trim().toLowerCase();

        if (!email || !password) {
            return res.status(400).json({ error: "All fields are required" });
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({ error: "Enter a valid email address" });
        }

        if (String(password).length < 6) {
            return res.status(400).json({ error: "Password must be at least 6 characters" });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: "User already exists" });
        }

        const newUser = new User({ email, password });
        await newUser.save();

        res.status(201).json({ message: "User registered successfully!" });
    } catch (error) {
        res.status(500).json({ error: "Registration failed", details: error.message });
    }
};

// Login User
exports.loginUser = async (req, res) => {
    try {
        const { password } = req.body;
        const email = String(req.body.email || "").trim().toLowerCase();

        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }

        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ error: "Invalid credentials" });

        const isMatch = await user.comparePassword(password);
        if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

        const token = createToken(user._id);

        res.json({ message: "Login successful", token });
    } catch (error) {
        res.status(500).json({ error: "Login failed", details: error.message });
    }
};

exports.startGoogleLogin = async (req, res) => {
    try {
        const { clientId, redirectUri } = getGoogleConfig(req);
        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: "code",
            scope: "openid email profile",
            prompt: "select_account",
        });

        res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.handleGoogleCallback = async (req, res) => {
    const frontendUrl = getFrontendUrl(req);

    try {
        const { code } = req.query;

        if (!code) {
            return res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
        }

        const { clientId, clientSecret, redirectUri } = getGoogleConfig(req);
        const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                code,
                client_id: clientId,
                client_secret: clientSecret,
                redirect_uri: redirectUri,
                grant_type: "authorization_code",
            }),
        });
        const tokenData = await tokenResponse.json();

        if (!tokenResponse.ok || !tokenData.access_token) {
            return res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
        }

        const profileResponse = await fetch(GOOGLE_USERINFO_URL, {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const profile = await profileResponse.json();

        if (!profileResponse.ok || !profile.email || !profile.email_verified) {
            return res.redirect(`${frontendUrl}/login?error=google_email_not_verified`);
        }

        const email = String(profile.email).trim().toLowerCase();
        let user = await User.findOne({ email });

        if (!user) {
            user = new User({
                email,
                authProvider: "google",
                googleId: profile.sub,
                name: profile.name,
                avatar: profile.picture,
            });
        } else {
            user.authProvider = user.authProvider || "google";
            user.googleId = user.googleId || profile.sub;
            user.name = profile.name || user.name;
            user.avatar = profile.picture || user.avatar;
        }

        await user.save();

        const token = createToken(user._id);
        res.redirect(`${frontendUrl}/login?token=${encodeURIComponent(token)}`);
    } catch (error) {
        res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
    }
};

// Get User Details
exports.getUser = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("-password");
        if (!user) return res.status(404).json({ error: "User not found" });

        res.json(user);
    } catch (error) {
        res.status(500).json({ error: "Failed to get user", details: error.message });
    }
};
