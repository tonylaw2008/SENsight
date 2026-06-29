// Demo user context for prototype - simulates role-based access
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Fallback values used only before auth hydration completes or in pure prototype mode.
// Once authenticated, AppLayout syncs the real auth user's email and name into this store.

const useDemoUser = create(
  persist(
    (set) => ({
      currentRole: 'class_teacher',
      userName: '李老師',
      userEmail: 'demo@school.hk',
      assignedClass: '2A',
      assignedSubject: '中文',
      setRole: (role) => set({ currentRole: role }),
      setUserName: (name) => set({ userName: name }),
      setUserEmail: (email) => set({ userEmail: email }),
    }),
    {
      name: 'demo-user-store',
      partialize: (state) => ({
        currentRole: state.currentRole,
        userName: state.userName,
        userEmail: state.userEmail,
        assignedClass: state.assignedClass,
        assignedSubject: state.assignedSubject,
      }),
    },
  ),
);

export default useDemoUser;