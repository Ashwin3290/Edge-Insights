
export const routes = {
  HOME: "/",
  LAYOUT: "/home",
  USER_CHAT: "/chat",
  USER_TEAMS: "/teams",
  USER_AGENTS: "/agents",
  USER_WORKSPACE: "/workspace",
  OBSERVABILITY_REPORTS: "/reports",
  USER_ACCOUNT: "/account",
  USER_GUIDE: "/guide",
  USER_FEEDBACK: "/feedback",
  USER_NOTIFICATIONS: "/notifications",
  USER_SUPPORT: "/support",
  LOGIN: "/login",
  LOGOUT: "/redirect",
  // EXAMPLE: "/example",
};

const ENV_NAME = process.env.REACT_APP_ENV_NAME;
export const brand = {
  NAME: ENV_NAME ? `NIA${ENV_NAME}` : "NIA",
};



export const AGNET_PLATFORM_ISSUE_SUBJECT_LIST = [
  { id: 'platform_new_team', name: 'Request for new team' },
  { id: 'platform_add_users', name: 'Add more users to team' },
  { id: 'platform_token_credits', name: 'Request for more token credits' }
];

export const mimetypes = {
  pdf: {
    "application/pdf": "application/pdf",
  },
  doc: {
    "application/msword": "application/msword",
  },
  docx: {
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  txt: {
    "text/plain": "text/plain",
  },
  csv: {
    "text/csv": "text/csv",
  },
  xls: {
    "application/vnd.ms-excel": "application/vnd.ms-excel",
  },
  xlsx: {
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
  ppt: {
    "application/vnd.ms-powerpoint": "application/vnd.ms-powerpoint",
  },
  pptx: {
    "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
  zip: {
    "application/zip": "application/zip",
    "application/x-zip-compressed": "application/x-zip-compressed",
    "application/x-zip": "application/x-zip",
    "multipart/x-zip": "multipart/x-zip",
    "application/x-7z-compressed": "application/x-7z-compressed",
    "application/x-rar-compressed": "application/x-rar-compressed",
    "application/vnd.rar": "application/vnd.rar",
    "application/x-bzip2": "application/x-bzip2",
    "application/x-gzip": "application/x-gzip",
    "application/gzip": "application/gzip",
    "application/x-xz": "application/x-xz",
    "application/x-tar": "application/x-tar",
  },
  image: {
    "image/png": "image/png",
    "image/jpeg": "image/jpeg",
    "image/jpg": "image/jpg",
    "image/gif": "image/gif",
    "image/webp": "image/webp",
    "image/svg+xml": "image/svg+xml"
  },
  video: {
    "video/mp4": "video/mp4",
    "video/mp4-x": "video/x-mp4",
    "video/mp4-m4v": "video/x-m4v",
    "video/mp4-app": "application/mp4",
    "video/mov": "video/quicktime",
    "video/mov-x": "video/x-quicktime",
    "video/avi": "video/x-msvideo",
    "video/avi-plain": "video/avi",
    "video/avi-ms": "video/msvideo",
    "video/mkv": "video/x-matroska",
    "video/mkv-alt": "video/matroska",
    "video/webm": "video/webm",
    "video/webm-audio": "audio/webm",
    "video/mpeg": "video/mpeg",
    "video/mpeg-x": "video/x-mpeg",
    "video/mpeg-x2": "video/x-mpeg2",
    "video/mpeg-app": "application/mpeg",
    "video/ogg": "video/ogg",
    "video/ogg-audio": "audio/ogg",
    "video/ogg-app": "application/ogg",
    "video/3gpp": "video/3gpp",
    "video/3gpp2": "video/3gpp2",
    "video/3gpp-audio": "audio/3gpp",
    "video/3gpp2-audio": "audio/3gpp2",
    "video/x-flv": "video/x-flv",
    "video/flv": "video/flv",
    "video/flv-app": "application/x-flash-video",
    "video/x-ms-wmv": "video/x-ms-wmv",
    "video/wmv": "video/wmv",
    "video/wmv-x": "video/x-wmv",
    "video/wmv-app": "application/x-ms-wmv",
  },
  md: { "text/markdown": "text/markdown" },
  py: { "text/x-python": "text/x-python" },
  java: { "text/x-java": "text/x-java" },
  js: { "text/javascript": "text/javascript" },
  ts: { "text/typescript": "text/typescript" },
  sql: {
    "text/x-sql": "text/x-sql",
    "application/sql": "application/sql",
    "application/x-sql": "application/x-sql"
  },
  c: {
    "text/x-c": "text/x-c",
    "text/x-csrc": "text/x-csrc",
    "text/x-chdr": "text/x-chdr",
    "text/x-c++src": "text/x-c++src",
    "text/x-c++hdr": "text/x-c++hdr",
    "text/x-objcsrc": "text/x-objcsrc",
    "text/x-objc++src": "text/x-objc++src",
    "text/x-cppsrc": "text/x-cppsrc",
    "application/x-csharp": "application/x-csharp"
  },
  cs: { "text/x-csharp": "text/x-csharp" },
  go: { "text/x-go": "text/x-go", "application/x-go": "application/x-go" },
  rs: { "text/x-rust": "text/x-rust" },
  rb: { "text/x-ruby": "text/x-ruby" },
  php: { "text/x-php": "text/x-php" },
  html: { "text/html": "text/html" },
  css: { "text/css": "text/css" },
  json: { "application/json": "application/json" },
  xml: {
    "application/xml": "application/xml",
    "text/xml": "text/xml"
  },
  yaml: {
    "text/x-yaml": "text/x-yaml",
    "application/x-yaml": "application/x-yaml"
  },
};

// Allowed file types for workspace uploads (knowledge base & chat uploads)
export const ALLOWED_FILE_MIME_TYPES = [
  ...Object.values(mimetypes).flatMap(category => Object.keys(category))
];

// Accept string for HTML file inputs and Ant Design Upload components
export const ALLOWED_FILE_ACCEPT = '.pdf,.doc,.docx,.txt,.csv,.xls,.xlsx,.ppt,.pptx,.zip,.png,.jpg,.jpeg,.gif,.webp,.svg,.mp4,.mov,.avi,.mkv,.webm,.md,.py,.java,.js,.ts,.sql,.c,.cpp,.h,.cs,.go,.rs,.rb,.php,.html,.css,.json,.xml,.yaml,.yml';

const EXTENSION_MIME_MAP = {
  c: 'text/x-c',
  h: 'text/x-chdr',
  cpp: 'text/x-c++src',
  cc: 'text/x-c++src',
  cxx: 'text/x-c++src',
  hpp: 'text/x-c++hdr',
  hxx: 'text/x-c++hdr',
  m: 'text/x-objcsrc',
  mm: 'text/x-objc++src',
  cs: 'text/x-csharp',
  go: 'text/x-go',
  rs: 'text/x-rust',
  rb: 'text/x-ruby',
  php: 'text/x-php',
  py: 'text/x-python',
  java: 'text/x-java',
  js: 'text/javascript',
  ts: 'text/typescript',
  sql: 'text/x-sql',
  md: 'text/markdown',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  json: 'application/json',
  xml: 'application/xml',
  yaml: 'text/x-yaml',
  yml: 'text/x-yaml',
  txt: 'text/plain',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  csv: 'text/csv',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
};

export const resolveFileType = (file) => {
  if (file?.type) return file.type;
  const ext = (file?.name || '').split('.').pop().toLowerCase();
  return EXTENSION_MIME_MAP[ext] || 'application/octet-stream';
};

// Rewrite loopback hosts in build-time env URLs to the page's current hostname
// so the UI works when accessed from another device on the LAN.
const rewriteLoopback = (url) => {
  if (!url || typeof window === 'undefined') return url;
  const pageHost = window.location && window.location.hostname;
  if (!pageHost || pageHost === 'localhost' || pageHost === '127.0.0.1') return url;
  return url.replace(/(\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/i, `$1${pageHost}`);
};

const APP_WEBSOCKET_URL = rewriteLoopback(process.env.REACT_APP_WEBSOCKET_URL);
const KEYCLOAK_URL = rewriteLoopback(process.env.REACT_APP_KEYCLOAK_URL);
const KEYCLOAK_URL_AUTH = rewriteLoopback(process.env.REACT_APP_KEYCLOAK_URL_AUTH);
const BACKEND_URL = rewriteLoopback(process.env.REACT_APP_BACKEND_URL);
const PROMPT_ENHANCER_BACKEND_URL = rewriteLoopback(process.env.REACT_APP_PROMPT_ENHANCER_BACKEND_URL);
const BLOCK_ALL_CONSOLE = process.env.REACT_APP_BLOCK_ALL_CONSOLE;


export const keyCloak_URL = KEYCLOAK_URL;
export const keyCloak_URL_Auth = KEYCLOAK_URL_AUTH;
export const keyCloak_Realm = "yashtech_ai";
export const keyCloak_ClientId = "unified_a2a_app";
export const KEYCLOAK_CLIENT_REQUIRED_ROLE = "unified_a2a_app_client";

// backend URL
export const URL = BACKEND_URL;
export const WEBSOCKET_URL = APP_WEBSOCKET_URL;

// Prompt Enhancer Backend URL
export const COMMON_ENHANCER_BACKEND_URL = PROMPT_ENHANCER_BACKEND_URL;


export const Block_all_consoles = BLOCK_ALL_CONSOLE; // Set to true to block all console outputs globally
export const MAX_AGENTS_ALLOWED = Number.parseInt(process.env.REACT_APP_MAX_AGENTS_ALLOWED, 10) || 5; // Maximum number of agents allowed per workspace
export const MAX_SESSIONS_ALLOWED = Number.parseInt(process.env.REACT_APP_MAX_SESSIONS_ALLOWED, 10) || 5; // Maximum number of active sessions allowed per workspace
export const SHOW_INDUSTRY_FILTER = process.env.REACT_APP_SHOW_INDUSTRY_FILTER === 'true';
export const SHOW_RESPONSE_METRICS = process.env.REACT_APP_SHOW_RESPONSE_METRICS === 'true';

export const generalChatPrompts = [
  'How can NIA help me?',
  'How can NIA help me to reduce my coding efforts?',
  'I need to perform analysis of my RFP. Suggest me relevant agent.',
  'Help me to write test cases for my project.',
  'How can NIA help me for sales & marketing?',
  'I want to perform market analysis for my business. Suggest me relevant agent.'
];