import { createSlice } from "@reduxjs/toolkit";
import { Point } from "../../backend/utils/models";

const destinationSlice = createSlice({
    name: "destination",
    initialState: {
        startDest: "Vancouver, BC, Canada",
        startCoord: {
            latitude: 49.2827291, 
            longitude: -123.1207375
        } as Point,
        endDest: "Seattle, WA, USA",
        endCoord: {
            latitude: 47.6061389, 
            longitude: -122.3328481
        } as Point
    },
    reducers: {
        changeStartDestination( state, action ) {
            state.startDest = action.payload.startDest;
            state.startCoord = action.payload.coordinate;
        },
        changeEndDestination( state, action ) {
            state.endDest = action.payload.endDest;
            state.endCoord = action.payload.coordinate;
        },
    },
});

export const { changeStartDestination, changeEndDestination } = destinationSlice.actions;

export default destinationSlice.reducer;