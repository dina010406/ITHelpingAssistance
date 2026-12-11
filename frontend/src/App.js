
import React, { useEffect, useState } from "react";
import "./App.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

async function apiRequest(path, options = {}, token = null) {
  const headers = {
    "Content-Type": "application/json",
    ...options.headers
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("iha_token") || ""
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("iha_user")) || null;
    } catch {
      return null;
    }
  });

  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: ""
  });

  const [tickets, setTickets] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Hardware");
  const [priority, setPriority] = useState("Medium");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isStaff = user?.role === "admin" || user?.role === "technician";

  // Load tickets from MongoDB through the backend
  const loadTickets = async () => {
    try {
      setLoading(true);
      const data = await apiRequest("/api/tickets", {}, token);
      setTickets(data.tickets || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadTickets();
    } else {
      setTickets([]);
    }
    // Load tickets whenever authentication changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Login or register
  const handleAuth = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const endpoint =
        authMode === "register"
          ? "/api/auth/register"
          : "/api/auth/login";

      const payload =
        authMode === "register"
          ? authForm
          : {
              email: authForm.email,
              password: authForm.password
            };

      const data = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(payload)
      });

      localStorage.setItem("iha_token", data.token);
      localStorage.setItem("iha_user", JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setAuthForm({ name: "", email: "", password: "" });
      setMessage(data.message || "Authentication successful.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const logout = () => {
    localStorage.removeItem("iha_token");
    localStorage.removeItem("iha_user");
    setToken("");
    setUser(null);
    setTickets([]);
    setMessage("You have logged out.");
    setError("");
  };

  // Create ticket in MongoDB
  const addTicket = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (title.trim().length < 5 || description.trim().length < 10) {
      setError("Title must have at least 5 characters and description at least 10.");
      return;
    }

    try {
      setLoading(true);

      await apiRequest(
        "/api/tickets",
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            category,
            priority
          })
        },
        token
      );

      setTitle("");
      setDescription("");
      setCategory("Hardware");
      setPriority("Medium");
      setMessage("Ticket created successfully.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Delete ticket from MongoDB
  const deleteTicket = async (id) => {
    if (!window.confirm("Are you sure you want to delete this ticket?")) {
      return;
    }

    try {
      setError("");
      setMessage("");

      await apiRequest(
        `/api/tickets/${id}`,
        { method: "DELETE" },
        token
      );

      setMessage("Ticket deleted successfully.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    }
  };

  // Update ticket status (staff only)
  const updateStatus = async (id, status) => {
    try {
      setError("");
      setMessage("");

      await apiRequest(
        `/api/tickets/${id}`,
        {
          method: "PUT",
          body: JSON.stringify({ status })
        },
        token
      );

      setMessage("Ticket status updated.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredTickets = tickets.filter((ticket) =>
    ticket.title.toLowerCase().includes(search.toLowerCase())
  );

  // Authentication screen
  if (!token || !user) {
    return (
      <div style={styles.authPage}>
        <div style={styles.authCard}>
          <h1>IT Helpdesk</h1>
          <p>IT Support Management System</p>

          <h2>
            {authMode === "login" ? "Welcome Back" : "Create Account"}
          </h2>

          {error && <p style={styles.error}>{error}</p>}
          {message && <p style={styles.success}>{message}</p>}

          <form onSubmit={handleAuth} style={styles.form}>
            {authMode === "register" && (
              <input
                style={styles.input}
                type="text"
                placeholder="Full name"
                value={authForm.name}
                onChange={(e) =>
                  setAuthForm({ ...authForm, name: e.target.value })
                }
                required
              />
            )}

            <input
              style={styles.input}
              type="email"
              placeholder="Email address"
              value={authForm.email}
              onChange={(e) =>
                setAuthForm({ ...authForm, email: e.target.value })
              }
              required
            />

            <input
              style={styles.input}
              type="password"
              placeholder="Password (minimum 8 characters)"
              minLength="8"
              value={authForm.password}
              onChange={(e) =>
                setAuthForm({ ...authForm, password: e.target.value })
              }
              required
            />

            <button style={styles.button} type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : authMode === "login"
                  ? "Login"
                  : "Register"}
            </button>
          </form>

          <p>
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}
            {" "}
            <button
              type="button"
              style={styles.linkButton}
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setError("");
                setMessage("");
              }}
            >
              {authMode === "login" ? "Register here" : "Login here"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  // Main dashboard
  return (
    <div className="app">
      <aside className="sidebar">
        <h2>IT Helpdesk</h2>
        <p>Support Management</p>

        <nav>
          <a href="#dashboard">Dashboard</a>
          <a href="#tickets">My Tickets</a>
          <a href="#create">Create Ticket</a>
          <a href="#ai">AI Assistant</a>
        </nav>

        <div style={{ marginTop: "30px" }}>
          <p>{user.name}</p>
          <p style={{ fontSize: "12px" }}>{user.role}</p>
          <button type="button" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header id="dashboard">
          <h1>IT Helpdesk Dashboard</h1>
          <p>Welcome, {user.name}. Manage your support requests.</p>
        </header>

        {error && <p style={styles.error}>{error}</p>}
        {message && <p style={styles.success}>{message}</p>}

        <section className="stats">
          <div className="stat-card">
            <h3>Total Tickets</h3>
            <h2>{tickets.length}</h2>
          </div>

          <div className="stat-card">
            <h3>Open Tickets</h3>
            <h2>{tickets.filter((t) => t.status === "Open").length}</h2>
          </div>

          <div className="stat-card">
            <h3>In Progress</h3>
            <h2>{tickets.filter((t) => t.status === "In Progress").length}</h2>
          </div>

          <div className="stat-card">
            <h3>Resolved</h3>
            <h2>{tickets.filter((t) => t.status === "Resolved").length}</h2>
          </div>
        </section>

        <section className="form-section" id="create">
          <h2>Create New Ticket</h2>

          <form onSubmit={addTicket}>
            <input
              type="text"
              placeholder="Issue title (minimum 5 characters)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength="5"
              maxLength="120"
              required
            />

            <textarea
              placeholder="Describe your technical issue (minimum 10 characters)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              minLength="10"
              maxLength="2000"
              required
            />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="Hardware">Hardware</option>
              <option value="Software">Software</option>
              <option value="Network">Network</option>
              <option value="Account Access">Account Access</option>
              <option value="Other">Other</option>
            </select>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>

            <button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Create Ticket"}
            </button>
          </form>
        </section>

        <section className="ticket-section" id="tickets">
          <h2>Support Tickets</h2>

          <input
            type="text"
            placeholder="Search tickets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {loading && <p>Loading tickets...</p>}

          <table>
            <thead>
              <tr>
                <th>Issue</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredTickets.map((ticket) => (
                <tr key={ticket._id}>
                  <td>{ticket.title}</td>
                  <td>{ticket.category}</td>
                  <td>{ticket.priority}</td>
                  <td>
                    {isStaff ? (
                      <select
                        value={ticket.status}
                        onChange={(e) =>
                          updateStatus(ticket._id, e.target.value)
                        }
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Waiting for User">Waiting for User</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                      </select>
                    ) : (
                      ticket.status
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => deleteTicket(ticket._id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && filteredTickets.length === 0 && (
            <p>No tickets found. Create your first support ticket!</p>
          )}

          <button type="button" onClick={loadTickets}>
            Refresh Tickets
          </button>
        </section>

        <section className="ai-section" id="ai">
          <h2>AI Troubleshooting Assistant</h2>
          <p>
            AI troubleshooting integration is the next step.
          </p>
          <button type="button" disabled>
            AI Integration Pending
          </button>
        </section>
      </main>
    </div>
  );
}

const styles = {
  authPage: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    background: "#f3f4f6",
    fontFamily: "Arial, sans-serif"
  },
  authCard: {
    width: "100%",
    maxWidth: "420px",
    padding: "30px",
    borderRadius: "12px",
    background: "#ffffff",
    boxShadow: "0 5px 25px rgba(0,0,0,0.08)",
    textAlign: "center"
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "14px"
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: "15px"
  },
  button: {
    padding: "12px",
    border: "none",
    borderRadius: "6px",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: "16px",
    cursor: "pointer"
  },
  linkButton: {
    border: "none",
    background: "none",
    color: "#2563eb",
    cursor: "pointer"
  },
  error: {
    padding: "10px",
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: "6px"
  },
  success: {
    padding: "10px",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: "6px"
  }
};

export default App;
