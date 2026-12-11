
const { createClient } = require("redis");

let redisClient = null;

const connectRedis = async () => {
  if (!process.env.REDIS_URL) {
    console.log("Redis URL not configured. Using database without cache.");
    return;
  }

  try {
    redisClient = createClient({
      url: process.env.REDIS_URL
    });

    redisClient.on("error", (error) => {
      console.error("Redis error:", error.message);
    });

    await redisClient.connect();

    console.log("Redis Connected Successfully");
  } catch (error) {
    console.error("Redis connection failed:", error.message);
    redisClient = null;
  }
};

const getRedis = () => redisClient;

module.exports = { connectRedis, getRedis };
