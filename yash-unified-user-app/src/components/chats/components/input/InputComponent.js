"use client";

import { useEffect, useState, useRef } from "react";
import PropTypes from "prop-types";
import { formatFileSize } from "../../../../utils/chatUtils";
import { Button, Tooltip, Input } from "antd";
import {
  CloseOutlined,
  CheckCircleFilled,
  WarningFilled,
  LoadingOutlined,
  PaperClipOutlined,
  InfoCircleFilled,
} from "@ant-design/icons";
import {
  SendHorizonal,
  Sparkle,
  Loader2,
  Circle,
  Link,
  Plug,
  InfoIcon,
} from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import { mimetypes } from "../../../../utils/constants";
import { getAgentCards } from "../../../../redux/features/chat/chatActions";
import { setCurrentActiveAgent } from "../../../../redux/features/chat/chatSlice";
import { clearMCPConnection } from "../../../../redux/features/notifications/notificationsSlice";
import websocketService from "../../../../utils/websocketService";
import { mascotFaceUrl } from '../../../../utils/brandAssets';

const { TextArea } = Input;
const NiaMascot_face = globalThis.location.origin + mascotFaceUrl;

const sparkleStyles = `
  @keyframes sparkle { 0%, 100% { opacity: 1; transform: scale(1) rotate(0deg); } 25% { opacity: 0.8; transform: scale(1.15) rotate(90deg); } 50% { opacity: 1; transform: scale(1.1) rotate(180deg); } 75% { opacity: 0.9; transform: scale(1.2) rotate(270deg); } }
  @keyframes mic-pulse { 0% { box-shadow: 0 0 0 0 rgba(92, 83, 192, 0.4); } 70% { box-shadow: 0 0 0 10px rgba(92, 83, 192, 0); } 100% { box-shadow: 0 0 0 0 rgba(92, 83, 192, 0); } }
  @keyframes glow-intensity { 0%, 100% { filter: brightness(100%) drop-shadow(0 0 5px rgba(92, 83, 192, 0.5)); } 50% { filter: brightness(110%) drop-shadow(0 0 15px rgba(92, 83, 192, 0.8)); } }
  @keyframes wave-pulse { 0% { transform: translate(-50%, -50%) scale(0.95); opacity: 0.8; } 100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; } }
  @keyframes wave-pulse-3 { 0% { transform: scale(0.8); opacity: 0.6; border: 1px solid rgba(92, 83, 192, 0.5); } 100% { transform: scale(2.5); opacity: 0; border: 1px solid rgba(92, 83, 192, 0); } }
  @keyframes breath { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
  .google-ai-mic { position: relative; border-radius: 50%; background: linear-gradient(135deg, #7F77D4, #5C53C0, #463E9C); animation: mic-pulse 2.2s ease-in-out infinite, glow-intensity 3.5s ease-in-out infinite; border: 2px solid rgba(92, 83, 192, 0.3); }
  .google-ai-mic::before { content: ''; position: absolute; top:50%; left:50%; transform: translate(-50%, -50%); border-radius: 50%; border: 1.5px solid rgba(92, 83, 192, 0.5); width: 160%; height: 160%; animation: wave-pulse 1.8s ease-out infinite; pointer-events: none; }
  .mic-waves { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: none; }
  .mic-wave { border-radius: 50%; position: absolute; width: 50px; height: 50px; margin: -25px 0 0 -25px; animation: wave-pulse-3 3s ease-out infinite; }
  .enhanced-textarea .ant-input, .enhanced-textarea .ant-input-affix-wrapper, .enhanced-textarea .ant-input-textarea { border: none !important; box-shadow: none !important; background: transparent !important; outline: none !important; }
  .enhanced-textarea .ant-input-affix-wrapper:focus, .enhanced-textarea .ant-input-affix-wrapper-focused, .enhanced-textarea .ant-input:focus { border: none !important; box-shadow: none !important; }
  @keyframes mcp-border-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(92, 83, 192, 0.15), 0 2px 12px rgba(62, 54, 150, 0.08); } 50% { box-shadow: 0 0 0 3px rgba(92, 83, 192, 0.12), 0 4px 20px rgba(62, 54, 150, 0.18); } }
  @keyframes mcp-float { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-4px); } }
  @keyframes mcp-ring-1 { 0% { transform: scale(1); opacity: 0.5; } 100% { transform: scale(2.2); opacity: 0; } }
  @keyframes mcp-ring-2 { 0% { transform: scale(1); opacity: 0.35; } 100% { transform: scale(2.8); opacity: 0; } }
  @keyframes mcp-shimmer { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
  @keyframes mcp-dot-blink { 0%, 80%, 100% { opacity: 0.2; transform: scale(0.8); } 40% { opacity: 1; transform: scale(1); } }
  .mcp-card { animation: mcp-border-glow 3s ease-in-out infinite; }
  .mcp-mascot-wrap { position: relative; display: inline-flex; align-items: center; justify-content: center; }
  .mcp-mascot-wrap img { animation: mcp-float 3s ease-in-out infinite, glow-intensity 4s ease-in-out infinite; border-radius: 50%; }
  .mcp-ring { position: absolute; border-radius: 50%; border: 1.5px solid rgba(92, 83, 192, 0.4); width: 100%; height: 100%; top: 0; left: 0; }
  .mcp-ring-1 { animation: mcp-ring-1 2s ease-out infinite; }
  .mcp-ring-2 { animation: mcp-ring-2 2s ease-out infinite 0.6s; }
  .mcp-btn-shimmer { background-size: 200% auto; animation: mcp-shimmer 2.4s linear infinite; }
  .mcp-dot { display: inline-block; width: 5px; height: 5px; border-radius: 50%; background: currentColor; margin: 0 1.5px; }
  .mcp-dot:nth-child(1) { animation: mcp-dot-blink 1.2s ease-in-out infinite 0s; }
  .mcp-dot:nth-child(2) { animation: mcp-dot-blink 1.2s ease-in-out infinite 0.2s; }
  .mcp-dot:nth-child(3) { animation: mcp-dot-blink 1.2s ease-in-out infinite 0.4s; }
  @keyframes mcp-plug-slide { 0% { transform: translateX(-10px); opacity: 0.5; } 55% { transform: translateX(3px); opacity: 1; } 70% { transform: translateX(-2px); } 85% { transform: translateX(1px); } 100% { transform: translateX(0px); opacity: 1; } }
  @keyframes mcp-zap-burst { 0%, 100% { opacity: 0; transform: scale(0.5) rotate(-15deg); } 30%, 60% { opacity: 1; transform: scale(1.3) rotate(5deg); } }
  @keyframes mcp-socket-pulse { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.7; transform: scale(1.12); } }
  @keyframes mcp-wire-dash { 0% { stroke-dashoffset: 40; } 100% { stroke-dashoffset: 0; } }
  @keyframes mcp-connecting-in { 0% { opacity: 0; transform: scale(0.95) translateY(4px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
  .mcp-plug-anim { animation: mcp-plug-slide 1.1s cubic-bezier(0.34, 1.56, 0.64, 1) infinite; }
  .mcp-zap-anim { animation: mcp-zap-burst 1.1s ease-in-out infinite 0.25s; }
  .mcp-socket-anim { animation: mcp-socket-pulse 1.4s ease-in-out infinite; }
  .mcp-connecting-in { animation: mcp-connecting-in 0.35s ease-out forwards; }
  .mcp-spark-trail { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); pointer-events: none; }
  .mcp-spark { position: absolute; border-radius: 50%; }
  .mcp-spark:nth-child(1) { width: 4px; height: 4px; background: #7F77D4; top: -14px; left: 2px; animation: mcp-zap-burst 1s ease-in-out infinite 0s; }
  .mcp-spark:nth-child(2) { width: 3px; height: 3px; background: #5C53C0; top: -8px; left: -10px; animation: mcp-zap-burst 1s ease-in-out infinite 0.18s; }
  .mcp-spark:nth-child(3) { width: 3px; height: 3px; background: #9F98E8; top: -10px; left: 12px; animation: mcp-zap-burst 1s ease-in-out infinite 0.34s; }
  @keyframes mcp-success-pop { 0% { opacity: 0; transform: scale(0.5); } 60% { transform: scale(1.15); } 80% { transform: scale(0.95); } 100% { opacity: 1; transform: scale(1); } }
  @keyframes mcp-success-ring { 0% { transform: scale(0.8); opacity: 0.6; } 100% { transform: scale(2.2); opacity: 0; } }
  @keyframes mcp-success-fade-in { 0% { opacity: 0; transform: translateY(6px); } 100% { opacity: 1; transform: translateY(0); } }
  .mcp-success-icon { animation: mcp-success-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
  .mcp-success-ring-1 { animation: mcp-success-ring 1.4s ease-out infinite 0.1s; }
  .mcp-success-ring-2 { animation: mcp-success-ring 1.4s ease-out infinite 0.55s; }
  .mcp-success-text { animation: mcp-success-fade-in 0.4s ease-out 0.3s both; }
`;

