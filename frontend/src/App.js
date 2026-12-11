
import React, { useCallback, useEffect, useState } from "react";
import "./App.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const getToken = () => localStorage.getItem("iha_token");

async function apiRequest(endpoint, options = {}) {
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(options.body && !isFormData
      ? { "Content-Type": "application/json" }
      : {}),
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text || "The server returned an invalid response." };
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || data.error || `Request failed (${response.status})`
    );
  }

  return data;
}

/* Extract the answer from different possible AI response structures. */
function normalizeAIResponse(payload) {
  const result = payload?.result ?? payload?.data?.result ?? payload?.data ?? payload;

  if (typeof result === "string") {
    return {
      found: true,
      title: "Troubleshooting Solution",
      answer: result,
      steps: [],
      source: "Local Document RAG (Ollama)",
    };
  }

  const answer =
    result?.answer ??
    result?.solution ??
    result?.response ??
    result?.output ??
    result?.text ??
    result?.message ??
    payload?.answer ??
    payload?.message ??
    "";

  const steps = Array.isArray(result?.steps) ? result.steps : [];

  return {
    found: result?.found !== false,
    title: result?.title || "Recommended Troubleshooting Solution",
    answer: typeof answer === "string" ? answer : "",
    steps,
    source: result?.source || "Local Document RAG (Ollama)",
    sources: Array.isArray(result?.sources) ? result.sources : [],
    cached: Boolean(result?.cached),
  };
}

