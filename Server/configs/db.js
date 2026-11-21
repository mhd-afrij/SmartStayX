// db.js — MongoDB/Mongoose connection setup and event handlers
import mongoose from 'mongoose'

// Connects to MongoDB via Mongoose with sensible timeouts and pool settings
const connectDB = async () => {
  try {
    const baseUri = process.env.MONGODB_URI
    if (!baseUri) {
      throw new Error('MONGODB_URI is not set')
    }

    mongoose.connection.on('connected', () => console.log('Database connected'))

    await mongoose.connect(baseUri, {
      dbName: 'SmartStayX',
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 120000,
      connectTimeoutMS: 10000,
      maxPoolSize: 10,
      retryWrites: true,
    })
  } catch (error) {
    // Never print the raw error: Mongoose can include the credential-bearing URI.
    console.error('Error connecting to the database:', error.message)
    throw error
  }
}

export default connectDB