// Helper functions moved out of component scope
const EXPAND_CATEGORIES = new Set(["video", "image", "zip"]);

const findCategoryForType = (lowerType, seenKeys) => {
  for (const [category, categoryObj] of Object.entries(mimetypes || {})) {
    if (typeof categoryObj !== "object") continue;
    for (const k of Object.keys(categoryObj)) {
      const keyExt = k.split("/").pop();
      const isTypeMatch = keyExt === lowerType || categoryObj[k].toLowerCase().endsWith(lowerType);
      if (isTypeMatch && !seenKeys.has(k)) {
        seenKeys.add(k);
        return { foundCategory: category, matchedExt: keyExt };
      }
    }
  }
  return { foundCategory: null, matchedExt: lowerType };
};

const categorizeMimeEntry = (foundCategory, matchedExt, groupMatchedExts, singleKeyCategories, seenCategories) => {
  if (EXPAND_CATEGORIES.has(foundCategory)) {
    if (!groupMatchedExts[foundCategory]) groupMatchedExts[foundCategory] = new Set();
    groupMatchedExts[foundCategory].add(matchedExt);
  } else if (!seenCategories.has(foundCategory)) {
    singleKeyCategories.push(foundCategory);
    seenCategories.add(foundCategory);
  }
};

const buildAcceptedFileTypes = (constraints) => {
  const groupMatchedExts = {};
  const seenKeys = new Set();
  const seenCategories = new Set();
  const singleKeyCategories = [];

  for (const allowed of (constraints.supported_file_types || [])) {
    const { foundCategory, matchedExt } = findCategoryForType(allowed.toLowerCase().replace(/^\./, ""), seenKeys);
    if (!foundCategory) continue;
    categorizeMimeEntry(foundCategory, matchedExt, groupMatchedExts, singleKeyCategories, seenCategories);
  }

  const finalAccepted = [...singleKeyCategories];
  for (const category of Object.keys(groupMatchedExts)) finalAccepted.push([...groupMatchedExts[category]].join(", "));
  return finalAccepted.length > 0 ? finalAccepted.join(", ") : constraints.supported_file_types?.join(", ");
};

