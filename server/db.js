const mongoose = require('mongoose');

let gfsBucket;

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/medicine-reminder';
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB Connected: ${conn.connection.host}`);

    // Initialize GridFS bucket
    gfsBucket = new mongoose.mongo.GridFSBucket(conn.connection.db, {
      bucketName: 'photos'
    });
    console.log('GridFS Bucket initialized as "photos"');
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

const getBucket = () => {
  if (!gfsBucket) {
    throw new Error('GridFS Bucket is not initialized yet. Wait for database connection.');
  }
  return gfsBucket;
};

module.exports = {
  connectDB,
  getBucket
};
