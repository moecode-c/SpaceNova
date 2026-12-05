import mongoose from 'mongoose';

/** Connect, then wait until every index exists, so a unique rule holds from the first request. */
export async function connectDb(url) {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 5000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}
