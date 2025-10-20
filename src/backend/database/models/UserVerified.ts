import User from "./Users"
import mongoose from "mongoose";

const userVerifiedSchema = new mongoose.Schema(
    {
        userId: { 
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            ref: User
        },
        uuid: {
            type: String,
            required: true,
        },
        isVerified: {
            type: Boolean,
            required: true,
        }
    }
)

const UserVerified = mongoose.model("UserVerified", userVerifiedSchema)

export default UserVerified;