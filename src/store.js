import { createContext, useContext } from 'react';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export const initialState = {
  issueMap: {},
  issueList: [],
  files: [],          // [{name, buf, pageCount, issueKey, cands:{id→cand}}]
  fi: -1,
  page: 1,
  scale: 1.5,
  selId: null,
  drawMode: false,
  history: [],
  manCount: 0,
  currentFolderKey: null,
  jp2Spec: null,
  outputDir: null,
  pythonReady: false,
  pythonVersion: '',
  detecting: false,
  applying: false,
  progress: 0,
};

export function reducer(state, action) {
  switch (action.type) {

    case 'LOAD_EXCEL': {
      const { issueMap, issueList } = action;
      const files = state.files.map(f => ({
        ...f,
        issueKey: matchFileKey(f.name, state.currentFolderKey, issueMap),
      }));
      return { ...state, issueMap, issueList, files };
    }

    case 'ADD_FILE': {
      const { file } = action;
      return {
        ...state,
        files: [...state.files, {
          ...file,
          issueKey: matchFileKey(file.name, state.currentFolderKey, state.issueMap),
          cands: {},
        }],
      };
    }

    case 'SET_PAGE_COUNT': {
      return {
        ...state,
        files: state.files.map((f, i) => i === action.fi ? { ...f, pageCount: action.pageCount } : f),
      };
    }

    case 'SELECT_FILE':
      return { ...state, fi: action.fi, page: 1, selId: null, drawMode: false };

    case 'SET_PAGE':
      return { ...state, page: action.page, selId: null };

    case 'SET_SCALE':
      return { ...state, scale: action.scale };

    case 'SET_SEL_ID':
      return { ...state, selId: action.selId };

    case 'SET_DRAW_MODE':
      return { ...state, drawMode: action.drawMode };

    case 'SET_FOLDER_KEY': {
      const key = action.key;
      const files = state.files.map(f => ({
        ...f,
        issueKey: matchFileKey(f.name, key, state.issueMap),
        cands: {},
      }));
      return { ...state, currentFolderKey: key, files };
    }

    case 'SET_FILE_ISSUE': {
      const { fi, issueKey } = action;
      return {
        ...state,
        files: state.files.map((f, i) => i === fi ? { ...f, issueKey, cands: {} } : f),
      };
    }

    case 'SET_CAND': {
      const { fi, id, cand } = action;
      return {
        ...state,
        files: state.files.map((f, i) =>
          i === fi ? { ...f, cands: { ...f.cands, [id]: cand } } : f
        ),
      };
    }

    case 'SET_CAND_STATUS': {
      const { fi, id, status } = action;
      const f = state.files[fi];
      if (!f?.cands[id]) return state;
      return {
        ...state,
        files: state.files.map((file, i) =>
          i === fi
            ? { ...file, cands: { ...file.cands, [id]: { ...file.cands[id], status } } }
            : file
        ),
      };
    }

    case 'DELETE_CAND': {
      const { fi, id } = action;
      const cands = { ...state.files[fi].cands };
      delete cands[id];
      return {
        ...state,
        files: state.files.map((f, i) => i === fi ? { ...f, cands } : f),
      };
    }

    case 'SET_CANDS': {
      return {
        ...state,
        files: state.files.map((f, i) => i === action.fi ? { ...f, cands: action.cands } : f),
      };
    }

    case 'BULK_STATUS': {
      const { fi, mode } = action;
      const f = state.files[fi];
      if (!f) return state;
      const cands = Object.fromEntries(
        Object.entries(f.cands).map(([id, c]) => {
          if (c.status !== 'pending') return [id, c];
          if (mode === 'confirm') return [id, { ...c, status: 'confirmed' }];
          if (mode === 'reject')  return [id, { ...c, status: 'rejected' }];
          if (mode === 'auto' && !c.isManual) return [id, { ...c, status: 'confirmed' }];
          return [id, c];
        })
      );
      return {
        ...state,
        files: state.files.map((f, i) => i === fi ? { ...f, cands } : f),
      };
    }

    case 'PUSH_HISTORY': {
      return { ...state, history: [...state.history, action.entry].slice(-50) };
    }

    case 'UNDO': {
      if (!state.history.length) return state;
      const history = [...state.history];
      const h = history.pop();
      let files = state.files;

      if (h.type === 'add') {
        const cands = { ...files[h.fi].cands };
        delete cands[h.id];
        files = files.map((f, i) => i === h.fi ? { ...f, cands } : f);
      } else if (h.type === 'status' && files[h.fi]?.cands[h.id]) {
        files = files.map((f, i) =>
          i === h.fi
            ? { ...f, cands: { ...f.cands, [h.id]: { ...f.cands[h.id], status: h.prev } } }
            : f
        );
      } else if (h.type === 'delete') {
        files = files.map((f, i) =>
          i === h.fi ? { ...f, cands: { ...f.cands, [h.id]: h.cand } } : f
        );
      }
      return { ...state, history, files };
    }

    case 'INC_MAN_COUNT':
      return { ...state, manCount: state.manCount + 1 };

    case 'SET_JP2_SPEC':
      return { ...state, jp2Spec: action.spec };

    case 'SET_OUTPUT_DIR':
      return { ...state, outputDir: action.dir };

    case 'SET_PYTHON':
      return { ...state, pythonReady: action.ready, pythonVersion: action.version };

    case 'SET_DETECTING':
      return { ...state, detecting: action.detecting, progress: action.detecting ? 0 : state.progress };

    case 'SET_APPLYING':
      return { ...state, applying: action.applying, progress: action.applying ? 0 : state.progress };

    case 'SET_PROGRESS':
      return { ...state, progress: action.progress };

    default:
      return state;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function matchFileKey(name, folderKey, issueMap) {
  if (folderKey && issueMap[folderKey]) return folderKey;

  for (const d10 of (name.match(/\d{10}/g) || [])) {
    const dk = d10.slice(0, 8);
    const y = +dk.slice(0, 4), mo = +dk.slice(4, 6), dy = +dk.slice(6, 8);
    if (y >= 1960 && y <= 2030 && mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31 && issueMap[dk])
      return dk;
  }
  for (const d8 of (name.match(/\d{8}/g) || [])) {
    const y = +d8.slice(0, 4), mo = +d8.slice(4, 6), dy = +d8.slice(6, 8);
    if (y >= 1960 && y <= 2030 && mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31 && issueMap[d8])
      return d8;
  }
  return null;
}

export function countByStatus(files, status) {
  return files.reduce((n, f) => n + Object.values(f.cands).filter(c => c.status === status).length, 0);
}

export function countManual(files) {
  return files.reduce((n, f) => n + Object.values(f.cands).filter(c => c.isManual).length, 0);
}

export function norm(s) {
  return String(s || '').toLowerCase().replace(/^\(+|\)+$/g, '').trim();
}
