import mongoose from "mongoose";

let listenersAttached = false;

function hasDatabaseInUri(uri) {
  try {
    const parsed = new URL(uri);
    const pathname = parsed.pathname.replace(/^\/+/, "");
    return pathname.length > 0;
  } catch {
    return false;
  }
}

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not defined");
  }

  // Reuse active or in-progress connection
  if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
    return mongoose.connection;
  }

  if (!listenersAttached) {
    mongoose.connection.on("connected", () => {
      console.log("MongoDB connected");
    });
    mongoose.connection.on("error", (err) => {
      console.error("MongoDB connection error:", err.message);
    });
    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB disconnected");
    });
    listenersAttached = true;
  }

  const options = {
    maxPoolSize: 10,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  };

  if (!hasDatabaseInUri(uri)) {
    options.dbName = process.env.MONGODB_DB_NAME || "genacfix-auth";
  }

  await mongoose.connect(uri, options);
  return mongoose.connection;
};

export default connectDB;
