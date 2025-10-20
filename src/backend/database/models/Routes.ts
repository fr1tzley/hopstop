import mongoose from "mongoose";
import Poi from "./POIs";

const routeSchema = new mongoose.Schema(
	{
		startDest: {
			type: String,
			required: true,
            
		},
        startCoord: {
            latitude: {
				type: Number,
				required: true,
			},
			longitude: {
				type: Number,
				required: true,
			}
        },
        endDest: {
            type: String,
            required: true,
        },
        endCoord: {
            latitude: {
				type: Number,
				required: true,
			},
			longitude: {
				type: Number,
				required: true,
			}
        },
		pois: [{
			type: String,
			required: true,
            ref: Poi
		}],
        name: {
            type: String,
            required: false,
        },
        routeData: {
            type: mongoose.SchemaTypes.Mixed,
            required: true,
        }
	},
	{ strict: false });

const Route = mongoose.model("Route", routeSchema);

export default Route;