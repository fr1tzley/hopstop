import mongoose from "mongoose";

const poiSchema = new mongoose.Schema(
	{
		placeId: {
			type: String,
			required: true,
		},
        formattedAddress: {
            type: String,
            required: false,
        },
		displayName: {
			text: {
				type: String,
				required: false,
			},
			languageCode: {
				type: String,
				required: false
			}
		},
		rating: {
			type: Number,
			required: false,
		},
		editorialSummary: {
			text: {
				type: String,
				required: false,
			},
			languageCode: {
				type: String,
				required: false
			}
		},
		location: {
			lat: {
				type: Number,
				required: false,
			},
			lng: {
				type: Number,
				required: false,
			}
		},
		googleMapsUri: {
			type: String,
			required: false
		},
		category: {
			type: String,
			required: false
		},
		priceLevel: {
			type: mongoose.SchemaTypes.Mixed,
			required: false
		},
		generativeSummary: {
			overview: {
				text: {
					type: String,
					required: false,
				},
				languageCode: {
					type: String,
					required: false
				}
			},
			disclosureText: {
				text: {
					type: String,
					required: false,
				},
				languageCode: {
					type: String,
					required: false
				}
			},
			overviewFlagContentUri: {
				type: String,
				required: false
			}
		},
		regularOpeningHours: {
			periods: [{
				open: {
					day: {
						type: Number,
						required: false
					},
					hour: {
						type: Number,
						required: false
					},
					minute: {
						type: Number,
						required: false
					}
				},
				close: {
					day: {
						type: Number,
						required: false
					},
					hour: {
						type: Number,
						required: false
					},
					minute: {
						type: Number,
						required: false
					}
				}
			}]
		}
	},
	{ strict: false }
);

const Poi = mongoose.model("POI", poiSchema);

export default Poi;