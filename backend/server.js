require("dotenv").config();

const express = require("express");
const cors = require("cors");
const http = require("node:http");
const { Server } = require("socket.io");
const { MongoClient } = require("mongodb");
const rateLimit = require("express-rate-limit");

const {
    createAuth,
    requireShopOwner
} = require("./auth/index.cjs");

const locationRoutes = require("./routes/locationRoutes");
const otpRoutes = require("./routes/otpRoutes");
const paymentRoutes = require("./routes/paymentRoutes");

const { createStore } = require("./models/store");

const app = express();
const server = http.createServer(app);

const origin =
    process.env.FRONTEND_ORIGIN ||
    "http://localhost:5500";

// SOCKET.IO CONFIGURATION
const io = new Server(server, {
    cors: {
        origin,
        credentials: true
    },
    allowRequest: (req, callback) => {
        callback(null, req.headers.origin === origin);
    }
});

app.disable("x-powered-by");

// CORS CONFIGURATION
app.use(cors({
    origin,
    credentials: true
}));

// ORIGIN VERIFICATION
app.use((req, res, next) => {

    if (
        req.headers.origin &&
        req.headers.origin !== origin
    ) {
        return res.status(403).json({
            message: "Origin not permitted."
        });
    }

    next();
});

app.use(express.json({
    limit: "256kb"
}));

// OTP ROUTES
app.use(
    "/api/otp",
    rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        standardHeaders: "draft-8",
        legacyHeaders: false
    }),
    otpRoutes
);

// LOCATION ROUTES
app.use(
    "/api/location",
    rateLimit({
        windowMs: 60 * 1000,
        limit: 20,
        standardHeaders: "draft-8",
        legacyHeaders: false
    }),
    locationRoutes
);

// HEALTH CHECK
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "SwiftStore API running"
    });
});

// START SERVER
async function start() {

    // EXISTING INVENTORY AND ORDER STORAGE
    const store = await createStore();

    // MONGODB CONNECTION FOR AUTHENTICATION
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is missing in .env");
    }

    const client = new MongoClient(
        process.env.MONGODB_URI
    );

    await client.connect();

    const db = client.db(
        process.env.MONGODB_DB || "swiftstore"
    );

    console.log("MongoDB authentication database connected");

    // INITIALIZE BCRYPT + JWT AUTHENTICATION
    const auth = await createAuth(db);

    console.log("Authentication module initialized");

    // REGISTER, LOGIN, LOGOUT AND CURRENT USER
    app.use("/api/auth", auth.router);

    // CSRF PROTECTION FOR REMAINING PRIVATE APIS
    app.use("/api", auth.requireTrustedOrigin);

    // SOCKET.IO AUTHENTICATION
    io.use(async (socket, next) => {

        try {

            const session = await auth.verifySession(
                socket.request.headers.cookie
            );

            if (!session) {
                return next(
                    new Error("Unauthorized socket connection")
                );
            }

            socket.data.user = session.user;

            next();

        } catch (error) {

            next(new Error("Socket authentication failed"));
        }
    });

    io.on("connection", socket => {

        console.log(
            "Authenticated socket connected:",
            socket.id
        );

        socket.on("disconnect", () => {
            console.log(
                "Socket disconnected:",
                socket.id
            );
        });
    });

    // INVENTORY CHANGE NOTIFICATION
    const changed = () => {
        io.emit("inventory:changed");
    };

    // PROTECT INVOICE APIs
    app.use("/api/invoices", auth.authenticate);

    app.use(
        "/api/invoices/:shopId",
        requireShopOwner
    );

    app.use(
        "/api/invoices",
        require("./routes/invoiceRoutes")(store, changed)
    );

    // PROTECT INVENTORY APIs
    app.use("/api/inventory", auth.authenticate);

    app.use(
        "/api/inventory/:shopId",
        requireShopOwner
    );

    app.use(
        "/api/inventory",
        require("./routes/inventoryRoutes")(store, changed)
    );

    // PROTECT COMMERCE APIs
    app.use(
        "/api/commerce",
        require("./routes/commerceRoutes")(store, changed, auth)
    );

    // PROTECT PAYMENT APIs
    app.use(
        "/api/payments",
        auth.authenticate,
        auth.allowRoles("CUSTOMER"),
        paymentRoutes
    );

    // ERROR HANDLING
    app.use((err, req, res, next) => {

        if (res.headersSent) {
            return next(err);
        }

        const status =
            err.code === "LIMIT_FILE_SIZE"
                ? 413
                : err.name === "MulterError"
                ? 400
                : Number.isInteger(err.status)
                ? err.status
                : 500;

        if (status >= 500) {
            console.error(err.message);
        }

        res.status(status).json({
            success: false,
            message:
                status === 413
                    ? "Bill exceeds 8 MB."
                    : status === 500
                    ? "Internal server error."
                    : err.message
        });
    });

    const PORT = process.env.PORT || 5000;

    server.listen(PORT, "localhost", () => {

        console.log("--------------------------------");

        console.log(
            `SwiftStore API: http://localhost:${PORT}`
        );

        console.log(`Storage: ${store.mode}`);

        console.log("bcrypt Authentication: ENABLED");

        console.log("JWT Authentication: ENABLED");

        console.log("Shop Authorization: ENABLED");

        console.log("--------------------------------");
    });
}

start().catch(err => {

    console.error(
        "Startup failed:",
        err.message
    );

    process.exit(1);
});
