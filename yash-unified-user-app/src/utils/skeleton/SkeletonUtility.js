import PropTypes from 'prop-types';
import { Avatar, Spin } from "antd";
import { botLogo as nia_bot_logo } from "../brandAssets";

const BOT_ACTION_KEYS = ['ba-0', 'ba-1', 'ba-2', 'ba-3', 'ba-4'];

const TypingIndicator = () => (
  <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
    <Avatar
      src={nia_bot_logo}
      size={24}
      style={{ flexShrink: 0, marginTop: "4px" }}
      onError={() => false}
    />
    <div
      style={{
        backgroundColor: "#f5f5f5",
        borderRadius: "16px",
        borderTopLeftRadius: "6px",
        padding: "12px 16px",
        display: "flex",
        alignItems: "center",
        gap: "4px",
      }}
    >
      <div style={{ display: "flex", gap: "4px" }}>
        <div
          style={{
            width: "8px",
            height: "8px",
            backgroundColor: "#bfbfbf",
            borderRadius: "50%",
            animation: "bounce 1.4s infinite both",
          }}
        />
        <div
          style={{
            width: "8px",
            height: "8px",
            backgroundColor: "#bfbfbf",
            borderRadius: "50%",
            animation: "bounce 1.4s infinite both",
            animationDelay: "0.1s",
          }}
        />
        <div
          style={{
            width: "8px",
            height: "8px",
            backgroundColor: "#bfbfbf",
            borderRadius: "50%",
            animation: "bounce 1.4s infinite both",
            animationDelay: "0.2s",
          }}
        />
      </div>
    </div>
    <style>{`
      @keyframes bounce {
        0%,
        80%,
        100% {
          transform: scale(0);
        }
        40% {
          transform: scale(1);
        }
      }
    `}</style>
  </div>
);

