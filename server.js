// server.js
const crypto = require("crypto");
const fs = require("fs");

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
// Enable CORS for all requests, allowing credentials (cookies) for the frontend
app.use(
	cors({
		origin: ["http://localhost:8080", "http://127.0.0.1:8080"], // the frontend URLs
		credentials: true, // Allow cookies to be sent with requests
	})
);
app.use(express.json()); // To parse JSON request bodies
app.use(express.urlencoded({ extended: true })); // To parse URL-encoded bodies

// --- Session Configuration ---
const MemoryStore = require("express-session").MemoryStore;
const sessionStorage = new MemoryStore();

app.use(
	session({
		secret: process.env.SESSION_SECRET || "serviceAccountKey.json", // Random string for signing the session ID cookie
		resave: false, // Don't save session if not modified
		saveUninitialized: false, // Don't create session until something is stored
		store: sessionStorage, // Use the in-memory store for sessions
		cookie: {
			httpOnly: true, // Prevents client-side JavaScript from accessing the cookie
			secure: process.env.NODE_ENV === "production",
			sameSite: "lax", // Protects against CSRF attacks in most cases
			maxAge: 1800000, // Session expires in 30 minutes (1800000 ms)
		},
	})
);

// --- Step 3: Notes storage (file-based, per user) ---
const NOTES_FILE = path.join(__dirname, "notes.json");

function loadNotes() {
	try {
		if (!fs.existsSync(NOTES_FILE)) {
			return [];
		}
		const data = fs.readFileSync(NOTES_FILE, "utf8");
		return JSON.parse(data);
	} catch (err) {
		console.error("Error reading notes file:", err);
		return [];
	}
}

function saveNotes(notes) {
	try {
		fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2), "utf8");
	} catch (err) {
		console.error("Error writing notes file:", err);
	}
}

function generateNoteId() {
	// Unique ID per note
	return crypto.randomUUID();
}

// --- Google OAuth Routes ---

// Route to initiate Google OAuth login flow
app.get("/auth/google", (req, res) => {
	const authorizeUrl = oAuth2Client.generateAuthUrl({
		access_type: "offline", // Requests a refresh token
		scope: [
			"https://www.googleapis.com/auth/userinfo.profile", // Access to profile info
			"https://www.googleapis.com/auth/userinfo.email", // Access to email address
		],
		prompt: "consent", // Ensures user is prompted for consent, even if previously authorized
	});
	res.redirect(authorizeUrl); // Redirects the user to Google's consent screen
});

// Route to handle Google OAuth callback after user authentication
app.get("/auth/google/callback", async (req, res) => {
	const { code } = req.query; // Google sends an authorization code in the query parameter

	if (!code) {
		return res.status(400).send("Authorization code not found in callback.");
	}

	try {
		// Exchange the authorization code for access, ID, and refresh tokens
		const { tokens } = await oAuth2Client.getToken(code);
		oAuth2Client.setCredentials(tokens);

		// Verify the ID token to get user information
		const ticket = await oAuth2Client.verifyIdToken({
			idToken: tokens.id_token,
			audience: GOOGLE_CLIENT_ID,
		});
		const payload = ticket.getPayload(); // Contains user's profile information

		// Extract user information from the ID token payload
		const uid = payload.sub; // Google User ID
		const email = payload.email;
		const displayName = payload.name;

		// Create a secure server-side session for the user
		req.session.uid = uid;
		req.session.email = email;
		req.session.displayName = displayName;

		console.log(
			`User ${uid} (${email}) logged in via Google OAuth, session created.`
		); // Corrected template literal

		// Redirect the user to frontend application
		res.redirect("http://localhost:3000/"); // Redirects to frontend after successful login
	} catch (error) {
		console.error("Error during Google OAuth callback:", error);
		// Handle errors by sending an error message or redirecting to an error page
		res.status(500).send("Authentication failed. Please try again.");
	}
});

