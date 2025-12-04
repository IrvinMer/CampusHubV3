// --- Backend API Base URL ---
const BACKEND_URL = "http://localhost:3000";

document.addEventListener("DOMContentLoaded", () => {
	// Get references to HTML elements
	const loginButton = document.getElementById("login-button");
	const logoutButton = document.getElementById("logout-button");
	const authPromptLoginButton = document.getElementById(
		"auth-prompt-login-button"
	);
	const userDisplay = document.getElementById("user-display");
	const authPromptSection = document.getElementById("auth-prompt");
	const notesSection = document.getElementById("notes-section");
	const noteForm = document.getElementById("note-form");
	const noteTitleInput = document.getElementById("note-title");
	const noteContentInput = document.getElementById("note-content");
	const notesList = document.getElementById("notes-list");

	let currentBackendUser = null;
	let csrfToken = null;
	let editingNoteId = null; // Tracks if we're editing and which note

	// --- CSRF Token Fetch ---
	async function refreshCsrfToken() {
		try {
			const res = await fetch(`${BACKEND_URL}/csrf`, {
				credentials: "include",
			});
			if (!res.ok) {
				console.error("Failed to load CSRF token");
				return;
			}
			const data = await res.json();
			csrfToken = data.csrfToken;
			console.log("CSRF token loaded:", csrfToken);
		} catch (error) {
			console.error("Error fetching CSRF token:", error);
		}
	}

	// --- Session Management ---
	async function destroyBackendSession() {
		try {
			const response = await fetch(`${BACKEND_URL}/api/logout`, {
				method: "POST",
				credentials: "include",
				headers: { "x-csrf-token": csrfToken },
			});
			if (response.ok) {
				console.log("Backend session successfully destroyed!");
				currentBackendUser = null;
				updateUI();
			} else {
				const errorData = await response.json();
				console.error("Failed to destroy backend session:", errorData.message);
				alert("Backend logout failed: " + errorData.message);
			}
		} catch (error) {
			console.error("Network error during backend session destruction:", error);
			alert("Network error during logout.");
		}
	}

	async function checkBackendAuthStatus() {
		try {
			const response = await fetch(`${BACKEND_URL}/api/me`, {
				credentials: "include",
			});
			if (response.ok) {
				const userData = await response.json();
				currentBackendUser = userData;
				console.log("Backend authenticated user:", userData);
				await refreshCsrfToken();
			} else if (response.status === 401) {
				currentBackendUser = null;
				console.log("No active backend session.");
			} else {
				console.error(
					"Error checking backend authentication status:",
					await response.text()
				);
				currentBackendUser = null;
			}
		} catch (error) {
			console.error(
				"Network error checking backend authentication status:",
				error
			);
			currentBackendUser = null;
		} finally {
			updateUI();
		}
	}

	// --- Event Listeners ---
	loginButton.addEventListener("click", () => {
		console.log("Redirecting to Google OAuth via backend...");
		window.location.href = `${BACKEND_URL}/auth/google`;
	});

	authPromptLoginButton.addEventListener("click", () => {
		console.log("Redirecting to Google OAuth via backend (from prompt)...");
		window.location.href = `${BACKEND_URL}/auth/google`;
	});

	logoutButton.addEventListener("click", async () => {
		try {
			await destroyBackendSession();
			console.log("User initiated backend logout.");
		} catch (error) {
			console.error("Error during logout:", error);
			alert("Failed to log out: " + error.message);
		}
	});

	// Main note form: add or update logic based on editingNoteId
	noteForm.addEventListener("submit", async event => {
		event.preventDefault();
		const title = noteTitleInput.value.trim();
		const content = noteContentInput.value.trim();

		if (!title || !content) {
			alert("Please enter both a title and content for your note.");
			return;
		}
		if (!currentBackendUser) {
			alert("Please log in to add or edit notes.");
			return;
		}
		if (editingNoteId) {
			// Editing existing note
			await updateNote(editingNoteId, title, content);
		} else {
			// Adding new note
			await addNote(title, content);
		}
		// Reset form and mode after submission
		noteTitleInput.value = "";
		noteContentInput.value = "";
		editingNoteId = null;
		noteForm.querySelector("button").textContent = "Add Note";
	});

	// --- UI Update ---
	function updateUI() {
		if (currentBackendUser) {
			authPromptSection.style.display = "none";
			notesSection.style.display = "block";
			loginButton.style.display = "none";
			logoutButton.style.display = "inline-block";
			userDisplay.textContent = `Hello, ${
				currentBackendUser.displayName || currentBackendUser.email
			}!`;
			userDisplay.style.display = "inline-block";
			console.log("UI updated: Logged In via backend session");
			fetchAndDisplayNotes();
		} else {
			authPromptSection.style.display = "block";
			notesSection.style.display = "none";
			loginButton.style.display = "inline-block";
			logoutButton.style.display = "none";
			userDisplay.style.display = "none";
			userDisplay.textContent = "";
			console.log("UI updated: Logged Out");
			displayNotes();
		}
	}

	// --- Notes Interaction ---
	async function fetchAndDisplayNotes() {
		try {
			const response = await fetch(`${BACKEND_URL}/api/notes`, {
				credentials: "include",
			});
			if (response.ok) {
				const notes = await response.json();
				displayNotes(notes);
			} else if (response.status === 401) {
				console.warn(
					"Backend session expired while fetching notes. Forcing logout."
				);
				await destroyBackendSession();
			} else {
				console.error("Error fetching notes:", await response.text());
				displayNotes();
			}
		} catch (error) {
			console.error("Network error fetching notes:", error);
			displayNotes();
		}
	}

	async function addNote(title, content) {
		try {
			const response = await fetch(`${BACKEND_URL}/api/notes`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"x-csrf-token": csrfToken,
				},
				body: JSON.stringify({ title, content }),
				credentials: "include",
			});

			if (response.ok) {
				console.log("Note added successfully!");
				fetchAndDisplayNotes();
			} else if (response.status === 401) {
				console.warn(
					"Backend session expired while adding note. Forcing logout."
				);
				await destroyBackendSession();
			} else {
				console.error("Error adding note:", await response.text());
				alert("Failed to add note.");
			}
		} catch (error) {
			console.error("Network error adding note:", error);
			alert("Network error while adding note.");
		}
	}

	async function updateNote(noteId, title, content) {
		try {
			const response = await fetch(`${BACKEND_URL}/api/notes/${noteId}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
					"x-csrf-token": csrfToken,
				},
				body: JSON.stringify({ title, content }),
				credentials: "include",
			});
			if (response.ok) {
				console.log(`Note ${noteId} updated successfully.`);
				fetchAndDisplayNotes();
			} else if (response.status === 401) {
				console.warn(
					"Backend session expired while updating note. Forcing logout."
				);
				await destroyBackendSession();
			} else {
				const errorData = await response.json();
				console.error("Error updating note:", errorData.message);
				alert("Failed to update note: " + errorData.message);
			}
		} catch (error) {
			console.error("Network error updating note:", error);
			alert("Network error while updating note.");
		}
	}

	async function deleteNote(noteId) {
		try {
			const response = await fetch(`${BACKEND_URL}/api/notes/${noteId}`, {
				method: "DELETE",
				headers: { "x-csrf-token": csrfToken },
				credentials: "include",
			});

			if (response.ok) {
				console.log(`Note ${noteId} deleted successfully.`);
				fetchAndDisplayNotes();
			} else if (response.status === 401) {
				console.warn(
					"Backend session expired while deleting note. Forcing logout."
				);
				await destroyBackendSession();
			} else {
				const errorData = await response.json();
				console.error("Error deleting note:", errorData.message);
				alert("Failed to delete note: " + errorData.message);
			}
		} catch (error) {
			console.error("Network error deleting note:", error);
			alert("Network error while deleting note.");
		}
	}

	// --- Updated Display Notes ---
	function displayNotes(notes) {
		notesList.innerHTML = "";
		if (!notes || notes.length === 0) {
			notesList.innerHTML =
				'<p class="empty-state">You don\'t have any notes yet. Add one above!</p>';
			return;
		}
		notes.forEach(note => {
			const noteItem = document.createElement("div");
			noteItem.className = "note-item";
			noteItem.innerHTML = `
        <h3>${note.title}</h3>
        <p>${note.content}</p>
        <div class="note-actions">
          <button class="edit-btn" data-id="${note.id}">Edit</button>
          <button class="delete-btn" data-id="${note.id}">Delete</button>
        </div>
      `;
			notesList.appendChild(noteItem);
		});

		// Edit button event listeners
		notesList.querySelectorAll(".edit-btn").forEach(button => {
			button.addEventListener("click", event => {
				const noteId = event.target.dataset.id;
				const note = notes.find(n => n.id === noteId);
				if (!note) {
					alert("Note not found.");
					return;
				}
				noteTitleInput.value = note.title;
				noteContentInput.value = note.content;
				editingNoteId = noteId;
				noteForm.querySelector("button").textContent = "Update Note";
				noteForm.scrollIntoView({ behavior: "smooth" });
			});
		});

		// Updated delete button event listeners with confirmation and deleteNote call
		notesList.querySelectorAll(".delete-btn").forEach(button => {
			button.addEventListener("click", async event => {
				const noteId = event.target.dataset.id;
				console.log("Delete note:", noteId);
				if (confirm("Are you sure you want to delete this note?")) {
					await deleteNote(noteId);
					// Reset form if currently editing this note
					if (editingNoteId === noteId) {
						editingNoteId = null;
						noteTitleInput.value = "";
						noteContentInput.value = "";
						noteForm.querySelector("button").textContent = "Add Note";
					}
				}
			});
		});
	}

	// --- Initial Auth Status Check ---
	checkBackendAuthStatus();
});