function getStatusMessage(isAgentLocked, isAgentDisabled, isAssignedAgent, agent) {
  if (isAgentLocked) return agent?.lock_message || null;
  if (isAgentDisabled) return agent?.disable_message || null;
  if (!isAssignedAgent) return "Agent is not assigned to you.";
  return "Please contact support if issues persist.";
}

function getSparkleTooltip(hasActiveTeam, isLoading, inputValue) {
  if (!hasActiveTeam) return "Select a team first";
  if (isLoading) return "Enhancing...";
  return inputValue.trim() ? "Enhance with AI" : "Enter message to enhance";
}

function getSendTooltip(hasActiveTeam, isLoading, hasUploadingFiles, inputValue) {
  if (!hasActiveTeam) return "Select a team first";
  if (isLoading) return "Sending...";
  if (hasUploadingFiles) return "Wait for uploads";
  return inputValue.trim() ? "Send message (Enter)" : "Enter a message";
}

function getTextareaPlaceholder(isListening, isHomeState) {
  if (isListening) return "Listening...";
  if (isHomeState) return "Ask NIA...";
  return "Type your query here...";
}

const GRADIENT_BORDER = 'conic-gradient(from 0deg, #DC7CEF 0deg, #DC7CEF 60deg, #4495EB 180deg, #66CCE5 270deg, #DC7CEF 360deg)';
const gradientBg = (innerColor) => `linear-gradient(${innerColor}, ${innerColor}) padding-box, ${GRADIENT_BORDER} border-box`;

const getTextareaStyles = (isListening, isDragging, isFocused) => {
  const base = { border: '2.5px solid transparent' };
  if (isListening) return { ...base, background: gradientBg('rgb(255,255,255)') };
  if (isFocused) return { ...base, background: gradientBg('white') };
  if (isDragging) return { ...base, background: gradientBg('#EFF6FF') };
  return { ...base, background: "white" };
};

const FILE_STATUS_ICONS = {
  uploading: <LoadingOutlined className="text-indigo-500" />,
  completed: <CheckCircleFilled className="text-emerald-500" />,
  error: <WarningFilled className="text-rose-500" />,
};

const renderFileStatusIcon = (file) =>
  FILE_STATUS_ICONS[file.status] ?? <PaperClipOutlined className="text-slate-500" />;

