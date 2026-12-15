const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");
const { randomUUID } = require("node:crypto");
const { ObjectId } = require("mongodb");

const COOKIE = "swiftstore_session";
const TTL = 15 * 60;

const ROLES = new Set([
    "CUSTOMER",
    "OWNER",
    "RIDER"
]);

const wrap = fn => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

const emailOf = value =>
    typeof value === "string"
        ? value.trim().toLowerCase()
        : "";

const validPassword = password =>
    typeof password === "string" &&
    password.length >= 12 &&
    Buffer.byteLength(password, "utf8") <= 72 &&
    !password.includes("\0");

const publicUser = user => ({
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    riderId: user.riderId || null,
    shopIds: user.shopIds || []
});

// Role-based authorization
function allowRoles(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                message: "Login required"
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        next();
    };
}

// Shop ownership verification
function requireShopOwner(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            message: "Login required"
        });
    }

    if (
        req.user.role !== "OWNER" ||
        !req.user.shopIds?.includes(
            String(req.params.shopId)
        )
    ) {
        return res.status(403).json({
            message: "Shop access denied"
        });
    }

    next();
}

// Order ownership verification
function createOrderGuard(
    loadOrder,
    allowedRoles = ["CUSTOMER", "OWNER", "RIDER"]
) {
    return wrap(async (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                message: "Login required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Forbidden"
            });
        }

        const order = await loadOrder(req.params.id);
        const user = req.user;

        const allowed = order && (
            (user.role === "CUSTOMER" &&
                order.customerId === user.id) ||

            (user.role === "OWNER" &&
                user.shopIds.includes(order.shopId)) ||

            (user.role === "RIDER" &&
                user.riderId && order.riderId === user.riderId)
        );

        if (!allowed) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        req.authorizedOrder = order;
        next();
    });
}

