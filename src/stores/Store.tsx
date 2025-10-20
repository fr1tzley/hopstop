import { configureStore } from "@reduxjs/toolkit";
import destinationReducer from "./slices/DestinationSlice";
import userReducer from "./slices/UserSlice";
import routeReducer from "./slices/RouteSlice";
import routeIdReducer from "./slices/RouteIdSlice"
import userPreferenceReducer from "./slices/UserPreferenceSlice";
import routeNameReducer from "./slices/RouteNameSlice"
import { persistStore, persistReducer } from 'redux-persist'
import storage from 'redux-persist/lib/storage'

const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['destination', 'route', 'routeId', 'routeName'] // Only persist these slices
}

const rootReducer = {
  destination: destinationReducer,
  user: userReducer,
  route: routeReducer,
  routeId: routeIdReducer,
  preferences: userPreferenceReducer,
  routeName: routeNameReducer,
}

const persistedReducer = persistReducer(persistConfig, (state: any, action: any) => {
  return {
    destination: destinationReducer(state?.destination, action),
    user: userReducer(state?.user, action),
    route: routeReducer(state?.route, action),
    routeId: routeIdReducer(state?.routeId, action),
    preferences: userPreferenceReducer(state?.preferences, action),
    routeName: routeNameReducer(state?.routeName, action),
  }
})

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }),
})

export const persistor = persistStore(store)



export type RootState = ReturnType<typeof store.getState>;
