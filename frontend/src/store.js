import { create } from 'zustand';

export const useStore = create((set) => ({
  flags: {},
  connectionStatus: 'connecting',
  latencyMs: 0,
  serverId: null,

  setInitialState: (flags) => set({ flags }),
  
  updateFlag: (flagName, value) => 
    set((state) => ({ 
      flags: { ...state.flags, [flagName]: value } 
    })),
    
  registerPong: (timestamp, serverId) => 
    set({ 
      latencyMs: Date.now() - timestamp,
      serverId 
    })
}));