// --- Authentication Middleware ---
// Checks if a user session exists before allowing access to protected routes
function isAuthenticated(req, res, next) {
	if (req.session && req.session.uid) {
		next(); // User is authenticated, proceed to the next middleware/route handler
	} else {
		res.status(401).json({ message: "Unauthorized: No active session" });
	}
}

// --- Step 4: CSRF (Cross-Site Request Forgery) Protection ---

app.get("/csrf", isAuthenticated, (req, res) => {
	const token = crypto.randomBytes(32).toString("hex");
	req.session.csrfToken = token;
	res.status(200).json({ csrfToken: token });
});

// Middleware to validate CSRF token on state-changing requests (POST/PUT/DELETE)
function requireCsrf(req, res, next) {
	const sentToken = req.headers["x-csrf-token"];
	const sessionToken = req.session.csrfToken;

	if (!sessionToken || !sentToken || sentToken !== sessionToken) {
		return res.status(403).json({ message: "Invalid CSRF token" });
	}
	next();
}

// Serve static frontend files from the 'public' directory
app.use(express.static(path.join(__dirname, "public")));

// POST /api/logout
// Endpoint to destroy the server-side session and log out the user
app.post("/api/logout", isAuthenticated, requireCsrf, (req, res) => {
	req.session.destroy(err => {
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
// Protected route to check user's session status and retrieve user information
app.get("/api/me", isAuthenticated, (req, res) => {
	// User is authenticated, return their session details
	res.status(200).json({
		message: "You are authenticated!",
		uid: req.session.uid,
		email: req.session.email,
		displayName: req.session.displayName,
	});
});

// GET /api/notes
// Example protected route to fetch user's notes
app.get("/api/notes", isAuthenticated, (req, res) => {
	const allNotes = loadNotes();
	const userNotes = allNotes.filter(note => note.ownerId === req.session.uid);
	res.status(200).json(userNotes);
});

// POST /api/notes
// Example protected route to add a note
app.post("/api/notes", isAuthenticated, requireCsrf, (req, res) => {
	const { title, content } = req.body;
	if (!title || !content) {
		return res.status(400).json({ message: "Title and content are required." });
	}
	console.log(`User ${req.session.uid} added note: ${title}`);

	const notes = loadNotes();
	const now = new Date().toISOString();

	const newNote = {
		id: generateNoteId(),
		ownerId: req.session.uid,
		title,
		content,
		createdAt: now,
		updatedAt: now,
	};

	notes.push(newNote);
	saveNotes(notes);

	res.status(201).json({
		message: "Note added successfully!",
		note: newNote,
	});
});

// PUT /api/notes/:id
// Update an existing note (owner only)
app.put("/api/notes/:id", isAuthenticated, requireCsrf, (req, res) => {
	const { id } = req.params;
	const { title, content } = req.body;

	const notes = loadNotes();
	const index = notes.findIndex(n => n.id === id);

	if (index === -1) {
		return res.status(404).json({ message: "Note not found." });
	}

	const note = notes[index];

	if (note.ownerId !== req.session.uid) {
		return res.status(403).json({ message: "Forbidden: Not your note." });
	}

	note.title = title ?? note.title;
	note.content = content ?? note.content;
	note.updatedAt = new Date().toISOString();

	notes[index] = note;
	saveNotes(notes);

	res.status(200).json({
		message: "Note updated successfully.",
		note,
	});
});

// DELETE /api/notes/:id
// Delete an existing note (owner only)
app.delete("/api/notes/:id", isAuthenticated, requireCsrf, (req, res) => {
	const { id } = req.params;

	const notes = loadNotes();
	const index = notes.findIndex(n => n.id === id);

	if (index === -1) {
		return res.status(404).json({ message: "Note not found." });
	}

	const note = notes[index];

	if (note.ownerId !== req.session.uid) {
		return res.status(403).json({ message: "Forbidden: Not your note." });
	}

	notes.splice(index, 1);
	saveNotes(notes);

	res.status(200).json({ message: "Note deleted successfully." });
});

app.listen(PORT, () => {
	console.log(`Backend server running on http://localhost:${PORT}`);
});