function App() {
  const [token, setToken] = useState(getToken());
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("iha_user") || "null");
    } catch {
      return null;
    }
  });

  const [activePage, setActivePage] = useState("overview");
  const [authMode, setAuthMode] = useState("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [tickets, setTickets] = useState([]);
  const [ticketForm, setTicketForm] = useState({
    title: "",
    description: "",
    category: "Hardware",
    priority: "Medium",
  });

  const [aiIssue, setAiIssue] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  const [documents, setDocuments] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const isStaff =
    user?.role === "admin" || user?.role === "technician";

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const loadTickets = useCallback(async () => {
    try {
      const data = await apiRequest("/api/tickets");
      const list = Array.isArray(data)
        ? data
        : data.tickets || data.data?.tickets || data.data || [];

      setTickets(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadDocuments = useCallback(async () => {
    if (!isStaff) {
      setDocuments([]);
      return;
    }

    try {
      const data = await apiRequest("/api/documents");
      const list = Array.isArray(data)
        ? data
        : data.documents || data.data?.documents || data.data || [];

      setDocuments(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message);
    }
  }, [isStaff]);

  useEffect(() => {
    if (token) {
      loadTickets();
      loadDocuments();
    }
  }, [token, loadTickets, loadDocuments]);

  async function handleAuth(event) {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const endpoint =
        authMode === "login"
          ? "/api/auth/login"
          : "/api/auth/register";

      const body =
        authMode === "login"
          ? {
              email: authForm.email,
              password: authForm.password,
            }
          : authForm;

      const data = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });

      const receivedToken =
        data.token || data.data?.token || data.result?.token;

      const receivedUser =
        data.user || data.data?.user || data.result?.user;

      if (!receivedToken) {
        throw new Error(
          data.message ||
            "Authentication succeeded, but the server did not return a token."
        );
      }

      localStorage.setItem("iha_token", receivedToken);
      setToken(receivedToken);

      if (receivedUser) {
        localStorage.setItem("iha_user", JSON.stringify(receivedUser));
        setUser(receivedUser);
      }

      setSuccess("Successfully logged in.");
      setActivePage("overview");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("iha_token");
    localStorage.removeItem("iha_user");
    setToken(null);
    setUser(null);
    setTickets([]);
    setDocuments([]);
    setAiResult(null);
    setActivePage("overview");
    clearMessages();
  }

  async function createTicket(event) {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      await apiRequest("/api/tickets", {
        method: "POST",
        body: JSON.stringify(ticketForm),
      });

      setTicketForm({
        title: "",
        description: "",
        category: "Hardware",
        priority: "Medium",
      });

      setSuccess("Ticket created successfully.");
      await loadTickets();
      setActivePage("tickets");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function updateTicketStatus(ticketId, status) {
    clearMessages();

    try {
      await apiRequest(`/api/tickets/${ticketId}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });

      setSuccess("Ticket status updated.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTicket(ticketId) {
    if (!window.confirm("Are you sure you want to delete this ticket?")) {
      return;
    }

    clearMessages();

    try {
      await apiRequest(`/api/tickets/${ticketId}`, {
        method: "DELETE",
      });

      setSuccess("Ticket deleted successfully.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleTroubleshoot(event) {
    event.preventDefault();
    clearMessages();
    setAiResult(null);

    if (!aiIssue.trim()) {
      setError("Please describe your technical issue first.");
      return;
    }

    setAiLoading(true);

    try {
      const data = await apiRequest("/api/ai/troubleshoot", {
        method: "POST",
        body: JSON.stringify({ issue: aiIssue.trim() }),
      });

      const normalized = normalizeAIResponse(data);

      setAiResult(normalized);

      if (!normalized.answer && normalized.steps.length === 0) {
        setError(
          "The AI service responded, but no readable solution was returned. Please check that your knowledge document is uploaded."
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAiLoading(false);
    }
  }

  async function uploadDocument(event) {
    event.preventDefault();
    clearMessages();

    if (!selectedFile) {
      setError("Please select a PDF or TXT document.");
      return;
    }

    if (!isStaff) {
      setError("Only technicians and administrators can upload documents.");
      return;
    }

    const extension = selectedFile.name.split(".").pop().toLowerCase();

    if (!["pdf", "txt"].includes(extension)) {
      setError("Only PDF and TXT files are supported.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("The file must be smaller than 10 MB.");
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("document", selectedFile);

      const data = await apiRequest("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      setSuccess(data.message || "Document uploaded successfully.");
      setSelectedFile(null);

      const fileInput = document.getElementById("knowledge-file");
      if (fileInput) fileInput.value = "";

      await loadDocuments();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  const navItems = [
    { id: "overview", label: "Overview", icon: "⌂" },
    { id: "create", label: "Create Ticket", icon: "+" },
    { id: "tickets", label: "My Tickets", icon: "▤" },
    { id: "ai", label: "AI Assistant", icon: "✧" },
    { id: "knowledge", label: "Knowledge Base", icon: "▣" },
  ];

  const openPage = (page) => {
    clearMessages();
    setActivePage(page);
  };

  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-logo">IHA</div>
          <h1>IT Helpdesk Assistance</h1>
          <p className="muted">
            Your intelligent technical support platform
          </p>

          {error && <div className="alert error">{error}</div>}
          {success && <div className="alert success">{success}</div>}

          <form onSubmit={handleAuth}>
            {authMode === "register" && (
              <label>
                Full Name
                <input
                  type="text"
                  value={authForm.name}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, name: e.target.value })
                  }
                  required
                  placeholder="Enter your name"
                />
              </label>
            )}

            <label>
              Email Address
              <input
                type="email"
                value={authForm.email}
                onChange={(e) =>
                  setAuthForm({ ...authForm, email: e.target.value })
                }
                required
                placeholder="Enter your email"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={authForm.password}
                onChange={(e) =>
                  setAuthForm({ ...authForm, password: e.target.value })
                }
                required
                placeholder="Enter your password"
              />
            </label>

            <button className="primary-btn full-btn" disabled={loading}>
              {loading
                ? "Please wait..."
                : authMode === "login"
                ? "Login"
                : "Create Account"}
            </button>
          </form>

          <p className="auth-switch">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}{" "}
            <button
              className="text-btn"
              onClick={() => {
                clearMessages();
                setAuthMode(
                  authMode === "login" ? "register" : "login"
                );
              }}
            >
              {authMode === "login" ? "Register" : "Login"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">IHA</div>
          <div>
            <h2>IT Helpdesk</h2>
            <span>Assistance Platform</span>
          </div>
        </div>

        <div className="sidebar-section">WORKSPACE</div>

        <nav className="navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${
                activePage === item.id ? "active" : ""
              }`}
              onClick={() => openPage(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-info">
            <div className="user-avatar">
              {(user?.name || user?.email || "U")
                .charAt(0)
                .toUpperCase()}
            </div>
            <div className="user-details">
              <strong>{user?.name || "User"}</strong>
              <span>{user?.role || "user"}</span>
            </div>
          </div>

          <button className="logout-btn" onClick={logout}>
            ↪ Logout
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <h2>
              {navItems.find((item) => item.id === activePage)?.label}
            </h2>
            <p>Welcome back, {user?.name || "User"}</p>
          </div>
          <span className="role-badge">
            {user?.role || "user"}
          </span>
        </header>

        <div className="page-content">
          {error && (
            <div className="alert error">
              {error}
              <button onClick={() => setError("")}>×</button>
            </div>
          )}

          {success && (
            <div className="alert success">
              {success}
              <button onClick={() => setSuccess("")}>×</button>
            </div>
          )}

          {activePage === "overview" && (
            <section>
              <div className="welcome-panel">
                <div>
                  <h1>IT Support Dashboard</h1>
                  <p>
                    Manage support requests and solve technical problems
                    with your AI-powered assistant.
                  </p>
                  <button
                    className="primary-btn"
                    onClick={() => openPage("create")}
                  >
                    + Create a Ticket
                  </button>
                </div>
                <div className="welcome-symbol">✧</div>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <span>Total Tickets</span>
                  <strong>{tickets.length}</strong>
                </div>
                <div className="stat-card">
                  <span>Open Tickets</span>
                  <strong>
                    {
                      tickets.filter(
                        (t) =>
                          String(t.status || "Open").toLowerCase() ===
                          "open"
                      ).length
                    }
                  </strong>
                </div>
                <div className="stat-card">
                  <span>In Progress</span>
                  <strong>
                    {
                      tickets.filter(
                        (t) =>
                          String(t.status || "").toLowerCase() ===
                          "in progress"
                      ).length
                    }
                  </strong>
                </div>
                <div className="stat-card">
                  <span>Resolved</span>
                  <strong>
                    {
                      tickets.filter(
                        (t) =>
                          String(t.status || "").toLowerCase() ===
                          "resolved"
                      ).length
                    }
                  </strong>
                </div>
              </div>

              <div className="quick-actions">
                <h2>Quick Actions</h2>
                <div className="quick-grid">
                  <button onClick={() => openPage("create")}>
                    <strong>＋</strong>
                    <span>Create Ticket</span>
                    <small>Report a technical problem</small>
                  </button>
                  <button onClick={() => openPage("tickets")}>
                    <strong>▤</strong>
                    <span>View Tickets</span>
                    <small>Track your support requests</small>
                  </button>
                  <button onClick={() => openPage("ai")}>
                    <strong>✧</strong>
                    <span>AI Assistant</span>
                    <small>Get document-based solutions</small>
                  </button>
                  <button onClick={() => openPage("knowledge")}>
                    <strong>▣</strong>
                    <span>Knowledge Base</span>
                    <small>View support documents</small>
                  </button>
                </div>
              </div>
            </section>
          )}

          {activePage === "create" && (
            <section className="panel">
              <h1>Create Support Ticket</h1>
              <p className="muted">
                Describe your technical problem so the support team can help.
              </p>

              <form onSubmit={createTicket} className="form-layout">
                <label>
                  Ticket Title
                  <input
                    value={ticketForm.title}
                    onChange={(e) =>
                      setTicketForm({
                        ...ticketForm,
                        title: e.target.value,
                      })
                    }
                    placeholder="Example: Laptop WiFi not working"
                    required
                  />
                </label>

                <label>
                  Category
                  <select
                    value={ticketForm.category}
                    onChange={(e) =>
                      setTicketForm({
                        ...ticketForm,
                        category: e.target.value,
                      })
                    }
                  >
                    <option>Hardware</option>
                    <option>Software</option>
                    <option>Network</option>
                    <option>Account</option>
                    <option>Other</option>
                  </select>
                </label>

                <label>
                  Priority
                  <select
                    value={ticketForm.priority}
                    onChange={(e) =>
                      setTicketForm({
                        ...ticketForm,
                        priority: e.target.value,
                      })
                    }
                  >
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                    <option>Critical</option>
                  </select>
                </label>

                <label>
                  Problem Description
                  <textarea
                    rows="6"
                    value={ticketForm.description}
                    onChange={(e) =>
                      setTicketForm({
                        ...ticketForm,
                        description: e.target.value,
                      })
                    }
                    placeholder="Explain what happened and what you have already tried..."
                    required
                  />
                </label>

                <button className="primary-btn" disabled={loading}>
                  {loading ? "Submitting..." : "Submit Ticket"}
                </button>
              </form>
            </section>
          )}

          {activePage === "tickets" && (
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h1>Support Tickets</h1>
                  <p className="muted">
                    Track and manage your support requests.
                  </p>
                </div>
                <button
                  className="primary-btn"
                  onClick={() => openPage("create")}
                >
                  + New Ticket
                </button>
              </div>

              {tickets.length === 0 ? (
                <div className="empty-state">
                  <h3>No tickets found</h3>
                  <p>Create a ticket to get technical support.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="ticket-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Category</th>
                        <th>Priority</th>
                        <th>Status</th>
                        {isStaff && <th>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {tickets.map((ticket) => (
                        <tr key={ticket._id || ticket.id}>
                          <td>
                            <strong>{ticket.title || "Untitled"}</strong>
                            <small className="ticket-description">
                              {ticket.description || ""}
                            </small>
                          </td>
                          <td>{ticket.category || "Other"}</td>
                          <td>{ticket.priority || "Medium"}</td>
                          <td>
                            {isStaff ? (
                              <select
                                value={ticket.status || "Open"}
                                onChange={(e) =>
                                  updateTicketStatus(
                                    ticket._id || ticket.id,
                                    e.target.value
                                  )
                                }
                              >
                                <option>Open</option>
                                <option>In Progress</option>
                                <option>Resolved</option>
                                <option>Closed</option>
                              </select>
                            ) : (
                              <span className="status-label">
                                {ticket.status || "Open"}
                              </span>
                            )}
                          </td>
                          {isStaff && (
                            <td>
                              <button
                                className="delete-btn"
                                onClick={() =>
                                  deleteTicket(ticket._id || ticket.id)
                                }
                              >
                                Delete
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button
                className="secondary-btn"
                onClick={loadTickets}
              >
                Refresh Tickets
              </button>
            </section>
          )}

          {activePage === "ai" && (
            <section className="ai-layout">
              <div className="panel">
                <h1>AI Troubleshooting Assistant</h1>
                <p className="muted">
                  Describe your technical issue. The assistant searches
                  your uploaded knowledge documents and generates a solution.
                </p>

                <form onSubmit={handleTroubleshoot}>
                  <label>
                    Describe your issue
                    <textarea
                      rows="7"
                      value={aiIssue}
                      onChange={(e) => setAiIssue(e.target.value)}
                      placeholder="Example: My laptop connects to WiFi but there is no internet access..."
                      required
                    />
                  </label>

                  <button
                    className="primary-btn"
                    disabled={aiLoading}
                  >
                    {aiLoading
                      ? "Searching Knowledge Base..."
                      : "✧ Get Troubleshooting Solution"}
                  </button>
                </form>
              </div>

              {aiLoading && (
                <div className="panel">
                  <p>Analyzing your issue and searching documents...</p>
                </div>
              )}

              {aiResult && (
                <div className="panel answer-panel">
                  <div className="answer-heading">
                    <span className="answer-icon">✧</span>
                    <div>
                      <h2>{aiResult.title}</h2>
                      <small>{aiResult.source}</small>
                    </div>
                  </div>

                  {aiResult.found === false && (
                    <p>
                      No matching solution was found in the available
                      knowledge documents.
                    </p>
                  )}

                  {aiResult.answer && (
                    <div className="ai-answer-text">
                      {aiResult.answer}
                    </div>
                  )}

                  {aiResult.steps.length > 0 && (
                    <div className="solution-steps">
                      <h3>Step-by-Step Solution</h3>
                      <ol>
                        {aiResult.steps.map((step, index) => (
                          <li key={index}>
                            {typeof step === "string"
                              ? step
                              : step.description ||
                                step.instruction ||
                                JSON.stringify(step)}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {aiResult.sources?.length > 0 && (
                    <div className="source-list">
                      <h3>Knowledge Sources</h3>
                      {aiResult.sources.map((source, index) => (
                        <p key={index}>
                          {typeof source === "string"
                            ? source
                            : source.documentName ||
                              source.filename ||
                              source.name ||
                              "Knowledge document"}
                        </p>
                      ))}
                    </div>
                  )}

                  {aiResult.cached && (
                    <small className="muted">
                      Retrieved from cache.
                    </small>
                  )}
                </div>
              )}
            </section>
          )}

          {activePage === "knowledge" && (
            <section className="panel">
              <h1>Knowledge Base</h1>
              <p className="muted">
                Documents used by the AI assistant to answer technical
                support questions.
              </p>

              {isStaff ? (
                <>
                  <form
                    onSubmit={uploadDocument}
                    className="upload-area"
                  >
                    <label htmlFor="knowledge-file">
                      Select a PDF or TXT document
                    </label>
                    <input
                      id="knowledge-file"
                      type="file"
                      accept=".pdf,.txt"
                      onChange={(e) =>
                        setSelectedFile(e.target.files?.[0] || null)
                      }
                    />

                    {selectedFile && (
                      <p>Selected: {selectedFile.name}</p>
                    )}

                    <button
                      className="primary-btn"
                      disabled={uploading}
                    >
                      {uploading
                        ? "Uploading and processing..."
                        : "Upload Knowledge Document"}
                    </button>
                  </form>

                  <div className="document-list">
                    <div className="section-heading">
                      <h2>Uploaded Documents</h2>
                      <button
                        className="secondary-btn"
                        onClick={loadDocuments}
                      >
                        Refresh
                      </button>
                    </div>

                    {documents.length === 0 ? (
                      <p className="muted">
                        No documents are currently listed.
                      </p>
                    ) : (
                      documents.map((doc, index) => (
                        <div
                          className="document-item"
                          key={doc._id || doc.id || index}
                        >
                          <span>▤</span>
                          <div>
                            <strong>
                              {doc.originalName ||
                                doc.filename ||
                                doc.name ||
                                "Knowledge Document"}
                            </strong>
                            <small>
                              {doc.status || "Available"}
                            </small>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <h3>Staff access required</h3>
                  <p>
                    Only technicians and administrators can upload and
                    manage knowledge documents.
                  </p>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
