import { connection } from "next/server";
import connectDB from "@/lib/db";

export async function GET() {
  await connection();

  try {
    await connectDB();
    return Response.json({ ok: true, message: "DB connected" });
  } catch (error) {
    console.error("DB Healthcheck Error:", error);
    return Response.json(
      { ok: false, message: "Database connection failed" },
      { status: 500 },
    );
  }
}
