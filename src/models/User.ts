/* ============================================================
   src/models/User.ts
   Mongoose User model.
   Fields cover: auth, email verification, password reset.
   ============================================================ */
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUser extends Document {
  username:                   string;
  email:                      string;
  password:                   string;

  // Email verification
  isVerified:                 boolean;
  verifyToken:                string | undefined;
  verifyTokenExpiry:          Date   | undefined;

  // Password reset
  forgotPasswordToken:        string | undefined;
  forgotPasswordTokenExpiry:  Date   | undefined;

  createdAt:                  Date;
  updatedAt:                  Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: {
      type:     String,
      required: [true, "Username is required"],
      trim:     true,
    },
    email: {
      type:     String,
      required: [true, "Email is required"],
      unique:   true,
      lowercase: true,
      trim:     true,
    },
    password: {
      type:     String,
      required: [true, "Password is required"],
    },

    // Email verification
    isVerified:        { type: Boolean, default: false },
    verifyToken:       { type: String  },
    verifyTokenExpiry: { type: Date    },

    // Password reset
    forgotPasswordToken:       { type: String },
    forgotPasswordTokenExpiry: { type: Date   },
  },
  { timestamps: true }
);

// Prevent model re-compilation in Next.js hot-reload
const User: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>("User", UserSchema);

export default User;