// Sub-components
const FilePreviewList = ({ allFiles, onRemoveFile, onRemoveUploadingFile }) => {
  if (allFiles.length === 0) return null;
  return (
    <div className="flex overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-slate-100 pb-0 gap-2 mb-2">
      {allFiles.map((f) => (
        <div key={f.id} className="bg-[#EFF6FF] flex-shrink-0 min-w-[150px] max-w-[170px] rounded-xl pl-3 pr-1 py-2.5 border border-[#e2e8f0]">
          <div className="flex items-center space-x-3">
            <div className="flex-shrink-0">{renderFileStatusIcon(f)}</div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-slate-900 truncate" title={f.filename}>{f.filename}</div>
              <div className="text-xs text-slate-500 font-medium">{formatFileSize(f.size)}</div>
            </div>
            {(f.type === "uploaded" || f.status === "error") && (
              <Button type="text" size="small" icon={<CloseOutlined />} onClick={() => f.type === "uploaded" ? onRemoveFile(f) : onRemoveUploadingFile(f.id)} className="text-slate-400 hover:text-rose-500 rounded-full p-1" />
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

const ListeningIndicator = ({ transcript, onStop }) => (
  <div className="flex items-center justify-center -pb-8 mb-4">
    <div className="relative">
      <div className="mic-waves"><div className="mic-wave"></div><div className="mic-wave"></div><div className="mic-wave"></div></div>
      <button type="button" onClick={onStop} className="google-ai-mic relative w-14 h-14 flex items-center justify-center text-white shadow-2xl transition-all duration-300"><svg width="15" height="20" viewBox="0 0 15 20" fill="none" xmlns="http://www.w3.org/2000/svg" className="relative z-10">
        <path d="M7.03677 12.1801C6.19092 12.1801 5.47196 11.8841 4.87987 11.292C4.28778 10.6999 3.99173 9.98093 3.99173 9.13509V3.04503C3.99173 2.19919 4.28778 1.48022 4.87987 0.888134C5.47196 0.296045 6.19092 0 7.03677 0C7.88261 0 8.60158 0.296045 9.19367 0.888134C9.78576 1.48022 10.0818 2.19919 10.0818 3.04503V9.13509C10.0818 9.98093 9.78576 10.6999 9.19367 11.292C8.60158 11.8841 7.88261 12.1801 7.03677 12.1801ZM6.02175 18.2702V16.164C4.4654 15.9441 3.1332 15.2844 2.02514 14.1848C0.917089 13.0852 0.244644 11.7487 0.00780779 10.1755C-0.026026 9.88789 0.0501 9.64259 0.236186 9.43959C0.422271 9.23659 0.659107 9.13509 0.946694 9.13509C1.23428 9.13509 1.47535 9.23236 1.66989 9.4269C1.86443 9.62145 1.99554 9.86251 2.06321 10.1501C2.30004 11.3343 2.8879 12.307 3.82679 13.0683C4.76568 13.8295 5.83567 14.2101 7.03677 14.2101C8.25478 14.2101 9.329 13.8253 10.2594 13.0556C11.1899 12.2858 11.7735 11.3174 12.0103 10.1501C12.078 9.86251 12.2091 9.62145 12.4036 9.4269C12.5982 9.23236 12.8393 9.13509 13.1268 9.13509C13.4144 9.13509 13.6513 9.23659 13.8373 9.43959C14.0234 9.64259 14.0996 9.88789 14.0657 10.1755C13.8289 11.7149 13.1607 13.0429 12.0611 14.1594C10.9615 15.2759 9.62505 15.9441 8.05178 16.164V18.2702C8.05178 18.5578 7.95451 18.7988 7.75996 18.9934C7.56542 19.1879 7.32435 19.2852 7.03677 19.2852C6.74918 19.2852 6.50811 19.1879 6.31357 18.9934C6.11903 18.7988 6.02175 18.5578 6.02175 18.2702ZM7.03677 10.1501C7.32435 10.1501 7.56542 10.0528 7.75996 9.85828C7.95451 9.66374 8.05178 9.42268 8.05178 9.13509V3.04503C8.05178 2.75744 7.95451 2.51638 7.75996 2.32184C7.56542 2.12729 7.32435 2.03002 7.03677 2.03002C6.74918 2.03002 6.50811 2.12729 6.31357 2.32184C6.11903 2.51638 6.02175 2.75744 6.02175 3.04503V9.13509C6.02175 9.42268 6.11903 9.66374 6.31357 9.85828C6.50811 10.0528 6.74918 10.1501 7.03677 10.1501Z" fill="currentColor" />
      </svg></button>
    </div>
    <div className="ml-6 sm:ml-8">
      <div className="flex items-center space-x-2 mb-2">
        <div className="flex space-x-1.5"><div className="w-2 h-2 bg-[#5C53C0] rounded-full animate-pulse"></div><div className="w-2 h-2 bg-[#5C53C0] rounded-full animate-pulse [animation-delay:0.3s]"></div><div className="w-2 h-2 bg-[#5C53C0] rounded-full animate-pulse [animation-delay:0.6s]"></div></div>
        <span className="text-[#5C53C0] text-lg font-bold">Listening...</span>
      </div>
      <p className="text-[#5C53C0] text-xs font-medium italic">"{transcript || 'Waiting for voice input...'}"</p>
    </div>
  </div>
);

const ActionButtons = ({ sparkle, speech, upload, send, loading }) => {
  const sparkClass = sparkle.loading
    ? "bg-gradient-to-r from-blue-500 via-purple-600 to-pink-500 text-white shadow-lg"
    : "hover:bg-[#5C53C0] hover:text-white text-[#5C53C0] bg-white/80";

  const speechClass = speech.active
    ? "bg-[#F3F0FF] text-[#5C53C0] shadow ring-1 ring-[#5C53C0]"
    : "hover:bg-[#5C53C0] hover:text-white text-[#5C53C0] bg-white/80";

  const uploadTooltipProps = typeof upload.tooltip === 'object' ? {
    color: '#F6F6FD',
    overlayInnerStyle: { color: '#3C3B69', border: '1px solid #dbeafe' }
  } : {};

  return (
    <div className="flex items-center justify-between px-1">
      <Tooltip title={sparkle.tooltip}>
        <button
          type="button"
          onClick={sparkle.onAction}
          disabled={sparkle.disabled}
          className={`ml-2 p-1.5 rounded-lg transition-all ${sparkClass} disabled:opacity-50`}
        >
          {sparkle.loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkle className="w-4 h-4" />}
        </button>
      </Tooltip>
      <div className="flex items-center gap-2 mr-2">
        <Tooltip title={speech.tooltip}>
          <button
            type="button"
            onClick={speech.onAction}
            disabled={speech.disabled}
            className={`p-1.5 rounded-lg transition-all ${speechClass} disabled:opacity-50`}
          >
            {speech.active ? <Circle fill="currentColor" className="w-3.5 h-3.5 text-[#5C53C0]" /> : <svg width="15" height="18" viewBox="0 0 15 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M7.03677 12.1801C6.19092 12.1801 5.47196 11.8841 4.87987 11.292C4.28778 10.6999 3.99173 9.98093 3.99173 9.13509V3.04503C3.99173 2.19919 4.28778 1.48022 4.87987 0.888134C5.47196 0.296045 6.19092 0 7.03677 0C7.88261 0 8.60158 0.296045 9.19367 0.888134C9.78576 1.48022 10.0818 2.19919 10.0818 3.04503V9.13509C10.0818 9.98093 9.78576 10.6999 9.19367 11.292C8.60158 11.8841 7.88261 12.1801 7.03677 12.1801ZM6.02175 18.2702V16.164C4.4654 15.9441 3.1332 15.2844 2.02514 14.1848C0.917089 13.0852 0.244644 11.7487 0.00780779 10.1755C-0.026026 9.88789 0.0501 9.64259 0.236186 9.43959C0.422271 9.23659 0.659107 9.13509 0.946694 9.13509C1.23428 9.13509 1.47535 9.23236 1.66989 9.4269C1.86443 9.62145 1.99554 9.86251 2.06321 10.1501C2.30004 11.3343 2.8879 12.307 3.82679 13.0683C4.76568 13.8295 5.83567 14.2101 7.03677 14.2101C8.25478 14.2101 9.329 13.8253 10.2594 13.0556C11.1899 12.2858 11.7735 11.3174 12.0103 10.1501C12.078 9.86251 12.2091 9.62145 12.4036 9.4269C12.5982 9.23236 12.8393 9.13509 13.1268 9.13509C13.4144 9.13509 13.6513 9.23659 13.8373 9.43959C14.0234 9.64259 14.0996 9.88789 14.0657 10.1755C13.8289 11.7149 13.1607 13.0429 12.0611 14.1594C10.9615 15.2759 9.62505 15.9441 8.05178 16.164V18.2702C8.05178 18.5578 7.95451 18.7988 7.75996 18.9934C7.56542 19.1879 7.32435 19.2852 7.03677 19.2852C6.74918 19.2852 6.50811 19.1879 6.31357 18.9934C6.11903 18.7988 6.02175 18.5578 6.02175 18.2702ZM7.03677 10.1501C7.32435 10.1501 7.56542 10.0528 7.75996 9.85828C7.95451 9.66374 8.05178 9.42268 8.05178 9.13509V3.04503C8.05178 2.75744 7.95451 2.51638 7.75996 2.32184C7.56542 2.12729 7.32435 2.03002 7.03677 2.03002C6.74918 2.03002 6.50811 2.12729 6.31357 2.32184C6.11903 2.51638 6.02175 2.75744 6.02175 3.04503V9.13509C6.02175 9.42268 6.11903 9.66374 6.31357 9.85828C6.50811 10.0528 6.74918 10.1501 7.03677 10.1501Z" fill="currentColor" />
            </svg>}
          </button>
        </Tooltip>
        <Tooltip title={upload.tooltip} {...uploadTooltipProps}>
          <button
            type="button"
            onClick={upload.onAction}
            disabled={upload.disabled}
            className="p-1.5 rounded-lg hover:bg-[#3C3394] hover:text-white text-[#5C53C0] bg-white/80 disabled:opacity-50"
          >
            <svg width="15" height="18" viewBox="0 0 13 21" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.6877 13.9564C12.6877 15.7157 12.0702 17.2129 10.8353 18.4478C9.60032 19.6827 8.10318 20.3002 6.34383 20.3002C4.58447 20.3002 3.08733 19.6827 1.8524 18.4478C0.617466 17.2129 0 15.7157 0 13.9564V4.56754C0 3.29878 0.444068 2.22033 1.3322 1.3322C2.22034 0.444067 3.29879 0 4.56755 0C5.83632 0 6.91477 0.444067 7.80291 1.3322C8.69104 2.22033 9.13511 3.29878 9.13511 4.56754V13.4489C9.13511 14.2271 8.86444 14.8868 8.3231 15.4282C7.78176 15.9695 7.122 16.2402 6.34383 16.2402C5.56565 16.2402 4.90589 15.9695 4.36455 15.4282C3.82321 14.8868 3.55254 14.2271 3.55254 13.4489V5.07505C3.55254 4.78746 3.64981 4.5464 3.84436 4.35186C4.0389 4.15731 4.27997 4.06004 4.56755 4.06004C4.85514 4.06004 5.09621 4.15731 5.29075 4.35186C5.48529 4.5464 5.58257 4.78746 5.58257 5.07505V13.4489C5.58257 13.6688 5.65446 13.8507 5.79826 13.9944C5.94205 14.1382 6.12391 14.2101 6.34383 14.2101C6.56375 14.2101 6.7456 14.1382 6.88939 13.9944C7.03319 13.8507 7.10508 13.6688 7.10508 13.4489V4.56754C7.08817 3.85704 6.83864 3.25649 6.35651 2.7659C5.87438 2.27531 5.27806 2.03002 4.56755 2.03002C3.85705 2.03002 3.2565 2.27531 2.76591 2.7659C2.27532 3.25649 2.03002 3.85704 2.03002 4.56754V13.9564C2.01311 15.1575 2.42757 16.1767 3.27341 17.0141C4.11926 17.8515 5.14273 18.2702 6.34383 18.2702C7.52801 18.2702 8.53456 17.8515 9.36349 17.0141C10.1924 16.1767 10.6238 15.1575 10.6576 13.9564V5.07505C10.6576 4.78746 10.7549 4.5464 10.9494 4.35186C11.144 4.15731 11.3851 4.06004 11.6726 4.06004C11.9602 4.06004 12.2013 4.15731 12.3958 4.35186C12.5904 4.5464 12.6877 4.78746 12.6877 5.07505V13.9564Z" fill="currentColor" />
            </svg>
          </button>
        </Tooltip>
        <Tooltip title={send.tooltip}>
          <button
            type="button"
            onClick={send.onAction}
            disabled={send.disabled}
            className="p-1.5 rounded-lg hover:bg-[#3C3394] hover:text-white text-[#5C53C0] bg-white/80 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendHorizonal className="w-4 h-4" />}
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

FilePreviewList.propTypes = {
  allFiles: PropTypes.array.isRequired,
  onRemoveFile: PropTypes.func.isRequired,
  onRemoveUploadingFile: PropTypes.func.isRequired,
};

ListeningIndicator.propTypes = {
  transcript: PropTypes.string,
  onStop: PropTypes.func.isRequired
};

ActionButtons.propTypes = {
  sparkle: PropTypes.shape({
    tooltip: PropTypes.string,
    onAction: PropTypes.func,
    disabled: PropTypes.bool,
    loading: PropTypes.bool
  }).isRequired,
  speech: PropTypes.shape({
    tooltip: PropTypes.string,
    onAction: PropTypes.func,
    disabled: PropTypes.bool,
    active: PropTypes.bool
  }).isRequired,
  upload: PropTypes.shape({
    tooltip: PropTypes.oneOfType([PropTypes.string, PropTypes.node]),
    onAction: PropTypes.func,
    disabled: PropTypes.bool
  }).isRequired,
  send: PropTypes.shape({
    tooltip: PropTypes.string,
    onAction: PropTypes.func,
    disabled: PropTypes.bool
  }).isRequired,
  loading: PropTypes.bool
};

const InputComponent = ({ input, loading, uploadedFiles, uploadingFiles = [], onInputChange, onSendMessage, onUploadFile, setInput, onRemoveFile, onRemoveUploadingFile, isHomeState = false, onSparkle, onSparkleLoading, onSpeechToggle, speechToText, onFilesDrop, onConnectMCP }) => {
  const dispatch = useDispatch();
  const { currentActiveTeams, currentActiveAgent } = useSelector((state) => state.chat);
  const mcpConnectionData = useSelector((state) => state.notifications.mcpConnection.data);
  const [isFocused, setIsFocused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const dragCounter = useRef(0);
  const textAreaRef = useRef(null);

  const hasActiveTeam = currentActiveTeams?.team_id;
  const isAgentLocked = currentActiveAgent?.is_locked;
  const isAgentDisabled = currentActiveAgent?.is_enabled === false;
  const isAssignedAgent = currentActiveAgent?.is_assigned !== false;
  const isInputDisabled = currentActiveAgent && (isAgentLocked || isAgentDisabled || !isAssignedAgent);

  // Check if MCP is true AND oauth_connected is false
  const needsMCPConnection = currentActiveAgent?.is_mcp === true &&
    currentActiveAgent?.oauth_connected === false;

  const constraints = currentActiveAgent?.agent_constraints;
  const isUploadDisabledByConstraints = !currentActiveAgent || Number(constraints?.max_files) === 0;

  const activeUploadingFiles = uploadingFiles.filter(f => !uploadedFiles.some(uploaded => uploaded.filename === f.filename));
  const hasUploadingFiles = activeUploadingFiles.some(f => f.status === "uploading" || !f.status || f.status === "pending");
  const allFiles = [...uploadedFiles.map(f => ({ ...f, type: "uploaded" })), ...activeUploadingFiles.map(f => ({ ...f, type: "uploading" }))];

  const sparkleTooltip = getSparkleTooltip(hasActiveTeam, onSparkleLoading, input);
  const sendTooltip = getSendTooltip(hasActiveTeam, loading, hasUploadingFiles, input);

  const uploadTooltip = (() => {
    if (!hasActiveTeam) return <span>Select a team first</span>;
    if (!currentActiveAgent) return <span>No active agent</span>;
    const constraints = currentActiveAgent?.agent_constraints;
    if (constraints?.max_files === 0) return <span>Uploads disabled</span>;
    const fileTypes = buildAcceptedFileTypes(constraints || {});
    return (
      <div className="p-2 text-[12px]">
        <div className="font-bold mb-1">Upload Options:</div>
        <div><span className="font-bold">Types:</span> {fileTypes}</div>
        {constraints?.max_file_size && (
          <div><span className="font-bold">Max Size:</span> {constraints.max_file_size}</div>
        )}
        {constraints?.max_files > 0 && (
          <div><span className="font-bold">Max Files:</span> {constraints.max_files}</div>
        )}
      </div>
    );
  })();

  const canSendMessage = !loading && input.trim() && !hasUploadingFiles && !speechToText.isListening && hasActiveTeam && !isInputDisabled && !needsMCPConnection;
  const hasYouTubeLink = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch|youtu\.be\/)/.test(input);

  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = sparkleStyles;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(globalThis.location.search);
    if (params.get("status") !== "success") return;

    // Clean the param from the URL without a page reload
    params.delete("status");
    const newSearch = params.toString();
    const newUrl = globalThis.location.pathname + (newSearch ? `?${newSearch}` : "") + globalThis.location.hash;
    globalThis.history.replaceState(null, "", newUrl);

    // Refetch agent list and sync currentActiveAgent with fresh data
    const userId = localStorage.getItem("user_id");
    const teamId = currentActiveTeams?.team_id;
    if (!userId || !teamId) {
      return;
    }

    dispatch(getAgentCards({ userId, teamId }))
      .unwrap()
      .then((res) => {
        const agents = res?.data?.data || [];
        const agentId = currentActiveAgent?.agent_id;
        if (agentId) {
          const updated = agents.find((a) => a.agent_id === agentId);
          if (updated) {
            dispatch(setCurrentActiveAgent(updated));
          }
        }
      })
      .catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ask server for MCP status every 5 s whenever agent has is_mcp enabled
  useEffect(() => {
    if (!currentActiveAgent?.is_mcp || !currentActiveAgent?.agent_id) return;
    websocketService.sendMCPConnectionStatus(currentActiveAgent);
    const interval = setInterval(() => {
      websocketService.sendMCPConnectionStatus(currentActiveAgent);
    }, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentActiveAgent?.is_mcp, currentActiveAgent?.agent_id]);

  // Sync mcpConnected when WebSocket delivers oauth_status_update for the current agent
  useEffect(() => {
    if (!mcpConnectionData) return;
    if (mcpConnectionData.agent_id !== currentActiveAgent?.agent_id) return;
    if (mcpConnectionData.status !== "connected") return;

    const agentId = currentActiveAgent.agent_id;
    const teamId = currentActiveTeams?.team_id;
    const userId = localStorage.getItem("user_id");

    dispatch(clearMCPConnection());

    if (!userId || !teamId) {
      return;
    }

    dispatch(getAgentCards({ userId, teamId }))
      .unwrap()
      .then((res) => {
        const updated = (res?.data?.data || []).find((a) => a.agent_id === agentId);
        if (updated) {
          dispatch(setCurrentActiveAgent(updated));
        }
      })
      .catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mcpConnectionData]);

  const handleKeyPress = (e) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    if (!canSendMessage) return;
    if (speechToText.isListening) speechToText.stopListening();
    onSendMessage();
  };

  const handleConnectMCP = async () => {
    if (!currentActiveAgent?.redirect_url) {
      console.error("No redirect URL available for MCP connection");
      return;
    }

    setIsConnecting(true);
    // Let the plug-in animation play for one full cycle before opening
    await new Promise((resolve) => setTimeout(resolve, 1400));
    try {
      if (onConnectMCP) {
        await onConnectMCP(currentActiveAgent);
      } else {
        globalThis.location.href = currentActiveAgent.redirect_url;
      }
    } catch (error) {
      console.error("Failed to connect MCP:", error);
    } finally {
      setIsConnecting(false);
    }
  };

  const placeholderText = getTextareaPlaceholder(speechToText.isListening, isHomeState);
  const styles = getTextareaStyles(speechToText.isListening, isDragging, isFocused);

  const isMCPConnected = currentActiveAgent?.is_mcp === true && currentActiveAgent?.oauth_connected === true;

  // MCP banner: blocks input when not connected, shows success above input when connected
  const mcpBanner = (needsMCPConnection || isMCPConnected) && (
    <div
      className={`mb-1 flex items-center gap-1 w-fit ${isMCPConnected ? "ml-auto" : "w-full justify-between px-2 py-0.5 rounded"}`}
      style={isMCPConnected ? {} : { background: "#F3F2FB", border: "1px solid rgba(92,83,192,0.18)" }}
    >
      {(() => {
        if (isMCPConnected) return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium" style={{ background: "#E6F7EF", color: "#3DAA72" }}>
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#3DAA72" }} />{' '}Tools active
          </span>
        );
        if (isConnecting) return (
          <div className="flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" style={{ color: "#5C53C0" }} />
            <span className="text-xs" style={{ color: "#5C53C0" }}>
              {'Connecting tools'}<span className="mcp-dot ml-1" style={{ background: "#5C53C0" }} />
              <span className="mcp-dot" style={{ background: "#5C53C0" }} />
              <span className="mcp-dot" style={{ background: "#5C53C0" }} />
            </span>
          </div>
        );
        return (
          <>
            <div className="flex items-center gap-1.5">
              <Plug className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "#5C53C0" }} />
              <span className="text-xs" style={{ color: "#5C53C0" }}>Sign in to activate this agent's tools</span>
            </div>
            {currentActiveAgent?.redirect_url && (
              <button
                type="button"
                onClick={handleConnectMCP}
                className="flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md flex-shrink-0"
                style={{ background: "#5C53C0", color: "#fff" }}
              >
                <Link className="w-3 h-3" /> Sign in
              </button>
            )}
          </>
        );
      })()}
    </div>
  );

  if (needsMCPConnection && !isMCPConnected) {
    return <section className="w-full">{mcpBanner}</section>;
  }

  return (
    <section
      className="w-full"
      aria-label="File upload area"
      onDragEnter={() => {
        if (isUploadDisabledByConstraints) return;
        dragCounter.current++;
        setIsDragging(true);
      }}
      onDragOver={(e) => {
        if (isUploadDisabledByConstraints) return;
        e.preventDefault();
      }}
      onDragLeave={() => {
        if (isUploadDisabledByConstraints) return;
        dragCounter.current--;
        if (dragCounter.current <= 0) setIsDragging(false);
      }}
      onDrop={(e) => {
        if (isUploadDisabledByConstraints) return;
        e.preventDefault();
        setIsDragging(false);
        dragCounter.current = 0;
        if (e.dataTransfer.files.length) onFilesDrop?.(Array.from(e.dataTransfer.files));
      }}
    >
      <FilePreviewList allFiles={allFiles} onRemoveFile={onRemoveFile} onRemoveUploadingFile={onRemoveUploadingFile} />
      {speechToText.isListening && <ListeningIndicator transcript={speechToText.transcript} onStop={onSpeechToggle} />}
      {mcpBanner}
      {!isInputDisabled && currentActiveAgent?.agent_constraints?.agent_info_for_user?.trim() && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 mb-2">
          <InfoIcon className="text-blue-500 flex-shrink-0" size={16} />
          <span>{currentActiveAgent?.agent_constraints?.agent_info_for_user}</span>
        </div>
      )}
      {isInputDisabled && (
        <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg flex gap-3 items-start">
          <img src={NiaMascot_face} alt="Nia" className="w-8 h-8 rounded-full shrink-0" />
          <div className="text-sm text-blue-800">
            {(isAgentLocked && <><div className="font-semibold">{currentActiveAgent?.lock_title}</div><div className="text-blue-600 mt-0.5">{currentActiveAgent?.lock_message}</div></>) ||
              (isAgentDisabled && <><div className="font-semibold">{currentActiveAgent?.disable_title}</div><div className="text-blue-600 mt-0.5">{currentActiveAgent?.disable_message}</div></>) ||
              (!isAssignedAgent && <><div className="font-semibold">Agent Not Assigned</div><div className="text-blue-600 mt-0.5">You are not assigned to this agent. Please contact your administrator for access.</div></>)}
          </div>
        </div>
      )}
      {!isInputDisabled && (
        <div className="enhanced-textarea pb-2 rounded-[20px] transition-all relative" style={styles}>
          {isDragging && <div className="absolute inset-0 z-50 flex items-center justify-center bg-blue-50/90 rounded-[20px] font-bold text-blue-500">Drop files to upload</div>}
          <TextArea
            ref={textAreaRef}
            value={input}
            onChange={onInputChange}
            onPressEnter={handleKeyPress}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={placeholderText}
            disabled={loading || isInputDisabled}
            autoSize={{ minRows: 1, maxRows: 3 }}
            className="!w-full border-0 shadow-none px-3 mt-2 mb-2 bg-transparent text-gray-700 text-base"
            style={{ resize: "none" }}
          />
          <ActionButtons
            sparkle={{ onAction: onSparkle, disabled: isInputDisabled || onSparkleLoading || !hasActiveTeam || !input.trim(), loading: onSparkleLoading, tooltip: sparkleTooltip }}
            speech={{ onAction: onSpeechToggle, disabled: isInputDisabled || loading || !speechToText.isSupported || !hasActiveTeam, active: speechToText.isListening, tooltip: "Voice Input" }}
            upload={{ onAction: onUploadFile, disabled: isInputDisabled || loading || hasUploadingFiles || !hasActiveTeam || isUploadDisabledByConstraints, tooltip: uploadTooltip }}
            send={{ onAction: onSendMessage, disabled: !canSendMessage, tooltip: sendTooltip }}
            loading={loading}
          />
        </div>
      )}
    </section>
  );
};

InputComponent.propTypes = {
  input: PropTypes.string,
  loading: PropTypes.bool,
  uploadedFiles: PropTypes.array,
  uploadingFiles: PropTypes.array,
  onInputChange: PropTypes.func,
  onSendMessage: PropTypes.func,
  onUploadFile: PropTypes.func,
  setInput: PropTypes.func,
  onRemoveFile: PropTypes.func,
  onRemoveUploadingFile: PropTypes.func,
  isHomeState: PropTypes.bool,
  onSparkle: PropTypes.func,
  onSparkleLoading: PropTypes.bool,
  onSpeechToggle: PropTypes.func,
  speechToText: PropTypes.object,
  onFilesDrop: PropTypes.func,
  onConnectMCP: PropTypes.func
};

export default InputComponent;