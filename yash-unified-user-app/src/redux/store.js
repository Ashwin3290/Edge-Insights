import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import autoMergeLevel2 from 'redux-persist/lib/stateReconciler/autoMergeLevel2';
import createSagaMiddleware from 'redux-saga';
import chatReducer from "./features/chat/chatSlice"; // uses thunk
import notificationsReducer from "./features/notifications/notificationsSlice"; // uses saga
import { watchNotificationWS } from './features/notifications/notificationsSaga';
import workspaceReducer from "./features/workspace/workspaceSlice"

const rootReducer = combineReducers({
  chat: chatReducer,
  notifications: notificationsReducer,
  workspace: workspaceReducer
});

const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['chat', 'workspace'],
  version: 2, // Increment when adding new state properties
  stateReconciler: autoMergeLevel2, // Merges 2 levels deep, preserving new initial state properties
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

// Create saga middleware
const sagaMiddleware = createSagaMiddleware();

export const store = configureStore({
  reducer: persistedReducer,
  // Don't disable thunk; keep both middlewares
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      // Do NOT disable thunk!
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }).concat(sagaMiddleware), // Add saga after thunk
});

sagaMiddleware.run(watchNotificationWS);

export const persistor = persistStore(store);

export default store;