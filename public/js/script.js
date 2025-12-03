// public/js/script.js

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

  // State variable to track user info from the backend session
  let currentBackendUser = null;

  // --- Functions to interact with the Backend for Session Management ---

  async function destroyBackendSession() {
    try {
      const response = await fetch(`${BACKEND_URL}/api/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (response.ok) {
        console.log("Backend session successfully destroyed!");
        currentBackendUser = null; // Clear local backend user state
        updateUI(); // Update UI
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
      }); // 'include' to send session cookie
      if (response.ok) {
        const userData = await response.json();
        currentBackendUser = userData; // Store user data from backend session
        console.log("Backend authenticated user:", userData);
      } else if (response.status === 401) {
        currentBackendUser = null; // No active backend session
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

  // --- Event Listeners --- //

  // Handle login button clicks (redirect to backend Google OAuth)
  loginButton.addEventListener("click", () => {
    console.log("Redirecting to Google OAuth via backend...");
    window.location.href = `${BACKEND_URL}/auth/google`;
  });

  authPromptLoginButton.addEventListener("click", () => {
    console.log("Redirecting to Google OAuth via backend (from prompt)...");
    window.location.href = `${BACKEND_URL}/auth/google`;
  });

  // Logout button click (trigger backend logout)
  logoutButton.addEventListener("click", async () => {
    try {
      await destroyBackendSession();
      console.log("User initiated backend logout.");
    } catch (error) {
      console.error("Error during logout:", error);
      alert("Failed to log out: " + error.message);
    }
  });

  // Handle note form submission **** need to work on this for part 4 ******
  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = noteTitleInput.value.trim();
    const content = noteContentInput.value.trim();

    if (title && content && currentBackendUser) {
      // Check for backend user
      console.log("Attempting to add note for user:", currentBackendUser.uid);
      await addNote(title, content); // Call backend to add note
      noteTitleInput.value = "";
      noteContentInput.value = "";
    } else if (!currentBackendUser) {
      alert("Please log in to add notes.");
    } else {
      alert("Please enter both a title and content for your note.");
    }
  });

  // --- UI Update Function ---
  function updateUI() {
    if (currentBackendUser) {
      // User is logged in via backend session
      authPromptSection.style.display = "none";
      notesSection.style.display = "block";
      loginButton.style.display = "none";
      logoutButton.style.display = "inline-block";
      userDisplay.textContent = `Hello, ${
        currentBackendUser.displayName || currentBackendUser.email
      }!`;
      userDisplay.style.display = "inline-block";
      console.log("UI updated: Logged In via backend session");
      fetchAndDisplayNotes(); // Fetch and display notes for the current backend user **** I dont think it working right ****
    } else {
      // User is logged out
      authPromptSection.style.display = "block";
      notesSection.style.display = "none";
      loginButton.style.display = "inline-block";
      logoutButton.style.display = "none";
      userDisplay.style.display = "none";
      userDisplay.textContent = "";
      console.log("UI updated: Logged Out");
      displayNotes([]); // Clear notes on logout
    }
  }

  // --- Functions to interact with backend for Notes ---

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
        await destroyBackendSession(); // Ensure backend session is cleared
      } else {
        console.error("Error fetching notes:", await response.text());
        displayNotes([]); // Show empty state on error
      }
    } catch (error) {
      console.error("Network error fetching notes:", error);
      displayNotes([]);
    }
  }

  async function addNote(title, content) {
    try {
      const response = await fetch(`${BACKEND_URL}/api/notes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title, content }),
        credentials: "include", // Important: send the session cookie
      });

      if (response.ok) {
        console.log("Note added successfully!");
        fetchAndDisplayNotes(); // Refresh notes list after adding
      } else if (response.status === 401) {
        // Backend session expired or invalid while trying to add note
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

  // --- Placeholder function to display notes --- ****** need to work on this for part 4 *****
  function displayNotes(notes) {
    notesList.innerHTML = ""; // Clear existing notes

    if (!notes || notes.length === 0) {
      notesList.innerHTML =
        '<p class="empty-state">You don\'t have any notes yet. Add one above!</p>';
      return;
    }

    notes.forEach((note) => {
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

    notesList.querySelectorAll(".edit-btn").forEach((button) => {
      button.addEventListener("click", (event) => {
        const noteId = event.target.dataset.id;
        console.log("Edit note:", noteId);
        alert("Edit functionality not yet implemented."); // This would also need backend interaction
      });
    });

    notesList.querySelectorAll(".delete-btn").forEach((button) => {
      button.addEventListener("click", (event) => {
        const noteId = event.target.dataset.id;
        console.log("Delete note:", noteId);
        alert("Delete functionality not yet implemented."); // This would also need backend interaction
      });
    });
  }

  // Initial check of backend authentication status on page load
  checkBackendAuthStatus();
});
