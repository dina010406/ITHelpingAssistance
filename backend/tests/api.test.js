
const request = require("supertest");
const jwt = require("jsonwebtoken");

// Mock database models so tests work without MongoDB.
jest.mock("../models/User", () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  create: jest.fn()
}));

jest.mock("../models/Ticket", () => ({
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn()
}));

// Mock AI so tests work without internet or Gemini.
jest.mock("../services/aiService", () => ({
  findSolution: jest.fn()
}));

const User = require("../models/User");
const Ticket = require("../models/Ticket");
const { findSolution } = require("../services/aiService");
const app = require("../app");

const USER_ID = "507f1f77bcf86cd799439011";
const OTHER_USER_ID = "507f1f77bcf86cd799439012";

const authenticatedUser = {
  _id: USER_ID,
  name: "Test User",
  email: "test@example.com",
  role: "user",
  isActive: true
};

const validTicket = {
  title: "Laptop WiFi problem",
  description: "My laptop connects to WiFi but has no internet.",
  category: "Network",
  priority: "High"
};

let token;

const createChain = (result) => {
  const chain = {
    populate: jest.fn(),
    sort: jest.fn()
  };

  chain.populate.mockReturnValue(chain);
  chain.sort.mockReturnValue(chain);

  // Make the chain awaitable.
  chain.then = (resolve, reject) =>
    Promise.resolve(result).then(resolve, reject);

  return chain;
};

describe("IT Helpdesk API - Automated Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    process.env.JWT_SECRET = "test-secret-key-for-jest";

    token = jwt.sign(
      { id: USER_ID },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    User.findById.mockResolvedValue(authenticatedUser);
  });

  // --------------------------------
  // HEALTH AND GENERAL API
  // --------------------------------

  test("Health endpoint should return 200", async () => {
    const response = await request(app).get("/api/health");

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("Unknown routes should return 404", async () => {
    const response = await request(app).get("/api/unknown");

    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
  });

  // --------------------------------
  // AUTHENTICATION TESTS
  // --------------------------------

  test("Registration should create a new account", async () => {
    User.findOne.mockResolvedValue(null);

    User.create.mockResolvedValue({
      _id: USER_ID,
      name: "Test User",
      email: "test@example.com",
      role: "user"
    });

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "TEST@example.com",
        password: "Password123"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toBeDefined();
    expect(response.body.user.email).toBe("test@example.com");

    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "test@example.com"
      })
    );
  });

  test("Registration should reject a short password", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "123"
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(User.create).not.toHaveBeenCalled();
  });

  test("Registration should reject an existing email", async () => {
    User.findOne.mockResolvedValue(authenticatedUser);

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "Password123"
      });

    expect(response.statusCode).toBe(409);
    expect(response.body.success).toBe(false);
  });

  test("Login should return a token for valid credentials", async () => {
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        ...authenticatedUser,
        comparePassword: jest.fn().mockResolvedValue(true)
      })
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "test@example.com",
        password: "Password123"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toBeDefined();
  });

  test("Login should reject invalid credentials", async () => {
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(null)
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "wrong@example.com",
        password: "WrongPassword123"
      });

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  // --------------------------------
  // AUTHORIZATION TESTS
  // --------------------------------

  test("Protected ticket endpoint should reject requests without a token", async () => {
    const response = await request(app).get("/api/tickets");

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("Protected ticket endpoint should reject an invalid token", async () => {
    const response = await request(app)
      .get("/api/tickets")
      .set("Authorization", "Bearer invalid-token");

    expect(response.statusCode).toBe(401);
  });

  // --------------------------------
  // TICKET TESTS
  // --------------------------------

  test("Authenticated user should create a ticket", async () => {
    Ticket.create.mockResolvedValue({
      _id: "ticket123",
      ...validTicket,
      createdBy: USER_ID
    });

    const response = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${token}`)
      .send(validTicket);

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.ticket.title).toBe(validTicket.title);
  });

  test("Ticket creation should reject invalid data", async () => {
    const response = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Bad",
        description: "Short",
        category: "Invalid"
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(Ticket.create).not.toHaveBeenCalled();
  });

  test("Authenticated user should retrieve their tickets", async () => {
    Ticket.find.mockReturnValue(
      createChain([
        {
          _id: "ticket123",
          ...validTicket,
          createdBy: USER_ID
        }
      ])
    );

    const response = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBe(1);
  });

  test("Ticket owner should update their ticket", async () => {
    const ticket = {
      _id: "ticket123",
      ...validTicket,
      createdBy: USER_ID,
      assignedTo: null,
      status: "Open",
      save: jest.fn().mockResolvedValue(true)
    };

    Ticket.findById.mockResolvedValue(ticket);

    const response = await request(app)
      .put("/api/tickets/ticket123")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Updated laptop WiFi problem"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(ticket.save).toHaveBeenCalled();
  });

  test("Ticket owner should delete their ticket", async () => {
    const ticket = {
      _id: "ticket123",
      createdBy: USER_ID,
      deleteOne: jest.fn().mockResolvedValue(true)
    };

    Ticket.findById.mockResolvedValue(ticket);

    const response = await request(app)
      .delete("/api/tickets/ticket123")
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(ticket.deleteOne).toHaveBeenCalled();
  });

  test("User should not delete another user's ticket", async () => {
    Ticket.findById.mockResolvedValue({
      _id: "ticket123",
      createdBy: OTHER_USER_ID,
      deleteOne: jest.fn()
    });

    const response = await request(app)
      .delete("/api/tickets/ticket123")
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);
    expect(response.body.success).toBe(false);
  });

  test("Missing ticket should return 404", async () => {
    Ticket.findById.mockResolvedValue(null);

    const response = await request(app)
      .delete("/api/tickets/missing")
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(404);
  });

  // --------------------------------
  // AI TROUBLESHOOTING TESTS
  // --------------------------------

  test("AI troubleshooting should return a solution", async () => {
    findSolution.mockResolvedValue({
      found: true,
      title: "WiFi Connection Problems",
      answer: "Check your network settings.",
      steps: ["Check WiFi", "Restart your router"],
      source: "Internal Knowledge Base",
      cached: false
    });

    const response = await request(app)
      .post("/api/ai/troubleshoot")
      .set("Authorization", `Bearer ${token}`)
      .send({
        issue: "My laptop has no internet connection"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.result.found).toBe(true);
    expect(findSolution).toHaveBeenCalled();
  });

  test("AI troubleshooting should reject an invalid issue", async () => {
    const response = await request(app)
      .post("/api/ai/troubleshoot")
      .set("Authorization", `Bearer ${token}`)
      .send({
        issue: "Bad"
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(findSolution).not.toHaveBeenCalled();
  });

  test("AI troubleshooting should require authentication", async () => {
    const response = await request(app)
      .post("/api/ai/troubleshoot")
      .send({
        issue: "My laptop has no internet connection"
      });

    expect(response.statusCode).toBe(401);
  });
});