async function createAuth(db, env = process.env) {

    const secret = env.JWT_SECRET;

    if (!secret || Buffer.byteLength(secret) < 32) {
        throw new Error(
            "JWT_SECRET must contain at least 32 bytes"
        );
    }

    const origin = new URL(
        env.FRONTEND_ORIGIN || "http://localhost:5500"
    ).origin;

    const cookieOptions = {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    };

    const users = db.collection("users");
    const sessions = db.collection("auth_sessions");

    await users.createIndex(
        { email: 1 },
        { unique: true }
    );

    await sessions.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 }
    );

    const dummyHash = await bcrypt.hash(
        randomUUID(), 12
    );

    const router = express.Router();

    const limiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: {
            message: "Too many attempts. Try again later."
        }
    });

    // CSRF protection for browser requests
    function requireTrustedOrigin(req, res, next) {
        if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
            return next();
        }

        if (req.get("Origin") !== origin) {
            return res.status(403).json({
                message: "Untrusted request origin"
            });
        }

        next();
    }

    function parseCookie(header = "") {
        const entry = header
            .split(";")
            .map(value => value.trim())
            .find(value => value.startsWith(COOKIE + "="));

        return entry
            ? entry.slice(COOKIE.length + 1)
            : "";
    }

    // JWT and MongoDB session verification
    async function verifySession(header) {
        let claims;

        try {
            claims = jwt.verify(
                parseCookie(header),
                secret,
                {
                    algorithms: ["HS256"],
                    issuer: "swiftstore",
                    audience: "swiftstore-web"
                }
            );

            if (
                typeof claims !== "object" ||
                typeof claims.jti !== "string" ||
                typeof claims.sub !== "string" ||
                !/^[a-f0-9]{24}$/.test(claims.sub)
            ) {
                return null;
            }

        } catch {
            return null;
        }

        const session = await sessions.findOne({
            _id: claims.jti,
            userId: claims.sub,
            expiresAt: { $gt: new Date() }
        });

        if (!session) return null;

        const user = await users.findOne(
            {
                _id: new ObjectId(claims.sub),
                active: true
            },
            {
                projection: { passwordHash: 0 }
            }
        );

        if (!user || !ROLES.has(user.role)) {
            return null;
        }

        return {
            user: publicUser(user),
            sessionId: claims.jti
        };
    }

    // Authentication middleware
    const authenticate = wrap(async (req, res, next) => {

        const verified = await verifySession(
            req.headers.cookie
        );

        if (!verified) {
            return res.status(401).json({
                message: "Login required or session expired"
            });
        }

        req.user = verified.user;
        req.sessionId = verified.sessionId;

        next();
    });

    router.use(requireTrustedOrigin);

    router.use((req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    });

    // REGISTER API
    router.post("/register", limiter, wrap(async (req, res) => {

        const { name, email, password } = req.body || {};
        const normalizedEmail = emailOf(email);

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100 ||
            normalizedEmail.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
            !validPassword(password)
        ) {
            return res.status(400).json({
                message: "Enter valid details. Password must contain at least 12 characters and at most 72 UTF-8 bytes."
            });
        }

        // BCRYPT PASSWORD HASHING
        const passwordHash = await bcrypt.hash(
            password,
            12
        );

        try {
            await users.insertOne({
                name: name.trim(),
                email: normalizedEmail,
                passwordHash,
                role: "CUSTOMER",
                shopIds: [],
                active: true,
                createdAt: new Date()
            });

        } catch (error) {
            if (error.code !== 11000) {
                throw error;
            }
        }

        res.status(200).json({
            message: "If registration was successful, you may now log in."
        });
    }));

    // LOGIN API
    router.post("/login", limiter, wrap(async (req, res) => {

        const { email, password } = req.body || {};
        const normalizedEmail = emailOf(email);

        if (
            !normalizedEmail ||
            normalizedEmail.length > 254 ||
            !validPassword(password)
        ) {
            return res.status(401).json({
                message: "Invalid credentials"
            });
        }

        const user = await users.findOne({
            email: normalizedEmail
        });

        // BCRYPT PASSWORD VERIFICATION
        const isMatch = await bcrypt.compare(
            password,
            user?.passwordHash || dummyHash
        );

        if (
            !user ||
            !isMatch ||
            !user.active ||
            !ROLES.has(user.role)
        ) {
            return res.status(401).json({
                message: "Invalid credentials"
            });
        }

        const existing = await verifySession(
            req.headers.cookie
        );

        if (existing) {
            await sessions.deleteOne({
                _id: existing.sessionId
            });
        }

        const jti = randomUUID();
        const userId = String(user._id);

        // GENERATE JWT
        const token = jwt.sign({}, secret, {
            algorithm: "HS256",
            subject: userId,
            jwtid: jti,
            issuer: "swiftstore",
            audience: "swiftstore-web",
            expiresIn: TTL
        });

        await sessions.insertOne({
            _id: jti,
            userId,
            expiresAt: new Date(Date.now() + TTL * 1000)
        });

        // STORE JWT IN HTTPONLY COOKIE
        res.cookie(COOKIE, token, {
            ...cookieOptions,
            maxAge: TTL * 1000
        });

        res.json({
            user: publicUser(user)
        });
    }));

    // GET CURRENT USER
    router.get("/me", authenticate, (req, res) => {
        res.json({
            user: req.user
        });
    });

    // LOGOUT API
    router.post("/logout", wrap(async (req, res) => {

        const verified = await verifySession(
            req.headers.cookie
        );

        if (verified) {
            await sessions.deleteOne({
                _id: verified.sessionId
            });
        }

        res.clearCookie(COOKIE, cookieOptions)
            .status(204)
            .end();
    }));

    return {
        router,
        authenticate,
        verifySession,
        requireTrustedOrigin,
        origin,
        allowRoles,
        requireShopOwner,
        createOrderGuard
    };
}

module.exports = {
    createAuth,
    allowRoles,
    requireShopOwner,
    createOrderGuard
};