import mongoose from "mongoose";
let p: Promise<typeof mongoose> | null = null;
export function db() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  return (p ??= mongoose.connect(uri).catch((e) => { p = null; throw e; }));
}
export const month = () => new Date().toISOString().slice(0, 7); // UTC calendar month
