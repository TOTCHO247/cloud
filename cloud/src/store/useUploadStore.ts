import { create } from 'zustand';

export interface UploadFile {
  id: string;
  name: string;
  size: number;
  loaded: number;
  progress: number;
  speed: number; // bytes per second
  status: 'uploading' | 'success' | 'error' | 'cancelled';
  errorMsg?: string;
  xhr?: XMLHttpRequest; // used to cancel if needed
}

interface UploadState {
  uploads: Record<string, UploadFile>;
  showDrawer: boolean;
  
  // Actions
  addUpload: (id: string, name: string, size: number, xhr?: XMLHttpRequest) => void;
  updateUploadProgress: (id: string, loaded: number, speed: number) => void;
  markUploadSuccess: (id: string) => void;
  markUploadError: (id: string, errorMsg: string) => void;
  cancelUpload: (id: string) => void;
  clearCompleted: () => void;
  toggleDrawer: (open?: boolean) => void;
}

export const useUploadStore = create<UploadState>((set, get) => ({
  uploads: {},
  showDrawer: false,

  addUpload: (id: string, name: string, size: number, xhr?: XMLHttpRequest) => {
    set(state => ({
      uploads: {
        ...state.uploads,
        [id]: {
          id,
          name,
          size,
          loaded: 0,
          progress: 0,
          speed: 0,
          status: 'uploading',
          xhr
        }
      },
      showDrawer: true
    }));
  },

  updateUploadProgress: (id: string, loaded: number, speed: number) => {
    set(state => {
      const existing = state.uploads[id];
      if (!existing) return state;

      const progress = Math.min(Math.round((loaded / existing.size) * 100), 99); // max 99 until marked success

      return {
        uploads: {
          ...state.uploads,
          [id]: {
            ...existing,
            loaded,
            progress,
            speed
          }
        }
      };
    });
  },

  markUploadSuccess: (id: string) => {
    set(state => {
      const existing = state.uploads[id];
      if (!existing) return state;

      return {
        uploads: {
          ...state.uploads,
          [id]: {
            ...existing,
            progress: 100,
            status: 'success',
            xhr: undefined
          }
        }
      };
    });
  },

  markUploadError: (id: string, errorMsg: string) => {
    set(state => {
      const existing = state.uploads[id];
      if (!existing) return state;

      return {
        uploads: {
          ...state.uploads,
          [id]: {
            ...existing,
            status: 'error',
            errorMsg,
            xhr: undefined
          }
        }
      };
    });
  },

  cancelUpload: (id: string) => {
    const upload = get().uploads[id];
    if (upload) {
      if (upload.xhr) {
        upload.xhr.abort();
      }
      set(state => ({
        uploads: {
          ...state.uploads,
          [id]: {
            ...upload,
            status: 'cancelled',
            xhr: undefined
          }
        }
      }));
    }
  },

  clearCompleted: () => {
    set(state => {
      const activeUploads: Record<string, UploadFile> = {};
      Object.entries(state.uploads).forEach(([key, val]) => {
        if (val.status === 'uploading') {
          activeUploads[key] = val;
        }
      });
      return { uploads: activeUploads };
    });
  },

  toggleDrawer: (open?: boolean) => {
    set(state => ({ showDrawer: open !== undefined ? open : !state.showDrawer }));
  }
}));
