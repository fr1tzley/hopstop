import mongoose from "mongoose";
import Route from "./Routes";
import Poi from "./POIs";

const userSchema = new mongoose.Schema(
	{
		email: {
			type: String,
			required: true,
            
		},
		tokenVersion: {
			type: Number,
			required: true,
		},
        name: {
            type: String,
            required: true,
        },
		password: {
			password: {
				type: String,
				required: true,
			},
			salt: {
				type: String,
				required: true,
			},
			keylen: {
				type: Number,
				required: true,
			}
		},
		savedRoutes: [{
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            ref: Route
        }],
		likedPois: [{
            type: String,
            required: true,
            ref: Poi
        }]
	}
);

const User = mongoose.model("User", userSchema);

export default User;