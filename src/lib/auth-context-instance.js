import { createContext } from 'react';

// Isolated so HMR reloads of AuthContext.jsx never recreate this object.
// Both AuthProvider and useAuth must import from here to share the same reference.
export const AuthContext = createContext(null);