const ProcessingIndicator = () => (
  <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
    <Avatar
      src={nia_bot_logo}
      size={24}
      style={{ flexShrink: 0, marginTop: "4px" }}
      onError={() => false}
    />
    <div
      style={{
        backgroundColor: "#f5f5f5",
        borderRadius: "16px",
        borderTopLeftRadius: "6px",
        padding: "12px 16px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <Spin size="small" />
        <span style={{ color: "#8c8c8c", fontSize: "14px" }}>
          Thinking...
        </span>
      </div>
    </div>
  </div>
);

const UserMessageSkeleton = ({ delay = 0 }) => (
  <div
    className="flex w-full justify-end mb-4"
    style={{ animationDelay: `${delay}ms` }}
  >
    <div className="flex flex-col space-y-1 w-full max-w-[60%] sm:max-w-[60%] md:max-w-[60%] items-end">
      {/* User Message Bubble */}
      <div className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-[#EAE8FF] text-[#26215B] w-full">
        <div className="space-y-2 animate-pulse flex flex-col items-end">
          <div className="h-4 bg-[#D6D3F0] rounded w-80 sm:w-48"></div>
          <div className="h-4 bg-[#D6D3F0] rounded w-64 sm:w-32"></div>
        </div>
      </div>

      {/* User Timestamp */}
      <div className="text-xs text-gray-400 px-1 text-right">
        <div className="h-3 bg-gray-100 rounded w-12 animate-pulse ml-auto"></div>
      </div>
    </div>
  </div>
);

UserMessageSkeleton.propTypes = {
  delay: PropTypes.number,
};

const BotMessageSkeleton = ({ delay = 0 }) => (
  <div
    className="flex w-full justify-start mb-4"
    style={{ animationDelay: `${delay}ms` }}
  >
    {/* Bot Avatar */}
    <img
      src={nia_bot_logo}
      alt="Bot"
      className="w-5 h-5 sm:w-7 sm:h-7  flex-shrink-0 mt-0 mr-1 sm:mr-2"
      onError={(e) => {
        e.target.style.display = "none";
        console.warn("Failed to load bot avatar");
      }}
    />

    <div className="flex flex-col space-y-1 w-full max-w-[60%] sm:max-w-[60%] md:max-w-[60%] items-start">
      {/* Bot Message Bubble */}
      <div className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-white text-gray-800 w-full">
        <div className="space-y-2 animate-pulse">
          <div className="h-4 bg-gray-100 rounded w-80 sm:w-64"></div>
          <div className="h-4 bg-gray-100 rounded w-40 sm:w-52"></div>
        </div>
      </div>

      {/* Bot Timestamp */}
      <div className="text-xs text-gray-400 px-1 text-left">
        <div className="h-3 bg-gray-100 rounded w-16 animate-pulse"></div>
      </div>

      {/* Bot Action Buttons */}
      <div className="flex items-center space-x-2 sm:space-x-3 px-1 flex-wrap">
        {BOT_ACTION_KEYS.map((key) => (
          <div key={key} className="p-1 rounded-full">
            <div className="h-4 w-4 bg-gray-100 rounded animate-pulse"></div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

BotMessageSkeleton.propTypes = {
  delay: PropTypes.number,
};

const ChatConversationPairsSkeleton = ({ pairs }) => (
  <div className="space-y-4">
    {Array.from({ length: pairs }, (_, index) => (
      <div key={`pair-${index}`} className="space-y-4">
        <UserMessageSkeleton delay={index * 200} />
        <BotMessageSkeleton delay={index * 200 + 100} />
      </div>
    ))}
  </div>
);

ChatConversationPairsSkeleton.propTypes = {
  pairs: PropTypes.number,
};

const ChatConversationLoadingIndicator = () => (
  <div className="flex w-full justify-start">
    {/* Bot Avatar */}
    <img
      src={nia_bot_logo}
      alt="Bot"
      className="w-5 h-5 sm:w-8 sm:h-8  flex-shrink-0 mt-0 mr-1 sm:mr-2"
      onError={(e) => {
        e.target.style.display = "none";
        console.warn("Failed to load bot avatar");
      }}
    />

    <div className="flex flex-col space-y-1 w-full max-w-[98%] sm:max-w-[85%] md:max-w-[75%] items-start">
      {/* Message Bubble with Skeleton */}
      <div className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-white text-gray-800 w-fit">
        <div className="prose prose-sm max-w-none">
          {/* Skeleton Lines */}
          <div className="space-y-2 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-40 sm:w-64"></div>
            <div className="h-4 bg-gray-200 rounded w-32 sm:w-52"></div>
          </div>
        </div>
      </div>

      {/* Skeleton Timestamp */}
      <div className="text-xs text-gray-400 px-1 text-left">
        <div className="h-3 bg-gray-200 rounded w-16 animate-pulse"></div>
      </div>

      {/* Skeleton Action Buttons */}
      <div className="flex items-center space-x-2 sm:space-x-3 px-1 flex-wrap">
        {BOT_ACTION_KEYS.map((key) => (
          <div key={key} className="p-1 rounded-full">
            <div className="h-4 w-4 bg-gray-200 rounded animate-pulse"></div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const SkeletonUtility = ({ type = "typing", pairs = 3 }) => {
  switch (type) {
    case "typing":
      return <TypingIndicator />;
    case "processing":
      return <ProcessingIndicator />;
    case "skeleton":
      return <ChatConversationLoadingIndicator />;
    case "conversation-pairs":
      return <ChatConversationPairsSkeleton pairs={pairs} />;
    case "user-message":
      return <UserMessageSkeleton />;
    case "bot-message":
      return <BotMessageSkeleton />;
    default:
      return <TypingIndicator />;
  }
};

SkeletonUtility.propTypes = {
  type: PropTypes.string,
  pairs: PropTypes.number,
};

export function NiaSkeleton() {
  return (
    <div className="flex flex-col items-center justify-center h-full w-full min-h-[200px]">
      <div className="relative flex items-center justify-center">
        {/* Spinner ring */}
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500"></div>

        {/* Fixed image in center */}
        <img src={nia_bot_logo} alt="Nia Bot" className="absolute w-12 h-12" />
      </div>

      <span className="mt-3 text-blue-600 font-semibold">
        Loading Conversation with Nia...
      </span>
    </div>
  );
}
