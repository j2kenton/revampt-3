import { combineReducers } from 'redux';
import { counterReducer } from './features/counter/reducer';
import { authReducer } from './features/auth/reducer';
import { ordersReducer } from './features/orders/reducer';

// Combine all feature reducers
export const rootReducer = combineReducers({
  counter: counterReducer,
  auth: authReducer,
  orders: ordersReducer,
});

// Export the root state type
export type RootState = ReturnType<typeof rootReducer>;
