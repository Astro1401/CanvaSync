const mongoose = require("mongoose");
require("dotenv").config();

const connectDB = async () => {
  try {
    const mongoUrl = process.env.MONGO_URL || process.env.MONGO_URI;

    if (!mongoUrl) {
      throw new Error("MONGO_URL is missing from the backend .env file");
    }

    await mongoose.connect(mongoUrl, {
      dbName: process.env.MONGO_DB_NAME || "whiteboardUser",
    });

    console.log(
      `MongoDB Connected: ${mongoose.connection.host}/${mongoose.connection.name}`
    );
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
