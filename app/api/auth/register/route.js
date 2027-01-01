// app/api/auth/register/route.js
import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import User from "../../../models/User";
import connectDB from "../../../lib/mongodb";
import { sendEmailVerification } from "../../../lib/emailVerification";

export async function POST(req) {
  try {
    await connectDB();
    const { name, email: rawEmail, password, phone } = await req.json();
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, message: "All fields required" },
        { status: 400 }
      );
    }

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, message: "Enter a valid email address." }, { status: 400 });
    }

    const existingUser = await User.findOne({ email: { $eq: email } }).collation({ locale: "en", strength: 2 });
    if (existingUser) {
      return NextResponse.json(
        { success: false, message: "Email already registered" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone: phone || "",
      role: "customer",
      emailVerificationRequired: true,
    });

    const userObj = user.toObject ? user.toObject() : user;
    if (userObj.password) delete userObj.password;

    const verificationEmailSent = await sendEmailVerification(user).then((result) => result === "sent").catch(() => false);

    return NextResponse.json({ success: true, user: userObj, verificationEmailSent }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json({ success: false, message: "Email already registered" }, { status: 400 });
    }
    console.error("Registration failed:", error.name);
    return NextResponse.json(
      { success: false, message: "Server error" },
      { status: 500 }
    );
  }
}
