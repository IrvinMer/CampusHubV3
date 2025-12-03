// server.js
const express = require("express");
const session = require("express-session");
const cors = require("cors");
const path = require("path");
const { OAuth2Client } = require("google-auth-library");

// Load environment variables early and quietly
require("dotenv").config({ quiet: true });

const app = express();
const PORT = process.env.PORT || 3000;

// --- Critical Configuration Checks ---
// These checks ensure that essential environment variables are defined.
// If they are missing, the server cannot function correctly, so we exit.

// Google OAuth 2.0 Configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ||
  "http://localhost:3000/auth/google/callback";

if (!GOOGLE_CLIENT_ID) {
  console.error(
    "CRITICAL ERROR: GOOGLE_CLIENT_ID is not set. Please configure your .env file."
  );
  process.exit(1); // Exit if critical config is missing
}
if (!GOOGLE_CLIENT_SECRET) {
  console.error(
    "CRITICAL ERROR: GOOGLE_CLIENT_SECRET is not set. Please configure your .env file."
  );
  process.exit(1); // Exit if critical config is missing
}

const oAuth2Client = new OAuth2Client(
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI
);

// Session Configuration
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  console.error(
    "CRITICAL ERROR: SESSION_SECRET is not set. Please configure your .env file with a strong, random secret."
  );
  console.error("  A secure secret is vital for session integrity.");
  process.exit(1); // Exit if critical config is missing
}

// --- End Critical Configuration Checks ---

// --- Middleware ---
app.use(
  cors({
    origin: ["http://localhost:8080", "http://127.0.0.1:8080"], // The frontend URLs
    credentials: true, // Allow cookies to be sent with requests
  })
);
app.use(express.json()); // To parse JSON request bodies
app.use(express.urlencoded({ extended: true })); // To parse URL-encoded bodies

// Session setup
const MemoryStore = require("express-session").MemoryStore;
const sessionStorage = new MemoryStore();

app.use(
  session({
    secret: SESSION_SECRET, // Use the required secret
    resave: false,
    saveUninitialized: false,
    store: sessionStorage,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // Use secure cookies in production
      sameSite: "lax",
      maxAge: 1800000, // Session expires in 30 minutes (1800000 ms)
    },
  })
);

// --- Google OAuth Routes ---
app.get("/auth/google", (req, res) => {
  const authorizeUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    scope: [
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/userinfo.email",
    ],
    prompt: "consent",
  });
  res.redirect(authorizeUrl);
});

app.get("/auth/google/callback", async (req, res) => {
  const { code } = req.query;

  if (!code) {
    return res.status(400).send("Authorization code not found in callback.");
  }

  try {
    const { tokens } = await oAuth2Client.getToken(code);
    oAuth2Client.setCredentials(tokens);

    const ticket = await oAuth2Client.verifyIdToken({
      idToken: tokens.id_token,
      audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();

    const uid = payload.sub;
    const email = payload.email;
    const displayName = payload.name;

    req.session.uid = uid;
    req.session.email = email;
    req.session.displayName = displayName;

    console.log(
      `User ${uid} (${email}) logged in via Google OAuth, session created.`
    );

    // Redirect to the frontend application after successful login
    res.redirect("http://localhost:3000/");
  } catch (error) {
    console.error("Error during Google OAuth callback:", error);
    res.status(500).send("Authentication failed. Please try again.");
  }
});

// --- Authentication Middleware ---
function isAuthenticated(req, res, next) {
  if (req.session && req.session.uid) {
    next();
  } else {
    res.status(401).json({ message: "Unauthorized: No active session" });
  }
}

// --- Routes ---
// Serve static frontend files from the 'public' directory
app.use(express.static(path.join(__dirname, "public")));

// POST /api/logout
app.post("/api/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Error destroying session:", err);
      return res.status(500).json({ message: "Failed to log out." });
    }
    res.clearCookie("connect.sid"); // Clear the session cookie from the browser
    console.log("User logged out, session destroyed.");
    res.status(200).json({ message: "Successfully logged out." });
  });
});

// GET /api/me
app.get("/api/me", isAuthenticated, (req, res) => {
  res.status(200).json({
    message: "You are authenticated!",
    uid: req.session.uid,
    email: req.session.email,
    displayName: req.session.displayName,
  });
});

// GET /api/notes
app.get("/api/notes", isAuthenticated, (req, res) => {
  const sampleNotes = [
    {
      id: "note1",
      title: `Hello ${req.session.displayName}'s first note`,
      content: "This is a sample note.",
    },
    { id: "note2", title: "Another Note", content: "More content here." },
  ];
  res.status(200).json(sampleNotes);
});

// POST /api/notes
app.post("/api/notes", isAuthenticated, (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ message: "Title and content are required." });
  }
  console.log(`User ${req.session.uid} added note: ${title}`);

  res.status(201).json({
    message: "Note added successfully!",
    note: { title, content, authorId: req.session.uid },
  });
});

// Start the server
app
  .listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
  })
  .on("error", (err) => {
    // Catch any errors that occur during server startup (e.g., port already in use)
    console.error("Failed to start server:", err.message);
    process.exit(1);
  });
