
import React, { useState } from "react";
import "./App.css";

function App() {
  const [tickets, setTickets] = useState([
    {
      id: 1,
      title: "Laptop not starting",
      category: "Hardware",
      priority: "High",
      status: "Open"
    },
    {
      id: 2,
      title: "Internet connection issue",
      category: "Network",
      priority: "Medium",
      status: "In Progress"
    },
    {
      id: 3,
      title: "Software installation",
      category: "Software",
      priority: "Low",
      status: "Resolved"
    }
  ]);

  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Hardware");
  const [priority, setPriority] = useState("Medium");

  // Create ticket
  const addTicket = (event) => {
    event.preventDefault();

    if (!title.trim()) {
      alert("Please enter a ticket title");
      return;
    }

    const newTicket = {
      id: Date.now(),
      title: title.trim(),
      category: category,
      priority: priority,
      status: "Open"
    };

    setTickets((previousTickets) => [
      ...previousTickets,
      newTicket
    ]);

    setTitle("");
    setCategory("Hardware");
    setPriority("Medium");
  };

  // Delete ticket
  const deleteTicket = (id) => {
    setTickets((previousTickets) =>
      previousTickets.filter((ticket) => ticket.id !== id)
    );
  };

  // Update ticket status
  const updateStatus = (id, newStatus) => {
    setTickets((previousTickets) =>
      previousTickets.map((ticket) =>
        ticket.id === id
          ? { ...ticket, status: newStatus }
          : ticket
      )
    );
  };

  // Search tickets
  const filteredTickets = tickets.filter((ticket) =>
    ticket.title.toLowerCase().includes(search.toLowerCase())
  );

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
      </aside>

      <main className="main-content">
        <header id="dashboard">
          <h1>IT Helpdesk Dashboard</h1>
          <p>Manage and track technical support requests.</p>
        </header>

        <section className="stats">
          <div className="stat-card">
            <h3>Total Tickets</h3>
            <h2>{tickets.length}</h2>
          </div>

          <div className="stat-card">
            <h3>Open Tickets</h3>
            <h2>
              {tickets.filter((ticket) => ticket.status === "Open").length}
            </h2>
          </div>

          <div className="stat-card">
            <h3>In Progress</h3>
            <h2>
              {tickets.filter((ticket) => ticket.status === "In Progress").length}
            </h2>
          </div>

          <div className="stat-card">
            <h3>Resolved</h3>
            <h2>
              {tickets.filter((ticket) => ticket.status === "Resolved").length}
            </h2>
          </div>
        </section>

        <section className="form-section" id="create">
          <h2>Create New Ticket</h2>

          <form onSubmit={addTicket}>
            <input
              type="text"
              placeholder="Enter issue title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />

            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="Hardware">Hardware</option>
              <option value="Software">Software</option>
              <option value="Network">Network</option>
              <option value="Other">Other</option>
            </select>

            <select
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>

            <button type="submit">Create Ticket</button>
          </form>
        </section>

        <section className="ticket-section" id="tickets">
          <h2>Support Tickets</h2>

          <input
            type="text"
            placeholder="Search tickets..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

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
                <tr key={ticket.id}>
                  <td>{ticket.title}</td>
                  <td>{ticket.category}</td>
                  <td>{ticket.priority}</td>
                  <td>
                    <select
                      value={ticket.status}
                      onChange={(event) =>
                        updateStatus(ticket.id, event.target.value)
                      }
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => deleteTicket(ticket.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredTickets.length === 0 && (
            <p>No tickets found.</p>
          )}
        </section>

        <section className="ai-section" id="ai">
          <h2>AI Troubleshooting Assistant</h2>
          <p>
            Get technical troubleshooting assistance using our local AI.
          </p>
          <button type="button" disabled>
            AI Assistant Coming Soon
          </button>
        </section>
      </main>
    </div>
  );
}

export default App;
