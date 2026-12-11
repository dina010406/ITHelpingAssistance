
const request = require("supertest");
const app = require("../app");

describe("IT Helpdesk API Tests", () => {

  test("Health endpoint should return 200", async () => {
    const response = await request(app)
      .get("/api/health");

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("Protected ticket endpoint should reject requests without a token", async () => {
    const response = await request(app)
      .get("/api/tickets");

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("Unknown routes should return 404", async () => {
    const response = await request(app)
      .get("/api/unknown");

    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
  });

});
